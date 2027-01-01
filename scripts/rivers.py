"""The stream maps of USGS as files, one for each river basin. Part of build_neighbor.py.

USGS also answers questions about them on its server, but that is often slow, and sometimes down for hours. The files are the same
maps, NHDPlus HR, and have the same names for everything. The first run gets the basins that the trails cross, 40 to 900 MB each, and
keeps the layers that count in scripts/cache/rivers/, 30 to 150 MB for each basin. Delete the folder to get new ones.
"""
import contextlib
import json
import math
import re
import shutil
import time
import urllib.parse
import urllib.request
import warnings
import zipfile
from concurrent.futures import ProcessPoolExecutor

import geopandas as gpd
import numpy as np
import pandas as pd
import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.parquet as pq
import pyogrio
import shapely

from common import CACHE, ask

HERE = CACHE / "rivers"
STORE = "https://prd-tnm.s3.amazonaws.com/"
FOLDERS = [f"StagedProducts/Hydrography/NHDPlusHR/{kind}/GDB/" for kind in ("VPU/Current", "Beta")]
BASINS = "https://hydro.nationalmap.gov/arcgis/rest/services/wbd/MapServer/2/query"
FLOW = ["nhdplusid", "streamorde", "areasqkm", "totdasqkm", "divdasqkm", "startflag", "hwnodesqkm", "levelpathi", "divergence"]
# The numbers that the layers have on the server, and what they are in the files.
LAYERS = {"3": ("NHDFlowline", ["nhdplusid", "gnis_name", "ftype", "fcode", "lengthkm", "wbarea_permanent_identifier"]),
          "8": ("NHDArea", ["permanent_identifier", "gnis_name", "ftype", "fcode", "areasqkm"]),
          "9": ("NHDWaterbody", ["permanent_identifier", "gnis_name", "ftype", "fcode", "areasqkm"])}
EDGE = 0.01  # degrees around the squares, because the middle of a wide river can be outside of them
FINE = 0.00005  # degrees that the outline of a lake may be off
warnings.filterwarnings("ignore", message="Measured")


def basins(area):
    """The numbers of the river basins that an area touches."""
    # One region after another, because the server refuses to answer for all at once.
    found = [f for n in range(1, 19) for f in ask(BASINS, keep=True, f="json", where=f"huc4 LIKE '{n:02}%'", outFields="huc4", outSR=4326, maxAllowableOffset=0.05, geometryPrecision=2, returnGeometry="true")["features"]]
    shapes = [shapely.union_all([shapely.make_valid(shapely.Polygon(ring)) for ring in f["geometry"]["rings"] if len(ring) > 3]) for f in found]
    # The outlines are rough, so a basin close by counts too.
    return sorted({f["attributes"]["huc4"] for f, shape in zip(found, shapes) if shape.distance(area) < 0.06})


def read(where, layer, fields, **more):
    """Some columns of a layer. Their names are in lower case in some basins, and in others not."""
    real = {name.lower(): name for name in pyogrio.read_info(where, layer=layer)["fields"]}
    return pyogrio.read_dataframe(where, layer=layer, columns=[real[name] for name in fields if name in real], **more).rename(columns=str.lower)


@contextlib.contextmanager
def alone(name):
    """Two states can be built at the same time. What is in here is done by one of them, and the other waits."""
    lock = CACHE / f"river-{name}.lock"
    while True:
        try:
            lock.mkdir(parents=True)
            break
        except FileExistsError:
            with contextlib.suppress(FileNotFoundError):  # the other one can be done at any moment
                if time.time() - lock.stat().st_mtime > 2400:
                    lock.rmdir()  # left behind by a run that was stopped
            time.sleep(5)
    try:
        yield
    finally:
        lock.rmdir()


def fetch(basin):
    """The folder with the maps of a basin, one file for each layer that counts."""
    home = HERE / basin
    if (home / "gauges.parquet").exists():
        return home
    with alone(basin):
        if (home / "gauges.parquet").exists():
            return home
        if not (home / "done").exists():
            download(basin, home)
        with alone("sorting"):  # this needs a lot of memory for a moment
            condense(next(home.glob("*.gdb")), home)
        for old in home.glob("*.gdb"):
            shutil.rmtree(old)
        for old in [p for p in home.iterdir() if p.is_file() and p.suffix != ".parquet" and p.name != "gauges"]:
            old.unlink()
        (home / "gauges").rename(home / "gauges.parquet")  # last, because this file says that the basin is ready
    return home


def download(basin, home):
    shutil.rmtree(home, ignore_errors=True)
    home.mkdir(parents=True)
    for folder in FOLDERS:
        with urllib.request.urlopen(f"{STORE}?list-type=2&prefix={urllib.parse.quote(f'{folder}NHDPLUS_H_{basin}_HU4')}", timeout=60) as reply:
            names = [n for n in re.findall(r"<Key>(.*?)</Key>", reply.read().decode()) if n.endswith("GDB.zip")]
        if names:
            break
    else:
        raise SystemExit(f"USGS has no stream map of basin {basin}")
    packed = home / "maps.zip"
    with urllib.request.urlopen(urllib.request.Request(STORE + max(names), headers={"User-Agent": "trail-map-build/1.0"}), timeout=120) as reply, open(packed, "wb") as out:
        shutil.copyfileobj(reply, out, 1 << 20)
    with zipfile.ZipFile(packed) as packet:
        packet.extractall(home)  # it leaves out paths that lead out of the folder
    packed.unlink()
    (home / "done").touch()
    print(f"streams of basin {basin}", flush=True)


def condense(where, home):
    """The three layers, each sorted so that what is close together on the map is close together in the file."""
    for number, (name, fields) in LAYERS.items():
        # Some basins name a height system too, but the places on the map are in the same one.
        some = read(where, name, fields, force_2d=True).set_crs(4269, allow_override=True)
        if number == "3":
            # What drains into a stream, and how much water it has over a year, are in tables beside the map.
            some = some.merge(read(where, "NHDPlusFlowlineVAA", FLOW, read_geometry=False), on="nhdplusid", how="left")
            some = some.merge(read(where, "NHDPlusEROMMA", ["nhdplusid", "qema"], read_geometry=False).drop_duplicates("nhdplusid"), on="nhdplusid", how="left")
        some.iloc[some.hilbert_distance().argsort()].to_parquet(home / f"{number}.parquet", write_covering_bbox=True, row_group_size=5000)
    known = {n.lower(): n for n, _ in pyogrio.list_layers(where)}
    at = read(where, known["nhdpluseromqama"], ["nhdplusid", "gageid", "gageref"], read_geometry=False) if "nhdpluseromqama" in known else pd.DataFrame(dict(nhdplusid=[], gageid=[], gageref=[]))
    at.to_parquet(home / "gauges")


def inside(file, box):
    """The rows of a file that touch a box, read a few thousand at a time, so that a whole basin does not have to fit into the memory."""
    west, south, east, north = box
    whole, some = pq.ParquetFile(file), []
    names = [n for n in whole.schema_arrow.names if n not in ("bbox", "__index_level_0__")]
    for k in range(whole.num_row_groups):
        at = whole.read_row_group(k, columns=["bbox"])["bbox"].combine_chunks()
        near = pc.and_(pc.and_(pc.less_equal(at.field("xmin"), east), pc.greater_equal(at.field("xmax"), west)), pc.and_(pc.less_equal(at.field("ymin"), north), pc.greater_equal(at.field("ymax"), south)))
        if pc.any(near).as_py():
            some.append(whole.read_row_group(k, columns=names).filter(near))
    table = (pa.concat_tables(some) if some else whole.schema_arrow.empty_table().select(names)).to_pandas(ignore_metadata=True)
    return gpd.GeoDataFrame(table.drop(columns="geometry"), geometry=shapely.from_wkb(table.geometry.values), crs=4269)


class Rivers:
    """The streams, wide rivers and lakes in some squares of 0.1 degree, in the same words as the server."""

    def __init__(self, squares):
        self.area = shapely.union_all([shapely.box(i / 10 - EDGE, j / 10 - EDGE, (i + 1) / 10 + EDGE, (j + 1) / 10 + EDGE) for i, j in squares])
        self.maps = []
        for basin in basins(self.area):
            if not (HERE / basin / "gauges.parquet").exists():
                # Making a map smaller takes up to 1 GB of memory. A process of its own gives that back.
                with ProcessPoolExecutor(1) as pool:
                    pool.submit(fetch, basin).result()
            self.maps.append(fetch(basin))
        self.known = {}

    def layer(self, number):
        if number not in self.known:
            parts = []
            for home in self.maps:
                some = inside(home / f"{number}.parquet", self.area.bounds)
                parts.append(some[some.intersects(self.area)].assign(basin=home.name))
            self.known[number] = pd.concat([p for p in parts if len(p)] or parts, ignore_index=True)
        return self.known[number]

    @staticmethod
    def told(table):
        """The rows as the server gives them, with None for what is not known."""
        names = [c for c in table.columns if c != "geometry"]
        plain = table[names].astype(object).where(table[names].notna(), None)
        return [{n: v.item() if isinstance(v, np.generic) else v for n, v in zip(names, row)} for row in plain.itertuples(index=False, name=None)]

    def all(self, number):
        table, out = self.layer(number), {}
        shapes = table.geometry.values if number == "3" else shapely.simplify(table.geometry.values, FINE)
        for told, shape in zip(self.told(table), shapes):
            parts = [p for p in shapely.get_parts(shape) if not p.is_empty]
            lines = {"paths": [shapely.get_coordinates(p).tolist() for p in parts]} if number == "3" else {"rings": [shapely.get_coordinates(r).tolist() for p in parts for r in (p.exterior, *p.interiors)]}
            out.setdefault(json.dumps(told | {"basin": ""}, sort_keys=True), {"attributes": told, "geometry": lines})  # a line on the edge can be in two basins
        return list(out.values())

    def middle(self, x, y, metres, lake):
        """The middle lines of a wide river within so many metres of a spot."""
        table = self.layer("3")
        table = table[table.wbarea_permanent_identifier == lake]
        scale = np.array([111_320 * math.cos(math.radians(y)), 111_100])
        flat = shapely.transform(table.geometry.values, lambda c: c * scale)
        return [{"attributes": told} for told in self.told(table[shapely.distance(flat, shapely.Point(np.array([x, y]) * scale)) <= metres])]

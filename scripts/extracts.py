"""OpenStreetMap for whole states, from Geofabrik's daily extracts. Part of build_neighbor.py.

    python scripts/extracts.py                 download what is missing, and read it
    python scripts/extracts.py new-york ohio   only these

The public server for questions about OpenStreetMap is not made for whole states, and stops answering who asks for too much. These
files are made for that. A state is 20 to 500 MB. They stay in scripts/cache/extracts/, with a small file beside each that
has only what the map needs: hiking routes, paths, roads and places. Delete the folder to get new data.
"""
import json
import re
import sys
import urllib.request
import zlib
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.parquet as pq
import shapely

from build_points import QUERY
from common import CACHE

URL = "https://download.geofabrik.de/north-america/us/%s-latest.osm.pbf"
HERE = CACHE / "extracts"
STATES = ["new-york", "new-jersey", "maryland", "delaware", "west-virginia", "ohio", "pennsylvania", "virginia", "massachusetts", "vermont", "connecticut", "rhode-island",
          "new-hampshire", "maine", "kentucky", "tennessee", "north-carolina", "south-carolina", "georgia", "alabama",
          "florida", "michigan", "wisconsin", "minnesota", "north-dakota"]
# What Geofabrik calls the states.
NAMES = {s: name.lower().replace(" ", "-") for s, name in (row.split(":") for row in """AL:Alabama AR:Arkansas AZ:Arizona CA:California CO:Colorado CT:Connecticut DC:District_of_Columbia DE:Delaware FL:Florida GA:Georgia
IA:Iowa ID:Idaho IL:Illinois IN:Indiana KS:Kansas KY:Kentucky LA:Louisiana MA:Massachusetts MD:Maryland ME:Maine MI:Michigan MN:Minnesota MO:Missouri MS:Mississippi MT:Montana NC:North_Carolina ND:North_Dakota NE:Nebraska
NH:New_Hampshire NJ:New_Jersey NM:New_Mexico NV:Nevada NY:New_York OH:Ohio OK:Oklahoma OR:Oregon PA:Pennsylvania RI:Rhode_Island SC:South_Carolina SD:South_Dakota TN:Tennessee TX:Texas UT:Utah VA:Virginia
VT:Vermont WA:Washington WI:Wisconsin WV:West_Virginia WY:Wyoming""".replace("_", "-").split())}
PATHS = {"path", "footway", "steps", "bridleway", "cycleway", "track"}
ROADS = {"trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "service"}
MARKED = {"name", "colour", "osmc:symbol", "blaze"}


def statements():
    """The filters in the query of build_points.py, so that both look for the same places."""
    for kinds, some in re.findall(r"(nwr|node)((?:\[[^\]]+\])+)", QUERY[QUERY.index("("):]):
        tests = []
        for test in re.findall(r"\[([^\]]+)\]", some):
            key, how, value, any_case = re.fullmatch(r'"?([^"~=]+)"?(?:(~|=)"?(.*?)"?(,i)?)?', test).groups()
            tests.append((key, re.compile(value if how == "~" else f"^{re.escape(value)}$", re.I if any_case else 0) if how else None))
        yield kinds, tests


WANTED = list(statements())
KEYS = {key for _, tests in WANTED for key, _ in tests} - {"name"}


def wanted(kind, tags):
    return any((kinds == "nwr" or kind == "node") and all(key in tags and (test is None or test.search(tags[key])) for key, test in tests) for kinds, tests in WANTED)


def fetch(state):
    target = HERE / f"{state}.osm.pbf"
    if not target.exists():
        HERE.mkdir(parents=True, exist_ok=True)
        part = target.with_suffix(".part")
        request = urllib.request.Request(URL % state, headers={"User-Agent": "trail-map-build/1.0"})
        with urllib.request.urlopen(request, timeout=120) as reply, open(part, "wb") as out:
            while chunk := reply.read(1 << 20):
                out.write(chunk)
        part.replace(target)
    return target


def age(state):
    """The day that a state's map is from. It is in the first block of the file, as field 32, which counts seconds since 1970."""
    with open(fetch(state), "rb") as f:
        head = dict(fields(f.read(int.from_bytes(f.read(4), "big"))))
        blob = dict(fields(f.read(head[3])))
    return str(datetime.fromtimestamp(dict(fields(zlib.decompress(blob[3])))[32], timezone.utc).date())


def fields(data):
    """The numbered fields of a protocol buffer: numbers, and pieces of bytes."""
    at = 0

    def number():
        nonlocal at
        out = shift = 0
        while True:
            byte, at = data[at], at + 1
            out |= (byte & 127) << shift
            shift += 7
            if byte < 128:
                return out

    while at < len(data):
        field, kind = divmod(number(), 8)
        value = number()
        if kind == 2:
            value, at = data[at:at + value], at + value
        yield field, value


def read(state):
    """Save a state's routes, paths, roads and places."""
    done = HERE / f"{state}.places.parquet"
    if done.exists():
        return state
    import osmium  # only to read a new map: what is read already does not need it
    source = str(fetch(state))
    # A few of the trails are marked as routes for horses or bicycles.
    from neighbors import TRAILS
    ours = {n for some in TRAILS.values() for t in some.values() for n in t.get("rel", [])}
    routes = [dict(type="relation", id=r.id, tags=dict(r.tags), members=[dict(type={"w": "way", "n": "node", "r": "relation"}[m.type], ref=m.ref, role=m.role) for m in r.members])
              for r in osmium.FileProcessor(source, osmium.osm.RELATION) if r.tags.get("route") in ("hiking", "foot", "walking") or r.id in ours]
    members = {m["ref"] for r in routes for m in r["members"] if m["type"] == "way"}
    ways, lines, places, spots, writer, count, shape = [], [], [], [], None, 0, osmium.geom.WKBFactory()

    def flush():
        """Write the ways so far. All of them at once would not fit in the memory in the biggest states."""
        nonlocal writer, count
        some = gpd.GeoDataFrame(pd.DataFrame(ways, columns=["id", "highway", "name", "tags"]), geometry=shapely.from_wkb(lines), crs=4326)
        part = HERE / f"{state}.part.parquet"
        some.to_parquet(part, write_covering_bbox=True)
        table = pq.read_table(part)
        writer = writer or pq.ParquetWriter(HERE / f"{state}.ways.parquet", table.schema, compression="snappy")
        writer.write_table(table.cast(writer.schema))
        part.unlink()
        count += len(ways)
        ways.clear(), lines.clear()

    # Where each point is takes 16 bytes. That is too much for the memory in all but the smallest states, so they get a file for it.
    big, index = Path(source).stat().st_size > 40e6, HERE / f"{state}.index"
    for o in osmium.FileProcessor(source, osmium.osm.NODE | osmium.osm.WAY).with_locations(f"sparse_file_array,{index}" if big else "flex_mem").with_filter(osmium.filter.KeyFilter("highway", "place", *KEYS)):
        tags, node = dict(o.tags), o.is_node()
        if wanted("node" if node else "way", tags):
            at = [(o.lon, o.lat)] if node else [(n.lon, n.lat) for n in o.nodes if n.location.valid()]
            if at:
                places.append((o.id, "node" if node else "way", json.dumps(tags)))
                spots.append(tuple((min(v) + max(v)) / 2 for v in zip(*at)))
        kind = tags.get("highway")
        if not node and len(o.nodes) > 1 and (kind in ROADS or kind and o.id in members or kind in PATHS and MARKED & set(tags)):
            try:
                line = shape.create_linestring(o, osmium.geom.use_nodes.ALL)
            except osmium.InvalidLocationError:  # a point of it is not in this file
                at = [(n.lon, n.lat) for n in o.nodes if n.location.valid()]
                if len(at) < 2:
                    continue
                line = shapely.to_wkb(shapely.LineString(at), hex=True)
            ways.append((o.id, kind, tags.get("name", ""), json.dumps(tags)))
            lines.append(line)
            if len(ways) == 30_000:
                flush()
    if big:
        try:
            index.unlink(missing_ok=True)
        except PermissionError:
            pass  # Windows still holds it. It is only in the cache
    (HERE / f"{state}.routes.json").write_text(json.dumps(routes), encoding="utf-8")
    if ways or not writer:
        flush()
    writer.close()
    gpd.GeoDataFrame(pd.DataFrame(places, columns=["id", "type", "tags"]), geometry=shapely.points(np.array(spots)), crs=4326).to_parquet(done)
    print(f"{state}: {len(routes)} routes, {count} ways, {len(places)} places", flush=True)
    return state


class Extracts:
    """What the extracts of some states know, in the same words as the public server."""

    def __init__(self, states, metric):
        self.states, self.metric, self.routes = [read(s) for s in states], metric, {}
        for s in states:
            for r in json.loads((HERE / f"{s}.routes.json").read_text(encoding="utf-8")):
                # Each state has the whole list of members, but only the ways that are in it.
                self.routes.setdefault(r["id"], r)
        self.places = pd.concat([gpd.read_parquet(HERE / f"{s}.places.parquet") for s in states]).drop_duplicates(["type", "id"]).to_crs(metric)

    def ways(self, box=None, kinds=None, ids=None, close=None):
        """Ways that touch a box of west, south, east, north, are of these kinds, or have these numbers. With `close`, only those that touch
        one of some shapes in degrees. A long trail needs that, because all roads in its box would not fit in the memory."""
        some = [part for s in self.states for part in self.pick(HERE / f"{s}.ways.parquet", box, kinds, ids, close)]
        if not some:
            return gpd.GeoDataFrame(dict(id=[], highway=[], name=[], tags=[]), geometry=[], crs=4326)
        # A way that crosses a state line is in both states, and whole in both.
        return pd.concat(some).drop_duplicates("id").reset_index(drop=True)

    @staticmethod
    def pick(file, box, kinds, ids, close):
        """The ways of one file, read piece by piece: a state has up to a million, and only few of them are wanted."""
        tree = None if close is None else shapely.STRtree(close)
        for batch in pq.ParquetFile(file).iter_batches(50_000):
            keep = np.ones(len(batch), bool)
            if kinds:
                keep &= pc.is_in(batch["highway"], pa.array(sorted(kinds))).to_numpy(zero_copy_only=False)
            if ids:
                keep &= np.isin(batch["id"].to_numpy(), list(ids))
            west, south, east, north = (pc.struct_field(batch["bbox"], side).to_numpy() for side in ("xmin", "ymin", "xmax", "ymax"))
            if box is not None:
                keep &= (east >= box[0]) & (north >= box[1]) & (west <= box[2]) & (south <= box[3])
            rows = np.flatnonzero(keep)
            if tree is not None and len(rows):
                rows = rows[np.unique(tree.query(shapely.box(west[rows], south[rows], east[rows], north[rows]))[0])]
            if not len(rows):
                continue
            part = batch.select(["id", "highway", "name", "tags", "geometry"]).take(pa.array(rows)).to_pandas()
            shapes = shapely.from_wkb(part.pop("geometry").values)
            if tree is not None:
                hit = np.unique(tree.query(shapes, predicate="intersects")[0])
                part, shapes = part.iloc[hit], shapes[hit]
            elif box is not None:
                hit = shapely.intersects(shapes, shapely.box(*box))
                part, shapes = part[hit], shapes[hit]
            if len(part):
                yield gpd.GeoDataFrame(part, geometry=shapes, crs=4326)

    def around(self, shape, reach):
        """Places within so many metres of a shape in metres, as the server gives them."""
        found = self.places.iloc[self.places.sindex.query(shape, predicate="dwithin", distance=reach)]
        for row, at in zip(found.itertuples(), found.geometry.to_crs(4326)):
            yield dict(type=row.type, id=row.id, tags=json.loads(row.tags), lat=at.y, lon=at.x)


def elements(ways):
    return [dict(type="way", id=int(w.id), tags=json.loads(w.tags), geometry=[dict(lon=x, lat=y) for x, y in w.geometry.coords]) for w in ways.itertuples()]


if __name__ == "__main__":
    states = sys.argv[1:] or STATES
    # A big state takes 20 minutes and 1.5 GB of memory. A process of its own gives that back before the next one starts.
    for state in states:
        with ProcessPoolExecutor(1) as pool:
            pool.submit(read, state).result()

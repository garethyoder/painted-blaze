"""Is each long trail on the map from end to end? Run it after the states are built.

    python scripts/whole.py            all of them
    python scripts/whole.py buckeye    only those with that in their name

It takes every way of a trail's route in OpenStreetMap, from the extracts, and looks whether a line of the map is there. A part of one trail
that is on the map as another trail counts, because two trails often share a path. It writes nothing.
"""
import json
import sys

import geopandas as gpd
import numpy as np
import pandas as pd
import shapely

from common import DATA
from extracts import HERE

CLOSE = 80  # metres. The lines on the map have fewer corners than the ways
STEP = 200  # metres between the spots that are looked at
MILE = 1609.344
# The routes in OpenStreetMap. A route that has others in it stands for all of them.
LONG = {
    "Appalachian Trail": [156553], "North Country Trail": [8808051], "Florida Trail": [2119335], "Eastern Continental Trail": [19123966], "Great Eastern Trail": [1024490],
    "Mountains-to-Sea Trail": [1395404], "Buckeye Trail": [1738661], "Palmetto Trail": [11059070], "Finger Lakes Trail": [2603742], "Long Path": [919642], "Long Trail": [391736],
    "New England Trail": [3672563], "Highlands Trail": [6335422], "Tuscarora Trail": [10449263], "Mason-Dixon Trail": [1820324], "Benton MacKaye Trail": [1675439], "Pinhoti Trail": [1642836, 13961168],
    "Bartram Trail": [9955138], "Foothills Trail": [4572989], "Sheltowee Trace": [12041624], "Cumberland Trail": [13968933], "Cohos Trail": [14765821], "Horse-Shoe Trail": [1596895], "Baker Trail": [9078832],
    "Potomac Heritage Trail": [15525706], "Northville-Placid Trail": [4286650], "Midstate Trail": [5503042],
    "Ice Age Trail": [2381423], "Superior Hiking Trail": [1612587], "Maah Daah Hey Trail": [11562289], "Pacific Crest Trail": [1225378], "Continental Divide Trail": [921198],
    "Pacific Northwest Trail": [11225405, 11225404, 11225403, 3718820], "Oregon Coast Trail": [8310290], "Tahoe Rim Trail": [3094865], "Colorado Trail": [3445384], "Arizona Trail": [2804113],
    "Hayduke Trail": [8284463], "Idaho Centennial Trail": [10758083], "Ouachita Trail": [3838499], "Ozark Highlands Trail": [10868744], "Ozark Trail": [16710911], "Lone Star Trail": [7014936],
    "River to River Trail": [4645742], "Knobstone Trail": [4644135], "Centennial Trail (South Dakota)": [7330792],
}
OTHER = {"alternate", "alternative", "excursion", "approach", "connection", "side_trip", "spur", "link"}




def drawn():
    """The main lines of all trails on the map, and the side trails."""
    main, side = [], []
    for file in [DATA / "trails.js", DATA / "sides.js", *sorted(f for f in DATA.glob("near-*.js") if f.stem != "near-links")]:
        text = file.read_text(encoding="utf-8")
        found = json.loads(text[text.index('{"'):].rstrip().rstrip(";"))
        for t in found.get("trails", []):
            main += t["lines"][:len(t["legs"])]
            side += t["lines"][len(t["legs"]):]
        for row in found.get("sides", []):
            side += row["lines"]
    return [gpd.GeoSeries([shapely.LineString(line) for line in some if len(line) > 1], crs=4326).to_crs(5070) for some in (main, side)]


def members():
    """Every way of each trail, with what the route says about it."""
    routes = {}
    for file in HERE.glob("*.routes.json"):
        for r in json.loads(file.read_text(encoding="utf-8")):
            routes.setdefault(r["id"], r)
    rows, unknown = [], []

    def add(trail, number, seen):
        if number in seen:
            return
        seen.add(number)
        if number not in routes:
            unknown.append((trail, number))
            return
        for m in routes[number]["members"]:
            if m.get("role", "") in OTHER:
                continue
            if m["type"] == "relation":
                add(trail, m["ref"], seen)
            elif m["type"] == "way":
                rows.append((trail, number, routes[number]["tags"].get("name", ""), m["ref"]))
    for trail in LONG:
        if all(word.lower() in trail.lower() for word in sys.argv[1:]):
            for number in LONG[trail]:
                add(trail, number, set())
    return pd.DataFrame(rows, columns=["trail", "route", "part", "id"]).drop_duplicates(["trail", "id"]), unknown


def main():
    rows, unknown = members()
    found, wanted = [], sorted(set(rows.id))
    for file in sorted(HERE.glob("*.ways.parquet")):
        some = gpd.read_parquet(file, columns=["id", "geometry"], filters=[("id", "in", wanted)])
        found.append(some.assign(state=file.name.split(".")[0]))
    ways = pd.concat(found).drop_duplicates("id").to_crs(5070)
    main_lines, side_lines = drawn()
    spots = shapely.line_interpolate_point(ways.geometry.values, 0.5, normalized=True)
    # A way is there if most of it is close to a line on the map.
    on = {}
    for name, some in (("main", main_lines), ("side", side_lines)):
        tree = shapely.STRtree(some.values)
        close = np.zeros(len(ways), dtype=bool)
        parts = [shapely.line_interpolate_point(g, np.linspace(0.05, 0.95, max(3, int(g.length / STEP)))) for g in ways.geometry.values]
        owner = np.repeat(np.arange(len(parts)), [len(p) for p in parts])
        near = np.zeros(len(owner), dtype=bool)
        near[tree.query(np.concatenate(parts), predicate="dwithin", distance=CLOSE)[0]] = True
        close = np.bincount(owner, near, len(parts)) / np.bincount(owner, minlength=len(parts)) > 0.5
        on[name] = close
    ways = ways.assign(miles=ways.geometry.length / MILE, main=on["main"], side=on["side"] & ~on["main"], x=shapely.get_x(gpd.GeoSeries(spots, crs=5070).to_crs(4326).values), y=shapely.get_y(gpd.GeoSeries(spots, crs=5070).to_crs(4326).values))
    all_rows = rows.merge(ways[["id", "miles", "main", "side", "state", "x", "y"]], on="id", how="left")
    for trail, some in all_rows.groupby("trail", sort=False):
        have = some[some.miles.notna()].astype({"main": bool, "side": bool})
        gone = have[~have.main & ~have.side]
        print(f"{trail:28}{have.miles.sum():7.0f} mi in the extracts, {have[have.main].miles.sum():6.0f} on a main route, {have[have.side].miles.sum():5.0f} on a side trail, {gone.miles.sum():6.1f} missing; {some.miles.isna().sum()} ways not in any extract")
        for (state, route, part), piece in sorted(gone.groupby(["state", "route", "part"]), key=lambda kv: -kv[1].miles.sum()):
            if piece.miles.sum() > 0.5:
                print(f"      {piece.miles.sum():6.1f} in {state:15} {route:9} {part[:50]:50} {piece.x.min():.2f},{piece.y.min():.2f} to {piece.x.max():.2f},{piece.y.max():.2f}")
    if unknown:
        print("routes that no extract has:", unknown)


if __name__ == "__main__":
    main()

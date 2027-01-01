"""Build the trails of one state other than Pennsylvania. Writes data/near-md.js and so on.

    python scripts/extracts.py                   first: gets OpenStreetMap for all states
    python scripts/build_neighbor.py MD          one state, as neighbors.py has them (Delaware's trail is in MD). A big one gets several files
    python scripts/build_neighbor.py MD catoctin  only try these trails, without writing the file
    python scripts/build_neighbor.py MD nowater  for when the stream maps of USGS do not answer. Not to be published
    python scripts/build_neighbor.py PA          only side trails: those that branch off the side trails in data/sides.js

DATA.md has the sources and what to check afterwards. Needs numpy, scipy, shapely, geopandas and osmium. Replies are kept in
scripts/cache/replies/, so a second run is quick. Delete them to get new data.

One file has everything about the trails of a state: routes, heights, land, places and side trails. join.js adds it to the
Pennsylvania data when the map opens. So nothing here can move a mile of a trail that was on the map before.
"""
import json
import math
import re
import sys
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from itertools import accumulate, combinations
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import shapely

import common

STATE = sys.argv[1] if len(sys.argv) > 1 else "MD"
# The other scripts measure as if everything were as far north as Pennsylvania. That has to be right before they load.
# main() sets this again for each group of trails.
common.KX = 111_320 * math.cos(math.radians(41))
# The stream maps of USGS answer in seconds or not at all. So give up soon, and ask again.
common.WAITS, common.TIMEOUT = (2, 3, 5, 10, 10, 20, 30, 30, 60, 60, None), 40

import build_points as places
import build_profiles as profiles
import build_sides as branches
import streams
from build_sides import SAME, SHORTEST, TOUCH, Spots, plain, simple, size, walk, without
from build_trails import MILE, cut, lines
from build_trails import walk as follow
from common import KX, KY, ask, along, contains, edge, index_routes, load, main_route, runs, save
from extracts import NAMES, PATHS, ROADS, Extracts, age, elements
from neighbors import CAMPING, TRAILS
from rivers import Rivers, basins
from roads import on_roads

WATER = "nowater" not in sys.argv
LAND = "https://services.arcgis.com/v01gqwM5QqNysAAi/arcgis/rest/services/Fee_Managers_PADUS/FeatureServer/0/query"  # USGS PAD-US 4.1
TRAILS_USGS = "https://carto.nationalmap.gov/arcgis/rest/services/transportation/MapServer/37/query"
ASIDE = {"alternate", "alternative", "excursion", "approach", "connection", "side_trip", "spur", "link", "station"}
BORDERS = "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/State_County/MapServer/0/query"
# The extracts of OpenStreetMap that a state needs: its own, those that its trails run through, and in the East those next to it.
MORE = {"NY": "NJ PA CT MA VT", "NJ": "NY PA", "MD": "DE WV PA VA DC", "WV": "VA PA MD", "CT": "MA NY", "RI": "CT MA", "MA": "CT RI VT NH", "VT": "NH MA", "NH": "ME VT MA", "ME": "NH", "VA": "WV TN NC KY MD DC",
        "NC": "TN SC GA", "SC": "NC GA", "GA": "NC TN AL", "TN": "NC KY", "KY": "TN VA WV", "AL": "GA"}
NEEDED = [STATE, *MORE.get(STATE, "").split()] + sorted({s for t in TRAILS.get(STATE, {}).values() for s in t.get("states", [])})
EXTRACTS = [NAMES[s] for s in dict.fromkeys(NEEDED)]
FAR = 8000  # metres: side trails are looked for up to this far from a main route
LONGEST = 16 * MILE  # a longer one is a trail of its own
SMALL_WORDS = {"Sf": "State Forest", "Sb": "State Battlefield", "Sp": "State Park", "Wma": "Wildlife Management Area", "Nf": "National Forest", "Np": "National Park", "Nhp": "National Historical Park"}


def northern(lat):
    """The scripts measure as if everything were equally far north. This says how far, for all of them."""
    for script in (common, places, profiles, branches, streams, sys.modules[__name__]):
        script.KX = 111_320 * math.cos(math.radians(lat))


def projection():
    """A map projection that is true to size in the state, to about a quarter of a percent."""
    zones = {32616: "KY AL", 32617: "OH WV VA NC SC GA TN", 32618: "PA NY NJ MD CT MA VT", 32619: "RI NH ME"}
    for zone, some in zones.items():
        if STATE in some.split():
            return zone
    reply = ask(BORDERS, keep=True, where=f"STUSAB='{STATE}'", outFields="STUSAB", outSR=4326, maxAllowableOffset=0.0002, geometryPrecision=5, f="geojson")["features"]
    west, south, east, north = shapely.union_all([shapely.geometry.shape(f["geometry"]) for f in reply]).bounds
    sixth = (north - south) / 6
    return f"+proj=lcc +lat_1={south + sixth:.2f} +lat_2={north - sixth:.2f} +lat_0={(south + north) / 2:.2f} +lon_0={(west + east) / 2:.2f} +datum=WGS84 +units=m"


METRIC = projection()


def border(states):
    rings = [f for s in states for f in ask(BORDERS, keep=True, where=f"STUSAB='{s}'", outFields="STUSAB", outSR=4326, maxAllowableOffset=0.0002, geometryPrecision=5, f="geojson")["features"]]
    return gpd.GeoSeries([shapely.geometry.shape(f["geometry"]) for f in rings], crs=4326).to_crs(METRIC).union_all()


def wgs(geoms):
    return gpd.GeoSeries(geoms, crs=METRIC).to_crs(4326)


def ways_of(t, osm):
    """The mapped ways that make up a trail, and what its route relation says."""
    found, tags = [], {}
    if t.get("rel"):
        told = [osm.routes[n] for n in t["rel"]]
        tags = told[0]["tags"]
        # An alternate or a way to a parking lot is not the trail itself.
        found.append(osm.ways(ids={m["ref"] for r in told for m in r["members"] if m["type"] == "way" and m.get("role", "") not in ASIDE}))
    if t.get("ways"):
        pattern, (south, west, north, east) = t["ways"]
        ways = osm.ways((west, south, east, north), kinds=PATHS)
        found.append(ways[ways.name.str.contains(pattern, case=False, regex=True)])
    ways = pd.concat(found).drop_duplicates("id").reset_index(drop=True)
    if t.get("usgs"):
        ways = pd.concat([ways, national(t["usgs"], t["ways"][1], ways)], ignore_index=True)
    return ways, tags


def national(pattern, box, known):
    """What the trail map of USGS has of a trail that OpenStreetMap does not. `pattern` is for its name, or a list of the names of its paths."""
    south, west, north, east = box
    pattern = pattern if isinstance(pattern, str) else "^(" + "|".join(re.escape(name) for name in pattern) + ")$"
    # The server does not answer searches for a name, only for all trails in an area.
    found = []
    while not found or found[-1].get("exceededTransferLimit"):
        found.append(ask(TRAILS_USGS, keep=True, f="json", where="1=1", geometry=f"{west},{south},{east},{north}", geometryType="esriGeometryEnvelope", inSR=4326,
                         outFields="objectid,name", outSR=4326, geometryPrecision=6, returnGeometry="true", orderByFields="objectid", resultOffset=sum(len(r["features"]) for r in found)))
    rows = [(-f["attributes"]["objectid"], shapely.LineString(path)) for r in found for f in r["features"] if re.search(pattern, f["attributes"]["name"] or "", re.I) for path in f["geometry"]["paths"] if len(path) > 1]
    if not rows:
        print("nothing from USGS", flush=True)
        return known.iloc[:0]
    fresh = gpd.GeoSeries([g for _, g in rows], crs=4326).to_crs(METRIC)
    if len(known):
        fresh = fresh.difference(known.geometry.to_crs(METRIC).buffer(60).union_all())
    keep = [(n, part) for (n, _), g in zip(rows, fresh) for part in lines(g) if part.length > 100]
    print(f"from USGS: {sum(p.length for _, p in keep) / MILE:.1f} miles", flush=True)
    return gpd.GeoDataFrame(dict(id=[n for n, _ in keep], highway="path", name="", tags="{}"), geometry=wgs([p for _, p in keep]).values, crs=4326)


def ring(parts, start=None):
    """The outside of a network of loops, as checkpoints for the way around it."""
    net = shapely.union_all(parts)
    # Ends that nearly touch are closed first, or a loop with a small gap would not count.
    ends = [shapely.Point(p.coords[i]) for p in parts for i in (0, -1)]
    links = [shapely.shortest_line(e, shapely.union_all([p for p in parts if p.distance(e) > 1])) for e in ends if any(1 < p.distance(e) < 200 for p in parts)] if len(parts) > 1 else []
    faces = list(shapely.polygonize([shapely.node(shapely.union_all([net, *links]))]).geoms)
    if not faces:  # one line that goes all the way around, but whose ends do not quite meet
        links = [shapely.LineString([a, b]) for a, b in combinations(ends, 2) if 1 < a.distance(b) < 200]
        faces = list(shapely.polygonize([shapely.node(shapely.union_all([net, *links]))]).geoms)
    assert faces, "no loop found"
    whole = shapely.union_all(faces)
    whole = max(shapely.get_parts(whole), key=lambda g: g.area)
    around = np.array(whole.exterior.coords)
    if start is not None:
        around = np.roll(around[:-1], -int(np.argmin(np.hypot(*(around[:-1] - start).T))), axis=0)
        around = np.vstack([around, around[:1]])
    line = shapely.LineString(around)
    return [np.array(line.interpolate(k / 8, normalized=True).coords[0]) for k in range(9)]


def far_ends(parts, go):
    at = np.array([c[:2] for p in parts for c in (p.coords[0], p.coords[-1])])
    a = at[0]
    for _ in range(4):
        b = at[np.hypot(*(at - a).T).argmax()]
        a, b = b, a
    first = {"south": lambda p: p[1], "north": lambda p: -p[1], "west": lambda p: p[0], "east": lambda p: -p[0]}[go]
    return sorted([a, b], key=first)


# ---------- the main routes ----------
def routes(state, only, osm):
    out, roads, told, shapes, wrong = [], [], {}, {}, []
    for tid, t in TRAILS[state].items():
        if only and tid not in only:
            continue
        # Say what is wrong with each trail, and not only with the first one.
        try:
            route(state, tid, t, osm, out, roads, told, shapes)
        except Exception as error:
            wrong.append(tid)
            print(f"{tid}: WRONG, {type(error).__name__} {str(error)[:150]}", flush=True)
    if wrong and not only:
        raise SystemExit(f"{state} is not written, because of {', '.join(wrong)}")
    return out, roads, told, shapes


def route(state, tid, t, osm, out, roads, told, shapes):
    """The line of one trail with its roads, added to the lists."""
    ways, told[tid] = ways_of(t, osm)
    real = border(t.get("states", [state]) + t.get("also", []))
    area = real.buffer(150)
    shapely.prepare(area)
    geoms = ways.geometry.to_crs(METRIC)
    shapes[tid] = shapely.union_all(geoms.values)
    parts = lines(shapely.line_merge(shapes[tid]))
    # The ends are looked for in this state only, but the trail is followed as a whole. So a part in another state is known as one.
    inland = lines(shapely.line_merge(shapely.union_all(parts).intersection(area)))
    if t.get("loop"):
        lots = [p for p in osm.around(shapes[tid], 200) if p["tags"].get("amenity") == "parking"]
        spots = gpd.GeoSeries([shapely.Point(p["lon"], p["lat"]) for p in lots], crs=4326).to_crs(METRIC)
        line = shapely.LineString(ring(inland))
        start = min(spots, key=line.distance).coords[0] if len(spots) else None
        stops = ring(inland, start)
    elif "stops" in t:
        stops = [np.array(p.coords[0]) for p in gpd.GeoSeries([shapely.Point(s) for s in t["stops"]], crs=4326).to_crs(METRIC)]
    else:
        stops = far_ends(inland, t["go"])
    way, breaks, rest = follow(parts, stops, touch=40)
    rest = [] if t.get("part") else rest
    # A trail along the line steps across it again and again. Less than half a mile on the other side does not cut it.
    steps = [p for p in lines(shapely.LineString(way).difference(area)) if p.length < 0.5 * MILE]
    area = shapely.union_all([area, *(p.buffer(20) for p in steps)])
    shapely.prepare(area)
    main_line, between = cut(way, breaks, area)
    # Nor does a trail begin where it only touches the line of a state that it enters much later.
    for end in (0, -1):
        while len(main_line) > 1 and main_line[end].intersection(real).length < 0.5 * main_line[end].length:
            main_line.pop(end), between.pop(end)
    assert main_line, tid
    # Ways that are drawn twice, or a few steps long, are not side trails.
    side = [p for p in lines(shapely.union_all(rest).intersection(area)) if p.length > 0.05 * MILE] if rest else []
    legs = [p.length / MILE for p in main_line]
    near = osm.ways(ways.total_bounds + [-0.001, -0.001, 0.001, 0.001], close=geoms.buffer(30).to_crs(4326).values)
    near = near[near.highway.isin(ROADS) | near.id.isin(ways.id)].to_crs(METRIC)
    near = near.iloc[near.sindex.query(shapes[tid], predicate="dwithin", distance=25)]
    def called(w):
        """The name of the road that this is, or None for a path. One that is closed for repairs says elsewhere what it was."""
        tags = json.loads(w.tags)
        return None if tags.get("construction" if w.highway == "construction" else "highway") in PATHS else w.name or tags.get("ref") or "Road without a name"

    named = gpd.GeoDataFrame({"road": [called(w) for w in near.itertuples(index=False)]}, geometry=near.geometry.values, crs=METRIC)
    drawn = [p.simplify(4) for p in main_line + side]
    coords = [[[round(x, 5), round(y, 5)] for x, y in np.array(g.coords)[:, :2]] for g in wgs(drawn)]
    followed = []
    for i, long in enumerate(legs):
        for a, b, road in on_roads(drawn[i], long, named):
            if road not in roads:
                roads.append(road)
            followed.append([round(sum(legs[:i]) + a, 2), round(sum(legs[:i]) + b, 2), roads.index(road)])
    missing = [long for long, outside in between if not outside]
    total = sum(legs)
    # With stops, a trail can come back to where it began too.
    back = total > 2 and math.dist(main_line[0].coords[0][:2], main_line[-1].coords[-1][:2]) < 300
    out.append(dict(id=tid, name=t["name"], miles=f"{total:.1f}" if total < 100 else f"{total:.0f}", kind="Loop" if t.get("loop") or back else "Point to point", where=t["where"], note=t.get("note", ""),
                    link=t.get("link"), limited=t.get("limited", False), states=t.get("states", [state]), mapped=round(total, 1), side=round(sum(p.length for p in side) / MILE, 1), partial=sum(missing) >= 0.25,
                    legs=[round(m, 3) for m in legs], between=between, **({"ferries": True} if t.get("ferries") else {}), sources=["OpenStreetMap"], roads=followed, lines=coords))
    print(f"{t['name']:50}{total:7.1f} mi  side {out[-1]['side']:5.1f}  on roads {sum(b - a for a, b, _ in followed):5.1f}  gaps {between}", flush=True)


# ---------- heights and land ----------
def tidy_land(name):
    name = re.sub(r"\s+", " ", name or "").strip()
    return " ".join(SMALL_WORDS.get(w, w) for w in name.split()) if not re.fullmatch(r"(unk.*|unknown|none|n/?a|)", name, re.I) else ""


def owned(trail):
    """The public land along a trail as (name, rings), the smallest first."""
    found = {}
    for batch in streams.batches([trail]):
        reply = ask(LAND, keep=True, f="json", geometry=json.dumps({"paths": batch, "spatialReference": {"wkid": 4326}}), geometryType="esriGeometryPolyline", spatialRel="esriSpatialRelIntersects",
                    outFields="OBJECTID,Unit_Nm,Loc_Nm,Mang_Name,Des_Tp,Pub_Access,Own_Name", outSR=4326, maxAllowableOffset=0.0002, geometryPrecision=5, returnGeometry="true")
        assert not reply.get("exceededTransferLimit"), "too much land in one request"
        for f in reply["features"]:
            found[f["attributes"]["OBJECTID"]] = f
    rows = []
    for f in found.values():
        a = f["attributes"]
        if f.get("geometry") and tidy_land(a["Unit_Nm"]) and a["Pub_Access"] != "XA":
            box = [p for r in f["geometry"]["rings"] for p in r]
            rows.append(((max(x for x, _ in box) - min(x for x, _ in box)) * (max(y for _, y in box) - min(y for _, y in box)), a, f["geometry"]["rings"]))
    return [(camping(a), rings) for _, a, rings in sorted(rows, key=lambda r: r[0])]


def camping(a):
    """May you camp there? Only where the agency's own page says so: see CAMPING in neighbors.py. Otherwise the page says to ask."""
    name = tidy_land(a["Unit_Nm"])
    if STATE == "NY" and a["Mang_Name"] == "SDC":  # New York's Department of Environmental Conservation
        if re.search(r"wildlife management|unique area|game", name, re.I):
            return profiles.NO, name
        if re.search(r"state forest|wild forest|wilderness|primitive area", name, re.I):
            return profiles.YES, name
    return profiles.ASK, name


def too_high(land, feet, north):
    """New York allows no camping above 3,500 feet in the Catskills and 4,000 in the Adirondacks: see DEC in neighbors.py."""
    limit = 3500 if north < 43 else 4000
    if STATE == "NY" and land[0] == profiles.YES and feet > limit and not land[1].endswith("State Forest"):
        return profiles.NO, f"{land[1]}, above {limit:,} feet"
    return land


def floor_of(feet, step, wide):
    """The floor of a narrow canyon. The height data there is often that of a wall or the rim, for a point or a few. What stands out of the
    floor for less than `wide` miles goes. A real slope stays, because it is lowest on one side."""
    k = max(1, math.ceil(wide / step / 2))
    low = [min(feet[max(0, i - k):i + k + 1]) for i in range(len(feet))]
    return [max(low[max(0, i - k):i + k + 1]) for i in range(len(low))]


def measure(trails, others):
    legs = [(t, line, start, miles) for t in trails for line, start, miles in main_route(t)]
    points = [along(line, max(1, round(miles / profiles.SAMPLE))) for _, line, _, miles in legs]
    batches = [(n, p[i:i + 1000]) for n, p in enumerate(points) for i in range(0, len(p), 1000)]
    feet = defaultdict(list)
    with ThreadPoolExecutor(4) as pool:
        for (n, _), found in zip(batches, pool.map(lambda b: profiles.heights(b[1]), batches)):
            feet[n] += found
    grid, names, out = index_routes(trails + others), [], {}
    owner = {t["id"]: contains(owned(t)) for t in trails}
    for n, (t, _, start, miles) in enumerate(legs):
        whole = [round(z) for z in feet[n]]
        entry = out.setdefault(t["id"], {"feet": [], "land": [], "meets": []})
        step = miles / (len(points[n]) - 1)
        if canyon := TRAILS[STATE][t["id"]].get("canyon"):
            whole = floor_of(whole, step, canyon)
        spots = [(start + i * step, x, y) for i, (x, y) in enumerate(points[n])]
        at = lambda i: round(start + edge(i, len(spots), miles), 2)
        entry["meets"] += profiles.meetings(t["id"], spots[::4] + spots[-1:], grid)
        entry["feet"].append([whole[0]] + [b - a for a, b in zip(whole, whole[1:])])
        for i, j, (camp, name) in runs([too_high(owner[t["id"]](x, y) or (profiles.ASK, ""), z, y) for (x, y), z in zip(points[n], whole)], profiles.SHORT / step, lambda kind: profiles.STRICTER.index(kind[0])):
            if name not in names:
                names.append(name)
            entry["land"].append([at(i), at(j), camp, names.index(name)])
    return names, out


# ---------- places ----------
def squares_of(trails):
    """The squares of 0.1 degree that the trails cross, side trails too."""
    squares = set()
    for t in trails:
        for line in t["lines"]:
            for (ax, ay), (bx, by) in zip(line, line[1:]):
                for k in range(5):
                    x, y = ax + (bx - ax) * k / 4, ay + (by - ay) * k / 4
                    squares |= {(math.floor((x + dx) * 10), math.floor((y + dy) * 10)) for dx in (-0.001, 0.001) for dy in (-0.001, 0.001)}
    return squares


def points_of(trails, shapes, osm):
    seen, grid = {}, index_routes(trails)
    for shape in shapes.values():
        # Stores, lodging and towns are worth a longer walk. A town is also what a trail's end is named after.
        for e in osm.around(shape, 16000):
            seen.setdefault((e["type"], e["id"]), e)
    real = places.ask
    places.ask = lambda *_, **__: {"elements": list(seen.values()), "osm3s": {"timestamp_osm_base": ""}}
    mapped, fords, towns, _ = places.openstreetmap()
    places.ask = real
    def close(some):
        for p in some:
            layer = {"pitch": "camp", "named vista": "vista"}.get(p["layer"], p["layer"])
            found = places.near(grid, *p["xy"], p.pop("reach", None) or (places.FOOD_REACH if p["kind"] in places.FOOD.values() else places.REACH[layer]))
            if found:
                yield p | {"near": found}

    found = defaultdict(list)
    for p in close(mapped):
        found[p["layer"]].append(p)
    found["camp"] += [p | {"layer": "camp"} for p in places.merge_pitches(found.pop("pitch", []), found["camp"])]
    found["vista"] += [p | {"layer": "vista", "name": p["name"].split(" - ")[0]} for p in found.pop("named vista", [])]
    osm = sorted((p for some in found.values() for p in some), key=lambda p: (p["kind"] in ("Gas station", "Trailhead", places.UNSURE), -len(p["note"]), not p["name"], p["at"]))
    merged = places.merge([osm])
    for p in merged["supplies"] + merged["lodging"]:
        p["town"] = places.nearest_town(towns, p)
    # Pennsylvania's own maps of pollution and of dry regions do not reach here. What is left is the size of the stream.
    real = streams.ask, streams.along_routes
    if WATER:
        rivers = Rivers(squares_of(trails))
        streams.ask = lambda url, **form: {"features": [] if "pasda" in url else rivers.middle(*map(float, form["geometry"].split(",")), form["distance"], form["where"].split("'")[1])}
        streams.along_routes = lambda chunks, url, *_, **__: [] if "pasda" in url else rivers.all(url.split("/")[-2])
        water = list(close(streams.stream_points(trails, elsewhere=True)))
    else:
        water = []
        print("WITHOUT STREAMS: run it again without nowater before you publish", flush=True)
    streams.ask, streams.along_routes = real
    for p in water:
        if p["near"][0][1] <= 40 and any(math.dist(p["xy"], f) < 40 for f in fords):
            p["ford"] = 1
    merged["water"] += water
    out = []
    for layer in places.REACH:
        out += [{k: v for k, v in p.items() if v and k not in ("xy", "from", "count", "whole")} for p in merged[layer]]
    print("places:", dict(Counter(p["layer"] for p in out)), flush=True)
    return out, towns


# ---------- side trails, and the trails that branch off them ----------
def sides_of(trails, osm, points, inside, known=(), away=(), drawn=()):
    """Side trails in two steps: those that touch a main route, and those that touch one of these. The trails that are in another file of
    the state, `away`, and side trails that are in one already, `drawn`, are not side trails here."""
    main_ = gpd.GeoSeries([shapely.LineString(line) for t in trails for line in t["lines"][:len(t["legs"])]], crs=4326)
    box = main_.total_bounds + [-0.1, -0.1, 0.1, 0.1]
    relations = [r for r in osm.routes.values() if r["tags"].get("name")]
    members = {m["ref"] for r in relations for m in r["members"] if m["type"] == "way"}
    ways = pd.concat([osm.ways(box, kinds=PATHS), osm.ways(box, ids=members)]).drop_duplicates("id").reset_index(drop=True)
    near = ways.sindex.query(main_.to_crs(METRIC).buffer(FAR).to_crs(4326).union_all(), predicate="intersects")
    ways = elements(ways.iloc[near])
    real = branches.fetch
    branches.BOXES = [""]
    branches.fetch = lambda url, data="", **_: {"elements": relations if data == branches.ROUTES else ways}
    found = branches.openstreetmap()
    branches.fetch = real
    ours = {plain(re.sub(r" \(.*\)$", "", t["name"])) for t in [*trails, *away]}
    route, taken, first, net = Spots(), Spots(), Spots(), Spots()
    for t in trails:
        for line, start, miles in main_route(t):
            spots = walk(line)
            done = [0, *accumulate(map(math.dist, spots, spots[1:]))]
            route.add(spots, [(t["id"], start + miles * d / (done[-1] or 1)) for d in done])
        for line in t["lines"][len(t["legs"]):]:
            net.add(spots := walk(line), [t["id"]] * len(spots))
            found.append(dict(name="", blaze=None, by="osm", lines=[line], own=t["id"]))
    for line in [line for t in away for line in t["lines"]] + [line for s in drawn for line in s["lines"]]:
        spots = walk(line)
        taken.add(spots, [-1] * len(spots))
    for n, s in enumerate(known):
        for line in s["lines"]:
            spots = walk(line)
            taken.add(spots, [-1] * len(spots))
            first.add(spots, [(s["name"], tuple(sorted({m[0] for m in s["meets"]})))] * len(spots))
    out, waiting = [], []

    def keep(s, spots, via):
        parts = [p for line in spots for p in without(line, [any(True for _ in route.near(x, y, SAME)) for x, y in line])]
        parts = [p for part in parts for p in without(part, [any(True for _ in taken.near(x, y, 15)) for x, y in part])]
        parts = [p for p in parts if size(p) >= SHORTEST and any(inside(x / KX, y / KY) for x, y in p[::20])]
        if not parts:
            return
        name = re.sub(r"(?i)^(no blazes?|unnamed.*|unknown|trail|path)$", "", s["name"]) or branches.leads_to({"parts": parts}, points)[0]
        if not name and sum(map(size, parts)) < 160:
            return
        meets = defaultdict(set)
        for part in parts:
            last = {}
            for n, (x, y) in enumerate(part):
                at_end = n in (0, len(part) - 1)
                for d, (tid, mile) in route.near(x, y, TOUCH if at_end else 12):
                    if tid not in last or n - last[tid] > 20:
                        meets[tid].add((d, mile))
                    last[tid] = n
        rows = []
        for tid, some in meets.items():
            kept = []
            for _, mile in sorted(some):
                if all(abs(mile - m) > 0.12 for m in kept):
                    kept.append(mile)
            rows.append([tid, *sorted(round(m, 2) for m in kept)])
        row = dict(name=name, miles=round(sum(map(size, parts)) / MILE, 2), lines=[simple(p) for p in parts])
        if not rows:
            if not via:
                if "own" not in s:
                    return
                rows = [[s["own"]]]
            else:
                rows, row["via"] = [[tid] for tid in via[1]], via[0]
        row["meets"] = sorted(rows, key=lambda p: (len(p) == 1, p[0]))
        if s["blaze"] is not None:
            row["blaze"], row["by"] = "/".join(s["blaze"]) or "none", "osm"
        out.append(row)
        for part in parts:
            taken.add(part, [len(out) - 1] * len(part))
            if not via:
                first.add(part, [(name, tuple(m[0] for m in rows))] * len(part))

    for s in found:
        if plain(s["name"]) in ours:
            continue
        spots = [walk(line) for line in s["lines"]]
        long = sum(map(size, spots))
        if long > LONGEST or s.get("bike", 0) > long / 2:
            continue
        # A named path that is part of a trail's own network belongs to that trail, even if it only meets other paths of it.
        on = Counter(tid for line in spots for x, y in line for tid in {v for _, v in net.near(x, y, 15)})
        if on and s["name"] and on.most_common(1)[0][1] > sum(map(len, spots)) / 2:
            s["own"] = on.most_common(1)[0][0]
        if known == () and s["name"] and any(True for line in spots for x, y in line for _ in route.near(x, y, TOUCH)):
            keep(s, spots, None)
        else:
            waiting.append((s, spots))
    one = len(out)
    # Pieces of the network without a name come last, so that a named path keeps its name.
    for s, spots in sorted(waiting, key=lambda w: ("own" in w[0], not w[0]["name"])):
        touched = Counter(v for line in spots for x, y in line for _, v in first.near(x, y, 30) if v[0])
        if "own" in s or touched:
            keep(s, spots, None if "own" in s else touched.most_common(1)[0][0])
    print(f"side trails: {one} on the main routes, {len(out) - one} that branch off those, {round(sum(s['miles'] for s in out))} miles", flush=True)
    return sorted(out, key=lambda s: (s["meets"][0][0], s["meets"][0][1] if len(s["meets"][0]) > 1 else 1e9))


# ---------- what the pages say ----------
def town_near(towns, at):
    x, y = at[0] * KX, at[1] * KY
    far, name = min(((math.dist((x, y), xy) * (2 if hamlet else 1), name) for name, hamlet, xy in towns), default=(1e9, ""))
    return f"Near {name}" if far < 16000 else "See the map"


def guide_of(state, trails, told, towns):
    out = {}
    for t in trails:
        mine = TRAILS[state][t["id"]]
        seen = [color for color in mine["blaze"].split("/") if color] if "blaze" in mine else branches.tagged(told[t["id"]])
        a, b = t["lines"][0][0], t["lines"][len(t["legs"]) - 1][-1]
        entry = dict(blaze="/".join(seen) if seen else "", start=town_near(towns, a), end=town_near(towns, b))
        if seen:
            entry["blazes"] = f"{' and '.join(seen).capitalize()}, according to OpenStreetMap."
        if t["kind"] == "Loop":
            turn = sum((q[0] - p[0]) * (q[1] + p[1]) for line in t["lines"][:len(t["legs"])] for p, q in zip(line, line[1:]))
            go = "clockwise" if turn > 0 else "counterclockwise"
        else:
            dx, dy = (b[0] - a[0]) * KX, (b[1] - a[1]) * KY
            go = ("west to east" if dx > 0 else "east to west") if abs(dx) > abs(dy) else ("south to north" if dy > 0 else "north to south")
        entry["way"] = dict(go=go, why="The sources for this map do not favor one.", either=True)
        out[t["id"]] = entry | CAMPING.get(t["id"], {})
    return out


def main():
    state, only = STATE, [name for name in sys.argv[2:] if name != "nowater"]
    if state == "PA":
        data, sides = load("trails.js"), load("sides.js")["sides"]
        inside, out = contains([("PA", data["outline"])]), []
        out = sides_of(data["trails"], Extracts(EXTRACTS, METRIC), load("points.js")["points"], inside, sides)
        return save("near-pa.js", "NEAR = window.NEAR || {}; window.NEAR.PA", {"sides": out})
    osm = Extracts(EXTRACTS, METRIC)
    trails, roads, told, shapes = routes(state, only, osm)
    if only:
        print("river basins:", *basins(shapely.union_all([shapely.LineString(line).simplify(0.01) for t in trails for line in t["lines"]])))
        return
    others = load("trails.js")["trails"]
    states = sorted({s for t in TRAILS[state].values() for s in t.get("states", [state]) + t.get("also", [])})
    area = wgs([border(states).simplify(100)]).iloc[0]
    inside = contains([(state, [list(map(list, g.exterior.coords)) for g in shapely.get_parts(area)])])
    drawn, written = [], []
    for n, (north, some) in enumerate(groups(trails)):
        northern(north)
        file = f"{state}{n + 1 if n else ''}"
        written.append(f"near-{file.lower()}.js")
        used = sorted({road for t in some for *_, road in t["roads"]})
        for t in some:
            t["north"], t["roads"] = north, [[a, b, used.index(road)] for a, b, road in t["roads"]]
        names, measured = measure(some, others)
        points, towns = points_of(some, {t["id"]: shapes[t["id"]] for t in some}, osm)
        sides = sides_of(some, osm, points, inside, away=[t for t in trails if t not in some], drawn=drawn)
        drawn += sides
        save(written[-1], f"NEAR = window.NEAR || {{}}; window.NEAR.{file}", dict(trails=some, roads=[roads[k] for k in used], names=names, profiles=measured, points=points, sides=sides, guide=guide_of(state, some, told, towns)))
    dates = Path(__file__).parent / "fetched.json"
    known = json.loads(dates.read_text()) if dates.exists() else {}
    known[state] = age(NAMES[state])
    dates.write_text(json.dumps(dict(sorted(known.items())), indent=1) + "\n")
    for old in common.DATA.glob(f"near-{state.lower()}*.js"):
        if old.name not in written:
            old.unlink()  # from a time when the state had more files


def groups(trails):
    """The trails in groups from south to north, each with its latitude. A phone gets one group at a time, so none may be too large, and
    distances from east to west are right only close to that latitude."""
    lat = {t["id"]: sum(y for line in t["lines"][:len(t["legs"])] for _, y in line) / sum(len(line) for line in t["lines"][:len(t["legs"])]) for t in trails}
    out = []
    for t in sorted(trails, key=lambda t: lat[t["id"]]):
        if not out or sum(o["mapped"] for o in out[-1]) + t["mapped"] > 800 or lat[t["id"]] - lat[out[-1][0]["id"]] > 2.5:
            out.append([])
        out[-1].append(t)
    order = {t["id"]: n for n, t in enumerate(trails)}
    return [(round(sum(lat[t["id"]] for t in some) / len(some), 1), sorted(some, key=lambda t: order[t["id"]])) for some in out]


if __name__ == "__main__":
    main()

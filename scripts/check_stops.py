"""Is each point in `stops` on the paths of its trail? If one is not, the trail starts at the nearest spot instead, and is too short.

    python scripts/check_stops.py NC VA     for these states, or for all without any

Run it after extracts.py. It prints each point that is more than 200 metres from the paths. That is fine for a trailhead at a road, and
where the lines come from USGS, which this does not look at. Otherwise take the nearest spot that it names.
"""
import json
import math
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from functools import cache

import geopandas as gpd
import shapely

from extracts import HERE, NAMES
from neighbors import TRAILS

FAR, AROUND = 200, 0.06  # metres, and degrees to look in


@cache
def members(state):
    found = json.loads((HERE / f"{NAMES[state]}.routes.json").read_text(encoding="utf-8"))
    return {r["id"]: {m["ref"] for m in r["members"] if m["type"] == "way"} for r in found}


def look(job):
    """How far a point is from the paths, and the spot on them that is nearest."""
    state, trail, (x, y) = job
    wide, best = math.cos(math.radians(y)), (math.inf, None)
    for one in {state, *trail.get("states", [])}:
        file = HERE / f"{NAMES[one]}.ways.parquet"
        if not file.exists():
            continue
        ways = gpd.read_parquet(file, bbox=(x - AROUND, y - AROUND, x + AROUND, y + AROUND), columns=["id", "name", "geometry"])
        if trail.get("rel"):
            ids = {i for r in (trail["rel"] if isinstance(trail["rel"], (list, tuple)) else [trail["rel"]]) for i in members(one).get(r, ())}
            ways = ways[ways.id.isin(ids)]
        else:
            ways = ways[[bool(re.search(trail["ways"][0], str(name or "").lower())) for name in ways.name]]
        for line in ways.geometry:
            line, point = shapely.affinity.scale(shapely.force_2d(line), wide, 1, origin=(0, 0)), shapely.Point(x * wide, y)
            if (off := line.distance(point) * 111_195) < best[0]:
                near = line.interpolate(line.project(point))
                best = off, (round(near.x / wide, 4), round(near.y, 4))
    return best


def main():
    jobs = [(state, tid, t, i, p) for state in sys.argv[1:] or TRAILS for tid, t in TRAILS[state].items() for i, p in enumerate(t.get("stops") or [], 1)]
    for state in {s for state, _, t, _, _ in jobs for s in (state, *t.get("states", []))}:
        if (HERE / f"{NAMES[state]}.routes.json").exists():
            members(state)
    print(len(jobs), "points")
    with ThreadPoolExecutor(4) as pool:
        for (state, tid, t, i, p), (off, near) in zip(jobs, pool.map(look, [(state, t, p) for state, _, t, _, p in jobs])):
            if off > FAR:
                say = f"{off / 1609.34:.2f} miles from the paths, the nearest spot is {near}" if near else "no path of the trail anywhere near"
                print(f"{state} {tid}, point {i} of {len(t['stops'])}, {tuple(p)}: {say}{' (it has lines from USGS)' if t.get('usgs') else ''}", flush=True)


if __name__ == "__main__":
    main()

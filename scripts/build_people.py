"""Estimate how popular the trails are that Wikipedia has no article about. Writes data/people.js.

    python scripts/build_people.py

This counts how many different people have recorded a plant or an animal on iNaturalist within 100 metres of a trail's main route
since 2021. GBIF gives these records to everyone, and counted the same way everywhere they show where people are. They are not
hikers, though: a trail beside a city has more of them. So this is only for the trails without readers on Wikipedia, and the map
calls it an estimate. The trails that have both numbers say how one turns into the other, and how good that is.

Run it after build_popularity.py and link_neighbors.py. It takes some minutes, because GBIF allows only few requests at a time.
The answers are kept in scripts/cache/people.json, with a code for each person and no names.
"""
import hashlib
import json
import math
import statistics
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import shapely
import shapely.ops

from common import CACHE, DATA, load, load_trails, save
from link_neighbors import STATES, near

URL = "https://api.gbif.org/v1/occurrence/search"
DATASET = "50c9509d-22c7-4a22-a47d-8c48425ef4a7"  # iNaturalist Research-grade Observations, https://doi.org/10.15468/ab3s5x
SINCE, TO = 2021, 2026
PIECE, REACH, MOST = 16_000, 100, 5000  # metres of trail in one request, metres beside it, and people in one answer
CORNERS = 140  # GBIF refuses the request if a shape has many more
KEPT = CACHE / "people.json"


def shapes(trail):
    """The land beside a trail, in pieces that GBIF accepts."""
    north = 111_100
    east = 111_320 * math.cos(math.radians(trail.get("north", 41)))

    def cut(part):
        shape = part.simplify(40).buffer(REACH, quad_segs=1)
        # GBIF refuses a shape that crosses itself, and a simpler outline sometimes does.
        for tidy in (shape.simplify(10), shape):
            text = "POLYGON((" + ",".join(f"{x / east:.5f} {y / north:.5f}" for x, y in shapely.geometry.polygon.orient(shapely.Polygon(tidy.exterior), 1.0).exterior.coords) + "))"
            if len(tidy.exterior.coords) <= CORNERS and shapely.from_wkt(text).is_valid:
                yield text
                return
        for a, b in ((0, 0.5), (0.5, 1)):
            yield from cut(shapely.ops.substring(part, a, b, normalized=True))
    for line in trail["lines"][:len(trail["legs"])]:
        whole = shapely.LineString([(x * east, y * north) for x, y in line])
        count = max(1, round(whole.length / PIECE))
        for i in range(count):
            yield from cut(shapely.ops.substring(whole, i / count, (i + 1) / count, normalized=True))


def people(shape):
    """A code for each person who recorded something in this shape."""
    query = urllib.parse.urlencode(dict(datasetKey=DATASET, limit=0, facet="recordedBy", facetLimit=MOST, year=f"{SINCE},{TO}", geometry=shape))
    for wait in (5, 15, 40, 60, 60, None):
        try:
            with urllib.request.urlopen(urllib.request.Request(f"{URL}?{query}", headers={"User-Agent": "trail-map-build/1.0"}), timeout=60) as reply:
                facets = json.load(reply)["facets"]
            break
        except (OSError, ValueError) as error:
            if wait is None or isinstance(error, urllib.error.HTTPError) and error.code == 400:
                raise SystemExit(f"GBIF did not answer: {error}")
            time.sleep(wait)
    names = [one["name"] for one in facets[0]["counts"]] if facets else []
    assert len(names) < MOST, "too many people for one answer"
    time.sleep(0.25)
    return [hashlib.sha1(name.encode()).hexdigest()[:12] for name in names]


def ranks(values):
    order = sorted(range(len(values)), key=values.__getitem__)
    return [order.index(i) for i in range(len(values))]


def main():
    trails = load_trails() + [t for s in STATES for t in near(s)["trails"]]
    links = (DATA / "near-links.js").read_text(encoding="utf-8")
    views = load("popularity.js")["views"] | json.loads(links[links.index("links = ") + 8:links.rindex(";")])["views"]
    kept = json.loads(KEPT.read_text()) if KEPT.exists() else {}
    wanted = {t["id"]: list(shapes(t)) for t in trails}
    todo = [s for parts in wanted.values() for s in parts if s not in kept]
    print(f"{len(trails)} trails, {len(todo)} requests", flush=True)
    with ThreadPoolExecutor(2) as pool:
        for i, (shape, found) in enumerate(zip(todo, pool.map(people, todo)), 1):
            kept[shape] = found
            if i % 50 == 0 or i == len(todo):
                KEPT.write_text(json.dumps(kept))
                print(i, flush=True)
    count = {tid: len({code for s in parts for code in kept[s]}) for tid, parts in wanted.items()}
    both = [tid for tid in count if tid in views]
    x, y = [math.log2(count[tid] + 1) for tid in both], [math.log2(views[tid]) for tid in both]
    grows, low = statistics.linear_regression(x, y)
    off = sorted(abs(low + grows * a - b) for a, b in zip(x, y))
    print(f"{len(both)} trails have both numbers. Their order agrees by {statistics.correlation(ranks(x), ranks(y)):.2f}, where 1 is the same order."
          f" The estimate is off by {off[len(off) // 2]:.1f} stars in the middle, and by up to {off[-1]:.1f}, before the limits of 1 and 5.")
    save("people.js", "PEOPLE", {"since": SINCE, "line": [round(low, 3), round(grows, 3)], "people": {tid: n for tid, n in count.items() if tid not in views}})


if __name__ == "__main__":
    main()

"""Find where the trails of different states meet, and how popular the new ones are. Writes data/near-links.js.

    python scripts/link_neighbors.py

Run it after build_neighbor.py, whenever a state was built again. Wikipedia allows only few requests at a time. Popularity is
counted as in build_popularity.py, over the same 12 months, so that the numbers mean the same. Needs only Python itself.
"""
import json
import math
import time
import urllib.parse
from collections import defaultdict

import common
from build_popularity import URL
from build_profiles import SAMPLE, meetings
from common import DATA, along, ask, index_routes, load, main_route, save
from neighbors import WIKIPEDIA

STATES = sorted(f.stem[5:] for f in DATA.glob("near-*.js") if f.stem not in ("near-pa", "near-links"))  # a big state has several
# Articles about the trail itself, by their exact names, because a redirect is counted apart. A trail with none has no number. The
# pieces of the Appalachian and the Finger Lakes Trail are left out, because the article is about all of it, and so is North
# Fork Mountain, whose article is about the mountain.
ARTICLES = {
    "northville-placid": "Northville–Placid Trail", "long-path": "Long Path", "taconic-crest": "Taconic Crest Trail", "south-taconic": "South Taconic Trail",
    "batona": "Batona Trail", "catoctin": "Catoctin Trail", "paumanok": "Paumanok Path", "cranberry-lake": "Cranberry Lake 50",
    "devils-path": "Devil's Path (hiking trail)", "long-trail": "Long Trail", "cohos": "Cohos Trail", "monadnock-sunapee": "Monadnock-Sunapee Greenway", "wapack": "Wapack Trail",
    "tunxis": "Tunxis Trail", "mattatuck": "Mattatuck Trail", "shenipsit": "Shenipsit Trail", "nipmuck": "Nipmuck Trail", "natchaug": "Natchaug Trail", "pachaug": "Pachaug Trail", "quinnipiac": "Quinnipiac Trail",
    "north-south-ri": "North South Trail (Rhode Island)", "midstate-ma": "Midstate Trail (Massachusetts)", "robert-frost": "Robert Frost Trail", "tully": "Tully Trail", "warner": "Warner Trail", "mahican-mohawk": "Mahican-Mohawk Trail",
    "massanutten": "Massanutten Trail", "wild-oak": "Wild Oak Trail", "sheltowee": "Sheltowee Trace Trail", "pine-mountain-ky": "Pine Mountain State Scenic Trail", "fiery-gizzard": "Fiery Gizzard Trail", "cumberland-trail": "Justin P. Wilson Cumberland Trail State Park",
    "benton-mackaye": "Benton MacKaye Trail", "duncan-ridge": "Duncan Ridge Trail", "art-loeb": "Art Loeb Trail", "bartram": "Bartram Trail", "foothills": "Foothills Trail", "uwharrie": "Uwharrie Trail", "neusiok": "Neusiok Trail",
}


def near(state):
    source = (DATA / f"near-{state}.js").read_text(encoding="utf-8")
    return json.loads(source[source.index(f"NEAR.{state.upper()} = ") + len(state) + 8:source.rindex(";")])


def views(first, last):
    out = {}
    for tid, title in (ARTICLES | WIKIPEDIA).items():
        name, began = urllib.parse.quote(title.replace(" ", "_"), safe=""), time.monotonic()
        try:
            months = ask(URL % (name, first.replace("-", "") + "01", last.replace("-", "") + "28"), keep=True)["items"]
        except (Exception, SystemExit) as error:
            print("no article:", title, error)
            continue
        if len(months) == 12:
            out[tid] = sum(m["views"] for m in months)
            print(f"{out[tid]:>8} {title}", flush=True)
        if time.monotonic() - began > 0.05:  # an answer that was kept needs no pause
            time.sleep(3)
    return out


def main():
    home = [("pa", t) for t in load("trails.js")["trails"]]
    away = [(s, t) for s in STATES for t in near(s)["trails"]]
    links, looked = defaultdict(list), None
    for state, trail in home + away:
        # What is in the same file, and what a new trail meets in Pennsylvania, is there already.
        if state != looked:  # they come state by state
            looked, grid = state, index_routes([t for s, t in away if s != state])
        spots, usual = [], common.KX
        common.KX = 111_320 * math.cos(math.radians(trail.get("north", 41)))  # miles as the trail's own script measured them
        for line, start, miles in main_route(trail):
            points = along(line, max(1, round(miles / SAMPLE / 4)))
            spots += [(start + miles * i / (len(points) - 1), x, y) for i, (x, y) in enumerate(points)]
        common.KX = usual
        if found := meetings(trail["id"], spots, grid):
            links[trail["id"]] = found
            print(trail["id"], found)
    counted = load("popularity.js")
    save("near-links.js", "NEAR = window.NEAR || {}; window.NEAR.links", {"links": links, "views": views(counted["from"], counted["to"])})


if __name__ == "__main__":
    main()

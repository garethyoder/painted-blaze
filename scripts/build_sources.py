"""Write SOURCES.md: where everything on the map is from, trail by trail, and how to get it again.

    python scripts/build_sources.py

It is made from what the other scripts use, so it cannot be out of step with the map: neighbors.py, the files in scripts/states/, and the built data.
Run it last. Do not edit SOURCES.md by hand. Needs only Python itself.
"""
import json
import re
from datetime import date
from pathlib import Path

from common import DATA, load
from extracts import NAMES
from link_neighbors import ARTICLES, STATES, near
from neighbors import CAMPING, LATER, RESEARCH, TRAILS, WIKIPEDIA

ROOT = Path(__file__).parent.parent
DATES = Path(__file__).parent / "fetched.json"  # build_neighbor.py notes there how old the map of each state is
SEEN = "2026-12-28 and 29"  # when somebody read the rules of the states in neighbors.py
KINDS = [
    ("Routes, side trails, places, road walks", "[OpenStreetMap](https://www.openstreetmap.org/copyright), as one file for each state from [Geofabrik](https://download.geofabrik.de/north-america/us.html)", "ODbL", "Every day",
     "Delete `scripts/cache/extracts/<state>.*`, then `extracts.py <state>` and `build_neighbor.py XX`"),
    ("Pieces that OpenStreetMap does not have", "USGS National Digital Trails, the layer *Trails* of [The National Map](https://carto.nationalmap.gov/arcgis/rest/services/transportation/MapServer)", "Public domain", "Now and then", "Delete `scripts/cache/replies/`, then `build_neighbor.py XX`. Only for trails with `usgs` in `neighbors.py`"),
    ("Heights", "USGS 3DEP, from [its server](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer)", "Public domain", "Hardly ever", "The same"),
    ("Streams, rivers and lakes", "USGS NHDPlus HR, as [one file for each river basin](https://prd-tnm.s3.amazonaws.com/index.html?prefix=StagedProducts/Hydrography/NHDPlusHR/)", "Public domain", "Hardly ever", "Delete `scripts/cache/rivers/`, then `build_neighbor.py XX`"),
    ("How reliable water is", "Daily records of the [stream gauges of USGS](https://waterservices.usgs.gov/)", "Public domain", "Every year", "Delete `scripts/cache/gauges.json`, then `gauges.py`, and compare with the limits in `streams.py`"),
    ("Whose land it is", "USGS [PAD-US 4.1](https://www.usgs.gov/programs/gap-analysis-project/science/pad-us-data-overview)", "Public domain", "Every year or two", "Delete `scripts/cache/replies/`, then `build_neighbor.py XX`"),
    ("State borders, towns in questions", "US Census Bureau, TIGERweb and the gazetteer", "Public domain", "Every year", "`build_towns.py`"),
    ("Popularity", "[Wikimedia page views](https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/) of the article about the trail, for 12 months", "CC0", "Every month", "`build_popularity.py`, `link_neighbors.py`, `build_people.py`"),
    ("Popularity without an article", "iNaturalist Research-grade Observations, by way of [GBIF](https://doi.org/10.15468/ab3s5x)", "CC BY-NC 4.0", "Every week", "Delete `scripts/cache/people.json`, then `build_people.py`"),
    ("Names, camping rules, links, official miles", "The pages of agencies and clubs that are named below", "Facts, in our own words", "At any time", "Open the page, compare, and change `scripts/states/xx.json` or `neighbors.py`, with the new day in `checked`"),
]


def host(address):
    return re.sub(r"^www\.", "", re.match(r"https?://([^/]+)", address)[1])


def row(tid, t, built, views, checked):
    rules = CAMPING.get(tid)
    route = " ".join(f"[{n}](https://www.openstreetmap.org/relation/{n})" for n in t.get("rel", [])[:6]) + (f" and {len(t['rel']) - 6} more" if len(t.get("rel", [])) > 6 else "")
    if t.get("ways"):
        route += (" and " if route else "") + ("paths by name" if t["ways"][0] else "paths between chosen points")
    if t.get("usgs"):
        route += " and USGS"
    article = ARTICLES.get(tid) or WIKIPEDIA.get(tid)
    popular = f"[Wikipedia](https://en.wikipedia.org/wiki/{article.replace(' ', '_').replace('(', '%28').replace(')', '%29')})" if article and tid in views else "Estimate"
    links = ", ".join(f"[{host(address)}]({address})" for _, address in rules["links"]) if rules else "**Nobody has checked**"
    if rules and t.get("camp_read") == "search":
        links += " (as a search showed it)"
    holes = [hole[0] for hole in built["between"] if hole and not hole[1]]
    miles = f"{built['mapped']:g}" + (f" ([{t['miles']:g}]({t['miles_from']}))" if t.get("miles") else "") + (f", holes of {', '.join(f'{hole:g}' for hole in holes)}" if holes else "")
    club = f"[{host(t['link'])}]({t['link']})" if t.get("link") else "None"
    return f"| {t['name']} | {route} | {miles} | {club} | {links} | {popular} | {checked} |"


def main():
    built = {t["id"]: t for s in STATES for t in near(s)["trails"]}
    links = (DATA / "near-links.js").read_text(encoding="utf-8")
    views = json.loads(links[links.index('{"links"'):links.rindex(";")])["views"]
    dates = json.loads(DATES.read_text()) if DATES.exists() else {}
    out = [f"""# Where the data is from

<!-- Made by scripts/build_sources.py. Do not edit by hand. -->

This is for whoever keeps the map up to date. It names the source of everything, says how to get it again, and lists each trail outside Pennsylvania with
the pages behind it. [DATA.md](DATA.md) explains how the scripts work together, what is missing, and what can go wrong. Made on {date.today():%B %d, %Y}.

## How to refresh it

One state after another, because the computer needs a lot of memory for each: get its new map, build it, and then run the four scripts that look at all
states together. `XX` stands for the two letters of a state.

```
python scripts/extracts.py <state>        its map, after you deleted the old one
python scripts/build_neighbor.py XX       its trails
python scripts/link_neighbors.py          where trails meet, and the readers on Wikipedia
python scripts/build_people.py            the estimates for the rest
node scripts/build_index.js               the short list that the map starts with
python scripts/whole.py                   says what is missing of each long trail
python scripts/build_sources.py           this page
npm test
```

| What | Source | License | Changes | To get it again |
| --- | --- | --- | --- | --- |"""]
    out += [f"| {' | '.join(k)} |" for k in KINDS]
    out.append("""
Pennsylvania's 29 trails came first and have scripts of their own. Their sources are in the [README](README.md#where-the-data-comes-from), and its closures,
rules and phone numbers are in `data/guide.js`, with a link for each.

## Trail by trail

*Route* has the numbers of the routes in OpenStreetMap. *Miles* are as the map measures them, and in brackets what the club or agency says, with a link to
where. *Holes* are places where no public map has the trail. *Estimate* means that there is no article about the trail.
""")
    for state in sorted(TRAILS, key=lambda s: NAMES[s]):
        some = {tid: t for tid, t in TRAILS[state].items() if tid in built}
        if not some:
            continue
        told = RESEARCH.get(state, {})
        out.append(f"### {NAMES[state].replace('-', ' ').title()}\n\nThe map of OpenStreetMap is from {dates.get(state, 'December 2026')}. " + (f"What the pages say is in `scripts/states/{state.lower()}.json`.\n" if told else "What the pages say is in `scripts/neighbors.py`.\n"))
        out.append("| Trail | Route | Miles | Who looks after it | Camping rules | Popularity | Pages read |\n| --- | --- | --- | --- | --- | --- | --- |")
        out += [row(tid, t, built[tid], views, told["checked"] if tid in told.get("trails", {}) else "2026-12-31" if tid in LATER else SEEN) for tid, t in some.items()]
        if told.get("left_out"):
            out.append("\nLeft out: " + " ".join(f"**{name}:** {why.rstrip('.')}." for name, why in told["left_out"]))
        if told.get("to_check"):
            out.append("\nStill to find out:\n\n" + "\n".join(f"- {what}" for what in told["to_check"]))
        out.append("")
    (ROOT / "SOURCES.md").write_text("\n".join(out) + "\n", encoding="utf-8")
    print(f"SOURCES.md: {sum(1 for line in out if line.startswith('| ')) - len(KINDS)} rows")


if __name__ == "__main__":
    main()

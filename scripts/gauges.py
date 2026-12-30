"""How often does a stream of each kind really run dry? This is what the water ratings in streams.py rest on.

    python scripts/gauges.py 0601 1505     for these river basins (four numbers each)
    python scripts/gauges.py               for all basins that are in scripts/cache/rivers/

The stream maps say which stream each gauge of USGS is on, how much land drains into it, whether the map calls it steady or not, and the
flow that USGS worked out for it. The daily records of the gauges say how many summers had a day without any flow. Summers are June to
October of ten years, and a gauge needs five full ones. The table goes to scripts/cache/gauges.json, one row for each gauge.

At the end it prints what the rule for the states other than Pennsylvania would call these streams, and how often those really ran dry. The
basins where that is far off go to scripts/parched.json, and streams.py rates everything there one level lower.
"""
import json
import sys
import time
import urllib.request
from collections import defaultdict

import pandas as pd

from common import CACHE
from rivers import HERE, fetch
from streams import CHANNEL, PARCHED, SQUARE_MILE, STREAM, rate_elsewhere

FROM, TO = 2015, 2024
URL = "https://waterservices.usgs.gov/nwis/dv/?format=rdb&sites=%s&parameterCd=00060&statCd=00003&startDT=%d-06-01&endDT=%d-10-31&siteStatus=all"
KEPT = CACHE / "gauges.json"


def gauges(basin):
    """The gauges of a basin, with the stream that each is on."""
    home = fetch(basin)
    lines = pd.read_parquet(home / "3.parquet", columns=["nhdplusid", "gnis_name", "ftype", "fcode", "divdasqkm", "streamorde", "qema"])
    return pd.read_parquet(home / "gauges.parquet").merge(lines, on="nhdplusid").assign(basin=basin).to_dict("records")


def records(sites):
    """Share of the summers of each gauge that had a day without flow."""
    request = urllib.request.Request(URL % (",".join(sites), FROM, TO), headers={"User-Agent": "trail-map-build/1.0"})
    try:
        with urllib.request.urlopen(request, timeout=120) as reply:
            text = reply.read().decode()
    except urllib.error.HTTPError as error:
        if error.code == 404:  # none of them has records of those years
            return {}
        raise
    days = defaultdict(lambda: defaultdict(list))
    for line in text.splitlines():
        cells = line.split("\t")
        if cells[0] != "USGS" or len(cells) < 4 or not "06" <= cells[2][5:7] <= "10":
            continue
        try:
            days[cells[1]][cells[2][:4]].append(float(cells[3]))
        except ValueError:
            pass  # ice, or no reading
    full = {site: [min(some) <= 0 for some in years.values() if len(some) >= 145] for site, years in days.items()}
    return {site: [sum(dry), len(dry)] for site, dry in full.items() if len(dry) >= 5}


def judge(known):
    """Compare the ratings with the records."""
    rows = [(basin, rate_elsewhere(r, r["divdasqkm"] / SQUARE_MILE), r["dry"] / r["years"]) for basin, some in known.items() for r in some if r["ftype"] in (STREAM, CHANNEL) and r["divdasqkm"]]
    mean = lambda some: sum(some) / len(some)
    trusted = defaultdict(list)
    for basin, level, dry in rows:
        if level and level >= 3:
            trusted[basin].append(dry)
    parched = sorted(basin for basin, some in trusted.items() if len(some) >= 3 and mean(some) > 0.05)
    PARCHED.write_text(json.dumps(parched) + "\n")
    print(len(rows), "gauges in", len({basin for basin, *_ in rows}), "basins. One level less in", ", ".join(parched) or "none")
    for title, some in (("all", rows), ("the East", [r for r in rows if r[0] < "07"]), ("the rest", [r for r in rows if r[0] >= "07"])):
        by = defaultdict(list)
        for basin, level, dry in some:
            by[max(1, level - (basin in parched)) if level else 0].append(dry)
        print(f"{title}: " + ", ".join(f"rated {level}: {100 * mean(by[level]):.1f}% of the summers had a dry day ({len(by[level])} gauges)" for level in sorted(by, reverse=True)))


if __name__ == "__main__":
    known = json.loads(KEPT.read_text()) if KEPT.exists() else {}
    for basin in sys.argv[1:] or [f.parent.name for f in sorted(HERE.glob("*/gauges.parquet"))]:
        if basin in known:
            continue
        begin, rows = time.time(), gauges(basin)
        rows = [r | {"gageid": str(r["gageid"]).strip()} for r in rows if str(r["gageid"]).strip().isdigit()]
        found = {}
        for i in range(0, len(rows), 40):
            found |= records([r["gageid"].zfill(8) for r in rows[i:i + 40]])
        known[basin] = [r | dict(zip(("dry", "years"), found[r["gageid"].zfill(8)])) for r in rows if r["gageid"].zfill(8) in found]
        KEPT.write_text(json.dumps(known, default=float))
        print(basin, len(rows), "gauges,", len(known[basin]), f"with records, {time.time() - begin:.0f} s", flush=True)
    judge(known)

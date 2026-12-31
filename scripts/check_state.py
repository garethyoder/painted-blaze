"""Check the file of a state in scripts/states/: python scripts/check_state.py mo ks"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).parent / "states"
STATES = set("AL AR AZ CA CO CT DE FL GA IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH NJ NM NV NY OH OK OR PA RI SC SD TN TX UT VA VT WA WI WV WY".split())
KEYS = {"name", "where", "link", "rel", "ways", "loop", "go", "stops", "part", "states", "blaze", "note", "miles", "miles_from", "wikipedia", "camp", "allow", "camp_links", "camp_read", "sources", "limited", "usgs", "ferries"}
COLORS = {"", "white", "blue", "yellow", "red", "orange", "green", "purple", "pink", "brown", "black", "teal", "gray", "gold", "silver", "lime"}


def web(address):
    return isinstance(address, str) and re.fullmatch(r"https?://[^\s\"<>]+", address)


def problems(state):
    try:
        told = json.loads((HERE / f"{state}.json").read_text(encoding="utf-8"))
    except Exception as error:
        return [f"cannot be read: {error}"]
    out = [] if told.get("state") == state.upper() else ["state is wrong"]
    out += [] if re.fullmatch(r"20\d\d-\d\d-\d\d", told.get("checked", "")) else ["checked is not a day"]
    for tid, t in told["trails"].items():
        def bad(what):
            out.append(f"{tid}: {what}")
        if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", tid):
            bad("the id")
        for other in HERE.glob("??.json"):
            if other.stem != state and f'\n    "{tid}": ' in other.read_text(encoding="utf-8"):
                bad(f"{other.name} has the same id")
        if f'"{tid}": dict(' in (HERE.parent / "neighbors.py").read_text(encoding="utf-8") or f'"id":"{tid}"' in (HERE.parent.parent / "data" / "trails.js").read_text(encoding="utf-8"):
            bad("another state has the same id")
        if set(t) - KEYS:
            bad(f"unknown {sorted(set(t) - KEYS)}")
        for key in ("name", "where", "sources"):
            if not t.get(key):
                bad(f"no {key}")
        if bool(t.get("rel")) == bool(t.get("ways")):
            bad("needs either rel or ways")
        if t.get("rel") and not all(isinstance(n, int) for n in t["rel"]):
            bad("rel is not a list of numbers")
        if t.get("ways"):
            try:
                re.compile(t["ways"][0], re.I)
                south, west, north, east = t["ways"][1]
                assert 24 < south < north < 50 and -125 < west < east < -66
            except Exception:
                bad("ways: the pattern, or the box of south, west, north, east")
        if sum(bool(t.get(key)) for key in ("loop", "go", "stops")) != 1:
            bad("needs one of loop, go and stops")
        if t.get("go") and t["go"] not in ("south", "north", "east", "west"):
            bad("go")
        if t.get("stops") and not all(len(p) == 2 and -125 < p[0] < -66 and 24 < p[1] < 50 for p in t["stops"]):
            bad("stops: longitude comes first")
        if t.get("part") and not t.get("stops"):
            bad("part needs stops")
        if t.get("states") and not (state.upper() in t["states"] and set(t["states"]) <= STATES):
            bad("states")
        if t.get("blaze", "") not in COLORS:
            bad(f"blaze {t['blaze']}")
        if "wikipedia" not in t or "miles" not in t:
            bad("wikipedia and miles have to be there, null if nobody knows")
        if t.get("miles") and not web(t.get("miles_from")):
            bad("miles_from")
        if t.get("camp") and not (t.get("camp_links") and t.get("camp_read") in ("page", "search")):
            bad("camp needs camp_links and camp_read")
        if t.get("allow") and (not t.get("camp") or not set(t["allow"].values()) <= {"yes", "limited", "no"}):
            bad("allow")
        for address in [t.get("link"), *(a for _, a in t.get("camp_links", [])), *t.get("sources", [])]:
            if address is not None and not web(address):
                bad(f"address {address}")
        if any(re.search(r"[<>]", str(t.get(key) or "")) for key in ("name", "where", "note", "camp")):
            bad("has a < or >")
    return out


if __name__ == "__main__":
    for state in map(str.lower, sys.argv[1:] or [f.stem for f in sorted(HERE.glob("??.json"))]):
        found = problems(state)
        print(state, "is good" if not found else "\n  ".join(["has problems:", *found]))

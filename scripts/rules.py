"""Put changed camping rules and links of trails into the built data, without building their states again.

    python scripts/rules.py

The rules are in neighbors.py and in scripts/states/. Needs only Python itself, and takes seconds. Then run build_index.js and build_sources.py.
"""
import json
import re

from common import DATA
from neighbors import CAMPING, TRAILS


def main():
    ours = {tid: t for some in TRAILS.values() for tid, t in some.items()}
    for file in sorted(DATA.glob("near-*.js")):
        head, body = re.match(r"(.*?window\.NEAR\.\w+ = |)(.*)", file.read_text(encoding="utf-8"), re.S).groups()
        if not head or "guide" not in (data := json.loads(body.rstrip().rstrip(";"))):
            continue  # Pennsylvania's side trails, and the links between trails
        for t in data["trails"]:
            t["link"] = ours[t["id"]].get("link")
            told = {k: v for k, v in data["guide"][t["id"]].items() if k not in ("camp", "allow", "links")}
            data["guide"][t["id"]] = told | CAMPING.get(t["id"], {})
        new = head + json.dumps(data, separators=(",", ":")) + ";\n"
        if new != file.read_text(encoding="utf-8"):
            file.write_text(new, encoding="utf-8")
            print(file.name)


if __name__ == "__main__":
    main()

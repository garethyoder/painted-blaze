"""Writes data/national.js: one rough line for the whole of each national scenic trail, for the map seen from far away.

    python scripts/build_national.py

The sections on the map stop where a trail shares its way with another trail that is on the map under its own name, as the
North Country Trail does with the Superior Hiking, Buckeye and Finger Lakes Trails. OpenStreetMap has the whole route of each
one as a relation, and that is what is drawn from far out. Needs only Python itself.
"""
import math

from common import OVERPASS, ask, save

# The relations in OpenStreetMap, by the name that sections.js gives the trail. The Ice Age Trail has none for all of it,
# so the map draws its sections.
ROUTES = {
    "Appalachian Trail": [156553],
    "Arizona National Scenic Trail": [2804113],
    "Continental Divide Trail": [921198],
    "Florida Trail": [14480287, 14480288, 14480289, 14480290],
    "New England Trail": [3672563],
    "North Country Trail": [8417747, 11140000, 11140512, 11140513, 11140514, 11140515, 11491081, 13334245],
    "Pacific Crest Trail": [1225378],
    "Pacific Northwest Trail": [11225405],
    "Potomac Heritage Trail": [15525706],
}
# The Natchez Trace trail is five separate pieces along the Parkway. OpenStreetMap does not have them all, so they are from the
# National Park Service's own map layer.
NATCHEZ = ("https://services1.arcgis.com/fBc8EJBxQRMcHlei/ArcGIS/rest/services/NATT_TRANS_NSTTrail/FeatureServer/0/query"
           "?where=1%3D1&outFields=TRLNAME&outSR=4326&f=geojson")
SIDE = ("alternat", "excursion", "approach", "side", "spur", "connection")  # roles of what is not the route itself
ROUGH = 0.004  # degrees, about 400 metres: less than a dot on the screen from that far


def ways_of(relations):
    """The ways that make up these relations and the ones inside them, without side routes."""
    found, ways, waiting = set(), [], list(relations)
    while waiting:
        reply = ask(OVERPASS, data=f"[out:json][timeout:180];relation(id:{','.join(map(str, waiting))});out body;")["elements"]
        found.update(waiting)
        waiting = []
        for relation in reply:
            for member in relation["members"]:
                if member.get("role", "").lower().startswith(SIDE):
                    continue
                if member["type"] == "way":
                    ways.append(member["ref"])
                elif member["type"] == "relation" and member["ref"] not in found:
                    waiting.append(member["ref"])
    ways = list(dict.fromkeys(ways))
    reply = ask(OVERPASS, data=f"[out:json][timeout:240];way(id:{','.join(map(str, ways))});out geom qt;")["elements"]
    return [[(p["lon"], p["lat"]) for p in way["geometry"]] for way in reply]


def join(lines):
    """Puts lines end to end wherever exactly their ends meet."""
    ends = {}
    for i, line in enumerate(lines):
        for end in (line[0], line[-1]):
            ends.setdefault(end, []).append(i)
    used, chains = set(), []
    for i, line in enumerate(lines):
        if i in used:
            continue
        used.add(i)
        chain = list(line)
        for _ in range(2):  # grow at the far end, then turn around and grow at the other
            while True:
                nxt = next((j for j in ends.get(chain[-1], []) if j not in used), None)
                if nxt is None:
                    break
                used.add(nxt)
                more = lines[nxt]
                chain += (more if more[0] == chain[-1] else more[::-1])[1:]
            chain.reverse()
        chains.append(chain)
    return chains


def simplify(line):
    """Douglas-Peucker: drops the points that are less than ROUGH from the line between the ones kept."""
    keep, waiting = {0, len(line) - 1}, [(0, len(line) - 1)]
    while waiting:
        first, last = waiting.pop()
        (ax, ay), (bx, by) = line[first], line[last]
        dx, dy = bx - ax, by - ay
        far, at = 0, None
        for i in range(first + 1, last):
            px, py = line[i][0] - ax, line[i][1] - ay
            t = max(0, min(1, (px * dx + py * dy) / ((dx * dx + dy * dy) or 1)))
            off = math.hypot(px - t * dx, py - t * dy)
            if off > far:
                far, at = off, i
        if far > ROUGH:
            keep.add(at)
            waiting += [(first, at), (at, last)]
    return [[round(v, 3) for v in line[i]] for i in sorted(keep)]


def natchez():
    ways = []
    for feature in ask(NATCHEZ)["features"]:
        label, shape = feature["properties"]["TRLNAME"] or "", feature["geometry"]
        if "Spur" in label or "on-road" in label:
            continue
        for line in shape["coordinates"] if shape["type"] == "MultiLineString" else [shape["coordinates"]]:
            ways.append([(p[0], p[1]) for p in line])
    return ways


def main():
    out = {}
    routes = {name: lambda r=r: ways_of(r) for name, r in ROUTES.items()}
    routes["Natchez Trace National Scenic Trail"] = natchez
    for name, ways in sorted(routes.items()):
        chains = join(ways())
        # Leftovers shorter than a dot are not seen from far out.
        out[name] = [simplify(c) for c in chains if math.dist(c[0], c[-1]) > ROUGH or len(c) > 20]
        print(name, len(out[name]), "lines,", sum(map(len, out[name])), "points")
    save("national.js", "NATIONAL_LINES", out)


main()

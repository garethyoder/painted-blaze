"""Checks the quiz questions in scripts/quiz/ and writes them for the game and for social media.

    python scripts/build_quiz.py

Reads every scripts/quiz/*.json but media.json, and writes data/quiz.js and scripts/quiz/social.csv. A question that breaks
a rule is left out and named. Needs only Python itself. scripts/quiz/README.md has the rules.
"""
import csv
import hashlib
import json
import math
import re

from common import DATA, save

QUIZ = DATA.parent / "scripts" / "quiz"
LEVELS = ("easy", "medium", "hard")
LICENSES = re.compile(r"^(CC0|Public domain|CC BY(-SA)? [0-9.]+)", re.I)
STATES = ("Alabama Arizona Arkansas California Colorado Connecticut Delaware Florida Georgia Idaho Illinois Indiana Iowa "
          "Kansas Kentucky Louisiana Maine Maryland Massachusetts Michigan Minnesota Mississippi Missouri Montana Nebraska "
          "Nevada Hampshire Jersey Mexico York Carolina Dakota Ohio Oklahoma Oregon Pennsylvania Rhode Tennessee Texas Utah "
          "Vermont Virginia Washington Wisconsin Wyoming").split()
PLAIN = {"trail", "the", "national", "scenic", "recreation", "path", "loop", "of", "and", "state"}


def words(text):
    return set(re.findall(r"[a-z0-9]+", text.lower()))


def read_js(name):
    return json.loads((DATA / name).read_text(encoding="utf-8").split("=", 1)[1].strip().rstrip(";"))


def trails():
    old, new = read_js("trails.js"), read_js("index.js")
    old = old if isinstance(old, list) else old["trails"]
    return {t["id"]: t for t in [*old, *new["trails"]]}


def off(at, lines):
    """How far a place is from a trail, in degrees."""
    px, py, best = at[0], at[1], math.inf
    for line in lines:
        for (ax, ay, *_), (bx, by, *_) in zip(line, line[1:]):
            dx, dy = bx - ax, by - ay
            k = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / ((dx * dx + dy * dy) or 1)))
            best = min(best, math.hypot(px - ax - k * dx, py - ay - k * dy))
    return best


def wrong_with(q, known):
    """What is wrong with a question, or None."""
    if q.get("level") not in LEVELS:
        return "no level"
    if not all(isinstance(q.get(k), str) and q[k].strip() for k in ("topic", "q", "right", "fact", "source")):
        return "a part is missing"
    options = [q["right"], *q.get("wrong", [])]
    if len(options) != 4 or len({o.strip().lower() for o in options}) != 4:
        return "not four different answers"
    if len(q["q"]) > 160 or any(len(o) > 70 for o in options) or len(q["fact"]) > 260:
        return "too long"
    if not q["source"].startswith("http"):
        return "no source page"
    if q.get("trail") and q["trail"] not in known:
        return f"no trail called {q['trail']}"
    return None


def early(q, trail):
    """Whether the map may go to the trail before the answer: only if that does not give the answer away."""
    if not trail or q["topic"] in ("geography", "route"):
        return False
    options = " ".join([q["right"], *q["wrong"]])
    if any(state in options for state in STATES) or re.search(r"\bTrail\b|\bPath\b|\bmiles\b", options):
        return False
    return not (words(q["right"]) & words(trail["name"])) - PLAIN


def main():
    known = trails()
    out, seen, left_out = [], [], []
    for path in sorted(QUIZ.glob("*.json")):
        if path.name == "media.json":
            continue
        for q in json.loads(path.read_text(encoding="utf-8")):
            why = wrong_with(q, known)
            mine, answer = words(q.get("q", "")), q.get("right", "").strip().lower()
            if not why and any(len(mine & other) / len(mine | other) > (0.5 if answer == said else 0.85) for other, said in seen):
                why = "asked already"
            if why:
                left_out.append(f"{path.name}: {why}: {q.get('q')}")
                continue
            seen.append((mine, answer))
            trail = known.get(q.get("trail"))
            one = {"id": hashlib.sha1(q["q"].encode()).hexdigest()[:10], **{k: q[k] for k in ("level", "topic", "q", "right", "wrong", "fact", "source")}}
            if trail:
                one["trail"] = q["trail"]
            if early(q, trail):
                one["early"] = True
            # A place that is far from its trail is wrong.
            if trail and q.get("at") and off(q["at"], trail["lines"]) < 0.1:
                one["at"] = [round(v, 4) for v in q["at"]]
            out.append(one)

    photos = {}
    media = QUIZ / "media.json"
    for m in json.loads(media.read_text(encoding="utf-8")) if media.exists() else []:
        file = DATA.parent / m["file"]
        if not (m.get("author") and m.get("page") and LICENSES.match(m.get("license", "")) and m.get("trail") in known and file.is_file() and file.stat().st_size < 300_000):
            left_out.append(f"media.json: {m.get('file')}")
            continue
        photos.setdefault(m["trail"], []).append({k: m.get(k, "") for k in ("file", "shows", "author", "license", "license_url", "page")})

    print("\n".join(left_out))
    print(len(out), "questions:", ", ".join(f"{sum(q['level'] == level for q in out)} {level}" for level in LEVELS))
    print(sum(map(len, photos.values())), "photos of", len(photos), "trails.", len(left_out), "left out")
    save("quiz.js", "QUIZ", {"questions": out, "photos": photos})
    with open(QUIZ / "social.csv", "w", newline="", encoding="utf-8-sig") as file:
        table = csv.writer(file)
        table.writerow(["id", "level", "topic", "trail", "question", "right answer", "wrong 1", "wrong 2", "wrong 3", "fact", "source",
                        "photo", "photo by", "photo license", "license link", "photo page"])
        for q in out:
            photo = photos.get(q.get("trail"), [{}])[0]
            table.writerow([q["id"], q["level"], q["topic"], known[q["trail"]]["name"] if "trail" in q else "", q["q"], q["right"], *q["wrong"],
                            q["fact"], q["source"], *(photo.get(k, "") for k in ("file", "author", "license", "license_url", "page"))])


main()

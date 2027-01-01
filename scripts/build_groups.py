"""Writes data/groups.js: the groups of the trails and what they have coming up. Only Python itself is needed.

  python scripts/build_groups.py                      reads scripts/groups/*.json, gets the calendars, writes data/groups.js
  python scripts/build_groups.py --check FILE [...]   only checks these files and gets their calendars, and writes nothing
"""
import base64, datetime, glob, html, json, os, re, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "data", "groups.js")
AGENT = "Mozilla/5.0 (compatible; trail-map-refresh)"
AHEAD, MOST = 366, 12  # days ahead, and events kept for one group


def web(url):
    return isinstance(url, str) and re.match(r"https?://[^\s\"<>]+$", url) is not None


def day(text):
    try:
        return datetime.date.fromisoformat(text)
    except (TypeError, ValueError):
        return None


def tidy(text, most=140):
    text = html.unescape(html.unescape(text or ""))
    text = " ".join(re.sub(r"<[^>]+>", " ", text).split())
    text = re.sub(r"\s*\S+@\S+\.\w+", "", text)  # the project is public: no email addresses
    return text if len(text) <= most else text[: most - 1].rstrip() + "…"


def get(url):
    request = urllib.request.Request(re.sub(r"^webcal:", "https:", url), headers={"User-Agent": AGENT})
    with urllib.request.urlopen(request, timeout=30) as reply:
        return reply.read(5_000_000).decode("utf-8", "replace")


def when(params, value):
    """The day of an iCalendar time. A time in UTC is moved back 6 hours, to be on the right day in the 48 states."""
    if "T" in value and value.endswith("Z"):
        return (datetime.datetime.strptime(value, "%Y%m%dT%H%M%SZ") - datetime.timedelta(hours=6)).date()
    return datetime.datetime.strptime(value[:8], "%Y%m%d").date()


def from_ical(text, home):
    if "BEGIN:VCALENDAR" not in text:
        raise ValueError("not a calendar")
    text = re.sub(r"\r?\n[ \t]", "", text)
    events, repeats = [], 0
    for block in re.findall(r"BEGIN:VEVENT(.*?)END:VEVENT", text, re.S):
        fields = {}
        for line in block.strip().splitlines():
            name, _, value = line.partition(":")
            name, _, params = name.partition(";")
            fields.setdefault(name.upper(), (params, value.strip()))
        if fields.get("STATUS", ("", ""))[1].upper() == "CANCELLED" or "DTSTART" not in fields:
            continue
        if "RRULE" in fields:
            repeats += 1
            continue
        plain = lambda key: fields.get(key, ("", ""))[1].replace("\\n", " ").replace("\\,", ",").replace("\\;", ";").replace("\\\\", "\\")
        start = when(*fields["DTSTART"])
        end = when(*fields["DTEND"]) if "DTEND" in fields else start
        if "DTEND" in fields and "T" not in fields["DTEND"][1]:
            end -= datetime.timedelta(days=1)  # a whole day ends the day before the one that is written
        link = plain("URL")
        events.append({"title": plain("SUMMARY"), "start": start, "end": end, "where": plain("LOCATION"), "link": link if web(link) else home})
    return events, repeats


def from_squarespace(text, home):
    data = json.loads(text)
    if "upcoming" not in data and "items" not in data:
        raise ValueError("not a Squarespace events page")
    root = re.match(r"https?://[^/]+", home).group(0)
    date = lambda ms: (datetime.datetime(1970, 1, 1) + datetime.timedelta(milliseconds=ms, hours=-6)).date()
    events = []
    for item in data.get("upcoming") or data.get("items") or []:
        if "startDate" in item:
            events.append({"title": item.get("title"), "start": date(item["startDate"]), "end": date(item.get("endDate", item["startDate"])),
                           "where": (item.get("location") or {}).get("addressTitle", ""), "link": root + item.get("fullUrl", "")})
    return events, 0


def calendars_on(page):
    """The public Google calendars that a page shows. Some are named by someone's email address, which is not kept in this project."""
    page = html.unescape(page)
    found = re.findall(r"calendar/embed\?[^\"'\s<>]+", page) + re.findall(r"calendar/ical/[^/\"'\s<>]+", page)
    ids = []
    for one in found:
        if one.startswith("calendar/ical/"):
            ids.append(urllib.parse.unquote(one.split("/")[2]))
            continue
        for src in urllib.parse.parse_qs(one.split("?", 1)[1]).get("src", []):
            if "@" not in src:  # Google also writes it in base64
                src = base64.b64decode(src + "=" * (-len(src) % 4)).decode("utf-8", "replace")
            ids.append(src)
    return sorted({i for i in ids if "@" in i and "#holiday" not in i})


def read_feed(group, feed):
    home = group.get("events") or group["web"]
    if feed["type"] == "google":
        ids = calendars_on(get(feed["url"]))
        if not ids:
            raise ValueError("no Google calendar on the page")
        events, repeats = [], 0
        for one in ids:
            some, more = from_ical(get(f"https://calendar.google.com/calendar/ical/{urllib.parse.quote(one)}/public/basic.ics"), home)
            events += some
            repeats += more
        return events, repeats
    if feed["type"] == "ical":
        return from_ical(get(feed["url"]), home)
    return from_squarespace(get(feed["url"] + ("&" if "?" in feed["url"] else "?") + "format=json"), feed["url"])


def check(path, data, ids):
    wrong = []
    say = lambda text: wrong.append(f"{os.path.basename(path)}: {text}")
    if not day(data.get("checked")):
        say("`checked` is not a date")
    for gid, g in data.get("groups", {}).items():
        if not re.match(r"[a-z0-9-]+$", gid):
            say(f"{gid}: not an id")
        for key in ("name", "web", "source", "trails"):
            if not g.get(key):
                say(f"{gid}: no `{key}`")
        for key in ("web", "source", "events"):
            if g.get(key) and not web(g[key]):
                say(f"{gid}: `{key}` is not an address")
        for trail in g.get("trails", []):
            if ids and trail not in ids:
                say(f"{gid}: no trail `{trail}`")
        for feed in g.get("feeds", []):
            if feed.get("type") not in ("ical", "google", "squarespace", "rss") or feed.get("what") not in ("events", "news") or not web(feed.get("url")):
                say(f"{gid}: a feed is not right: {feed}")
        if re.search(r"[\w.+-]+(@|%40)(?!group\.calendar\.google\.com)[\w-]+\.[a-z]{2,}", json.dumps(g)):
            say(f"{gid}: an email address is in it. For a Google calendar, use the type `google` with the page that shows it")
        for event in g.get("listed", []):
            start = day(event.get("start"))
            if not event.get("title") or not start or not web(event.get("link")) or (event.get("end") and not (day(event["end"]) and day(event["end"]) >= start)):
                say(f"{gid}: a listed event is not right: {event}")
    return wrong


def trail_ids():
    ids = set()
    for name in ("trails.js", "index.js"):
        with open(os.path.join(ROOT, "data", name), encoding="utf-8") as f:
            ids.update(re.findall(r'"id":\s*"([a-z0-9-]+)"', f.read()))
    return ids


def before():
    """What was read the last time, by feed, so that a site that is down does not lose its events."""
    try:
        with open(OUT, encoding="utf-8") as f:
            old = json.loads(f.read().split("window.GROUPS = ", 1)[1].rstrip().rstrip(";"))
        return {g["web"]: g.get("soon", []) for g in old["groups"]}
    except (OSError, IndexError, ValueError, KeyError):
        return {}


def main(args):
    checking = args[:1] == ["--check"]
    paths = args[1:] if checking else sorted(glob.glob(os.path.join(ROOT, "scripts", "groups", "*.json")))
    ids, wrong, groups, read = trail_ids(), [], {}, []
    for path in paths:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        wrong += check(path, data, ids)
        read.append(data.get("checked", ""))
        for gid, g in data.get("groups", {}).items():
            one = groups.setdefault(gid, {**g, "trails": [], "feeds": [], "listed": []})
            one["trails"] += [t for t in g.get("trails", []) if t not in one["trails"]]
            one["feeds"] += [x for x in g.get("feeds", []) if x["url"] not in [y["url"] for y in one["feeds"]]]
            one["listed"] += g.get("listed", [])
            one["events"] = one.get("events") or g.get("events")
    if wrong:
        sys.exit("\n".join(wrong))

    today = datetime.date.today()
    feeds = [(gid, feed) for gid, g in groups.items() for feed in g["feeds"] if feed["type"] != "rss"]

    def one(pair):
        try:
            return pair, read_feed(groups[pair[0]], pair[1]), None
        except Exception as error:  # a site that is down or has changed must not stop the rest
            return pair, None, f"{type(error).__name__}: {error}"

    with ThreadPoolExecutor(8) as pool:
        results = list(pool.map(one, feeds))
    found, failed = {gid: [] for gid in groups}, set()
    for (gid, feed), result, error in results:
        if error:
            failed.add(gid)
            print(f"NOT READ {gid}: {feed['url']} ({error})")
            continue
        events, repeats = result
        found[gid] += events
        coming = sum(1 for e in events if e["end"] >= today)
        print(f"{gid}: {coming} coming, {len(events) - coming} past" + (f", {repeats} repeating ones left out" if repeats else ""))

    old, out = before(), []
    for gid, g in sorted(groups.items()):
        events = found[gid] + [{**e, "start": day(e["start"]), "end": day(e.get("end") or e["start"])} for e in g["listed"]]
        if gid in failed:
            events += [{**e, "start": day(e["start"]), "end": day(e.get("end") or e["start"])} for e in old.get(g["web"], [])]
        soon, seen = [], set()
        for e in sorted(events, key=lambda e: (e["start"], tidy(e["title"]))):
            key = (e["start"], tidy(e["title"]).lower())
            if e["end"] < today or (e["start"] - today).days > AHEAD or key in seen or not key[1]:
                continue
            seen.add(key)
            row = {"title": tidy(e["title"]), "start": e["start"].isoformat(), "link": e["link"]}
            if e["end"] > e["start"]:
                row["end"] = e["end"].isoformat()
            if tidy(e.get("where", "")):
                row["where"] = tidy(e["where"], 80)
            soon.append(row)
        row = {"name": g["name"], "web": g["web"], "trails": g["trails"]}
        if g.get("events"):
            row["events"] = g["events"]
        subscribe = [{"type": x["type"], "what": x["what"], "url": x["url"]} for x in g["feeds"] if x["type"] in ("ical", "rss")]
        if subscribe:
            row["feeds"] = subscribe
        if soon:
            row["soon"] = soon[:MOST]
        out.append(row)

    print(f"{len(out)} groups, {len({t for g in out for t in g['trails']})} trails, {sum(len(g.get('soon', [])) for g in out)} events")
    if checking:
        return
    with open(OUT, "w", encoding="utf-8", newline="\n") as f:
        f.write("// Made by scripts/build_groups.py from scripts/groups/. Do not edit.\n")
        f.write("window.GROUPS = " + json.dumps({"read": today.isoformat(), "groups": out}, ensure_ascii=False, separators=(",", ":")) + ";\n")


main(sys.argv[1:])

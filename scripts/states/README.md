# One file for each state

`xx.json` says which backpacking trails of a state are on the map, and where every fact about them is from. `neighbors.py` reads these files, and
has the states that came first. `python scripts/check_state.py xx` checks a file, and `python scripts/check_stops.py XX` whether the points in `stops` are on the paths.

```json
{
  "state": "MO",
  "checked": "2026-12-29",
  "trails": {
    "berryman": {
      "name": "Berryman Trail",
      "where": "Mark Twain National Forest, near Potosi",
      "link": "https://www.fs.usda.gov/...",
      "rel": [1234567],
      "loop": true,
      "blaze": "white",
      "miles": 24, "miles_from": "https://...",
      "wikipedia": null,
      "camp": "You may camp in the forest, 100 feet or more from the trail and water.",
      "allow": {"Mark Twain National Forest": "yes"},
      "camp_links": [["Berryman Trail, from the Forest Service", "https://..."]],
      "camp_read": "page",
      "sources": ["https://..."]
    }
  },
  "left_out": [["Katy Trail", "A rail trail, and most of its places to sleep are in towns"]],
  "to_check": ["What nobody could find out, in words"]
}
```

| Field | What it is |
| --- | --- |
| the id | Small letters, numbers and `-`. No two trails on the whole map have the same, and it never changes later. If a trail is on the map in pieces, the state or region is in it: `pacific-crest-or` |
| `name` | As the club or agency calls it. In pieces: `Pacific Crest Trail (Oregon)` |
| `where` | One line about the area and, if it is a line, its two ends |
| `link` | The page of the club or agency that looks after it, which somebody opened. `null` if there is none |
| `rel` | The relations in OpenStreetMap that make up its line, or |
| `ways` | for a trail without a relation: `["^berryman trail", [south, west, north, east]]`, a pattern for the names of its paths and a box around it in degrees. An empty pattern, `""`, takes every path in the box, and needs `stops` and `part` |
| `loop` | `true`: it ends where it starts |
| `go` | Not for a loop: the end that comes first, `south`, `north`, `east` or `west`. Take the one that the club's guide starts with, or `south` or `west` |
| `stops` | In place of `go`, if the ends are not the points farthest apart, or for a piece of a relation: `[[west, north], [west, north]]`, start and end, in degrees as longitude and latitude. There can be more in between: the route passes them in this order. For a loop out of several trails, the last is the same as the first |
| `part` | `true` with `stops`: the shortest way on mapped paths from one to the next, and nothing else. Also for a piece of a relation whose rest is another trail on the map |
| `usgs` | Only if OpenStreetMap has holes: a pattern, or a list of exact names, for lines from the USGS trail map that fill them. It needs `ways`, for its box |
| `ferries` | `true` if the holes in its line are rides on a ferry, so that its page says so |
| `states` | All states that it is mapped in, if there are more than this one: `["CO", "NM"]` |
| `blaze` | A color only if a source says so. `""` if none does |
| `note` | One short line for the list, if there is something to know |
| `miles` | What the club or agency says, and `miles_from` where. The map measures for itself. This is to find mistakes |
| `wikipedia` | The exact title of the article in English about this trail as a whole, not about a park or a mountain, and not a redirect. `null` if there is none, or if the map has only a piece of the trail that the article is about |
| `camp` | The rules for camping, in short, plain sentences. Only what an official page says. If only a part was checked, the last sentence is *Nobody has checked the rules of ... for this map yet.* `null` if nothing was found |
| `allow` | What that means for the land along the trail, by a part of its name: `"yes"`, `"limited"` (only at certain places, or with a permit) or `"no"`. `"*"` is all of it. Leave out what is not known |
| `camp_links` | The official pages with the rules, with a name for each |
| `camp_read` | `page` if somebody read the page itself, `search` if only what a search showed of it |
| `sources` | Every page that something here is from |

# Trail groups and their events

Which clubs and associations look after which trails, and where their events are from. One file for each region. `python scripts/build_groups.py`
reads all of them, gets the calendars, and writes `data/groups.js`.

```json
{
  "checked": "2027-01-01",
  "groups": {
    "susquehannock-trail-club": {
      "name": "Susquehannock Trail Club",
      "web": "https://stc-hike.org/",
      "source": "https://stc-hike.org/about",
      "events": "https://stc-hike.org/events/",
      "feeds": [{ "type": "ical", "url": "https://stc-hike.org/events/?ical=1", "what": "events" }],
      "trails": ["susquehannock"],
      "listed": [{ "title": "Work weekend", "start": "2027-05-01", "end": "2027-05-02", "where": "Cross Fork", "link": "https://stc-hike.org/events/" }]
    }
  },
  "none": [["some-trail-id", "The Forest Service looks after it, and no group was found"]],
  "to_check": ["What nobody could find out, in words"]
}
```

The block above only shows the shape. Its addresses and its event are made up.

| Field | What it is |
| --- | --- |
| the id | Small letters, numbers and `-`, from the group's full name. A group that is in two files has the same id in both, and the script puts them together |
| `name` | As the group calls itself |
| `web` | Its home page, which somebody opened |
| `source` | The page that shows that this group looks after, builds or cares for these trails |
| `events` | Its page of events, outings or work trips, or `null` |
| `feeds` | What the script or a hiker can read. `ical`: a calendar, which the script reads. `google`: a page that shows a Google calendar, which the script finds there and reads. Use it when the calendar is named by an email address, which is never saved here. `squarespace`: an events page of a Squarespace site, which the script reads with `?format=json`. `rss`: news, which the map only links to, because its dates are when something was written, not when it happens. `what` is `events` or `news` |
| `trails` | Ids of trails on the map |
| `listed` | Only events that no feed has, typed from a page. `start` and `end` are `YYYY-MM-DD`, with the year as the page says it. A date without a year is left out. `link` is the page where it says so |
| `none` | Trails that somebody looked for and found no group |

A national forest or state park is not a group. A "Friends of" group of one is.

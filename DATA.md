# Refreshing the trail data

Where the data of each state comes from, how to get it again, and what went wrong last time. For whoever refreshes the map.
[README.md](README.md) names every source.

## In short

The scripts need Python with a few packages, best in an environment of its own:

    pip install geopandas pyarrow pyogrio scipy shapely osmium

| To refresh | Run | Writes |
| --- | --- | --- |
| Pennsylvania | The scripts under *Update the data* in the README, in order | `data/trails.js` and the files beside it |
| Paths off Pennsylvania's side trails | `python scripts/build_neighbor.py PA` | `data/near-pa.js` |
| Another state, by its two letters | `python scripts/build_neighbor.py NY`, and so on. Delaware's trail is in `MD` | `data/near-ny.js`, and so on |
| Where trails of different states meet, and how many people read about them | `python scripts/link_neighbors.py`, after any of the above | `data/near-links.js` |
| The estimate of how popular the other trails are | `python scripts/build_people.py`, after that | `data/people.js` |
| The short list that the map starts with | `node scripts/build_index.js`, always last | `data/index.js` |
| The page with the source of every trail | `python scripts/build_sources.py`, after that | [SOURCES.md](SOURCES.md) |

The lines of the whole national scenic trails, for the map seen from far, are made apart too: `python scripts/build_national.py` asks
OpenStreetMap for the route relation of each and writes `data/national.js`. The relation numbers are in the script. The Natchez Trace
trail is instead from the National Park Service's map layer `NATT_TRANS_NSTTrail`, which has all five of its pieces. The trail list
has only three of them (Potkopinu and Blackland Prairie are left out). The Ice Age Trail has
none for all of it.

The quiz questions are in `scripts/quiz/`, each with the page it is from, and its photos are from Wikimedia Commons with their
licenses in `media.json`. `python scripts/build_quiz.py` writes `data/quiz.js`. See [scripts/quiz/README.md](scripts/quiz/README.md).

The clubs and associations of the trails, and their events, are refreshed apart from the rest: `python scripts/build_groups.py`, which needs
only Python. [scripts/groups/README.md](scripts/groups/README.md) has the sources, and `.claude/skills/refresh-events/SKILL.md` the steps.

1. **Delete `replies/`, `extracts/`, `rivers/` and `people.json` in `scripts/cache/` first**, or you get the old data again. The scripts
   keep everything there, so that one that stopped halfway goes on where it was.
2. Run `python scripts/extracts.py` with one state after another, such as `north-carolina`. It gets OpenStreetMap for the state, up to
   500 MB, and picks out what the map needs. A big state takes 10 to 20 minutes and 1.5 GB of memory. Then build each state, which takes a
   few minutes. **Never do two of these at the same time** on a computer with 16 GB.
3. Then run the last three scripts of the table, in that order. A test fails if the short list is not made from the newest data.
4. Read what it prints. Each trail has its miles, side trails, road miles and gaps. Compare them with the table below.
5. Run `npm test`, open the map, and look at each trail that changed.
6. Raise the version, as AGENTS.md says, and put the new date in *Last refreshed*.

To try one trail without writing anything: `python scripts/build_neighbor.py NY devils-path`.

**A refresh can move miles.** Trips, markers and saved stretches are kept by mile. If a main route gets a new line, a camp that
someone planned at mile 12 can end up beside the trail. So refresh when there is a reason, and not for its own sake.

## How it fits together

- `scripts/neighbors.py` is the list of trails in 18 states of the East: name, area, link, and which OpenStreetMap relations make up the line. **To add a
  trail, add a line there** and run its state. Its id may never change, because trips are saved under it.
- `scripts/states/xx.json` is the same for each of the other states, with the camping rules, the source of each and the day when somebody read it.
  [Its README](scripts/states/README.md) says what goes in, and `python scripts/check_state.py xx` finds mistakes.
- A big state has several files, such as `near-ca.js` and `near-ca2.js`, because a phone should not have to load all of it at once.
- `scripts/build_neighbor.py` does the rest for one state, and writes one file with everything about it.
- `join.js` adds those files to Pennsylvania's. Pennsylvania's own files stay as they are.
- **The map does not start with all of it.** `data/index.js` has a rough line of each trail, its guide, and what the list, the filters and
  the search have to know. The file of a state comes when someone opens a trail there, comes close to one on the map, or has a trip, a
  favorite or a saved map there. What `index.js` says about a trail is counted by `ask.js` itself, so both always agree.
- `CAMPING` in `neighbors.py` has the camping rules, with their sources. It is written by hand. After a change there, `python scripts/rules.py`
  puts the rules and links into the built files in seconds. A trail in `LATER` was read on December 31, 2026. The Forest Service and some states let no program open their pages, so
  those rules are from what a search showed of the page: look at the page itself when you check them again.
- `also` in `neighbors.py` is for a trail that goes into the District of Columbia, which is not one of the map's states. Without it the line ends at the border.
- **Links can go bad.** The address of the Cross Rivendell Trail belongs to someone else now, and led to a page that has nothing to do with it.

### Side trails, and trails off the side trails

For each trail the script asks for every named or blazed path within 5 miles, and sorts them in two steps:

1. Paths that touch a main route. The trail's page lists them with their miles.
2. Paths that touch one of those. They have `via`, the name of the side trail that they branch off. They are there so that people can
   put together shorter loops.

It leaves out bicycle paths, paths over 16 miles, paths under about 260 feet, and those that lie on the main route.

## Sources

| What | Source | Good to know |
| --- | --- | --- |
| Routes, side trails, places, road walks | OpenStreetMap, from the daily state extracts of download.geofabrik.de | `scripts/extracts.py`. A trail that runs through another state needs that state's extract too: see `EXTRACTS` in `build_neighbor.py` |
| Heights | USGS 3DEP | A sample every 0.025 mile |
| Streams, rivers and lakes | USGS NHDPlus HR, as one file for each river basin | `scripts/rivers.py` gets the basins that the trails cross. The server of USGS has the same maps, but it was down for hours. How they are rated is below, under *Water* |
| Whose land it is | USGS PAD-US 4.1, the layer `Fee_Managers_PADUS` | It misses some land. Where it knows nothing, the page says so |
| State borders | US Census Bureau, TIGERweb | Cut trails at the state line |
| Towns in questions | US Census Bureau gazetteer, in `build_towns.py` | A town in Pennsylvania wins over one with the same name elsewhere |
| Popularity | Wikipedia page views | Over the same 12 months as Pennsylvania's. Run `build_popularity.py` first |
| Popularity of trails without an article | iNaturalist Research-grade Observations, by way of [GBIF](https://doi.org/10.15468/ab3s5x), CC BY-NC 4.0 | How many different people recorded a plant or an animal within 100 meters since 2021. Only the counts are published, no names or places. See *The estimated stars* |

### Water

`rate` in `scripts/streams.py` is for Pennsylvania, and was set with 224 stream gauges there. Outside of it that rule is dangerous: in the rest of the
country the streams that it calls *always has water* had a dry day in 15% of the summers, and in one basin in Arizona in 68%. So the other states have
`rate_elsewhere`:

- A stream that the map calls ephemeral, and a lake that it calls intermittent, are left out. An intermittent stream is always *often dry*.
- Where a stream has half a cubic foot a second or more for each square mile that drains to it, Pennsylvania's limits count.
- In a drier place only the amount of water counts: 100 cubic feet a second for *reliable*, and 20 for *small stream*. Nothing there is rated higher.
- In the river basins in `scripts/parched.json` everything gets one level less, because the gauges there show more dry summers than the rule expects.

`python scripts/gauges.py` compares the rule with the daily records of all gauges in the river basins that the map uses, and writes that file. Run it
after new basins came in and before you build a state. The last time, on December 31, 2026, it had 3,872 gauges in 165 of the 179
basins: a dry day in 0.6% of the summers for rivers, 5.5% for reliable, 13.4% for small streams and 39.7% for the lowest rating. 24 basins get one level less. It cannot see springs, or a stream without a gauge.

## The trails

[SOURCES.md](SOURCES.md) lists every trail outside Pennsylvania with its miles, its holes, the numbers of its routes in OpenStreetMap, the pages behind its text,
and what was left out. A script writes it.

### Pennsylvania

The list of its 29 trails is in `scripts/build_trails.py`. 335 paths that branch off its side trails are in `data/near-pa.js`, last refreshed on December 28, 2026.

## What is missing, and why

- **Alaska and Hawaii.** Nobody has looked at those yet.
- **Sunapee-Ragged-Kearsarge Greenway (New Hampshire).** Its club does not allow camping anywhere on it.
- **Walks near cities and rail trails,** such as the Bay Circuit Trail near Boston. They are long, but run from town to town.
- **Pieces of the long trails that are left out.** `python scripts/whole.py` compares each long trail with its whole route on OpenStreetMap, and says what
  is missing by state. On December 31, 2026, these were the only ones of more than 5 miles, and each is left out on purpose:
  - the road walk of the Great Eastern Trail in Georgia (40): OpenStreetMap calls it old, and the trail's own page says that the way through there is still being looked for;
  - segment 9A of the Mountains-to-Sea Trail (16): a second way, mostly on roads, which the trail's friends offer beside the main one. The main one is on the map;
  - the Baker Trail in Pennsylvania (14): our line follows the club's own map, and OpenStreetMap has older ways there;
  - the Potomac Heritage Trail from Georgetown through Washington (about 9): sidewalks and bicycle paths in the city, where nobody can camp. The towpath to Georgetown is on the map;
  - stage 13 of the Hayduke Trail in Zion (11): the East Rim Trail, which a rockfall closed in part.
  What OpenStreetMap itself does not have is not in that list. SOURCES.md has those holes, trail by trail.
- **Notices and phone numbers** of the trails outside Pennsylvania. The link on each page leads to whoever knows them.
- **The Hayduke Trail** is there in part only. Much of it goes over open desert and through washes, where no path is mapped.
- **Streams on Isle Royale (Michigan).** The stream maps of USGS for Lake Superior have none on the island, only lakes. The Greenstone Ridge Trail and the Feldtmann Loop show those.
- **Harriman's many trails.** Two are main trails here. The others are side trails.
- **Finger Lakes Trail.** It is in OpenStreetMap by region, and so it is here.
- **Polluted streams.** Only Pennsylvania's list is used. The pages of the other states say that there is none.
- **Notices, closures, phone numbers and best direction.** Nobody has read the pages of the new trails for these yet.

## Camping rules

Checked on December 28 and 29, 2026, each with its page in `CAMPING`. A trail without an entry there has not been checked, and its page
says so.

Not checked yet, so their pages say that you have to ask:

- **Monongahela and Wayne National Forests.** The Forest Service's site refuses scripts. Open it in a browser.
- **Green Ridge State Forest in Maryland, and Ohio's state parks (Burr Oak, East Fork).** We did not find a page with the rule. The site
  ohiodnr.gov answers scripts with *404*, so those two trails have no link.
- **Batona Trail, Harriman and Bear Mountain, Long Island and the Taconics.** Not found yet.
- **Rhode Island, the state parks of Maine and Tennessee, and the national forests in the South.** Their sites answer scripts with *403*.
  Open them in a browser.
- **The Appalachian Trail in Georgia, North Carolina and Tennessee.** The page of the Appalachian Trail Conservancy is so long that we could
  read only a summary of its last part. Read those entries again first. Georgia requires bear canisters from January 1, 2027.

To add one, read the agency's own page, put the rule and the link into `CAMPING`, and run the state again.

## Traps

- A mapped loop often has a small gap. The script closes gaps of up to 650 feet to find the outside of a loop, but it does not count them
  as trail.
- A wilderness has no official main trail. The main route of Dolly Sods, Otter Creek, Seneca Creek and Cranberry is the outside of the
  network of named paths. All other paths are side trails.
- **Do not use overpass-api.de for whole states.** We tried, and it stopped answering. Pennsylvania's older scripts still use it, for a few
  requests. It answers *406* to a program that does not say what it is.
- An extract ends at the state line. A trail's way through a state without an extract shows up as a gap in this one.
- **The servers of USGS are often slow or down.** That is why the streams come as files. Heights and land still come from a server, and
  answers are kept. It refuses long questions with *403*, so ask in small parts.
- With `nowater` at the end, `build_neighbor.py` leaves the streams out, for trying things. A test fails if a state has no streams.
- Wikipedia counts a redirect apart. Use the exact name of the article. *Link Trail* leads to Pennsylvania's Standing Stone Trail, *North
  Fork Mountain* is about the mountain, and *Mohawk Trail* is about an old route in Massachusetts and not the trail in Connecticut.
- GBIF refuses a shape with many more than 140 corners with *400*, and too many requests with *429*. `build_people.py` does two at a time.
- The site of the Pinhoti Trail Alliance has been taken over by advertising for gambling. Do not link to it.
- **A trail that is closed for repairs** has `highway=construction` in OpenStreetMap, and what it was in `construction`. It is not a road. The tag can
  also be months behind: in December 2026 the stairs at the footbridge of Harpers Ferry still had it, though they opened on
  [November 20](https://www.nps.gov/choh/planyourvisit/byron-bridge.htm). So look at the page of the park before you write a note, as for the
  North Kaibab Trail, which really was closed.
- **The trail map of USGS** answers a search for a name with *403*. Ask it for an area and look for the name yourself, as `national` in
  `scripts/build_neighbor.py` does.
- **A point in `stops` that is beside the path** makes a trail too short, and nothing says so: the route starts at the nearest spot. That cost
  the Appalachian Trail 12 miles at Bly Gap and one at Damascus. `python scripts/check_stops.py` finds such points.
- **Heights on the floor of a narrow canyon** are often those of a wall or the rim. The Narrows of Zion had 5,895 feet of climbing that way, though the route follows
  the river down. Give such a trail `canyon` with the miles that the longest false bump has. A test checks four of them in Utah.
- **A trail that goes along a state line** steps across it again and again, and its first or last miles can end up in neither state. That happened to the North
  Country Trail near Jay Cooke State Park. Look whether the pieces of a long trail meet.
- **Loops whose paths have other names in OpenStreetMap** need `stops` at each junction, `ways` with an empty pattern, and `part`. Then the script takes
  the shortest mapped way from one stop to the next. Compare the miles with the official ones, because it can take a shortcut.

### The estimated stars

Wikipedia has no article about many trails, or only one about the whole trail of which the map shows a piece. Their stars are an estimate
from the people who recorded plants and animals along them. We tried it first on the trails that have both numbers. The order of the two
agreed by 0.71, where 1 is the same order, and miles alone would have given 0.63. People per mile was much worse (0.32), so it was not used. With all 48
states, 119 trails have both numbers, and the order agrees by 0.64. Half of the estimates are off by less than 0.8 stars, and the worst by 6.1, before
the limits of 1 and 5. A trail in a park beside a city comes out too high, because many of the
people there are not hiking the trail. So the map shows an estimate in a dashed box and says where it is from.

# Where the data is from

<!-- Made by scripts/build_sources.py. Do not edit by hand. -->

This is for whoever keeps the map up to date. It names the source of everything, says how to get it again, and lists each trail outside Pennsylvania with
the pages behind it. [DATA.md](DATA.md) explains how the scripts work together, what is missing, and what can go wrong. Made on December 30, 2026.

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
| --- | --- | --- | --- | --- |
| Routes, side trails, places, road walks | [OpenStreetMap](https://www.openstreetmap.org/copyright), as one file for each state from [Geofabrik](https://download.geofabrik.de/north-america/us.html) | ODbL | Every day | Delete `scripts/cache/extracts/<state>.*`, then `extracts.py <state>` and `build_neighbor.py XX` |
| Pieces that OpenStreetMap does not have | USGS National Digital Trails, the layer *Trails* of [The National Map](https://carto.nationalmap.gov/arcgis/rest/services/transportation/MapServer) | Public domain | Now and then | Delete `scripts/cache/replies/`, then `build_neighbor.py XX`. Only for trails with `usgs` in `neighbors.py` |
| Heights | USGS 3DEP, from [its server](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer) | Public domain | Hardly ever | The same |
| Streams, rivers and lakes | USGS NHDPlus HR, as [one file for each river basin](https://prd-tnm.s3.amazonaws.com/index.html?prefix=StagedProducts/Hydrography/NHDPlusHR/) | Public domain | Hardly ever | Delete `scripts/cache/rivers/`, then `build_neighbor.py XX` |
| How reliable water is | Daily records of the [stream gauges of USGS](https://waterservices.usgs.gov/) | Public domain | Every year | Delete `scripts/cache/gauges.json`, then `gauges.py`, and compare with the limits in `streams.py` |
| Whose land it is | USGS [PAD-US 4.1](https://www.usgs.gov/programs/gap-analysis-project/science/pad-us-data-overview) | Public domain | Every year or two | Delete `scripts/cache/replies/`, then `build_neighbor.py XX` |
| State borders, towns in questions | US Census Bureau, TIGERweb and the gazetteer | Public domain | Every year | `build_towns.py` |
| Popularity | [Wikimedia page views](https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/) of the article about the trail, for 12 months | CC0 | Every month | `build_popularity.py`, `link_neighbors.py`, `build_people.py` |
| Popularity without an article | iNaturalist Research-grade Observations, by way of [GBIF](https://doi.org/10.15468/ab3s5x) | CC BY-NC 4.0 | Every week | Delete `scripts/cache/people.json`, then `build_people.py` |
| Names, camping rules, links, official miles | The pages of agencies and clubs that are named below | Facts, in our own words | At any time | Open the page, compare, and change `scripts/states/xx.json` or `neighbors.py`, with the new day in `checked` |

Pennsylvania's 29 trails came first and have scripts of their own. Their sources are in the [README](README.md#where-the-data-comes-from), and its closures,
rules and phone numbers are in `data/guide.js`, with a link for each.

## Trail by trail

*Route* has the numbers of the routes in OpenStreetMap. *Miles* are as the map measures them, and in brackets what the club or agency says, with a link to
where. *Holes* are places where no public map has the trail. *Estimate* means that there is no article about the trail.

### Alabama

The map of OpenStreetMap is from 2026-12-28. What the pages say is in `scripts/neighbors.py`.

| Trail | Route | Miles | Who looks after it | Camping rules | Popularity | Pages read |
| --- | --- | --- | --- | --- | --- | --- |
| Eastern Continental Trail (Alabama) | [20068411](https://www.openstreetmap.org/relation/20068411) | 195 | None | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Pinhoti Trail (Alabama) | [1642836](https://www.openstreetmap.org/relation/1642836) | 167.4 | None | [fs.usda.gov](https://www.fs.usda.gov/r08/alabama/alerts/rules-camping) | Estimate | 2026-12-28 and 29 |

### Connecticut

The map of OpenStreetMap is from 2026-12-28. What the pages say is in `scripts/neighbors.py`.

| Trail | Route | Miles | Who looks after it | Camping rules | Popularity | Pages read |
| --- | --- | --- | --- | --- | --- | --- |
| Appalachian Trail (Connecticut) | [3352289](https://www.openstreetmap.org/relation/3352289) [2991960](https://www.openstreetmap.org/relation/2991960) | 48.7 | [appalachiantrail.org](https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/connecticut/) | [appalachiantrail.org](https://appalachiantrail.org/experience/hike-the-trail/essential-skills/camping-shelters/camping-regulations/) | Estimate | 2026-12-28 and 29 |
| New England Trail (Connecticut) | [3672563](https://www.openstreetmap.org/relation/3672563) | 106.9 | [newenglandtrail.org](https://newenglandtrail.org/) | [newenglandtrail.org](https://newenglandtrail.org/overnight-sites/) | Estimate | 2026-12-28 and 29 |
| Tunxis Trail | [11216234](https://www.openstreetmap.org/relation/11216234) | 44.6, holes of 4.39 | [ctwoodlands.org](https://ctwoodlands.org/) | [portal.ct.gov](https://portal.ct.gov/deep/state-parks/camping/backpack-camping---ct-state-parks-and-forests) | [Wikipedia](https://en.wikipedia.org/wiki/Tunxis_Trail) | 2026-12-28 and 29 |
| Mattatuck Trail | [11161109](https://www.openstreetmap.org/relation/11161109) | 40.5, holes of 4.11 | [ctwoodlands.org](https://ctwoodlands.org/) | [portal.ct.gov](https://portal.ct.gov/deep/state-parks/camping/backpack-camping---ct-state-parks-and-forests) | [Wikipedia](https://en.wikipedia.org/wiki/Mattatuck_Trail) | 2026-12-28 and 29 |
| Mohawk Trail | [11161205](https://www.openstreetmap.org/relation/11161205) | 22.2 | [ctwoodlands.org](https://ctwoodlands.org/) | [portal.ct.gov](https://portal.ct.gov/deep/state-parks/camping/backpack-camping---ct-state-parks-and-forests) | Estimate | 2026-12-28 and 29 |
| Shenipsit Trail | [11242812](https://www.openstreetmap.org/relation/11242812) | 45.2, holes of 0.67, 1.26 | [ctwoodlands.org](https://ctwoodlands.org/) | [portal.ct.gov](https://portal.ct.gov/deep/state-parks/camping/backpack-camping---ct-state-parks-and-forests) | [Wikipedia](https://en.wikipedia.org/wiki/Shenipsit_Trail) | 2026-12-28 and 29 |
| Nipmuck Trail | [11038937](https://www.openstreetmap.org/relation/11038937) [11269394](https://www.openstreetmap.org/relation/11269394) | 35 | [ctwoodlands.org](https://ctwoodlands.org/) | [portal.ct.gov](https://portal.ct.gov/deep/state-parks/camping/backpack-camping---ct-state-parks-and-forests) | [Wikipedia](https://en.wikipedia.org/wiki/Nipmuck_Trail) | 2026-12-28 and 29 |
| Natchaug Trail | [2834748](https://www.openstreetmap.org/relation/2834748) | 17.3 | [ctwoodlands.org](https://ctwoodlands.org/) | [portal.ct.gov](https://portal.ct.gov/deep/state-parks/camping/backpack-camping---ct-state-parks-and-forests) | [Wikipedia](https://en.wikipedia.org/wiki/Natchaug_Trail) | 2026-12-28 and 29 |
| Pachaug Trail | [4783347](https://www.openstreetmap.org/relation/4783347) | 19.7, holes of 0.88, 0.75 | [ctwoodlands.org](https://ctwoodlands.org/) | [portal.ct.gov](https://portal.ct.gov/deep/state-parks/camping/backpack-camping---ct-state-parks-and-forests) | [Wikipedia](https://en.wikipedia.org/wiki/Pachaug_Trail) | 2026-12-28 and 29 |
| Quinnipiac Trail | [239810](https://www.openstreetmap.org/relation/239810) | 19.5 | [ctwoodlands.org](https://ctwoodlands.org/) | [portal.ct.gov](https://portal.ct.gov/deep/state-parks/camping/backpack-camping---ct-state-parks-and-forests) | [Wikipedia](https://en.wikipedia.org/wiki/Quinnipiac_Trail) | 2026-12-28 and 29 |

### Maine

The map of OpenStreetMap is from 2026-12-28. What the pages say is in `scripts/neighbors.py`.

| Trail | Route | Miles | Who looks after it | Camping rules | Popularity | Pages read |
| --- | --- | --- | --- | --- | --- | --- |
| Appalachian Trail (Maine) | [2007932](https://www.openstreetmap.org/relation/2007932) [18319298](https://www.openstreetmap.org/relation/18319298) | 257.8 | [appalachiantrail.org](https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/maine/) | [appalachiantrail.org](https://appalachiantrail.org/experience/hike-the-trail/essential-skills/camping-shelters/camping-regulations/) | Estimate | 2026-12-28 and 29 |
| Grafton Loop Trail | [12608026](https://www.openstreetmap.org/relation/12608026) [2007932](https://www.openstreetmap.org/relation/2007932) | 33.6 | None | [maine.gov](https://www.maine.gov/DACF/parksearch/PropertyGuides/PDF_GUIDE/graftonmahoosucguide.pdf) | Estimate | 2026-12-28 and 29 |
| Great Circle Trail | [15015210](https://www.openstreetmap.org/relation/15015210) | 27.9 | None | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Cutler Coast Loop | paths by name | 8.5 | None | **Nobody has checked** | Estimate | 2026-12-28 and 29 |

### Maryland

The map of OpenStreetMap is from 2026-12-28. What the pages say is in `scripts/neighbors.py`.

| Trail | Route | Miles | Who looks after it | Camping rules | Popularity | Pages read |
| --- | --- | --- | --- | --- | --- | --- |
| Appalachian Trail (Maryland) | [18330829](https://www.openstreetmap.org/relation/18330829) | 39.8 | [appalachiantrail.org](https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/maryland/) | [appalachiantrail.org](https://appalachiantrail.org/experience/hike-the-trail/essential-skills/camping-shelters/camping-regulations/) | Estimate | 2026-12-28 and 29 |
| Catoctin Trail | [6249386](https://www.openstreetmap.org/relation/6249386) | 26.6 | [nps.gov](https://www.nps.gov/cato/planyourvisit/catoctin-national-recreation-trail.htm) | **Nobody has checked** | [Wikipedia](https://en.wikipedia.org/wiki/Catoctin_Trail) | 2026-12-28 and 29 |
| C&O Canal Towpath | paths by name | 178.7, holes of 0.72, 0.31, 0.56, 0.13 | [nps.gov](https://www.nps.gov/choh/) | [nps.gov](https://www.nps.gov/choh/planyourvisit/primitive-campsites.htm) | Estimate | 2026-12-28 and 29 |
| Green Ridge Trail | [11490616](https://www.openstreetmap.org/relation/11490616) | 22.1 | [greateasterntrail.net](http://www.greateasterntrail.net) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Big Savage Mountain Trail | [14870713](https://www.openstreetmap.org/relation/14870713) | 16.4 | [dnr.maryland.gov](https://dnr.maryland.gov/forests/Pages/publiclands/savage_bigsavage.aspx) | [dnr.maryland.gov](https://dnr.maryland.gov/forests/Pages/publiclands/SavageRiver/recreation-trails.aspx) | Estimate | 2026-12-28 and 29 |
| Meadow Mountain Trail | [14870804](https://www.openstreetmap.org/relation/14870804) | 11.7 | [dnr.maryland.gov](https://dnr.maryland.gov/forests/Pages/publiclands/savage_meadowmountain.aspx) | [dnr.maryland.gov](https://dnr.maryland.gov/forests/Pages/publiclands/SavageRiver/recreation-trails.aspx) | Estimate | 2026-12-28 and 29 |
| Tuscarora Trail (Maryland and West Virginia) | [10449263](https://www.openstreetmap.org/relation/10449263) | 69.9 | [patc.net](https://www.patc.net/) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Mason-Dixon Trail (Maryland and Delaware) | [1820324](https://www.openstreetmap.org/relation/1820324) | 73.1, holes of 0.86 | [masondixontrail.org](http://www.masondixontrail.org/) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |

### Massachusetts

The map of OpenStreetMap is from 2026-12-28. What the pages say is in `scripts/neighbors.py`.

| Trail | Route | Miles | Who looks after it | Camping rules | Popularity | Pages read |
| --- | --- | --- | --- | --- | --- | --- |
| Appalachian Trail (Massachusetts) | [2991960](https://www.openstreetmap.org/relation/2991960) | 87.2 | [appalachiantrail.org](https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/massachusetts/) | [appalachiantrail.org](https://appalachiantrail.org/experience/hike-the-trail/essential-skills/camping-shelters/camping-regulations/) | Estimate | 2026-12-28 and 29 |
| New England Trail (Massachusetts) | [3672563](https://www.openstreetmap.org/relation/3672563) | 96.7, holes of 0.91 | [newenglandtrail.org](https://newenglandtrail.org/) | [newenglandtrail.org](https://newenglandtrail.org/overnight-sites/) | Estimate | 2026-12-28 and 29 |
| Midstate Trail (Massachusetts) | [5503042](https://www.openstreetmap.org/relation/5503042) | 90.4 | [midstatetrail.org](https://www.midstatetrail.org/) | [midstatetrail.org](https://www.midstatetrail.org/) | [Wikipedia](https://en.wikipedia.org/wiki/Midstate_Trail_%28Massachusetts%29) | 2026-12-28 and 29 |
| Robert Frost Trail | [2307199](https://www.openstreetmap.org/relation/2307199) | 42.4 | None | **Nobody has checked** | [Wikipedia](https://en.wikipedia.org/wiki/Robert_Frost_Trail) | 2026-12-28 and 29 |
| Tully Trail | [5610590](https://www.openstreetmap.org/relation/5610590) | 22.3 | [thetrustees.org](https://thetrustees.org/content/tully-trail/) | [thetrustees.org](https://thetrustees.org/content/tully-trail/) | [Wikipedia](https://en.wikipedia.org/wiki/Tully_Trail) | 2026-12-28 and 29 |
| Mahican-Mohawk Trail | [7416348](https://www.openstreetmap.org/relation/7416348) | 19.1 | None | **Nobody has checked** | [Wikipedia](https://en.wikipedia.org/wiki/Mahican-Mohawk_Trail) | 2026-12-28 and 29 |
| Warner Trail | [13578647](https://www.openstreetmap.org/relation/13578647) | 31.7 | None | **Nobody has checked** | [Wikipedia](https://en.wikipedia.org/wiki/Warner_Trail) | 2026-12-28 and 29 |

### New Hampshire

The map of OpenStreetMap is from 2026-12-28. What the pages say is in `scripts/neighbors.py`.

| Trail | Route | Miles | Who looks after it | Camping rules | Popularity | Pages read |
| --- | --- | --- | --- | --- | --- | --- |
| Appalachian Trail (New Hampshire) | [18319298](https://www.openstreetmap.org/relation/18319298) [2007932](https://www.openstreetmap.org/relation/2007932) | 146.5 | [appalachiantrail.org](https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/new-hampshire/) | [appalachiantrail.org](https://appalachiantrail.org/experience/hike-the-trail/essential-skills/camping-shelters/camping-regulations/) | Estimate | 2026-12-28 and 29 |
| Cohos Trail | [14765821](https://www.openstreetmap.org/relation/14765821) | 158 | [cohostrail.org](https://www.cohostrail.org/) | [cohostrail.org](https://www.cohostrail.org/) | [Wikipedia](https://en.wikipedia.org/wiki/Cohos_Trail) | 2026-12-28 and 29 |
| Pemigewasset Loop | paths by name | 25.8 | [fs.usda.gov](https://www.fs.usda.gov/whitemountain) | [appalachiantrail.org](https://appalachiantrail.org/experience/hike-the-trail/essential-skills/camping-shelters/camping-regulations/) | Estimate | 2026-12-28 and 29 |
| Monadnock-Sunapee Greenway | [3888871](https://www.openstreetmap.org/relation/3888871) | 47.1 | [msgtc.org](https://www.msgtc.org/) | [msgtc.org](https://www.msgtc.org/shelters/) | [Wikipedia](https://en.wikipedia.org/wiki/Monadnock-Sunapee_Greenway) | 2026-12-28 and 29 |
| Wantastiquet-Monadnock Trail | [19223266](https://www.openstreetmap.org/relation/19223266) | 45.1 | None | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Metacomet-Monadnock Trail (New Hampshire) | [2317544](https://www.openstreetmap.org/relation/2317544) | 17.8 | None | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Wapack Trail | [1606780](https://www.openstreetmap.org/relation/1606780) | 20.7 | [wapack.org](https://wapack.org/) | [wapack.org](https://wapack.org/frequently-asked-questions/) | [Wikipedia](https://en.wikipedia.org/wiki/Wapack_Trail) | 2026-12-28 and 29 |

### New Jersey

The map of OpenStreetMap is from 2026-12-28. What the pages say is in `scripts/neighbors.py`.

| Trail | Route | Miles | Who looks after it | Camping rules | Popularity | Pages read |
| --- | --- | --- | --- | --- | --- | --- |
| Appalachian Trail (New Jersey) | [2007688](https://www.openstreetmap.org/relation/2007688) [18326382](https://www.openstreetmap.org/relation/18326382) | 67.9 | [appalachiantrail.org](https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/new-jersey/) | [appalachiantrail.org](https://appalachiantrail.org/experience/hike-the-trail/essential-skills/camping-shelters/camping-regulations/) | Estimate | 2026-12-28 and 29 |
| Batona Trail | [4129027](https://www.openstreetmap.org/relation/4129027) | 52.7 | None | **Nobody has checked** | [Wikipedia](https://en.wikipedia.org/wiki/Batona_Trail) | 2026-12-28 and 29 |
| Highlands Trail (New Jersey) | [6335422](https://www.openstreetmap.org/relation/6335422) | 124, holes of 0.13, 0.13 | [nynjtc.org](https://www.nynjtc.org/) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |

### New York

The map of OpenStreetMap is from 2026-12-28. What the pages say is in `scripts/neighbors.py`.

| Trail | Route | Miles | Who looks after it | Camping rules | Popularity | Pages read |
| --- | --- | --- | --- | --- | --- | --- |
| Appalachian Trail (New York) | [2007688](https://www.openstreetmap.org/relation/2007688) | 87.9 | [appalachiantrail.org](https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/new-york/) | [appalachiantrail.org](https://appalachiantrail.org/experience/hike-the-trail/essential-skills/camping-shelters/camping-regulations/) | Estimate | 2026-12-28 and 29 |
| Northville-Placid Trail | [4286650](https://www.openstreetmap.org/relation/4286650) | 137.3 | [nptrail.org](https://www.nptrail.org/) | [dec.ny.gov](https://dec.ny.gov/things-to-do/camping/state-land-rules) | [Wikipedia](https://en.wikipedia.org/wiki/Northville–Placid_Trail) | 2026-12-28 and 29 |
| Cranberry Lake 50 | [7580730](https://www.openstreetmap.org/relation/7580730) | 48.8 | [cranberrylake50.org](https://cranberrylake50.org/) | [dec.ny.gov](https://dec.ny.gov/things-to-do/camping/state-land-rules) | [Wikipedia](https://en.wikipedia.org/wiki/Cranberry_Lake_50) | 2026-12-28 and 29 |
| Finger Lakes Trail (Allegany region) | [12725656](https://www.openstreetmap.org/relation/12725656) | 97.5 | [fingerlakestrail.org](https://fingerlakestrail.org/) | [dec.ny.gov](https://dec.ny.gov/things-to-do/camping/state-land-rules), [fingerlakestrail.org](https://fingerlakestrail.org/plan-hikes-finger-lakes-trail/hiking-the-finger-lakes-trail/private-property/) | Estimate | 2026-12-28 and 29 |
| Finger Lakes Trail (western region) | [12725657](https://www.openstreetmap.org/relation/12725657) | 133.3 | [fingerlakestrail.org](https://fingerlakestrail.org/) | [dec.ny.gov](https://dec.ny.gov/things-to-do/camping/state-land-rules), [fingerlakestrail.org](https://fingerlakestrail.org/plan-hikes-finger-lakes-trail/hiking-the-finger-lakes-trail/private-property/) | Estimate | 2026-12-28 and 29 |
| Finger Lakes Trail (eastern region) | [12725658](https://www.openstreetmap.org/relation/12725658) | 155 | [fingerlakestrail.org](https://fingerlakestrail.org/) | [dec.ny.gov](https://dec.ny.gov/things-to-do/camping/state-land-rules), [fingerlakestrail.org](https://fingerlakestrail.org/plan-hikes-finger-lakes-trail/hiking-the-finger-lakes-trail/private-property/) | Estimate | 2026-12-28 and 29 |
| Finger Lakes Trail (Catskill region) | [12725661](https://www.openstreetmap.org/relation/12725661) | 182.2 | [fingerlakestrail.org](https://fingerlakestrail.org/) | [dec.ny.gov](https://dec.ny.gov/things-to-do/camping/state-land-rules), [fingerlakestrail.org](https://fingerlakestrail.org/plan-hikes-finger-lakes-trail/hiking-the-finger-lakes-trail/private-property/) | Estimate | 2026-12-28 and 29 |
| Crystal Hills Trail | [11366018](https://www.openstreetmap.org/relation/11366018) | 46.7 | [fingerlakestrail.org](https://fingerlakestrail.org/) | [dec.ny.gov](https://dec.ny.gov/things-to-do/camping/state-land-rules), [fingerlakestrail.org](https://fingerlakestrail.org/plan-hikes-finger-lakes-trail/hiking-the-finger-lakes-trail/private-property/) | Estimate | 2026-12-28 and 29 |
| Bristol Hills Trail | [3630775](https://www.openstreetmap.org/relation/3630775) | 53.5 | [fingerlakestrail.org](https://fingerlakestrail.org/) | [dec.ny.gov](https://dec.ny.gov/things-to-do/camping/state-land-rules), [fingerlakestrail.org](https://fingerlakestrail.org/plan-hikes-finger-lakes-trail/hiking-the-finger-lakes-trail/private-property/) | Estimate | 2026-12-28 and 29 |
| Letchworth Trail | [12728272](https://www.openstreetmap.org/relation/12728272) | 24.7 | [fingerlakestrail.org](https://fingerlakestrail.org/) | [dec.ny.gov](https://dec.ny.gov/things-to-do/camping/state-land-rules), [fingerlakestrail.org](https://fingerlakestrail.org/plan-hikes-finger-lakes-trail/hiking-the-finger-lakes-trail/private-property/) | Estimate | 2026-12-28 and 29 |
| Onondaga Trail | [5143274](https://www.openstreetmap.org/relation/5143274) | 37.7 | [fingerlakestrail.org](https://fingerlakestrail.org/) | [dec.ny.gov](https://dec.ny.gov/things-to-do/camping/state-land-rules), [fingerlakestrail.org](https://fingerlakestrail.org/plan-hikes-finger-lakes-trail/hiking-the-finger-lakes-trail/private-property/) | Estimate | 2026-12-28 and 29 |
| Link Trail | [4856726](https://www.openstreetmap.org/relation/4856726) | 36, holes of 1.27 | [northcountrytrail.org](https://northcountrytrail.org/) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Long Path | [919642](https://www.openstreetmap.org/relation/919642) [21172472](https://www.openstreetmap.org/relation/21172472) [21371252](https://www.openstreetmap.org/relation/21371252) [20977688](https://www.openstreetmap.org/relation/20977688) [20970921](https://www.openstreetmap.org/relation/20970921) [20970941](https://www.openstreetmap.org/relation/20970941) and 1 more | 370.7, holes of 4.82, 8.35, 1.97, 0.24 | [nynjtc.org](https://www.nynjtc.org/long-path/) | [dec.ny.gov](https://dec.ny.gov/things-to-do/camping/state-land-rules) | [Wikipedia](https://en.wikipedia.org/wiki/Long_Path) | 2026-12-28 and 29 |
| Devil’s Path | [5461814](https://www.openstreetmap.org/relation/5461814) | 22 | [dec.ny.gov](https://dec.ny.gov/) | [dec.ny.gov](https://dec.ny.gov/things-to-do/camping/state-land-rules) | [Wikipedia](https://en.wikipedia.org/wiki/Devil's_Path_%28hiking_trail%29) | 2026-12-28 and 29 |
| Escarpment Trail | [3971080](https://www.openstreetmap.org/relation/3971080) | 22 | [dec.ny.gov](https://dec.ny.gov/) | [dec.ny.gov](https://dec.ny.gov/things-to-do/camping/state-land-rules) | Estimate | 2026-12-28 and 29 |
| Shawangunk Ridge Trail | [3934864](https://www.openstreetmap.org/relation/3934864) | 64.2 | [nynjtc.org](https://www.nynjtc.org/) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Highlands Trail (New York) | [6335422](https://www.openstreetmap.org/relation/6335422) | 42 | [nynjtc.org](https://www.nynjtc.org/) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Ramapo-Dunderberg Trail | [5485397](https://www.openstreetmap.org/relation/5485397) | 21.2, holes of 0.35 | [nynjtc.org](https://www.nynjtc.org/) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Suffern-Bear Mountain Trail | [4266621](https://www.openstreetmap.org/relation/4266621) | 21.6 | [nynjtc.org](https://www.nynjtc.org/) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Taconic Crest Trail | [7041837](https://www.openstreetmap.org/relation/7041837) | 18.6 | [taconichikingclub.org](https://www.taconichikingclub.org/) | **Nobody has checked** | [Wikipedia](https://en.wikipedia.org/wiki/Taconic_Crest_Trail) | 2026-12-28 and 29 |
| South Taconic Trail | [11160927](https://www.openstreetmap.org/relation/11160927) | 14.9 | [nynjtc.org](https://www.nynjtc.org/) | **Nobody has checked** | [Wikipedia](https://en.wikipedia.org/wiki/South_Taconic_Trail) | 2026-12-28 and 29 |
| Westside Overland Trail | [18618250](https://www.openstreetmap.org/relation/18618250) | 27 | [tourchautauqua.com](https://tourchautauqua.com/directory/fred-j-cusimano-westside-overland-trail) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Paumanok Path | [12900097](https://www.openstreetmap.org/relation/12900097) | 120.2 | None | **Nobody has checked** | [Wikipedia](https://en.wikipedia.org/wiki/Paumanok_Path) | 2026-12-28 and 29 |

### Ohio

The map of OpenStreetMap is from 2026-12-28. What the pages say is in `scripts/neighbors.py`.

| Trail | Route | Miles | Who looks after it | Camping rules | Popularity | Pages read |
| --- | --- | --- | --- | --- | --- | --- |
| Shawnee Backpack Trail | [9690607](https://www.openstreetmap.org/relation/9690607) | 36.4 | [dam.assets.ohio.gov](https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/forestry/maps/State_Forest_Guide_Update_10082024.pdf) | [dam.assets.ohio.gov](https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/forestry/maps/State_Forest_Guide_Update_10082024.pdf) | Estimate | 2026-12-28 and 29 |
| Burr Oak Lakeview Trail | [17557030](https://www.openstreetmap.org/relation/17557030) | 21.2 | None | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Wildcat Hollow Trail | [17557029](https://www.openstreetmap.org/relation/17557029) | 14.5 | [fs.usda.gov](https://www.fs.usda.gov/wayne) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Zaleski Backpack Trail | [12876085](https://www.openstreetmap.org/relation/12876085) [12876137](https://www.openstreetmap.org/relation/12876137) [12876119](https://www.openstreetmap.org/relation/12876119) | 16.6 | [dam.assets.ohio.gov](https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/forestry/maps/zaleski_backpack.pdf) | [dam.assets.ohio.gov](https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/forestry/maps/State_Forest_Guide_Update_10082024.pdf) | Estimate | 2026-12-28 and 29 |
| Logan Trail | [19442214](https://www.openstreetmap.org/relation/19442214) [19442276](https://www.openstreetmap.org/relation/19442276) | 16.6 | [dam.assets.ohio.gov](https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/forestry/maps/State_Forest_Guide_Update_10082024.pdf) | [dam.assets.ohio.gov](https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/forestry/maps/State_Forest_Guide_Update_10082024.pdf) | Estimate | 2026-12-28 and 29 |
| Vesuvius Backpack Trail | [9433514](https://www.openstreetmap.org/relation/9433514) | 16.1 | [fs.usda.gov](https://www.fs.usda.gov/wayne) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Archers Fork Trail | paths by name | 13.1, holes of 0.18 | [fs.usda.gov](https://www.fs.usda.gov/wayne) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Steve Newman Worldwalker Perimeter Trail | [17484306](https://www.openstreetmap.org/relation/17484306) | 31.3 | None | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Buckeye Trail (Old Man’s Cave section) | [2104521](https://www.openstreetmap.org/relation/2104521) | 52.7 | [buckeyetrail.org](https://www.buckeyetrail.org/sections/old-mans-cave) | [fs.usda.gov](https://www.fs.usda.gov/r09/wayne/recreation/camping-cabins), [dam.assets.ohio.gov](https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/forestry/maps/State_Forest_Guide_Update_10082024.pdf) | Estimate | 2026-12-28 and 29 |
| Buckeye Trail (New Straitsville section) | [7357823](https://www.openstreetmap.org/relation/7357823) | 61 | [buckeyetrail.org](https://www.buckeyetrail.org/sections/new-straitsville) | [fs.usda.gov](https://www.fs.usda.gov/r09/wayne/recreation/camping-cabins), [dam.assets.ohio.gov](https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/forestry/maps/State_Forest_Guide_Update_10082024.pdf) | Estimate | 2026-12-28 and 29 |

### Rhode Island

The map of OpenStreetMap is from 2026-12-28. What the pages say is in `scripts/neighbors.py`.

| Trail | Route | Miles | Who looks after it | Camping rules | Popularity | Pages read |
| --- | --- | --- | --- | --- | --- | --- |
| North South Trail | [11102215](https://www.openstreetmap.org/relation/11102215) | 73.7 | [dem.ri.gov](https://dem.ri.gov/) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |

### Vermont

The map of OpenStreetMap is from 2026-12-28. What the pages say is in `scripts/neighbors.py`.

| Trail | Route | Miles | Who looks after it | Camping rules | Popularity | Pages read |
| --- | --- | --- | --- | --- | --- | --- |
| Long Trail | [391736](https://www.openstreetmap.org/relation/391736) | 249.7 | [greenmountainclub.org](https://www.greenmountainclub.org/the-long-trail/) | [greenmountainclub.org](https://www.greenmountainclub.org/the-long-trail/) | [Wikipedia](https://en.wikipedia.org/wiki/Long_Trail) | 2026-12-28 and 29 |
| Appalachian Trail (Vermont) | [392991](https://www.openstreetmap.org/relation/392991) | 141.7 | [appalachiantrail.org](https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/vermont/) | [appalachiantrail.org](https://appalachiantrail.org/experience/hike-the-trail/essential-skills/camping-shelters/camping-regulations/) | Estimate | 2026-12-28 and 29 |
| Cross Rivendell Trail | [11507158](https://www.openstreetmap.org/relation/11507158) | 22.4, holes of 2.05, 4.16, 1.05 | [crossrivendelltrail.org](https://www.crossrivendelltrail.org/) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |

### West Virginia

The map of OpenStreetMap is from 2026-12-28. What the pages say is in `scripts/neighbors.py`.

| Trail | Route | Miles | Who looks after it | Camping rules | Popularity | Pages read |
| --- | --- | --- | --- | --- | --- | --- |
| North Fork Mountain Trail | paths by name | 21.6, holes of 1.29 | [fs.usda.gov](https://www.fs.usda.gov/mnf) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Dolly Sods Wilderness | paths by name | 20.4 | [fs.usda.gov](https://www.fs.usda.gov/mnf) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Otter Creek Wilderness | paths by name | 23.4, holes of 0.17 | [fs.usda.gov](https://www.fs.usda.gov/mnf) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Seneca Creek Backcountry | paths by name | 20.4 | [fs.usda.gov](https://www.fs.usda.gov/mnf) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |
| Cranberry Wilderness | paths by name | 17.7 | [fs.usda.gov](https://www.fs.usda.gov/mnf) | **Nobody has checked** | Estimate | 2026-12-28 and 29 |


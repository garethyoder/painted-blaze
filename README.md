# <picture><source media="(prefers-color-scheme: dark)" srcset="icons/logo-dark.svg"><img src="icons/logo.svg" width="360" alt="Painted Blaze"></picture>

**Plan your trip. Follow the blaze.** A trip planner and trail map, built for backpackers.

An interactive map of 580 backpacking trails in all 48 connected states: a flat map and a 3D terrain
view, with satellite, topo, road and hill-shading layers you can switch on and off. It also works as a free app on
an iPhone or Android phone, with a walking mode and maps for places without service.

[REQUIREMENTS.md](REQUIREMENTS.md) lists what it has to do and how far along that is. [AGENTS.md](AGENTS.md) is for
working on the code. [CHANGELOG.md](CHANGELOG.md) says what changed in each version. [SOURCES.md](SOURCES.md) says for every
trail where its data is from, and [DATA.md](DATA.md) how to refresh it.

- **Click a trail** for its page: an elevation chart, climb, walking time, water, camping rules,
  shelters and campsites, parking, food and lodging, connecting trails, notices and phone numbers.
  Drag across the chart, or type two miles, and everything on the page is worked out again for that
  stretch.
- **Long trails** such as the Appalachian Trail have one line in the list, which opens to their sections. Its box shows or
  hides all of them on the map.
- **Zoomed out,** the map names only the national scenic trails, each in one color. The rest show as thin gray lines, and get
  their names as you come closer.
- **A whole long trail:** click its line in the list, or its name or line on the zoomed-out map, to see all of it. The arrow
  opens its sections, and pointing at a
  section lights it up on the map.
- **Trail Trivia:** *Settings*, then *Trail Trivia*. Ten questions, 20 seconds each, on easy, medium or hard. A faster right answer is
  worth more points, up to 1,000. Wrong answers fade one by one. Some questions are answered by tapping a line on the map. After
  each answer there is a short fact with its source, and a photo where there is one. On a computer the keys 1 to 4 answer.
- **Join in:** near the bottom of a trail's page, *Trail groups and events* lists the clubs that look after it, their events
  that are still to come, and their calendar and news feeds to subscribe to.
- **Pick a state** under *Filters* to see only its trails. You can also ask for "a loop in West Virginia".
- **For a shorter route,** open *Side trails and connectors* and *Paths off the side trails* on a trail's page. The second list has
  paths that do not touch the main trail, but one of its side trails. The map shows them, but it does not add up a loop for you.
- **The main trail stands out, in the color of its blazes.** Pick a trail and it is drawn wide, with a dark edge.
  Its side trails, connectors and alternates are thin lines in the color of their own blazes. A dashed gray line
  is a side trail without blazes, or one whose color no source tells. Click one for its name, length, blazes and
  the miles where it meets the main trail, or find it in the list on the trail's page.
- **Ask the search box** in everyday words: "find me a trail that is a loop and is less than 30 miles", "an easy weekend
  trip", "near Scranton with waterfalls". The list and the map keep only the trails that fit, and the list says why. It
  understands miles, days, loops, difficulty, climbing, water, camping, road walks, sights, towns and parts of the state,
  and it works without service. It is a set of rules, not an AI service, and your questions stay on your device.
- **The most popular trail is first in the list.** Nobody counts the hikers, so this goes by how often people read about a
  trail on Wikipedia. The *Stars* in the box, from 1 to 5, show it. They do not say how good the trail is. A dashed box is an estimate,
  for a trail without a page there. It comes from how many people recorded plants and animals along it on iNaturalist.
- **The details of a trail outside Pennsylvania come when you open it,** or when you come close to it on the map. After that they are on your
  device, also without service.
- **Ratings** from hikers, in a filled box, take the place of these stars once five people have rated a trail. Their comments are
  on the trail's page from the first one on. They need the accounts, so a copy of the map without those has no ratings.
- **The map opens on your state,** or the closest one that has trails. The list still has all the trails. It does not ask for
  your location, but goes by where your internet connection comes from, so it can be off.
- **Filters**, under the search box, sort the list and leave out what you do not want: by state, length, shape, climbing, the drive from
  a town, camping, water, road walks, what is on the way and to see, popularity, difficulty, your favorites and what you have not walked.
  Each button says how many trails it leaves, and the map follows at once. What is on stands under the search box, to take off one by one
  or with *Reset all*.
- **Every trail has a direction**: the way most people walk it, or the one its club or a guidebook
  describes. *Reverse* turns the trail around, and then its miles, climb, chart and markers all count from
  the other end.
- **A 3D flyover** follows any trail from above, as a drone would: press *Fly over the trail in 3D* on its
  page. It goes the way the trail runs, so *Reverse* turns it around. Pause it to look around, jump to
  another mile, or pick a stretch and fly only that. Trails over 27 miles are flown faster and from higher
  up; a shorter stretch of one is flown lower and slower. On the way it calls out the steepest climbs, the longest
  water carries, a long road walk and a few sights. The settings and the elevation chart work during the flight.
- **Mile markers** stand every 10 miles when you are zoomed out, and every half mile up close.
- **Road walks** are the parts of a trail with dashes down the middle. Each trail's page lists them,
  with the names of the roads.
- **Points of interest** have their own layers: water, shelters, campsites, parking, vistas,
  waterfalls, landmarks, toilets, food and supplies, and lodging.
- **Water is rated** from a trickle that is often dry in summer to a river that always has water.
- **My trips** has as many trips as you like, also several on one trail. Each has a name, a first day, a goal for each day
  and a note. Pick a trail and press *Plan a trip*. Then right-click the map where you want to stop for the night, or
  click a camp, and choose *Set as goal*. You see the miles, climb, water and camping rules of each day.
- **Mark a trip as completed** when you are back. The map fills in the day and the miles, and you can correct them. *My
  trips* adds up your miles, and the trail shows when you walked it. *Undo* takes it back, and *Walk it again* makes a new
  trip with the same goals.
- **Rate the trail** with one to five stars once a trip is completed, and write some comments. They are saved with the trip.
  With an account, *Post for other hikers* shows them to everyone, without your name. *Stop showing it* takes them back.
- **A heart** makes a trail or a place a favorite. *Favorites*, in the *Filters*, leaves the other trails off the map.
- **Settings**, in the upper right, has the map layers, points of interest, and dark mode. On a computer it also has *Send
  to phone*, which shows a QR code to scan. On a phone it has *Share* instead, which sends the map's link to someone.
- **Dark mode** follows your device until you switch it on or off in the settings.
- **Hide** and **Trail list**, in the upper left on a computer, close and open the list of trails. On a phone, swipe
  down to close the list, *Walk*, *Trips* or *Offline*, and tap its button at the bottom to open it again.
- **About** says who made the site and why, with pictures, and how to support it. It is under the list of trails and in the settings.
- **Terms and conditions** and the **privacy policy** are under the list of trails, and on a phone in the settings.
- **Report a problem** is in the settings, on every trail's page and on every place you click. It opens a
  GitHub issue with the trail, mile and position already filled in. Without a GitHub account you can copy the
  text and send it another way.
- **Request a feature** is above it in the settings. It opens a GitHub issue in the same way, with your idea filled in.

## Open it

On a computer, open `index.html` in a browser. There is nothing to install or build, and no API key. An
internet connection is needed for map tiles.

`python scripts/bundle.py map.html` writes the same map as a single file you can send to someone.

## On a phone

On a computer, choose *Settings*, then *Send to phone*, and scan the code. Or open
**https://paintedblaze.com/** on the phone. Then put it on your home screen. It is free, and
it is not in any app store.

Up to version 0.6.0 the map was at garethyoder.github.io/backpacking-mapper. That address now leads to the new one. If
you have the map from there on your home screen, it goes on working, but gets no more updates. Open it, tap *Save my
things* and then *Open the new address*, and open the file there, under *Offline*.

- **iPhone:** open the link in Safari and tap *Show me how* on the map. Apple does not let a button do it.
  Save your maps in the app that you open from the new icon, not in Safari: the two do not share them.
- **Android:** open the link in Chrome and tap *Add to home screen* on the map. Chrome allows that after
  about half a minute on the page.

What it does there:

- **Save for offline**, on each trail's page, keeps the topo map and hill shading on the phone, and satellite if you
  want it. Pick a stretch first to save only that part. The trails, water, camps and notes are always on the phone.
- **Walk** turns the map with you. It shows how far it is to the next water, camp and your goal, warns you when you
  leave the trail, and can record your hike.
- **Trips** is what *My trips* is on a computer. Hold your finger on the map, or tap a camp, to set a goal. The same way
  you can add your own markers. Walking mode counts down to the goals of the trip that you opened last.
- **Offline** has your maps, hikes (as GPX files), favorite places and markers. *Save my things* puts your trips, favorites,
  markers and hikes in one file, to keep or to open on another device. On a computer it is under *My trips*, so you can
  plan there and take the trip to your phone. *Practice walk* shows how walking mode works without leaving the couch, and
  *Phone check* shows what the phone measures.

Things to know:

- GPS works only while the app is open and the screen is on, so a recording pauses when the phone locks. *Keep the
  screen on* helps, but uses battery. On an iPhone it needs iOS 18.4 or later.
- The Roads layer cannot be saved. The topo map has roads on it.
- With an account (*Settings*, *Sign in or sign up*), your trips, favorites and markers are on all your devices. An account
  is optional. Your position and your recorded hikes always stay on the phone.
- Without an account, everything stays on the phone. If you delete the app, only what you saved in a
  file is left. While you have service, the map servers see which tiles you look at.

## Where the data comes from

| What | Source |
| --- | --- |
| Trail routes | OpenStreetMap (ODbL). In Pennsylvania also DCNR, North Country Trail Association, Rachel Carson Trails Conservancy |
| Side trails and their blazes | OpenStreetMap, National Park Service and Appalachian Trail Conservancy, Pennsylvania DCNR, Mid State Trail Association, North Country Trail Association. Colors that only a club's, park's or forest's page tells are copied by hand into `scripts/blazes.py` |
| Road walks | OpenStreetMap, by way of Overture Maps |
| Heights | USGS 3D Elevation Program |
| Streams, rivers and lakes | USGS NHDPlus High Resolution. Polluted ones: Pennsylvania DEP |
| Other points of interest | OpenStreetMap, National Park Service and Appalachian Trail Conservancy, North Country Trail Association, Rachel Carson Trails Conservancy, Pennsylvania DCNR and Game Commission, USGS |
| Whose land it is | Pennsylvania DCNR and Game Commission, US Forest Service, National Park Service. In the other states, USGS PAD-US |
| State borders | US Census Bureau |
| Trail notes, rules and notices | The trails' and agencies' own pages, copied by hand into `data/guide.js` |
| Trail groups and their events | The groups' own pages and calendars, listed with their addresses in [scripts/groups/](scripts/groups/) |
| Popularity | Wikimedia page views (CC0): reads of each trail's English Wikipedia article in 12 months, without robots |
| Estimated popularity | The number of people with records along the trail in iNaturalist Research-grade Observations, by way of [GBIF](https://doi.org/10.15468/ab3s5x) (CC BY-NC 4.0) |
| Preferred direction | Trail clubs, agencies and guidebooks. The trail's page links to the one used |
| Satellite, topo, roads | USGS The National Map |
| 3D terrain, hill shading | Terrain Tiles on AWS |

No route is drawn by hand. A long trail through several states has an entry for each state or region. Miles are
measured along the line on this map, so they can differ from guidebooks and trail signs.

### How far to trust the water ratings

Each stream is rated by how much land drains into it at the trail, using USGS stream maps. The limits
between the ratings were set with the daily records of 224 stream gauges in Pennsylvania:

| Rating | Summers with a day of no flow |
| --- | --- |
| River or large stream | 0.2% |
| Reliable stream | 3% |
| Small stream | 17% |
| Trickle | 34%, from only 8 gauges |

In the other states the rule is stricter, because much of the West is dry: a wash can drain 500 square miles and have water for
a week in the year. There it also counts how much water USGS worked out for a stream, and whether its map calls it steady. A
stream that the map calls intermittent is always *Often dry*, and one that runs only after rain is left out. In river basins where even
the large streams dry up, everything gets one rating less. Of 3,872 streams with a gauge
in the 179 river basins of these trails, those rated river had a day without water in 0.6% of the summers, reliable ones in 6%, small ones in
13%, and the rest in 40%.

They are estimates. Nobody has checked every stream, and in a drought even a reliable one can stop.
Most springs, taps and wells have no rating, because no source says how reliable they are.

### How far to trust the blaze colors

No color is guessed. In Pennsylvania the map shows 713 side trails, and a source tells the blazes of 253 of them. In the
other states it shows 12,837, and the blazes of 1,466, with the colors that OpenStreetMap has. Sources can be
out of date, and trails do get new blazes, so trust the ones on the trees. A few official connectors are missing
or have gaps, because no public map has them: the East Fork Trail and the South Link Trail near the Susquehannock
Trail System, for example.

### The other states

Their trails are newer on this map, and less is known about them. Nobody has read their notices, phone numbers or best direction
yet, and their pages say where the camping rules are checked only in part, and at which mile the line of a trail has a hole. The map has
no list of polluted streams for these states. [DATA.md](DATA.md) lists what is missing.

### Everything else

Points of interest are only as complete as the maps they come from. Rules, closures and phone numbers
change: the page of each trail says when its notes were read. Use the map for planning, and carry a
current official one.

## Test and publish

    npm install
    npm test
    npm run test:phones

The first set checks the math and the data. The second one walks a trail on a simulated iPhone and Android phone,
checks eight screen sizes and the computer version, and needs `npx playwright install chromium webkit` once. A real
phone still has to show that the compass, GPS and battery do what they should. If you add a file to `index.html`, add it
to the list in `sw.js` too, or it will be missing without service.

The map is on Amazon Web Services: its files are in S3, and CloudFront hands them out. After every merge into the main
branch, `.github/workflows/publish.yml` tests the map and publishes it. `server/` describes everything that it needs
there, and [AGENTS.md](AGENTS.md) says how to change it.

## Update the data

[DATA.md](DATA.md) is the guide to this: what to run for each state, the sources, what is missing, and the traps. For
Pennsylvania, run these in order. The first two and the last one need the extra packages.

    pip install geopandas pyarrow pyogrio scipy shapely
    python scripts/fetch_sources.py
    python scripts/build_trails.py
    python scripts/build_profiles.py
    python scripts/build_points.py
    python scripts/build_sides.py
    python scripts/build_towns.py
    python scripts/build_popularity.py
    python scripts/build_states.py

`build_trails.py` holds the trail list and prints how much of each trail was found, and how much of it
follows roads. `build_profiles.py` adds heights and land, and `build_points.py` the points of interest,
which can be refreshed on its own. `build_sides.py` finds the side trails and uses what the others wrote.
`build_states.py` draws the outlines of the other states, from the US Census Bureau. `build_towns.py` lists the towns that a
question can name, from the same source. `build_popularity.py` counts the last 12 full months, so run it again now and then.
Replies that rarely change are kept in `scripts/cache/replies/`; delete that folder to ask again. If the
Overture release in `fetch_sources.py` has expired, set `OVERTURE_RELEASE` to a current one.

`python scripts/build_groups.py` reads the calendars of the trail groups again and writes `data/groups.js`. It needs only Python.
In Claude Code, `/refresh-events` does it with all its steps.

`data/guide.js` and `scripts/blazes.py` are written by hand. After checking the trails' pages again, change
the `read` date in the guide. Miles run the way its `way` says, so if you change that, turn the trail's
checkpoints in `build_trails.py` around too and run the scripts after it, up to `build_sides.py`, again.

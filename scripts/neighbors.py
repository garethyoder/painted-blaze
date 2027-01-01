"""The trails of the states in the East. Used by build_neighbor.py. DATA.md says how to add or change one. The states that came later each
have a file in scripts/states/, and this script reads those too.

Each trail has:
    name    as its club or agency calls it, with the state if the same trail is on the map more than once
    where   the area it is in
    link    the page of the club or agency that looks after it, or None
    rel     OpenStreetMap route relations that make up its line, or
    ways    names of paths inside a box (south, west, north, east), for a trail that has no relation
    loop    True: the main route is the outside of the loop, and the other lines are side trails. Otherwise it runs from end to end
    states  whose parts are mapped, if that is more than the state of the file
    blaze   only if the relation does not tell it, or if its symbol has letters or a background in another color than the blaze.
            "" if no source does
    go      which of the two ends comes first: "south", "north", "east" or "west". It says nothing about what most people do
    note    a line for the list, if there is something to know
    stops   where it starts, what it passes, and where it ends, for a trail whose ends are not its farthest points. In place of go
    part    True: the trail goes from one of its stops to the other, and the rest of the relation is another trail on this map
    canyon  for a trail on the floor of a narrow canyon: bumps in its heights that are shorter than this many miles are walls, and go
    also    places that are not one of the states of this map, but the trail goes there: DC
    limited True if there are few legal places to camp, by the rules in CAMPING

A trail whose club allows no camping on any of it is not here, such as the Sunapee-Ragged-Kearsarge Greenway ("Overnight camping is
not permitted", srkg.org), because the map is for backpackers. Neither are walks in cities and suburbs, such as the Bay Circuit Trail.
"""
import json
from pathlib import Path

NYNJTC, FLTC = "https://www.nynjtc.org/", "https://fingerlakestrail.org/"
FOREST = "https://www.fs.usda.gov/"
# Its 38 sections, from the north to the south.
SHELTOWEE = [19347856, 19347855, 19347854, 19347853, 19347852, 19347851, 19347459, 19347458, 12256528, 12256527, 12256361, 12041634, 12041542, 12041561, 12041589, 12041643, 12041659, 12041723, 12045459,
             12045460, 12045527, 12045584, 12045585, 12045888, 12045889, 12045890, 12045902, 12212234, 12212235, 12212236, 12212261, 12212262, 12212285, 12256128, 12256129, 12256242, 12256243, 12256244]
CFPA = "https://ctwoodlands.org/"
SODS = r"^(red creek|blackbird knob|breathed mountain|big stonecoal|little stonecoal|rocky point|fisher spring run|rohrbaugh|dunkenbarger|bear rocks|raven ridge|dobbin grade|rocky ridge|wildlife|upper red creek|beaver dam|harman|beaver view|cabin mountain) trail"
OTTER = r"^(otter creek|shavers mountain|green mountain|mylius|possession camp|moore run|turkey run|mcgowan mountain|yellow creek|big spring gap|middle point|hedrick camp|baker sods) trail"
SENECA = r"^(seneca creek|huckleberry|allegheny mountain|horton|lumberjack|high meadows|judy springs|swallow rock|bear hunter|tom lick|north prong|big run|elza|leading ridge|spring ridge) trail"
# The ridges and valleys around the Pemigewasset Wilderness, as the White Mountain Guide goes around it.
PEMI = r"^(?:osseo|franconia ridge|garfield ridge|bondcliff|lincoln woods|wilderness|twinway|the twinway)(?: trail)?$"
CRANBERRY = r"^(north-south|north fork|middle fork|forks of cranberry|little fork|laurelly branch|rough run|cow pasture|birchlog|big beechy|district line|county line|big rough|kennison mountain|frosty gap|pocahontas|tumbling rock|fork mountain|lick branch) trail"

TRAILS = {
    "MD": {
        "appalachian-md": dict(name="Appalachian Trail (Maryland)", where="South Mountain, from the Pennsylvania line to the Potomac River", link="https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/maryland/", rel=[18330829], go="south"),
        "catoctin": dict(name="Catoctin Trail", where="Catoctin Mountain, Frederick County", link="https://www.nps.gov/cato/planyourvisit/catoctin-national-recreation-trail.htm", rel=[6249386], go="south"),
        "co-canal": dict(name="C&O Canal Towpath", where="Along the Potomac River, from Washington to Cumberland", link="https://www.nps.gov/choh/", ways=(r"chesapeake (and|&) ohio canal|c ?& ?o canal", (38.88, -78.82, 39.72, -77.03)), also=["DC"], go="east", blaze=""),
        "green-ridge": dict(name="Green Ridge Trail", where="Green Ridge State Forest, Allegany County", link="http://www.greateasterntrail.net", rel=[11490616], go="south", blaze="", note="Meets the Mid State Trail at the Pennsylvania line"),
        "big-savage": dict(name="Big Savage Mountain Trail", where="Savage River State Forest, Garrett County", link="https://dnr.maryland.gov/forests/Pages/publiclands/savage_bigsavage.aspx", rel=[14870713], go="south", blaze=""),
        "meadow-mountain": dict(name="Meadow Mountain Trail", where="Savage River State Forest, Garrett County", link="https://dnr.maryland.gov/forests/Pages/publiclands/savage_meadowmountain.aspx", rel=[14870804], go="south", blaze=""),
        "tuscarora-south": dict(name="Tuscarora Trail (Maryland and West Virginia)", where="From the Pennsylvania line toward Virginia", link="https://www.patc.net/", rel=[10449263], go="north", states=["MD", "WV"], note="Goes on in Virginia as a trail of its own on this map", blaze="blue"),
        "potomac-heritage-gap": dict(name="Great Allegheny Passage (Cumberland to Ohiopyle)", where="From the end of the C&O Canal over the Eastern Continental Divide to the Laurel Highlands Hiking Trail", link="https://gaptrail.org/", rel=[18343170], stops=[(-78.7626, 39.6494), (-79.4925, 39.8688)], part=True, states=["MD", "PA"], blaze="", note="Part of the Potomac Heritage Trail, between the C&O Canal and the Laurel Highlands. An old railroad, shared with bicycles"),
        "mason-dixon-south": dict(name="Mason-Dixon Trail (Maryland and Delaware)", where="Along the Susquehanna and across northern Delaware", link="http://www.masondixontrail.org/", rel=[1820324], go="west", states=["MD", "DE"], note="The Pennsylvania parts are a trail of their own on this map"),
    },
    "WV": {
        "allegheny-trail": dict(name="Allegheny Trail", where="The length of West Virginia, from the Pennsylvania line to the Appalachian Trail on Peters Mountain", link="https://wvscenictrails.org/", rel=[1772789, 12139073], ways=(r"allegheny trail", (37.40, -80.70, 39.75, -79.45)), usgs=r"^allegheny trail", go="south", states=["WV", "VA"], blaze="", note="More than half of it is not in any public map, so it has long gaps here"),
        "north-fork-mountain": dict(name="North Fork Mountain Trail", where="Monongahela National Forest, Grant and Pendleton Counties", link=FOREST + "mnf", ways=(r"^north fork mountain trail", (38.68, -79.47, 38.99, -79.17)), go="south", blaze=""),
        "dolly-sods": dict(name="Dolly Sods Wilderness", where="Monongahela National Forest, Tucker, Grant and Randolph Counties", link=FOREST + "mnf", ways=(SODS, (38.93, -79.46, 39.09, -79.28)), loop=True, blaze=""),
        "otter-creek": dict(name="Otter Creek Wilderness", where="Monongahela National Forest, Tucker and Randolph Counties", link=FOREST + "mnf", ways=(OTTER, (38.90, -79.75, 39.07, -79.58)), loop=True, blaze=""),
        "seneca-creek": dict(name="Seneca Creek Backcountry", where="Monongahela National Forest, near Spruce Knob", link=FOREST + "mnf", ways=(SENECA, (38.62, -79.62, 38.80, -79.44)), loop=True, blaze=""),
        "cranberry": dict(name="Cranberry Wilderness", where="Monongahela National Forest, Pocahontas and Webster Counties", link=FOREST + "mnf", ways=(CRANBERRY, (38.17, -80.52, 38.36, -80.20)), loop=True, blaze=""),
    },
    "OH": {
        "shawnee-backpack": dict(name="Shawnee Backpack Trail", where="Shawnee State Forest, Scioto and Adams Counties", link="https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/forestry/maps/State_Forest_Guide_Update_10082024.pdf", rel=[9690607], loop=True),
        "burr-oak": dict(name="Burr Oak Lakeview Trail", where="Burr Oak State Park, Athens and Morgan Counties", link=None, rel=[17557030], loop=True),
        "wildcat-hollow": dict(name="Wildcat Hollow Trail", where="Wayne National Forest, Perry and Morgan Counties", link=FOREST + "wayne", rel=[17557029], loop=True, blaze=""),
        "zaleski": dict(name="Zaleski Backpack Trail", where="Zaleski State Forest, Vinton and Athens Counties", link="https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/forestry/maps/zaleski_backpack.pdf", rel=[12876085, 12876137, 12876119], loop=True, blaze=""),
        "logan-trail": dict(name="Logan Trail", where="Tar Hollow State Park and Forest", link="https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/forestry/maps/State_Forest_Guide_Update_10082024.pdf", rel=[19442214, 19442276], loop=True),
        "vesuvius": dict(name="Vesuvius Backpack Trail", where="Wayne National Forest, Lawrence County", link=FOREST + "wayne", rel=[9433514], loop=True, blaze="yellow"),
        "archers-fork": dict(name="Archers Fork Trail", where="Wayne National Forest, Washington County", link=FOREST + "wayne", ways=(r"^archer.?s fork", (39.42, -81.30, 39.62, -81.05)), loop=True, blaze=""),
        "east-fork": dict(name="Steve Newman Worldwalker Perimeter Trail", where="East Fork State Park, Clermont County", link=None, rel=[17484306], loop=True, blaze="green"),
        "buckeye-hocking": dict(name="Buckeye Trail (Old Man’s Cave section)", where="Hocking Hills, southeast Ohio", link="https://www.buckeyetrail.org/sections/old-mans-cave", rel=[2104521], go="south", note="One of 26 sections of a trail around the whole state. Shared with the North Country Trail"),
        "buckeye-straitsville": dict(name="Buckeye Trail (New Straitsville section)", where="Southeast Ohio", link="https://www.buckeyetrail.org/sections/new-straitsville", rel=[7357823], go="west", note="One of 26 sections of a trail around the whole state. Shared with the North Country Trail"),
        "buckeye-burton": dict(name="Buckeye Trail (Burton section)", where="From Lake Erie at Headlands Beach southward, east of Cleveland", link="https://buckeyetrail.org/sections/burton", rel=[7158353], go="south", note="One of 26 sections of a trail around the whole state"),
        "buckeye-mogadore": dict(name="Buckeye Trail (Mogadore section)", where="Northeast Ohio, east of Akron and Canton", link="https://buckeyetrail.org/sections/mogadore", rel=[7161616], go="north", note="One of 26 sections of a trail around the whole state"),
        "buckeye-massillon": dict(name="Buckeye Trail (Massillon section)", where="Along the Tuscarawas River, from Massillon toward Zoar and Bolivar", link="https://buckeyetrail.org/sections/massillon", rel=[7161664], go="north", note="One of 26 sections of a trail around the whole state"),
        "buckeye-bowerston": dict(name="Buckeye Trail (Bowerston section)", where="Around Tappan and Leesville Lakes, eastern Ohio", link="https://buckeyetrail.org/sections/bowerston", rel=[8080012], go="north", note="One of 26 sections of a trail around the whole state. Shared with the North Country Trail"),
        "buckeye-belle-valley": dict(name="Buckeye Trail (Belle Valley section)", where="Past Seneca Lake and Wolf Run, southeast Ohio", link="https://buckeyetrail.org/sections/belle-valley", rel=[7430706], go="north", note="One of 26 sections of a trail around the whole state. Shared with the North Country Trail"),
        "buckeye-road-fork": dict(name="Buckeye Trail (Road Fork section)", where="Toward the Ohio River and the Wayne National Forest, southeast Ohio", link="https://buckeyetrail.org/sections/road-fork", rel=[7412396], go="north", note="One of 26 sections of a trail around the whole state. Shared with the North Country Trail"),
        "buckeye-whipple": dict(name="Buckeye Trail (Whipple section)", where="The Wayne National Forest near Marietta", link="https://buckeyetrail.org/sections/whipple", rel=[7226278], go="east", note="One of 26 sections of a trail around the whole state. Shared with the North Country Trail"),
        "buckeye-stockport": dict(name="Buckeye Trail (Stockport section)", where="Along the Muskingum River and past Burr Oak, southeast Ohio", link="https://buckeyetrail.org/sections/stockport", rel=[7412361], go="east", note="One of 26 sections of a trail around the whole state. Shared with the North Country Trail"),
        "buckeye-scioto-trail": dict(name="Buckeye Trail (Scioto Trail section)", where="Past Tar Hollow and Scioto Trail State Forests, near Chillicothe", link="https://buckeyetrail.org/sections/scioto-trail", rel=[8838047], go="east", note="One of 26 sections of a trail around the whole state. Shared with the North Country Trail"),
        "buckeye-sinking-spring": dict(name="Buckeye Trail (Sinking Spring section)", where="Past Pike Lake and Fort Hill, southern Ohio", link="https://buckeyetrail.org/sections/sinking-spring", rel=[9690598], go="north", note="One of 26 sections of a trail around the whole state. Shared with the North Country Trail"),
        "buckeye-shawnee": dict(name="Buckeye Trail (Shawnee section)", where="Shawnee State Forest, above the Ohio River", link="https://buckeyetrail.org/sections/shawnee", rel=[9690599], go="north", note="One of 26 sections of a trail around the whole state. Shared with the North Country Trail"),
        "buckeye-west-union": dict(name="Buckeye Trail (West Union section)", where="Adams and Brown Counties, southern Ohio", link="https://buckeyetrail.org/sections/west-union", rel=[9690597], go="east", note="One of 26 sections of a trail around the whole state. Shared with the North Country Trail"),
        "buckeye-williamsburg": dict(name="Buckeye Trail (Williamsburg section)", where="Past East Fork Lake, east of Cincinnati", link="https://buckeyetrail.org/sections/williamsburg", rel=[7176775], stops=[(-84.2998, 39.1709), (-84.1328, 39.015), (-83.9338, 38.9943)], note="One of 26 sections of a trail around the whole state. Shared with the North Country Trail"),
        "buckeye-loveland": dict(name="Buckeye Trail (Loveland section)", where="Along the Little Miami River, with the leg to Cincinnati", link="https://buckeyetrail.org/sections/loveland", rel=[7176710], go="south", note="One of 26 sections of a trail around the whole state"),
        "buckeye-caesar-creek": dict(name="Buckeye Trail (Caesar Creek section)", where="Past Caesar Creek Lake to Dayton", link="https://buckeyetrail.org/sections/caesar-creek", rel=[9441366], go="south", note="One of 26 sections of a trail around the whole state"),
        "buckeye-troy": dict(name="Buckeye Trail (Troy section)", where="Along the Great Miami River, north of Dayton", link="https://buckeyetrail.org/sections/troy", rel=[9433668], go="south", note="One of 26 sections of a trail around the whole state. Shared with the North Country Trail"),
        "buckeye-st-marys": dict(name="Buckeye Trail (St. Marys section)", where="Along the old Miami and Erie Canal, western Ohio", link="https://buckeyetrail.org/sections/st-marys", rel=[11593536], go="south", note="One of 26 sections of a trail around the whole state. Shared with the North Country Trail"),
        "buckeye-delphos": dict(name="Buckeye Trail (Delphos section)", where="Along the old Miami and Erie Canal, northwest Ohio", link="https://buckeyetrail.org/sections/delphos", rel=[8328530], go="south", note="One of 26 sections of a trail around the whole state. Shared with the North Country Trail"),
        "buckeye-defiance": dict(name="Buckeye Trail (Defiance section)", where="Along the Maumee River, northwest Ohio", link="https://buckeyetrail.org/sections/defiance", rel=[8338334], go="west", note="One of 26 sections of a trail around the whole state. Shared with the North Country Trail"),
        "buckeye-pemberville": dict(name="Buckeye Trail (Pemberville section)", where="Southeast of Toledo", link="https://buckeyetrail.org/sections/pemberville", rel=[7373584], go="west", note="One of 26 sections of a trail around the whole state"),
        "buckeye-norwalk": dict(name="Buckeye Trail (Norwalk section)", where="Between Bellevue and the Vermilion River, northern Ohio", link="https://buckeyetrail.org/sections/norwalk", rel=[7165141], go="west", note="One of 26 sections of a trail around the whole state"),
        "buckeye-medina": dict(name="Buckeye Trail (Medina section)", where="Past Findley State Park toward the Cuyahoga Valley", link="https://buckeyetrail.org/sections/medina", rel=[7162829], go="west", note="One of 26 sections of a trail around the whole state"),
        "buckeye-akron": dict(name="Buckeye Trail (Akron section)", where="From the Tuscarawas River through Akron to the Cuyahoga Valley", link="https://buckeyetrail.org/sections/akron", rel=[7162839], go="south", note="One of 26 sections of a trail around the whole state"),
        "buckeye-bedford": dict(name="Buckeye Trail (Bedford section)", where="The Cuyahoga Valley National Park and Cleveland’s parks to Lake Erie", link="https://buckeyetrail.org/sections/bedford", rel=[7161806], go="south", note="One of 26 sections of a trail around the whole state"),
        "north-country-oh-east": dict(name="North Country Trail (eastern Ohio)", where="From the Pennsylvania line past Beaver Creek to the Buckeye Trail at Zoar", link="https://northcountrytrail.org/the-trail/ohio", rel=[11140513], stops=[(-81.4285, 40.6085), (-80.519, 40.7748)], part=True, blaze="blue", note="Between here and the northwest of the state it shares the Buckeye Trail"),
        "north-country-oh-northwest": dict(name="North Country Trail (northwest Ohio)", where="From the Buckeye Trail at Napoleon to the Michigan line", link="https://northcountrytrail.org/the-trail/ohio", rel=[11140513, 11140515], stops=[(-83.7362, 41.4873), (-84.4283, 41.7052)], part=True, blaze="blue"),
        "north-country-oh-little-miami": dict(name="North Country Trail (Little Miami)", where="Between Spring Valley and Xenia, where it leaves the Buckeye Trail", link="https://northcountrytrail.org/the-trail/ohio", rel=[11140513], stops=[(-84.1078, 39.4805), (-84.0094, 39.6085)], part=True, blaze="blue"),
    },
    "NJ": {
        "appalachian-nj": dict(name="Appalachian Trail (New Jersey)", where="Delaware Water Gap to the New York line", link="https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/new-jersey/", rel=[2007688, 18326382], go="south"),
        "batona": dict(name="Batona Trail", where="The Pine Barrens, southern New Jersey", link=None, rel=[4129027], go="south"),
        "highlands-nj": dict(name="Highlands Trail (New Jersey)", where="From the Delaware River to the New York line", link=NYNJTC, rel=[6335422], go="west"),
    },
    "NY": {
        "appalachian-ny": dict(name="Appalachian Trail (New York)", where="From the New Jersey line to the Connecticut line", link="https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/new-york/", rel=[2007688], go="south"),
        "northville-placid": dict(name="Northville-Placid Trail", where="The Adirondacks, from Northville to Lake Placid", link="https://www.nptrail.org/", rel=[4286650], go="south", blaze="blue"),
        "cranberry-lake": dict(name="Cranberry Lake 50", where="The Adirondacks, around Cranberry Lake", link="https://cranberrylake50.org/", rel=[7580730], loop=True, blaze=""),
        "finger-lakes-allegany": dict(name="Finger Lakes Trail (Allegany region)", where="From the Pennsylvania line in Allegany State Park eastward", link=FLTC, rel=[12725656], go="west", note="Shared with the North Country Trail", blaze="white"),
        "finger-lakes-west": dict(name="Finger Lakes Trail (western region)", where="Southwestern New York, to Watkins Glen", link=FLTC, rel=[12725657], go="west", blaze="white", note="Shared with the North Country Trail"),
        "finger-lakes-east": dict(name="Finger Lakes Trail (eastern region)", where="Watkins Glen toward Cortland and Chenango Counties", link=FLTC, rel=[12725658], go="west", note="Shared with the North Country Trail as far as the Onondaga Trail"),
        "finger-lakes-catskills": dict(name="Finger Lakes Trail (Catskill region)", where="From central New York into the Catskills", link=FLTC, rel=[12725661], go="west"),
        "crystal-hills": dict(name="Crystal Hills Trail", where="Steuben County, from the Pennsylvania line to the Finger Lakes Trail", link=FLTC, rel=[11366018], go="south", note="Meets the Mid State Trail at the Pennsylvania line"),
        "bristol-hills": dict(name="Bristol Hills Trail", where="From the Finger Lakes Trail toward Canandaigua Lake", link=FLTC, rel=[3630775], go="south"),
        "letchworth": dict(name="Letchworth Trail", where="East side of the Genesee River, Letchworth State Park", link=FLTC, rel=[12728272], go="south"),
        "onondaga": dict(name="Onondaga Trail", where="From the Finger Lakes Trail northward, central New York", link=FLTC, rel=[5143274], go="south", blaze="", note="Shared with the North Country Trail"),
        "link": dict(name="Link Trail", where="Madison County, central New York", link="https://northcountrytrail.org/", rel=[4856726], go="south", blaze="", note="Shared with the North Country Trail"),
        "long-path": dict(name="Long Path", where="From the George Washington Bridge in New Jersey through the Catskills toward the Adirondacks", link="https://www.nynjtc.org/long-path/", rel=[919642, 21172472, 21371252, 20977688, 20970921, 20970941, 21188552], go="south", states=["NY", "NJ"], blaze="teal"),
        "north-country-ny": dict(name="North Country Trail (Adirondacks)", where="From the Link Trail near Canastota through the Adirondacks to Lake Champlain at Crown Point", link="https://northcountrytrail.org/the-trail/new-york", rel=[11140000], stops=[(-75.7504, 43.0794), (-73.4231, 44.0328)], part=True, blaze="blue", note="West of here it shares the Link, Onondaga and Finger Lakes Trails"),
        "interloken": dict(name="Interloken Trail", where="Finger Lakes National Forest, a branch of the Finger Lakes Trail", link=FLTC, rel=[11231394], go="south"),
        "devils-path": dict(name="Devil’s Path", where="The Catskills, Greene and Ulster Counties", link="https://dec.ny.gov/", rel=[5461814], go="east"),
        "escarpment": dict(name="Escarpment Trail", where="The Catskills, Greene County", link="https://dec.ny.gov/", rel=[3971080], go="south"),
        "shawangunk-ridge": dict(name="Shawangunk Ridge Trail", where="From High Point in New Jersey to the Shawangunks", link=NYNJTC, rel=[3934864], go="south", states=["NY", "NJ"], blaze="blue"),
        "highlands-ny": dict(name="Highlands Trail (New York)", where="From the New Jersey line to the Hudson River", link=NYNJTC, rel=[6335422], go="west"),
        "ramapo-dunderberg": dict(name="Ramapo-Dunderberg Trail", where="Harriman and Bear Mountain State Parks", link=NYNJTC, rel=[5485397], go="west"),
        "suffern-bear-mountain": dict(name="Suffern-Bear Mountain Trail", where="Harriman and Bear Mountain State Parks", link=NYNJTC, rel=[4266621], go="south"),
        "taconic-crest": dict(name="Taconic Crest Trail", where="Along the New York and Massachusetts line", link="https://www.taconichikingclub.org/", rel=[7041837], go="south", blaze="", note="Only the parts in New York are mapped"),
        "south-taconic": dict(name="South Taconic Trail", where="Taconic State Park, Columbia and Dutchess Counties", link=NYNJTC, rel=[11160927], go="south"),
        "westside-overland": dict(name="Westside Overland Trail", where="Chautauqua County", link="https://tourchautauqua.com/directory/fred-j-cusimano-westside-overland-trail", rel=[18618250], go="south", blaze=""),
        "paumanok": dict(name="Paumanok Path", where="Eastern Long Island, to Montauk Point", link=None, rel=[12900097], go="west", blaze=""),
    },
    "CT": {
        "appalachian-ct": dict(name="Appalachian Trail (Connecticut)", where="Along the Housatonic River, from the New York line to the Massachusetts line", link="https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/connecticut/", rel=[3352289, 2991960], go="south"),
        "new-england-ct": dict(name="New England Trail (Connecticut)", where="From Long Island Sound to the Massachusetts line", link="https://newenglandtrail.org/", rel=[3672563], go="south", blaze="blue", note="The Menunkatuck, Mattabesett and Metacomet Trails in one"),
        "tunxis": dict(name="Tunxis Trail", where="From Southington through Tunxis State Forest to the Massachusetts line", link=CFPA, rel=[11216234], go="south"),
        "mattatuck": dict(limited=True, name="Mattatuck Trail", where="Litchfield Hills, from Wolcott toward Cornwall", link=CFPA, rel=[11161109], go="south"),
        "mohawk": dict(name="Mohawk Trail", where="Litchfield Hills, around Cornwall", link=CFPA, rel=[11161205], go="south", note="Once a part of the Appalachian Trail, and a loop with it"),
        "shenipsit": dict(limited=True, name="Shenipsit Trail", where="East of the Connecticut River, to the Massachusetts line", link=CFPA, rel=[11242812], go="south"),
        "nipmuck": dict(name="Nipmuck Trail", where="Northeastern Connecticut, from Mansfield to the Massachusetts line", link=CFPA, rel=[11038937, 11269394], go="south"),
        "natchaug": dict(name="Natchaug Trail", where="Natchaug State Forest and Goodwin State Forest", link=CFPA, rel=[2834748], go="south"),
        "pachaug": dict(name="Pachaug Trail", where="Pachaug State Forest, near the Rhode Island line", link=CFPA, rel=[4783347], stops=[(-71.8091, 41.537), (-71.8191, 41.6439), (-71.8987, 41.5822)]),
        "quinnipiac": dict(limited=True, name="Quinnipiac Trail", where="Sleeping Giant and the hills north of New Haven", link=CFPA, rel=[239810], go="south"),
    },
    "RI": {
        "north-south-ri": dict(name="North South Trail", where="All of Rhode Island, from the ocean to the Massachusetts line", link="https://dem.ri.gov/", rel=[11102215], go="south"),
    },
    "MA": {
        "appalachian-ma": dict(name="Appalachian Trail (Massachusetts)", where="The Berkshires, from the Connecticut line to the Vermont line", link="https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/massachusetts/", rel=[2991960], go="south"),
        "new-england-ma": dict(name="New England Trail (Massachusetts)", where="From the Connecticut line across the Holyoke Range to the New Hampshire line", link="https://newenglandtrail.org/", rel=[3672563], go="south", blaze="white", note="Much of it is the Metacomet-Monadnock Trail"),
        "midstate-ma": dict(name="Midstate Trail (Massachusetts)", where="Central Massachusetts, from the Rhode Island line to the New Hampshire line", link="https://www.midstatetrail.org/", rel=[5503042], go="south", note="Another trail than Pennsylvania’s Mid State Trail"),
        "robert-frost": dict(name="Robert Frost Trail", where="From the Holyoke Range north past Amherst", link=None, rel=[2307199], go="south"),
        "tully": dict(name="Tully Trail", where="Around Tully Mountain and Tully Lake, north of Orange", link="https://thetrustees.org/content/tully-trail/", rel=[5610590], loop=True, blaze="yellow"),
        "mahican-mohawk": dict(name="Mahican-Mohawk Trail", where="Along the Deerfield River, from Deerfield toward North Adams", link=None, rel=[7416348], go="east", blaze=""),
        "warner": dict(name="Warner Trail", where="From Canton to Diamond Hill in Rhode Island", link=None, rel=[13578647], go="north", states=["MA", "RI"], blaze=""),
    },
    "VT": {
        "long-trail": dict(name="Long Trail", where="The Green Mountains, from the Massachusetts line to Canada", link="https://www.greenmountainclub.org/the-long-trail/", rel=[391736], go="south"),
        "appalachian-vt": dict(name="Appalachian Trail (Vermont)", where="With the Long Trail to Killington, then east to the Connecticut River", link="https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/vermont/", rel=[392991], go="south"),
        "north-country-vt": dict(name="North Country Trail (Vermont)", where="From Lake Champlain past Middlebury to the Long Trail in the Green Mountains", link="https://northcountrytrail.org/the-trail/vermont", rel=[8417747], go="west", blaze="blue"),
        "cross-rivendell": dict(name="Cross Rivendell Trail", where="From Flagpole Hill in Vershire, Vermont, to Mount Cube in New Hampshire", link="https://rivendelltrail.squarespace.com/", rel=[11507158], go="west", states=["VT", "NH"]),
    },
    "NH": {
        "appalachian-nh": dict(name="Appalachian Trail (New Hampshire)", where="The White Mountains, from the Connecticut River to the Maine line", link="https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/new-hampshire/", rel=[18319298, 2007932], go="south"),
        "cohos": dict(name="Cohos Trail", where="From Crawford Notch to the Canadian border", link="https://www.cohostrail.org/", rel=[14765821], go="south", blaze=""),
        "pemi-loop": dict(name="Pemigewasset Loop", where="White Mountains, over Franconia Ridge and the Bonds", link="https://www.fs.usda.gov/whitemountain", ways=(PEMI, (44.03, -71.72, 44.22, -71.48)), loop=True, blaze=""),
        "monadnock-sunapee": dict(name="Monadnock-Sunapee Greenway", where="From Mount Monadnock to Mount Sunapee", link="https://www.msgtc.org/", rel=[3888871], go="south", blaze=""),
        "wantastiquet-monadnock": dict(name="Wantastiquet-Monadnock Trail", where="From the Connecticut River to Mount Monadnock", link=None, rel=[19223266], go="west", blaze=""),
        "metacomet-monadnock-nh": dict(name="Metacomet-Monadnock Trail (New Hampshire)", where="From the Massachusetts line to Mount Monadnock", link=None, rel=[2317544], go="south", blaze="white", note="Goes on from the New England Trail"),
        "wapack": dict(name="Wapack Trail", where="From Mount Watatic in Massachusetts to North Pack Monadnock", link="https://wapack.org/", rel=[1606780], go="south", states=["NH", "MA"], blaze=""),
    },
    "ME": {
        "appalachian-me": dict(name="Appalachian Trail (Maine)", where="From the New Hampshire line through the Hundred-Mile Wilderness to Katahdin", link="https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/maine/", rel=[2007932, 18319298], go="south"),
        "international-appalachian-me": dict(name="International Appalachian Trail (Maine)", where="From the Katahdin area to the border of New Brunswick near Fort Fairfield", link="https://maineiat.org/the-trail/", rel=[6544824], go="west", blaze="", note="Goes on through Canada. A large part follows roads"),
        "grafton-loop": dict(name="Grafton Loop Trail", where="Around Grafton Notch, western Maine", link=None, rel=[12608026, 2007932], loop=True, part=True, blaze="", note="A part of it is the Appalachian Trail"),
        "great-circle": dict(name="Great Circle Trail", where="Nahmakanta Public Lands, west of Millinocket", link=None, rel=[15015210], loop=True, blaze=""),
        "bold-coast": dict(name="Cutler Coast Loop", where="Cutler Coast Public Lands, the Bold Coast", link=None, ways=(r"^(?:coastal trail|inland trail|black point brook cutoff trail)$", (44.6, -67.25, 44.75, -67.05)), loop=True, blaze=""),
    },
    "VA": {
        "appalachian-va-north": dict(name="Appalachian Trail (Shenandoah and northern Virginia)", where="From Rockfish Gap through Shenandoah National Park to Harpers Ferry", link="https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/virginia/", rel=[18321044, 19123292], stops=[(-78.8587, 38.034), (-77.7285, 39.3245)], part=True, states=["VA", "WV"]),
        "appalachian-va-central": dict(name="Appalachian Trail (central Virginia)", where="From the New River at Pearisburg to Rockfish Gap", link="https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/virginia/", rel=[18321044], stops=[(-80.753, 37.3355), (-78.8587, 38.034)], part=True),
        "appalachian-va-southwest": dict(name="Appalachian Trail (southwest Virginia)", where="From the Tennessee line at Damascus past Mount Rogers to Pearisburg", link="https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/virginia/", rel=[18321044], stops=[(-81.8249, 36.6146), (-80.753, 37.3355)], part=True),
        "potomac-heritage-va": dict(name="Potomac Heritage Trail (Virginia)", where="Along the Potomac River in northern Virginia, from Prince William Forest Park past Washington toward Leesburg", link="https://www.nps.gov/pohe/index.htm", rel=[1623950], also=["DC"], go="south", blaze="", note="Many pieces with holes between them, much of it paved or along roads"),
        "massanutten": dict(name="Massanutten Trail", where="George Washington National Forest, around Fort Valley", link="https://www.patc.net/", rel=[11520193], loop=True, blaze="orange"),
        "tuscarora-va": dict(name="Tuscarora Trail (Virginia)", where="From Shenandoah National Park to the West Virginia line", link="https://www.patc.net/", rel=[10449263], go="south", blaze="blue"),
        "wild-oak": dict(name="Wild Oak Trail", where="George Washington National Forest, near Staunton", link=None, rel=[13267343], loop=True, blaze="white"),
        "shenandoah-mountain": dict(name="Shenandoah Mountain Trail", where="George Washington National Forest, Augusta and Bath Counties", link=None, rel=[13244094, 16148445], go="south", blaze=""),
        "iron-mountain-va": dict(name="Iron Mountain Trail", where="Mount Rogers National Recreation Area, near Damascus", link=None, rel=[21380900], go="west", states=["VA", "TN"], blaze=""),
        "great-eastern-headwaters": dict(name="Great Eastern Trail (Headwaters section)", where="Along the Virginia and West Virginia line", link="http://www.greateasterntrail.net", rel=[11384550], go="south", states=["VA", "WV"], blaze=""),
    },
    "AL": {
        "eastern-continental-al": dict(name="Eastern Continental Trail (Alabama)", where="From the Florida line to the south end of the Pinhoti Trail at Flagg Mountain", link=None, rel=[20068411], go="south", blaze="", note="Joins the Florida Trail and the Pinhoti Trail. Nearly all of it is on roads"),
        "pinhoti-al": dict(name="Pinhoti Trail (Alabama)", where="From Flagg Mountain over Cheaha and through the Talladega National Forest to the line of Georgia", link=None, rel=[1642836], go="south", blaze=""),
    },
    "GA": {
        "pinhoti-ga": dict(name="Pinhoti Trail (Georgia)", where="From the line of Alabama through the Chattahoochee National Forest to the Benton MacKaye Trail", link=None, rel=[1642836], go="west", blaze=""),
        "great-eastern-lookout": dict(name="Great Eastern Trail (Lookout Mountain)", where="From Cloudland Canyon State Park along Lookout Mountain to Chattanooga", link="https://www.greateasterntrail.net/", rel=[13961165], go="south", states=["GA", "TN"], blaze=""),
        "duncan-ridge": dict(name="Duncan Ridge Trail", where="North of Blood Mountain, between the Appalachian and the Benton MacKaye Trail", link=None, rel=[21721876], go="west", blaze=""),
        "pine-mountain-ga": dict(name="Pine Mountain Trail", where="F. D. Roosevelt State Park, near Warm Springs", link="https://pinemountaintrail.org/", rel=[4792915], go="west", blaze="blue"),
        "appalachian-ga": dict(name="Appalachian Trail (Georgia)", where="From Springer Mountain over Blood Mountain to the line of North Carolina", link="https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/georgia/", rel=[2007643], go="south"),
        "benton-mackaye": dict(name="Benton MacKaye Trail", where="From Springer Mountain through the Cohutta country and the Cherokee National Forest to the Smokies", link="https://bmta.org/", rel=[1675439], go="south", states=["GA", "TN", "NC"], blaze="white"),
    },
    "SC": {
        "foothills": dict(name="Foothills Trail", where="Along the edge of the Blue Ridge, from Oconee State Park over Sassafras Mountain to Table Rock State Park", link="https://foothillstrail.org/", rel=[4572989], go="west", states=["SC", "NC"], blaze="white"),
        "chattooga": dict(name="Chattooga River Trail", where="Along the wild Chattooga River, on the line of Georgia", link=None, rel=[12126733], go="north", states=["SC", "GA"], blaze="green"),
        "palmetto-swamp-fox": dict(name="Palmetto Trail (Swamp Fox Passage)", where="Francis Marion National Forest, north of Charleston", link="https://www.palmettotrail.org/", rel=[11052192], go="south", blaze=""),
        "palmetto-lakes": dict(name="Palmetto Trail (Lake Moultrie to Lake Marion)", where="Around the Santee Cooper lakes, from the end of the Swamp Fox Passage", link="https://www.palmettotrail.org/", rel=[11059070, 11052125, 11052124, 11052041, 11012557], stops=[(-79.9626, 33.2785), (-80.5216, 33.7355)], part=True, blaze="", note="Four passages: Lake Moultrie, Eutaw Springs, Santee and Lake Marion"),
        "palmetto-midlands": dict(name="Palmetto Trail (Midlands)", where="From the High Hills of Santee through Columbia toward Newberry", link="https://www.palmettotrail.org/", rel=[11059070, 11012452, 11012298, 11058944, 11047655, 5385288, 11062401], stops=[(-80.5216, 33.7355), (-81.645, 34.363)], part=True, blaze="", note="Six passages, with holes between some of them"),
        "palmetto-upstate": dict(name="Palmetto Trail (Upstate)", where="From Croft State Park past Spartanburg to the Blue Wall and the mountains", link="https://www.palmettotrail.org/", rel=[16147493, 16147498, 16116881, 16153528, 16153639, 8609624, 11065911, 6110070, 13389131, 11138898, 10612714], go="east", states=["SC", "NC"], blaze="", note="Passages that are not all joined yet"),
        "palmetto-enoree": dict(name="Palmetto Trail (Enoree Passage)", where="Sumter National Forest, between Union and Newberry", link="https://www.palmettotrail.org/", rel=[11064223], go="south", blaze=""),
    },
    "NC": {
        "appalachian-nc": dict(name="Appalachian Trail (North Carolina)", where="From the line of Georgia over Standing Indian and the Nantahala Mountains to Fontana Dam", link="https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/north-carolina/", rel=[18319351], stops=[(-83.5998, 34.9922), (-83.8045, 35.4517)], part=True),
        "mountains-to-sea-west": dict(name="Mountains-to-Sea Trail (mountains)", where="From the crest of the Smokies along the Blue Ridge to Doughton Park", link="https://mountainstoseatrail.org/", rel=[11612231, 11612223, 11612180, 11612155, 11612122], go="west", states=["NC", "TN"], blaze="white"),
        "bartram": dict(name="Bartram Trail", where="From the Chattooga River over Rabun Bald and the Nantahala Mountains to Cheoah Bald", link="https://blueridgebartram.org/", rel=[9955138], go="south", states=["NC", "GA", "SC"], blaze="yellow"),
        "art-loeb": dict(name="Art Loeb Trail", where="Pisgah National Forest, over Black Balsam Knob and through the Shining Rock Wilderness", link=None, rel=[1600740], go="south"),
        "lakeshore-smokies": dict(name="Lakeshore Trail", where="Great Smoky Mountains, along the north shore of Fontana Lake", link="https://www.nps.gov/grsm/planyourvisit/backcountry-camping.htm", rel=[7552924], go="west", blaze=""),
        "uwharrie": dict(name="Uwharrie Trail", where="Uwharrie National Forest, in the middle of the state", link=None, rel=[2964945], go="south"),
        "mountains-to-sea-piedmont": dict(name="Mountains-to-Sea Trail (Piedmont)", where="From Doughton Park past Pilot Mountain, Hanging Rock and Greensboro to Falls Lake Dam near Raleigh", link="https://mountainstoseatrail.org/the-trail/segments/", rel=[11612055, 11610837, 11610775, 11610566, 11609858], go="west", blaze="white", note="Segments 6 to 10. Much of it follows roads"),
        "mountains-to-sea-plain": dict(name="Mountains-to-Sea Trail (coastal plain)", where="From Falls Lake Dam past Jones Lake and Holly Shelter to Oyster Point in the Croatan National Forest", link="https://mountainstoseatrail.org/the-trail/segments/", rel=[11609064, 11607957, 11607882, 11607558, 11605285, 11601253], go="west", blaze="white", note="Segments 11 to 16. Most of it follows roads"),
        "mountains-to-sea-outer-banks": dict(name="Mountains-to-Sea Trail (Outer Banks)", ferries=True, where="From Oyster Point by ferry to Ocracoke, and along the beaches to Jockey’s Ridge", link="https://mountainstoseatrail.org/the-trail/segments/", rel=[11601217, 11597616], go="west", blaze="white", note="Segments 17 and 18, with two ferries"),
        "falls-lake": dict(name="Falls Lake Trail", where="Along the south shore of Falls Lake, north of Raleigh and Durham", link=None, rel=[416069], go="east", blaze=""),
        "neusiok": dict(name="Neusiok Trail", where="Croatan National Forest, from the Neuse River to the Newport River", link=None, rel=[2900824], go="north", blaze=""),
    },
    "TN": {
        "appalachian-smokies": dict(name="Appalachian Trail (Great Smoky Mountains)", where="Along the crest of the Smokies, from Fontana Dam to Davenport Gap", link="https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/tennessee/", rel=[18319351], stops=[(-83.8045, 35.4517), (-83.1085, 35.7727)], part=True, states=["TN", "NC"]),
        "appalachian-tn": dict(name="Appalachian Trail (Tennessee and North Carolina)", where="From Davenport Gap over Max Patch and Roan Mountain to Damascus", link="https://appalachiantrail.org/experience/hike-the-trail/explore-by-state/tennessee/", rel=[18319351], stops=[(-83.1085, 35.7727), (-81.8249, 36.6146)], part=True, states=["TN", "NC"]),
        "cumberland-trail": dict(name="Cumberland Trail", where="The Cumberland Plateau, from near Chattanooga toward Cumberland Gap", link="https://www.cumberlandtrail.org/", rel=[13968933], go="south", blaze="", note="Still being built, so it has gaps"),
        "john-muir-bsf": dict(name="John Muir Trail (Big South Fork)", where="Big South Fork, along the river and its bluffs", link="https://www.nps.gov/biso/", ways=(r"^john muir", (36.35, -84.95, 36.70, -84.50)), go="south", states=["TN", "KY"], blaze=""),
        "fiery-gizzard": dict(name="Fiery Gizzard Trail", where="South Cumberland State Park, from Tracy City to Foster Falls", link=None, rel=[3855561], go="north", blaze=""),
    },
    "KY": {
        "cumberland-gap": dict(name="Ridge Trail (Cumberland Gap)", where="Cumberland Mountain, along the line of Virginia", link="https://www.nps.gov/cuga/planyourvisit/backcountry-camping.htm", ways=(r"^ridge trail$", (36.59, -83.72, 36.76, -83.38)), go="west", states=["KY", "VA"], blaze=""),
        "sheltowee": dict(name="Sheltowee Trace", where="Daniel Boone National Forest and Big South Fork, into Tennessee", link="https://www.sheltoweetrace.org/", rel=SHELTOWEE, go="north", states=["KY", "TN"], blaze=""),
        "great-eastern-ky-wv": dict(name="Great Eastern Trail (Kentucky and West Virginia)", where="From Breaks Interstate Park past Matewan and Twin Falls to Pinnacle Rock country", link="https://www.greateasterntrail.net/", rel=[14256996, 14256995], go="west", states=["KY", "WV", "VA"], blaze=""),
        "great-eastern-pine-link": dict(name="Great Eastern Trail (Cumberland Gap to Pine Mountain)", where="From the Cumberland Gap to the Pine Mountain Trail", link="https://www.greateasterntrail.net/", rel=[14256998], go="west", states=["KY", "VA", "TN"], blaze=""),
        "pine-mountain-ky": dict(name="Pine Mountain State Scenic Trail", where="Along the Kentucky and Virginia line", link=None, rel=[14256997], go="west", states=["KY", "VA"], blaze=""),
        "north-south-lbl": dict(name="North/South Trail", where="Land Between the Lakes, Kentucky and Tennessee", link="https://landbetweenthelakes.us/", rel=[6055272], go="north", states=["KY", "TN"], blaze=""),
    },
}

# What agencies and clubs say about camping, read on December 28 and 29, 2026. A trail that is not here says on its page that nobody has
# checked. Add one only with a page that says so. `allow` works as in data/guide.js.
ATC = ("Appalachian Trail camping rules", "https://appalachiantrail.org/experience/hike-the-trail/essential-skills/camping-shelters/camping-regulations/")
DEC = ("New York’s rules for state land", "https://dec.ny.gov/things-to-do/camping/state-land-rules")
STATE_LAND = ("On New York’s state forests and forest preserve you may camp at least 150 feet from any road, trail, spring, stream or pond, or at a marked site. "
              "Groups of 10 or more, or more than three nights in one place, need a permit. Some areas have stricter rules. ")
PRIVATE = ("On private land there is no camping or fire unless a sign or the owner allows it. ", ("The trail’s rules on private land", "https://fingerlakestrail.org/plan-hikes-finger-lakes-trail/hiking-the-finger-lakes-trail/private-property/"))
CATSKILLS = "In the Catskills there is no camping above 3,500 feet, except from December 21 to March 21."
SAVAGE = dict(camp="Backpack camping is allowed throughout Savage River State Forest, with a permit. It is at the kiosk of the forest’s headquarters. Register before your trip.", allow={"Savage River State Forest": "yes"},
              links=[("Camping in Savage River State Forest", "https://dnr.maryland.gov/forests/Pages/publiclands/SavageRiver/recreation-trails.aspx")])
OHIO = dict(camp="Camp only at the walk-in camps along the trail. A free permit is required: you fill it in yourself at the trailhead.", allow={"*": "limited"},
            links=[("Ohio’s state forest guide", "https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/forestry/maps/State_Forest_Guide_Update_10082024.pdf")])
DEEP = ("Backpack camping in Connecticut", "https://portal.ct.gov/deep/state-parks/camping/backpack-camping---ct-state-parks-and-forests")
CT_SITES = dict(camp="On Connecticut’s state land camp only at the state’s backpack sites along the trail, for one night at each. Send the application at least two weeks before. Make a fire only in a ring that is there.", allow={"*": "limited"}, links=[DEEP])
CT_NONE = dict(camp="On Connecticut’s state land backpackers may camp only at the state’s backpack sites, and the state lists none on this trail. Nobody has checked the private land for this map yet.", links=[DEEP])
NET = dict(camp="Camp only at the trail’s cabins, lean-tos and tent sites. Much of the trail is on private land, and camping anywhere else is not permitted. Cabins are reserved ahead.", allow={"*": "limited"}, links=[("The trail’s overnight sites", "https://newenglandtrail.org/overnight-sites/")])
WHITES = ("In the White Mountain National Forest camp at a designated site, or a quarter mile from roads, huts and water and 200 feet from the trail. No camping in the alpine zone and in Forest Protection Areas, "
          "and no fires in those areas. Some sites cost a fee. ")
SHENANDOAH = ("In Shenandoah National Park you may camp in most of the backcountry with a permit from Recreation.gov, for a fee: 10 yards from water, 20 yards from a trail, 100 yards from a hut and a quarter mile from "
              "paved roads and the park’s edge. No campfires. ")
JEFFERSON = "In the George Washington and Jefferson National Forests camping is allowed, but not within a mile of a campground or 200 feet of a stream. "
SHEN = ("Backcountry rules of Shenandoah National Park", "https://www.nps.gov/shen/planyourvisit/backcountry-regulations.htm")
GWJ = {"George Washington National Forest": "yes", "Jefferson National Forest": "yes", "George Washington and Jefferson": "yes"}
SMOKIES = dict(camp="In Great Smoky Mountains National Park camp only at the shelters and campsites, with a permit and a reservation from Recreation.gov. They cost a fee for each night. Fires only in a fire ring there.",
               links=[("Backcountry camping in the Smokies", "https://www.nps.gov/grsm/planyourvisit/backcountry-camping.htm")])
FOREST = dict(camp=JEFFERSON, allow=GWJ, links=[("Camping in the forests, from the Forest Service", "https://www.fs.usda.gov/r08/gwj/recreation/camping-cabins"), ATC])
NCT = dict(camp="Whoever owns the land sets the rules. Most national and state forests let you camp along the trail, away from it and from water. Nobody has checked each owner for this map yet.", links=[("Questions and answers, from the National Park Service", "https://www.nps.gov/noco/planyourvisit/frequently-asked-questions-page-3.htm")])
BUCKEYE = dict(camp="There is no rule for the whole trail. In the Wayne National Forest backpackers may camp away from the campgrounds. In Ohio’s state forests camp only in the areas made for it. Nobody has checked the rest for this map yet.", allow={"Wayne National Forest": "yes", "State Forest": "limited"}, links=[("Camping in the Wayne National Forest", "https://www.fs.usda.gov/r09/wayne/recreation/camping-cabins"), ("Guide to the state forests, from Ohio", "https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/forestry/maps/State_Forest_Guide_Update_10082024.pdf")])
MST = dict(camp="The trail has no campsites of its own, and permits are not needed on this part. Camp only where the owner of the land allows it.", links=[("Questions and answers, from Friends of the Mountains-to-Sea Trail", "https://mountainstoseatrail.org/the-trail/faqs/")])
CAMPING = {
    "north-country-ny": dict(camp=STATE_LAND + "In the Adirondacks there is no camping above 4,000 feet.", links=[DEC]), "north-country-vt": NCT, "north-country-oh-east": NCT, "north-country-oh-northwest": NCT, "north-country-oh-little-miami": NCT,
    "mountains-to-sea-piedmont": MST, "mountains-to-sea-plain": MST, "mountains-to-sea-outer-banks": MST,
    "potomac-heritage-gap": dict(camp="Camp and make fires only at the designated campgrounds for hikers and bikers. Most are free and cannot be reserved. Some public and private campgrounds cost a fee.", allow={"*": "limited"}, links=[("The Great Allegheny Passage Conservancy", "https://gaptrail.org/")]),
    "pine-mountain-ga": dict(camp="Camp only at the trail’s 21 named sites, with a permit for that site from the office of F. D. Roosevelt State Park. Be there before it closes and two hours before sunset. Fires only in the rings.", allow={"*": "limited"}, links=[("Backpacking on the Pine Mountain Trail", "https://pinemountaintrail.org/backpacking-on-the-pmt.html")]),
    "pinhoti-al": dict(camp="In the Talladega National Forest you may camp for up to 21 days in a row, outside its campgrounds. There are shelters along the trail. Nobody has checked the rules outside the forest for this map yet.", allow={"Talladega National Forest": "yes"}, links=[("Rules for camping, from the national forests in Alabama", "https://www.fs.usda.gov/r08/alabama/alerts/rules-camping")]),
    "massanutten": FOREST, "wild-oak": FOREST, "shenandoah-mountain": FOREST, "iron-mountain-va": FOREST,
    "fiery-gizzard": dict(camp="Camp only at the park’s campsites, which you have to reserve with Tennessee State Parks, for a fee.", allow={"*": "limited"}, links=[("Campsites at Fiery Gizzard", "https://reserve.tnstateparks.com/fiery-gizzard/camping/")]),
    "neusiok": dict(camp="You may camp anywhere along the trail, but not at the Pine Cliff picnic area. There are three shelters. The trail has no drinking water.", allow={"Croatan National Forest": "yes"}, links=[("Neusiok Trail, from the Forest Service", "https://www.fs.usda.gov/r08/northcarolina/recreation/trails/neusiok-trail")]),
    "uwharrie": dict(camp="You may camp in the national forest, but not in campgrounds and day-use sites, in most clearings for wildlife, or where a sign forbids it.", allow={"Uwharrie National Forest": "yes"}, links=[("Uwharrie National Forest, from the Forest Service", "https://www.fs.usda.gov/r08/northcarolina/recreation/uwharrie-national-forest-0")]),
    "foothills": dict(camp="Camp at the trail’s designated sites, at least 50 feet from the trail and the Chattooga River. No camping on the trail in Oconee and Table Rock State Parks. Fires only in the rings. The club advises bear canisters.", allow={"*": "limited"}, links=[("Questions and answers, from the Foothills Trail Conservancy", "https://foothillstrail.org/fht-faqs/")]),
    "palmetto-swamp-fox": dict(camp="Camp only at the designated places along the trail. Do not cut living trees.", allow={"*": "limited"}, links=[("Swamp Fox Passage, from South Carolina Trails", "https://sctrails.net/trails/trail/swamp-fox-passage")]),
    "palmetto-enoree": dict(camp="Camping is allowed, and there are camps at Sedalia and Brick House. The Forest Service asks for a permit to camp elsewhere in the forest: ask its Enoree Ranger District. Hang your food.", allow={"*": "limited"}, links=[("Enoree Passage, from the Palmetto Trail", "https://www.palmettotrail.org/trails/trail/enoree-passage")]),
    "appalachian-tn": dict(camp="No camping and no fires at Max Patch. In the Cherokee National Forest you may camp 100 feet or more from water, trails and parking lots. The Pisgah National Forest has distances of its own: ask there.", allow={"Cherokee National Forest": "yes"}, links=[ATC]),
    "appalachian-ga": dict(camp="In the Chattahoochee National Forest you may camp along the trail. No campfires between Slaughter Creek and Neel Gap. From January 1, 2027, hard-sided bear canisters are required on national forest land within half a mile of the trail.", links=[ATC, ("Bear canisters, from the Georgia Appalachian Trail Club", "https://georgia-atclub.org/plan-your-hike/bear-canister-info/")]),
    "benton-mackaye": dict(camp=SMOKIES["camp"] + " Nobody has checked the rules outside the park for this map yet.", allow={"Great Smoky Mountains": "limited"}, links=SMOKIES["links"] + [("Hiking all of it, from the Benton MacKaye Trail Association", "https://bmta.org/thru-hikers-guide/")]),
    "lakeshore-smokies": SMOKIES | dict(allow={"*": "limited"}),
    "mountains-to-sea-west": dict(camp="The trail has no campsites of its own. " + SMOKIES["camp"] + " Linville Gorge needs a permit on weekends and holidays from May to October. Nobody has checked the rules along the Blue Ridge Parkway and in the national forests for this map yet.", allow={"Great Smoky Mountains": "limited"}, links=SMOKIES["links"] + [("Questions and answers, from Friends of the Mountains-to-Sea Trail", "https://mountainstoseatrail.org/the-trail/faqs/")]),
    "art-loeb": dict(camp="In the Shining Rock Wilderness no campfires, at most ten people in a group, and food in a bear canister. Nobody has checked the rules for the rest of the trail for this map yet.", links=[("Shining Rock Wilderness, from the Forest Service", "https://www.fs.usda.gov/r08/northcarolina/recreation/shining-rock-wilderness"), ("Bear canisters, from the Forest Service", "https://www.fs.usda.gov/r08/northcarolina/safety-ethics")]),
    "cumberland-gap": dict(camp="Camp only at the park’s five backcountry campsites, with a free permit that you pick up at the visitor center the day before or on the day. Fires only in the rings there. Hang your food or use a bear canister.", allow={"*": "limited"}, links=[("Backcountry camping at Cumberland Gap", "https://www.nps.gov/cuga/planyourvisit/backcountry-camping.htm")]),
    "appalachian-smokies": SMOKIES | dict(allow={"*": "limited"}),
    "cumberland-trail": dict(camp="In the state park camp only at the campsites, and reserve them with Tennessee State Parks.", allow={"*": "limited"}, links=[("Campsites of the Cumberland Trail", "https://reserve.tnstateparks.com/cumberland-trail/campsites")]),
    "grafton-loop": dict(camp="No camping in Grafton Notch State Park. Elsewhere on the loop camp at its campsites. Low-impact camping is allowed only on the public lands, and fires only at designated sites there. No fires at the campsites on private land.", allow={"*": "limited"}, links=[("Guide to Grafton Notch and the Mahoosuc lands", "https://www.maine.gov/DACF/parksearch/PropertyGuides/PDF_GUIDE/graftonmahoosucguide.pdf")]),
    "appalachian-me": dict(camp="No camping above the tree line. Campfires only at designated sites. In Baxter State Park camp only at sites that you reserved, for a fee. Some other sites cost a fee as well.", allow={"*": "limited"}, links=[ATC]),
    "tully": dict(camp="Camping is not allowed along the trail, except at the shelter at Royalston Falls, where nobody can reserve, and at the tent sites of Tully Lake Campground, which have to be reserved. No open fires at the shelter.", allow={"*": "limited"}, links=[("The Tully Trail, from The Trustees", "https://thetrustees.org/content/tully-trail/")]),
    "appalachian-va-north": dict(camp=SHENANDOAH + "From the park to Manassas Gap Shelter camp only at shelters and designated sites. No camping on the trail in Sky Meadows State Park or between Loudoun Heights and the Potomac, and in the G. Richard Thompson area only with a written permission. No campfires north of the park.", allow={"Shenandoah National Park": "limited"}, links=[SHEN, ATC]),
    "appalachian-va-central": dict(camp=JEFFERSON + "Along the Blue Ridge Parkway not within a quarter mile of a road or 100 feet of water, and no campfires at Humpback Rocks. Around McAfee Knob camp only at designated sites.", allow=GWJ, links=[ATC]),
    "appalachian-va-southwest": dict(camp=JEFFERSON + "In Grayson Highlands State Park no campfires, and camp only at its campground or Wise Shelter.", allow=GWJ | {"Grayson Highlands": "limited"}, links=[ATC]),
    "tuscarora-va": dict(camp=SHENANDOAH + JEFFERSON + "A large part of the trail is on private land.", allow={"Shenandoah National Park": "limited"} | GWJ, links=[SHEN, ATC]),
    "sheltowee": dict(camp="In the Daniel Boone National Forest you may camp 300 feet or more from the trail, best at a site that is there already. In the Big South Fork a permit costs a fee. No camping in Natural Bridge State Park. Make a fire only where it is allowed, in a fire ring.", allow={"Daniel Boone National Forest": "yes", "Natural Bridge State": "no", "Big South Fork": "limited"}, links=[("Passes and permits, from the Sheltowee Trace Association", "https://www.sheltoweetrace.org/passes-and-permits")]),
    "appalachian-ct": dict(camp="Camp only at shelters and designated sites. No campfires.", allow={"*": "limited"}, links=[ATC]),
    "appalachian-ma": dict(camp="Camp only at shelters and designated sites. Campfires are allowed there, but not at Sages Ravine and Laurel Ridge.", allow={"*": "limited"}, links=[ATC]),
    "appalachian-vt": dict(camp="In the Green Mountain National Forest camp at a site that is there already, or 200 feet from trails and water, but not above 2,500 feet or where the trees are 8 feet or less. From Route 9 to the Massachusetts line, and around Stratton, Little Rock Pond and Killington, only at designated sites. No camping at Clarendon Gorge.", allow={"*": "limited"}, links=[ATC]),
    "long-trail": dict(camp="The trail has more than 70 shelters and campsites that anyone may use. Camping away from them depends on whose land it is, and nobody has checked that for this map yet: ask the Green Mountain Club.", allow={"*": "limited"}, links=[("The Long Trail, from the Green Mountain Club", "https://www.greenmountainclub.org/the-long-trail/")]),
    "appalachian-nh": dict(camp=WHITES, allow={"*": "limited"}, links=[ATC]),
    "pemi-loop": dict(camp=WHITES + "Here hikers have to keep their food in a hard-sided bear canister.", allow={"*": "limited"}, links=[ATC]),
    "cohos": dict(camp="In the White Mountain National Forest the rules of the forest count. North of Route 110 camp only at the trail’s shelters and tent platforms, where fires are not allowed, or at a state or private campground. No camping or fires in the Pondicherry refuge.", allow={"*": "limited"}, links=[("The Cohos Trail Association", "https://www.cohostrail.org/")]),
    "monadnock-sunapee": dict(camp="Camp only at the trail’s shelters and its tent platform. They cannot be reserved, and fires are not allowed.", allow={"*": "limited"}, links=[("The trail’s shelters", "https://www.msgtc.org/shelters/")]),
    "wapack": dict(camp="Camping is allowed only at Windblown in New Ipswich, about halfway.", allow={"*": "limited"}, links=[("Questions about the Wapack Trail", "https://wapack.org/frequently-asked-questions/")]),
    "midstate-ma": dict(camp="Nobody has checked the camping rules of the whole trail for this map yet. The club says that camping and fires are not allowed at Moose Hill Shelter.", links=[("The Midstate Trail Committee", "https://www.midstatetrail.org/")]),
    "new-england-ct": NET, "new-england-ma": NET,
    "tunxis": CT_SITES, "mohawk": CT_SITES, "nipmuck": CT_SITES, "natchaug": CT_SITES, "pachaug": CT_SITES, "mattatuck": CT_NONE, "shenipsit": CT_NONE, "quinnipiac": CT_NONE,
    "big-savage": SAVAGE, "meadow-mountain": SAVAGE,
    "shawnee-backpack": OHIO, "zaleski": OHIO, "logan-trail": OHIO,
    "appalachian-md": dict(camp="Camp only at shelters and designated campsites. No camping in Pen Mar Park, Washington Monument State Park or Gathland State Park, or on the C&O Canal path.", allow={"*": "limited"}, links=[ATC]),
    "appalachian-nj": dict(camp="Camp only at places that a sign marks for it.", allow={"*": "limited"}, links=[ATC]),
    "appalachian-ny": dict(camp="Camp only at shelters and designated sites. No camping at Nuclear Lake.", allow={"*": "limited"}, links=[ATC]),
    "co-canal": dict(camp="Camp only at the hiker-biker campsites and other designated sites. The hiker-biker sites are free, cannot be reserved, and are for one night each.", allow={"*": "limited"}, links=[("Camping on the C&O Canal", "https://www.nps.gov/choh/planyourvisit/primitive-campsites.htm")]),
    "northville-placid": dict(camp=STATE_LAND + "In the Adirondacks there is no camping above 4,000 feet.", links=[DEC]),
    "cranberry-lake": dict(camp=STATE_LAND + "In the Adirondacks there is no camping above 4,000 feet.", links=[DEC]),
    "devils-path": dict(camp=STATE_LAND + CATSKILLS, links=[DEC]),
    "escarpment": dict(camp=STATE_LAND + CATSKILLS, links=[DEC]),
    "long-path": dict(camp=STATE_LAND + CATSKILLS + " Parks and private land have rules of their own, and nobody has checked those for this map yet.", links=[DEC]),
    "finger-lakes-catskills": dict(camp=STATE_LAND + PRIVATE[0] + CATSKILLS, allow={"private": "no"}, links=[DEC, PRIVATE[1]]),
} | {tid: dict(camp=STATE_LAND + PRIVATE[0], allow={"private": "no"}, links=[DEC, PRIVATE[1]])
     for tid in ("finger-lakes-allegany", "finger-lakes-west", "finger-lakes-east", "crystal-hills", "bristol-hills", "letchworth", "onondaga")} | {tid: BUCKEYE for tid in TRAILS["OH"] if tid.startswith("buckeye-")}

# ---------- read on December 31, 2026 ----------
REST = "Nobody has checked the rules of the other land on the way for this map yet."
MNF = ("Forest rules, from the Forest Service", "https://www.fs.usda.gov/r09/monongahela/alerts/general-use-restrictions")
MNF_WILD = ("Wilderness restrictions, from the Forest Service", "https://www.fs.usda.gov/r09/monongahela/alerts/wilderness-restrictions")
MONONGAHELA = "In the Monongahela National Forest you may camp outside the campgrounds, for up to 14 days at one place. "
WILD = MONONGAHELA + "In the wilderness at most ten people in a group, and the Forest Service asks you to camp 200 feet or more from the trail. "
MNF_YES = {"Monongahela National Forest": "yes"}
WMA_WV = "In West Virginia’s wildlife management areas camp only in the places made for it, for a fee. Fires only in the rings there. "
WVDNR = ("Rules of the wildlife management areas, from West Virginia", "https://wvdnr.gov/lands-waters/wildlife-management-areas/rules-and-regulations/")
WAYNE = dict(camp="In the Wayne National Forest you may camp away from the campgrounds, but not on the trail or by a road, and not where a sign forbids it. Small campfires are allowed, best in a ring that is there.", allow={"Wayne National Forest": "yes"},
             links=[("Camping in the Wayne National Forest", "https://www.fs.usda.gov/r09/wayne/recreation/camping-cabins")])
HARRIMAN = "In Harriman and Bear Mountain State Parks camp only at the trail shelters, first come, first served. If one is occupied, the park allows camping 300 feet from it. Fires only in the fireplaces. "
PALISADES = ("Shelters in Harriman, from the New York state parks", "https://www.parks.ny.gov/documents/parks/HarrimanCampingatTrailShelters.pdf")
DCR = "On Massachusetts’ state land camp only at places made for it, and for at most two nights at a backcountry site. "
DCR_LAW = ("The state’s rules for camping", "https://www.law.cornell.edu/regulations/massachusetts/302-CMR-12-08")
NH_PARKS = "In New Hampshire’s state parks and forests camp only at designated campsites. "
NH_LAW = ("Rules of New Hampshire’s state parks", "https://gc.nh.gov/rules/state_agencies/res7300.html")
CHATTAHOOCHEE = "In the Chattahoochee National Forest you may camp outside the campgrounds, for up to 14 days. "
GA_FAQ = ("Questions and answers, from the Forest Service", "https://www.fs.usda.gov/r08/chattahoochee-oconee/about-area/faqs")
GA_YES = {"Chattahoochee National Forest": "yes"}
NANTAHALA = "In the Nantahala National Forest camp a quarter mile or more from a trailhead or recreation area, and 100 feet or more from the trail and from water. "
PALMETTO = "On the Palmetto Trail camp only in designated places. The rules are those of whoever owns the land, and the page of each passage has them. "
PALMETTO_LINK = ("Hiking the Palmetto Trail", "https://www.palmettotrail.org/hiking-101")
BIG_SOUTH_FORK = "In the Big South Fork you need a backcountry permit to camp, from a visitor center or online, and have to hang your food or lock it away. "
CAMPING |= {
    "dolly-sods": dict(camp=WILD + "No camping or campfires within 300 feet of Forest Roads 19 and 75, except at Red Creek Campground.", allow=MNF_YES, links=[("Dolly Sods Wilderness, from the Forest Service", "https://www.fs.usda.gov/r09/monongahela/recreation/dolly-sods-wilderness"), MNF_WILD]),
    "otter-creek": dict(camp=WILD.strip(), allow=MNF_YES, links=[("Otter Creek Wilderness, from the Forest Service", "https://www.fs.usda.gov/r09/monongahela/recreation/otter-creek-wilderness"), MNF_WILD]),
    "cranberry": dict(camp=WILD.strip(), allow=MNF_YES, links=[MNF_WILD, MNF]),
    "seneca-creek": dict(camp=MONONGAHELA.strip(), allow=MNF_YES, links=[MNF]),
    "north-fork-mountain": dict(camp=MONONGAHELA + "A few miles are on private land.", allow=MNF_YES, links=[MNF]),
    "allegheny-trail": dict(camp=MONONGAHELA + WMA_WV + "There are 12 shelters along the whole trail. " + REST, allow=MNF_YES | GWJ | {"Potts Creek Wildlife Management Area": "limited"}, links=[("Hiking all of it, from the Allegheny Trail", "https://hikethealleghenytrail.org/hike/thru-hike/"), MNF, WVDNR]),
    "great-eastern-headwaters": dict(camp=JEFFERSON + WMA_WV + REST, allow=GWJ | {"Wardensville Wildlife Management Area": "limited"}, links=[FOREST["links"][0], WVDNR]),
    "tuscarora-south": dict(camp=WMA_WV + "The state’s list says that camping is not permitted at all in the Sleepy Creek area. On the C&O Canal camp only at the hiker-biker sites. " + JEFFERSON + REST,
                            allow=GWJ | {"Sleepy Creek Wildlife Management Area": "no", "Wardensville Wildlife Management Area": "limited", "Chesapeake and Ohio Canal": "limited"},
                            links=[("Wildlife management areas of the district, from West Virginia", "https://wvdnr.gov/lands-waters/wildlife-management-areas/district-2-wildlife-management-areas/"), WVDNR, ("Camping on the C&O Canal", "https://www.nps.gov/choh/planyourvisit/primitive-campsites.htm")]),
    "great-eastern-ky-wv": dict(camp=WMA_WV + "Most of the way is not on public land. " + REST, allow={"R.D. Bailey Lake Wildlife Management Area": "limited"}, links=[WVDNR]),
    "great-eastern-pine-link": dict(camp="In Cumberland Gap National Historical Park camp only at the five backcountry campsites, with a free permit from the visitor center. " + REST, allow={"Cumberland Gap National Historical Park": "limited"}, links=[("Backcountry camping at Cumberland Gap", "https://www.nps.gov/cuga/planyourvisit/backcountry-camping.htm")]),
    "pine-mountain-ky": dict(camp="The state describes camping in the trail’s shelters, about every 14 miles. By law no open wood fires, except where there is a place made for them. " + REST, links=[("The trail, from the Office of Kentucky Nature Preserves", "https://eec.ky.gov/Nature-Preserves/Locations/Pages/Pine%20Mountain%20State%20Scenic%20Trail.aspx"), ("Kentucky’s law about the trail", "https://law.justia.com/codes/kentucky/chapter-148/section-148-874/")]),
    "north-south-lbl": dict(camp="Everyone of 18 years or older needs a backcountry permit, for a fee. You may camp along the trail, but not within 200 yards of the main roads and day-use areas, and the area’s map asks for 50 feet from the trail. There are shelters.", allow={"Land Between the Lakes": "yes"},
                            links=[("Rules, from Land Between the Lakes", "https://www.landbetweenthelakes.us/help-center/rules-and-regulations/"), ("Backcountry camping and permits", "https://www.landbetweenthelakes.us/play/backcountry-camping/")]),
    "john-muir-bsf": dict(camp=BIG_SOUTH_FORK + "Trips that start or end at Pickett CCC Memorial State Park also need the free permit of that park. Nobody has checked the rules of Pickett State Forest for this map yet.", allow={"Big South Fork": "limited"},
                          links=[("Permits for the backcountry, from the park", "https://www.nps.gov/biso/planyourvisit/permits.htm"), ("How to store food there", "https://www.nps.gov/biso/planyourvisit/foodstorage.htm")]),
    "wildcat-hollow": WAYNE, "archers-fork": WAYNE, "vesuvius": WAYNE,
    "burr-oak": dict(camp="In the state park camp only at the camps along the trail, for a fee. " + WAYNE["camp"], allow={"Burr Oak": "limited", "Wayne National Forest": "yes"}, links=[("Map of the trails, from Ohio", "https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/parks/parkmaps/burroaktrailmap.pdf"), *WAYNE["links"]]),
    "east-fork": dict(camp="Camp only at the designated camps along the trail. They are free, but you need a permit, which you fill in yourself.", allow={"*": "limited"}, links=[("East Fork State Park", "https://www.americasstateparks.org/state-park/east-fork/")]),
    "green-ridge": dict(camp="Backpackers may camp in Green Ridge State Forest with a permit, from the headquarters or a kiosk, before they go in.", allow={"Green Ridge State Forest": "yes"}, links=[("Trails and permits in Green Ridge State Forest", "https://dnr.maryland.gov/forests/Pages/publiclands/Greenridge/recreation-trails.aspx")]),
    "catoctin": dict(camp="No camping along the trail. There are campgrounds near it, in Cunningham Falls State Park, Gambrill State Park and Catoctin Mountain Park: reserve ahead.", allow={"*": "no"}, links=[("The trail in Gambrill State Park, from Maryland", "https://dnr.maryland.gov/publiclands/Pages/western/Gambrill/Trails-and-Trail-Maps.aspx"), ("The trail, from the National Park Service", "https://www.nps.gov/cato/planyourvisit/catoctin-national-recreation-trail.htm")]),
    "mason-dixon-south": dict(camp="No camping on or near the trail in Elk Neck State Forest, Iron Hill Park, White Clay Creek State Park and the Auburn Heights Preserve. In Maryland there are a few campgrounds near it, such as in Susquehanna State Park. The club knows of none near it in Delaware.",
                              allow={"Elk Neck State Forest": "no", "Iron Hill Park": "no", "White Clay Creek": "no", "Auburn": "no"}, links=[("Where to camp, from the Mason-Dixon Trail System", "https://masondixontrail.wixsite.com/mdts/campinglocations")]),
    "potomac-heritage-va": dict(camp="In Prince William Forest Park backpackers may camp only at the eight sites of the Chopawamsic backcountry area, with a reservation and without a campfire. " + REST, allow={"Prince William Forest Park": "limited"}, links=[("Camping in Prince William Forest Park", "https://www.nps.gov/prwi/planyourvisit/camping.htm")]),
    "robert-frost": dict(camp=DCR + REST, allow={"Mount Holyoke Range State Park": "limited", "Montague State Forest": "limited", "J.A. Skinner State Park": "limited"}, links=[DCR_LAW]),
    "mahican-mohawk": dict(camp=DCR + "The state forests at both ends of this part have campgrounds.", allow={"Savoy Mountain State Forest": "limited", "Mohawk Trail State Forest": "limited"}, links=[DCR_LAW]),
    "warner": dict(camp=DCR + REST, allow={"F. Gilbert Hills State Forest": "limited"}, links=[DCR_LAW]),
    "south-taconic": dict(camp="In Mount Washington State Forest in Massachusetts the backcountry campsites are closed until further notice. Nobody has checked the rules of Taconic State Park in New York for this map yet: ask there. It has a campground.", allow={"Mount Washington State Forest": "no"}, links=[("Mount Washington State Forest, from Massachusetts", "https://www.mass.gov/locations/mount-washington-state-forest")]),
    "wantastiquet-monadnock": dict(camp=NH_PARKS + REST, allow={"Pisgah State Park": "limited"}, links=[NH_LAW]),
    "metacomet-monadnock-nh": dict(camp=NH_PARKS + REST, allow={"Rhododendron State Park": "limited"}, links=[NH_LAW]),
    "cross-rivendell": dict(camp="The trail’s association allows no fires. Nobody has checked for this map yet where you may camp: ask the association.", links=[("The trail’s maps and guidelines", "https://rivendelltrail.squarespace.com/maps")]),
    "bold-coast": dict(camp="Camp only at the five designated campsites. They cannot be reserved: the logbook at the trailhead shows whether they are full.", allow={"*": "limited"}, links=[("Guide to Cutler Coast, from Maine", "https://www.maine.gov/dacf/parksearch/PropertyGuides/PDF_GUIDE/cutlercoastguide.pdf")]),
    "great-circle": dict(camp="On Maine’s public lands you may camp for up to 14 days. Nobody has checked for this map yet which places are made for it here, and where you may light a fire.", links=[("Rules of the public lands, from Maine", "https://www.maine.gov/dacf/parks/about/lands_rules.shtml")]),
    "international-appalachian-me": dict(camp="In Katahdin Woods and Waters camp only at the designated sites, and light a fire only in the rings there. Most sites were first come, first served in 2026. The trail has lean-tos of its own. " + REST, allow={"Katahdin Woods and Waters": "limited"}, links=[("Camping in Katahdin Woods and Waters", "https://www.nps.gov/kaww/planyourvisit/camping.htm"), ("The trail in Maine", "https://maineiat.org/the-trail/")]),
    "north-south-ri": dict(camp="On Rhode Island’s management areas you need a written permission of the state to camp. Arcadia has an area for backpackers. " + REST, allow={"Arcadia Management Area": "limited", "George Washington Management Area": "limited", "Carolina Management Area": "limited"}, links=[("Rhode Island’s rules for parks and management areas", "https://rules.sos.ri.gov/Regulations/part/250-100-00-7")]),
    "batona": dict(camp="Camp only at the designated campsites, with a permit from the office of that forest: Batona Camp, Lower Forge and Buttonwood Hill in Wharton, the campground in Brendan T. Byrne, and Lake Absegami in Bass River.", allow={"*": "limited"}, links=[("Map of the Batona Trail, from the Pinelands Alliance", "https://pinelandsalliance.org/wp-content/uploads/2019/01/Batona-Trail-Map-reduced2.pdf"), ("Wharton State Forest", "https://www.nj.gov/dep/parksandforests/parks/whartonstateforest.html")]),
    "highlands-nj": dict(camp="In New Jersey’s state parks and forests camp only at designated campsites. The trail’s guide names two campgrounds, in Stephens State Park and at Spruce Run. " + REST, allow={"Allamuchy Mountain State Park": "limited", "Norvin Green State Forest": "limited", "Long Pond Ironworks State Park": "limited"}, links=[("Guide to the Highlands Trail", "https://secure.nynjtc.org/book/export/html/5816"), ("New Jersey’s rule for hikers’ camps", "https://regulations.justia.com/states/new-jersey/title-7/chapter-2/subchapter-12/section-7-2-12-5")]),
    "highlands-ny": dict(camp="The guide to the trail names no place to camp in New York. Nobody has checked the rules of each park on the way for this map yet.", links=[("Guide to the Highlands Trail", "https://secure.nynjtc.org/book/export/html/5816")]),
    "ramapo-dunderberg": dict(camp=HARRIMAN.strip(), allow={"*": "limited"}, links=[PALISADES]),
    "suffern-bear-mountain": dict(camp=HARRIMAN.strip(), allow={"*": "limited"}, links=[PALISADES]),
    "shawangunk-ridge": dict(camp=STATE_LAND + "No camping or campfires in the Mohonk Preserve, and none in wildlife management areas. In Minnewaska the only camping is at the Gateway Campground near the entrance.", allow={"Minnewaska State Park Preserve": "no", "Mohonk Preserve": "no"},
                             links=[("Guide to the Shawangunk Ridge Trail", "https://secure.nynjtc.org/book/export/html/3537"), DEC, ("Rules of the Mohonk Preserve", "https://mohonkpreserve.org/guidelines"), ("Minnewaska State Park Preserve", "https://parks.ny.gov/visit/state-parks/minnewaska-state-park-preserve")]),
    "paumanok": dict(camp="On the state’s land on Long Island everyone over 12 needs a free access permit. East Hampton has a campsite for hikers in Rod’s Valley, for one night and with a permit of the town. " + REST, links=[("Access permits for Long Island", "https://dec.ny.gov/places-to-go/long-island-state-land-access-permits"), ("The campsite of East Hampton", "https://ehamptonny.gov/546/Paumanok-Campsite")]),
    "interloken": dict(camp="In the Finger Lakes National Forest you may camp away from the campgrounds. Ask its office how far from the trail.", allow={"Finger Lakes National Forest": "yes"}, links=[("Finger Lakes National Forest, from the Forest Service", "https://www.fs.usda.gov/r09/gmfl/recreation/finger-lakes-hector-district")]),
    "taconic-crest": dict(camp=STATE_LAND + REST, links=[DEC]),
    "westside-overland": dict(camp="The trail has lean-tos, first come, first served, to be shared. " + STATE_LAND.strip(), links=[("Questions and answers about the trail", "https://hikechautauqua.com/faqs/"), DEC]),
    "link": dict(camp=STATE_LAND + "No camping in wildlife management areas. " + REST, links=[DEC]),
    "appalachian-nc": dict(camp=NANTAHALA + "At Fontana Dam camp only at the shelter. The Appalachian Trail Conservancy strongly advises a bear canister.", allow={"Nantahala National Forest": "yes"}, links=[ATC]),
    "bartram": dict(camp=CHATTAHOOCHEE + "Where the trail runs along the Chattooga River, camp 100 feet or more from the river. Nobody has checked the rules in the Nantahala National Forest away from the Appalachian Trail for this map yet.", allow=GA_YES, links=[GA_FAQ, ("Chattooga River Trail, from the Forest Service", "https://www.fs.usda.gov/r08/chattahoochee-oconee/recreation/chattooga-river-trail")]),
    "falls-lake": dict(camp="Camp only at designated campgrounds. The state park has walk-in sites for backpackers at Shinleaf, close to the trail.", allow={"*": "limited"}, links=[("Camping at Falls Lake, from North Carolina", "https://www.ncparks.gov/state-parks/falls-lake-state-recreation-area/camping"), ("Shinleaf campground", "https://www.ncparks.gov/park-features/falls-lake-state-recreation-area-shinleaf-campground")]),
    "chattooga": dict(camp="In this part of the Sumter National Forest you may camp without a permit. The Forest Service asks for 50 feet or more from water and trails and half a mile from a road or parking lot. On the Georgia side it wants 100 feet from the river. North of the Highway 28 bridge at most six people may camp together.", allow={"Sumter National Forest": "yes"},
                      links=[("Camping in the Sumter National Forest", "https://www.fs.usda.gov/activity/scnfs/recreation/camping-cabins"), ("Limits on the upper Chattooga", "https://www.fs.usda.gov/r08/francismarionsumter/alerts/upper-chattooga-river-corridor-restrictions")]),
    "palmetto-lakes": dict(camp=PALMETTO + "On the Lake Marion Passage camping is allowed at several boat landings. No camping in Manchester State Forest.", allow={"Manchester State Forest": "no", "*": "limited"}, links=[PALMETTO_LINK, ("Lake Marion Passage, from South Carolina Trails", "https://www.sctrails.net/trails/trail/lake-marion-passage-palmetto-trail"), ("Manchester State Forest", "https://www.sctrails.net/trails/trail/manchester-state-forest")]),
    "palmetto-midlands": dict(camp=PALMETTO + "No camping in Manchester State Forest. Poinsett State Park has a campground.", allow={"Manchester State Forest": "no", "*": "limited"}, links=[PALMETTO_LINK, ("Manchester State Forest", "https://www.sctrails.net/trails/trail/manchester-state-forest")]),
    "palmetto-upstate": dict(camp=PALMETTO + "In the Jocassee Gorges you need a permit, which you get online, and a place 25 feet or more from water. In Croft State Park camp at its campground.", allow={"*": "limited"}, links=[PALMETTO_LINK, ("Rules for the Jocassee Gorges, from South Carolina", "https://www.dnr.sc.gov/mlands/specregs.html")]),
    "duncan-ridge": dict(camp=CHATTAHOOCHEE + "Nobody has checked for this map yet whether the wildlife management areas on the way have rules of their own.", allow=GA_YES, links=[GA_FAQ]),
    "pinhoti-ga": dict(camp=CHATTAHOOCHEE + "No camping where the trail crosses private land. Nobody has checked the wildlife management areas for this map yet.", allow=GA_YES | {"private": "no"}, links=[GA_FAQ]),
    "great-eastern-lookout": dict(camp="In Cloudland Canyon State Park camp only at its campsites. The backcountry sites cost a fee and are reserved ahead. " + REST, allow={"Cloudland Canyon State Park": "limited"}, links=[("Cloudland Canyon State Park", "https://gastateparks.org/CloudlandCanyon")]),
    "eastern-continental-al": dict(camp="In the Conecuh National Forest camp 200 feet or more from the trail. In the season for hunting deer with guns, about mid-November through January, you need a written permission of the forest’s office to camp outside Open Pond Campground. " + REST, allow={"Conecuh National Forest": "yes"}, links=[("Conecuh National Forest, from the Forest Service", "https://www.fs.usda.gov/media/237553")]),
}
# Read on that day. The Forest Service and some states do not let programs open their pages, so those were read as a search showed them.
LATER = set("""dolly-sods otter-creek cranberry seneca-creek north-fork-mountain allegheny-trail great-eastern-headwaters tuscarora-south
    great-eastern-ky-wv great-eastern-pine-link pine-mountain-ky north-south-lbl john-muir-bsf wildcat-hollow archers-fork vesuvius burr-oak east-fork green-ridge catoctin mason-dixon-south potomac-heritage-va robert-frost
    mahican-mohawk warner south-taconic wantastiquet-monadnock metacomet-monadnock-nh cross-rivendell bold-coast great-circle international-appalachian-me north-south-ri batona highlands-nj highlands-ny ramapo-dunderberg
    suffern-bear-mountain shawangunk-ridge paumanok interloken taconic-crest westside-overland link appalachian-nc bartram falls-lake chattooga palmetto-lakes palmetto-midlands palmetto-upstate duncan-ridge pinhoti-ga
    great-eastern-lookout eastern-continental-al grand-enchantment-az""".split())

# ---------- the states that have a file of their own ----------
RESEARCH = {f.stem.upper(): json.loads(f.read_text(encoding="utf-8")) for f in sorted((Path(__file__).parent / "states").glob("??.json"))}
WIKIPEDIA = {}
for _state, _told in RESEARCH.items():
    for _tid, _t in _told["trails"].items():
        TRAILS.setdefault(_state, {})[_tid] = _t
        if _t.get("camp"):
            CAMPING[_tid] = dict(camp=_t["camp"], allow=_t.get("allow") or {}, links=_t["camp_links"])
        if _t.get("wikipedia"):
            WIKIPEDIA[_tid] = _t["wikipedia"]


"""List the towns that a question can name, as in "a loop near Scranton". Writes data/towns.js.

    python scripts/build_towns.py

From the US Census Bureau's gazetteer, which is public domain: every city, borough and town in Pennsylvania, and some
cities and trail towns in the other states. A name that more than one state has goes to the first in this list, and the others have their state behind it. Needs only Python itself.
"""
import json
import re
import urllib.request

from common import CACHE, DATA

URL = "https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2025_Gazetteer/2025_gaz_place_%s.txt"
# Where a town in Pennsylvania has the same name, that one wins, so towns such as Kingston or Athens are left out here.
NEARBY = {"36": ["New York", "Buffalo", "Rochester", "Syracuse", "Binghamton", "Ithaca", "Elmira", "Corning", "Jamestown", "Olean",
                 "Albany", "Schenectady", "Saratoga Springs", "Lake Placid", "Poughkeepsie", "Plattsburgh", "Glens Falls", "Cortland", "Hornell", "Watertown"],
          "34": ["Newark", "Trenton", "Camden", "Paterson", "Morristown", "Atlantic City", "Vineland"], "24": ["Baltimore", "Hagerstown", "Frederick", "Cumberland", "Annapolis", "Rockville", "Frostburg", "Thurmont", "Hancock"], "11": ["Washington"],
          "39": ["Cleveland", "Akron", "Youngstown", "Columbus", "Cincinnati", "Toledo", "Chillicothe", "Portsmouth", "Ironton", "Logan", "Zanesville"], "10": ["Wilmington"], "54": ["Morgantown", "Wheeling", "Elkins", "Charleston", "Marlinton", "Richwood", "Summersville"],
          "09": ["Hartford", "New Haven", "Waterbury", "Torrington", "Danbury", "Norwich", "Stamford", "New London"], "44": ["Providence", "Warwick"],
          "25": ["Boston", "Worcester", "Springfield", "Pittsfield", "North Adams", "Greenfield", "Fitchburg", "Gardner", "Lowell"],
          "50": ["Burlington", "Montpelier", "Rutland", "Bennington", "Brattleboro", "Stowe", "Middlebury", "St. Johnsbury"],
          "33": ["Concord", "Manchester", "Nashua", "Keene", "Lincoln", "North Conway", "Littleton", "Gorham", "Colebrook"],
          "41": ["Portland", "Eugene", "Salem", "Bend", "Medford", "Ashland", "Hood River", "Government Camp", "Sisters", "Oakridge", "Joseph", "Enterprise", "Brookings", "Gold Beach", "Grants Pass", "Klamath Falls", "Cascade Locks"],
          "23": ["Portland", "Lewiston", "Farmington", "Millinocket", "Rangeley", "Machias"],
          "51": ["Roanoke", "Charlottesville", "Harrisonburg", "Lynchburg", "Richmond", "Winchester", "Front Royal", "Luray", "Staunton", "Damascus", "Marion", "Pearisburg", "Blacksburg", "Covington", "Norfolk", "Virginia Beach"],
          "21": ["Lexington", "Louisville", "Morehead", "London", "Corbin", "Whitesburg", "Pikeville", "Bowling Green", "Paducah"],
          "47": ["Nashville", "Knoxville", "Chattanooga", "Memphis", "Gatlinburg", "Johnson City", "Kingsport", "Erwin", "Elizabethton", "Crossville", "Townsend"],
          "37": ["Asheville", "Charlotte", "Raleigh", "Durham", "Greensboro", "Winston-Salem", "Boone", "Brevard", "Bryson City", "Hot Springs", "Waynesville", "Murphy", "Robbinsville", "Hendersonville"],
          "45": ["Walhalla", "Pickens", "Clemson", "Spartanburg", "Seneca"], "13": ["Atlanta", "Augusta", "Savannah", "Dahlonega", "Blue Ridge", "Hiawassee", "Clayton", "Ellijay", "Helen", "Pine Mountain"],
          "01": ["Birmingham", "Huntsville", "Talladega", "Heflin", "Sylacauga", "Anniston", "Mobile"],
          "12": ["Miami", "Orlando", "Tampa", "Jacksonville", "Tallahassee", "Gainesville", "Ocala", "Pensacola", "Naples", "Lake City", "Okeechobee", "White Springs", "Fort Lauderdale"],
          "26": ["Detroit", "Grand Rapids", "Lansing", "Ann Arbor", "Traverse City", "Petoskey", "Mackinaw City", "St. Ignace", "Marquette", "Munising", "Houghton", "Copper Harbor", "Ironwood", "Grayling", "Cadillac", "Manistee"],
          "55": ["Milwaukee", "Madison", "Green Bay", "Eau Claire", "La Crosse", "Wausau", "Ashland", "Bayfield", "Hayward", "Rhinelander", "Baraboo", "Superior"],
          "27": ["Minneapolis", "St. Paul", "Duluth", "Rochester", "Ely", "Grand Marais", "Two Harbors", "Silver Bay", "Grand Rapids", "Walker", "Bemidji"],
          "38": ["Fargo", "Bismarck", "Grand Forks", "Minot", "Medora", "Watford City", "Dickinson"], "46": ["Rapid City", "Sioux Falls", "Custer", "Deadwood", "Hot Springs", "Hill City", "Wall", "Sturgis"],
          "31": ["Omaha", "Lincoln", "Chadron", "Crawford", "Valentine"], "20": ["Wichita", "Topeka", "Kansas City", "Lawrence", "Manhattan", "Independence"],
          "19": ["Des Moines", "Cedar Rapids", "Dubuque", "Iowa City", "Decorah", "Sioux City"], "29": ["St. Louis", "Kansas City", "Springfield", "Columbia", "Branson", "Rolla", "Ironton", "Van Buren", "Eminence", "Potosi", "Steelville"],
          "05": ["Little Rock", "Fayetteville", "Hot Springs", "Fort Smith", "Mena", "Jasper", "Harrison", "Russellville", "Mountain View", "Bentonville", "Ozark"], "40": ["Oklahoma City", "Tulsa", "Talihina", "Broken Bow", "Lawton"],
          "48": ["Houston", "Dallas", "Austin", "San Antonio", "El Paso", "Fort Worth", "Huntsville", "Conroe", "Alpine", "Marathon", "Presidio", "Amarillo", "Lubbock", "Georgetown", "Van Horn"],
          "22": ["New Orleans", "Baton Rouge", "Shreveport", "Alexandria", "Lafayette", "Natchitoches", "Leesville"], "28": ["Jackson", "Hattiesburg", "Natchez", "Tupelo", "Biloxi", "Gulfport"],
          "18": ["Indianapolis", "Bloomington", "Fort Wayne", "Evansville", "Nashville", "Salem", "Corydon", "Scottsburg", "South Bend"], "17": ["Chicago", "Springfield", "Peoria", "Carbondale", "Champaign", "Harrisburg", "Vienna", "Rockford"],
          "08": ["Denver", "Colorado Springs", "Boulder", "Fort Collins", "Durango", "Aspen", "Leadville", "Salida", "Grand Junction", "Glenwood Springs", "Estes Park", "Steamboat Springs", "Silverton", "Pagosa Springs", "Buena Vista", "Breckenridge", "Vail", "Creede", "Gunnison", "Crested Butte", "Westcliffe", "Lake City"],
          "35": ["Albuquerque", "Santa Fe", "Taos", "Las Cruces", "Silver City", "Los Alamos", "Pie Town", "Grants", "Cuba", "Chama", "Ruidoso", "Alamogordo", "Las Vegas"],
          "04": ["Phoenix", "Tucson", "Flagstaff", "Sedona", "Prescott", "Page", "Payson", "Pine", "Tusayan", "Superior", "Oracle", "Patagonia", "Yuma", "Kingman"],
          "49": ["Salt Lake City", "Provo", "Moab", "St. George", "Kanab", "Escalante", "Springdale", "Torrey", "Vernal", "Logan", "Ogden", "Park City", "Kamas", "Blanding", "Boulder"],
          "32": ["Las Vegas", "Reno", "Carson City", "Elko", "Ely", "Austin", "Wells"], "56": ["Cheyenne", "Casper", "Jackson", "Laramie", "Lander", "Pinedale", "Cody", "Sheridan", "Buffalo", "Dubois", "Rawlins", "Saratoga"],
          "30": ["Billings", "Missoula", "Bozeman", "Helena", "Great Falls", "Kalispell", "Whitefish", "Butte", "Red Lodge", "Hamilton", "Libby", "Gardiner", "West Yellowstone", "Cooke City", "East Glacier Park Village", "Eureka", "Choteau", "Augusta"],
          "16": ["Boise", "Coeur d'Alene", "Idaho Falls", "Ketchum", "Stanley", "Sandpoint", "McCall", "Lewiston", "Salmon", "Riggins", "Driggs", "Pocatello", "Twin Falls", "Grangeville", "Bonners Ferry"],
          "53": ["Seattle", "Spokane", "Tacoma", "Olympia", "Bellingham", "Port Angeles", "Wenatchee", "Leavenworth", "Yakima", "Packwood", "Winthrop", "Forks", "Vancouver", "Anacortes", "Oroville", "Skykomish"],
          "06": ["Los Angeles", "San Francisco", "San Diego", "Sacramento", "San Jose", "Fresno", "Bakersfield", "Redding", "Truckee", "South Lake Tahoe", "Mammoth Lakes", "Bishop", "Lone Pine", "Independence", "Palm Springs", "Big Bear Lake", "Idyllwild", "Santa Barbara", "Santa Cruz", "Eureka", "Mount Shasta",
                 "Chester", "Etna", "Quincy", "Kennedy Meadows", "Tehachapi", "Wrightwood", "Three Rivers", "Oakland", "Ridgecrest", "San Luis Obispo", "Monterey", "Arcata", "Shelter Cove", "Avalon", "Campo", "Julian"]}
STATES = {"41": "Oregon", "23": "Maine", "12": "Florida", "26": "Michigan", "55": "Wisconsin", "27": "Minnesota", "38": "North Dakota", "46": "South Dakota", "31": "Nebraska", "20": "Kansas", "19": "Iowa", "29": "Missouri", "05": "Arkansas",
          "40": "Oklahoma", "48": "Texas", "22": "Louisiana", "28": "Mississippi", "18": "Indiana", "17": "Illinois", "08": "Colorado", "35": "New Mexico", "04": "Arizona", "49": "Utah", "32": "Nevada", "56": "Wyoming", "30": "Montana", "16": "Idaho",
          "53": "Washington", "06": "California", "33": "New Hampshire", "42": "Pennsylvania"}
# Who gets the plain name in place of the first in the list, or of a small borough in Pennsylvania.
FIRST = {"Las Vegas": "32", "Kansas City": "29", "Eureka": "06", "Jackson": "56", "Lincoln": "31", "Denver": "08", "Dallas": "48", "Houston": "48", "Austin": "48", "Portland": "41", "Oakland": "06", "Madison": "55", "Eau Claire": "55"}


def places(state):
    saved = CACHE / f"towns-{state}.txt"
    if not saved.exists():
        CACHE.mkdir(exist_ok=True)
        with urllib.request.urlopen(URL % state, timeout=60) as reply:
            saved.write_bytes(reply.read())
    head, *rows = saved.read_text(encoding="utf-8-sig").splitlines()
    keys = [key.strip() for key in head.split("|")]
    for row in rows:
        yield dict(zip(keys, (cell.strip() for cell in row.split("|"))))


def main():
    towns = {}
    # Pennsylvania comes first, so that its towns win over most others: "Washington" is the one in Pennsylvania, "Washington DC" is not.
    for state in ["42", *NEARBY]:
        best = {}
        for place in places(state):
            kind = re.search(r" (city|borough|town|village|municipality|CDP|urban county|city and town|consolidated government|unified government|metropolitan government|metro government|consolidated-unified government)( \(balance\))?$", place["NAME"])
            if not kind and place["NAME"] not in ("Carson City", "Butte-Silver Bow (balance)"):
                continue
            name, size = place["NAME"][:kind.start()] if kind else place["NAME"], int(place["ALAND"])
            name = {"City of Creede": "Creede", "Boise City": "Boise", "Butte-Silver Bow (balance)": "Butte"}.get(name, name)
            name = re.sub(r"^(Nashville-Davidson|Idyllwild-Pine Cove|Louisville/Jefferson County|Lexington-Fayette|Augusta-Richmond County).*", lambda m: re.split(r"[-/]", m[1])[0], name)
            # Outside Pennsylvania many towns in the mountains are only places that the Census counts.
            if state == "42" and kind[1] == "CDP" or state != "42" and name not in NEARBY[state]:
                continue
            # A few boroughs share a name. The larger one is meant more often.
            if size > best.get(name, (0,))[0]:
                best[name] = (size, [round(float(place["INTPTLONG"]), 3), round(float(place["INTPTLAT"]), 3)])
        assert state == "42" or len(best) == len(NEARBY[state]), (state, NEARBY[state], best)
        for name, (_, at) in best.items():
            name = f"{name} DC" if state == "11" else name
            if name not in towns and FIRST.get(name, state) == state:
                towns[name] = at
            elif state in STATES:
                towns[f"{name}, {STATES[state]}"] = at
    target = DATA / "towns.js"
    text = json.dumps(dict(sorted(towns.items())), ensure_ascii=False, separators=(",", ":"))
    target.write_text(f"window.TOWNS = {text};\n", encoding="utf-8", newline="\n")
    print(f"{len(towns)} towns, {target.stat().st_size / 1000:.0f} kB")


if __name__ == "__main__":
    main()

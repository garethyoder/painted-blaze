"use strict";
// Puts the trails of the other states beside Pennsylvania's. The map starts with a short list of them, data/index.js: a rough line,
// and what the list, the filters and the questions need. The rest about a state, data/near-*.js, is 20 times as much. It comes
// when someone looks at a trail there: window.details.
// Those files keep their own lists of roads and of land, so the numbers that point into them move up here. Nothing about a
// Pennsylvania trail changes, except that it learns which of the other trails it meets, and which paths branch off its side trails.
window.details = (() => {
  const { INDEX = { trails: [], guide: {} }, POPULARITY, TRAIL_DATA: map, PROFILE_DATA: profiles, POINT_DATA: places, SIDE_DATA: branches, GUIDE: guide } = window;
  const NEAR = (window.NEAR ??= {});
  // Pennsylvania's trails have no `states`, because the map began with them.
  window.STATES = {
    AL: "Alabama", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware", FL: "Florida",
    GA: "Georgia", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana",
    ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana",
    NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota",
    OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee",
    TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
  };
  const UNCHECKED = "Nobody has checked the camping rules of this trail for this map yet. Ask the agency that looks after the land before you go.";
  const { links = {}, views = {} } = NEAR.links ?? {};
  Object.assign(POPULARITY.views, views);

  // ---------- what the map starts with ----------
  const rough = new Map(); // the trails whose details are not here yet, and the file that has them
  const byId = new Map(map.trails.map((t) => [t.id, t]));
  for (const { file, ...t } of INDEX.trails) {
    map.trails.push(t);
    byId.set(t.id, t);
    rough.set(t.id, file);
    t.roads = [];
    guide.trails[t.id] = { camp: UNCHECKED, blazes: "No source for this map tells the color.", ...INDEX.guide[t.id] };
    // Until the heights come, everything that asks about the trail gets a flat one, and nobody shows that.
    profiles.trails[t.id] = { feet: t.legs.map(() => [0, 0]), land: [[0, t.mapped, "ask", -1]], meets: [] };
  }
  const meet = (id) => { const { meets } = profiles.trails[id]; meets.push(...(links[id] ?? []).filter(([other]) => byId.has(other))); meets.sort((a, b) => a[1] - b[1]); };
  for (const id of byId.keys()) if (!rough.has(id)) meet(id);
  branches.sides.push(...(NEAR.PA?.sides ?? []));

  // ---------- the rest about a state ----------
  const watchers = new Set();
  function add(file) {
    const { trails, roads, names, profiles: measured, points, sides } = NEAR[file];
    const road = map.roads.length, land = profiles.names.length, ids = trails.map((t) => t.id);
    map.roads.push(...roads);
    profiles.names.push(...names);
    for (const t of trails) {
      Object.assign(byId.get(t.id), t, { roads: t.roads.map(([from, to, n]) => [from, to, n + road]) });
      profiles.trails[t.id] = { ...measured[t.id], land: measured[t.id].land.map(([from, to, camp, n]) => [from, to, camp, n + land]), meets: [...measured[t.id].meets] };
      meet(t.id);
      rough.delete(t.id);
    }
    places.points.push(...points);
    branches.sides.push(...sides);
    NEAR[file] = null; // it is all in the lists above
    for (const watcher of watchers) watcher(ids);
  }
  // A script and not a request, because the page also has to work as a file that someone opens.
  const coming = new Map();
  function fetchFile(file) {
    if (!coming.has(file)) coming.set(file, new Promise((done, failed) => {
      const script = document.createElement("script");
      script.src = nameOf(file);
      script.onload = () => { script.remove(); add(file); done(); };
      script.onerror = () => { script.remove(); coming.delete(file); failed(new Error(`${script.src} did not come`)); };
      document.head.append(script);
    }));
    return coming.get(file);
  }
  const nameOf = (file) => `data/near-${file.toLowerCase()}.js`;
  const has = (id) => !rough.has(id);
  return {
    has, add,
    // Gets the details of these trails, unless they are here. It fails if one of them cannot be had, as without service.
    need: (ids) => Promise.all([...new Set(ids.map((id) => rough.get(id)).filter(Boolean))].map(fetchFile)),
    watch: (watcher) => watchers.add(watcher),
    // The files that this device has used, for sw.js.
    files: () => [...coming.keys()].map(nameOf),
  };
})();

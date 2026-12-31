"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const { load, trailOf, routeOf, join, STATES: files } = require("./load.js");
load("data/sides.js", "data/guide.js", "data/towns.js", "data/popularity.js", "data/people.js");
const home = JSON.stringify([TRAIL_DATA.trails, TRAIL_DATA.roads.length, GUIDE.trails, POINT_DATA.points.length]), first = TRAIL_DATA.trails.length, own = SIDE_DATA.sides.length, places = POINT_DATA.points.length;
const land = PROFILE_DATA.names.length, roads = TRAIL_DATA.roads.length, before = Object.fromEntries(TRAIL_DATA.trails.map((t) => [t.id, JSON.stringify(PROFILE_DATA.trails[t.id].land)]));
join({ whole: false });
load("blaze.js", "ask.js");
const fresh = TRAIL_DATA.trails.slice(first), ids = TRAIL_DATA.trails.map((t) => t.id);
const short = JSON.parse(JSON.stringify(fresh)), told = new Set(); // as the map starts
details.watch((some) => { for (const id of some) told.add(id); });
for (const id of files) { load(`data/near-${id.toLowerCase()}.js`); details.add(id); }

test("the map starts with a short list, and gets the rest state by state", () => {
  assert.equal(told.size, fresh.length);
  for (const [i, t] of fresh.entries()) {
    assert.equal(short[i].id, t.id);
    assert.ok(details.has(t.id) && short[i].roads.length === 0 && short[i].lines.length === t.legs.length, t.id);
    // The rough line starts and ends where the trail does.
    for (const [n, line] of short[i].lines.entries()) for (const end of [0, -1]) assert.ok(measure.metresBetween(line.at(end), t.lines[n].at(end)) < 15, t.id);
  }
  assert.ok(fs.statSync(path.join(__dirname, "../data/index.js")).size < 2.2e6); // all 48 states should fit
});

test("the short list is made from the newest data", () => {
  assert.equal(fs.readFileSync(path.join(__dirname, "../data/index.js"), "utf8"), require("../scripts/build_index.js").build(), "Run node scripts/build_index.js");
});

test("the trails of other states leave Pennsylvania's as they were", () => {
  assert.equal(JSON.stringify([TRAIL_DATA.trails.slice(0, first), roads, Object.fromEntries(Object.entries(GUIDE.trails).slice(0, first)), places]), home);
  for (const [id, old] of Object.entries(before)) assert.equal(JSON.stringify(PROFILE_DATA.trails[id].land), old);
  assert.equal(new Set(ids).size, ids.length);
});

test("every new trail has a line, heights, land, roads and a page that fit together", () => {
  assert.ok(fresh.length > 500);
  // Every state of the 48 has some.
  const all = new Set(fresh.flatMap((t) => t.states));
  assert.deepEqual(Object.keys(STATES).filter((s) => s !== "PA" && !all.has(s)), []);
  assert.equal(Object.keys(STATES).length, 48);
  for (const t of fresh) {
    const { feet, land: strips, meets } = PROFILE_DATA.trails[t.id], route = routeOf(t.id), guide = GUIDE.trails[t.id];
    assert.equal(feet.length, t.legs.length, t.id);
    assert.ok(t.states.length && t.states.every((s) => STATES[s]) && t.states.some((s) => s !== "PA"), t.id);
    assert.ok(Math.abs(route.miles - t.mapped) < 0.2 && t.mapped > 2, `${t.id} ${route.miles}`);
    for (const leg of route.legs) for (const height of leg.heights) assert.ok(height > -300 && height < 14600, `${t.id} ${height}`);
    for (const [from, to, camp, name] of strips) assert.ok(from <= to && to <= route.miles + 0.1 && /^(yes|limited|ask|no)$/.test(camp) && typeof PROFILE_DATA.names[name] === "string", t.id);
    for (const [from, to, road] of t.roads) assert.ok(from < to && to <= route.miles + 0.1 && road >= roads && TRAIL_DATA.roads[road], t.id);
    for (const [other] of meets) assert.ok(trailOf(other) && other !== t.id, `${t.id} meets ${other}`);
    assert.ok(guide.way.go && guide.camp && guide.start && guide.end, t.id);
    assert.ok(!t.link || /^https?:/.test(t.link), t.id);
    // Each piece starts near where the one before ended, or a gap is told.
    for (let i = 1; i < t.legs.length; i++) assert.ok(t.between[i - 1] !== undefined, t.id);
  }
  assert.ok(land < PROFILE_DATA.names.length);
});

test("a route along the floor of a canyon does not climb its walls", () => {
  for (const [id, most] of [["zion-narrows", 100], ["paria-canyon", 200], ["buckskin-gulch", 400], ["coyote-gulch", 400]]) {
    let up = 0;
    for (const [, ...steps] of PROFILE_DATA.trails[id].feet) for (const step of steps) up += Math.max(0, step);
    assert.ok(up < most, `${id} climbs ${up} feet`);
  }
});

test("side trails say what they branch off, and lines are in the states of the map", () => {
  const added = SIDE_DATA.sides.slice(own), via = added.filter((s) => s.via);
  assert.ok(added.length > 300 && via.length > 50, `${added.length} ${via.length}`);
  for (const s of added) {
    assert.ok(s.lines.length && s.meets.length && s.meets.every(([id]) => trailOf(id)), s.name);
    if (s.via) assert.ok(s.meets.every((m) => m.length === 1), s.name);
    if (s.blaze) assert.doesNotThrow(() => blazes.say(s.blaze));
    for (const line of s.lines) for (const [x, y] of line) assert.ok(x > -125 && x < -66.9 && y > 24.4 && y < 49.1, s.name);
  }
  assert.ok(via.some((s) => trailOf(s.meets[0][0]).states === undefined), "none in Pennsylvania");
});

test("places near the new trails have miles that are on them", () => {
  const long = new Map(ids.map((id) => [id, routeOf(id).miles]));
  for (const p of POINT_DATA.points.slice(places)) for (const [id, metres, mile] of p.near) assert.ok(long.has(id) && metres >= 0 && (mile === null || (mile >= 0 && mile <= long.get(id) + 0.1)), `${p.name} ${id}`);
  // A build without the stream maps is only for trying things. A trail along a ridge or in the sandhills of Florida can be dry, but no long one, and no state.
  const wet = new Set(POINT_DATA.points.filter((p) => p.drains).flatMap((p) => p.near.map(([id]) => id)));
  // The stream maps of USGS have none on Isle Royale, only its lakes.
  for (const t of fresh.filter((t) => t.mapped > 30 && !["greenstone-ridge", "feldtmann-loop"].includes(t.id))) assert.ok(wet.has(t.id), `${t.id} has no streams`);
  for (const state of new Set(fresh.flatMap((t) => t.states))) assert.ok(fresh.some((t) => t.states.includes(state) && wet.has(t.id)), `${state} has no streams`);
  for (const layer of ["water", "camp", "parking", "vista"]) assert.ok(POINT_DATA.points.slice(places).some((p) => p.layer === layer), layer);
});

test("a question can name a state", () => {
  const found = (question) => { const { rows, unknown, close } = ask.answer(question, ids, { walked: new Set(), favorites: new Set() }); return { trails: rows.map((r) => trailOf(r.id)), unknown, close }; };
  for (const [question, state] of [["trails in New York", "NY"], ["new york", "NY"], ["a loop in West Virginia", "WV"], ["under 30 miles in Maryland", "MD"], ["ohio loops", "OH"], ["in NJ", "NJ"], ["trails in Delaware", "DE"], ["trails in Maine", "ME"], ["in Colorado", "CO"], ["trails in New Mexico", "NM"], ["loops in Indiana", "IN"], ["Kansas", "KS"], ["trails in Arkansas", "AR"], ["trails in Washington", "WA"], ["virginia", "VA"], ["a loop in New Hampshire", "NH"], ["under 100 miles in Georgia", "GA"], ["in NC", "NC"], ["trails in Oregon", "OR"], ["trails in Texas", "TX"], ["in California", "CA"]]) {
    const { trails, unknown, close } = found(question);
    assert.ok(trails.length && !close && !unknown.length && trails.every((t) => t.states?.includes(state)), `${question}: ${trails.map((t) => t.id)} ${unknown}`);
  }
  for (const question of ["loops in Pennsylvania", "a flat trail in eastern PA", "in western pennsylvania"]) { const { trails } = found(question); assert.ok(trails.length && trails.every((t) => !t.states), question); }
  assert.ok(found("Delaware Water Gap").trails.some((t) => t.id === "appalachian"));
  assert.ok(found("near New York").trails.length > 1);
  assert.ok(found("western New York").unknown.length);
  assert.ok(found("near Asheville").trails.every((t) => t.states?.some((s) => ["NC", "TN", "SC", "GA"].includes(s))));
  // Two towns with the same name, and boroughs with the name of a state or a city.
  const where = (question) => ask.answer(question, ids).wishes.join();
  assert.deepEqual(["near Portland", "near Portland ME", "near Portland, Oregon", "near Denver", "near Denver PA", "near Indiana PA"].map(where), ["near Portland", "near Portland, Maine", "near Portland", "near Denver", "near Denver, Pennsylvania", "near Indiana"]);
  assert.ok(found("near Boise, Idaho").trails.some((t) => t.states.includes("ID")) && !found("near Boise, Idaho").unknown.length);
  assert.ok(found("Mount Washington").trails.every((t) => !t.states?.includes("WA")));
  assert.ok(found("Colorado Trail").trails[0].name.startsWith("Colorado Trail"));
  for (const example of ask.EXAMPLES) { const { trails, unknown, close } = found(example); assert.ok(trails.length > 1 && !unknown.length && !close, example); }
  for (const { id, name } of fresh) assert.ok(found(name).trails.some((t) => t.id === id), name);
});

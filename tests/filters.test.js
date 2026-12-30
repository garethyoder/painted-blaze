"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const { load, trailOf } = require("./load.js");
load("data/guide.js", "data/towns.js", "data/popularity.js", "data/people.js", "ask.js", "filters.js");
const { GROUPS, SORTS, STOPS, fresh, passes, left, lengths, sort, active, toggle, milesText, daysText } = window.filters;
const ids = TRAIL_DATA.trails.map((t) => t.id), me = { walked: new Set(["old-loggers"]), favorites: new Set(["loyalsock"]), rated: (id) => ({ loyalsock: 4.2, "west-rim": 3.4 })[id] ?? null };
const all = GROUPS.flatMap((g) => g.options.map((option) => [g, option]));
const pick = (...names) => names.reduce((choice, name) => ({ ...choice, ...toggle(choice, ...name.split(":")) }), fresh());
const kept = (choice) => ids.filter((id) => passes(choice, id, me));
const asked = (question) => window.ask.answer(question, ids, me).rows.map(({ id }) => id).sort();

test("without a filter every trail is there, and each option leaves some and not all", () => {
  assert.deepEqual(kept(fresh()), ids);
  assert.deepEqual(active(fresh()), []);
  for (const [g, option] of all) {
    const some = kept(pick(`${g.id}:${option[0]}`));
    assert.ok(some.length > 0 && some.length < ids.length, `${g.id}:${option[0]} leaves ${some.length}`);
    assert.equal(some.length, left(fresh(), ids, me, g, option), "the number on the button");
  }
});

test("a filter means the same as the words in the search box", () => {
  for (const [name, question] of [["shape:loop", "loop"], ["shape:ends", "point to point"], ["climb:little", "little climbing"], ["climb:lot", "a lot of climbing"], ["good:night", "overnight"], ["good:free", "free camping"], ["good:roads", "no road walks"],
    ["way:shelter", "shelters"], ["way:camp", "campsites"], ["see:vista", "vistas"], ["see:fall", "waterfalls"], ["see:cave", "caves"], ["level:easy", "easy"], ["level:hard", "hard"], ["own:heart", "my favorites"], ["own:new", "not walked yet"]])
    assert.deepEqual(kept(pick(name)).sort(), asked(question), name);
  assert.deepEqual(kept({ ...pick("shape:loop"), high: STOPS.indexOf(30) }).sort(), asked("a loop under 30 miles"));
  const { name, at } = window.ask.townIn("scranton");
  assert.deepEqual(kept({ ...fresh(), town: { name, at }, hours: 2 }).sort(), asked("2 hours from Scranton"));
});

test("in one group one is enough, or a new choice takes the place of the last, or a trail needs all", () => {
  const easy = kept(pick("climb:little")), some = kept(pick("climb:some")), both = kept(pick("climb:little", "climb:some"));
  assert.equal(both.length, easy.length + some.length);
  assert.deepEqual([...pick("shape:loop", "shape:ends").on], ["shape:ends"]);
  assert.deepEqual([...pick("shape:loop", "shape:loop").on], [], "a second click takes it off");
  const [vistas, falls] = [kept(pick("see:vista")), kept(pick("see:fall"))];
  assert.deepEqual(kept(pick("see:vista", "see:fall")), vistas.filter((id) => falls.includes(id)));
});

test("the number on a button is what a click on it would leave, also with other filters on", () => {
  const choice = { ...pick("see:vista", "climb:some"), high: STOPS.indexOf(75) };
  for (const [g, option] of all) {
    if (choice.on.has(`${g.id}:${option[0]}`)) continue;
    const after = kept({ ...choice, ...toggle(choice, g.id, option[0]) }).length, n = left(choice, ids, me, g, option);
    // Where one is enough, a second one adds its trails to those that are there already.
    assert.equal(after, g.any && g.id === "climb" ? n + kept(choice).length : n, `${g.id}:${option[0]}`);
  }
});

test("the lengths: every trail is in one bar, and both ends count", () => {
  assert.equal(lengths(fresh(), ids, me).reduce((a, b) => a + b, 0), ids.length);
  const loops = pick("shape:loop");
  assert.equal(lengths({ ...loops, low: 3, high: 4 }, ids, me).reduce((a, b) => a + b, 0), kept(loops).length, "the bars show what the slider leaves out as well");
  for (const id of kept({ ...fresh(), low: 3, high: 5 })) { const { miles } = window.ask.facts().get(id); assert.ok(miles >= 30 && miles <= 50, id); }
  const end = STOPS.length - 1;
  assert.deepEqual([[0, end], [0, 3], [3, end], [2, 5], [6, 7]].map(([low, high]) => [milesText({ low, high }), daysText({ low, high })]), [["Any length", ""], ["Up to 30 miles", "At 10 miles a day: up to 3 days"], ["30 miles or more", "At 10 miles a day: 3 days or more"], ["20 to 50 miles", "At 10 miles a day: 2 to 5 days"], ["75 to 100 miles", "At 10 miles a day: 8 to 10 days"]]);
});

test("the orders, and what is on in words", () => {
  const miles = (id) => window.ask.facts().get(id).miles, by = (key, more = {}) => sort({ ...fresh(), sort: key, ...more }, ids);
  assert.deepEqual(by(""), ids);
  for (const [key] of SORTS) assert.deepEqual([...by(key, { town: { name: "Scranton", at: window.TOWNS.Scranton } })].sort(), [...ids].sort(), key);
  assert.ok(miles(by("short")[0]) <= miles(by("short")[1]) && miles(by("long")[0]) === Math.max(...ids.map(miles)));
  assert.equal(trailOf(by("name")[0]).name, ids.map((id) => trailOf(id).name).sort((a, b) => a.localeCompare(b))[0]);
  const choice = { ...pick("climb:lot", "popular:4"), low: 2, high: 5, town: { name: "Scranton", at: window.TOWNS.Scranton }, sort: "near" };
  assert.deepEqual(active(choice).map(({ text }) => text), ["20 to 50 miles", "Within 2 hours of Scranton", "A lot of climbing", "Popularity 4 or more", "Closest first"]);
  // Taken off one after another, nothing is left.
  let now = choice;
  while (active(now).length) now = { ...now, ...active(now)[0].off };
  assert.deepEqual(now, { ...fresh(), hours: 2 });
});

"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const { load } = require("./load.js");
load("data/index.js", "sections.js");

const all = [...TRAIL_DATA.trails, ...INDEX.trails];
const under = (name) => all.filter((t) => sections.whole(t) === name);

test("the sections of a long trail are under one name, and trails that only share a name are not", () => {
  assert.ok(under("Appalachian Trail").length >= 16);
  assert.ok(under("Appalachian Trail").some((t) => t.id === "appalachian"));
  assert.equal(sections.part(all.find((t) => t.id === "appalachian")), "Pennsylvania");
  assert.equal(under("Idaho Centennial Trail").length, 3);
  for (const id of ["john-muir", "john-muir-bsf", "backbone"]) assert.equal(sections.whole(all.find((t) => t.id === id)), null, id);
});

test("no two sections of a trail are called the same, but for one pair", () => {
  for (const name of new Set(all.map(sections.whole).filter(Boolean))) {
    const parts = under(name).map(sections.part);
    // The two pieces of the State Line Trail have the same name in the data.
    if (name !== "State Line Trail") assert.equal(new Set(parts).size, parts.length, name);
  }
});

test("sections are in order from one end to the other", () => {
  const ids = (name) => sections.order(under(name)).map((t) => t.id);
  const at = ids("Appalachian Trail"), pacific = ids("Pacific Crest Trail");
  assert.deepEqual([at[0], at.at(-1)], ["appalachian-ga", "appalachian-me"]);
  assert.equal(pacific[0], "pacific-crest-ca-campo");
  assert.equal(pacific.at(-1), "pacific-crest-wa-north");
});

test("the eleven national scenic trails are on the map, each in one color of its own", () => {
  const colors = Object.entries(sections.NATIONAL);
  assert.equal(colors.length, 11);
  assert.equal(new Set(colors.map(([, color]) => color)).size, 11);
  for (const [name, color] of colors) {
    assert.ok(under(name).length >= 1, name);
    for (const t of under(name)) assert.equal(sections.national(t), color, t.id);
  }
  assert.equal(sections.national(all.find((t) => t.id === "international-appalachian-me")), null);
});

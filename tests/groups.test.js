"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { load } = require("./load.js");
load("data/index.js", "data/groups.js");

const DAY = /^\d{4}-\d\d-\d\d$/, WEB = /^https?:\/\/[^\s"<>]+$/;

test("every group has a trail on the map, and addresses that are web pages", () => {
  const ids = new Set([...TRAIL_DATA.trails, ...INDEX.trails].map((t) => t.id));
  assert.match(GROUPS.read, DAY);
  assert.ok(GROUPS.groups.length > 0);
  for (const g of GROUPS.groups) {
    assert.ok(g.name && g.trails.length, g.name);
    for (const id of g.trails) assert.ok(ids.has(id), `${g.name}: ${id}`);
    for (const url of [g.web, g.events ?? g.web, ...(g.feeds ?? []).map((f) => f.url), ...(g.soon ?? []).map((e) => e.link)]) assert.match(url, WEB, g.name);
  }
});

test("no event was over when it was read", () => {
  for (const g of GROUPS.groups) for (const e of g.soon ?? []) {
    assert.match(e.start, DAY);
    assert.ok((e.end ?? e.start) >= GROUPS.read, `${g.name}: ${e.title}`);
  }
});

test("each file of sources says when it was checked, and where each group is from", () => {
  const dir = path.join(__dirname, "../scripts/groups");
  for (const name of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    const data = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
    assert.match(data.checked, DAY, name);
    for (const [id, g] of Object.entries(data.groups)) assert.match(g.source, WEB, `${name}: ${id}`);
  }
});

test("no email address is in the sources or the data", () => {
  const dir = path.join(__dirname, "../scripts/groups");
  for (const file of [...fs.readdirSync(dir).map((name) => path.join(dir, name)), path.join(__dirname, "../data/groups.js")])
    assert.doesNotMatch(fs.readFileSync(file, "utf8"), /[\w.+-]+(@|%40)(?!group\.calendar\.google\.com|example\.com)[\w-]+\.[a-z]{2,}/, file);
});

"use strict";
// Makes the short list of the trails outside Pennsylvania that the map starts with. Writes data/index.js.
//
//   node scripts/build_index.js
//
// Run it last, after build_neighbor.py, link_neighbors.py and build_people.py. What it says about a trail is counted by ask.js itself, from the whole
// data, so a filter finds the same with the short list as with all of it. join.js says how the map uses both. Needs only Node.
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.join(__dirname, ".."), ROUGH = 150; // metres that a line may be off. The map shows these lines only from far away

// Ramer, Douglas and Peucker: leaves out every spot that is this close to a straight line between its neighbors.
function simple(line, wide) {
  const at = line.map(([x, y]) => [x * wide, y * 111100]), keep = new Set([0, line.length - 1]), todo = [[0, line.length - 1]];
  while (todo.length) {
    const [from, to] = todo.pop(), [ax, ay] = at[from], dx = at[to][0] - ax, dy = at[to][1] - ay, long = dx * dx + dy * dy;
    let most = ROUGH, which = -1;
    for (let i = from + 1; i < to; i++) {
      const px = at[i][0] - ax, py = at[i][1] - ay, k = long ? Math.min(1, Math.max(0, (px * dx + py * dy) / long)) : 0, off = Math.hypot(px - k * dx, py - k * dy);
      if (off > most) { most = off; which = i; }
    }
    if (which > 0) { keep.add(which); todo.push([from, which], [which, to]); }
  }
  return [...keep].sort((a, b) => a - b).map((i) => line[i].map((v) => Math.round(v * 1e4) / 1e4));
}

function build() {
  const page = vm.createContext({ Map, console }), files = fs.readdirSync(path.join(ROOT, "data")).filter((name) => /^near-[a-z]{2}\d*\.js$/.test(name) && name !== "near-pa.js").sort();
  page.window = page;
  const load = (name) => vm.runInContext(fs.readFileSync(path.join(ROOT, name), "utf8"), page, { filename: name });
  for (const name of ["trails", "profiles", "points", "sides", "guide", "towns", "popularity", "people", "near-pa", "near-links"]) load(`data/${name}.js`);
  for (const name of files) load(`data/${name}`);
  const states = Object.keys(page.NEAR).filter((id) => id !== "PA" && id !== "links"), index = { trails: [], guide: {}, facts: {} };
  for (const file of states) {
    const { trails, guide } = page.NEAR[file];
    for (const { lines, roads, ...t } of trails) index.trails.push({ ...t, file, lines: lines.slice(0, t.legs.length).map((line) => simple(line, 111320 * Math.cos((t.north * Math.PI) / 180))) });
    Object.assign(index.guide, guide);
  }
  page.INDEX = JSON.parse(JSON.stringify(index));
  for (const name of ["join.js", "measure.js", "ask.js"]) load(name);
  for (const file of states) page.details.add(file);
  for (const { id } of index.trails) index.facts[id] = page.ask.tally(id);
  return `window.INDEX = ${JSON.stringify(index)};\n`;
}
module.exports = { build };
if (require.main === module) {
  const text = build();
  fs.writeFileSync(path.join(ROOT, "data", "index.js"), text);
  console.log(`data/index.js: ${Math.round(text.length / 1000)} KB`);
}

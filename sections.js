"use strict";
// Long trails are on the map in sections, named "Appalachian Trail (Georgia)". The list puts them under one line for the whole trail.
// No page code, so that `npm test` can check it.
window.sections = (() => {
  // Trails of different places that only share a name, and the two banks of the Snake River, which are two trails.
  const APART = new Set(["Backbone Trail", "John Muir Trail", "Lakeshore Trail", "Pine Ridge Trail", "Snake River Trail", "Summit Trail"]);
  // A piece whose name does not start the way the others do.
  const ALSO = { "Idaho Centennial Trail West": "Idaho Centennial Trail" };
  // The eleven national scenic trails of the National Trails System, each with one color for all its sections.
  const NATIONAL = {
    "Appalachian Trail": "#d84315", "Arizona National Scenic Trail": "#a3480b", "Continental Divide Trail": "#4527a0", "Florida Trail": "#2e7d32",
    "Ice Age Trail": "#8d6e00", "Natchez Trace National Scenic Trail": "#ad1f1f", "New England Trail": "#6a1b9a", "North Country Trail": "#1565c0",
    "Pacific Crest Trail": "#c2185b", "Pacific Northwest Trail": "#00695c", "Potomac Heritage Trail": "#0277bd",
  };
  const split = (name) => name.match(/^(.*?)(?: \((.*)\))?$/).slice(1);
  function whole({ name }) {
    const [base] = split(name);
    return APART.has(base) ? null : ALSO[base] ?? base;
  }
  // The color of the national scenic trail that a trail is, or is a section of.
  const national = (t) => NATIONAL[whole(t)] ?? null;
  // What a section is called under the line of its whole trail. Pennsylvania's have no brackets, because the map began with them.
  function part({ name }) {
    const [base, words] = split(name);
    const text = [ALSO[base] && "west", words].filter(Boolean).join(", ") || "Pennsylvania";
    return text[0].toUpperCase() + text.slice(1);
  }
  // From one end to the other: along the line between the two sections that are farthest apart, from the south or west.
  function order(trails) {
    const middle = new Map(trails.map((t) => {
      const spots = t.lines.flat(), mean = (d) => spots.reduce((sum, p) => sum + p[d], 0) / spots.length;
      return [t, [mean(0) * 0.77, mean(1)]]; // a degree east is shorter than one north
    }));
    let ends = [[0, 0], [0, 0]], far = -1;
    for (const a of middle.values()) for (const b of middle.values()) {
      const size = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
      if (size > far) { far = size; ends = [a, b]; }
    }
    const [from, to] = ends.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
    const along = (t) => { const [x, y] = middle.get(t); return (x - from[0]) * (to[0] - from[0]) + (y - from[1]) * (to[1] - from[1]); };
    return [...trails].sort((a, b) => along(a) - along(b));
  }
  return { whole, national, part, order, NATIONAL };
})();

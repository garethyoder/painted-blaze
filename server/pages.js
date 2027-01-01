"use strict";
// A page for each trail, a list of them, and the sitemap: what a search engine reads, since the map itself is one page.
// server/publish.js makes them while it publishes, so they are never out of date and are not kept in the project.
//   node server/pages.js some/folder     writes them there, to look at
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const ROOT = path.join(__dirname, "..");
const STATES = { AL: "Alabama", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware", FL: "Florida", GA: "Georgia", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming", DC: "Washington, D.C." };

// Names come from map data, so nothing goes into a page without this.
const safe = (text) => String(text ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[c]);
const web = (url) => (/^https?:\/\//.test(url ?? "") ? safe(url) : null);

function data() {
  const window = {}, context = vm.createContext({ window });
  for (const file of ["data/trails.js", "data/index.js", "data/groups.js", "data/quiz.js", "sections.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT, file), "utf8"), context);
  const trails = [...new Map([...window.TRAIL_DATA.trails, ...window.INDEX.trails].map((t) => [t.id, t])).values()];
  return { trails, whole: window.sections.whole, groups: window.GROUPS.groups, photos: window.QUIZ.photos };
}

const STYLE = `@font-face { font-family: "Atkinson Hyperlegible Next"; src: url("../vendor/atkinson-hyperlegible-next.woff2") format("woff2"); font-weight: 400 700; font-display: swap; }
@font-face { font-family: "Radio Canada Big"; src: url("../vendor/radio-canada-big.woff2") format("woff2"); font-weight: 700; font-display: swap; }
:root { --ink: #0c2b2e; --soft: #48605f; --paper: #f2f5f4; --line: #cfdad8; --on: #0f4b50; --fill-ink: #fff; }
@media (prefers-color-scheme: dark) { :root { --ink: #eef4f2; --soft: #a6bab8; --paper: #0b1e20; --line: #29484a; --on: #86d2ca; --fill-ink: #07282b; } }
body { margin: 0; font: 17px/1.5 "Atkinson Hyperlegible Next", system-ui, sans-serif; color: var(--ink); background: var(--paper); }
main { max-width: 680px; margin: 0 auto; padding: 20px 16px 48px; }
h1, h2 { font-family: "Radio Canada Big", system-ui, sans-serif; line-height: 1.2; }
.home img { display: block; }
a { color: var(--on); }
.go { display: inline-block; margin: 8px 0; padding: 10px 18px; border-radius: 6px; background: var(--on); color: var(--fill-ink); font-weight: 600; text-decoration: none; }
img.photo { display: block; width: 100%; height: auto; border-radius: 8px; }
small, footer { color: var(--soft); }
footer { border-top: 1px solid var(--line); margin-top: 28px; padding-top: 12px; font-size: 14px; }`;

const page = (base, name, title, about, body) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safe(title)} | Painted Blaze</title>
<meta name="description" content="${safe(about)}">
<link rel="canonical" href="${safe(base)}trails/${name}">
<link rel="icon" href="../favicon.ico">
<style>
${STYLE}
</style>
</head>
<body>
<main>
<a class="home" href="../"><picture><source srcset="../icons/logo-dark.svg" media="(prefers-color-scheme: dark)"><img src="../icons/logo.svg" width="226" height="44" alt="Painted Blaze"></picture></a>
${body}
<footer>Routes from © OpenStreetMap contributors and others. For planning only. Carry a current official map, and check rules before you go. <a href="index.html">All trails</a></footer>
</main>
</body>
</html>
`;

// The files to publish, by name. `base` is the address of the map, with a slash at the end.
function pages(base) {
  const { trails, whole, groups, photos } = data(), out = new Map();
  // As the list of the map shows them: some of Pennsylvania's have a remark after the number.
  const miles = (t) => String(t.miles).match(/^[\d.,]+\+?( to \d+)?/)[0].replace(/^\d{4,}/, (n) => Number(n).toLocaleString("en-US")), states = (t) => (t.states ?? ["PA"]).map((s) => STATES[s] ?? s);
  for (const t of trails) {
    const where = states(t).join(" and "), about = `${t.name}: about ${miles(t)} miles in ${where}.${t.where ? ` ${t.where}.` : ""} Map, elevation, water and campsites for backpackers.`;
    const others = trails.filter((o) => o !== t && whole(o) === whole(t)), clubs = groups.filter((g) => g.trails.includes(t.id)), photo = photos[t.id]?.[0];
    const body = [
      `<h1>${safe(t.name)}</h1>`,
      `<p><b>${miles(t)} miles</b> · ${safe(t.kind ?? "Trail")} · ${safe(where)}</p>`,
      t.where ? `<p>${safe(t.where)}.</p>` : "",
      t.note ? `<p>${safe(t.note.replace(/\.$/, ""))}.</p>` : "",
      `<p><a class="go" href="../?trail=${encodeURIComponent(t.id)}">Open it on the map</a></p>`,
      photo ? `<figure style="margin:0"><img class="photo" src="../${safe(photo.file)}" alt="${safe(photo.shows)}" loading="lazy"><figcaption><small>${safe(photo.shows)}. Photo: <a href="${web(photo.page)}">${safe(photo.author)}</a>, ${web(photo.license_url) ? `<a href="${web(photo.license_url)}">${safe(photo.license)}</a>` : safe(photo.license)}</small></figcaption></figure>` : "",
      web(t.link) ? `<p><a href="${web(t.link)}" rel="noopener">More about this trail</a></p>` : "",
      clubs.length ? `<h2>Trail groups</h2><ul>${clubs.map((g) => `<li>${web(g.web) ? `<a href="${web(g.web)}" rel="noopener">${safe(g.name)}</a>` : safe(g.name)}</li>`).join("")}</ul>` : "",
      others.length ? `<h2>Other sections of the ${safe(whole(t))}</h2><ul>${others.map((o) => `<li><a href="${o.id}.html">${safe(o.name)}</a>, ${miles(o)} miles</li>`).join("")}</ul>` : "",
    ].filter(Boolean).join("\n");
    out.set(`trails/${t.id}.html`, page(base, `${t.id}.html`, `${t.name} backpacking map, ${miles(t)} miles`, about.slice(0, 300), body));
  }
  const byState = new Map();
  for (const t of trails) for (const state of states(t)) byState.set(state, [...(byState.get(state) ?? []), t]);
  out.set("trails/index.html", page(base, "index.html", "Backpacking trails by state", `${trails.length} backpacking trails in the United States, by state, each with a map.`,
    `<h1>Backpacking trails by state</h1>\n${[...byState].sort().map(([state, some]) => `<h2>${safe(state)}</h2><ul>${some.sort((a, b) => a.name.localeCompare(b.name)).map((t) => `<li><a href="${t.id}.html">${safe(t.name)}</a>, ${miles(t)} miles</li>`).join("")}</ul>`).join("\n")}`));
  const urls = ["", ...[...out.keys()]];
  out.set("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((name) => `<url><loc>${safe(base + name)}</loc></url>`).join("\n")}\n</urlset>\n`);
  out.set("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${base}sitemap.xml\n`);
  return new Map([...out].map(([name, text]) => [name, Buffer.from(text)]));
}
module.exports = { pages };

if (require.main === module) {
  const to = process.argv[2];
  if (!to) throw new Error("Say which folder to write them into.");
  const address = require("./address.js"), made = pages(address.of(fs.readFileSync(path.join(ROOT, "index.html"), "utf8")));
  for (const [name, bytes] of made) { fs.mkdirSync(path.join(to, path.dirname(name)), { recursive: true }); fs.writeFileSync(path.join(to, name), bytes); }
  console.log(`${made.size} files in ${to}`);
}

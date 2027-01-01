"use strict";
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const root = path.join(__dirname, ".."), read = (name) => fs.readFileSync(path.join(root, name), "utf8");

test("the version on the page is the newest one in the changelog", () => {
  const listed = [...read("CHANGELOG.md").matchAll(/^## (\S+) - (\S+)$/gm)], numbers = listed.map(([, v]) => v);
  for (const [, version, date] of listed) { assert.match(version, /^\d+\.\d+\.\d+$/); assert.match(date, /^\d{4}-\d\d-\d\d$/); }
  assert.equal(read("settings.js").match(/VERSION = "([^"]+)"/)[1], numbers[0]);
  const newer = (a, b) => { const [x, y] = [a, b].map((v) => v.split(".").map(Number)), i = x.findIndex((n, k) => n !== y[k]); return i >= 0 && x[i] > y[i]; };
  for (let i = 1; i < numbers.length; i++) assert.ok(newer(numbers[i - 1], numbers[i]), `${numbers[i - 1]} stands above ${numbers[i]}`);
});

// A number that is not known yet stands as a word in capitals between two @. A merge publishes the map, so this stops it until all are filled in.
test("no document waits for a number", () => {
  const open = ["README.md", "CHANGELOG.md", "DATA.md", "REQUIREMENTS.md", "AGENTS.md", "index.html"].flatMap((name) => (read(name).match(/@[A-Z]+@/g) || []).map((one) => `${name}: ${one}`));
  assert.deepEqual(open, []);
});

test("everything the page loads is kept for when there is no service, and exists", () => {
  const kept = [...read("sw.js").match(/const FILES = \[([^\]]+)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  const used = [...read("index.html").matchAll(/<(?:script src|link rel="(?!canonical)[^"]+"(?: type="[^"]+")? href)="([^"]+)"/g)].map((m) => m[1]);
  // The pictures of the About page are not worth a phone's space. Without service the page is there without them.
  for (const [, file] of read("index.html").matchAll(/<img [^>]*?src="([^"]+)"/g)) if (file.startsWith("photos/")) assert.ok(fs.existsSync(path.join(root, file)), `${file} does not exist`); else used.push(file);
  for (const [, file] of read("style.css").matchAll(/url\("([^"]+)"\)/g)) used.push(file);
  assert.ok(used.length > 15 && used.some((file) => file.endsWith(".woff2")));
  for (const file of used) assert.ok(kept.includes(file), `${file} is not in sw.js`);
  for (const file of kept) if (file !== "./") assert.ok(fs.existsSync(path.join(root, file)), `${file} does not exist`);
  for (const { src } of JSON.parse(read("manifest.webmanifest")).icons) assert.ok(kept.includes(src));
});

// A phone writes into a photo where it was taken, and the project is public.
test("no photo says where it was taken", () => {
  const photos = fs.readdirSync(path.join(root, "photos"), { recursive: true }).filter((name) => fs.statSync(path.join(root, "photos", name)).isFile());
  assert.ok(photos.length > 0);
  for (const name of photos) {
    const bytes = fs.readFileSync(path.join(root, "photos", name));
    // What a phone writes is before the picture itself. In the packed picture, any three letters turn up by chance.
    const picture = bytes.indexOf(Buffer.from([0xff, 0xda]));
    assert.ok(picture > 0, `${name} is not a JPEG`);
    assert.ok(!/Exif|ns\.adobe\.com|GPS/.test(bytes.subarray(0, picture).toString("latin1")), `${name} has more in it than the picture`);
    assert.ok(bytes.length < 300e3, `${name} is too big for a phone`);
  }
});

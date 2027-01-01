"use strict";
// Keeps the app itself on the phone, so that it opens with no service. Map tiles are in offline.js.
// Publishing puts the version in here (server/publish.js). Without one, as on a developer's computer, the server is asked first.
const VERSION = "dev";
const OURS = "backpacking-mapper-"; // other sites under the same address have files here too
const NAME = `${OURS}${VERSION}`;
const FILES = ["./", "style.css", "vendor/maplibre-gl.css", "vendor/maplibre-gl.js", "data/trails.js", "data/profiles.js", "data/points.js", "data/sides.js", "data/states.js", "data/popularity.js", "data/people.js", "data/near-pa.js", "data/near-links.js", "data/index.js", "join.js", "data/guide.js", "data/groups.js", "data/national.js", "data/quiz.js", "quizrules.js", "quizmusic.js", "quiz.js", "data/towns.js",
  "cloud.js", "el.js", "blaze.js", "measure.js", "ahead.js", "store.js", "trips.js", "reviews.js", "offline.js", "backup.js", "install.js", "sections.js", "trail.js", "highlights.js", "fly.js", "report.js", "ask.js", "filters.js", "app.js", "settings.js", "record.js", "plan.js", "walk.js", "practice.js", "phone.js", "sync.js", "account.js",
  "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png", "favicon.ico", "icons/favicon.svg", "icons/logo.svg", "icons/logo-dark.svg", "vendor/atkinson-hyperlegible-next.woff2", "vendor/radio-canada-big.woff2"];

self.addEventListener("install", (e) => e.waitUntil((async () => {
  // A new version brings the states along that the one before had.
  const before = new Set();
  for (const name of await caches.keys()) if (name.startsWith(OURS)) for (const { url } of await (await caches.open(name)).keys()) if (STATE.test(url)) before.add(url.match(STATE)[1]);
  await (await caches.open(NAME)).addAll(FILES.map((file) => new Request(file, { cache: "reload" })));
  await keep([...before].filter((file) => !FILES.includes(file)));
})()));
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith(OURS) && name !== NAME) await caches.delete(name);
  await self.clients.claim();
})()));
// The details of the trails in a state come only when someone looks at one: join.js. Then they stay on the phone as well.
const STATE = /\/(data\/near-[a-z]{2}\d*\.js)$/;
async function keep(files) {
  const cache = await caches.open(NAME);
  for (const file of files) if (STATE.test(`/${file}`) && !(await cache.match(file))) await cache.add(new Request(file, { cache: "reload" }));
}
// A new version waits until someone says yes to it.
self.addEventListener("message", (e) => { if (e.data === "update") self.skipWaiting(); else if (Array.isArray(e.data?.keep)) e.waitUntil(keep(e.data.keep).catch(() => { /* no service: it is asked again with the next one */ })); });
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  const kept = async () => (await caches.open(NAME)).match(e.request.mode === "navigate" && !new URL(e.request.url).pathname.includes("/trails/") ? "./" : e.request, { ignoreSearch: true });
  e.respondWith((async () => {
    if (VERSION === "dev") return fetch(e.request).catch(async () => (await kept()) ?? Response.error());
    return (await kept()) ?? fetch(e.request);
  })());
});

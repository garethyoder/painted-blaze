"use strict";
// The map starts with a short list of the trails outside Pennsylvania. What else it knows about a state comes when it is needed: join.js.
const { test, expect } = require("@playwright/test");
const { open, service } = require("./helpers.js");
const has = (page, id) => page.evaluate((one) => details.has(one), id);

test.describe("on the way", () => {
  // The copy for no service would answer for what these tests hold back.
  test.use({ serviceWorkers: "block" });

  test("a trail in another state opens at once, and its details follow", async ({ page }) => {
    let go;
    const wait = new Promise((done) => { go = done; });
    await page.route("**/data/near-md.js", async (route) => { await wait; await route.continue(); });
    const errors = await open(page, { id: null });
    expect(await has(page, "catoctin")).toBe(false);
    expect(await has(page, "old-loggers")).toBe(true);
    await page.evaluate(() => app.select("catoctin", true));
    await expect(page.locator("#trail-name")).toHaveText("Catoctin Trail");
    await expect(page.locator("#getting")).toHaveText("Getting the details…");
    await expect(page.locator("#trail-body")).toBeHidden();
    await expect(page.locator("#profile")).toBeHidden();
    go();
    await expect(page.locator("#trail-body")).toContainText("feet up");
    await expect(page.locator("#getting")).toBeHidden();
    await expect(page.locator("#profile")).toBeVisible();
    // The list said the same before the details came.
    expect(await page.evaluate(() => { const { up, miles } = ask.facts().get("catoctin"), route = app.page.routeOf("catoctin"), now = measure.ground(route, 0, route.miles); return [Math.abs(up - now.up) < 1, Math.abs(miles - now.miles) < 0.2]; })).toEqual([true, true]);
    expect(await has(page, "big-savage")).toBe(true);
    expect(await has(page, "devils-path")).toBe(false);
    expect(errors).toEqual([]);
  });

  test("without a connection the page says so, and tries again", async ({ page }) => {
    let off = true;
    await page.route("**/data/near-wv.js", (route) => (off ? route.abort() : route.continue()));
    await open(page, { id: null });
    await page.evaluate(() => app.select("dolly-sods", true));
    await expect(page.locator("#getting")).toContainText("no connection to get them");
    // Everything else goes on working.
    await page.evaluate(() => app.select("old-loggers", true));
    await expect(page.locator("#trail-body")).toContainText("feet up");
    await page.evaluate(() => app.select("dolly-sods", true));
    await expect(page.locator("#getting")).toContainText("no connection to get them");
    await page.waitForFunction(() => !app.map.isMoving()); // where the map stops, it looks for the details by itself
    off = false;
    await page.locator("#getting").getByRole("button", { name: "Try again" }).click();
    await expect(page.locator("#trail-body")).toContainText("feet up");
  });

  test("coming close on the map gets the details of the trails there", async ({ page }) => {
    const errors = await open(page, { id: null });
    await page.evaluate(() => { app.map.jumpTo({ center: [-77.47, 39.65], zoom: 6 }); });
    await page.waitForTimeout(300);
    expect(await has(page, "catoctin")).toBe(false);
    await page.evaluate(() => { app.map.jumpTo({ center: [-77.47, 39.65], zoom: 11 }); });
    await expect.poll(() => has(page, "catoctin")).toBe(true);
    expect(await has(page, "devils-path")).toBe(false);
    // Its places and side trails are on the map as well. A simulated iPhone takes about 5 seconds for that.
    await expect.poll(() => page.evaluate(() => app.map.querySourceFeatures("points").some((f) => app.points[f.properties.i].near.some(([id]) => id === "catoctin"))), { timeout: 15_000 }).toBe(true);
    await expect.poll(() => page.evaluate(() => app.map.querySourceFeatures("sides").some((f) => f.properties.of.includes("|catoctin|")))).toBe(true);
    expect(errors).toEqual([]);
  });

  test("someone with a trip or a favorite place in another state has all of it after a start", async ({ page }) => {
    const errors = await open(page, { id: "catoctin" });
    await expect.poll(() => has(page, "catoctin")).toBe(true);
    await page.evaluate(() => {
      const p = app.points.find((one) => one.layer === "camp" && one.near.some(([id, , mile]) => id === "catoctin" && mile !== null)) ?? app.points.find((one) => one.near.some(([id, , mile]) => id === "catoctin" && mile !== null));
      trips.likePlace(p, true);
      trips.save(trips.make("devils-path", { name: "The Path", goals: [{ id: "g", mile: 5, name: "", at: [-74.1, 42.13], done: false }] }));
    });
    await expect.poll(() => has(page, "devils-path")).toBe(true); // at once, for the trip
    await page.reload();
    await page.waitForFunction(() => window.app?.walker);
    await expect.poll(async () => [await has(page, "catoctin"), await has(page, "devils-path"), await has(page, "dolly-sods")]).toEqual([true, true, false]);
    expect(await page.evaluate(() => Boolean(trips.placeOf(trips.favorites().places[0])))).toBe(true);
    expect(errors).toEqual([]);
  });
});

test("a state that someone looked at opens with no service, without anyone saving it", async ({ page, context }) => {
  test.setTimeout(60000);
  const errors = await open(page, { id: "catoctin" }), kept = () => page.evaluate(async () => { const all = []; for (const name of await caches.keys()) for (const { url } of await (await caches.open(name)).keys()) if (/near-(md|ny)/.test(url)) all.push(url.split("/").pop()); return all; });
  await expect.poll(() => has(page, "catoctin")).toBe(true);
  await page.waitForFunction(() => navigator.serviceWorker.ready.then(() => navigator.serviceWorker.controller !== null));
  await expect.poll(kept, { timeout: 15000 }).toEqual(["near-md.js"]);
  await service(page, false);
  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => window.app?.walker);
  await page.evaluate(() => app.select("catoctin"));
  await expect(page.locator("#trail-body")).toContainText("feet up");
  await page.evaluate(() => app.select("devils-path"));
  await expect(page.locator("#getting")).toContainText("no connection to get them");
  expect(errors).toEqual([]);
});

test("the page says where a part of the trail is not on the map, in both directions", async ({ page }, info) => {
  const errors = await open(page, { id: "palmetto-upstate" }), holes = page.locator("#trail-body .holes");
  await page.waitForFunction(() => window.details.has("palmetto-upstate"));
  const { gaps, total } = await page.evaluate(() => { const t = app.byId.get("palmetto-upstate"), all = t.between.filter(([size, outside]) => !outside && size >= 0.1); return { gaps: all.length, total: t.mapped }; });
  expect(gaps).toBeGreaterThan(2);
  await expect(holes).toContainText("Not all of it is on this map");
  await expect(holes.locator("button")).toHaveCount(gaps);
  const sizes = async () => [...(await holes.innerText()).matchAll(/mile ([\d.]+) \(([\d.]+) miles?\)/g)].map(([, mile, size]) => [Number(mile), Number(size)]);
  const there = await sizes();
  await holes.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath("holes.png") });
  await page.locator("#turn").click();
  const back = await sizes();
  expect(back.map(([, size]) => size)).toEqual(there.map(([, size]) => size).reverse());
  for (const [i, [mile]] of back.entries()) expect(Math.abs(mile + there.at(-1 - i)[0] - total)).toBeLessThan(0.5);
  // A click shows the trail around the hole.
  await holes.locator("button").first().click();
  await expect(page.locator("#trail-body")).toContainText(/Mile [\d.]+ to [\d.]+/);
  // A trail without one says nothing.
  await page.evaluate(() => app.select("catoctin"));
  await expect(page.locator("#trail-name")).toHaveText("Catoctin Trail");
  await expect(holes).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a trail lists its groups, and only events that are not over", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-03-10T12:00:00"));
  const errors = await open(page, { id: null });
  await page.evaluate(() => {
    const event = (title, start, end) => ({ title, start, end, link: "https://example.com/" });
    window.GROUPS = { read: "2027-01-01", groups: [{ name: "Path Club <b>", web: "https://example.com/", trails: ["old-loggers"],
      feeds: [{ type: "ical", what: "events", url: "https://example.com/events/?ical=1" }],
      soon: [event("Over", "2027-03-09"), event("Today", "2027-03-10"), event("Still going", "2027-03-08", "2027-03-11"), event("Later", "2027-04-02")] }] };
    app.select("old-loggers");
  });
  const groups = page.locator("#trail-body details", { hasText: "Trail groups and events" });
  await expect(groups.locator("summary").first()).toHaveText("Trail groups and events (3 events)");
  await groups.locator("summary").first().click();
  await expect(groups.locator("h4")).toHaveText("Path Club <b>");
  await expect(groups.locator(".events li")).toContainText(["Today", "Still going", "Later"]);
  await expect(groups).not.toContainText("Over");
  await expect(groups.getByRole("link", { name: "Add their calendar to yours" })).toHaveAttribute("href", "webcal://example.com/events/?ical=1");
  expect(errors).toEqual([]);
});

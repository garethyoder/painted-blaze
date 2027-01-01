"use strict";
const { test, expect } = require("@playwright/test");
const { open } = require("./helpers.js");

const from = (page, whereFrom) => page.addInitScript((one) => { window.whereFrom = one; }, whereFrom);
const names = (page) => page.locator("#list .open b span").allTextContents();
const inState = (page, id) => page.evaluate((one) => TRAIL_DATA.trails.filter((t) => (t.states ?? ["PA"]).includes(one)).map((t) => t.name).sort(), id);

const OF = { PA: [[-80.6, 39.7], [-74.7, 42.3]], MD: [[-79.5, 37.9], [-75, 39.8]], VA: [[-83.7, 36.5], [-75.2, 39.5]] }; // around the state
// Is the middle of what someone sees of the map in this state, and is the map closer than the one of all trails?
const onState = (page, id) => page.evaluate(([[west, south], [east, north]]) => {
  const { lng, lat } = app.map.getCenter();
  return !app.map.isMoving() && lng > west && lng < east && lat > south - 3 && lat < north && app.map.getZoom() > app.map.cameraForBounds([[-84.6, 38.1], [-71.8, 44.5]]).zoom + 0.3;
}, OF[id]);

test("the map opens on the state that someone is in, without a filter", async ({ page }) => {
  await from(page, { country: "US", region: "PA", at: [-77.2, 40.9] });
  const errors = await open(page, { id: null }), all = await page.evaluate(() => TRAIL_DATA.trails.length), plain = async () => {
    await expect(page.locator("#filters-on .chip")).toHaveCount(0);
    await expect(page.locator("#filters-count")).toBeHidden();
    await expect(page.locator("#list li .open")).toHaveCount(all);
    expect(await page.evaluate(() => app.state.shown.size)).toBe(all);
  };
  if (await page.locator("#tabs").isVisible()) await page.locator("#tabs [data-tab=trails]").click();
  await expect.poll(() => onState(page, "PA")).toBe(true);
  await plain();
  // A state that someone chooses is a filter, and a reset goes back to the start.
  await page.locator("#filters-open").click();
  await expect(page.locator("#state")).toHaveValue("");
  await expect(page.locator("#reset")).toBeDisabled();
  await page.locator("#state").selectOption("OH");
  await page.locator("#filters-done").click();
  expect((await names(page)).sort()).toEqual(await inState(page, "OH"));
  await expect.poll(() => page.evaluate(() => app.map.getCenter().lng)).toBeLessThan(-80.6);
  await page.locator("#filters-on").getByRole("button", { name: "Reset all" }).click();
  await plain();
  await expect.poll(() => onState(page, "PA")).toBe(true);
  // The next time it opens there at once, even if nobody can tell it where it is.
  await page.addInitScript(() => { window.whereFrom = null; });
  await page.reload();
  await page.waitForFunction(() => window.app?.walker);
  await expect.poll(() => onState(page, "PA")).toBe(true);
  await plain();
  expect(errors).toEqual([]);
});

for (const [who, where, wanted] of [
  ["in a place without trails of its own, on the closest state that has some", { country: "US", region: "DC", at: [-77.04, 38.91] }, "MD"],
  ["far away, on all states", { country: "US", region: "HI", at: [-157.8, 21.3] }, ""],
  ["in another country that has a PA too, on all states", { country: "BR", region: "PA", at: [-48.5, -1.4] }, ""],
  ["if the answer makes no sense, on all states", { country: "", region: "", at: null }, ""],
]) test(`the map opens ${who}`, async ({ page }) => {
  await from(page, where);
  const errors = await open(page, { id: null });
  await expect.poll(() => page.evaluate(() => localStorage.getItem("mapper-where"))).toBe(JSON.stringify(wanted));
  await expect(page.locator("#filters-on .chip")).toHaveCount(0);
  if (wanted) await expect.poll(() => onState(page, wanted)).toBe(true);
  expect(errors).toEqual([]);
});

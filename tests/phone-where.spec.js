"use strict";
const { test, expect } = require("@playwright/test");
const { open } = require("./helpers.js");

const from = (page, whereFrom) => page.addInitScript((one) => { window.whereFrom = one; }, whereFrom);
const names = (page) => page.locator("#list .open b span").allTextContents();
const inState = (page, id) => page.evaluate((one) => TRAIL_DATA.trails.filter((t) => (t.states ?? ["PA"]).includes(one)).map((t) => t.name).sort(), id);

test("the map starts with the state that someone is in, and a search still finds the other trails", async ({ page }) => {
  await from(page, { country: "US", region: "PA", at: [-77.2, 40.9] });
  const errors = await open(page, { id: null }), pa = await inState(page, "PA"), all = await page.evaluate(() => TRAIL_DATA.trails.length);
  if (await page.locator("#tabs").isVisible()) await page.locator("#tabs [data-tab=trails]").click();
  await expect(page.locator("#filters-on .chip")).toHaveText([/^Pennsylvania/]);
  expect((await names(page)).sort()).toEqual(pa);
  expect(await page.evaluate(() => app.state.shown.size)).toBe(pa.length);
  // Nobody asked for Pennsylvania, so it does not hide what someone looks for.
  await page.fill("#search", "Catoctin");
  await expect.poll(() => names(page)).toEqual(["Catoctin Trail"]);
  await page.fill("#search", "trails in Ohio");
  await expect.poll(() => names(page)).toContain("Shawnee Backpack Trail");
  await page.fill("#search", "");
  await expect.poll(async () => (await names(page)).length).toBe(pa.length);
  // Someone's own choice counts, also for the search.
  await page.getByRole("button", { name: "Remove filter: Pennsylvania" }).click();
  await expect(page.locator("#list li .open")).toHaveCount(all);
  await expect(page.locator("#filters-on .chip")).toHaveCount(0);
  await page.locator("#filters-open").click();
  await page.locator("#state").selectOption("OH");
  await page.locator("#filters-done").click();
  await page.fill("#search", "Catoctin");
  await expect(page.locator("#list li .open")).toHaveCount(0);
  // A reset goes back to where someone is.
  await page.fill("#search", "");
  await page.locator("#filters-on").getByRole("button", { name: "Reset all" }).click();
  await expect(page.locator("#filters-on .chip")).toHaveText([/^Pennsylvania/]);
  // The next time it starts there at once, even if nobody can tell it where it is.
  await page.addInitScript(() => { window.whereFrom = null; });
  await page.reload();
  await page.waitForFunction(() => window.app?.walker);
  await expect(page.locator("#filters-on .chip")).toHaveText([/^Pennsylvania/]);
  expect(await page.evaluate(() => app.map.getZoom())).toBeGreaterThan(await page.evaluate(() => app.map.cameraForBounds([[-84.6, 38.1], [-71.8, 44.5]]).zoom));
  expect(errors).toEqual([]);
});

for (const [who, where, wanted] of [
  ["in a state without trails, with the closest one that has some", { country: "US", region: "VA", at: [-77.4, 39] }, "MD"],
  ["far away, with all states", { country: "US", region: "CA", at: [-120, 37] }, ""],
  ["in another country that has a PA too, with all states", { country: "BR", region: "PA", at: [-48.5, -1.4] }, ""],
  ["if the answer makes no sense, with all states", { country: "", region: "", at: null }, ""],
]) test(`the map starts ${who}`, async ({ page }) => {
  await from(page, where);
  const errors = await open(page, { id: null });
  await expect.poll(() => page.evaluate(() => localStorage.getItem("mapper-where"))).toBe(JSON.stringify(wanted));
  await expect(page.locator("#filters-on .chip")).toHaveText(wanted ? [/^Maryland/] : []);
  expect(errors).toEqual([]);
});

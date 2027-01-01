"use strict";
const { test, expect } = require("@playwright/test");
const { open } = require("./helpers.js");

test("the list starts with the most popular trail, and shows how popular each one is as a number until hikers have rated it", async ({ page }, info) => {
  const errors = await open(page, { id: null }), rows = page.locator("#list li"), names = () => page.locator("#list > li > .open b span, #list > li > .head b span").allTextContents();
  // A long trail has one line, where its most popular section would be.
  const wanted = await page.evaluate(() => {
    const ranked = [...TRAIL_DATA.trails].sort((a, b) => ask.readers(b.id) - ask.readers(a.id)), size = {};
    for (const t of ranked) size[sections.whole(t)] = (size[sections.whole(t)] ?? 0) + 1;
    // Trails of their own can share a name, so it is the trail that counts, not its name.
    return [...new Set(ranked.map((t) => (size[sections.whole(t)] > 1 && sections.whole(t)) || t))].map((one) => one.name ?? one);
  });
  if (await page.locator("#tabs").isVisible()) await page.locator("#tabs [data-tab=trails]").click(); // on a phone the list starts closed
  expect(await names()).toEqual(wanted);
  expect(wanted[0]).toBe("Appalachian Trail");
  await expect(rows.first().locator(".rank")).toHaveText("5.0 Stars");
  const said = await page.locator("#list .rank").allTextContents(), numbers = said.map((one) => Number(one.match(/^(1\.0(?= Star$)|[1-5]\.\d(?= Stars$))/)[1]));
  expect(numbers).toEqual([...numbers].sort((a, b) => b - a)); // never a higher one further down
  expect(numbers.length).toBeGreaterThan(30);
  expect(numbers.at(-1)).toBeLessThan(2);
  expect(numbers.length).toBe(wanted.length); // every trail has one
  // An estimate has a dashed box, and the trail's page says in words what it is.
  const box = (name) => rows.filter({ has: page.getByText(name, { exact: true }) }).locator(".score b"), edge = (name) => box(name).evaluate((b) => getComputedStyle(b).borderTopStyle);
  expect([await edge("Mid State Trail"), await edge("Raccoon Loop")]).toEqual(["solid", "dashed"]);
  for (const [id, words] of [["raccoon", "estimated from how many people recorded plants and animals along it on iNaturalist"], ["mid-state", "for how many people read about it on Wikipedia"]]) {
    await page.evaluate((one) => app.select(one), id);
    await expect(page.locator("#trail-rating")).toHaveText(new RegExp(`^[1-5]\\.\\d Stars ${words}$`));
  }
  await page.evaluate(() => app.select(null)); // the list is open again
  await expect(page.locator("#filters-open")).toBeVisible();
  await expect(page.locator("#panel")).not.toContainText(/[★☆]|Most popular first/);
  // The number stands under the miles, at the same right edge.
  for (const [miles, rank] of await rows.filter({ has: page.locator(".rank") }).evaluateAll((all) => all.map((li) => [".mi", ".rank"].map((one) => { const words = document.createRange(); words.selectNodeContents(li.querySelector(one)); const { top, right, bottom } = words.getBoundingClientRect(); return { top, right, bottom }; })))) {
    expect(Math.abs(miles.right - rank.right)).toBeLessThan(2);
    expect(rank.top).toBeGreaterThanOrEqual(miles.bottom - 1);
  }
  // Fewer trails keep their order. The filters are closed at first.
  await expect(page.locator("#filters")).toBeHidden();
  await page.screenshot({ path: info.outputPath("list.png") });
  await page.locator("#filters-open").click();
  await page.locator("#filters").getByRole("button", { name: /^Overnight trips/ }).click();
  await page.locator("#filters-done").click();
  const kept = await names();
  expect(kept.length).toBeLessThan(wanted.length);
  const left = (await page.locator("#list .rank").allTextContents()).map(parseFloat);
  expect(left).toEqual([...left].sort((a, b) => b - a));
  await expect(page.locator("#filters-on .chip")).toHaveText([/^Overnight trips/]);
  await expect(rows).toHaveCount(kept.length);
  // A question has an order of its own.
  await page.fill("#search", "longest");
  expect((await names())[0]).not.toBe(wanted[0]);
  await page.fill("#search", "");
  expect((await names())[0]).toBe(wanted[0]);
  expect(errors).toEqual([]);
});

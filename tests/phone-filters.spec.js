"use strict";
const { test, expect } = require("@playwright/test");
const { open, unfold } = require("./helpers.js");

test("filters: each button says what it leaves, the map follows at once, and one click resets all", async ({ page }, info) => {
  const errors = await open(page, { id: null }), rows = page.locator("#list li .open"), sheet = page.locator("#filters"), done = page.locator("#filters-done");
  const total = await page.evaluate(() => TRAIL_DATA.trails.length), shown = () => page.evaluate(() => app.state.shown.size), number = async (what) => Number((await what.innerText()).match(/\d+/)[0]);
  if (await page.locator("#tabs").isVisible()) await page.locator("#tabs [data-tab=trails]").click();
  await unfold(page);
  await page.locator("#filters-open").click();
  await expect(page.locator("#list")).toBeHidden();
  await expect(done).toHaveText(`Show ${total} trails`);
  await expect(page.locator("#reset")).toBeDisabled();
  const loop = sheet.getByRole("button", { name: /^Loop/ }), falls = sheet.getByRole("button", { name: /^Waterfalls/ }), loops = await number(loop);
  await loop.click();
  await expect(loop).toHaveAttribute("aria-pressed", "true");
  await expect(done).toHaveText(`Show ${loops} trails`);
  expect(await shown()).toBe(loops);
  // The next number already counts the loops only.
  const both = await number(falls);
  expect(both).toBeLessThan(loops);
  await falls.click();
  await expect(done).toHaveText(`Show ${both} trails`);
  // The slider, with the keyboard. Its two ends cannot pass each other.
  const [low, high] = ["Shortest", "Longest"].map((name) => sheet.getByRole("slider", { name }));
  await high.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowLeft");
  await expect(high).toBeFocused();
  await expect(sheet.locator("output")).toHaveText("Up to 50 miles");
  await expect(high).toHaveAttribute("aria-valuetext", "50 miles");
  await low.focus();
  for (let i = 0; i < 9; i++) await page.keyboard.press("ArrowRight");
  await expect(sheet.locator("output")).toHaveText("40 to 50 miles");
  await page.keyboard.press("Home");
  // A town, and one that nobody knows.
  const town = sheet.getByRole("combobox", { name: "Town or city" });
  await town.fill("Xyzzy"); await town.press("Tab");
  await expect(sheet).toContainText("The map does not know that town");
  await town.fill("williamsport"); await town.press("Tab");
  await expect(town).toHaveValue("Williamsport");
  await sheet.getByLabel("Sort by").selectOption("short");
  // A message, such as the one about a new version, leaves the button free.
  await page.evaluate(() => { const box = document.getElementById("toast"); box.textContent = "There is a new version of the map."; box.hidden = false; });
  await done.click({ trial: true });
  await page.evaluate(() => { document.getElementById("toast").hidden = true; });
  await page.screenshot({ path: info.outputPath("filters.png") });
  const some = await number(done);
  await done.click();
  await expect(sheet).toBeHidden();
  await expect(rows).toHaveCount(some);
  await expect(page.locator("#filters-count")).toHaveText("5");
  const miles = (await page.locator("#list .mi").allTextContents()).map(parseFloat);
  expect(miles).toEqual([...miles].sort((a, b) => a - b));
  // What is on can go one by one, or all at once.
  await page.getByRole("button", { name: "Remove filter: Within 2 hours of Williamsport" }).click();
  await expect(page.locator("#filters-count")).toHaveText("4");
  await page.locator("#filters-on").getByRole("button", { name: "Reset all" }).click();
  await expect(rows).toHaveCount(total);
  await expect(page.locator("#filters-count")).toBeHidden();
  expect(await shown()).toBe(total);
  // With something in the search box, the numbers would not be true, so they are gone. The button at the bottom counts both.
  await page.fill("#search", "loop");
  await page.locator("#filters-open").click();
  await expect(loop).toHaveText(/^Loop\s*$/);
  await expect(done).toHaveText(`Show ${loops} trails`);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  // Typing leads back to the list.
  await page.locator("#filters-open").click();
  await page.fill("#search", "");
  await expect(sheet).toBeHidden();
  // Nothing left: the list says so and has the way out.
  await page.locator("#filters-open").click();
  await sheet.getByRole("button", { name: /^Caves/ }).click();
  await sheet.getByRole("button", { name: /^Food or supplies/ }).click();
  await sheet.getByRole("button", { name: /^Waterfalls/ }).click();
  await high.fill("1");
  await done.click();
  await expect(page.locator("#list")).toContainText("No trail passes all of these filters.");
  await page.getByRole("button", { name: "Reset all filters" }).click();
  await unfold(page);
  await expect(rows).toHaveCount(total);
  expect(errors).toEqual([]);
});

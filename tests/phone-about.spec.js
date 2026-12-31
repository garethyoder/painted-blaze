"use strict";
const { test, expect } = require("@playwright/test");
const { open } = require("./helpers.js");

test("the About page has its pictures, and leads to a request, a report and Venmo", async ({ page }, info) => {
  const asked = [];
  page.on("request", (r) => { if (r.url().includes("/photos/")) asked.push(r.url()); });
  const errors = await open(page, { id: null });
  await page.click("#settings-open");
  expect(asked).toEqual([]); // the pictures do not slow down the map
  await page.locator("#settings").getByRole("button", { name: "About Painted Blaze" }).click();
  const about = page.locator("#about");
  await expect(about).toBeVisible();
  for (const img of await about.locator("img").all()) {
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate((one) => one.complete && one.naturalWidth > 0)).toBe(true);
  }
  expect(await about.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath("about.png") });
  // Both forms open over it, and closing them leads back to it.
  await about.getByRole("button", { name: "Request a feature" }).click();
  await expect(page.locator("#wish")).toBeVisible();
  await page.click("#wish-close");
  await about.getByRole("button", { name: "Report a problem" }).click();
  await expect(page.locator("#report")).toBeVisible();
  await page.click("#report-close");
  await expect(about.getByRole("link", { name: "Buy me a coffee" })).toHaveAttribute("href", "https://venmo.com/u/garethyoder");
  await about.locator(".shut").click();
  await expect(about).toBeHidden();
  expect(errors).toEqual([]);
});

test.describe("without service", () => {
  test.use({ serviceWorkers: "block" }); // it would get the pictures past the route below
  test("the About page has its words, and no broken pictures", async ({ page }) => {
    await page.route("**/photos/**", (route) => route.abort());
    await open(page, { id: null });
    await page.click("#settings-open");
    await page.locator("#settings").getByRole("button", { name: "About Painted Blaze" }).click();
    await expect(page.locator("#about")).toContainText("I created this site as a resource");
    await expect(page.locator("#about figure").first()).toBeHidden();
  });
});

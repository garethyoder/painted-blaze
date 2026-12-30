"use strict";
const { test, expect } = require("@playwright/test");

test("the logo gets painted when the map opens, takes no clicks, and is gone within two seconds", async ({ page }) => {
  await page.goto("/", { waitUntil: "commit" });
  const splash = page.locator("#splash");
  await expect(splash).toBeVisible();
  expect(await splash.evaluate((s) => getComputedStyle(s).pointerEvents)).toBe("none");
  // From the first stroke to the end of the last one, in milliseconds.
  expect(await splash.evaluate((s) => Math.max(...s.getAnimations({ subtree: true }).map((a) => a.effect.getComputedTiming().endTime)))).toBeLessThanOrEqual(2000);
  await expect(splash).toBeHidden();
});

test("someone who wants less motion does not get the animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.locator("#splash")).toBeHidden();
});

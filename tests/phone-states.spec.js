"use strict";
const { test, expect } = require("@playwright/test");
const { open, unfold, listed } = require("./helpers.js");

test("a state can be chosen, and the page of a trail there says what is known and what is not", async ({ page }, info) => {
  const errors = await open(page, { id: null }), rows = page.locator("#list li .open"), shown = () => page.evaluate(() => app.state.shown.size);
  await page.evaluate(() => app.setPanel(true));
  await unfold(page);
  await expect(rows).toHaveCount(await page.evaluate(() => TRAIL_DATA.trails.length));
  const labels = await page.locator("#state option").allTextContents();
  // All that have trails, by their names, and nothing that has none.
  expect(labels[0]).toBe("All states");
  expect(labels.slice(1)).toEqual([...labels.slice(1)].sort());
  expect(labels.length).toBe(1 + await page.evaluate(() => new Set(TRAIL_DATA.trails.flatMap((t) => t.states ?? ["PA"])).size));
  expect(labels.length).toBeGreaterThan(34);
  await page.locator("#filters-open").click();
  await page.locator("#state").selectOption("MD");
  await page.locator("#filters-done").click();
  await expect(page.locator("#filters-on .chip")).toHaveText([/^Maryland/]);
  const names = await listed(page);
  expect(names).toContain("Catoctin Trail");
  expect(names).not.toContain("Loyalsock Trail");
  await expect.poll(shown).toBe(names.length);
  // The map goes to the state.
  const spots = () => page.evaluate(() => [app.map.isMoving(), ...["big-savage", "mason-dixon-south"].map((id) => { const { x, y } = app.map.project(app.byId.get(id).lines[0][0]); return x > 0 && x < innerWidth && y > 0 && y < innerHeight / 2 + (matchMedia("(max-width: 900px)").matches ? 0 : innerHeight / 2); })]);
  await expect.poll(spots).toEqual([false, true, true]);
  expect(await page.evaluate(() => app.map.getZoom())).toBeGreaterThan(5.5);
  await page.screenshot({ path: info.outputPath("states.png") });
  await rows.filter({ hasText: "Catoctin Trail" }).click();
  const body = page.locator("#trail-body");
  await expect(page.locator("#trail-name")).toHaveText("Catoctin Trail");
  await expect(body).toContainText("No camping along the trail");
  await expect(body).toContainText("no list of polluted streams");
  await expect(body).not.toContainText("PennDOT");
  await expect(body).toContainText(/Side trails and connectors \(\d+\)/);
  await page.screenshot({ path: info.outputPath("catoctin.png") });
  // A path off a side trail says so, and can be shown.
  const via = await page.evaluate(() => SIDE_DATA.sides.find((s) => s.via && s.name && s.meets[0][0] === "catoctin")?.name);
  expect(via).toBeTruthy();
  await page.evaluate(() => { for (const d of document.querySelectorAll("#trail-body details")) d.open = true; });
  await body.locator(".place", { hasText: via }).filter({ hasText: "Off the " }).first().click();
  // On a phone the map goes there. On a computer a box says what it is.
  if (!(await page.locator("#tabs").isVisible())) await expect(page.locator(".maplibregl-popup.point")).toContainText("Branches off the ");
  await page.screenshot({ path: info.outputPath("branch.png") });
  expect(errors).toEqual([]);
});

test("a long trail is one line in the list, which opens to its sections", async ({ page }) => {
  const errors = await open(page, { id: null }), trail = page.locator("#list li.whole", { hasText: "Appalachian Trail" }).first();
  await page.evaluate(() => app.setPanel(true));
  const fold = trail.locator(".fold"), parts = trail.locator("ul li");
  await expect(trail.locator(".all")).toContainText("16 sections");
  await expect(fold).toHaveAttribute("aria-expanded", "false");
  await expect(parts).toHaveCount(0);
  await fold.click();
  await expect(parts).toHaveCount(16);
  await expect(parts.first()).toContainText("Georgia");
  await expect(parts.last()).toContainText("Maine");
  // The box of the whole trail takes all of it off the map, and one section back makes it half ticked.
  const all = trail.getByRole("checkbox", { name: "Show all of the Appalachian Trail" });
  await all.uncheck();
  expect(await page.evaluate(() => [app.state.shown.has("appalachian"), app.state.shown.has("appalachian-me")])).toEqual([false, false]);
  await trail.getByRole("checkbox", { name: "Show Appalachian Trail (Maine)" }).check();
  expect(await all.evaluate((box) => box.indeterminate)).toBe(true);
  // A section opens as any trail does, and its whole trail is still open on the way back.
  await parts.first().locator(".open").click();
  await expect(page.locator("#trail-name")).toHaveText("Appalachian Trail (Georgia)");
  await page.locator("#back").click();
  await page.evaluate(() => app.setPanel(true));
  await expect(parts).toHaveCount(16);
  // Closing slides them away, and then they are gone.
  await fold.click();
  await expect(fold).toHaveAttribute("aria-expanded", "false");
  await expect(parts).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("far out, only the national scenic trails have names, one each", async ({ page }) => {
  const errors = await open(page, { id: null }), names = page.locator(".name");
  const zoom = (to) => page.evaluate((z) => { app.map.jumpTo({ center: [-96, 39], zoom: z }); }, to);
  await zoom(4);
  await expect(names.filter({ hasText: /^North Country Trail$/ })).toHaveCount(1);
  const national = await page.evaluate(() => Object.keys(sections.NATIONAL));
  for (const name of await names.allTextContents()) expect(national).toContain(name);
  await zoom(7);
  await expect(names.filter({ hasText: "(" }).first()).toBeAttached();
  await zoom(4);
  await expect(names.filter({ hasText: "(" })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a long trail can be chosen as a whole, in the list and on the map", async ({ page }) => {
  const errors = await open(page, { id: null });
  await page.evaluate(() => app.setPanel(true));
  const row = page.locator("#list li.whole", { hasText: "Pacific Crest Trail" }), line = row.locator(".all");
  await line.click();
  await expect(row).toHaveClass(/active/);
  await expect(line).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => [app.state.whole, app.state.selected])).toEqual(["Pacific Crest Trail", null]);
  // All of it is on the screen, from Mexico to Canada.
  const seen = () => page.evaluate(() => !app.map.isMoving() && ["pacific-crest-ca-campo", "pacific-crest-wa-north"].every((id) => { const { x, y } = app.map.project(app.byId.get(id).lines[0][0]); return x > 0 && x < innerWidth && y > 0 && y < innerHeight; }));
  await expect.poll(seen).toBe(true);
  await line.click();
  await expect(row).not.toHaveClass(/active/);
  // A tap on its name on the map chooses it as well.
  await page.evaluate(() => { app.setPanel(false); app.map.jumpTo({ center: [-112, 40], zoom: 4 }); });
  await page.locator(".name.all", { hasText: /^Continental Divide Trail$/ }).click();
  await expect(page.locator("#list li.whole.active")).toContainText("Continental Divide Trail");
  // One of its sections is a trail like any other.
  await page.evaluate(() => app.select("continental-divide-co-north"));
  expect(await page.evaluate(() => app.state.whole)).toBe(null);
  expect(errors).toEqual([]);
});

test("pointing at a section in the list lights it up on the map", async ({ page, isMobile }) => {
  test.skip(isMobile, "a phone has no mouse");
  const errors = await open(page, { id: null });
  const row = page.locator("#list li.whole", { hasText: "Pacific Crest Trail" });
  await row.locator(".fold").click();
  const lit = () => page.evaluate(() => app.map.getSource("over").serialize().data.features.length);
  await row.locator("ul li").first().hover();
  await expect.poll(lit).toBe(1);
  await page.mouse.move(900, 400);
  await expect.poll(lit).toBe(0);
  expect(errors).toEqual([]);
});

test("points of interest start all on, and the choice is kept", async ({ page }) => {
  const errors = await open(page, { id: null });
  const boxes = page.locator("#points input");
  expect(await boxes.evaluateAll((all) => all.every((box) => box.checked))).toBe(true);
  await boxes.first().evaluate((box) => box.click());
  await page.reload();
  await page.waitForFunction(() => window.app);
  expect(await boxes.evaluateAll((all) => all.map((box) => box.checked).filter((yes) => !yes).length)).toBe(1);
  expect(errors).toEqual([]);
});

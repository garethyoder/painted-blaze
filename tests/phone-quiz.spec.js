"use strict";
const { test, expect } = require("@playwright/test");
const { open } = require("./helpers.js");

test("the trail quiz asks, counts points and shows the answer", async ({ page }) => {
  const errors = await open(page, { id: null });
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Trail Trivia" }).click();
  const quiz = page.locator("#quiz"), answers = quiz.locator(".answer");
  await quiz.getByRole("button", { name: /^Easy/ }).click();
  await expect(quiz).toContainText("Question 1 of 10");
  await expect(answers).toHaveCount(4);
  await answers.first().click();
  await expect(quiz.locator(".said h4")).toBeVisible();
  await expect(quiz.locator(".answer.is-right")).toHaveCount(1);
  // The fourth is answered on the map: four lines, and a pin for each.
  for (let n = 2; n <= 4; n++) {
    await quiz.getByRole("button", { name: "Next question" }).click();
    await expect(quiz).toContainText(`Question ${n} of 10`);
    if (n < 4) await answers.first().click();
  }
  await expect(page.locator(".quiz-pin")).toHaveCount(4);
  await quiz.locator(".answer").nth(1).click();
  await expect(quiz.locator(".said")).toContainText("miles long");
  await quiz.getByRole("button", { name: "Close" }).click();
  await expect(quiz).toBeHidden();
  await expect(page.locator(".quiz-pin")).toHaveCount(0);
  expect(await page.evaluate(() => app.state.quiz)).toBe(null);
  expect(errors).toEqual([]);
});

test("wrong answers fade as the time runs, and time runs out", async ({ page }) => {
  await page.clock.install();
  const errors = await open(page, { id: null });
  await page.evaluate(() => document.getElementById("quiz-open").click());
  await page.locator("#quiz .level.medium").click();
  await expect(page.locator("#quiz .answer")).toHaveCount(4);
  await page.clock.fastForward(8000);
  await expect(page.locator("#quiz .answer.gone")).toHaveCount(1);
  await page.clock.fastForward(14000);
  await expect(page.locator("#quiz .said h4")).toHaveText("Time is up");
  expect(errors).toEqual([]);
});

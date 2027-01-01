"use strict";
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const { load } = require("./load.js");
load("data/trails.js", "data/index.js", "sections.js", "quizrules.js", "data/quiz.js");
const { quizRules: rules, QUIZ, TRAIL_DATA, INDEX } = window;
const trails = [...(Array.isArray(TRAIL_DATA) ? TRAIL_DATA : TRAIL_DATA.trails), ...INDEX.trails];
const ids = new Set(trails.map((t) => t.id));

test("faster right answers are worth more, and the wrong ones go one at a time", () => {
  assert.equal(rules.points(rules.SECONDS), 1000);
  assert.equal(rules.points(rules.SECONDS / 2), 750);
  assert.equal(rules.points(0), 0);
  assert.deepEqual([0, 7, 14, 20].map(rules.gone), [0, 1, 2, 3]);
});

test("there are at least 1,000 different questions, each with four answers and a source", () => {
  assert.ok(QUIZ.questions.length >= 1000, `${QUIZ.questions.length} questions`);
  assert.equal(new Set(QUIZ.questions.map((q) => q.id)).size, QUIZ.questions.length);
  assert.equal(new Set(QUIZ.questions.map((q) => q.q.toLowerCase())).size, QUIZ.questions.length);
  for (const q of QUIZ.questions) {
    assert.ok(rules.LEVELS.includes(q.level), q.q);
    assert.equal(new Set([q.right, ...q.wrong]).size, 4, q.q);
    assert.ok(q.fact && q.source.startsWith("http"), q.q);
    assert.ok(!q.trail || ids.has(q.trail), q.q);
    assert.ok(!q.early || q.trail, q.q);
  }
});

test("every photo says who took it and under which open license", () => {
  for (const [id, photos] of Object.entries(QUIZ.photos)) for (const p of photos) {
    assert.ok(ids.has(id) && p.author && p.page.startsWith("https://commons.wikimedia.org/"), p.file);
    assert.match(p.license, /^(CC0|Public domain|CC BY(-SA)? )/i, p.file);
    assert.ok(fs.statSync(path.join(__dirname, "..", p.file)).size < 300_000, p.file);
  }
});

test("a round has ten new questions of its level, and a map question has four trails", () => {
  for (const level of rules.LEVELS) {
    const asked = rules.round(QUIZ.questions, level, new Set());
    assert.equal(asked.length, 10);
    assert.ok(asked.every((q) => q.level === level));
    const again = rules.round(QUIZ.questions, level, new Set(asked.map((q) => q.id)));
    assert.ok(again.every((q) => !asked.includes(q)));
    const withBounds = trails.map((t) => ({ ...t, bounds: t.bounds ?? [t.lines.flat().reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1])]), t.lines.flat().reduce((a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1])])] }));
    // As the game does it: without the sections of long trails.
    const single = rules.alone(withBounds, window.sections.whole);
    for (let i = 0; i < 50; i++) assert.equal(new Set(rules.mapRound(single, level)).size, 4, level);
  }
});

"use strict";
// The rules of the trail quiz: time, points, which answers fade, and which questions a round has. No page code.
{
  const LEVELS = ["easy", "medium", "hard"], SECONDS = 20, ROUND = 10, MOST = 1000;
  // A right answer is worth 1,000 at once and 500 in the last moment.
  const points = (left) => (left > 0 ? Math.round(MOST / 2 * (1 + Math.min(1, left / SECONDS))) : 0);
  // The wrong answers go one at a time, at a third and two thirds of the time. The last one goes when the time is up,
  // which leaves the right one.
  const gone = (elapsed) => Math.max(0, Math.min(3, Math.floor(elapsed / (SECONDS / 3))));

  function shuffle(list, random = Math.random) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }
  // Questions of one level, new ones first, and no two about the same trail while there are others.
  function round(questions, level, seen, random = Math.random, count = ROUND) {
    const mine = shuffle(questions.filter((q) => q.level === level), random);
    const ordered = [...mine.filter((q) => !seen.has(q.id)), ...mine.filter((q) => seen.has(q.id))];
    const out = [], trails = new Set();
    for (const q of ordered) if (out.length < count && !(q.trail && trails.has(q.trail))) { out.push(q); trails.add(q.trail); }
    for (const q of ordered) if (out.length < count && !out.includes(q)) out.push(q);
    return out;
  }

  // A question that is answered on the map: four trails as lines A to D, and one to find. The trails are from one part of the
  // country, so that the shape of the land does not give it away at once. Harder levels take shorter trails.
  const SHORTEST = { easy: 100, medium: 40, hard: 15 };
  const middle = (t) => [(t.bounds[0][0] + t.bounds[1][0]) / 2, (t.bounds[0][1] + t.bounds[1][1]) / 2];
  const apart = (a, b) => { const [ax, ay] = middle(a), [bx, by] = middle(b); return Math.hypot((ax - bx) * 0.77, ay - by); };
  function mapRound(trails, level, random = Math.random) {
    const fit = trails.filter((t) => Number.parseFloat(String(t.miles).replaceAll(",", "")) >= SHORTEST[level]);
    for (const first of shuffle(fit, random)) {
      // Near enough to be seen together, and not so near that their lines lie on each other.
      const near = shuffle(fit.filter((t) => t !== first && apart(first, t) > 0.4 && apart(first, t) < 5), random);
      const four = [first];
      for (const t of near) if (four.length < 4 && four.every((one) => apart(one, t) > 0.4 && one.name !== t.name)) four.push(t);
      if (four.length === 4) return shuffle(four, random);
    }
    return null;
  }

  // The trails that are not sections of a longer one. partOf says which long trail a trail belongs to.
  function alone(trails, partOf) {
    const many = new Map();
    for (const t of trails) many.set(partOf(t), (many.get(partOf(t)) ?? 0) + 1);
    return trails.filter((t) => many.get(partOf(t)) === 1);
  }

  window.quizRules = { alone, LEVELS, SECONDS, ROUND, MOST, points, gone, shuffle, round, mapRound };
}

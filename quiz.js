"use strict";
// The trail quiz: its panel on the right, the clock, and what the map does with it. The questions are in data/quiz.js,
// which is loaded when someone first opens the quiz.
{
  const { app, quizRules: rules, quizMusic: music, el } = window;
  const $ = (id) => document.getElementById(id), box = $("quiz"), body = $("quiz-body"), opener = $("quiz-open");
  const COLORS = ["#c62828", "#1565c0", "#8d6e00", "#2e7d32"], LETTERS = ["A", "B", "C", "D"];
  const NAMES = { easy: "Easy", medium: "Medium", hard: "Hard" };
  const keep = {
    read(key, none) { try { return JSON.parse(localStorage.getItem(key)) ?? none; } catch { return none; } },
    write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* it is not kept */ } },
  };
  let sound = keep.read("quiz-sound", true), game = null, frame = null, marks = [];

  function load() {
    return window.QUIZ ? Promise.resolve() : new Promise((done, fail) => {
      const script = el("script", { src: "data/quiz.js" });
      script.onload = done;
      script.onerror = () => { script.remove(); fail(); };
      document.head.append(script);
    });
  }

  function clearMap() {
    cancelAnimationFrame(frame);
    frame = null;
    for (const m of marks) m.remove();
    marks = [];
    app.quizLines([]);
  }

  async function open() {
    $("settings").hidden = true;
    $("settings-open").setAttribute("aria-expanded", false);
    box.hidden = false;
    document.body.classList.add("quizzing");
    app.quizShow({});
    body.replaceChildren(el("p", { role: "status" }, "Getting the questions…"));
    try { await load(); } catch { return body.replaceChildren(el("p", { className: "alert" }, "The questions did not load. Check your connection, then close the quiz and open it again.")); }
    if (!box.hidden) start();
  }

  function close() {
    box.hidden = true;
    document.body.classList.remove("quizzing");
    game = null;
    music.stop();
    clearMap();
    app.quizShow(null);
  }

  function start() {
    clearMap();
    music.stop();
    game = null;
    app.quizShow({});
    const best = keep.read("quiz-best", {});
    body.replaceChildren(
      el("p", {}, `${rules.ROUND} questions, ${rules.SECONDS} seconds each. The faster you are right, the more points you get. Wrong answers fade away as the time runs.`),
      ...rules.LEVELS.map((level) => {
        const b = el.button("", () => begin(level), `level ${level}`);
        b.append(el("b", {}, NAMES[level]), el("small", {}, best[level] ? `Your best: ${best[level].toLocaleString("en-US")}` : "Not played yet"));
        return b;
      }),
    );
  }

  function begin(level) {
    const seen = new Set(keep.read("quiz-seen", []));
    const asked = rules.round(window.QUIZ.questions, level, seen);
    // Two of the ten are answered on the map.
    const pool = rules.alone(app.trails, window.sections.whole);
    for (const at of [3, 7]) {
      const four = rules.mapRound(pool, level);
      if (four && asked.length > at) asked[at] = { map: four, right: Math.floor(Math.random() * 4) };
    }
    game = { level, asked, at: 0, score: 0, right: 0, seen };
    if (sound) music.start();
    ask();
  }

  function ask() {
    clearMap();
    const q = game.asked[game.at];
    const options = q.map
      ? q.map.map((t, i) => ({ text: `Line ${LETTERS[i]}`, right: i === q.right, trail: t }))
      : rules.shuffle([q.right, ...q.wrong].map((text, i) => ({ text, right: i === 0 })));
    const wrongs = rules.shuffle(options.filter((o) => !o.right));
    const bar = el("i"), worth = el("output", { className: "worth" });
    const list = el("div", { className: "answers" });
    options.forEach((o, i) => {
      o.button = el.button("", () => answer(o), "answer");
      o.button.style.setProperty("--own", COLORS[i]);
      o.button.append(el("b", {}, LETTERS[i]), el("span", {}, o.text));
      list.append(o.button);
    });
    body.replaceChildren(
      el("p", { className: "count" }, `Question ${game.at + 1} of ${game.asked.length}`, el("span", {}, `${game.score.toLocaleString("en-US")} points`)),
      el("div", { className: "clock" }, bar), worth,
      el("h3", {}, q.map ? `Which line is the ${q.map[q.right].name}? Tap it, or its letter.` : q.q),
      list,
    );
    if (q.map) {
      app.quizShow({ trails: [], fit: q.map });
      drawChoices(options);
    } else {
      app.quizShow(q.early ? { trails: trailsOf(q), at: q.at } : {});
    }
    game.now = { q, options, wrongs, bar, worth, gone: 0, began: performance.now(), done: false };
    tick();
  }

  // The trails that a question is about: all of a long trail when it is about the whole of it.
  function trailsOf(q) {
    const t = q.trail && app.byId.get(q.trail);
    if (!t) return [];
    const whole = window.sections.whole(t);
    return whole && !q.at && q.q.includes(whole) ? app.trails.filter((one) => window.sections.whole(one) === whole) : [t];
  }

  function drawChoices(options) {
    const left = options.filter((o) => !o.button.classList.contains("gone"));
    app.quizLines(left.map((o) => app.shape("MultiLineString", o.trail.lines, { i: options.indexOf(o), own: COLORS[options.indexOf(o)] })), (i) => answer(options[i]));
    for (const m of marks) m.remove();
    marks = left.map((o) => {
      const i = options.indexOf(o), line = o.trail.lines.reduce((a, b) => (b.length > a.length ? b : a));
      const pin = el.button(LETTERS[i], (e) => { e.stopPropagation(); answer(o); }, "quiz-pin");
      pin.style.setProperty("--own", COLORS[i]);
      pin.setAttribute("aria-label", `Line ${LETTERS[i]} on the map`);
      return new window.maplibregl.Marker({ element: pin }).setLngLat(line[Math.floor(line.length / 2)]).addTo(app.map);
    });
  }

  function tick() {
    const now = game?.now;
    if (!now || now.done) return;
    const elapsed = (performance.now() - now.began) / 1000, left = Math.max(0, rules.SECONDS - elapsed);
    now.left = left;
    now.bar.style.width = `${(left / rules.SECONDS) * 100}%`;
    now.worth.textContent = `${rules.points(left).toLocaleString("en-US")} points`;
    music.hurry(left < 5);
    while (now.gone < rules.gone(elapsed)) {
      const o = now.wrongs[now.gone++];
      o.button.classList.add("gone");
      o.button.disabled = true;
      if (now.q.map) drawChoices(now.options);
    }
    if (left <= 0) return answer(null);
    frame = requestAnimationFrame(tick);
  }

  function answer(chosen) {
    const now = game?.now;
    if (!now || now.done || chosen?.button.classList.contains("gone")) return;
    now.done = true;
    cancelAnimationFrame(frame);
    const right = Boolean(chosen?.right), won = right ? rules.points(now.left) : 0, q = now.q;
    game.score += won;
    game.right += right;
    music.hurry(false);
    if (sound) music.cheer(right);
    for (const o of now.options) {
      o.button.disabled = true;
      o.button.classList.remove("gone");
      o.button.classList.add(o.right ? "is-right" : o === chosen ? "is-wrong" : "is-other");
    }
    const correct = now.options.find((o) => o.right);
    const said = el("div", { className: "said", role: "status" },
      el("h4", { className: right ? "yes" : "no" }, right ? `Right! ${won.toLocaleString("en-US")} points` : chosen ? "Not this time" : "Time is up"),
      right ? "" : el("p", {}, `The answer: ${q.map ? `line ${correct.text.slice(-1)}` : correct.text}`));
    let picture = null;
    if (q.map) {
      for (const o of now.options) o.button.querySelector("span").textContent = `${o.text}: ${o.trail.name}`;
      drawChoices(now.options);
      said.append(el("p", {}, `The ${correct.trail.name} is about ${correct.trail.miles} miles long.`));
    } else {
      game.seen.add(q.id);
      keep.write("quiz-seen", [...game.seen].slice(-2000));
      const whole = q.trail && window.sections.whole(app.byId.get(q.trail));
      picture = window.QUIZ.photos[q.trail]?.[0] ?? (whole ? app.trails.filter((t) => window.sections.whole(t) === whole).flatMap((t) => window.QUIZ.photos[t.id] ?? [])[0] : null);
      said.append(el("p", {}, q.fact), el("p", { className: "small" }, el("a", { href: q.source, target: "_blank", rel: "noopener" }, "Where this is from")));
      app.quizShow({ trails: trailsOf(q), at: q.at });
    }
    if (picture) {
      const img = el("img", { src: picture.file, alt: picture.shows });
      const figure = el("figure", {}, img, el("figcaption", {}, `${picture.shows}. `,
        el("a", { href: picture.page, target: "_blank", rel: "noopener" }, `Photo: ${picture.author}`), ", ",
        picture.license_url ? el("a", { href: picture.license_url, target: "_blank", rel: "noopener" }, picture.license) : picture.license));
      img.addEventListener("error", () => { figure.hidden = true; });
      said.append(figure);
    }
    const more = el.button(game.at + 1 < game.asked.length ? "Next question" : "See your score", () => { game.at++; if (game.at < game.asked.length) ask(); else end(); }, "main next");
    said.prepend(more);
    body.append(said);
    more.focus({ preventScroll: true });
    said.scrollIntoView({ block: "nearest" });
  }

  function end() {
    clearMap();
    music.stop();
    app.quizShow({});
    const best = keep.read("quiz-best", {}), record = game.score > (best[game.level] ?? 0);
    if (record) keep.write("quiz-best", { ...best, [game.level]: game.score });
    body.replaceChildren(
      el("h3", {}, `${game.score.toLocaleString("en-US")} points`),
      el("p", {}, `${game.right} of ${game.asked.length} right, on ${NAMES[game.level].toLowerCase()}.${record ? " Your best yet!" : ""}`),
      el.button("Play again", () => begin(game.level), "main"),
      el.button("Change level", start),
    );
    game.now = null;
  }

  function showSound() {
    $("quiz-sound").setAttribute("aria-pressed", sound);
    $("quiz-sound").textContent = sound ? "Music on" : "Music off";
  }
  $("quiz-sound").addEventListener("click", () => {
    sound = !sound;
    keep.write("quiz-sound", sound);
    showSound();
    if (!sound) music.stop(); else if (game?.now) music.start();
  });
  showSound();
  opener.addEventListener("click", open);
  $("quiz-close").addEventListener("click", close);
  addEventListener("keydown", (e) => {
    if (box.hidden || document.querySelector("dialog[open]") || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape") return close();
    const i = ["1", "2", "3", "4"].indexOf(e.key), now = game?.now;
    if (i >= 0 && now && !now.done) answer(now.options[i]);
  });
  // No sound from a page that nobody is looking at.
  document.addEventListener("visibilitychange", () => { if (document.hidden) music.stop(); else if (sound && game?.now) music.start(); });
}

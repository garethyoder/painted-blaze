"use strict";
// The filters of the list of trails: what they are, which trails pass them, and their page. The first part does not touch the
// page, so that `npm test` can check it. What a trail is like comes from ask.js, so a filter and a question mean the same.
window.filters = (() => {
  const { facts, kinds, level, away, townIn, FLAT, STEEP, DRY, HOUR } = window.ask;
  const STOPS = [0, 10, 20, 30, 40, 50, 75, 100, 150, 200, Infinity], END = STOPS.length - 1; // miles
  const PACE = 10, HOURS = [1, 2, 3, 4]; // miles a day, and in the car
  const count = (n, what) => `${n} ${what}${n === 1 ? "" : "s"}`;

  // ---------- what there is to choose ----------
  // An option has a key, a word for its button, a test, and what to call it away from its group. In a group with `one`, a choice
  // takes the place of the one before. With `any`, one of them is enough for a trail. In all others a trail needs every one.
  const there = (key, words, name) => [key, words, (f) => f.has(kinds[name]) > 0];
  const least = (value, of) => (n) => [String(n), `${n} or more`, (f, me) => (value(f, me) ?? 0) >= n, `${of} ${n} or more`];
  const GROUPS = [
    { id: "shape", name: "Shape", one: true, options: [["loop", "Loop", (f) => f.loop], ["ends", "Point to point", (f) => !f.loop]] },
    { id: "climb", name: "Climbing", any: true, note: `Up to ${FLAT} feet up in a mile is little, and ${STEEP} or more is a lot.`, options: [
      ["little", "Little", (f) => f.slope <= FLAT, "Little climbing"], ["some", "Some", (f) => f.slope > FLAT && f.slope < STEEP, "Some climbing"], ["lot", "A lot", (f) => f.slope >= STEEP, "A lot of climbing"]] },
    { id: "good", name: "Camping, water and roads", options: [
      ["night", "Overnight trips", (f) => f.overnight], ["free", "Camping allowed on most of it", (f) => f.free >= 0.5],
      ["water", `Water every ${DRY} miles`, (f) => f.dry <= DRY + 0.05], ["roads", "Hardly any road walks", (f) => f.share <= 0.02]] },
    { id: "way", name: "On the way", options: [
      there("shelter", "Shelters", "shelter"), there("camp", "Campsites", "campsite"), there("spring", "Springs", "spring"), there("toilet", "Toilets", "toilet"),
      there("food", "Food or supplies", "place with food or supplies"), there("bed", "Places to stay", "place to stay indoors")] },
    { id: "see", name: "To see", options: [
      there("vista", "Vistas", "vista"), there("fall", "Waterfalls", "waterfall"), there("lake", "Lakes or ponds", "lake or pond"), there("tower", "Lookout towers", "lookout tower"),
      there("rock", "Rock formations", "rock formation or boulder field"), there("cave", "Caves", "cave"), there("old", "Historic sites", "historic site")] },
    { id: "popular", name: "Popularity, up to 5 stars", one: true, note: "It comes from the readers on Wikipedia. Where a trail has no page there, it is an estimate, in a dashed box, from the people who recorded plants and animals along it.", options: [2, 3, 4].map(least((f) => f.popular, "Popularity")) },
    // Nobody sees this one until some trail has enough ratings.
    { id: "rated", name: "Rating by hikers, up to 5 stars", one: true, mine: true, options: [3, 4].map(least((f, me) => me.rated?.(f.id), "Rating")) },
    { id: "level", name: "Difficulty", any: true, options: [["easy", "Easy", level.easy], ["moderate", "Moderate", level.moderate], ["hard", "Hard", level.hard]] },
    { id: "own", name: "Yours", mine: true, note: "The heart beside a trail makes it a favorite.", options: [["heart", "Favorites", (f, me) => me.favorites.has(f.id)], ["new", "Not walked yet", (f, me) => !me.walked.has(f.id)]] },
  ];
  const slope = (f) => f.slope;
  const SORTS = [["", "Most popular"], ["short", "Shortest", (f) => f.miles], ["long", "Longest", (f) => -f.miles], ["flat", "Flattest", slope], ["steep", "Steepest", (f) => -slope(f)], ["name", "Name, A to Z"], ["near", "Closest"]];
  const fresh = () => ({ state: "", low: 0, high: END, town: null, hours: 2, sort: "", on: new Set() });

  // ---------- which trails pass ----------
  // What each trail has does not change while the map is open. Only what is `mine` does.
  let known = null;
  const traits = () => (known ??= new Map([...facts().values()].map((f) => [f.id, new Set(GROUPS.flatMap((g) => (g.mine ? [] : g.options.filter(([, , test]) => test(f)).map(([key]) => `${g.id}:${key}`))))])));
  const has = (f, me, g, [key, , test]) => (g.mine ? test(f, me) : traits().get(f.id).has(`${g.id}:${key}`));
  const picked = (choice, g) => g.options.filter(([key]) => choice.on.has(`${g.id}:${key}`));
  const within = (choice, f) => f.miles >= STOPS[choice.low] && f.miles <= STOPS[choice.high];
  // `skip` leaves out one of the filters, to count what the others would leave.
  function passes(choice, id, me, skip = "") {
    const f = facts().get(id);
    if (skip !== "state" && choice.state && !(f.trail.states ?? ["PA"]).includes(choice.state)) return false;
    if (skip !== "miles" && !within(choice, f)) return false;
    if (choice.town && away(f, choice.town) > choice.hours * HOUR) return false;
    return GROUPS.every((g) => {
      const mine = g.id === skip ? [] : picked(choice, g);
      return !mine.length || mine[g.any ? "some" : "every"]((option) => has(f, me, g, option));
    });
  }
  // How many trails there are if someone picks one more option.
  function left(choice, ids, me, g, option) {
    const skip = g.one || g.any ? g.id : "";
    return ids.filter((id) => passes(choice, id, me, skip) && has(facts().get(id), me, g, option)).length;
  }
  // Trails of each length, for the bars over the slider.
  function lengths(choice, ids, me) {
    const bars = Array(END).fill(0);
    for (const id of ids) if (passes(choice, id, me, "miles")) bars[STOPS.findLastIndex((stop) => facts().get(id).miles >= stop)]++;
    return bars;
  }
  // The list comes with the most popular trail first.
  function sort(choice, ids) {
    const f = (id) => facts().get(id), by = choice.sort === "near" ? choice.town && ((one) => away(one, choice.town)) : SORTS.find(([key]) => key === choice.sort)?.[2];
    if (choice.sort === "name") return [...ids].sort((a, b) => f(a).trail.name.localeCompare(f(b).trail.name));
    return by ? [...ids].sort((a, b) => by(f(a)) - by(f(b))) : ids;
  }

  // ---------- in words ----------
  function milesText({ low, high }) {
    if (!low && high === END) return "Any length";
    return !low ? `Up to ${STOPS[high]} miles` : high === END ? `${STOPS[low]} miles or more` : `${STOPS[low]} to ${STOPS[high]} miles`;
  }
  function daysText({ low, high }) {
    if (!low && high === END) return "";
    const [from, to] = [low, high].map((i) => Math.max(1, Math.ceil(STOPS[i] / PACE)));
    return `At ${PACE} miles a day: ${!low ? (to === 1 ? "a day" : `up to ${count(to, "day")}`) : high === END ? `${count(from, "day")} or more` : from === to ? count(from, "day") : `${from} to ${count(to, "day")}`}`;
  }
  // Everything that is on, and how to switch it off again.
  function active(choice) {
    const list = [];
    if (choice.state) list.push({ text: window.STATES[choice.state], off: { state: "" } });
    if (choice.low || choice.high < END) list.push({ text: milesText(choice), off: { low: 0, high: END } });
    if (choice.town) list.push({ text: `Within ${count(choice.hours, "hour")} of ${choice.town.name}`, off: { town: null, sort: choice.sort === "near" ? "" : choice.sort } });
    for (const g of GROUPS) for (const [key, words, , long] of picked(choice, g)) list.push({ text: long ?? words, off: { on: new Set([...choice.on].filter((one) => one !== `${g.id}:${key}`)) } });
    if (choice.sort) list.push({ text: `${SORTS.find(([key]) => key === choice.sort)[1]}${choice.sort === "name" ? "" : " first"}`, off: { sort: "" } });
    return list;
  }
  function toggle(choice, id, key) {
    const g = GROUPS.find((one) => one.id === id), name = `${id}:${key}`, on = new Set(choice.on);
    if (!on.delete(name)) { if (g.one) for (const [other] of g.options) on.delete(`${id}:${other}`); on.add(name); }
    return { on };
  }

  // ---------- the page ----------
  // `now` gives what is chosen, the trails to count, and whether they can be counted. `change` gets what is new. After that,
  // draw() puts everything right, without making it anew, so that a finger on the slider or the keyboard keeps its place.
  function box(host, { now, change, ticks }) {
    const { el } = window, pick = (name, options, chosen) => {
      const made = el("select", { autocomplete: "off" }, options.map(([value, words]) => new Option(words, value)));
      made.addEventListener("change", () => chosen(made.value));
      return [made, el("label", { className: "pick" }, el("span", {}, name), made)];
    };
    const group = (name, ...kids) => el("fieldset", {}, el("legend", {}, name), ...kids);
    const [sorts, sortBox] = pick("Sort by", SORTS, (value) => change({ sort: value }));
    const [states, stateBox] = pick("State", [["", "All states"], ...Object.entries(window.STATES).filter(([id]) => now().ids.some((one) => (facts().get(one).trail.states ?? ["PA"]).includes(id)))], (value) => change({ state: value }));
    states.id = "state";

    // The length: bars, and one slider with two ends.
    const bars = STOPS.slice(0, END).map(() => el("i")), said = el("output"), days = el("small");
    const end = (name, set) => {
      const made = el("input", { type: "range", min: 0, max: END, step: 1, autocomplete: "off", ariaLabel: name });
      made.addEventListener("input", () => { const { choice } = now(), is = set(choice, Number(made.value)); if (is.low === choice.low && is.high === choice.high) draw(); else change(is); });
      return made;
    };
    const low = end("Shortest", (choice, v) => ({ low: Math.min(v, choice.high - 1), high: choice.high })), high = end("Longest", (choice, v) => ({ low: choice.low, high: Math.max(v, choice.low + 1) }));
    const length = group("Length", el("div", { className: "said" }, said, days), el("div", { className: "bars", ariaHidden: "true" }, bars), el("div", { className: "ends" }, low, high));

    // The town. A name that the map does not know changes nothing.
    const towns = el("datalist", { id: "towns" }), town = el("input", { type: "text", autocomplete: "off", placeholder: "Town or city", enterKeyHint: "done", ariaLabel: "Town or city" }), unknown = el("small", { role: "status" });
    town.setAttribute("list", "towns");
    town.addEventListener("focus", () => { if (!towns.children.length) towns.append(...Object.keys(window.TOWNS).map((name) => new Option(name))); }, { once: true });
    town.addEventListener("change", () => {
      const words = town.value.trim(), found = words ? townIn(words.toLowerCase()) : null;
      unknown.textContent = words && !found ? "The map does not know that town. Try a bigger one close by." : "";
      if (words && !found) return;
      const { choice } = now();
      change({ town: found && { name: found.name, at: found.at }, sort: !found && choice.sort === "near" ? "" : choice.sort });
    });
    const [hours, hoursBox] = pick("Up to", HOURS.map((n) => [n, count(n, "hour")]), (value) => change({ hours: Number(value) }));
    const drive = group("Drive from", el("div", { className: "drive" }, town, hoursBox), towns, unknown, el("small", {}, `A guess: ${HOUR} miles in a straight line for an hour.`));

    const chips = [], groups = GROUPS.map((g) => {
      const made = group(g.name, el("div", { className: "chips" }, g.options.map((option) => {
        const many = el("small"), chip = el.button([option[1], " ", many], () => change(toggle(now().choice, g.id, option[0])), "chip");
        chips.push({ g, option, chip, many });
        return chip;
      })), g.note && el("small", {}, g.note));
      return [g.id, made];
    }), of = Object.fromEntries(groups);
    of.level.append(el("small", {}, `The state or a club has rated ${[...facts().values()].filter((f) => f.level).length} of the ${facts().size} trails, and the others have none.`));
    const map = group("On the map", el("div", { className: "chips" }, el.button("Show all", () => ticks(true), "link"), el.button("Hide all", () => ticks(false), "link")), el("small", {}, "The box beside a trail does the same for one."));
    host.append(el("div", { className: "picks" }, sortBox, stateBox), length, of.shape, of.climb, drive, of.good, of.way, of.see, of.popular, of.rated, of.level, of.own, map);

    function draw() {
      const { choice, ids, me, plain } = now(), all = lengths(choice, ids, me), most = Math.max(...all, 1);
      states.value = choice.state;
      sorts.value = choice.sort;
      sorts.querySelector("[value=near]").disabled = !choice.town;
      said.value = milesText(choice);
      days.textContent = daysText(choice);
      bars.forEach((bar, i) => {
        bar.style.height = `${all[i] ? Math.max(8, (all[i] / most) * 100) : 0}%`;
        bar.className = i >= choice.low && i < choice.high ? "on" : "";
        bar.title = `${milesText({ low: i, high: i + 1 })}: ${count(all[i], "trail")}`;
      });
      for (const [one, i, is] of [[low, choice.low, "low"], [high, choice.high, "high"]]) {
        one.value = i;
        one.setAttribute("aria-valuetext", (is === "low" ? i : i < END) ? `${STOPS[i]} miles` : "no limit");
      }
      low.parentElement.style.setProperty("--from", choice.low / END);
      low.parentElement.style.setProperty("--to", choice.high / END);
      low.classList.toggle("top", choice.low > END / 2); // when both ends meet at the right, only the lower one can move
      if (document.activeElement !== town) { town.value = choice.town?.name ?? ""; unknown.textContent = ""; }
      hours.value = choice.hours;
      hours.disabled = !choice.town;
      of.rated.hidden = !ids.some((id) => me.rated?.(id));
      for (const { g, option, chip, many } of chips) {
        const on = choice.on.has(`${g.id}:${option[0]}`), n = left(choice, ids, me, g, option);
        chip.setAttribute("aria-pressed", on);
        chip.disabled = plain && !on && !n;
        many.textContent = plain ? n : ""; // with something in the search box, the numbers would not be true
      }
    }
    return { draw };
  }
  return { GROUPS, SORTS, STOPS, fresh, passes, left, lengths, sort, active, toggle, milesText, daysText, box };
})();

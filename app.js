"use strict";
{
  const { trails, outline } = window.TRAIL_DATA;
  const { points } = window.POINT_DATA;
  const { sides } = window.SIDE_DATA;
  const { paint, say, swatch, list } = window.blazes;
  const { spotAt, mileAt, heightAt, between, away } = window.measure;
  const { trips, details } = window;
  const $ = (id) => document.getElementById(id);
  const phone = matchMedia("(max-width: 900px), (pointer: coarse)");
  const isIn = (t, id) => (t.states ?? ["PA"]).includes(id);
  // The state that this device was in the last time, so that the map can start there at once, also without service.
  const lately = [window.store.read("where", "")].find((id) => trails.some((t) => isIn(t, id))) ?? "";
  // On the map of the whole state every trail has a color of its own. Half of them are blazed orange, so in their real
  // colors they could not be told apart there. Once a trail is chosen, or close up, they all wear their blazes.
  const COLORS = ["#c2185b", "#d84315", "#6a1b9a", "#1565c0", "#a3480b", "#00695c", "#ad1f1f", "#4527a0"];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // For the words that are drawn on the map. A drawing does not wait for a font, so it is fetched before the map starts.
  const FONT = '"Atkinson Hyperlegible Next", system-ui, sans-serif';
  const fonts = Promise.all([600, 700].map((weight) => document.fonts.load(`${weight} 16px ${FONT}`))).catch(() => {});

  // What the pages beside the map (phone.js) want to be told or asked.
  const hooks = { letGo() {}, onMore() {}, turning: () => false, goal: () => null, trip: () => null, mine() {}, chartHome: () => null, onSelect() {}, onTurn() {}, cover: () => null };

  const state = { shown: new Set(trails.map((t) => t.id)), selected: null, whole: null, quiz: null, stretch: null, is3d: false, orbiting: false };

  trails.forEach((t, i) => {
    t.national = window.sections.national(t);
    t.color = t.national ?? COLORS[i % COLORS.length];
    t.blaze = window.GUIDE.trails[t.id].blaze;
    t.paint = paint(t.blaze) ?? { line: "#7f9492", ink: "#455a59", pale: false, second: "" }; // gray, as side trails without a known color
    t.bounds = boundsOf(t.lines);
  });
  const HOME = boundsOf([trails.flatMap((t) => t.bounds)]); // all the trails
  // Farther out than this there is no room for the names of hundreds of trails. Only the national scenic trails have one then,
  // and the rest are thin gray lines. Not while someone looks at one trail, or has searched or filtered: then the map shows what
  // they asked for.
  const NATIONAL_BELOW = 5.5, far = () => map.getZoom() < NATIONAL_BELOW && !state.selected && !state.whole && !state.quiz?.members && !$("search").value.trim() && !window.filters.active(choice).length;
  // The long trails, by name, with their sections from one end to the other. Someone can choose one as a whole.
  const wholes = new Map();
  for (const t of trails) { const name = window.sections.whole(t); if (name) wholes.set(name, [...(wholes.get(name) ?? []), t]); }
  for (const [name, some] of wholes) if (some.length < 2 && !some[0].national) wholes.delete(name); else wholes.set(name, window.sections.order(some));
  // One line for the whole route of a national scenic trail: data/national.js.
  const routes = window.NATIONAL_LINES ?? {};
  const routeData = () => collection(Object.entries(routes).map(([name, lines]) => shape("MultiLineString", lines, { name, own: window.sections.NATIONAL[name] })));
  const BLAZED_FROM = 10, blazed = () => Boolean(state.selected) || map.getZoom() >= BLAZED_FROM;
  const byId = new Map(trails.map((t) => [t.id, t]));

  // ---------- points of interest ----------
  // Icons are drawn here, so the map needs no outside sprite or font server.
  const POINTS = {
    water: { label: "Water", color: "#1f66b5", path: "M12 4c3 4 5 6.5 5 9.5a5 5 0 0 1-10 0C7 10.5 9 8 12 4z", on: true },
    shelter: { label: "Shelters", color: "#8a4310", path: "M4.5 12 12 5.5l7.5 6.5H18v6h-4v-4h-4v4H6v-6z", on: true },
    camp: { label: "Campsites", color: "#2f9160", path: "M12 5.5 5 18h5l2-4.5 2 4.5h5z", on: true },
    parking: { label: "Parking", color: "#1f4fa3", text: "P", on: true },
    vista: { label: "Vistas", color: "#7b3f98", path: "M4.5 17 10 8l3 4.5 2-2.5 4.5 7z", on: true },
    waterfall: { label: "Waterfalls", color: "#00796b", path: "M7 6h2.5v9H7zM10.75 6h2.5v9h-2.5zM14.5 6H17v9h-2.5zM6 16.5h12V18.5H6z" },
    landmark: { label: "Landmarks", color: "#6b5d00", path: "M12 5l2 4.6 5 .4-3.8 3.3 1.2 4.9-4.4-2.6-4.4 2.6 1.2-4.9L5 10l5-.4z" },
    toilets: { label: "Toilets", color: "#55606a", text: "WC" },
    supplies: { label: "Food and supplies", color: "#c2410c", path: "M8 10V8a4 4 0 0 1 8 0v2h2l-1 8.5H7L6 10zm1.7 0h4.6V8a2.3 2.3 0 0 0-4.6 0z" },
    lodging: { label: "Lodging", color: "#9d174d", path: "M4.5 7.5H6v5h12a1.5 1.5 0 0 1 1.5 1.5v3H18v-2H6v2H4.5zM7.5 9h4v2.5h-4z" },
  };
  // How far each kind of water can be trusted. The ratings come from scripts/streams.py.
  const LEVELS = [
    { id: "w4", rate: 4, name: "River, lake or large stream", means: "always has water", row: "Always has water", short: "Always has water", color: "#0b3a75" },
    { id: "w3", rate: 3, name: "Reliable stream or spring", means: "rarely runs dry", row: "Rarely runs dry", short: "Reliable", color: "#1f66b5" },
    { id: "w2", rate: 2, name: "Small stream or spring", means: "may dry up in a dry summer", row: "May dry up in summer", short: "Small", color: "#4a8fd8" },
    { id: "w1", rate: 1, name: "Trickle", means: "likely dry in late summer", row: "Often dry in summer", short: "Trickle", color: "#7fb2e8" },
    { id: "spring", name: "Spring", means: "no record of how reliable it is", row: "Spring, not rated", short: "Not rated", color: "#1f66b5", hollow: true, path: POINTS.water.path },
    { id: "tap", name: "Tap, pump or well", means: "may be shut off in winter", row: "Tap, pump or well", color: "#1f66b5", hollow: true, path: "M6.5 9.5h1.8V8.2h2.4v1.3H13a4 4 0 0 1 4 4V15h-2.8v-1.5a1 1 0 0 0-1-1H6.5zM7 6h5v1.6H7zM15.6 16.2c.8 1 1.2 1.6 1.2 2.1a1.2 1.2 0 0 1-2.4 0c0-.5.4-1.1 1.2-2.1z" },
  ];
  const levelOf = (p) => (p.rate ? `w${p.rate}` : p.kind === "Spring" ? "spring" : "tap");
  const iconOf = (p) => (p.layer === "water" ? levelOf(p) : p.layer);
  // How close together the mile markers are, from each zoom level on.
  const SPACING = [{ from: 0, text: "zoom in to see them" }, { from: 8, apart: 10, text: "every 10 miles" }, { from: 10, apart: 5, text: "every 5 miles" }, { from: 12, apart: 1, text: "every mile" }, { from: 13, apart: 0.5, text: "every half mile", posts: true }];
  const spacing = () => SPACING.findLast(({ from }) => map.getZoom() >= from);
  const every = (n) => ["==", ["%", ["get", "mile"], n], 0];
  const ICON = 48;
  const DOTS_FROM = 7.5;
  function drawIcon({ color, path, text, rate, hollow }) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = ICON;
    const c = canvas.getContext("2d");
    c.scale(ICON / 24, ICON / 24);
    c.beginPath(); c.arc(12, 12, 11, 0, 7);
    c.fillStyle = hollow ? "#fff" : color; c.fill();
    c.strokeStyle = c.fillStyle = hollow ? color : "#fff"; c.lineWidth = hollow ? 2 : 1.5; c.stroke();
    if (rate) {
      // A drop that is fuller the more reliable the water is.
      const drop = new Path2D(POINTS.water.path);
      c.stroke(drop);
      c.clip(drop);
      c.fillRect(0, 18.5 - 14.5 * [0, 0.2, 0.45, 0.7, 1][rate], 24, 24);
    } else if (path) c.fill(new Path2D(path), "evenodd");
    else {
      c.font = `700 ${text.length > 1 ? 9 : 14}px ${FONT}`;
      c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, 12, 12.7);
    }
    return canvas;
  }
  for (const kind of [...Object.values(POINTS), ...LEVELS]) kind.icon = drawIcon(kind).toDataURL();
  const ICONS = { ...POINTS, ...Object.fromEntries(LEVELS.map((l) => [l.id, l])) };
  // Layers that are switched on, and kinds of water that are.
  // Every kind is on until someone turns it off. What is off is what is kept, so that a kind added later is on too.
  const off = new Set(window.store.read("points-off", []));
  const on = new Set(Object.keys(POINTS).filter((k) => !off.has(k))), wet = new Set(LEVELS.map((l) => l.id).filter((id) => !off.has(id)));
  const visible = (p) => on.has(p.layer) && (p.layer !== "water" || wet.has(levelOf(p))) && p.near.some(([id]) => state.shown.has(id));
  const pointData = () => ({
    type: "FeatureCollection",
    features: points.flatMap((p, i) => (visible(p)
      ? [{ type: "Feature", properties: { i, icon: iconOf(p), layer: p.layer, rate: p.layer === "water" ? p.rate ?? 3 : 5 }, geometry: { type: "Point", coordinates: p.at } }] : [])),
  });
  const pointColor = ["match", ["get", "icon"], ...Object.entries(ICONS).flatMap(([k, v]) => [k, v.color]), "#000"];
  const shape = (type, coordinates, properties = {}) => ({ type: "Feature", properties, geometry: { type, coordinates } });
  const collection = (features = []) => ({ type: "FeatureCollection", features });

  // ---------- map ----------
  // Tiles that can be saved go through offline.js, which looks on the phone first.
  maplibregl.addProtocol("kept", window.offline.tile);
  const raster = (name) => ({
    type: "raster", tiles: [`kept://${name}/{z}/{x}/{y}`], tileSize: 256, maxzoom: 16,
    attribution: 'Maps: <a href="https://www.usgs.gov/programs/national-geospatial-program/national-map">USGS The National Map</a>',
  });
  // The USGS roads service draws each tile on request. The numbers are its road and road-label
  // layers, forest and 4WD roads included; its trails, railroads and airports are left out.
  const roads = {
    type: "raster", tileSize: 512, maxzoom: 17, attribution: raster("").attribution,
    tiles: ["https://carto.nationalmap.gov/arcgis/rest/services/transportation/MapServer/export?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=512,512&dpi=96&format=png32&transparent=true&layers=show:2,3,8,9,16,17,18,19,20,21,22,29,30,31,32,33,35&f=image"],
  };
  const dem = () => ({
    type: "raster-dem", tiles: ["kept://terrain/{z}/{x}/{y}"],
    encoding: "terrarium", tileSize: 256, maxzoom: 14,
    attribution: '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md">Terrain Tiles</a>',
  });

  const DARK = "#0c2b2e", FLAT = { layout: { "line-join": "round" } }; // no round ends, for lines made of dashes
  const stroke = (id, source, look = {}, more = {}) => ({ id, type: "line", source, layout: { "line-join": "round", "line-cap": "round" }, paint: look, ...more });
  // What the map has to know about a side trail. The bars keep one trail's id from being found inside another's.
  const sideShape = (s, i) => {
    const look = paint(s.blaze);
    return shape("MultiLineString", s.lines, { i, of: `|${s.meets.map(([id]) => id).join("|")}|`, ...look });
  };

  // Only the main route. What else belongs to a trail is among the side trails.
  const trailData = () => collection(trails.map((t) => shape("MultiLineString", t.lines.slice(0, t.legs.length), { id: t.id, own: t.color, national: Boolean(t.national), ...t.paint })));
  const sideData = () => collection(sides.map(sideShape));

  let map, ready = false;
  const whenReady = (what) => { if (ready) what(); else map.once("style.load", what); };
  try {
    map = new maplibregl.Map({
      container: "map", bounds: lately ? boundsOf(trails.filter((t) => isIn(t, lately)).flatMap((t) => t.lines)) : HOME, fitBoundsOptions: { padding: phone.matches ? 24 : { top: 24, bottom: 24, left: 40, right: 70 } }, maxPitch: 80, maxZoom: 17, minZoom: phone.matches ? 2 : 4, // a long trail has to fit on a phone
      attributionControl: { compact: true },
      style: {
        version: 8,
        sources: {
          satellite: raster("satellite"), topo: raster("topo"), roads, dem: dem(), shade: dem(),
          state: { type: "geojson", data: shape("MultiLineString", outline) },
          states: { type: "geojson", data: shape("MultiLineString", window.STATE_LINES) },
          trails: {
            type: "geojson", attribution: "© OpenStreetMap contributors, USGS, state agencies and trail clubs",
            data: trailData(),
          },
          sides: { type: "geojson", data: sideData() },
          picked: { type: "geojson", data: collection() },
          national: { type: "geojson", data: routeData() },
          quiz: { type: "geojson", data: collection() },
          over: { type: "geojson", data: collection() },
          section: { type: "geojson", data: collection() },
          roadwalks: { type: "geojson", data: collection() },
          way: { type: "geojson", data: collection() },
          miles: { type: "geojson", data: collection() },
          points: { type: "geojson", data: pointData() },
          track: { type: "geojson", data: collection() },
          me: { type: "geojson", data: collection() },
          mine: { type: "geojson", data: collection() },
        },
        layers: [
          { id: "ground", type: "background", paint: { "background-color": "#dfe8e5" } },
          { id: "satellite", type: "raster", source: "satellite", layout: { visibility: "none" } },
          { id: "topo", type: "raster", source: "topo", layout: { visibility: "none" } },
          { id: "shade", type: "hillshade", source: "shade", paint: { "hillshade-exaggeration": 0.45, "hillshade-shadow-color": "#3d5654" } },
          { id: "roads", type: "raster", source: "roads", layout: { visibility: "none" } },
          { id: "states", type: "line", source: "states", paint: { "line-color": "#274345", "line-width": 1.2, "line-dasharray": [3, 2] } },
          { id: "state", type: "line", source: "state", paint: { "line-color": "#274345", "line-width": 2, "line-dasharray": [3, 2] } },
          // Side trails are thin lines under the main ones: a rim, the color of their blazes, and bands across it for a
          // second color, as on the blaze itself. The ones without a known color are dashed.
          stroke("picked", "picked", { "line-color": "#5cc8ff", "line-width": 11 }),
          stroke("sides-rim", "sides", { "line-width": 4 }),
          stroke("sides", "sides", { "line-width": 2.4 }),
          stroke("sides-bands", "sides", { "line-width": 2.4, "line-dasharray": [1.2, 3.6] }, FLAT),
          stroke("sides-plain", "sides", { "line-width": 2, "line-dasharray": [2.5, 1.5] }, FLAT),
          // A main trail is a wide line with a dark edge and a white band around that.
          stroke("halo", "trails", { "line-color": "#fff" }),
          stroke("casing", "trails"),
          stroke("line", "trails"),
          stroke("bands", "trails", { "line-dasharray": [0.5, 2] }, FLAT),
          // The whole route of a national scenic trail, from far away or when it is chosen. It covers the gaps between its sections.
          stroke("national-casing", "national", { "line-width": 6 }, { layout: { visibility: "none", "line-join": "round", "line-cap": "round" } }),
          stroke("national", "national", { "line-width": 4, "line-color": ["get", "own"] }, { layout: { visibility: "none", "line-join": "round", "line-cap": "round" } }),
          // The four lines of a quiz question that is answered on the map.
          stroke("quiz-casing", "quiz", { "line-width": 7 }, { layout: { "line-join": "round", "line-cap": "round" } }),
          stroke("quiz", "quiz", { "line-width": 4.5, "line-color": ["get", "own"] }, { layout: { "line-join": "round", "line-cap": "round" } }),
          stroke("quiz-hit", "quiz", { "line-opacity": 0, "line-width": 18 }),
          // The section whose line in the list the mouse is on, over all trails so that it is seen from far.
          stroke("over-casing", "over", { "line-color": "#0c2b2e", "line-width": 10 }, { layout: { "line-join": "round", "line-cap": "round" } }),
          stroke("over", "over", { "line-color": "#5cc8ff", "line-width": 6 }, { layout: { "line-join": "round", "line-cap": "round" } }),
          stroke("section-halo", "section", { "line-color": "#fff", "line-width": 13 }),
          stroke("section-casing", "section", { "line-color": DARK, "line-width": 9 }),
          stroke("section-line", "section", { "line-color": ["get", "line"], "line-width": 6 }),
          stroke("section-bands", "section", { "line-color": ["get", "second"], "line-width": 6, "line-dasharray": [0.5, 2] }, { ...FLAT, filter: ["!=", ["get", "second"], ""] }),
          // Dashes down the middle, like the line on a road.
          { id: "roadwalks", type: "line", source: "roadwalks", minzoom: 8, paint: { "line-dasharray": [3, 2] } },
          // What the pointer has to touch. All lines come before the first symbols: in 3D, one after them would make the
          // map drape everything over the hills a second time.
          stroke("sides-hit", "sides", { "line-opacity": 0, "line-width": 14 }),
          stroke("hit", "trails", { "line-opacity": 0, "line-width": 18 }),
          stroke("national-hit", "national", { "line-opacity": 0, "line-width": 16 }, { layout: { visibility: "none" } }),
          // Arrowheads along the chosen trail show which way its miles run.
          // Where someone walked, and how sure the phone is of where they are.
          { id: "track-casing", type: "line", source: "track", layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": "#fff", "line-width": 6, "line-opacity": 0.8 } },
          { id: "track", type: "line", source: "track", layout: { "line-join": "round", "line-cap": "round" }, paint: { "line-color": "#0b57d0", "line-width": 3 } },
          { id: "me", type: "fill", source: "me", paint: { "fill-color": "#1a73e8", "fill-opacity": 0.14 } },
          { id: "way", type: "symbol", source: "way", layout: { "symbol-placement": "line", "symbol-spacing": 120, "icon-image": `way ${DARK}`, "icon-allow-overlap": true, "icon-ignore-placement": true, "icon-padding": 0 } },
          // Nothing at state scale, where points would bury the routes; then dots; then icons.
          // Streams that may be dry wait until there is room for them.
          { id: "dots", type: "circle", source: "points", minzoom: DOTS_FROM, maxzoom: 10, filter: [">=", ["get", "rate"], 3], paint: { "circle-color": pointColor, "circle-radius": ["interpolate", ["linear"], ["zoom"], DOTS_FROM, 2.5, 10, 4.5], "circle-stroke-color": "#fff", "circle-stroke-width": 0.8 } },
          // The names of side trails, where there is room for them after everything else.
          { id: "side-names", type: "symbol", source: "sides", minzoom: 12, layout: { "symbol-placement": "line-center", "icon-keep-upright": true, "icon-pitch-alignment": "viewport", "icon-padding": 4 } },
          // Mile markers: spaceMarkers() sets how close together. The chosen trail's stand on a post, so that one
          // at a stream or a camp does not have to give way to it. Close up, so do the others.
          { id: "miles", type: "symbol", source: "miles", layout: { visibility: "none", "icon-padding": 1, "symbol-sort-key": ["case", every(10), 0, every(5), 1, every(1), 2, 3] } },
          { id: "chosen-miles", type: "symbol", source: "miles", layout: { visibility: "none", "icon-image": ["concat", "post ", ["get", "ink"], " ", ["get", "mile"]], "icon-anchor": "bottom", "icon-allow-overlap": true, "icon-ignore-placement": true } },
          { id: "icons", type: "symbol", source: "points", minzoom: 10, filter: ["step", ["zoom"], [">=", ["get", "rate"], 2], 12, true], layout: { "icon-image": ["get", "icon"], "symbol-sort-key": ["match", ["get", "layer"], "shelter", 0, "camp", 1, "water", ["-", 6, ["get", "rate"]], "parking", 3, 2], "icon-size": ["interpolate", ["linear"], ["zoom"], 10, 0.7, 14, 1], "icon-padding": 0, "icon-allow-overlap": ["step", ["zoom"], false, 13, true] } },
          { id: "mine", type: "symbol", source: "mine", layout: { "icon-image": ["get", "icon"], "icon-anchor": "bottom", "icon-allow-overlap": true, "icon-ignore-placement": true } },
        ],
        sky: { "sky-color": "#8fbbe0", "horizon-color": "#e8eef0", "fog-color": "#e8eef0", "fog-ground-blend": 0.7 },
      },
    });
  } catch (error) {
    $("map").textContent = "This map needs WebGL, which is turned off or missing in this browser.";
    throw error;
  }
  window.trailMap = map;
  map.on("style.load", () => {
    for (const [id, p] of Object.entries(ICONS)) map.addImage(id, drawIcon(p).getContext("2d").getImageData(0, 0, ICON, ICON), { pixelRatio: 2 });
    ready = true;
    paintLook();
    drawRoads(); redraw(); drawMiles(); drawChosen(); lookCloser();
  });
  const drawRoads = () => map.getSource("roadwalks").setData(collection(trails.flatMap(({ id }) => page.roadsOf(id).map(({ from, to }) => shape("MultiLineString", between(page.routeOf(id), from, to), { id, pale: byId.get(id).paint.pale })))));
  // Mile markers, arrowheads and the names of side trails are drawn when the map first needs them.
  map.on("styleimagemissing", ({ id }) => {
    const [what, color, ...words] = id.split(" "), text = words.join(" ");
    if (!["way", "mile", "post", "goal", "pin", "heart", "side"].includes(what)) return;
    const canvas = document.createElement("canvas"), c = canvas.getContext("2d");
    if (what === "way") {
      canvas.width = canvas.height = 44;
      c.beginPath(); c.moveTo(8, 6); c.lineTo(38, 22); c.lineTo(8, 38); c.lineTo(15, 22); c.closePath();
      c.lineJoin = "round"; c.strokeStyle = "#fff"; c.lineWidth = 7; c.stroke();
      c.fillStyle = color; c.fill();
    } else if (what === "pin" || what === "heart") {
      canvas.width = 52; canvas.height = 64;
      c.beginPath(); c.arc(26, 25, 21, Math.PI * 0.8, Math.PI * 0.2); c.lineTo(26, 61); c.closePath();
      c.fillStyle = color; c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 4; c.lineJoin = "round"; c.stroke();
      c.fillStyle = "#fff";
      if (what === "pin") { c.beginPath(); c.arc(26, 24, 8, 0, 7); c.fill(); } else { c.translate(12, 13); c.scale(1.17, 1.17); c.fill(new Path2D("M12 20.5l-1.3-1.2C5.9 15 3 12.3 3 8.9 3 6.2 5.1 4.1 7.8 4.1c1.6 0 3.1.7 4.2 1.9 1.1-1.2 2.6-1.9 4.2-1.9 2.7 0 4.8 2.1 4.8 4.8 0 3.4-2.9 6.1-7.7 10.4z")); }
    } else if (what === "goal") {
      c.font = `700 26px ${FONT}`;
      canvas.width = Math.ceil(c.measureText(text).width) + 28; canvas.height = 72;
      const x = canvas.width / 2;
      c.beginPath(); c.roundRect(3, 3, canvas.width - 6, 44, 12); c.moveTo(x - 11, 46); c.lineTo(x, 68); c.lineTo(x + 11, 46);
      c.strokeStyle = "#fff"; c.lineWidth = 6; c.lineJoin = "round"; c.stroke(); c.fillStyle = color; c.fill();
      c.font = `700 26px ${FONT}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff"; c.fillText(text, x, 26);
    } else if (what === "side") {
      const { name, blaze } = sides[text], font = `600 23px ${FONT}`;
      c.font = font;
      canvas.width = Math.ceil(c.measureText(name).width) + 14; canvas.height = 78;
      c.font = font; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
      // Above the line, not on it. On a dark map the words are light and what is around them is dark.
      c.strokeStyle = color === "dark" ? "#071517" : "#fff"; c.lineWidth = 7; c.strokeText(name, canvas.width / 2, 15);
      c.fillStyle = paint(blaze)?.ink ?? "#455a59"; c.fillText(name, canvas.width / 2, 15);
      if (color === "dark") { c.fillStyle = "#ffffff8c"; c.fillText(name, canvas.width / 2, 15); }
    } else {
      // Half miles are lighter than whole ones.
      const half = text.includes("."), font = `${half ? 500 : 700} 22px ${FONT}`;
      c.font = font;
      canvas.width = Math.ceil(c.measureText(text).width) + 16; canvas.height = what === "post" ? 60 : 32;
      if (what === "post") for (const [style, width] of [["#fff", 8], [color, 4]]) { c.strokeStyle = style; c.lineWidth = width; c.beginPath(); c.moveTo(canvas.width / 2, 28); c.lineTo(canvas.width / 2, 60); c.stroke(); }
      c.beginPath(); c.roundRect(2, 2, canvas.width - 4, 28, 8);
      c.fillStyle = "#f2f5f4"; c.fill();
      c.strokeStyle = color; c.lineWidth = half ? 2 : 4; c.stroke();
      c.font = font; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#0c2b2e";
      c.fillText(text, canvas.width / 2, 17);
    }
    map.addImage(id, c.getImageData(0, 0, canvas.width, canvas.height), { pixelRatio: 2 });
  });
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }));
  const scale = new maplibregl.ScaleControl({ unit: "imperial" });
  map.addControl(scale, "bottom-right");

  // Names are HTML labels, so the map needs no outside font server.
  function nameTag(t, name, spots, ids) {
    const el = document.createElement("div");
    el.textContent = name;
    el.className = "name";
    return { trail: t, name, ids, el, spots, marker: new maplibregl.Marker({ element: el, anchor: "bottom", offset: [0, -6] }).setLngLat(spots[0]), on: false };
  }
  const longest = (t) => t.lines.reduce((a, b) => (b.length > a.length ? b : a));
  const along = (line, share) => line[Math.floor((line.length - 1) * share)];
  // The middle of the trail is the best place for its name. The others are for when something is in the way there.
  const labels = trails.map((t) => nameTag(t, t.name, Array.from({ length: 19 }, (_, i) => along(longest(t), 0.5 + (i % 2 ? 0.05 : -0.05) * Math.ceil(i / 2))), [t.id]));
  // One name for the whole of a long trail, in its middle section if there is room there. A tap on it chooses all of it.
  const tags = new Map([...wholes].map(([name, some]) => {
    const middle = (some.length - 1) / 2, near = some.map((t, i) => [Math.abs(i - middle), t]).sort((a, b) => a[0] - b[0]).map(([, t]) => t);
    const tag = nameTag(near[0], name, near.flatMap((t) => [0.5, 0.25, 0.75].map((share) => along(longest(t), share))), some.map((t) => t.id));
    tag.el.classList.add("all");
    tag.el.addEventListener("click", (e) => { e.stopPropagation(); selectWhole(name); });
    return [name, tag];
  }));
  const national = Object.keys(window.sections.NATIONAL).flatMap((name) => tags.get(name) ?? []);
  const every_name = [...labels, ...tags.values()];

  const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  // The parts of the screen that mile markers take up.
  function markerBoxes() {
    const { apart, posts } = spacing(), view = map.getBounds();
    if (!apart || !$("miles").checked) return [];
    return trails.filter(({ id }) => state.shown.has(id)).flatMap(({ id }) => {
      const route = page.routeOf(id), up = posts || id === state.selected ? 22 : 0;
      const spots = Array.from({ length: Math.floor(route.miles / apart) }, (_, i) => spotAt(route, (i + 1) * apart)).filter((spot) => view.contains(spot));
      return spots.map((spot) => { const { x, y } = map.project(spot); return [x - 14, y - up - 8, x + 14, y - up + 8]; });
    });
  }
  function placeLabels() {
    const taken = [], markers = markerBoxes();
    // Only what is on the screen or up to a screen away from it. The map moves every name on the page with each picture that it draws.
    const [[west, south], [east, north]] = map.getBounds().toArray(), wide = east - west, high = north - south;
    const close = ([x, y]) => x > west - wide && x < east + wide && y > south - high && y < north + high;
    // A chosen long trail has its one name from far, and the names of its sections closer in.
    const out = far(), chosen = tags.get(state.whole), wanted = state.quiz ? [] : out ? national : !chosen ? labels : map.getZoom() < 7 ? [chosen] : labels.filter(({ trail }) => chosen.ids.includes(trail.id));
    for (const label of every_name) if (label.on && !wanted.includes(label)) { label.marker.remove(); label.on = false; }
    const order = [...wanted].sort((a, b) => (b.trail.id === state.selected) - (a.trail.id === state.selected) || (out ? b.ids.length - a.ids.length : b.trail.mapped - a.trail.mapped));
    for (const label of order) {
      const { name, ids, el, marker, spots } = label;
      const places = !$("names").checked || !ids.some((id) => state.shown.has(id)) ? [] : spots.filter(close).map((spot) => {
        const p = map.project(spot), w = name.length * 3.8;
        return { spot, box: [p.x - w, p.y - 26, p.x + w, p.y - 5] };
      }).filter(({ box }) => !taken.some((other) => overlap(box, other)));
      const best = places.find(({ box }) => !markers.some((other) => overlap(box, other))) ?? places[0];
      if (best) { taken.push(best.box); marker.setLngLat(best.spot); }
      el.style.visibility = best ? "visible" : "hidden";
      if (Boolean(best) !== label.on) { if (best) marker.addTo(map); else marker.remove(); label.on = Boolean(best); }
    }
  }
  map.on("moveend", () => { if (!flight.playing && !hooks.turning()) placeLabels(); lookCloser(); });
  const showHint = () => {
    const zoom = map.getZoom();
    $("zoom-hint").hidden = zoom >= 12;
    $("zoom-hint").textContent = zoom < DOTS_FROM ? "Zoom in to see these." : "Zoom in more for the smallest streams.";
    if ($("miles-hint").textContent !== spacing().text) spaceMarkers();
    if (dressed !== null && (dressed !== blazed() || distant !== far())) redraw();
  };
  let distant = null; // whether the map now shows the national scenic trails only by name
  let dressed = null; // whether the map now shows the trails in their blazes
  map.on("zoom", showHint);
  // Decided here, not by zoom steps in the map's style, because in 3D those differ from one map tile to the next.
  function spaceMarkers() {
    const { apart, posts, text } = spacing(), chosen = ["==", ["get", "id"], state.selected ?? ""], show = $("miles").checked && apart && !state.quiz;
    $("miles-hint").textContent = text;
    if (!ready) return;
    for (const [id, which] of [["miles", ["all", ["in", ["get", "id"], ["literal", [...state.shown]]], ["!", chosen]]], ["chosen-miles", chosen]]) {
      if (show) map.setFilter(id, ["all", which, every(apart)]);
      map.setLayoutProperty(id, "visibility", show ? "visible" : "none");
    }
    for (const [name, value] of [["icon-image", ["concat", posts ? "post " : "mile ", ["get", blazed() ? "ink" : "own"], " ", ["get", "mile"]]], ["icon-anchor", posts ? "bottom" : "center"], ["icon-allow-overlap", Boolean(posts)]]) map.setLayoutProperty("miles", name, value);
    map.setPaintProperty("miles", "icon-opacity", state.selected ? 0.7 : 1);
  }
  showHint();

  // ---------- light and dark ----------
  // The parts of the look that belong to the map. The rest is in style.css.
  const LOOKS = {
    light: { ground: "#dfe8e5", shadow: "#3d5654", shine: "#ffffff", state: "#274345", edge: "#ffffff", plain: "#7f9492", faint: "#566c6a", rim: { dark: "#2f4648", light: "#ffffff" }, topo: 1, sky: { "sky-color": "#8fbbe0", "horizon-color": "#e8eef0", "fog-color": "#e8eef0" } },
    dark: { ground: "#18302f", shadow: "#040d0e", shine: "#4a6866", state: "#a6bab8", edge: "#3a5654", plain: "#8ca19f", faint: "#8ca19f", rim: { dark: "#081315", light: "#c0d0ce" }, topo: 0.72, sky: { "sky-color": "#0f1a26", "horizon-color": "#2c3a42", "fog-color": "#2c3a42" } },
  };
  const look = () => LOOKS[document.documentElement.dataset.look];
  function paintLook() {
    if (!ready) return;
    const { ground, shadow, shine, state: line, topo, sky } = look(), dark = topo < 1;
    map.setPaintProperty("ground", "background-color", ground);
    map.setPaintProperty("shade", "hillshade-shadow-color", shadow);
    map.setPaintProperty("shade", "hillshade-highlight-color", shine);
    for (const id of ["state", "states"]) map.setPaintProperty(id, "line-color", line);
    map.setPaintProperty("topo", "raster-brightness-max", topo);
    // The roads come as a picture with black names. On dark ground, turn it into its negative and put the colors back.
    const negative = dark && !$("satellite").checked && !$("topo").checked;
    for (const [name, value] of [["raster-brightness-min", negative ? 1 : 0], ["raster-brightness-max", negative ? 0 : 1], ["raster-hue-rotate", negative ? 180 : 0]]) map.setPaintProperty("roads", name, value);
    map.setSky({ ...sky, "fog-ground-blend": 0.7 });
  }
  function setLook(name) {
    document.documentElement.dataset.look = name;
    $("dark").checked = name === "dark";
    paintLook(); redraw();
  }

  // ---------- drawing state ----------
  let openPoint = null, openSide = null;
  const swatches = new Map(); // the bits of color in the list of trails
  const pointPopup = new maplibregl.Popup({ className: "point", maxWidth: "290px", offset: 12, closeOnClick: false, focusAfterOpen: false });
  // The keyboard goes on inside of it. The browser must not scroll there, because the map itself is on its way.
  pointPopup.on("open", () => [...pointPopup.getElement().querySelectorAll("a[href], button")].find((e) => e.offsetParent)?.focus({ preventScroll: true }));
  const pickOut = (s) => map.getSource("picked")?.setData(collection(s && [shape("MultiLineString", s.lines)]));
  const closePopup = () => { pointPopup.remove(); pickOut(); };
  pointPopup.on("close", () => { openPoint = openSide = null; pickOut(); });
  function redraw() {
    if (!ready) return;
    dressed = blazed();
    distant = far();
    const { edge, plain, faint, rim } = look(), one = state.selected, shown = ["in", ["get", "id"], ["literal", [...state.shown]]], chosen = ["==", ["get", "id"], one ?? ""];
    const set = (id, looks) => { for (const [name, value] of Object.entries(looks)) map.setPaintProperty(id, name, value); };
    for (const id of ["halo", "casing", "line", "hit", "roadwalks"]) map.setFilter(id, shown);
    const second = ["!=", ["get", "second"], ""];
    map.setFilter("bands", ["all", shown, dressed, second]);
    // Where two trails share a path, the chosen one is on top.
    for (const id of ["halo", "casing", "line", "bands"]) map.setLayoutProperty(id, "line-sort-key", ["case", chosen, 1, 0]);
    // The chosen trail is the widest, unless only a stretch of it is picked out. The others turn pale, not see-through:
    // a see-through line has dark spots where it meets itself.
    const heavy = state.stretch ? 3 : 6, others = one ? 2.5 : dressed ? 4.5 : 3, fade = (color, mine) => (one ? ["case", mine, color, ["interpolate", ["linear"], 0.5, 0, ["to-color", edge], 1, color]] : color);
    const wide = (more, less) => ["case", chosen, heavy + more, others + less], bold = dressed && !one;
    set("halo", { "line-width": wide(7, 5.5), "line-opacity": dressed ? ["case", chosen, 1, one ? 0 : 1] : 0 });
    set("casing", { "line-width": wide(3, bold ? 2.5 : 2), "line-color": ["case", chosen, DARK, one ? edge : bold ? DARK : "#fff"] });
    set("line", { "line-width": wide(0, 0), "line-color": fade(["to-color", ["get", dressed ? "line" : "own"]], chosen) });
    set("bands", { "line-width": wide(0, 0), "line-color": fade(["to-color", ["get", "second"]], chosen) });
    // Far out the national scenic trails stand out, and a chosen long trail does anywhere: each in its one color, on top of the
    // thin gray lines of the rest.
    const members = state.quiz ? state.quiz.members : wholes.get(state.whole), drawn = state.quiz?.members ? [state.quiz.name].filter((name) => routes[name]) : state.whole ? [state.whole].filter((name) => routes[name]) : distant ? Object.keys(routes).filter((name) => wholes.get(name)?.some((t) => state.shown.has(t.id))) : [];
    for (const id of ["national-casing", "national", "national-hit"]) {
      map.setLayoutProperty(id, "visibility", drawn.length ? "visible" : "none");
      map.setFilter(id, ["in", ["get", "name"], ["literal", drawn]]);
    }
    map.setPaintProperty("national-casing", "line-color", "#fff");
    map.setPaintProperty("quiz-casing", "line-color", "#fff");
    if (distant || members) {
      const big = members ? ["in", ["get", "id"], ["literal", members.map((t) => t.id)]] : ["get", "national"];
      for (const id of ["halo", "casing", "line", "bands"]) map.setLayoutProperty(id, "line-sort-key", ["case", big, 1, 0]);
      set("casing", { "line-width": ["case", big, 5.5, 0] });
      set("line", { "line-width": ["case", big, 3.5, 1.2], "line-color": ["case", big, ["to-color", ["get", "own"]], ["to-color", faint]] }); // the rest, in gray
    }
    set("roadwalks", { "line-color": dressed ? ["case", ["get", "pale"], DARK, "#fff"] : "#fff" });
    // Side trails of the trails that are shown. The ones that do not belong to the chosen trail are pale as well.
    const near = state.shown.size === trails.length || ["any", ...[...state.shown].map((id) => ["in", `|${id}|`, ["get", "of"]])], mine = ["in", `|${one}|`, ["get", "of"]], known = ["has", "line"];
    const seen = dressed && $("sides").checked;
    for (const [id, which] of [["sides-rim", known], ["sides", known], ["sides-bands", ["all", known, second]], ["sides-plain", ["!", known]], ["sides-hit", true], ["side-names", one ? mine : true]]) {
      map.setFilter(id, ["all", near, which]);
      map.setLayoutProperty(id, "visibility", seen && !(id === "side-names" && (!$("names").checked || flight.playing || state.quiz)) ? "visible" : "none");
    }
    set("sides-rim", { "line-color": fade(["case", ["to-boolean", ["get", "pale"]], ["to-color", rim.dark], ["to-color", rim.light]], mine) });
    set("sides", { "line-color": fade(["to-color", ["get", "line"]], mine) });
    set("sides-bands", { "line-color": fade(["to-color", ["get", "second"]], mine) });
    set("sides-plain", { "line-color": fade(["to-color", plain], mine) });
    map.setLayoutProperty("side-names", "icon-image", ["concat", "side ", document.documentElement.dataset.look, " ", ["get", "i"]]);
    for (const { trail, el } of every_name) el.style.setProperty("--trail", dressed ? trail.paint.ink : trail.color);
    for (const [el, t] of swatches) el.style.background = dressed ? t.paint.line : t.color;
    drawKey();
    map.setPaintProperty("roadwalks", "line-width", ["case", chosen, 2, 1.3]);
    spaceMarkers();
    placeLabels();
    drawPoints();
  }

  // What the lines on the map mean, with the chosen trail as the example.
  function drawKey() {
    const t = byId.get(state.selected);
    $("lines").hidden = !dressed;
    $("lines-hint").hidden = dressed;
    const road = document.querySelector(".sample").style;
    road.setProperty("--own", t?.paint.line ?? "var(--fill)");
    road.setProperty("--dash", t?.paint.pale ? DARK : "#fff");
    $("lines-main").replaceChildren(swatch(t?.blaze ?? "orange", true), h("span", "Main trail"));
  }

  function drawPoints() {
    map.getSource("points")?.setData(pointData());
    if (openPoint && !visible(openPoint)) pointPopup.remove();
  }

  // A marker at every half mile of every trail, counted the way each one is being walked.
  function drawMiles() {
    if (!ready) return;
    map.getSource("miles").setData(collection(trails.flatMap(({ id, color, paint: { ink } }) => {
      const route = page.routeOf(id);
      return Array.from({ length: Math.floor(route.miles * 2) }, (_, i) => shape("Point", spotAt(route, (i + 1) / 2), { id, mile: (i + 1) / 2, own: color, ink }));
    })));
  }

  // Where the chosen trail starts and ends, which way it goes, and the place the chart is pointing at.
  const flag = (text) => { const el = document.createElement("div"); el.className = "flag"; el.textContent = text; return new maplibregl.Marker({ element: el, anchor: "left", offset: [10, 0] }); };
  const dot = document.createElement("div");
  dot.className = "here";
  const here = new maplibregl.Marker({ element: dot });
  let flags = [];
  function drawChosen() {
    flags.forEach((f) => f.remove());
    flags = [];
    if (!ready) return;
    const t = byId.get(state.selected), route = t && page.routeOf(t.id);
    map.getSource("way").setData(collection(t && [shape("MultiLineString", route.legs.map((leg) => leg.line))]));
    map.getSource("section").setData(collection(state.stretch ? [shape("MultiLineString", state.stretch, t.paint)] : []));
    if (!t || flight.playing) return;
    const ends = [0, route.miles].map((mile) => spotAt(route, mile)), loop = Math.hypot(ends[0][0] - ends[1][0], ends[0][1] - ends[1][1]) < 0.001;
    flags = (loop ? [["Start and end", ends[0]]] : [["Start", ends[0]], ["End", ends[1]]]).map(([text, spot]) => flag(text).setLngLat(spot).addTo(map));
  }

  function boundsOf(lines) {
    const spots = lines.flat(), xs = spots.map((p) => p[0]), ys = spots.map((p) => p[1]);
    return [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
  }
  const around = (some) => (some.length ? boundsOf([some.flatMap((t) => t.bounds)]) : null); // some trails, or none

  // Room for the layer box beside the trail, or for the sheet that covers the lower part of a phone's screen.
  // hooks.cover() says how much of each edge is covered.
  const padding = () => (state.quiz ? (phone.matches ? { top: 20, bottom: $("quiz").offsetHeight + 16, left: 24, right: 24 } : { top: 60, bottom: 40, left: 60, right: $("quiz").offsetWidth + 30 }) : phone.matches ? { top: 78, bottom: hooks.cover().bottom + 24, left: hooks.cover().left + 30, right: 50 } : { top: 60, bottom: 40, left: (state.is3d ? 246 : 60) + (listOpen ? 0 : listButton + 10), right: $("settings").hidden ? 130 : 320 });
  // In 3D the map library holds on to the height that the middle of the map had when a move began. If the ground there
  // loads later, the place we went to would be far too high on the screen. An empty move that is told to keep the camera
  // where it is makes the library let go. If the ground came in at the very end of the move, that takes a real one.
  let corrected = false;
  map.on("moveend", (e) => {
    if (e.originalEvent || e.settled || !state.is3d || state.orbiting || flight.on || map.isMoving()) return;
    const center = map.getCenter();
    corrected = !corrected && Math.abs(map.queryTerrainElevation(center)) > 25 * $("height").value;
    if (corrected) map.easeTo({ center, duration: calm ? 0 : 300 }); else map.easeTo({ duration: 0, freezeElevation: true }, { settled: true });
  });
  const atRest = (what) => { if (map.isMoving()) map.once("moveend", () => atRest(what)); else what(); };
  const cameraFor = (bounds, beside = 0) => map.cameraForBounds(bounds, { padding: { ...padding(), right: padding().right + beside }, maxZoom: 14 });
  function moveTo(bounds, beside) {
    stopOrbit();
    hooks.letGo();
    map.easeTo({ ...cameraFor(bounds, beside), pitch: state.is3d ? 62 : 0, bearing: state.is3d ? map.getBearing() || -20 : 0, duration: calm ? 0 : 1400 });
  }
  function goTo(spot, zoom = 12, lower = 0) {
    stopOrbit();
    hooks.letGo();
    flight.pause();
    const { top, bottom, left, right } = padding();
    map.easeTo({ center: spot, zoom: Math.max(map.getZoom(), zoom), offset: [(left - right) / 2, (top - bottom) / 2 + lower], duration: calm ? 0 : 900 });
  }

  function set3d(on) {
    flight.end();
    showTerrain(on);
    moveTo(state.stretch ? boundsOf(state.stretch) : state.selected ? byId.get(state.selected).bounds : overview());
  }
  function showTerrain(on) {
    state.is3d = on;
    $("mode").setAttribute("aria-pressed", on);
    $("mode").textContent = on ? "Back to flat map" : "3D view";
    $("controls-3d").hidden = !on;
    map.setTerrain(on ? { source: "dem", exaggeration: Number($("height").value) } : null);
  }

  function stopOrbit() {
    state.orbiting = false;
    $("orbit").setAttribute("aria-pressed", "false");
    $("orbit").textContent = "Circle around";
  }
  function orbit(last) {
    requestAnimationFrame((now) => {
      if (!state.orbiting) return;
      map.setBearing(map.getBearing() + Math.min(now - last, 100) * 0.008);
      orbit(now);
    });
  }

  // ---------- flyover ----------
  // How much higher than in reality the hills are. A flight has a height of its own, and both keep what someone chooses.
  const lifts = { view: 2.5, flight: 2.5 };
  function setLift(v) {
    $("height").value = v;
    $("height-out").textContent = `${v}×`;
    if (state.is3d) map.setTerrain({ source: "dem", exaggeration: v });
  }
  // The main things to know about the trail. Each one shows when the flight gets there.
  const SIGNS = Object.fromEntries(Object.entries({
    climb: { color: "#b3261e", path: "M12 5l6 6.5h-3.7V19H9.7v-7.5H6z" },
    dry: { color: "#b45309", path: POINTS.water.path },
    road: { color: "#55606a", path: "M10.3 5.5h3.4l2.8 13h-3.3l-.3-3h-1.8l-.3 3H7.5z" },
  }).map(([id, look]) => [id, drawIcon(look).toDataURL()]));
  let coming = [], called = "";
  function callOut(mile) {
    const now = mile === null ? [] : window.highlights.at(coming, mile, flight.rate), key = now.map((one) => coming.indexOf(one)).join();
    if (key === called) return;
    called = key;
    $("callouts").replaceChildren(...now.map((one) => {
      const [title, more] = window.highlights.words(one), { el } = window;
      return el("div", {}, el("img", { src: SIGNS[one.kind] ?? ICONS[iconOf(one.p)].icon, alt: "" }), el("span", {}, el("b", {}, title), el("small", {}, more)));
    }));
  }
  let before = null; // how things were, to put them back when the flight is over
  const spot = document.createElement("div");
  spot.id = "flight-spot";
  spot.className = "here";
  const flight = window.flyover({
    map, calm, lift: () => Number($("height").value), cover: () => (phone.matches ? $("flight").offsetHeight : 0), onPlay: lighten,
    onMove(mile, tell, crossing) {
      const route = page.routeOf(state.selected), { x, y } = map.project(spotAt(route, mile));
      spot.style.transform = `translate(${x}px, ${y}px)`;
      if (!tell) return;
      page.follow(mile);
      callOut(crossing ? null : mile);
      $("flight-text").textContent = crossing ? "Skipping: not on this map" : `Mile ${mile.toFixed(1)}, ${Math.round(heightAt(route, mile)).toLocaleString("en-US")} ft`;
    },
    onEnd() {
      document.body.classList.remove("flying");
      callOut(null);
      placeChart();
      setLift(lifts.view);
      spot.remove();
      page.hover(null);
      showTerrain(before.is3d);
      if (before.bare && $("satellite").checked) $("satellite").click();
      if (before.sheet) setPanel(true);
      before = null;
      moveTo(state.stretch ? boundsOf(state.stretch) : byId.get(state.selected).bounds);
      $("fly")?.focus({ preventScroll: true });
    },
  });
  new ResizeObserver(() => document.body.style.setProperty("--flight", `${$("flight").offsetHeight}px`)).observe($("flight"));
  // In 3D, the scale bar and the names slow the camera down a lot: for each one the map has to find out, over and
  // over, how far away the ground is and whether a hill hides it. So they are only there while the flight is paused.
  function lighten(on) {
    if (on === !map.hasControl(scale)) return;
    if (on) map.removeControl(scale); else map.addControl(scale, "bottom-right");
    for (const marker of flags) if (on) marker.remove(); else marker.addTo(map);
    if (on) for (const label of every_name) { label.marker.remove(); label.on = false; } // placeLabels puts back the ones that fit
    map.setLayoutProperty("side-names", "visibility", !on && $("sides").checked && $("names").checked ? "visible" : "none");
    if (!on) { drawChosen(); placeLabels(); }
  }
  function fly(from, to) {
    stopOrbit(); hooks.letGo(); popup.remove(); closePopup();
    before ??= { is3d: state.is3d, sheet: phone.matches, bare: !$("satellite").checked && !$("topo").checked };
    setLift(lifts.flight);
    if (!state.is3d) showTerrain(true);
    if (before.bare && !flight.on) $("satellite").click();
    map.getCanvasContainer().append(spot);
    if (phone.matches) setPanel(false);
    document.body.classList.add("flying");
    placeChart();
    callOut(null);
    flight.start(page.routeOf(state.selected), from, to);
    coming = page.highlights(flight.pace);
  }

  // ---------- trail list and trail page ----------
  // The most popular trail comes first. A trail without a number goes last: data/popularity.js and data/people.js.
  const { readers, estimated } = window.ask, ranked = [...trails].sort((a, b) => (readers(b.id) ?? -1) - (readers(a.id) ?? -1));
  const popularity = ({ id }) => window.ask.facts().get(id).popular?.toFixed(1) ?? null;
  const popularFrom = ({ id }) => (estimated(id) ? "estimated from how many people recorded plants and animals along it on iNaturalist" : "for how many people read about it on Wikipedia");
  // What hikers gave a trail, once enough of them have rated it. Until then, how popular it is, if that is known. Both are stars in a
  // box, which is filled if they are from hikers, and dashed if they are an estimate.
  function rating(trail) {
    const { el } = window, one = window.reviews.of(trail.id), popular = popularity(trail);
    if (one?.enough) return el("small", { className: "rank", title: `${one.average} of 5, from ${one.from}` }, el.score(one.average, "rated"));
    return popular ? el("small", { className: "rank", title: `${popular} of 5, ${popularFrom(trail)}` }, el.score(popular, estimated(trail.id) ? "guess" : "")) : "";
  }
  // What someone has chosen in the filters: filters.js. `home` is the state that the map opens on. It is no filter:
  // the list has all the trails, and only the view starts there.
  let choice = window.filters.fresh(), home = lately;
  const overview = () => around(choice.state ? listed() : trails.filter((t) => isIn(t, home))) ?? HOME;
  const mine = () => ({ walked: new Set(trips.completed().map((trip) => trip.trail)), favorites: new Set(trips.favorites().trails), rated: (id) => { const one = window.reviews.of(id); return one?.enough ? Number(one.average) : null; } });
  const listed = () => { const me = mine(); return ranked.filter((t) => window.filters.passes(choice, t.id, me)); };
  // Trails that leave the list leave the map as well, and those that come back to it show again.
  let sifted = new Set(trails);
  function sift() {
    const now = new Set(listed());
    for (const t of trails) if (!now.has(t)) { if (t.id !== state.selected) state.shown.delete(t.id); } else if (!sifted.has(t)) state.shown.add(t.id);
    sifted = now;
  }
  const heart = ({ id, name }) => window.el.heart(name, () => trips.likesTrail(id), (yes) => trips.likeTrail(id, yes));
  // The search box takes questions too: ask.js. While there is one, the map shows only the trails that answer it. `unticked` has
  // what someone had taken off the map before that.
  function answers() {
    const found = window.ask.answer($("search").value, listed().map((t) => t.id), mine());
    if (!choice.sort) return found;
    const order = window.filters.sort(choice, found.rows.map(({ id }) => id));
    return { ...found, rows: [...found.rows].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)) };
  }
  let unticked = null, answered = "";
  function search() {
    const { asked, rows } = answers(), before = [...state.shown].sort().join(), now = asked ? rows.map(({ id }) => id).join() : "";
    if (now && now === answered) return drawList(); // the same trails as before, so what someone has unticked since then stays off
    answered = now;
    if (asked) {
      unticked ??= new Set(listed().filter(({ id }) => !state.shown.has(id)).map(({ id }) => id));
      state.shown = new Set(rows.map(({ id }) => id));
    } else if (unticked) {
      state.shown = new Set(listed().map(({ id }) => id).filter((id) => !unticked.has(id)));
      unticked = null;
    }
    if (state.selected) state.shown.add(state.selected);
    drawList();
    if ([...state.shown].sort().join() !== before) redraw();
  }
  function drawAnswer({ asked, close, wishes, unknown, unrated, rows }) {
    const say = [];
    if (asked) say.push(window.el("b", {}, close ? "No trail has all of that. These miss one thing." : count(rows.length, "trail")), ` ${wishes.join(" · ")}`);
    if (unknown.length) say.push(window.el("span", {}, `The map does not know about: ${unknown.join(", ")}.${unknown.some((word) => /near|here|home|close/.test(word)) ? " Name a town instead, such as “near Scranton”." : ""}`));
    if (unrated) say.push(window.el("span", {}, "Trails that nobody has rated are left out."));
    $("answer").replaceChildren(...say);
    $("answer").hidden = !say.length;
  }
  const count = (n, what) => `${n} ${what}${n === 1 ? "" : "s"}`;
  // The empty box shows what it can be asked, one example after another. It stands still for someone who is about to type, or who
  // has asked their device for less movement.
  function showExamples() {
    const box = $("search"), still = matchMedia("(prefers-reduced-motion: reduce)");
    let next = 0;
    const show = () => { box.placeholder = `Try “${window.ask.EXAMPLES[next++ % window.ask.EXAMPLES.length]}”`; box.classList.remove("fading"); };
    show();
    setInterval(() => {
      if (box.value || document.activeElement === box || document.hidden || still.matches) return;
      box.classList.add("fading");
      setTimeout(show, 300);
    }, 4000);
  }
  // One line for a trail in the list. Under the line of its whole trail, it goes by the name of the section.
  // One trail lit up on the map, or none.
  const lightUp = (t) => map.getSource("over")?.setData(collection(t && [shape("MultiLineString", t.lines)]));

  function trailRow(t, told, walked, name = t.name) {
    const li = document.createElement("li");
    li.className = t.id === state.selected ? "active" : "";
    li.innerHTML = '<label class="tick"><input type="checkbox"></label><button class="open"><b><i></i><span></span></b><small class="mi"></small><small class="where"></small></button>';
    const box = li.querySelector("input");
    box.checked = state.shown.has(t.id);
    box.setAttribute("aria-label", `Show ${t.name}`);
    box.addEventListener("change", () => {
      if (box.checked) state.shown.add(t.id); else state.shown.delete(t.id);
      if (!box.checked && state.selected === t.id) return select(null);
      redraw(); tickWholes();
    });
    swatches.set(li.querySelector("i"), t);
    li.querySelector("i").style.background = dressed ? t.paint.line : t.color;
    li.querySelector("b span").textContent = name;
    li.querySelector(".mi").textContent = `${milesOf(t)} mi`;
    li.querySelector(".where").textContent = t.where;
    li.querySelector(".where").after(rating(t));
    const { why, misses } = told.get(t.id), { inner, miles } = window.ask.facts().get(t.id);
    // The list has the miles of all its paths, and the filter goes by the loop.
    if (inner && !why.length && (choice.low || choice.high < window.filters.STOPS.length - 1)) why.push(`The loop on the map is ${Math.round(miles * 10) / 10} miles`);
    if (why.length) li.querySelector(".open").append(window.el("small", { className: "why" }, why.join(" · ")));
    if (misses.length) li.querySelector(".open").append(window.el("small", { className: "why" }, `Misses: ${misses.join(", ")}`));
    if (walked.has(t.id)) li.querySelector(".open").append(window.el("small", { className: "walked" }, "✓ Walked"));
    li.querySelector(".open").addEventListener("click", () => select(t.id, true));
    li.append(heart(t));
    return li;
  }
  const milesOf = (t) => t.miles.match(/^[\d.]+\+?( to \d+)?/)[0];

  // ---------- long trails ----------
  // sections.js says which trails are sections of one. `unfolded` keeps which of them someone has opened or closed.
  const { sections } = window, unfolded = new Map(), wholeTicks = new Map();
  const sizes = new Map();
  for (const t of trails) { const name = sections.whole(t); if (name) sizes.set(name, (sizes.get(name) ?? 0) + 1); }
  // The box of a whole trail is ticked if all its sections are on the map, and half ticked if some are.
  function tickWholes() {
    for (const [box, some] of wholeTicks) {
      const on = some.filter((t) => state.shown.has(t.id)).length;
      box.checked = on === some.length;
      box.indeterminate = on > 0 && on < some.length;
    }
  }
  // The line of a whole trail. The lines of its sections are only made while it is open, which keeps the list quick.
  function wholeRow(name, some, told, walked) {
    const { el } = window, lead = some[0], all = sizes.get(name);
    const open = unfolded.get(name) ?? (Boolean($("search").value.trim()) || some.some((t) => t.id === state.selected));
    const box = el("input", { type: "checkbox", ariaLabel: `Show all of the ${name}` });
    box.addEventListener("change", () => {
      for (const t of some) if (box.checked) state.shown.add(t.id); else state.shown.delete(t.id);
      if (!box.checked && some.some((t) => t.id === state.selected)) return select(null);
      redraw(); drawList();
    });
    wholeTicks.set(box, some);
    const color = el("i");
    swatches.set(color, lead);
    color.style.background = dressed ? lead.paint.line : lead.color;
    const sum = Math.round(some.reduce((total, t) => total + parseFloat(milesOf(t)), 0)).toLocaleString("en-US");
    const popular = Math.max(...some.map((t) => Number(popularity(t) ?? 0))), most = some.find((t) => Number(popularity(t) ?? 0) === popular);
    const done = some.filter((t) => walked.has(t.id)).length;
    // Its line chooses the whole trail, and the arrow opens it.
    const chosen = state.whole === name, line = el.button("", () => (chosen ? clearWhole() : selectWhole(name)), "all");
    line.setAttribute("aria-pressed", chosen);
    const fold = el.button("", () => unfold(fold, name), "fold");
    fold.setAttribute("aria-expanded", open);
    fold.setAttribute("aria-label", `Sections of the ${name}`);
    line.append(el("b", {}, color, el("span", {}, name)), el("small", { className: "mi" }, `${sum} mi`),
      el("small", { className: "where" }, some.length < all ? `${some.length} of ${all} sections` : `${all} sections`),
      popular ? el("small", { className: "rank", title: `${popular.toFixed(1)} of 5, ${popularFrom(most)}` }, el.score(popular.toFixed(1), estimated(most.id) ? "guess" : "")) : "",
      done ? el("small", { className: "walked" }, `✓ ${done} walked`) : "");
    const parts = open && el("ul", { ariaLabel: `Sections of the ${name}` }, sections.order(some).map((t) => {
      const row = trailRow(t, told, walked, sections.part(t));
      // With a mouse or the keyboard. A finger has no way to be on a line without choosing it.
      row.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") lightUp(t); });
      row.addEventListener("pointerleave", () => lightUp());
      row.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) lightUp(t); });
      row.addEventListener("focusout", () => lightUp());
      return row;
    }));
    const row = el("li", { className: chosen ? "whole active" : "whole" }, el("div", { className: "head" }, el("label", { className: "tick" }, box), line, fold), parts);
    row.dataset.name = name;
    return row;
  }
  // Opens or closes a whole trail, with its sections sliding out or in.
  function unfold(fold, name) {
    const open = fold.getAttribute("aria-expanded") !== "true";
    unfolded.set(name, open);
    const slide = (parts, out) => {
      // No farther than the list is high, or the 26 sections of one trail would rush past.
      const tall = `${Math.min(parts.scrollHeight, $("list").clientHeight)}px`, ends = [{ height: "0px", opacity: 0 }, { height: tall, opacity: 1 }];
      parts.style.overflow = "hidden";
      return parts.animate(out ? ends : ends.reverse(), { duration: 220, easing: "ease-out", fill: out ? "none" : "forwards" });
    };
    const shown = () => [...$("list").querySelectorAll("li.whole")].find((li) => li.dataset.name === name)?.querySelector("ul");
    if (!open && !calm && shown()) {
      fold.setAttribute("aria-expanded", "false");
      slide(shown(), false).finished.then(drawList);
      return;
    }
    drawList();
    const parts = shown();
    if (open && !calm && parts) slide(parts, true).finished.then(() => { parts.style.overflow = ""; });
  }

  function drawList() {
    lightUp(); // a line that goes away does not say that the mouse left it
    const walked = new Set(trips.completed().map((trip) => trip.trail)), found = answers(), rows = found.rows.map(({ id }) => byId.get(id)), told = new Map(found.rows.map((row) => [row.id, row]));
    drawAnswer(found);
    drawFilters(rows.length);
    swatches.clear();
    wholeTicks.clear();
    // A whole trail stands where the first of its sections would. One section by itself is a trail like any other.
    const together = new Map();
    for (const t of rows) {
      const name = sections.whole(t), key = name && sizes.get(name) > 1 ? name : t;
      together.set(key, [...(together.get(key) ?? []), t]);
    }
    window.el.put($("list"), [...together].map(([name, some]) => (some.length > 1 ? wholeRow(name, some, told, walked) : trailRow(some[0], told, walked))));
    tickWholes();
    if (rows.length) return;
    const none = choice.on.has("own:heart") && !trips.favorites().trails.length, plain = !$("search").value.trim();
    $("list").replaceChildren(window.el("li", { className: "empty" },
      window.el("p", {}, none ? "You have no favorites yet. The heart beside a trail makes it one." : plain ? "No trail passes all of these filters." : found.asked ? "No trail has all of that. Try it with one wish less." : "No trail matches that search."),
      window.filters.active(choice).length > 0 && window.el.button("Reset all filters", reset, "link")));
  }
  window.reviews.watch(() => { if (choice.on.size) { sift(); redraw(); } drawList(); });
  let boxHeart = null; // the heart in the box about a place
  trips.watch((typing) => { if (typing) return; boxHeart?.draw(); if (choice.on.size) { sift(); redraw(); } search(); });

  const page = window.trailPage({
    points, sides, kinds: POINTS, levels: LEVELS, levelOf,
    backward: window.store.read("turned", []),
    saveBox: (id, part) => phone.matches && window.offline.box(id, part, page.turnMile),
    goalButton: (p, id) => hooks.goal(p, id),
    planButton: (id) => hooks.trip(id),
    ratings: (id) => window.reviews.box(id),
    icon: (p) => ICONS[iconOf(p)].icon,
    onPick: (id) => select(id, Boolean(id)),
    onSection: (lines) => { flight.end(); state.stretch = lines; redraw(); drawChosen(); moveTo(lines ? boundsOf(lines) : byId.get(state.selected).bounds); },
    onTurn(from, to) {
      const focus = document.activeElement;
      drawMiles(); drawChosen(); placeLabels();
      if (openPoint) showPoint(openPoint); else if (openSide) showSide(...openSide, pointPopup.options.anchor);
      focus.focus({ preventScroll: true });
      if (flight.on) { callOut(null); flight.turn(page.routeOf(state.selected), from, to); coming = page.highlights(flight.pace); }
      hooks.onTurn(state.selected);
    },
    onHover: (spot) => { if (flight.on) return; if (spot) here.setLngLat(spot).addTo(map); else here.remove(); },
    onGo: (spot, mile) => { if (flight.on) flight.seek(mile); else goTo(spot); },
    onFly: (from, to) => whenReady(() => fly(from, to)),
    // On a phone the point goes low in what is left of the map, so that there is room above it for what we say about it.
    onPoint: (p) => { turnOn(p); goTo(p.at, 14, phone.matches ? 90 : 0); showPoint(p); },
    onSide(s) {
      if (!$("sides").checked) $("sides").click();
      flight.pause();
      // A phone has no room for more than the trail, and the list has already told all about it.
      if (phone.matches) { closePopup(); pickOut(s); return moveTo(boundsOf(s.lines)); }
      // Elsewhere it says so beside the east end of the trail, or above or below that where the map ends too soon.
      const at = s.lines.flat().reduce((a, b) => (b[0] > a[0] ? b : a)), bounds = boundsOf(s.lines);
      showSide(s, at, "left");
      const { offsetWidth, offsetHeight } = pointPopup.getElement(), beside = offsetWidth - 40, { center, zoom } = cameraFor(bounds, beside);
      const [y, middle] = [at, center].map((spot) => maplibregl.MercatorCoordinate.fromLngLat(spot).y * 512 * 2 ** zoom), down = (y - middle) * (state.is3d ? 0.5 : 1);
      if (Math.abs(down) > ($("map").offsetHeight - offsetHeight) / 2 - 40) pointPopup.options.anchor = down > 0 ? "bottom-left" : "top-left";
      const mine = openSide;
      moveTo(bounds, beside);
      atRest(() => { if (openSide === mine) bringIn(); });
    },
  });

  // ---------- the details of the trails in other states ----------
  // join.js has only a rough line of them until someone opens one, comes close to it on the map, or has something of their own there.
  const meets = ([[west, south], [east, north]], [[a, b], [c, d]]) => a < east && c > west && b < north && d > south;
  const want = (some) => details.need(some.map(({ id }) => id)).then(() => $("getting").replaceChildren(), () => {
    if (state.selected && !details.has(state.selected)) $("getting").replaceChildren("The details of this trail are not on this device yet, and there is no connection to get them. ", window.el.button("Try again", () => select(state.selected), "link"));
  });
  function lookCloser() {
    if (map.getZoom() < DOTS_FROM) return;
    const view = map.getBounds().toArray();
    want(trails.filter((t) => state.shown.has(t.id) && !details.has(t.id) && meets(view, t.bounds)));
  }
  // Trips have goals and notes along a trail, and a favorite place is one of the places there.
  function wantMine() {
    const has = new Set([...trips.all(), ...window.offline.packs()].map(({ trail }) => trail)), spots = trips.favorites().places.map(({ at }) => [at.map((v) => v - 0.02), at.map((v) => v + 0.02)]);
    want(trails.filter((t) => !details.has(t.id) && (has.has(t.id) || spots.some((spot) => meets(spot, t.bounds)))));
  }
  details.watch((ids) => {
    for (const id of ids) byId.get(id).bounds = boundsOf(byId.get(id).lines);
    page.forget(ids);
    trips.morePlaces();
    if (ready) {
      map.getSource("trails").setData(trailData());
      map.getSource("sides").setData(sideData());
      drawRoads(); drawMiles();
      redraw();
    }
    if (ids.includes(state.selected)) { page.show(state.selected); drawChosen(); hooks.onSelect(state.selected); }
    hooks.onMore();
  });
  trips.watch((typing) => { if (!typing) wantMine(); });
  addEventListener("online", () => { if (state.selected) want([byId.get(state.selected)]); lookCloser(); wantMine(); });

  // A long trail as a whole: all of it on the map, and its line marked in the list. It has no page of its own.
  function selectWhole(name) {
    const some = wholes.get(name);
    if (!some || state.quiz) return;
    flight.end();
    if (state.selected) select(null);
    state.whole = name;
    for (const t of some) state.shown.add(t.id);
    if (phone.matches) setPanel(true);
    drawList(); redraw();
    $("list").querySelector("li.whole.active")?.scrollIntoView({ block: "nearest" });
    moveTo(around(some));
  }
  function clearWhole() {
    if (!state.whole) return;
    state.whole = null;
    drawList(); redraw();
  }

  // The quiz. null ends it. Otherwise trails are the ones to mark, fit are ones only to bring into view, and at is a place.
  let pickLine = null;
  function quizShow(what) {
    if (what && !state.quiz) { flight.end(); closePopup(); popup.remove(); state.whole = null; if (state.selected) select(null); }
    const some = what?.trails ?? [];
    for (const t of some) state.shown.add(t.id);
    state.quiz = what && { members: what.trails, name: some.length > 1 ? window.sections.whole(some[0]) : null };
    if (some.length) want(some);
    // Water, shelters and the like would only be in the way.
    whenReady(() => { for (const id of ["dots", "icons"]) map.setLayoutProperty(id, "visibility", what ? "none" : "visible"); });
    drawList(); redraw(); spaceMarkers();
    if (what?.at) { const [x, y] = what.at; moveTo([[x - 0.12, y - 0.09], [x + 0.12, y + 0.09]]); }
    else if (some.length || what?.fit) moveTo(around(some.length ? some : what.fit));
    else if (what) moveTo(overview()); // a question about no one trail
  }
  function quizLines(features, tap) {
    pickLine = tap ?? null;
    whenReady(() => map.getSource("quiz").setData(collection(features)));
  }
  map.on("click", "quiz-hit", (e) => pickLine?.(e.features[0].properties.i));

  function select(id, zoom = false) {
    if (id && state.quiz) return;
    if (id) { state.whole = null; want([byId.get(id)]); }
    if (id && phone.matches) setPanel(true);
    if (id !== state.selected) { flight.end(); state.stretch = null; here.remove(); closePopup(); }
    state.selected = id;
    if (id) state.shown.add(id); else sift();
    page.show(id);
    document.body.classList.toggle("has-trail", Boolean(id));
    $("browse").hidden = Boolean(id);
    setPanel(listOpen);
    drawList(); redraw(); drawChosen();
    hooks.onSelect(id);
    if (id && zoom) moveTo(byId.get(id).bounds);
  }

  let listOpen = true, sliding = null; // sliding ends the animation at once
  let listButton = 101; // how wide the button for the list is on the map: its words, and 14 pixels on each side
  function writeListButton() {
    const button = $("toggle-panel"), what = document.body.dataset.tab === "plan" ? "My trips" : state.selected ? "Trail details" : "Trail list", words = document.createRange();
    button.setAttribute("aria-expanded", listOpen);
    button.setAttribute("aria-label", listOpen ? `Hide ${what.toLowerCase()}` : what);
    button.textContent = listOpen ? "« Hide" : what;
    // The two blazes of the logo, as in icons/logo.svg. The name is not on the screen while the list is closed.
    if (!listOpen) button.insertAdjacentHTML("afterbegin", '<svg class="blazes" viewBox="4 4 42 102" aria-hidden="true"><path d="M16 58H26.5A1.5 1.5 0 0 1 28 59.5V104.5A1.5 1.5 0 0 1 26.5 106H5.5A1.5 1.5 0 0 1 4 104.5V70A12 12 0 0 1 16 58Z"/><path d="M23.5 4H44.5A1.5 1.5 0 0 1 46 5.5V40A12 12 0 0 1 34 52H23.5A1.5 1.5 0 0 1 22 50.5V5.5A1.5 1.5 0 0 1 23.5 4Z"/></svg>');
    words.selectNodeContents(button);
    const wide = words.getBoundingClientRect().width;
    if (listOpen || !wide) return; // a phone does not show the button
    listButton = Math.ceil(wide) + 28;
    document.body.style.setProperty("--list-button", `${listButton}px`);
  }
  phone.addEventListener("change", writeListButton);
  fonts.then(writeListButton); // its words are wider or narrower now
  function setPanel(open) {
    sliding?.();
    const slide = open !== listOpen && !phone.matches && !calm, { body } = document, panel = $("panel");
    listOpen = open;
    writeListButton();
    body.classList.toggle("list-closed", !open);
    // The map gets its new size in one step while the panel covers that part of it: before the panel slides out, or after
    // it slid in. What is on the map stays where it was on the screen.
    const fit = () => {
      const left = $("map").getBoundingClientRect().left;
      body.classList.toggle("no-panel", !open);
      map.resize();
      const moved = $("map").getBoundingClientRect().left - left;
      if (moved && !phone.matches && !flight.on && !map.isMoving()) map.panBy([moved / 2, 0], { duration: 0 });
      if (moved && ready) map.redraw();
    };
    if (!slide) fit();
    else {
      const how = { duration: 200, easing: "ease-out", fill: "both" }, box = $("layers"), from = box.getBoundingClientRect().left;
      if (!open) fit();
      body.classList.add("sliding");
      const away = { transform: "translateX(-100%)" }, here = { transform: "none" };
      const runs = [panel.animate(open ? [away, here] : [here, away], how),
        // The 3D button keeps its distance from the button for the list.
        box.animate(open ? [here, { transform: `translateX(${340 - listButton - 10}px)` }] : [{ transform: `translateX(${from - box.getBoundingClientRect().left}px)` }, here], how)];
      sliding = () => {
        sliding = null;
        body.classList.remove("sliding"); // first, so that the panel takes its place beside the map again
        if (open) fit();
        for (const run of runs) run.cancel();
      };
      const mine = sliding;
      runs[0].finished.then(() => { if (sliding === mine) mine(); }, () => {});
    }
  }

  // On a phone the chart belongs to the sheet with the trail's page, or to the flyover. Otherwise it runs under the map.
  function placeChart() {
    const home = phone.matches && (document.body.classList.contains("flying") ? $("flight") : hooks.chartHome());
    if (home) { if ($("profile").parentElement !== home) home.append($("profile")); } else if (phone.matches) $("trail-body").before($("profile"));
    else document.querySelector("main").append($("profile"));
  }
  phone.addEventListener("change", placeChart);
  placeChart();

  // ---------- controls ----------
  function checkRow({ icon, label, row }, set, id) {
    const el = document.createElement("label");
    el.className = "check";
    el.innerHTML = '<input type="checkbox"><img alt=""><span></span>';
    el.querySelector("img").src = icon;
    el.querySelector("span").textContent = label ?? row;
    const box = el.querySelector("input");
    box.checked = set.has(id);
    box.addEventListener("change", () => {
      if (box.checked) { set.add(id); off.delete(id); } else { set.delete(id); off.add(id); }
      window.store.write("points-off", [...off]);
      drawPoints();
    });
    return { el, box };
  }
  const boxes = new Map();
  const addRow = (parent, kind, set, id) => { const { el, box } = checkRow(kind, set, id); boxes.set(id, box); parent.append(el); };
  for (const [id, kind] of Object.entries(POINTS)) {
    addRow($("points"), kind, on, id);
    if (id !== "water") continue;
    const levels = document.createElement("div");
    levels.className = "levels";
    levels.setAttribute("role", "group");
    levels.setAttribute("aria-label", "Water by how reliable it is");
    levels.hidden = !on.has(id);
    for (const level of LEVELS) addRow(levels, level, wet, level.id);
    $("points").append(levels);
    boxes.get(id).addEventListener("change", (e) => { levels.hidden = !e.target.checked; });
  }
  // Someone who picks a place from a trail's page wants to see it, even if its layer is off.
  function turnOn(p) {
    for (const [set, id] of [[on, p.layer], [wet, p.layer === "water" && levelOf(p)]]) if (id && !set.has(id)) boxes.get(id).click();
  }
  for (const id of ["base", "points"]) $(id).open = !phone.matches;
  $("miles").addEventListener("change", () => { spaceMarkers(); placeLabels(); });
  for (const id of ["satellite", "topo", "shade", "roads", "roadwalks"]) {
    $(id).addEventListener("change", () => { map.setLayoutProperty(id, "visibility", $(id).checked ? "visible" : "none"); paintLook(); });
    $(`${id}-opacity`)?.addEventListener("input", (e) => map.setPaintProperty(id, "raster-opacity", e.target.value / 100));
  }
  $("names").addEventListener("change", redraw);
  $("sides").addEventListener("change", () => { if (openSide) pointPopup.remove(); pickOut(); redraw(); });
  $("lines-side").prepend(swatch("blue"));
  $("lines-plain").prepend(swatch());
  // The look follows the device until someone chooses one here.
  $("dark").checked = document.documentElement.dataset.look === "dark";
  $("dark").addEventListener("change", (e) => {
    const name = e.target.checked ? "dark" : "light";
    setLook(name);
    try { localStorage.setItem("look", name); } catch { /* it then lasts until the page is closed */ }
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
    let chosen = null;
    try { chosen = localStorage.getItem("look"); } catch { /* nothing was kept */ }
    if (!chosen) setLook(e.matches ? "dark" : "light");
  });
  const report = window.reporter({ trails, wayOf: page.wayOf, spotOf: (id, mile) => { const route = page.routeOf(id); return spotAt(route, Math.min(mile, route.miles)); } });
  const askReport = (about) => { flight.pause(); report.open(about); };
  for (const id of ["report-map", "about-report"]) $(id).addEventListener("click", () => askReport());
  for (const id of ["wish-open", "about-wish"]) $(id).addEventListener("click", () => { flight.pause(); report.ask(); });
  $("report-page").addEventListener("click", () => askReport({ id: state.selected }));
  $("mode").addEventListener("click", () => whenReady(() => set3d(!state.is3d)));
  $("height").addEventListener("input", (e) => {
    lifts[before ? "flight" : "view"] = Number(e.target.value);
    setLift(Number(e.target.value));
  });
  $("orbit").addEventListener("click", () => {
    if (state.orbiting) return stopOrbit();
    state.orbiting = true;
    $("orbit").setAttribute("aria-pressed", "true");
    $("orbit").textContent = "Stop";
    orbit(performance.now());
  });
  for (const event of ["mousedown", "touchstart", "wheel"]) map.on(event, stopOrbit);
  let typing = 0; // the map waits until someone pauses, and the list does not
  $("search").addEventListener("input", () => { openFilters(false, false); unfolded.clear(); if (state.whole) { state.whole = null; redraw(); } drawList(); clearTimeout(typing); typing = setTimeout(search, 250); });
  $("search").addEventListener("keydown", (e) => { if (e.key === "Enter") { clearTimeout(typing); search(); if (phone.matches) e.target.blur(); } });
  showExamples();

  // ---------- filters ----------
  // They are in the place of the list while they are open, and the map shows at once what they leave. Closed, a button for each one
  // says that it is on, so that nobody wonders where the other trails are, and takes it off.
  function change(what) {
    const place = choice.state;
    choice = { ...choice, ...what };
    state.whole = null;
    if (state.selected) select(null);
    sift(); search(); redraw();
    if (choice.state !== place) moveTo(overview());
  }
  const reset = () => change(window.filters.fresh());
  const sheet = window.filters.box($("filters-body"), {
    now: () => ({ choice, ids: ranked.map(({ id }) => id), me: mine(), plain: !$("search").value.trim() }), change,
    ticks(all) { state.shown = new Set(all ? answers().rows.map(({ id }) => id) : []); drawList(); redraw(); },
  });
  function drawFilters(many) {
    const on = window.filters.active(choice), { el } = window;
    $("filters-count").textContent = on.length || "";
    $("filters-count").hidden = !on.length;
    el.put($("filters-on"), on.map(({ text, off }) => { const one = el.button([text, el("i", { ariaHidden: "true" }, "×")], () => change(off), "chip"); one.setAttribute("aria-label", `Remove filter: ${text}`); return one; }), on.length > 0 && el.button("Reset all", reset, "link"));
    $("reset").disabled = !on.length;
    $("filters-done").textContent = many ? `Show ${count(many, "trail")}` : "No trail passes";
    if (!$("filters").hidden) sheet.draw();
  }
  let opened = ""; // the trails that passed when the filters were opened
  function openFilters(open, move = true) {
    const as = () => answers().rows.map(({ id }) => id).sort().join(), was = !$("filters").hidden;
    if (open === was) return;
    $("filters").hidden = !open;
    $("filters-open").setAttribute("aria-expanded", open);
    document.body.classList.toggle("filtering", open);
    if (open) { opened = as(); sheet.draw(); $("filters-body").scrollTop = 0; } else if (move && opened !== as() && !state.selected) {
      const some = around(answers().rows.map(({ id }) => byId.get(id)));
      if (some) moveTo(some);
    }
  }
  $("filters-open").addEventListener("click", () => openFilters($("filters").hidden));
  $("filters-done").addEventListener("click", () => { openFilters(false); $("filters-open").focus({ preventScroll: true }); });
  // Safari does not focus a button that is clicked, so the key can come from anywhere on the page.
  addEventListener("keydown", (e) => { if (e.key === "Escape" && $("filters").getClientRects().length && e.target !== $("search") && $("settings").hidden && !document.querySelector("dialog[open]")) { openFilters(false); $("filters-open").focus({ preventScroll: true }); } });
  $("reset").addEventListener("click", reset);

  // ---------- the state that someone is in ----------
  // The map opens on it, and the list still has all the trails. CloudFront knows roughly where a connection comes from, and tells it to nobody but the one
  // who asks: `Where` in server/template.yaml. So nobody has to be asked for their location. Without a trail there, the state with
  // the closest one counts, but not for someone who is far away from all of them.
  const FAR = 500 * 1609;
  function stateNear({ country, region, at }) {
    if (country === "US" && trails.some((t) => isIn(t, region))) return region;
    let best = "", least = FAR;
    if (Array.isArray(at) && at.length === 2 && at.every(Number.isFinite)) for (const t of trails) for (const line of t.lines) for (let i = 0; i < line.length; i += line.length > 400 ? 20 : 1) {
      const metres = window.measure.metresBetween(line[i], at);
      if (metres < least) { least = metres; best = (t.states ?? ["PA"])[0]; }
    }
    return best;
  }
  let busy = false; // once someone does something, nothing moves away under their hands
  for (const what of ["pointerdown", "keydown", "wheel"]) addEventListener(what, () => { busy = true; }, { capture: true, once: true, passive: true });
  if (location.protocol.startsWith("http")) fetch("where", { cache: "no-store" }).then((reply) => (reply.ok ? reply.json() : null)).then(async (told) => {
    if (!told) return;
    // The answer can be faster than the rest of the page.
    if (document.readyState === "loading") await new Promise((done) => document.addEventListener("DOMContentLoaded", done, { once: true }));
    const id = stateNear(told);
    window.store.write("where", id);
    if (id === home) return;
    home = id;
    if (!busy && !state.selected && !choice.state) moveTo(overview());
  }).catch(() => { /* no service: it stays with the last one */ });
  $("toggle-panel").addEventListener("click", () => setPanel(!listOpen));

  const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false });
  // Points sit on top of the trails, so they get the pointer first.
  const pointAt = ({ x, y }) => {
    if (!ready) return;
    const f = map.queryRenderedFeatures([[x - 4, y - 4], [x + 4, y + 4]], { layers: ["dots", "icons"] })[0];
    return f && points[f.properties.i];
  };
  const h = (tag, text, className = "") => Object.assign(document.createElement(tag), { textContent: text, className });
  const SAYS = { osm: "OpenStreetMap", atc: "the Appalachian Trail Conservancy", park: "the state park", club: "the trail club", forest: "the state forest", hikers: "hikers who have been there" };
  function showSide(s, at, anchor) {
    popup.remove();
    pointPopup.remove();
    pointPopup.options.anchor = anchor; // or wherever there is room
    const el = document.createElement("div"), [main, ...rest] = [...s.meets].sort((a, b) => (b[0] === state.selected) - (a[0] === state.selected) || state.shown.has(b[0]) - state.shown.has(a[0]));
    const where = ([id, ...miles]) => (miles.length ? `${id === main[0] ? "Meets the main trail" : `Meets the ${byId.get(id).name}`} at mile ${list(miles.map((mile) => page.mileOn(id, mile)).sort((a, b) => a - b).map((mile) => mile.toFixed(1).replace(".0", "")))}.` : s.via ? `Branches off the ${s.via}, near the ${byId.get(id).name}.` : `Belongs to the ${byId.get(id).name}.`);
    const color = h("p", "", "rate"), told = say(s.blaze);
    color.append(swatch(s.blaze), h("span", `${told[0].toUpperCase()}${told.slice(1)}${s.by === "own" ? ", like the other side trails here" : s.by ? `, according to ${SAYS[s.by]}` : ""}.`));
    const report = h("button", "Report a problem", "link report"), last = h("p", "");
    report.addEventListener("click", () => askReport({ id: main[0], at: main[1] === undefined ? null : Number(page.mileOn(main[0], main[1]).toFixed(1)), point: { layer: "side", kind: "Side trail", name: s.name, at } }));
    last.append(report);
    el.append(h("b", page.sideName(s)), h("p", `${s.via ? "Path off a side trail" : "Side trail"} of the ${byId.get(main[0]).name}, ${page.long(s.miles)}`, "kind"), color, h("p", [main, ...rest].map(where).join(" "), "far"), ...(s.note ? [h("p", s.note, "note")] : []), last);
    pointPopup.setLngLat(at).setDOMContent(el).addTo(map);
    openSide = [s, at];
    pickOut(s);
  }
  // Move the map if a part of what was just opened is out of sight: past the edge, under a phone's sheet, the 3D button or the settings.
  function bringIn(open = pointPopup) {
    if (flight.on) return;
    const el = open.getElement(), [area, box, layers, menu] = [$("map"), el, $("layers"), $("settings")].map((e) => e.getBoundingClientRect()), cover = phone.matches && hooks.cover();
    const top = box.top - area.top, bottom = box.bottom - area.top, high = phone.matches ? 62 : 8, low = area.height - (cover ? cover.bottom + 8 : 36);
    const left = box.left - (cover ? area.left + cover.left : box.top < layers.bottom ? layers.right : area.left) - 8, right = box.right - (!phone.matches && menu.width && box.top < menu.bottom ? menu.left : area.right) + 8;
    const across = left < 0 ? left : Math.max(0, right), down = top < high ? top - high : bottom > low ? Math.min(bottom - low, top - high) : 0;
    open.options.anchor = el.className.match(/anchor-([a-z-]+)/)[1]; // or it could change sides on the way
    if (across || down) map.panBy([across, down], { duration: calm ? 0 : 300 });
  }
  function showPoint(p) {
    popup.remove();
    const el = document.createElement("div");
    el.innerHTML = '<b></b><p class="kind"></p><p class="rate"><img alt=""><span></span></p><p class="alert"></p><p class="note"></p><p class="far"></p><p class="go"><a target="_blank" rel="noopener">Driving directions</a></p><p class="acts"><button class="link report">Report a problem</button></p>';
    const q = (s) => el.querySelector(s), say = (s, text) => { q(s).hidden = !text; (q(`${s} span`) ?? q(s)).textContent = text || ""; };
    const [id, metres, place] = p.near.find(([t]) => t === state.selected) ?? p.near.find(([t]) => state.shown.has(t)) ?? p.near[0];
    const mile = place === null ? null : page.mileOn(id, place).toFixed(1).replace(".0", "");
    const level = p.layer === "water" && LEVELS.find((l) => l.id === levelOf(p)), name = byId.get(id).name;
    q("b").textContent = p.name || p.kind;
    say(".kind", p.name && p.name !== p.kind ? p.kind : "");
    if (level) q(".rate img").src = level.icon;
    say(".rate", level && `${level.means[0].toUpperCase()}${level.means.slice(1)}${p.drains ? `. It drains ${p.drains < 0.1 ? "less than 0.1" : p.drains < 10 ? p.drains.toFixed(1) : Math.round(p.drains).toLocaleString("en-US")} square miles of land.` : "."}`);
    say(".alert", p.bad ? p.note : "");
    say(".note", [p.ford && "No bridge is mapped here, so you may have to wade.", !p.bad && p.note, level && !p.bad && p.kind !== "Drinking water" && "Treat it before you drink."].filter(Boolean).join(" "));
    say(".far", `${mile === null ? "" : `Mile ${mile} of the ${name}, `}${away(metres)}${mile === null ? ` from the ${name}` : ""}`);
    q(".go").hidden = p.layer !== "parking";
    q(".report").addEventListener("click", () => askReport({ id, at: mile === null ? null : Number(mile), point: p }));
    q("a").href = `https://www.google.com/maps/dir/?api=1&destination=${p.at[1]},${p.at[0]}`;
    boxHeart = window.el.heart(p.name || p.kind, () => trips.likesPlace(p), (yes) => trips.likePlace(p, yes), "Favorite");
    q(".acts").prepend(...[hooks.goal(p, id), boxHeart].filter(Boolean));
    pointPopup.options.anchor = undefined;
    pointPopup.setLngLat(p.at).setDOMContent(el).addTo(map);
    openPoint = p;
  }
  map.on("mousemove", (e) => {
    if (flight.playing) return;
    const p = pointAt(e.point);
    if (!p) return;
    map.getCanvas().style.cursor = "pointer";
    if (p === openPoint) popup.remove(); else popup.setLngLat(p.at).setText(p.name || p.kind).addTo(map);
  });
  for (const id of ["dots", "icons"]) map.on("mouseleave", id, () => { map.getCanvas().style.cursor = ""; popup.remove(); });
  const mineAt = ({ x, y }) => ready && map.queryRenderedFeatures([[x - 6, y - 6], [x + 6, y + 6]], { layers: ["mine"] })[0];
  // Main trails come before side trails, which start right beside them.
  const sideAt = (e) => (state.quiz || flight.playing || hooks.turning() || pointAt(e.point) || mineAt(e.point) || map.queryRenderedFeatures(e.point, { layers: ["hit"] }).length ? null : sides[e.features[0].properties.i]);
  map.on("click", (e) => {
    const own = mineAt(e.point), p = !own && pointAt(e.point);
    if (!p) closePopup();
    if (own) return hooks.mine(own.properties);
    if (p) pick(p);
  });
  function pick(p) {
    if (state.quiz) return;
    if (phone.matches) goTo(p.at, 0, 90);
    showPoint(p);
    if (!phone.matches) bringIn();
  }
  map.on("mousemove", "sides-hit", (e) => {
    const s = sideAt(e);
    if (!s) return;
    map.getCanvas().style.cursor = "pointer";
    popup.setLngLat(e.lngLat).setText(`${page.sideName(s)}: side trail, ${page.aboutSide(s)}`).addTo(map);
  });
  map.on("mouseleave", "sides-hit", () => { map.getCanvas().style.cursor = ""; popup.remove(); });
  map.on("click", "sides-hit", (e) => { const s = sideAt(e); if (s) { showSide(s, e.lngLat.toArray()); bringIn(); } });

  // From far away, or on another long trail than the chosen one, a click takes the whole of it. A click on the chosen one takes
  // the section that is there.
  const wholeAt = (point) => {
    if (!ready || state.quiz || state.selected || flight.playing || map.getZoom() >= NATIONAL_BELOW && !state.whole) return null;
    const route = map.getLayoutProperty("national-hit", "visibility") === "visible" && map.queryRenderedFeatures([[point.x - 3, point.y - 3], [point.x + 3, point.y + 3]], { layers: ["national-hit"] })[0];
    const line = !route && map.queryRenderedFeatures(point, { layers: ["hit"] })[0];
    const name = route ? route.properties.name : line ? window.sections.whole(byId.get(line.properties.id)) : null;
    return name && name !== state.whole && wholes.has(name) ? name : null;
  };
  map.on("click", (e) => {
    if (pointAt(e.point) || mineAt(e.point) || hooks.turning()) return;
    const name = wholeAt(e.point);
    if (name) { popup.remove(); selectWhole(name); }
  });
  map.on("mousemove", "national-hit", (e) => { if (state.quiz) return; map.getCanvas().style.cursor = "pointer"; popup.setLngLat(e.lngLat).setText(e.features[0].properties.name).addTo(map); });
  map.on("mouseleave", "national-hit", () => { map.getCanvas().style.cursor = ""; popup.remove(); });

  map.on("mousemove", "hit", (e) => {
    if (state.quiz || flight.playing || pointAt(e.point) || wholeAt(e.point)) return;
    map.getCanvas().style.cursor = "pointer";
    const { id } = e.features[0].properties, { name, blaze } = byId.get(id), route = page.routeOf(id);
    // On the chosen trail, say which mile this is and point it out on the chart.
    const found = id === state.selected ? mileAt(route, e.lngLat.toArray()) : null;
    const close = found && found.metres < 12 * (59000 / 2 ** map.getZoom());
    if (close && !flight.on) page.hover(found.mile);
    const road = close && page.roadAt(found.mile);
    popup.setLngLat(e.lngLat).setText(close ? `Mile ${found.mile.toFixed(1)}, ${Math.round(heightAt(route, found.mile)).toLocaleString("en-US")} ft${road ? `, along ${road}` : ""}` : `${name}: main trail, ${say(blaze)}`).addTo(map);
  });
  map.on("mouseleave", "hit", () => { map.getCanvas().style.cursor = ""; popup.remove(); if (!flight.on) page.hover(null); });
  // Asked before the click above chooses anything, because MapLibre calls the listeners of a layer first.
  map.on("click", "hit", (e) => { if (pointAt(e.point) || mineAt(e.point) || hooks.turning() || wholeAt(e.point)) return; popup.remove(); if (e.features[0].properties.id !== state.selected) select(e.features[0].properties.id); });

  // A layer whose server cannot be reached says so instead of silently staying blank.
  const NAMES = { satellite: "Satellite", topo: "Topo map", roads: "Road", dem: "3D terrain", shade: "Hill shading" };
  const failed = new Set();
  function showStatus() {
    $("status").hidden = !failed.size;
    // With no service, the tiles that are missing are the ones nobody saved.
    if (!navigator.onLine) $("status").textContent = "There is no service, and this part of the map is not saved.";
    else $("status").textContent = `${[...failed].map((id) => NAMES[id]).join(" and ")} tiles are not loading. Check your connection.`;
  }
  map.on("error", (e) => {
    // The map shows a coarser tile here, from what was saved.
    if (e.error?.name === "Covered" || e.error?.message === "covered") return;
    if (NAMES[e.sourceId]) { failed.add(e.sourceId); showStatus(); } else console.error(e.error);
  });
  map.on("data", (e) => { if (e.tile?.state === "loaded" && failed.delete(e.sourceId)) showStatus(); });
  // The map does not ask again by itself for what it could not get.
  addEventListener("online", () => { for (const id of failed) map.refreshTiles?.(id); failed.clear(); showStatus(); });

  setPanel(!phone.matches);
  drawList();
  wantMine();
  // A link to one trail, as the pages for search engines have. Once everything has loaded, so that the panels are there.
  const linked = new URLSearchParams(location.search).get("trail");
  if (linked && byId.has(linked)) addEventListener("load", () => whenReady(() => select(linked, true)));

  window.app = { quizShow, quizLines, selectWhole, openFilters, popularity, popularFrom, map, page, state, trails, byId, points, phone, calm, hooks, flight, select, goTo, moveTo, setPanel, set3d, boundsOf, whenReady, placeLabels, placeChart, showPoint, pick, bringIn, heart, turnOn, shape, collection, pointPopup, levels: LEVELS, levelOf, icon: (p) => ICONS[iconOf(p)].icon };
}

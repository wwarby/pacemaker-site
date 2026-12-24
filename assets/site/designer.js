/* The race designer (/setup/): the race and goal, up to five screens, water and food stops, gels, drinks, notes and
   alerts, played back on the runner's own watch, and the setup code that puts it all on the real one. The watch sits
   beside the panels (with each field's name joined to it on wide screens) or pinned above them on a phone. */
(function () {
  "use strict";

  var Screen = window.PacemakerScreen, Alerts = window.PacemakerAlerts, Race = window.PacemakerRace, Codes = window.PacemakerSetupCode;
  var M = window.PACEMAKER_METRICS, SETUP = window.PACEMAKER_SETUP;
  var root = document.querySelector("[data-setup]");
  if (!Screen || !Alerts || !Race || !Codes || !M || !SETUP || !root) { return; }
  root.hidden = false;

  var S = M.settings, T = SETUP.text, devices = SETUP.devices, MILE = Race.MILE;
  var $ = function (sel) { return root.querySelector(sel); };
  var all = function (sel, host) { return Array.prototype.slice.call((host || document).querySelectorAll(sel)); };
  var esc = Screen.esc;
  var SLOT_KEYS = ["topMetric1", "topMetric2", "middleMetric1", "middleMetric2", "bottomMetric1", "bottomMetric2", "middleMetric3"];
  // What a field falls back to when a layout needs it and it's empty
  var SLOT_DEFAULTS = [0, -1, 4, -1, 7, -1, 10];
  var STATE_KEY = "pacemaker.setup", DEVICE_KEY = "pacemaker.device", DEFAULT_DEVICE = "fr265";
  var GROUP_ORDER = [8, 7, 1, 0, 3, 2, 4, 5, 6];
  var GROUP_NAMES = ["time", "pace", "steps", "heart", "effort", "climb", "device", "goal"];
  var NEXT_FIELDS = [63, 64];
  // Per-field choices, as source/FieldStyle.mc: the average choices are smoothing modes (null the usual, 0 now, -1 the
  // whole run), and a field's readings (1 speed, 2 heart rate, 4 cadence, 8 power) say which choices it has
  var AVERAGES = [null, 0, 3, 5, 10, 30, 60, -1];
  var SMOOTHING = ["paceSmoothing", "heartRateSmoothing", "cadenceSmoothing", "powerSmoothing"];
  var READINGS = { 4: 1, 5: 1, 31: 1, 52: 1, 0: 2, 17: 2, 36: 2, 55: 2, 1: 4, 39: 5, 2: 8, 58: 8 };
  // The fields coloured by whether they're ahead of the goal or behind it
  var GOAL_FIELDS = [4, 5, 8, 9, 16, 47, 48, 49, 50];
  var PRESETS = {
    few: ["stop", "gel", "drink", "note", "half", "last", "finish"],
    some: ["stop", "gel", "drink", "note", "split", "half", "quarter", "last", "finish", "fast", "slow"],
    lots: Codes.ALERTS.slice()
  };

  function store(key, value) { try { localStorage.setItem(key, value); } catch (e) { /* private mode */ } }
  function stored(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function t(key, map) {
    var text = T[key] || key;
    Object.keys(map || {}).forEach(function (k) { text = text.split("%" + k + "%").join(map[k]); });
    return text;
  }
  var svg = function (id, cls) { return '<svg class="i' + (cls ? " " + cls : "") + '" aria-hidden="true"><use href="#i-' + id + '"/></svg>'; };

  // ───────── State: a code from the link, then the last visit, then the app's defaults ─────────
  var state;
  function defaults() {
    var d = JSON.parse(JSON.stringify(S.defaults));
    d.plan = Codes.defaultPlan();
    d.moreScreens = [];
    d.screenSeconds = 10;
    d.styles = {};
    return d;
  }
  // Whatever a code, a link or an earlier visit (perhaps to an older site) holds comes through as a valid setup
  function load(values) { state = Codes.tidy(Object.assign(defaults(), values), S.defaults); }
  var params = new URLSearchParams(location.search);
  var fromLink = params.get("code") ? Codes.decode(params.get("code"), S.keys) : null;
  var badLink = !!params.get("code") && !fromLink;
  if (fromLink) { load(fromLink); } else {
    try { load(JSON.parse(stored(STATE_KEY) || "null")); } catch (e) { load(null); }
  }

  var preview = { light: false, miles: false }, device = null;
  var race, raced, values;
  // edit: the screen being set up; shown: the screen on the watch while the race plays (player open)
  var edit = 0, shown = 0, dwell = 0, when = 0, player = false, playing = false, demo = null, demoLeft = 0, picking = null, every = 5;

  var smooth = function () { return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"; };
  var miles = function () { return state.units === 2 || (state.units === 0 && preview.miles); };
  var unit = function () { return miles() ? MILE : 1000; };
  var unitName = function () { return miles() ? "mi" : "km"; };
  var shortName = function () { return miles() ? "yd" : "m"; };
  var inUnit = function (m) { return String(+(m / unit()).toFixed(2)); };
  var code = function () { return Codes.encode(state, S.keys); };

  // ───────── Screens: the first is the app's own layout and fields, the rest are extra ─────────
  var screenCount = function () { return 1 + state.moreScreens.length; };
  function screenAt(i) {
    return i === 0 ? { layout: state.layout, slots: SLOT_KEYS.map(function (k) { return state[k]; }) } : state.moreScreens[i - 1];
  }
  function setSlot(i, slot, id) { if (i === 0) { state[SLOT_KEYS[slot]] = id; } else { state.moreScreens[i - 1].slots[slot] = id; } }
  function setLayout(i, n) {
    if (i === 0) { state.layout = n; } else { state.moreScreens[i - 1].layout = n; }
    var slots = screenAt(i).slots;
    Screen.slotsUsed(n).forEach(function (slot) {
      if (slots[slot] === -1 && [0, 2, 4, 6].indexOf(slot) >= 0) { setSlot(i, slot, SLOT_DEFAULTS[slot]); }
    });
  }
  // What a field on a screen has of its own, by place (screen * 7 + slot), and the screen's fields that do
  function styleAt(i, slot) { return Object.assign({ show: 0, average: 0, colour: 0 }, state.styles[i * 7 + slot]); }
  function setStyle(i, slot, change) {
    var s = Object.assign(styleAt(i, slot), change);
    if (s.show || s.average || s.colour) { state.styles[i * 7 + slot] = s; } else { delete state.styles[i * 7 + slot]; }
  }
  function screenStyles(i) {
    var out = {};
    for (var slot = 0; slot < 7; slot++) { out[slot] = styleAt(i, slot); }
    return out;
  }
  function removeScreen(i) {
    state.moreScreens.splice(i - 1, 1);
    var moved = {};
    Object.keys(state.styles).map(Number).forEach(function (place) {
      var screen = Math.floor(place / 7);
      if (screen !== i) { moved[screen > i ? place - 7 : place] = state.styles[place]; }
    });
    state.styles = moved;
  }
  // The choice of average a field has now: its own, or the usual one for what it reads
  function averageOf(i, slot, id) {
    var own = styleAt(i, slot).average, bits = READINGS[id];
    if (!bits) { return 0; }
    if (own) { return own; }
    var first = [0, 1, 2, 3].filter(function (r) { return bits & (1 << r); })[0];
    return Math.max(1, AVERAGES.indexOf(state[SMOOTHING[first]]));
  }
  var averageName = function (choice) { return choice === 1 ? t("d_avg_now") : choice === 7 ? t("d_avg_run") : t("d_seconds", { n: AVERAGES[choice] }); };
  // The fields a layout can show on a screen: where each sits
  function places(layout) {
    var P = T.places, names = {};
    var rows = { 2: [[0], [], [4]], 3: [[0], [2], [4]], 4: [[0], [2, 3], [4]], 5: [[0, 1], [2], [4, 5]], 6: [[0, 1], [2, 3], [4, 5]], 7: [[0, 1], [2, 3, 6], [4, 5]] }[layout];
    rows.forEach(function (row, r) {
      var base = ["top", "middle", "bottom"][r];
      row.forEach(function (slot, c) {
        names[slot] = row.length === 1 ? P[base] : (row.length === 3 && c === 1 ? P.middleCentre : P[base + (c === 0 ? "Left" : "Right")]);
      });
    });
    return names;
  }
  function draw(i, hit, id, styles, report) {
    var scr = screenAt(i);
    return Screen.draw({
      id: id, device: device, light: preview.light, layout: scr.layout, slots: scr.slots, values: values, labels: M.labels, typical: M.typical,
      styles: styles || screenStyles(i), report: report,
      words: state.titles === 1, ahead: state.aheadColour, behind: state.behindColour, whiteLines: state.whiteLines, plain: !state.colourByTarget, hit: hit
    });
  }
  function alertOptions(id, aria) {
    return { id: id, device: device, words: M.alerts, miles: miles(), light: preview.light, ahead: state.aheadColour, behind: state.behindColour, aria: aria };
  }
  var ALERT_NAMES = { stop: "d_a_stop", gel: "d_a_gel", drink: "d_a_drink", note: "d_a_note", split: "d_a_split", quarter: "d_a_quarter", half: "d_a_half",
    pass: "d_a_pass", clock: "d_a_clock", last: "d_a_last", finish: "d_a_finish", fast: "d_a_fast", slow: "d_a_slow", back: "d_a_back", slip: "d_a_slip", hr: "d_a_hr" };

  // ───────── The watch ─────────
  var face = $("[data-face]"), watch = $("[data-setup-watch]");
  var visible = function () { return Math.min(player ? shown : edit, screenCount() - 1); };
  var live = function () { return demo || (player ? raced.events.filter(function (e) { return when >= e.t && when < e.t + state.plan.show; })[0] : null); };
  function paint() {
    if (!device) { return; }
    var e = live(), i = visible();
    values = Race.values(player ? when : race.END * 0.62, state, race, raced, unit());
    face.innerHTML = e ? Alerts.draw(e, alertOptions("alert", t(ALERT_NAMES[e.kind]))) : draw(i, true, "watch");
    if (!e && picking !== null) {
      var hit = face.querySelector('[data-slot="' + picking + '"]');
      if (hit) { hit.classList.add("is-on"); }
    }
    $("[data-now]").textContent = e ? t(ALERT_NAMES[e.kind]) : player && screenCount() > 1 ? t("d_screen_of", { n: i + 1, total: screenCount() }) : t("d_tap_field");
    $("[data-hand]").style.display = e || player ? "none" : "";
    $("[data-map]").classList.toggle("is-quiet", !!e || playing);
    watch.classList.toggle("is-buzzing", !!e && state.plan.buzz && playing);
    watch.classList.toggle("is-light", preview.light && !e);
    if (player) { paintTrack(); }
    all("[data-screen]", root).forEach(function (b) { b.setAttribute("aria-pressed", Number(b.dataset.screen) === i ? "true" : "false"); });
  }
  face.addEventListener("click", function (ev) {
    if (demo) { demo = null; paint(); return; }
    if (live()) { closePlayer(); return; }
    var hit = ev.target.closest("[data-slot]");
    if (hit) { openPicker(Number(hit.getAttribute("data-slot"))); }
  });
  // Shows one alert on the watch for as long as it would stay there
  function show(e) {
    demo = e;
    demoLeft = state.plan.show;
    paint();
    renderMap();
  }

  // ───────── Playing the race ─────────
  var track = $("[data-seek]");
  function paintTrack() {
    var d = race.distance(when), pct = d / race.length * 100;
    track.value = Math.round(pct * 10);
    track.style.setProperty("--done", pct + "%");
    $("[data-dist]").textContent = (d / unit()).toFixed(2) + " " + unitName();
    $("[data-time]").textContent = Race.clock(when);
    track.setAttribute("aria-valuetext", $("[data-dist]").textContent + ", " + $("[data-time]").textContent);
  }
  // Stops, gels and notes as dots along the track
  function renderMarks() {
    var dot = function (m, kind) { return m > 0 && m < race.length ? '<i class="m-' + kind + '" style="left:' + (m / race.length * 100).toFixed(2) + '%"></i>' : ""; };
    $("[data-marks]").innerHTML = state.plan.stops.map(function (s) { return dot(s[0], s[1] === 2 ? "food" : "water"); }).join("") +
      raced.gels.map(function (g) { return dot(race.distance(g), "gel"); }).join("") + state.plan.notes.map(function (x) { return dot(x[0], "note"); }).join("");
  }
  function setPlaying(on) {
    playing = on;
    dwell = 0;
    if (on && when >= race.END) { when = 0; }
    if (on) { demo = null; }
    var button = $("[data-play]");
    button.innerHTML = svg(on ? "pause" : "play");
    button.setAttribute("aria-label", t(on ? "d_pause" : "d_play"));
    paint();
  }
  function openPlayer() {
    player = true;
    shown = edit;
    demo = null;
    when = 0;
    $("[data-bar]").hidden = true;
    $("[data-player]").hidden = false;
    renderMarks();
    setPlaying(true);
    renderMap();
    $("[data-play]").focus({ preventScroll: true });
  }
  function closePlayer() {
    if (!player) { return; }
    player = false;
    playing = false;
    edit = visible();
    $("[data-bar]").hidden = false;
    $("[data-player]").hidden = true;
    update();
  }
  $("[data-run]").addEventListener("click", openPlayer);
  $("[data-close]").addEventListener("click", function () { closePlayer(); $("[data-run]").focus({ preventScroll: true }); });
  $("[data-play]").addEventListener("click", function () { setPlaying(!playing); });
  function seek(to) { when = Math.max(0, Math.min(race.END, Math.round(to))); demo = null; paint(); }
  track.addEventListener("input", function () { seek(race.at(Number(track.value) / 1000 * race.length)); });
  $("[data-next]").addEventListener("click", function () {
    var next = raced.events.filter(function (e) { return e.t > when; })[0] || raced.events[0];
    if (next) { seek(next.t); }
  });
  // The watch redraws once a second, and so does this. The race plays in about a minute, plus its alerts.
  setInterval(function () {
    if (document.hidden || !device) { return; }
    if (demo) { if (--demoLeft < 1) { demo = null; renderMap(); } paint(); return; }
    if (!playing) { return; }
    if (live()) { when += 1; } else {
      var to = when + Math.max(10, Math.round(race.END / 60)), next = raced.events.filter(function (e) { return e.t > when; })[0];
      when = next && next.t <= to ? next.t : Math.min(to, race.END);
      if (++dwell >= state.screenSeconds) { dwell = 0; shown = (shown + 1) % screenCount(); }
      if (when >= race.END && !live()) { setPlaying(false); return; }
    }
    paint();
  }, 1000);

  // ───────── The race and goal ─────────
  var seconds = function (v) { return !!Codes.seconds(v); };
  var goalRace = $("[data-goal-race]"), goalValue = $("[data-goal-value]"), goalCustom = $("[data-goal-custom]");
  function renderGoal() {
    var none = state.goalRace === -1, custom = state.goalRace === 0;
    if (none && state.goalType !== 1) { state.goalType = 1; }
    goalRace.value = String(state.goalRace);
    $("[data-custom]").hidden = !custom;
    if (document.activeElement !== goalCustom) { goalCustom.value = state.customDistance || ""; }
    all("[data-type-goal]", root).forEach(function (b) {
      var k = Number(b.dataset.typeGoal);
      b.setAttribute("aria-pressed", state.goalType === k ? "true" : "false");
      b.disabled = none && k === 0;
    });
    all("[data-gu]", root).forEach(function (b) { b.setAttribute("aria-pressed", Number(b.dataset.gu) === state.goalUnits ? "true" : "false"); });
    $("[data-pace-units]").hidden = state.goalType !== 1 || custom;
    if (document.activeElement !== goalValue) { goalValue.value = state.goalType === 1 ? state.goalPace : state.goalTime; }
    goalValue.setAttribute("aria-label", M.settingText[state.goalType === 1 ? "goalPace" : "goalTime"].title);
    goalValue.placeholder = state.goalType === 1 ? "5:00" : "1:45:00";
    paceLine();
  }
  function paceLine() {
    var g = Race.goal(state), line = $("[data-pace]"), bad = !seconds(state.goalType === 1 ? state.goalPace : state.goalTime);
    goalValue.classList.toggle("is-invalid", bad);
    line.classList.toggle("is-invalid", bad);
    if (bad) { line.textContent = t("d_bad_goal"); return; }
    line.innerHTML = state.goalType === 1
      ? (g.time ? t("d_time_line", { time: "<strong>" + Race.clock(g.time) + "</strong>" }) : "")
      : (g.pace ? t("d_pace_line", { pace: "<strong>" + Race.clock(g.pace * unit()) + " /" + unitName() + "</strong>" }) : "");
  }
  goalRace.addEventListener("change", function () {
    state.goalRace = Number(goalRace.value);
    if (state.goalRace === 0 && !state.customDistance) { state.customDistance = 8; }
    update();
  });
  goalCustom.addEventListener("input", function () { var v = Number(goalCustom.value); if (v > 0 && v <= 200) { state.customDistance = v; update(); } });
  goalValue.addEventListener("input", function () { state[state.goalType === 1 ? "goalPace" : "goalTime"] = goalValue.value.trim(); update(); });
  all("[data-type-goal]", root).forEach(function (b) { b.addEventListener("click", function () { state.goalType = Number(b.dataset.typeGoal); update(); }); });
  all("[data-gu]", root).forEach(function (b) { b.addEventListener("click", function () { state.goalUnits = Number(b.dataset.gu); update(); }); });
  all("[data-unit]", root).forEach(function (b) { b.addEventListener("click", function () { state.units = Number(b.dataset.unit); update(); }); });

  // ───────── Screens: the chips under the watch choose which one is being set up ─────────
  var icon = function (id) { return "/assets/site/img/metrics/" + id + "-dark.svg"; };
  function renderChips() {
    var n = screenCount(), html = "";
    for (var i = 0; n > 1 && i < n; i++) {
      html += '<button type="button" class="d-chip" data-screen="' + i + '" aria-pressed="' + (i === visible()) + '" aria-label="' + esc(t("d_screen_n", { n: i + 1 })) + '">' +
        (n > 2 ? i + 1 : esc(t("d_screen_n", { n: i + 1 }))) + "</button>";
    }
    if (n < Codes.MAX_SCREENS) {
      html += '<button type="button" class="d-chip d-add" data-add-screen aria-label="' + esc(t("d_add_screen")) + '">' + svg("plus") + (n === 1 ? "<span>" + esc(t("d_add_screen")) + "</span>" : "") + "</button>";
    }
    $("[data-screens]").innerHTML = html;
    $("[data-bar]").classList.toggle("is-many", n > 1);
  }
  $("[data-screens]").addEventListener("click", function (ev) {
    var add = ev.target.closest("[data-add-screen]"), b = ev.target.closest("[data-screen]");
    if (add) {
      state.moreScreens.push({ layout: 4, slots: [10, -1, 6, 63, 0, -1, -1] });
      edit = screenCount() - 1;
    } else if (b) { edit = Number(b.dataset.screen); } else { return; }
    demo = null;
    update();
    var on = $('[data-screen="' + edit + '"]');
    if (on) { on.focus({ preventScroll: true }); }
  });

  function mini(layout) {
    var values0 = values;
    var out = Screen.draw({ id: "mini" + layout, device: device, light: preview.light, layout: layout,
      slots: screenAt(edit).slots.map(function (x, i) { return x === -1 && [0, 2, 4, 6].indexOf(i) >= 0 ? SLOT_DEFAULTS[i] : x; }),
      values: values0, labels: M.labels, typical: M.typical, styles: screenStyles(edit), ahead: state.aheadColour, behind: state.behindColour, whiteLines: state.whiteLines, plain: !state.colourByTarget });
    return out;
  }
  function renderScreens() {
    if (edit >= screenCount()) { edit = screenCount() - 1; }
    var scr = screenAt(edit), names = places(scr.layout);
    $("[data-screen-name]").textContent = screenCount() > 1 ? t("d_screen_n", { n: edit + 1 }) : "";
    $("[data-screen-remove]").hidden = edit === 0;
    $("[data-layouts]").innerHTML = [2, 3, 4, 5, 6, 7].map(function (n) {
      var name = M.settingText.layout.options[S.values.layout.indexOf(n)];
      return '<button type="button" data-layout="' + n + '" aria-pressed="' + (n === scr.layout) + '"><span class="layout-mini' + (device.shape === "rectangle" ? " is-rect" : "") + '" aria-hidden="true">' + mini(n) + "</span><span>" + esc(name) + "</span></button>";
    }).join("");
    $("[data-fields]").innerHTML = Screen.slotsUsed(scr.layout).map(function (slot) {
      var id = scr.slots[slot], name = id >= 0 ? M.names[id] : M.none;
      var pic = id >= 0 ? '<img src="' + icon(id) + '" alt="" width="30" height="30">' : '<span class="slot-none" aria-hidden="true"></span>';
      var average = averageOf(edit, slot, id);
      return '<li><button type="button" class="slot-button" data-slot-button="' + slot + '">' + pic + '<span class="slot-text"><span class="slot-place">' + esc(names[slot] + (average ? " · " + averageName(average) : "")) +
        '</span><span class="visually-hidden">: </span><span class="slot-name">' + esc(name) + '</span></span><svg class="slot-edit" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button></li>';
    }).join("");
    $("[data-cycle]").hidden = screenCount() < 2;
    $("[data-seconds]").innerHTML = [5, 10, 15, 20, 30].map(function (x) {
      return '<button type="button" data-secs="' + x + '" aria-pressed="' + (x === state.screenSeconds) + '">' + esc(t("d_seconds", { n: x })) + "</button>";
    }).join("");
    // Stops and gels only show on the watch if the plan has some
    var wanted = [];
    for (var i = 0; i < screenCount(); i++) { wanted = wanted.concat(screenAt(i).slots); }
    var note = "";
    if (wanted.indexOf(63) >= 0 && !state.plan.stops.length) { note = t("d_need_stops"); } else if (wanted.indexOf(64) >= 0 && !state.plan.gelOn) { note = t("d_need_gels"); }
    $("[data-open-fuel]").textContent = note;
    $("[data-field-note]").hidden = !note;
  }
  $("[data-screen-remove]").addEventListener("click", function () {
    removeScreen(edit);
    edit = Math.max(0, edit - 1);
    update();
  });
  $("[data-layouts]").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-layout]");
    if (b) { closePlayer(); setLayout(edit, Number(b.dataset.layout)); demo = null; update(); }
  });
  $("[data-fields]").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-slot-button]");
    if (b) { openPicker(Number(b.dataset.slotButton)); }
  });
  $("[data-seconds]").addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-secs]");
    if (b) { state.screenSeconds = Number(b.dataset.secs); update(); }
  });
  $("[data-open-fuel]").addEventListener("click", function () {
    var fold = $('[data-fold="fuel"]');
    fold.open = true;
    fold.scrollIntoView({ block: "start", behavior: smooth() });
  });

  // ───────── The field editor: the chosen field's look, and the list it is chosen from ─────────
  // The field's settings take the place of the numbered steps, so there is never one panel over another
  var dialog = document.querySelector("[data-inspector]");
  var search = dialog.querySelector("[data-picker-search]");
  var groupsHost = dialog.querySelector("[data-picker-groups]");
  var empty = dialog.querySelector("[data-picker-empty]");
  var editor = dialog.querySelector("[data-editor]"), listTools = dialog.querySelector("[data-picker-tools]");
  var listing = false;
  var norm = function (s) { return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); };
  function pickerSlots() { return Screen.slotsUsed(screenAt(edit).layout); }
  function renderPicker() {
    var q = norm(search.value.trim()), any = false, current = screenAt(edit).slots[picking], html = "";
    // Second fields of a row can be empty, which gives the first the whole row
    if ([1, 3, 5].indexOf(picking) >= 0 && (!q || norm(M.none).indexOf(q) !== -1)) {
      any = true;
      html += '<div class="picker-group"><ul><li><button type="button" class="field" data-pick="-1" aria-pressed="' + (current === -1) + '"><span class="slot-none" aria-hidden="true"></span><span class="field-name">' + esc(M.none) + "</span></button></li></ul></div>";
    }
    GROUP_ORDER.forEach(function (g) {
      var items = M.order.filter(function (id) {
        var group = NEXT_FIELDS.indexOf(id) >= 0 ? 8 : M.groups[id];
        return group === g && (!q || norm(M.names[id] + " " + M.labels[id]).indexOf(q) !== -1);
      });
      if (!items.length) { return; }
      any = true;
      html += '<section class="picker-group field-group--' + (g === 8 ? "goal" : GROUP_NAMES[g]) + '"><h3>' + esc(g === 8 ? t("d_g_fuel") : M.groupNames[g]) + "</h3><ul>" +
        items.map(function (id) {
          var v = values[id];
          return '<li><button type="button" class="field" data-pick="' + id + '" aria-pressed="' + (current === id) + '"><img src="' + icon(id) + '" alt="" width="36" height="36" loading="lazy"><span class="field-name">' + esc(M.names[id]) + '</span><span class="field-label">' + esc(v ? v[0] : "") + "</span></button></li>";
        }).join("") + "</ul></section>";
    });
    groupsHost.innerHTML = html;
    empty.hidden = any;
  }
  function headPicker() {
    var list = pickerSlots();
    dialog.querySelector("[data-picker-count]").textContent = SETUP.text.setup_count.replace("%n%", list.indexOf(picking) + 1).replace("%total%", list.length);
    dialog.querySelector("[data-picker-title]").textContent = places(screenAt(edit).layout)[picking];
  }
  // What the watch would draw for the chosen field with each choice of icon, label or both
  function drawn(show) {
    var styles = screenStyles(edit), report = {};
    styles[picking] = Object.assign({}, styles[picking], { show: show });
    draw(edit, false, "probe", styles, report);
    var r = report[picking] || { icon: true };
    return r.words ? (r.icon ? 3 : 2) : 1;
  }
  // The ahead and behind colours offered, light to dark: greens to aqua, and reds to orange (Theme.mc's numbers).
  // A code made with an earlier colour still draws it.
  var OFFERED = { aheadColour: [8, 0, 9, 10, 11], behindColour: [12, 1, 13, 14, 3] };
  var swatch = function (colour) { return Screen.theme({}).goal(colour); };
  var colourName = function (prop, v) { return M.settingText[prop].options[S.values[prop].indexOf(v)]; };
  function renderEditor() {
    var id = screenAt(edit).slots[picking], style = styleAt(edit, picking);
    var card = editor.querySelector("[data-change]");
    card.innerHTML = (id >= 0 ? '<img src="' + icon(id) + '" alt="" width="36" height="36">' : '<span class="slot-none" aria-hidden="true"></span>') +
      '<span class="editor-name">' + esc(id >= 0 ? M.names[id] : M.none) + '</span><span class="editor-change">' + esc(t("d_change")) + "</span>";
    editor.querySelector("[data-rows]").hidden = id < 0;
    if (id < 0) { return; }
    var now = drawn(style.show), usual = drawn(0), missing = false;
    editor.querySelector("[data-show-seg]").innerHTML = ["d_show_icon", "d_show_label", "d_show_both"].map(function (key, i) {
      var k = i + 1, fits = drawn(k) === k;
      missing = missing || !fits;
      return '<button type="button" data-set-show="' + (k === usual ? 0 : k) + '" aria-pressed="' + (k === now) + '"' + (fits ? "" : " disabled") + ">" + esc(t(key)) + "</button>";
    }).join("");
    editor.querySelector("[data-no-fit]").hidden = !missing;
    var average = averageOf(edit, picking, id), usualAverage = READINGS[id] ? SMOOTHING.filter(function (_, r) { return READINGS[id] & (1 << r); }).map(function (k) { return AVERAGES.indexOf(state[k]); }) : [];
    editor.querySelector("[data-row-average]").hidden = !average;
    editor.querySelector("[data-average]").innerHTML = average ? [1, 2, 3, 4, 5, 6, 7].map(function (c) {
      var usual = usualAverage.every(function (x) { return x === c; });
      return '<button type="button" data-set-average="' + (usual ? 0 : c) + '" aria-pressed="' + (c === average) + '">' + esc(averageName(c)) + "</button>";
    }).join("") : "";
    var goal = state.colourByTarget && GOAL_FIELDS.indexOf(id) >= 0;
    var plain = preview.light ? "#000" : "#fff";
    var choices = [[0, goal ? t("d_colour_goal") : t("d_colour_white"), goal ? "linear-gradient(135deg, " + swatch(state.aheadColour) + " 50%, " + swatch(state.behindColour) + " 50%)" : plain]];
    if (goal) { choices.push([1, t("d_colour_white"), plain]); }
    // A field's own colours, from 2: green to pink as the ahead colour names them, then purple and cyan
    [0, 1, 2, 3, 4, 5, 6, 7].forEach(function (v, i) { choices.push([i + 2, i < 6 ? colourName("aheadColour", v) : t(i === 6 ? "d_colour_purple" : "d_colour_cyan"), swatch(v)]); });
    var filled = style.colour === Screen.FILL;
    var chosen = goal ? (filled ? 0 : style.colour) : (style.colour === 1 || filled ? 0 : style.colour);
    editor.querySelector("[data-colour-name]").textContent = choices.filter(function (c) { return c[0] === chosen; })[0][1];
    // Ahead or behind colours the number, or the whole box behind it
    var fill = editor.querySelector("[data-fill-seg]");
    fill.hidden = !goal || chosen !== 0;
    fill.innerHTML = [[0, "d_fill_text"], [Screen.FILL, "d_fill_box"]].map(function (c) {
      return '<button type="button" data-set-colour="' + c[0] + '" aria-pressed="' + (filled === (c[0] !== 0)) + '">' + esc(t(c[1])) + "</button>";
    }).join("");
    editor.querySelector("[data-field-swatches]").innerHTML = choices.map(function (c) {
      // The split swatch keeps the box filled when it already is
      return '<button type="button" class="swatch" data-set-colour="' + (c[0] === 0 && goal && filled ? Screen.FILL : c[0]) + '" style="--c:' + c[2] + '" aria-pressed="' + (c[0] === chosen) + '" aria-label="' + esc(c[1]) + '" title="' + esc(c[1]) + '"></button>';
    }).join("");
  }
  // The editor, or the list of fields to choose from
  function view(list) {
    listing = list;
    editor.hidden = list;
    listTools.hidden = !list;
    groupsHost.hidden = !list;
    empty.hidden = true;
    dialog.classList.toggle("is-editing", !list);
    if (list) {
      search.value = "";
      renderPicker();
      var on = groupsHost.querySelector('[aria-pressed="true"]');
      if (on) { on.scrollIntoView({ block: "nearest" }); }
      // Phones: don't pop the keyboard up over the list
      if (window.matchMedia("(pointer: fine)").matches) { search.focus(); } else if (on) { on.focus({ preventScroll: true }); }
    } else { renderEditor(); }
  }
  editor.addEventListener("click", function (ev) {
    var b = ev.target.closest("button");
    if (!b) { return; }
    if (b.hasAttribute("data-change")) { view(true); bringIntoView(); return; }
    var change = b.hasAttribute("data-set-show") ? { show: Number(b.dataset.setShow) } : b.hasAttribute("data-set-average") ? { average: Number(b.dataset.setAverage) } :
      b.hasAttribute("data-set-colour") ? { colour: Number(b.dataset.setColour) } : null;
    if (!change) { return; }
    var group = b.parentNode, at = Array.prototype.indexOf.call(group.children, b);
    setStyle(edit, picking, change);
    update();
    renderEditor();
    // The button just used was redrawn: keep the keyboard on it
    if (group.children[at]) { group.children[at].focus({ preventScroll: true }); }
  });
  var narrow = window.matchMedia("(max-width: 899px)");
  var came = 0, watcher = null;
  function openPicker(slot) {
    var entering = picking === null;
    closePlayer();
    demo = null;
    picking = slot;
    headPicker();
    paint();
    renderMap();
    // An empty field has nothing to set up yet, so it starts at the list
    var bare = screenAt(edit).slots[slot] < 0;
    if (entering) {
      came = window.scrollY;
      root.classList.add("is-editing");
      dialog.hidden = false;
      // Android's back button leaves the field, not the page
      if (window.CloseWatcher) {
        watcher = new window.CloseWatcher();
        watcher.onclose = closeInspector;
      }
    }
    view(bare);
    bringIntoView(entering);
    // With a keyboard or mouse, start on the field; on a touch screen, leave no ring on anything
    if (window.matchMedia("(pointer: fine)").matches) {
      if (!bare && entering) { editor.querySelector("[data-change]").focus({ preventScroll: true }); }
    } else if (entering && document.activeElement) { document.activeElement.blur(); }
  }
  // Scrolls so the settings show beside the watch: under it on a phone, beside it on a wide screen
  function bringIntoView(entering) {
    var top = narrow.matches ? $("[data-preview-box]").getBoundingClientRect().height + 8 : 80;
    var by = dialog.getBoundingClientRect().top - top;
    // On a wide screen only ever up to them: further down they are in full view already
    if (by < 0 || (narrow.matches && entering && by > 0)) { window.scrollBy({ top: by, behavior: "instant" }); }
  }
  // Back to the numbered steps, where they were left
  function closeInspector() {
    if (picking === null) { return; }
    var was = picking, focused = dialog.contains(document.activeElement) || document.activeElement === document.body;
    picking = null;
    if (watcher) { watcher.destroy(); watcher = null; }
    dialog.hidden = true;
    root.classList.remove("is-editing");
    window.scrollTo({ top: came, behavior: "instant" });
    paint();
    renderMap();
    var b = $('[data-map-slot="' + was + '"]') || $('[data-slot-button="' + was + '"]');
    if (b && focused && window.matchMedia("(pointer: fine)").matches) { b.focus({ preventScroll: true }); }
  }
  // One step back: from the list to the field, from the field to the steps
  document.addEventListener("keydown", function (ev) {
    if (ev.key !== "Escape" || picking === null || ev.defaultPrevented) { return; }
    ev.preventDefault();
    if (listing && screenAt(edit).slots[picking] >= 0) {
      view(false);
      editor.querySelector("[data-change]").focus({ preventScroll: true });
    } else { closeInspector(); }
  });
  dialog.querySelector("[data-picker-back]").addEventListener("click", function () {
    view(false);
    editor.querySelector("[data-change]").focus({ preventScroll: true });
  });
  function move(step) {
    var list = pickerSlots();
    openPicker(list[(list.indexOf(picking) + step + list.length) % list.length]);
  }
  search.addEventListener("input", renderPicker);
  groupsHost.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-pick]");
    if (!b) { return; }
    setSlot(edit, picking, Number(b.dataset.pick));
    update();
    view(false);
    bringIntoView();
    editor.querySelector("[data-change]").focus({ preventScroll: true });
  });
  dialog.querySelector("[data-picker-prev]").addEventListener("click", function () { move(-1); });
  dialog.querySelector("[data-picker-next]").addEventListener("click", function () { move(1); });
  dialog.querySelector("[data-picker-close]").addEventListener("click", closeInspector);
  dialog.querySelector("[data-picker-done]").addEventListener("click", closeInspector);

  // ───────── Fuel and notes ─────────
  var typeButtons = function (type) {
    return '<div class="seg seg--types">' + [1, 2, 3].map(function (k) {
      return '<button type="button" data-type="' + k + '" aria-pressed="' + (k === type) + '" aria-label="' + esc(t(["", "d_water", "d_food", "d_both"][k])) + '">' + (k & 1 ? svg("water", "water") : "") + (k & 2 ? svg("food", "food") : "") + "</button>";
    }).join("") + "</div>";
  };
  var toggle = function (name, on, label) {
    return '<label class="switch"><input type="checkbox" data-toggle="' + name + '"' + (on ? " checked" : "") + '><span aria-hidden="true"></span><span class="visually-hidden">' + esc(label) + "</span></label>";
  };
  var number = function (name, value, min, max, step, label) {
    return '<input type="number" data-num="' + name + '" value="' + value + '" min="' + min + '" max="' + max + '" step="' + step + '" aria-label="' + esc(label) + '">';
  };
  var chips = function (name, list, on) {
    return '<div class="chips" role="group">' + list.map(function (x) { return '<button type="button" data-chip="' + name + '" data-v="' + x[0] + '" aria-pressed="' + on(x[0]) + '">' + esc(x[1]) + "</button>"; }).join("") + "</div>";
  };
  var fuel = $('[data-fold="fuel"]');
  // The closed panel says what's already in it, or else what it offers
  function fuelSummary() {
    var p = state.plan, counted = function (key, n) { return t(key) + (n ? ": " + n : ""); };
    var on = [];
    if (p.stops.length) { on.push(counted("d_a_stop", p.stops.length)); }
    if (p.gelOn) { on.push(t("d_a_gel")); }
    if (p.drinkOn) { on.push(t("d_a_drink")); }
    if (p.notes.length) { on.push(counted("d_a_note", p.notes.length)); }
    return (on.length ? on : [t("d_a_stop"), t("d_a_gel"), t("d_a_note")]).join(" · ");
  }
  function renderFuel() {
    var p = state.plan, u = unitName();
    $("[data-fuel-sub]").textContent = fuelSummary();
    all("[data-u]", root).forEach(function (x) { x.textContent = u; });
    var everyInput = $("[data-every]");
    if (document.activeElement !== everyInput) { everyInput.value = every; }
    // Not while something is being typed, which redrawing would lose. A switch just flipped is redrawn around.
    var active = document.activeElement, inside = fuel.contains(active);
    if (!inside || !(active.tagName === "INPUT" && (active.type === "number" || active.type === "text"))) {
      $("[data-stops]").innerHTML = p.stops.length ? p.stops.map(function (s, i) {
        return '<li data-i="' + i + '">' + typeButtons(s[1]) + '<input type="number" data-stop-at value="' + inUnit(s[0]) + '" min="0.1" step="0.1" aria-label="' + esc(t("d_stop_n", { n: i + 1 })) + '"><span>' + u + '</span><button type="button" class="x" data-del="stops" aria-label="' + esc(t("d_remove")) + '">' + svg("x") + "</button></li>";
      }).join("") : '<li class="list-empty">' + esc(t("d_no_stops")) + "</li>";
      $("[data-notes]").innerHTML = p.notes.map(function (x, i) {
        return '<li data-i="' + i + '" class="note-row"><input type="number" data-note-at value="' + inUnit(x[0]) + '" min="0.1" step="0.1" aria-label="' + esc(t("d_distance")) + '"><span>' + u + '</span><input type="text" data-note-text maxlength="' + Codes.NOTE_LENGTH + '" value="' + esc(x[1]) + '" placeholder="' + esc(t("d_note_placeholder")) + '" aria-label="' + esc(t("d_a_note")) + '"><button type="button" class="x" data-del="notes" aria-label="' + esc(t("d_remove")) + '">' + svg("x") + "</button></li>";
      }).join("");
      var warnings = [100, 200, 300, 500].map(function (x) { return [x, x + " " + shortName()]; });
      $("[data-warning]").innerHTML = chips("warning", warnings, function (v) { return p.warning === v; });
      var seg = function (k, label) { return '<button type="button" data-by="' + k + '" aria-pressed="' + (p.gelBy === k) + '">' + esc(label) + "</button>"; };
      var reach = miles() ? "0.6 mi" : "1 km";
      $("[data-gel-card]").innerHTML = '<div><h3>' + svg("gel", "gel") + esc(t("d_a_gel")) + "</h3>" + (p.gelOn
        ? '<div class="inline"><span>' + esc(t("d_one_every")) + "</span>" + (p.gelBy === "time" ? number("gelMinutes", p.gelMinutes, 10, 90, 5, t("d_a_gel")) : number("gelDistance", inUnit(p.gelMetres), 1, 30, 0.5, t("d_a_gel"))) +
          '<div class="seg seg--small">' + seg("time", t("d_minutes")) + seg("dist", u) + '</div></div><label class="check"><input type="checkbox" data-toggle="gelWaits"' + (p.gelWaits ? " checked" : "") + "><span>" + esc(t("d_gel_wait", { distance: reach })) + "</span></label>"
        : "<p>" + esc(t("d_gel_hint")) + "</p>") + "</div>" + toggle("gelOn", p.gelOn, t("d_a_gel"));
      $("[data-drink-card]").innerHTML = '<div><h3>' + svg("water", "water") + esc(t("d_drink_title")) + "</h3>" + (p.drinkOn
        ? '<div class="inline"><span>' + esc(t("d_every")) + "</span>" + number("drinkMinutes", p.drinkMinutes, 5, 60, 5, t("d_drink_title")) + "<span>" + esc(t("d_minutes")) + "</span></div>"
        : "<p>" + esc(t("d_drink_hint")) + "</p>") + "</div>" + toggle("drinkOn", p.drinkOn, t("d_drink_title"));
    }
    $("[data-add-note]").hidden = p.notes.length >= Codes.MAX_NOTES;
    all("[data-add-stop]", root).forEach(function (b) { b.disabled = p.stops.length >= Codes.MAX_STOPS; });
  }
  fuel.addEventListener("click", function (ev) {
    var p = state.plan, li = ev.target.closest("li[data-i]"), type = ev.target.closest("[data-type]"), del = ev.target.closest("[data-del]");
    var add = ev.target.closest("[data-add-stop]"), by = ev.target.closest("[data-by]"), warn = ev.target.closest('[data-chip="warning"]');
    if (type && li) { p.stops[Number(li.dataset.i)][1] = Number(type.dataset.type); }
    else if (del && li) { p[del.dataset.del].splice(Number(li.dataset.i), 1); }
    else if (add) {
      var last = p.stops.reduce(function (m, s) { return Math.max(m, s[0]); }, 0);
      var at = Math.min(Math.round((last + every * unit()) / 10) * 10, Math.round(race.length * 0.95 / 10) * 10);
      p.stops.push([at, Number(add.dataset.addStop)]);
    }
    else if (ev.target.closest("[data-fill]")) {
      var spaced = [];
      for (var m = every * unit(), i = 1; m < race.length - 800 && spaced.length < Codes.MAX_STOPS; m += every * unit(), i++) { spaced.push([Math.round(m / 10) * 10, i % 2 ? 1 : 3]); }
      p.stops = spaced;
    }
    else if (ev.target.closest("[data-add-note]")) {
      var where = Math.round(race.length * (0.3 + 0.1 * p.notes.length) / 100) * 100;
      p.notes.push([where, ""]);
      update();
      var inputs = all("[data-note-text]", root);
      if (inputs.length) { inputs[inputs.length - 1].focus(); }
      return;
    }
    else if (by) { p.gelBy = by.dataset.by; }
    else if (warn) { p.warning = Number(warn.dataset.v); }
    else { return; }
    update();
  });
  fuel.addEventListener("change", function (ev) {
    var p = state.plan, el = ev.target, li = el.closest("li[data-i]"), v = Number(el.value);
    if (el.matches("[data-every]")) { if (v >= 0.5 && v <= 30) { every = v; } }
    if (el.matches("[data-stop-at]") && v > 0) { p.stops[Number(li.dataset.i)][0] = Math.round(v * unit() / 10) * 10; }
    if (el.matches("[data-note-at]") && v > 0) { p.notes[Number(li.dataset.i)][0] = Math.round(v * unit() / 10) * 10; }
    if (el.matches("[data-note-text]")) { p.notes[Number(li.dataset.i)][1] = el.value; }
    if (el.matches("[data-toggle]")) { p[el.dataset.toggle] = el.checked; }
    if (el.matches('[data-num="gelMinutes"]') && v >= 5) { p.gelMinutes = Math.min(120, Math.round(v)); }
    if (el.matches('[data-num="gelDistance"]') && v > 0) { p.gelMetres = Math.max(500, Math.round(v * unit() / 10) * 10); }
    if (el.matches('[data-num="drinkMinutes"]') && v >= 5) { p.drinkMinutes = Math.min(120, Math.round(v)); }
    // Kept in order along the course, so the lists read as the race will go
    var byDistance = function (a, b) { return a[0] - b[0]; };
    p.stops.sort(byDistance);
    p.notes.sort(byDistance);
    update();
  });
  // Once something has been typed, tidy the lists around it
  fuel.addEventListener("focusout", function (ev) {
    if (ev.target.type === "number" || ev.target.type === "text") { setTimeout(function () { keepingFocus(renderFuel); }, 0); }
  });

  // ───────── Alerts ─────────
  function alertRows() {
    var p = state.plan, u = unitName();
    var splitName = function (x) { return t("d_every_d", { d: x + " " + u }); };
    var lastName = function (x) { return x === "mile" ? "1 mi" : x >= 1000 ? x / 1000 + " km" : x + " m"; };
    var gelText = p.gelOn ? t("d_one_every") + " " + (p.gelBy === "time" ? p.gelMinutes + " " + t("d_minutes") : inUnit(p.gelMetres) + " " + u) : t("d_a_gel_off");
    return [
      ["d_g_fuel", [["stop", t("d_a_stop_d")], ["gel", gelText], ["drink", p.drinkOn ? t("d_every") + " " + p.drinkMinutes + " " + t("d_minutes") : t("d_a_drink_off")], ["note", t("d_a_note_d")]]],
      ["d_g_distance", [["split", t("d_a_split_d"), chips("splits", Codes.SPLITS.map(function (x) { return [x, splitName(x)]; }), function (v) { return p.splits.indexOf(v) >= 0; })],
        ["quarter", t("d_a_quarter_d")], ["half", t("d_a_quarter_d")], ["pass", t("d_a_pass_d")],
        ["clock", t("d_a_clock_d"), chips("clock", [10, 15, 30, 60].map(function (x) { return [x, x + " min"]; }), function (v) { return p.clock === v; })]]],
      ["d_g_finish", [["last", t("d_a_last_d"), chips("lasts", Codes.LASTS.map(function (x) { return [x, lastName(x)]; }), function (v) { return p.lasts.indexOf(v) >= 0; })], ["finish", t("d_a_finish_d")]]],
      ["d_g_pace", [["fast", t("d_a_fast_d")], ["slow", t("d_a_slow_d")], ["back", t("d_a_back_d")], ["slip", t("d_a_slip_d")],
        ["hr", "", '<label class="inline"><span>' + esc(t("d_hr_over")) + "</span>" + number("hr", p.hr, 100, 220, 1, t("d_a_hr")) + "</label>"]]]
    ];
  }
  var alertsFold = $('[data-fold="alerts"]');
  function renderAlerts() {
    var n = raced.events.length, p = state.plan;
    var gap = Math.max(1, Math.round(race.END / 60 / Math.max(n, 1)));
    $("[data-tally]").textContent = n ? t(n === 1 ? "d_tally_one" : "d_tally", { n: n, m: gap }) : t("d_tally_none");
    // The thumbnails are only drawn once the panel is open
    if (!alertsFold.open) { return; }
    var active = document.activeElement, host = $("[data-groups]");
    if (!(host.contains(active) && active.tagName === "INPUT" && active.type === "number")) {
      host.innerHTML = alertRows().map(function (group) {
        return '<h3 class="group-title">' + esc(t(group[0])) + '</h3><ul class="alerts">' + group[1].map(function (row) {
          var kind = row[0], on = p.alerts.indexOf(kind) >= 0, name = t(ALERT_NAMES[kind]);
          var pic = Alerts.draw(Race.sample(kind, state, race, raced.events, unit()), alertOptions("thumb-" + kind));
          return '<li class="' + (on ? "" : "is-off") + '"><button type="button" class="pic" data-show="' + kind + '" aria-label="' + esc(t("d_show_on_watch", { name: name })) + '">' + pic +
            '</button><div class="what"><h4>' + esc(name) + "</h4>" + (row[1] ? "<p>" + esc(row[1]) + "</p>" : "") + (row[2] && on ? row[2] : "") + "</div>" + toggle("alert:" + kind, on, name) + "</li>";
        }).join("") + "</ul>";
      }).join("");
    }
    $("[data-show-for]").innerHTML = [3, 5, 8, 10].map(function (x) { return '<button type="button" data-showfor="' + x + '" aria-pressed="' + (x === p.show) + '">' + esc(t("d_seconds", { n: x })) + "</button>"; }).join("");
    $("[data-buzz]").checked = p.buzz;
    var sorted = p.alerts.slice().sort().join();
    all("[data-preset]", root).forEach(function (b) { b.setAttribute("aria-pressed", PRESETS[b.dataset.preset].slice().sort().join() === sorted ? "true" : "false"); });
  }
  alertsFold.addEventListener("toggle", function () { renderAlerts(); });
  alertsFold.addEventListener("click", function (ev) {
    var p = state.plan, preset = ev.target.closest("[data-preset]"), pic = ev.target.closest("[data-show]"), chip = ev.target.closest("[data-chip]"), secs = ev.target.closest("[data-showfor]");
    if (preset) { p.alerts = PRESETS[preset.dataset.preset].slice(); }
    else if (pic) { closePlayer(); show(Race.sample(pic.dataset.show, state, race, raced.events, unit())); return; }
    else if (chip) {
      var name = chip.dataset.chip, v = chip.dataset.v === "mile" ? "mile" : Number(chip.dataset.v);
      if (name === "clock") { p.clock = v; } else {
        var i = p[name].indexOf(v);
        if (i < 0) { p[name].push(v); } else if (p[name].length > 1) { p[name].splice(i, 1); }
      }
    }
    else if (secs) { p.show = Number(secs.dataset.showfor); }
    else { return; }
    update();
  });
  alertsFold.addEventListener("change", function (ev) {
    var p = state.plan, el = ev.target;
    if (el.matches("[data-buzz]")) { p.buzz = el.checked; }
    else if (el.matches('[data-toggle^="alert:"]')) {
      var kind = el.dataset.toggle.slice(6), i = p.alerts.indexOf(kind);
      if (el.checked && i < 0) { p.alerts.push(kind); } else if (!el.checked && i >= 0) { p.alerts.splice(i, 1); }
    } else if (el.matches('[data-num="hr"]')) { var v = Math.round(Number(el.value)); if (v >= 100 && v <= 220) { p.hr = v; } document.activeElement.blur(); }
    else { return; }
    update();
  });

  // ───────── Watch and look ─────────
  var select = $("[data-device]");
  var picker = window.PacemakerWatchPicker(select, devices, "id");
  function byId(id) { return devices.filter(function (d) { return d.id === id; })[0]; }
  function setDevice(id) {
    device = byId(id) || byId(DEFAULT_DEVICE) || devices[0];
    select.value = device.id;
    picker.sync();
    store(DEVICE_KEY, device.id);
    var bits = [t("setup_pixels", { size: device.width + " × " + device.height }), t(device.shape === "rectangle" ? "setup_rectangle" : "setup_round")];
    if (device.amoled) { bits.push(t("setup_amoled")); }
    $("[data-device-note]").textContent = bits.join(" · ");
    watch.classList.toggle("watch--rect", device.shape === "rectangle");
    // Bigger screens draw bigger, so a 454 pixel watch looks larger than a 240 pixel one
    watch.style.setProperty("--size", String(Math.round(device.width)));
    watch.style.setProperty("--ratio", String(device.width / device.height));
  }
  select.addEventListener("change", function () { setDevice(select.value); update(); });

  function renderLook() {
    ["aheadColour", "behindColour"].forEach(function (prop) {
      $('[data-swatches="' + prop + '"]').innerHTML = OFFERED[prop].map(function (v) {
        var name = esc(colourName(prop, v));
        return '<button type="button" class="swatch" data-colour="' + prop + '" data-v="' + v + '" style="--c:' + swatch(v) + '" aria-pressed="' + (state[prop] === v) + '" aria-label="' + name + '" title="' + name + '"></button>';
      }).join("");
    });
    $("[data-colours]").hidden = !state.colourByTarget;
    ["colourByTarget", "whiteLines", "lapCorrection"].forEach(function (prop) { $('[data-setting="' + prop + '"]').checked = !!state[prop]; });
    $("[data-preview-miles]").hidden = state.units !== 0;
  }
  var look = $('[data-fold="look"]');
  look.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-colour]"), pv = ev.target.closest("[data-preview]");
    if (b) { state[b.dataset.colour] = Number(b.dataset.v); }
    else if (pv) {
      var on = pv.getAttribute("aria-pressed") !== "true", v = pv.querySelector(".toggle-v");
      pv.setAttribute("aria-pressed", on ? "true" : "false");
      v.textContent = on ? v.dataset.on : v.dataset.off;
      preview[pv.dataset.preview] = on;
    } else { return; }
    demo = null;
    update();
  });
  look.addEventListener("change", function (ev) {
    var el = ev.target, prop = el.dataset.setting;
    if (!prop) { return; }
    state[prop] = el.type === "checkbox" ? el.checked : Number(el.value);
    demo = null;
    update();
  });

  // ───────── Slot map (wide screens): each field's name beside the watch, joined to it by a line ─────────
  var mapBox = $("[data-map]"), mapLines = $("[data-map-lines]");
  var mapSides = { left: $('[data-map-side="left"]'), right: $('[data-map-side="right"]') };
  var mapWide = window.matchMedia("(min-width: 1240px)");
  // A name may take three lines; longer and the fields stay in their panel only
  var MAP_NAME_MAX = 60;
  function mapOff() {
    root.classList.remove("map-on");
    mapSides.left.innerHTML = mapSides.right.innerHTML = mapLines.innerHTML = "";
  }
  // Where a slot's line ends: the middle of its target on the screen. A right-hand slot left empty has no target
  // of its own (its row's left field fills the row), so its line goes to the right of that row.
  function anchor(slot) {
    var hit = face.querySelector('[data-slot="' + slot + '"]');
    if (hit) {
      var r = hit.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    var row = face.querySelector('[data-slot="' + (slot - 1) + '"]');
    if (!row) { return null; }
    var b = row.getBoundingClientRect();
    return { x: b.left + b.width * 0.78, y: b.top + b.height / 2 };
  }
  function renderMap() {
    // While an alert covers the watch or the race plays, the lines are hidden (.is-quiet) and left as they were
    if (live() || playing) { return; }
    if (!mapWide.matches || !device) { mapOff(); return; }
    root.classList.add("map-on");
    var scr = screenAt(visible()), names = places(scr.layout);
    var watchBox = face.getBoundingClientRect(), middle = watchBox.left + watchBox.width / 2;
    var spots = Screen.slotsUsed(scr.layout).map(function (slot) { return { slot: slot, at: anchor(slot) }; }).filter(function (p) { return p.at; });
    var left = [], right = [], centre = [];
    spots.forEach(function (p) {
      (p.at.x < middle - watchBox.width * 0.08 ? left : p.at.x > middle + watchBox.width * 0.08 ? right : centre).push(p);
    });
    var byY = function (a, b) { return a.at.y - b.at.y; };
    // Fields across the whole screen go to whichever side has room, top ones left first
    centre.sort(byY).forEach(function (p) { (left.length <= right.length ? left : right).push(p); });
    left.sort(byY);
    right.sort(byY);
    function button(p) {
      var id = scr.slots[p.slot], name = id >= 0 ? M.names[id] : M.none;
      var pic = id >= 0 ? '<img src="' + icon(id) + '" alt="" width="22" height="22">' : '<span class="slot-none" aria-hidden="true"></span>';
      // Named by what it shows, so that saying what is on the button to a voice control finds it
      return '<button type="button" class="map-button' + (picking === p.slot ? " is-on" : "") + '" data-map-slot="' + p.slot +
        '"><span class="place">' + esc(names[p.slot]) + '</span> <span class="name">' + pic + "<span>" + esc(name) + "</span></span></button>";
    }
    mapSides.left.innerHTML = left.map(button).join("");
    mapSides.right.innerHTML = right.map(button).join("");
    var tooLong = all(".map-button .name", mapBox).some(function (n) { return n.offsetHeight > MAP_NAME_MAX; });
    if (tooLong || mapBox.scrollWidth > mapBox.clientWidth + 1) { mapOff(); return; }
    // The buttons can move the watch: measure again
    var box = mapBox.getBoundingClientRect(), now = face.getBoundingClientRect(), lines = [];
    function line(p, side) {
      var at = anchor(p.slot), b = mapSides[side].querySelector('[data-map-slot="' + p.slot + '"]').getBoundingClientRect();
      var startX = (side === "left" ? b.right : b.left) - box.left, startY = b.top + b.height / 2 - box.top;
      var bendX = (side === "left" ? now.left - 16 : now.right + 16) - box.left;
      var on = picking === p.slot ? " is-on" : "";
      lines.push('<path class="map-line' + on + '" data-map-slot="' + p.slot + '" d="M' + startX.toFixed(1) + " " + startY.toFixed(1) +
        " H" + bendX.toFixed(1) + " L" + (at.x - box.left).toFixed(1) + " " + (at.y - box.top).toFixed(1) + '"/>');
      lines.push('<circle class="map-dot' + on + '" data-map-slot="' + p.slot + '" cx="' + (at.x - box.left).toFixed(1) + '" cy="' + (at.y - box.top).toFixed(1) + '" r="3.5"/>');
    }
    left.forEach(function (p) { line(p, "left"); });
    right.forEach(function (p) { line(p, "right"); });
    mapLines.setAttribute("viewBox", "0 0 " + box.width.toFixed(0) + " " + box.height.toFixed(0));
    mapLines.innerHTML = lines.join("");
  }
  // Hovering a name or its place on the screen lights up the line between them
  ["mouseover", "mouseout"].forEach(function (type) {
    mapBox.addEventListener(type, function (ev) {
      var el = ev.target.closest("[data-map-slot], [data-slot]");
      if (!el) { return; }
      var slot = el.getAttribute("data-map-slot") || el.getAttribute("data-slot");
      all('[data-map-slot="' + slot + '"]', mapBox).forEach(function (x) { x.classList.toggle("hover", type === "mouseover"); });
    });
  });
  [mapSides.left, mapSides.right].forEach(function (side) {
    side.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-map-slot]");
      if (b) { openPicker(Number(b.getAttribute("data-map-slot"))); }
    });
  });

  // ───────── Everything that follows a change ─────────
  function link() { return new URL(SETUP.codePage, location.href).href + "#c=" + encodeURIComponent(code()) + (device ? "&w=" + device.id : ""); }
  var qrHost = $("[data-qr]"), lastQr = "";
  function drawQr() {
    var text = link();
    if (text === lastQr || typeof window.qrcode !== "function") { return; }
    lastQr = text;
    var qr = window.qrcode(0, "L");
    qr.addData(text);
    qr.make();
    var n = qr.getModuleCount(), quiet = 4, path = "";
    for (var y = 0; y < n; y++) { for (var x = 0; x < n; x++) { if (qr.isDark(y, x)) { path += "M" + (x + quiet) + " " + (y + quiet) + "h1v1h-1z"; } } }
    var size = n + quiet * 2;
    qrHost.innerHTML = '<svg viewBox="0 0 ' + size + " " + size + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc(t("setup_qr_label")) + '" shape-rendering="crispEdges"><rect width="' + size + '" height="' + size + '" fill="#fff"/><path d="' + path + '" fill="#000"/></svg>';
  }
  // Redrawing replaces buttons and switches, the one just used among them: put the keyboard on its successor
  function keepingFocus(redraw) {
    var used = findAgain(document.activeElement);
    redraw();
    var again = used && document.activeElement === document.body && root.querySelector(used);
    if (again) { again.focus({ preventScroll: true }); }
  }
  function findAgain(el) {
    if (!el || el === document.body || !root.contains(el)) { return null; }
    var name = function (node) {
      return Array.prototype.map.call(node.attributes, function (a) { return /^data-/.test(a.name) ? "[" + a.name + '="' + a.value + '"]' : ""; }).join("");
    };
    var own = name(el), row = el.closest("li[data-i]");
    return own ? (row ? "[" + (el.closest("[data-stops]") ? "data-stops" : "data-notes") + '] li[data-i="' + row.dataset.i + '"] ' : "") + el.tagName + own : null;
  }
  function update() { keepingFocus(redraw); }
  function redraw() {
    race = Race.run(state);
    raced = Race.plan(state, race, unit());
    when = Math.min(when, race.END);
    values = Race.values(player ? when : race.END * 0.62, state, race, raced, unit());
    all("[data-unit]", root).forEach(function (b) { b.setAttribute("aria-pressed", Number(b.dataset.unit) === state.units ? "true" : "false"); });
    renderGoal();
    renderChips();
    renderScreens();
    renderFuel();
    renderAlerts();
    renderLook();
    if (player) { renderMarks(); }
    paint();
    renderMap();
    var c = code();
    all("[data-code]", root).forEach(function (el) { el.textContent = c; });
    $("[data-too-long]").hidden = c.length <= Codes.MAX_LENGTH;
    $("[data-use]").href = link();
    drawQr();
    store(STATE_KEY, JSON.stringify(state));
  }

  // ───────── Copy, share, send to phone, start again, load a code ─────────
  var toastEl = document.querySelector("[data-toast]"), toastTimer = null;
  function toast(text) {
    toastEl.textContent = text;
    toastEl.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("is-on"); }, 2200);
  }
  function copy(text, done) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { toast(done); }, function () { window.prompt("", text); });
    } else { window.prompt("", text); }
  }
  all("[data-copy]", root).forEach(function (b) { b.addEventListener("click", function () { copy(code(), t("setup_copied")); }); });
  $("[data-copy-link]").addEventListener("click", function () { copy(link(), t("setup_link_copied")); });
  var share = $("[data-share]");
  if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
    share.hidden = false;
    share.addEventListener("click", function () { navigator.share({ title: "Pacemaker", url: link() }).catch(function () { /* cancelled */ }); });
  }
  $("[data-send]").addEventListener("click", function () {
    var panel = document.getElementById("send-phone");
    panel.scrollIntoView({ behavior: smooth(), block: "center" });
    panel.classList.remove("is-flash");
    void panel.offsetWidth;
    panel.classList.add("is-flash");
  });
  $("[data-reset]").addEventListener("click", function () { closePlayer(); load(null); edit = 0; update(); });
  var result = $("[data-load-result]");
  $("[data-load]").addEventListener("click", function () {
    var loaded = Codes.decode($("[data-load-input]").value, S.keys);
    if (!loaded) { result.textContent = t("setup_load_bad"); return; }
    closePlayer();
    load(loaded);
    edit = 0;
    result.textContent = t("setup_load_ok");
    update();
  });
  $("[data-load-input]").addEventListener("keydown", function (ev) { if (ev.key === "Enter") { $("[data-load]").click(); } });

  var resizing = null;
  window.addEventListener("resize", function () { clearTimeout(resizing); resizing = setTimeout(function () { renderMap(); }, 80); });
  // Web fonts and the watch case can move things once they arrive
  window.addEventListener("load", function () { renderMap(); });
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(function () { Screen.forget(); update(); }); }

  setDevice(params.get("w") || stored(DEVICE_KEY) || DEFAULT_DEVICE);
  update();
  if (badLink) { $("[data-load-result]").textContent = t("setup_load_bad"); }
  if (fromLink || badLink) { history.replaceState(null, "", location.pathname); }
})();

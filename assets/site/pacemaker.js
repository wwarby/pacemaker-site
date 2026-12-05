/* Pacemaker website: watch mock-ups, a simulated 5K race, and small UI helpers. */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var METRIC_ICONS = "/assets/site/img/metrics/";
  // Page text in the page language (set by _includes/home.html), English fallback.
  var T = window.PACEMAKER_TEXT || {};
  function tr(key, fallback) { return T[key] || fallback; }
  var GOAL_M = 5000;
  var GOAL_S = 25 * 60;
  var MILE = 1609.344;

  // ───────── Race simulation ─────────
  // A runner chasing a 25:00 5K, pace drifting a little either side of target,
  // with 1 km auto laps.
  var race = { t: 312, d: 1090, speed: 3.33, hr: 152, cad: 178, lapT: 296, lapD: 1000, lastT: 296, lastD: 1000, lap: 2, hrSum: 2400, n: 16 };

  function step(dt) {
    race.t += dt;
    var wobble = Math.sin(race.t / 47) * 0.16 + Math.sin(race.t / 13) * 0.05;
    race.speed = 3.36 + wobble;
    race.d += race.speed * dt;
    race.hr = Math.round(150 + wobble * 30 + Math.min(race.t / 120, 8));
    race.cad = Math.round(177 + wobble * 12);
    race.hrSum += race.hr; race.n += 1;
    if (race.d - race.lapD >= 1000) {
      race.lastT = race.t - race.lapT; race.lastD = race.d - race.lapD;
      race.lapT = race.t; race.lapD = race.d; race.lap += 1; race.hrSum = 0; race.n = 0;
    }
    if (race.d >= GOAL_M) { race = { t: 0, d: 0, speed: 3.36, hr: 140, cad: 176, lapT: 0, lapD: 0, lastT: 0, lastD: 0, lap: 1, hrSum: 0, n: 0 }; }
  }

  function clock(sec, signed) {
    var sign = "";
    if (signed) { sign = sec >= 1 ? "+" : sec <= -1 ? "-" : ""; sec = Math.abs(sec); }
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60;
    var mm = h ? String(m).padStart(2, "0") : String(Math.floor(sec / 60));
    return sign + (h ? h + ":" : "") + mm + ":" + String(s).padStart(2, "0");
  }

  // ───────── Every metric, as the watch would show it now ─────────
  // Indexed by the app's Metric ids. Each entry is [text, goal] where goal is
  // null for plain values, true when on target (green) and false when not (red).
  function values(miles) {
    var r = race, unit = miles ? MILE : 1000, feet = miles ? 3.28084 : 1;
    var remaining = Math.max(0, GOAL_M - r.d);
    var predicted = r.t + remaining / r.speed;
    var pace = unit / r.speed;
    var left = GOAL_S - r.t;
    var required = left > 0 && remaining > 0 ? unit / (remaining / left) : pace;
    var delta = predicted - GOAL_S;
    var gap = r.t - r.d / GOAL_M * GOAL_S;
    var goodPace = pace <= required;
    var dist = function (m) { return (m / unit).toFixed(2); };
    var whole = function (x) { return String(Math.round(x)); };
    var zone = 1 + (r.hr - 108) / 16;
    var now = new Date();
    var h24 = !/(am|pm)/i.test(now.toLocaleTimeString());
    var hour = h24 ? String(now.getHours()).padStart(2, "0") : String(now.getHours() % 12 || 12);
    var lapS = r.t - r.lapT, lapM = r.d - r.lapD;
    return [
      [String(r.hr), null], [String(r.cad), null], [whole(r.speed * 74), null], [whole(r.t * 0.205), null],
      [clock(pace), goodPace], [clock(pace - required, true), goodPace], [dist(r.d), null], [dist(remaining), null],
      [clock(predicted), delta <= 0], [clock(delta, true), delta <= 0], [clock(r.t), null],
      [clock(unit * r.t / Math.max(r.d, 1)), null], [clock(lapM > 5 ? unit * lapS / lapM : 0), null],
      [clock(lapS), null], [dist(lapM), null], [clock(required), null], [clock(gap, true), gap <= 0],
      [String(Math.floor(zone * 10) / 10).replace(/^(\d)$/, "$1.0"), null],
      [hour + ":" + String(now.getMinutes()).padStart(2, "0"), null],
      [whole((12 + r.d / 250) * feet), null], [whole(46 * feet), null], ["82", null],
      // 22 onwards: the secondary fields.
      [clock(r.t + 37), null], [clock(r.t - 4), null], [clock(remaining / r.speed), null], [clock(r.lastT), null],
      [String(r.lap), null], [clock(r.lastD ? unit * r.lastT / r.lastD : 0), null], [clock(unit / 3.94), null],
      [clock(unit * (r.t - 4) / Math.max(r.d, 1)), null], [dist(r.lastD), null],
      [(r.speed * 3600 / unit).toFixed(1), null], [(r.d / Math.max(r.t, 1) * 3600 / unit).toFixed(1), null],
      ["151", null], ["168", null], [whole(r.n ? r.hrSum / r.n : r.hr), null], [whole(r.hr / 1.9), null],
      ["177", null], ["186", null], [(r.speed * 60 / r.cad * feet).toFixed(miles ? 1 : 2), null],
      ["248", null], ["312", null], [whole(r.speed * 74 + 3), null], ["756", null],
      [Math.min(5, 1 + r.t / 600).toFixed(1), null], [whole((9 + r.d / 300) * feet), null],
      [whole((r.d - r.lapD) / 250 * feet), null]
    ];
  }

  // ───────── Watch rendering ─────────
  // Positions follow the on-watch layout engine (source/Layout.mc) on a 260px
  // round screen: three bands (31%, 38%, 31%); top and bottom values with
  // their icon (at the screen edge when two share a row, in front of the
  // value when one is alone); the middle band a label with a small icon over
  // each value. Slots are the app's six settings: top 1, top 2, middle 1,
  // middle 2, bottom 1, bottom 2; the layout (6, 4 or 3 fields) decides which
  // are shown, and a second slot of -1 (None) lets the first fill the row.
  var DEFAULT_SLOTS = [0, 1, 4, 8, 7, 5];
  var THREE_SLOTS = [0, -1, 4, -1, 9, -1];
  var M = window.PACEMAKER_METRICS || null;
  var BANDS = [0, 81, 179, 260];
  var GAP = 9, MARGIN = 5, BIG = 29, SMALL = 17;

  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
  function icon(id, light, x, y, size) {
    return '<image href="' + METRIC_ICONS + id + (light ? "-light" : "-dark") + '.svg" x="' + x + '" y="' + y + '" width="' + size + '" height="' + size + '"/>';
  }
  // Rough width of text in the watch's condensed font, per pixel of font size.
  function units(textValue) {
    var u = 0;
    for (var i = 0; i < textValue.length; i++) { u += /[0-9]/.test(textValue[i]) ? 0.56 : /[:.]/.test(textValue[i]) ? 0.26 : 0.5; }
    return Math.max(u, 1);
  }
  // Largest font size up to `base` at which the text fits `width`.
  function fit(textValue, base, width) { return Math.min(base, Math.floor(width / units(textValue))); }
  function value(v, x, y, size, anchor) {
    var cls = "s-t" + (v[1] === null ? "" : v[1] ? " s-go" : " s-stop");
    return '<text class="' + cls + '" x="' + x + '" y="' + y + '" font-size="' + size + '" text-anchor="' + anchor + '" dominant-baseline="central">' + esc(v[0]) + "</text>";
  }
  function half(y) { var dy = Math.abs(y - 130); return dy >= 130 ? 0 : Math.sqrt(130 * 130 - dy * dy); }
  function labelText(id) { return M ? M.labels[id] : (id === 4 ? tr("watch_pace", "PACE") : tr("watch_finish", "FINISH")); }

  // A top or bottom band. Two fields: icons at the screen edge, values against the centre line.
  function edge(row, a, b, L, v) {
    var top = BANDS[row === 0 ? 0 : 2], bottom = BANDS[row === 0 ? 1 : 3];
    var y = row === 0 ? bottom - 30 : top + 30;
    var iconEdge = row === 0 ? y - BIG / 2 : y + BIG / 2;
    var out = "";
    if (b >= 0) {
      var iconX = 130 - half(iconEdge) + MARGIN;
      var room = 130 - GAP - (iconX + BIG + MARGIN / 2);
      var size = Math.min(fit(v[a][0], 34, room), fit(v[b][0], 34, room));
      out += '<g data-r="' + (row === 0 ? "top" : "remaining") + '">' + icon(a, L, iconX, y - BIG / 2, BIG) + value(v[a], 130 - GAP, y, size, "end") + "</g>";
      out += '<g data-r="' + (row === 0 ? "top" : "delta") + '">' + icon(b, L, 260 - iconX - BIG, y - BIG / 2, BIG) + value(v[b], 130 + GAP, y, size, "start") + "</g>";
      return out;
    }
    var width = half(iconEdge) * 2 - MARGIN * 2 - BIG - MARGIN / 2;
    var size1 = fit(v[a][0], 42, width);
    var w = units(v[a][0]) * size1;
    var total = BIG + MARGIN / 2 + w;
    var left = 130 - total / 2;
    return '<g data-r="' + (row === 0 ? "top" : "remaining") + '">' + icon(a, L, left, y - BIG / 2, BIG) + value(v[a], left + BIG + MARGIN / 2, y, size1, "start") + "</g>";
  }

  // The middle band: a label (with a small icon) over each value, centred in its column.
  function middle(a, b, L, v) {
    var labelY = 81 + 24, valueY = 81 + 63, out = "";
    var cols = b >= 0 ? [[a, (MARGIN + 130 - GAP) / 2, 130 - GAP - MARGIN, "pace"], [b, 260 - (MARGIN + 130 - GAP) / 2, 130 - GAP - MARGIN, "finish"]] : [[a, 130, 240, "pace"]];
    var size = 999;
    cols.forEach(function (c) { size = Math.min(size, fit(v[c[0]][0], b >= 0 ? 46 : 60, c[2])); });
    cols.forEach(function (c) {
      var text = labelText(c[0]);
      var lw = text.length * 7.2;
      var total = SMALL + MARGIN / 2 + lw;
      var left = c[1] - total / 2;
      out += '<g data-r="' + c[3] + '">' + icon(c[0], L, left, labelY - SMALL / 2, SMALL) +
        '<text class="s-l" x="' + (left + SMALL + MARGIN / 2) + '" y="' + labelY + '" font-size="12" dominant-baseline="central">' + esc(text) + "</text>" +
        value(v[c[0]], c[1], valueY, size, "middle") + "</g>";
    });
    return out;
  }

  function active(slots, fields) {
    var s = slots.slice();
    if (fields === 3 || fields === 4) { s[1] = -1; s[5] = -1; }
    if (fields === 3) { s[3] = -1; }
    return s;
  }

  function screen(id, o, v, slots) {
    var L = o.light, g = [], lines = [];
    var s = active(slots, o.fields);
    g.push('<rect class="s-bg" width="260" height="260"/>');
    lines.push('<line x1="0" y1="81" x2="260" y2="81"/><line x1="0" y1="179" x2="260" y2="179"/>');
    [0, 1, 2].forEach(function (r) {
      var a = s[r * 2], b = s[r * 2 + 1];
      if (a < 0) { return; }
      if (b >= 0) { lines.push('<line x1="130" y1="' + BANDS[r] + '" x2="130" y2="' + BANDS[r + 1] + '"/>'); }
      g.push(r === 1 ? middle(a, b, L, v) : edge(r, a, b, L, v));
    });
    return '<svg class="screen" viewBox="0 0 260 260" role="img" aria-label="' + esc(tr("screen_label", "The Pacemaker data field during a 5K race")) + '">' +
      '<defs><clipPath id="clip-' + id + '"><circle cx="130" cy="130" r="130"/></clipPath></defs>' +
      '<g clip-path="url(#clip-' + id + ')">' + g.join("") + '<g class="s-lines">' + lines.join("") + "</g></g></svg>";
  }

  var watches = [];
  document.querySelectorAll("[data-watch]").forEach(function (el, i) {
    var o = {
      light: el.dataset.light === "true",
      miles: el.dataset.miles === "true",
      fields: Number(el.dataset.fields) || 6
    };
    var host = el.querySelector(".watch-bezel");
    watches.push({ el: el, host: host, o: o, id: "w" + i, slots: null, region: null });
  });

  function paint(w) {
    var slots = w.slots || (w.o.fields === 3 ? THREE_SLOTS : DEFAULT_SLOTS);
    w.el.classList.toggle("is-light", w.o.light);
    w.host.innerHTML = screen(w.id, w.o, values(w.o.miles), slots);
    if (w.region !== null) {
      w.host.querySelectorAll("[data-r]").forEach(function (g) { g.classList.toggle("is-on", g.getAttribute("data-r") === w.region); });
    }
  }
  function paintAll() { watches.forEach(paint); }

  var paused = reduceMotion;
  paintAll();
  setInterval(function () { if (!paused && !document.hidden) { step(1); paintAll(); } }, 1000);

  // ───────── Explore toggles ─────────
  var explore = document.querySelector(".explore");
  var main = watches.filter(function (w) { return w.el.classList.contains("watch--explore"); })[0];
  document.querySelectorAll("[data-toggle]").forEach(function (btn) {
    var key = btn.dataset.toggle;
    var label = btn.querySelector(".toggle-v");
    function sync(on) {
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      label.textContent = on ? label.dataset.on : label.dataset.off;
    }
    if (key === "paused") { sync(paused); }
    btn.addEventListener("click", function () {
      var on = btn.getAttribute("aria-pressed") !== "true";
      sync(on);
      if (key === "paused") { paused = on; return; }
      if (!main) { return; }
      if (key === "light") { main.o.light = on; }
      if (key === "miles") { main.o.miles = on; }
      if (key === "fields") { main.o.fields = on ? 3 : 6; }
      paint(main);
    });
  });

  var items = document.querySelectorAll("[data-explore] button");
  function focus(region) {
    if (!main) { return; }
    main.el.classList.toggle("is-focus", !!region);
    main.region = region || null;
    main.host.querySelectorAll("[data-r]").forEach(function (g) {
      g.classList.toggle("is-on", g.getAttribute("data-r") === region);
    });
  }
  items.forEach(function (b) {
    b.addEventListener("click", function () {
      var was = b.classList.contains("is-active");
      items.forEach(function (x) { x.classList.remove("is-active"); });
      if (!was) {
        b.classList.add("is-active");
        // Every region exists in the 6-field layout, so switch back to it.
        if (main && main.o.fields !== 6) { main.o.fields = 6; paint(main); syncFields(); }
        focus(b.dataset.region);
      } else {
        focus(null);
      }
    });
  });
  function syncFields() {
    var btn = document.querySelector('[data-toggle="fields"]');
    if (btn) { btn.setAttribute("aria-pressed", "false"); btn.querySelector(".toggle-v").textContent = btn.querySelector(".toggle-v").dataset.off; }
  }
  if (explore) { explore.setAttribute("data-ready", ""); }

  // ───────── Setup codes (the app's source/SetupCode.mc, scripts/setup_code.py) ─────────
  // URL-safe base64 of: version byte, key/varint pairs, CRC-8 (poly 0x07).
  var SetupCode = {
    crc8: function (bytes) {
      var crc = 0;
      bytes.forEach(function (byte) {
        crc ^= byte;
        for (var i = 0; i < 8; i++) { crc = crc & 0x80 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff; }
      });
      return crc;
    },
    seconds: function (text) {
      var t = String(text).trim();
      if (!t) { return 0; }
      if (!/^\d+(:\d+){0,2}$/.test(t)) { return null; }
      var total = 0;
      t.split(":").forEach(function (part) { total = total * 60 + Number(part); });
      return total > 0 && total <= 999999 ? total : null;
    },
    durationText: function (value) {
      if (value <= 0) { return ""; }
      var m = Math.floor(value / 60), sec = String(value % 60).padStart(2, "0");
      return m >= 60 ? Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0") + ":" + sec : m + ":" + sec;
    },
    toNumber: function (type, value) {
      if (type === "boolean") { return value ? 1 : 0; }
      if (type === "thousandths") { return Math.round(Number(value) * 1000); }
      if (type === "duration") { return SetupCode.seconds(value); }
      if (type === "plusOne") { return Number(value) + 1; }
      return Number(value);
    },
    fromNumber: function (type, value) {
      if (type === "boolean") { return value !== 0; }
      if (type === "thousandths") { return value / 1000; }
      if (type === "duration") { return SetupCode.durationText(value); }
      if (type === "plusOne") { return value - 1; }
      return value;
    },
    // Settings that can't be encoded (a malformed time) are left out, so the watch keeps its own.
    encode: function (settings, keys) {
      var bytes = [1];
      keys.forEach(function (k) {
        if (!(k.property in settings)) { return; }
        var n = SetupCode.toNumber(k.type, settings[k.property]);
        if (n === null || !isFinite(n) || n < 0) { return; }
        bytes.push(k.key);
        do { var byte = n & 0x7f; n = Math.floor(n / 128); bytes.push(n ? byte | 0x80 : byte); } while (n);
      });
      bytes.push(SetupCode.crc8(bytes));
      var binary = bytes.map(function (b) { return String.fromCharCode(b); }).join("");
      return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    },
    decode: function (code, keys) {
      var data;
      try {
        var clean = String(code).replace(/\s+/g, "").replace(/=+$/, "").replace(/-/g, "+").replace(/_/g, "/");
        var binary = atob(clean + "===".slice(0, (4 - clean.length % 4) % 4));
        data = Array.prototype.map.call(binary, function (c) { return c.charCodeAt(0); });
      } catch (e) { return null; }
      if (data.length < 2 || data[0] !== 1 || SetupCode.crc8(data.slice(0, -1)) !== data[data.length - 1]) { return null; }
      var byKey = {}, out = {}, i = 1;
      keys.forEach(function (k) { byKey[k.key] = k; });
      while (i < data.length - 1) {
        var key = data[i++], value = 0, shift = 0, byte;
        do {
          if (i >= data.length - 1) { return null; }
          byte = data[i++];
          value += (byte & 0x7f) * Math.pow(2, shift);
          shift += 7;
        } while (byte & 0x80);
        if (byKey[key]) { out[byKey[key].property] = SetupCode.fromNumber(byKey[key].type, value); }
      }
      return out;
    }
  };
  window.PacemakerSetupCode = SetupCode;

  // ───────── Composer: build your screen and get a setup code ─────────
  var composer = document.querySelector("[data-composer]");
  var built = watches.filter(function (w) { return w.el.classList.contains("watch--composer"); })[0];
  if (composer && built && M && M.settings) {
    composer.hidden = false;
    var S = M.settings;
    var SLOT_KEYS = ["topMetric1", "topMetric2", "middleMetric1", "middleMetric2", "bottomMetric1", "bottomMetric2"];
    var STORE = "pacemaker.setup";
    var state;
    function defaults() { return JSON.parse(JSON.stringify(S.defaults)); }
    function load(values) {
      state = defaults();
      Object.keys(values || {}).forEach(function (k) { if (k in state) { state[k] = values[k]; } });
    }
    var linked = new URLSearchParams(location.search).get("code");
    var fromLink = linked ? SetupCode.decode(linked, S.keys) : null;
    if (fromLink) { load(fromLink); } else {
      try { load(JSON.parse(localStorage.getItem(STORE) || "null")); } catch (e) { load(null); }
    }

    var selects = Array.prototype.slice.call(composer.querySelectorAll("select[data-slot]"));
    var rows = Array.prototype.slice.call(composer.querySelectorAll("[data-slot-row]"));
    var layoutButtons = Array.prototype.slice.call(composer.querySelectorAll("[data-layout]"));
    var target = 0;
    var GROUP_ORDER = [7, 1, 0, 3, 2, 4, 5, 6];
    var options = "";
    GROUP_ORDER.forEach(function (g) {
      options += '<optgroup label="' + esc(M.groupNames[g]) + '">';
      M.order.forEach(function (id) {
        if (M.groups[id] === g) { options += '<option value="' + id + '">' + esc(M.names[id]) + "</option>"; }
      });
      options += "</optgroup>";
    });

    // Goal and option controls, from the app's own settings and translations
    function control(prop) {
      var type = S.types[prop], text = M.settingText[prop], id = "set-" + prop;
      var html = '<label class="setting" data-setting="' + prop + '" for="' + id + '"><span>' + esc(text.title) + "</span>";
      if (type === "list") {
        html += '<select id="' + id + '">' + S.values[prop].map(function (v, i) { return '<option value="' + v + '">' + esc(text.options[i]) + "</option>"; }).join("") + "</select>";
      } else if (type === "boolean") {
        html += '<input id="' + id + '" type="checkbox">';
      } else if (type === "numeric") {
        html += '<input id="' + id + '" type="number" min="0" max="1000" step="any" inputmode="decimal" placeholder="' + esc(text.prompt) + '">';
      } else {
        html += '<input id="' + id + '" type="text" inputmode="numeric" autocomplete="off" placeholder="' + esc(text.prompt) + '">';
      }
      return html + "</label>";
    }
    ["goal", "options"].forEach(function (group) {
      composer.querySelector('[data-settings="' + group + '"]').innerHTML = S[group].map(control).join("");
    });
    var inputs = {};
    S.goal.concat(S.options).forEach(function (prop) {
      var el = composer.querySelector("#set-" + prop);
      inputs[prop] = el;
      el.addEventListener(el.type === "text" || el.type === "number" ? "input" : "change", function () {
        var type = S.types[prop];
        state[prop] = type === "boolean" ? el.checked : type === "list" ? Number(el.value)
          : type === "numeric" ? (Number(el.value) > 0 && Number(el.value) <= 1000 ? Number(el.value) : 0) : el.value;
        update(false);
      });
    });

    function syncInputs() {
      Object.keys(inputs).forEach(function (prop) {
        var el = inputs[prop], type = S.types[prop];
        if (type === "boolean") { el.checked = !!state[prop]; }
        else if (type === "numeric") { el.value = state[prop] ? String(state[prop]) : ""; }
        else { el.value = String(state[prop]); }
      });
      selects.forEach(function (s, i) { s.value = String(state[SLOT_KEYS[i]]); });
    }
    function markTarget() {
      selects.forEach(function (s, i) { s.parentNode.classList.toggle("is-target", i === target); });
    }

    function code() { return SetupCode.encode(state, S.keys); }
    function update(syncAll) {
      if (syncAll) { syncInputs(); }
      var fields = state.layout;
      var shown = active([0, 1, 2, 3, 4, 5], fields);
      rows.forEach(function (row, i) { row.hidden = shown[i] < 0; });
      if (shown[target] < 0) { target = 0; }
      layoutButtons.forEach(function (b) { b.setAttribute("aria-pressed", Number(b.dataset.layout) === fields ? "true" : "false"); });
      // Only the settings that matter for the goal type and race
      composer.querySelector('[data-setting="customDistance"]').hidden = state.goalRace !== 0;
      composer.querySelector('[data-setting="goalTime"]').hidden = state.goalType !== 0;
      composer.querySelector('[data-setting="goalPace"]').hidden = state.goalType !== 1;
      ["goalTime", "goalPace"].forEach(function (p) { inputs[p].classList.toggle("is-invalid", SetupCode.seconds(state[p]) === null); });
      composer.querySelectorAll("[data-metric]").forEach(function (b) {
        var id = Number(b.dataset.metric);
        b.classList.toggle("is-picked", SLOT_KEYS.some(function (k, i) { return shown[i] >= 0 && state[k] === id; }));
      });
      built.slots = SLOT_KEYS.map(function (k) { return state[k]; });
      built.o.fields = fields;
      paint(built);
      var c = code();
      composer.querySelectorAll("[data-code]").forEach(function (el) { el.textContent = c; });
      markTarget();
      try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* private mode */ }
    }

    selects.forEach(function (s, i) {
      // Second slots can be empty, as in the app's settings.
      s.innerHTML = (i % 2 ? '<option value="-1">' + esc(M.none) + "</option>" : "") + options;
      s.addEventListener("focus", function () { target = i; markTarget(); });
      s.addEventListener("change", function () { state[SLOT_KEYS[i]] = Number(s.value); target = i; update(false); });
    });
    layoutButtons.forEach(function (b) {
      b.addEventListener("click", function () { state.layout = Number(b.dataset.layout); update(true); });
    });
    document.querySelectorAll("[data-metric]").forEach(function (b) {
      b.addEventListener("click", function () {
        state[SLOT_KEYS[target]] = Number(b.dataset.metric);
        var shown = active([0, 1, 2, 3, 4, 5], state.layout).filter(function (x) { return x >= 0; });
        target = shown[(shown.indexOf(target) + 1) % shown.length];
        update(true);
        if (window.innerWidth < 860) { built.el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" }); }
      });
    });

    function toast(btn) {
      var old = btn.textContent;
      btn.textContent = M.copied;
      setTimeout(function () { btn.textContent = old; }, 1500);
    }
    function copy(text, btn) {
      if (navigator.clipboard) { navigator.clipboard.writeText(text).then(function () { toast(btn); }, function () { window.prompt("", text); }); }
      else { window.prompt("", text); }
    }
    composer.querySelectorAll("[data-copy]").forEach(function (btn) {
      btn.addEventListener("click", function () { copy(code(), btn); });
    });
    var linkBtn = composer.querySelector("[data-copy-link]");
    linkBtn.addEventListener("click", function () { copy(location.origin + location.pathname + "?code=" + code() + "#setup", linkBtn); });
    composer.querySelector("[data-composer-reset]").addEventListener("click", function () { load(null); target = 0; update(true); });
    var result = composer.querySelector("[data-load-result]");
    composer.querySelector("[data-load]").addEventListener("click", function () {
      var loaded = SetupCode.decode(composer.querySelector("[data-load-input]").value, S.keys);
      if (!loaded) { result.textContent = M.loadBad; return; }
      load(loaded);
      result.textContent = M.loadOk;
      update(true);
    });
    var lightBtn = composer.querySelector("[data-composer-light]");
    lightBtn.addEventListener("click", function () {
      var on = lightBtn.getAttribute("aria-pressed") !== "true";
      lightBtn.setAttribute("aria-pressed", on ? "true" : "false");
      var v = lightBtn.querySelector(".toggle-v");
      v.textContent = on ? v.dataset.on : v.dataset.off;
      built.o.light = on;
      paint(built);
    });
    update(true);
    if (fromLink) { composer.scrollIntoView({ block: "start" }); }
  }

  // ───────── Nav ─────────
  var nav = document.querySelector("[data-nav]");
  var menu = document.querySelector("[data-nav-menu]");
  function onScroll() { nav.classList.toggle("is-scrolled", window.scrollY > 12); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  if (menu) {
    menu.addEventListener("click", function () {
      var open = !nav.classList.contains("is-open");
      nav.classList.toggle("is-open", open);
      menu.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.querySelectorAll(".nav-links a").forEach(function (a) {
      a.addEventListener("click", function () { nav.classList.remove("is-open"); menu.setAttribute("aria-expanded", "false"); });
    });
  }

  // ───────── Device search ─────────
  var search = document.querySelector("[data-device-search]");
  var devices = document.querySelector("[data-devices]");
  var empty = document.querySelector("[data-devices-empty]");
  var more = document.querySelector("[data-devices-more]");
  function norm(s) { return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  if (devices && more) {
    devices.classList.add("is-collapsed");
    more.addEventListener("click", function () { devices.classList.remove("is-collapsed"); });
  }
  if (search && devices) {
    search.addEventListener("input", function () {
      var q = norm(search.value), any = false;
      devices.classList.toggle("is-collapsed", !q && devices.dataset.expanded !== "true");
      if (q) { devices.classList.remove("is-collapsed"); }
      devices.querySelectorAll(".family").forEach(function (f) {
        var famMatch = q && norm(f.dataset.family).indexOf(q) === 0, shown = 0;
        f.querySelectorAll("li").forEach(function (li) {
          var hit = !q || famMatch || norm(f.dataset.family + " " + li.textContent).indexOf(q) !== -1 || norm(li.textContent).indexOf(q) !== -1;
          li.hidden = !hit;
          li.classList.toggle("is-match", !!q && hit);
          if (hit) { shown++; }
        });
        f.hidden = shown === 0;
        if (shown) { any = true; }
      });
      empty.hidden = any;
    });
  }

  // ───────── Setup guide: turn the README's per-model sections into tabs ─────────
  var guideSource = document.querySelector("[data-guide-source]");
  if (guideSource) {
    var groups = [], cur = null, pendingAnchors = [], tip = null;
    Array.prototype.slice.call(guideSource.children).forEach(function (el) {
      var anchors = Array.prototype.slice.call(el.querySelectorAll("a[name]"));
      if (el.tagName === "P" && anchors.length && !el.textContent.trim()) {
        anchors.forEach(function (a) { pendingAnchors.push(a.getAttribute("name")); });
        return;
      }
      if (el.tagName === "H4") {
        cur = { title: el.textContent.trim(), nodes: [el], anchors: pendingAnchors };
        pendingAnchors = [];
        groups.push(cur);
        return;
      }
      if (el.tagName === "BLOCKQUOTE") { tip = el; return; }
      if (cur) { cur.nodes.push(el); }
    });

    if (groups.length > 1) {
      var ui = document.createElement("div");
      ui.className = "guide-ui";
      var tabs = document.createElement("div");
      tabs.className = "guide-tabs";
      tabs.setAttribute("role", "tablist");
      tabs.setAttribute("aria-orientation", "vertical");
      var panel = document.createElement("div");
      panel.className = "guide-panel";
      panel.setAttribute("role", "tabpanel");
      panel.id = "guide-panel";
      panel.tabIndex = 0;
      // Phones: a native picker in place of the tab list (CSS shows one or the other).
      var pick = document.createElement("div");
      pick.className = "guide-pick";
      var pickLabel = document.createElement("label");
      pickLabel.htmlFor = "guide-select";
      pickLabel.textContent = tr("your_watch", "Your watch");
      var pickSelect = document.createElement("select");
      pickSelect.id = "guide-select";
      pick.appendChild(pickLabel); pick.appendChild(pickSelect);
      pickSelect.addEventListener("change", function () { select(Number(pickSelect.value), false); });

      ui.appendChild(pick); ui.appendChild(tabs); ui.appendChild(panel);

      var tabEls = groups.map(function (g, i) {
        var t = document.createElement("button");
        t.type = "button";
        t.className = "guide-tab";
        t.id = "guide-tab-" + i;
        t.setAttribute("role", "tab");
        t.setAttribute("aria-controls", "guide-panel");
        var label = g.title.replace(/^Option [A-Z]:\s*/i, "").replace(/^Using the\s+/i, "");
        // The phone app method is the easiest; translations name it plainly.
        var rec = g.anchors.indexOf("install-phone-app") !== -1;
        label = label.replace(/\s*\(recommended\)/i, "");
        t.textContent = label;
        if (rec) { var r = document.createElement("span"); r.className = "rec"; r.textContent = tr("easiest", "Easiest"); t.appendChild(r); }
        var opt = document.createElement("option");
        opt.value = String(i);
        opt.textContent = label;
        pickSelect.appendChild(opt);
        t.addEventListener("click", function () { select(i, true); });
        t.addEventListener("keydown", function (e) {
          var n = null;
          if (e.key === "ArrowDown" || e.key === "ArrowRight") { n = (i + 1) % groups.length; }
          if (e.key === "ArrowUp" || e.key === "ArrowLeft") { n = (i - 1 + groups.length) % groups.length; }
          if (n !== null) { e.preventDefault(); select(n, true); tabEls[n].focus(); }
        });
        tabs.appendChild(t);
        return t;
      });

      // Keep the README anchors (#install-va4, #othermodels…) alive as invisible targets.
      var anchorHost = document.createElement("div");
      groups.forEach(function (g) {
        g.anchors.forEach(function (name) { var a = document.createElement("a"); a.id = name; anchorHost.appendChild(a); });
      });

      var select = function (i, fromUser) {
        tabEls.forEach(function (t, j) {
          t.setAttribute("aria-selected", String(j === i));
          t.tabIndex = j === i ? 0 : -1;
        });
        panel.setAttribute("aria-labelledby", tabEls[i].id);
        pickSelect.value = String(i);
        panel.innerHTML = "";
        groups[i].nodes.forEach(function (n) { panel.appendChild(n.cloneNode(true)); });
        if (tip) { var tc = tip.cloneNode(true); tc.classList.add("guide-tip"); panel.appendChild(tc); }
        if (fromUser && window.matchMedia("(max-width: 860px)").matches) {
          panel.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
        }
      };

      guideSource.innerHTML = "";
      guideSource.appendChild(anchorHost);
      guideSource.appendChild(ui);

      var fromHash = function () {
        var h = location.hash.slice(1);
        try { h = decodeURIComponent(h); } catch (e) { /* leave malformed fragments as-is */ }
        for (var i = 0; i < groups.length; i++) {
          if (groups[i].anchors.indexOf(h) !== -1) {
            select(i, false);
            document.querySelector("[data-guide]").scrollIntoView({ block: "start" });
            return true;
          }
        }
        return false;
      };
      if (!fromHash()) { select(0, false); }
      window.addEventListener("hashchange", fromHash);
    }
  }

  // ───────── Language menu: close on outside click or Escape ─────────
  var langMenu = document.querySelector("[data-lang-menu]");
  if (langMenu) {
    document.addEventListener("click", function (e) { if (langMenu.open && !langMenu.contains(e.target)) { langMenu.open = false; } });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && langMenu.open) { langMenu.open = false; langMenu.querySelector("summary").focus(); } });
  }

  // ───────── Languages marquee ─────────
  var langs = document.querySelector("[data-langs-pause]");
  if (langs) {
    langs.addEventListener("click", function () {
      var p = langs.getAttribute("aria-pressed") !== "true";
      langs.setAttribute("aria-pressed", p ? "true" : "false");
      langs.textContent = p ? tr("play", "Play") : tr("pause", "Pause");
      langs.parentElement.classList.toggle("is-paused", p);
    });
  }
})();

/* Setup codes, byte for byte as the app's scripts/setup_code.py makes them and source/SetupCode.mc reads them:
   URL-safe base64 of a version byte, key/varint pairs, byte blobs (keys 64 and up, a varint of their length first)
   and a CRC-8. Also what the pages do with anything read back (a code, a link, what the browser remembered): make it
   a whole, valid setup, the way the watch would read it. Held to the watch by tests/watch-agreement.test.mjs. */
(function (root) {
  "use strict";

  var BLOB = { plan: 64, screens: 65, styles: 66 };
  // RacePlan.Kind: the bit for each alert. Never reorder.
  var ALERTS = ["finish", "stop", "gel", "note", "last", "half", "quarter", "pass", "hr", "slow", "fast", "slip", "back", "drink", "split", "clock"];
  var SPLITS = [1, 2, 5, 10];
  var LASTS = [10000, 5000, 3000, "mile", 1000, 400];
  var SLOTS_USED = { 2: [0, 4], 3: [0, 2, 4], 4: [0, 2, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };
  var MAX_STOPS = 24, MAX_NOTES = 6, NOTE_LENGTH = 16, MAX_SCREENS = 5, MAX_LENGTH = 600;
  // The highest Metric.Id (source/Metric.mc), and the choices the watch accepts (source/Settings.mc, RacePlan.mc)
  var LAST_METRIC = 64;
  var SMOOTHING = [-1, 0, 3, 5, 10, 30, 60], SCREEN_SECONDS = [5, 10, 15, 20, 30], SHOW_OPTIONS = [3, 5, 8, 10];
  var GOAL_COLOURS = [0, 1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13, 14], FILL = 10;
  var SLOT_KEYS = ["topMetric1", "topMetric2", "middleMetric1", "middleMetric2", "bottomMetric1", "bottomMetric2", "middleMetric3"];

  // The watch's own defaults (source/RacePlan.mc): a code whose plan is this one leaves the plan out
  function defaultPlan() {
    return {
      alerts: ["finish", "stop", "gel", "note", "last", "half", "drink"], buzz: true, show: 5, splits: [5], lasts: [1000],
      clock: 30, hr: 170, gelOn: false, gelBy: "time", gelMinutes: 40, gelMetres: 8000, gelWaits: true,
      drinkOn: false, drinkMinutes: 20, warning: 200, stops: [], notes: []
    };
  }

  function crc8(bytes) {
    var crc = 0;
    for (var j = 0; j < bytes.length; j++) {
      crc ^= bytes[j];
      for (var i = 0; i < 8; i++) { crc = crc & 0x80 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff; }
    }
    return crc;
  }
  function seconds(text) {
    var t = String(text).trim();
    if (!t) { return 0; }
    if (!/^\d+(:\d+){0,2}$/.test(t)) { return null; }
    var total = 0;
    t.split(":").forEach(function (part) { total = total * 60 + Number(part); });
    return total > 0 && total <= 999999 ? total : null;
  }
  function durationText(value) {
    if (value <= 0) { return ""; }
    var m = Math.floor(value / 60), sec = String(value % 60).padStart(2, "0");
    return m >= 60 ? Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0") + ":" + sec : m + ":" + sec;
  }
  function toNumber(type, value) {
    if (type === "boolean") { return value ? 1 : 0; }
    if (type === "thousandths") { return Math.round(Number(value) * 1000); }
    if (type === "duration") { return seconds(value); }
    if (type === "plusOne") { return Number(value) + 1; }
    return Number(value);
  }
  function fromNumber(type, value) {
    if (type === "boolean") { return value !== 0; }
    if (type === "thousandths") { return value / 1000; }
    // Past the watch's limit there is no goal to show or to write back
    if (type === "duration") { return value <= 999999 ? durationText(value) : ""; }
    if (type === "plusOne") { return value - 1; }
    return value;
  }

  // ───────── A whole, valid setup from whatever was read back ─────────
  var isList = Array.isArray;
  var isMap = function (v) { return !!v && typeof v === "object" && !isList(v); };
  var whole = function (v, low, high, fallback) { return typeof v === "number" && Math.floor(v) === v && v >= low && v <= high ? v : fallback; };
  var among = function (v, list, fallback) { return list.indexOf(v) >= 0 ? v : fallback; };
  var yes = function (v, fallback) { return typeof v === "boolean" ? v : fallback; };
  var chosen = function (v, list, fallback) { return isList(v) ? list.filter(function (x) { return v.indexOf(x) >= 0; }) : fallback; };
  // The first field of a row can't be empty, nor can the one in the middle of three
  var fits = function (metric, slot) { return whole(metric, -1, LAST_METRIC, null) !== null && !(metric === -1 && (slot % 2 === 0 || slot === 6)); };
  // The furthest or longest a code can say (a four-byte number, in tens of metres): the watch keeps it, so this does
  var MOST = 2684354550;
  var distance = function (m) { return typeof m === "number" && m >= 0 && m <= MOST; };

  function tidyPlan(p) {
    var d = defaultPlan();
    if (!isMap(p)) { return d; }
    return {
      alerts: isList(p.alerts) ? p.alerts.filter(function (a, i) { return ALERTS.indexOf(a) >= 0 && p.alerts.indexOf(a) === i; }) : d.alerts,
      buzz: yes(p.buzz, d.buzz), show: among(p.show, SHOW_OPTIONS, d.show),
      splits: chosen(p.splits, SPLITS, d.splits), lasts: chosen(p.lasts, LASTS, d.lasts),
      clock: whole(p.clock, 1, 255, d.clock), hr: whole(p.hr, 1, 255, d.hr),
      gelOn: yes(p.gelOn, d.gelOn), gelBy: p.gelBy === "dist" ? "dist" : "time",
      gelMinutes: whole(p.gelMinutes, 1, MOST, d.gelMinutes), gelMetres: whole(p.gelMetres, 10, MOST, d.gelMetres), gelWaits: yes(p.gelWaits, d.gelWaits),
      drinkOn: yes(p.drinkOn, d.drinkOn), drinkMinutes: whole(p.drinkMinutes, 1, 255, d.drinkMinutes), warning: whole(p.warning, 10, 2550, d.warning),
      stops: (isList(p.stops) ? p.stops : []).filter(function (s) { return isList(s) && distance(s[0]) && whole(s[1], 1, 3, null) !== null; })
        .slice(0, MAX_STOPS).map(function (s) { return [s[0], s[1]]; }),
      notes: (isList(p.notes) ? p.notes : []).filter(function (n) { return isList(n) && distance(n[0]) && typeof n[1] === "string"; })
        // A note cut at the longest the watch's designer takes, never through the middle of an emoji
        .slice(0, MAX_NOTES).map(function (n) { return [n[0], n[1].slice(0, NOTE_LENGTH).replace(/[\ud800-\udbff]$/, "")]; })
    };
  }

  // What the pages do with a setup read from a code, a link or the browser's storage: every setting present and one
  // the watch would take, anything else at the default the watch itself falls back to. A setup the designer made
  // comes through unchanged.
  function tidy(values, defaults) {
    var v = isMap(values) ? values : {}, out = {};
    out.goalRace = v.goalRace === undefined ? defaults.goalRace : whole(v.goalRace, -1, 9, -1);
    out.customDistance = typeof v.customDistance === "number" && v.customDistance > 0 && v.customDistance <= 1000 ? v.customDistance : 0;
    out.goalUnits = v.goalUnits === 1 ? 1 : 0;
    out.goalType = v.goalType === 1 ? 1 : 0;
    ["goalTime", "goalPace"].forEach(function (k) { out[k] = typeof v[k] === "string" ? v[k] : defaults[k]; });
    ["colourByTarget", "whiteLines", "lapCorrection"].forEach(function (k) { out[k] = yes(v[k], defaults[k]); });
    out.layout = whole(v.layout, 2, 7, defaults.layout);
    SLOT_KEYS.forEach(function (k, slot) { out[k] = fits(v[k], slot) ? v[k] : defaults[k]; });
    ["paceSmoothing", "cadenceSmoothing", "heartRateSmoothing", "powerSmoothing"].forEach(function (k) { out[k] = among(v[k], SMOOTHING, defaults[k]); });
    out.titles = v.titles === 1 ? 1 : 0;
    out.aheadColour = among(v.aheadColour, GOAL_COLOURS, defaults.aheadColour);
    out.behindColour = among(v.behindColour, GOAL_COLOURS, defaults.behindColour);
    out.units = whole(v.units, 0, 2, 0);
    out.plan = tidyPlan(v.plan);
    out.screenSeconds = among(v.screenSeconds, SCREEN_SECONDS, 10);
    out.moreScreens = [];
    var screens = isList(v.moreScreens) ? v.moreScreens : [];
    for (var i = 0; i < screens.length && out.moreScreens.length < MAX_SCREENS - 1; i++) {
      var s = screens[i];
      var layout = isMap(s) ? whole(Number(s.layout), 2, 7, null) : null;
      if (layout === null || !isList(s.slots)) { break; }
      // A field a screen doesn't give, or gives wrongly, is the first screen's
      out.moreScreens.push({ layout: layout, slots: SLOT_KEYS.map(function (k, slot) {
        if (SLOTS_USED[layout].indexOf(slot) < 0) { return -1; }
        return fits(s.slots[slot], slot) ? s.slots[slot] : out[k];
      }) });
    }
    out.styles = {};
    Object.keys(isMap(v.styles) ? v.styles : {}).forEach(function (key) {
      var s = v.styles[key], place = Number(key);
      if (!isMap(s) || whole(place, 0, MAX_SCREENS * 7 - 1, null) === null) { return; }
      var style = { show: whole(s.show, 0, 3, 0), average: whole(s.average, 0, 7, 0), colour: whole(s.colour, 0, FILL, 0) };
      if (style.show || style.average || style.colour) { out.styles[place] = style; }
    });
    return out;
  }

  // A code page address: { code, watch }, from "#c=CODE&w=WATCH" or a bare "#CODE"
  function readLink(hash) {
    var raw = String(hash).replace(/^#/, "");
    if (!raw) { return { code: "", watch: "" }; }
    // Not just any "=": a code can carry its own at the end, as padding
    var isLink = function () { return /(^|&)[cw]=/.test(raw); };
    if (!isLink()) {
      // A bare code, or a link whose "=" and "&" a messaging app wrote as %3D and %26
      try { raw = decodeURIComponent(raw); } catch (e) { /* a stray "%": not a code, and the page says so */ }
      if (!isLink()) { return { code: raw, watch: "" }; }
    }
    // "+" is part of a code written in plain base64, not a space. A space a messaging app left on the end goes.
    var params = new URLSearchParams(raw.replace(/\+/g, "%2B"));
    return { code: (params.get("c") || "").trim(), watch: (params.get("w") || "").trim() };
  }

  function varint(out, value) {
    do { var byte = value & 0x7f; value = Math.floor(value / 128); out.push(value ? byte | 0x80 : byte); } while (value);
  }
  // Reads bytes in order; reading past the end throws, which turns the whole code down
  function reader(data) {
    var at = 0;
    var r = {
      left: function () { return data.length - at; },
      byte: function () { if (at >= data.length) { throw new Error("short"); } return data[at++]; },
      number: function () {
        var value = 0, shift = 0, byte;
        do {
          // The watch reads four bytes of a number at most
          if (shift > 21) { throw new Error("long"); }
          byte = r.byte(); value += (byte & 0x7f) * Math.pow(2, shift); shift += 7;
        } while (byte & 0x80);
        return value;
      },
      bytes: function (n) { if (n > r.left()) { throw new Error("short"); } at += n; return data.slice(at - n, at); }
    };
    return r;
  }

  var metres10 = function (m) { return Math.floor(m / 10 + 0.5); };
  function bits(chosen, options) {
    return options.reduce(function (sum, option, i) { return chosen.indexOf(option) >= 0 ? sum + (1 << i) : sum; }, 0);
  }
  function unbits(value, options) { return options.filter(function (_, i) { return value & (1 << i); }); }
  var byDistance = function (a, b) { return a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0); };

  function encodePlan(p) {
    var dist = p.gelBy === "dist";
    var flags = (p.buzz ? 1 : 0) | (p.gelOn ? 2 : 0) | (dist ? 4 : 0) | (p.gelWaits ? 8 : 0) | (p.drinkOn ? 16 : 0);
    var alerts = bits(p.alerts, ALERTS);
    var out = [flags, p.show, alerts & 0xff, alerts >> 8, bits(p.splits, SPLITS), bits(p.lasts, LASTS), p.clock, p.hr];
    varint(out, dist ? metres10(p.gelMetres) : p.gelMinutes);
    out.push(p.drinkMinutes, Math.floor(p.warning / 10));
    var stops = p.stops.slice().sort(byDistance), before = 0;
    out.push(stops.length);
    stops.forEach(function (s) { varint(out, (metres10(s[0]) - before) * 4 + s[1]); before = metres10(s[0]); });
    var notes = p.notes.slice().sort(byDistance);
    out.push(notes.length);
    before = 0;
    notes.forEach(function (n) {
      var text = Array.prototype.slice.call(new TextEncoder().encode(n[1]));
      varint(out, metres10(n[0]) - before);
      out.push(text.length);
      Array.prototype.push.apply(out, text);
      before = metres10(n[0]);
    });
    return out;
  }
  // As RacePlan.read: a plan cut short keeps what came before the cut, and anything after the notes is for later
  // versions
  function decodePlan(data) {
    var p = defaultPlan();
    if (data.length < 8) { return p; }
    var r = reader(data), flags = r.byte();
    p.buzz = !!(flags & 1); p.gelOn = !!(flags & 2); p.gelBy = flags & 4 ? "dist" : "time";
    p.gelWaits = !!(flags & 8); p.drinkOn = !!(flags & 16);
    p.show = among(r.byte(), SHOW_OPTIONS, 5);
    var low = r.byte(), high = r.byte();
    p.alerts = unbits(low + high * 256, ALERTS);
    p.splits = unbits(r.byte(), SPLITS);
    p.lasts = unbits(r.byte(), LASTS);
    p.clock = r.byte() || p.clock; p.hr = r.byte() || p.hr;
    // With no distance given the watch keeps its 40, which by distance is metres
    if (p.gelBy === "dist") { p.gelMetres = 40; }
    // A number too long to read is passed over, and the watch carries on from where it got to
    var every = 0;
    try { every = r.number(); } catch (e) { /* too long, or cut short */ }
    try {
      if (every > 0) { if (p.gelBy === "dist") { p.gelMetres = every * 10; } else { p.gelMinutes = every; } }
      if (r.left() < 3) { return p; }
      p.drinkMinutes = r.byte() || p.drinkMinutes;
      p.warning = r.byte() * 10 || p.warning;
      var at = 0, i, count = r.byte();
      for (i = 0; i < count; i++) {
        var v = r.number();
        at += Math.floor(v / 4);
        if (v % 4 && p.stops.length < MAX_STOPS) { p.stops.push([at * 10, v % 4]); }
      }
      count = r.byte();
      at = 0;
      for (i = 0; i < count; i++) {
        at += r.number();
        var length = r.byte(), text = r.bytes(length);
        if (length && p.notes.length < MAX_NOTES) { p.notes.push([at * 10, new TextDecoder().decode(new Uint8Array(text))]); }
      }
    } catch (e) { /* cut short */ }
    return p;
  }

  // The screens after the first: how many seconds each shows, then each one's layout and the fields it uses
  function encodeScreens(secs, screens) {
    var out = [secs];
    screens.forEach(function (s) {
      out.push(s.layout);
      SLOTS_USED[s.layout].forEach(function (slot) { out.push(s.slots[slot] + 1); });
    });
    return out;
  }
  // As Settings.readScreens: four at most, stopping at anything it can't read
  function decodeScreens(data) {
    var secs = data.length ? data[0] : 10, screens = [];
    for (var at = 1; at < data.length && screens.length < MAX_SCREENS - 1;) {
      var layout = data[at];
      if (!SLOTS_USED[layout] || at + layout >= data.length) { break; }
      var slots = [-1, -1, -1, -1, -1, -1, -1];
      for (var i = 0; i < layout; i++) { slots[SLOTS_USED[layout][i]] = data[at + 1 + i] - 1; }
      screens.push({ layout: layout, slots: slots });
      at += layout + 1;
    }
    return { seconds: among(secs, SCREEN_SECONDS, 10), screens: screens };
  }

  // Fields that differ from the usual, by place (screen * 7 + slot): the length of an entry, then per field its
  // place, show | average << 2, and colour (source/FieldStyle.mc)
  function encodeStyles(styles) {
    var out = [3];
    Object.keys(styles).map(Number).sort(function (a, b) { return a - b; }).forEach(function (place) {
      var s = styles[place], look = (s.show || 0) | (s.average || 0) << 2;
      if (look || s.colour) { out.push(place, look, s.colour || 0); }
    });
    return out.length > 1 ? out : null;
  }
  function decodeStyles(data) {
    var styles = {}, size = data[0];
    for (var at = 1; size >= 3 && at + size <= data.length; at += size) {
      styles[data[at]] = { show: data[at + 1] & 3, average: (data[at + 1] >> 2) & 7, colour: data[at + 2] <= FILL ? data[at + 2] : 0 };
    }
    return styles;
  }

  var same = function (a, b) { return a.length === b.length && a.every(function (x, i) { return x === b[i]; }); };

  // settings: the app's properties, plus optionally `plan`, `moreScreens`, `screenSeconds` and `styles`.
  // Settings that can't be encoded (a malformed time) are left out, so the watch keeps its own.
  function encode(settings, keys) {
    var bytes = [1];
    keys.forEach(function (k) {
      if (!(k.property in settings)) { return; }
      var n = toNumber(k.type, settings[k.property]);
      if (n === null || !isFinite(n) || n < 0) { return; }
      bytes.push(k.key);
      varint(bytes, n);
    });
    var blobs = [];
    if (settings.plan) {
      var plan = encodePlan(settings.plan);
      if (!same(plan, encodePlan(defaultPlan()))) { blobs.push([BLOB.plan, plan]); }
    }
    if (settings.moreScreens && settings.moreScreens.length) {
      blobs.push([BLOB.screens, encodeScreens(settings.screenSeconds || 10, settings.moreScreens)]);
    }
    var styled = settings.styles && encodeStyles(settings.styles);
    if (styled) { blobs.push([BLOB.styles, styled]); }
    blobs.forEach(function (blob) {
      bytes.push(blob[0]);
      varint(bytes, blob[1].length);
      Array.prototype.push.apply(bytes, blob[1]);
    });
    bytes.push(crc8(bytes));
    return btoa(String.fromCharCode.apply(null, bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  // As the watch reads a code: a pasted link to the code page (…/code/#c=CODE&w=…) is read for its code, anything
  // that can't be part of a code (spaces, line breaks, quotes copied with it) is ignored, and a setting given twice
  // (two codes run together) turns the code down. A code without a race plan or more screens clears them.
  function decode(code, keys) {
    var data, text = String(code), at = text.indexOf("#c=");
    if (at >= 0) {
      text = text.slice(at + 3);
      if (text.indexOf("&") >= 0) { text = text.slice(0, text.indexOf("&")); }
    }
    try {
      var clean = text.replace(/[^A-Za-z0-9+\/_-]/g, "").replace(/-/g, "+").replace(/_/g, "/");
      data = Array.prototype.map.call(atob(clean + "===".slice(0, (4 - clean.length % 4) % 4)), function (c) { return c.charCodeAt(0); });
      if (data.length < 2 || data[0] !== 1 || crc8(data.slice(0, -1)) !== data[data.length - 1]) { return null; }
      var byKey = {}, out = {}, seen = {}, r = reader(data.slice(1, -1));
      keys.forEach(function (k) { byKey[k.key] = k; });
      while (r.left() > 0) {
        var key = r.byte(), value = r.number();
        if (key >= 64) {
          var blob = r.bytes(value);
          // A blob this site knows given twice is two codes run together; one it doesn't know is skipped
          if (key === BLOB.plan || key === BLOB.screens || key === BLOB.styles) {
            if (seen[key]) { return null; }
            seen[key] = true;
          }
          if (key === BLOB.plan) { out.plan = decodePlan(blob); }
          if (key === BLOB.screens) {
            var screens = decodeScreens(blob);
            out.screenSeconds = screens.seconds;
            out.moreScreens = screens.screens;
          }
          if (key === BLOB.styles) { out.styles = decodeStyles(blob); }
        } else if (byKey[key]) {
          if (byKey[key].property in out) { return null; }
          out[byKey[key].property] = fromNumber(byKey[key].type, value);
        }
      }
      out.plan = out.plan || defaultPlan();
      out.moreScreens = out.moreScreens || [];
      out.styles = out.styles || {};
      return out;
    } catch (e) { return null; }
  }

  var api = {
    encode: encode, decode: decode, tidy: tidy, readLink: readLink, seconds: seconds, durationText: durationText, crc8: crc8, defaultPlan: defaultPlan,
    ALERTS: ALERTS, SPLITS: SPLITS, LASTS: LASTS, SLOTS_USED: SLOTS_USED,
    LAST_METRIC: LAST_METRIC, SLOT_KEYS: SLOT_KEYS, SMOOTHING: SMOOTHING, SCREEN_SECONDS: SCREEN_SECONDS, SHOW_OPTIONS: SHOW_OPTIONS, GOAL_COLOURS: GOAL_COLOURS,
    MAX_STOPS: MAX_STOPS, MAX_NOTES: MAX_NOTES, NOTE_LENGTH: NOTE_LENGTH, MAX_SCREENS: MAX_SCREENS, MAX_LENGTH: MAX_LENGTH
  };
  root.PacemakerSetupCode = api;
  if (typeof module !== "undefined") { module.exports = api; }
})(typeof window !== "undefined" ? window : globalThis);

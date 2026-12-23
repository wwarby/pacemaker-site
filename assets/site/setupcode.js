/* Setup codes, byte for byte as the app's scripts/setup_code.py makes them and source/SetupCode.mc reads them:
   URL-safe base64 of a version byte, key/varint pairs, byte blobs (keys 64 and up, a varint of their length first)
   and a CRC-8. Checked against the app's script by scripts/setup_code.test.mjs. */
(function (root) {
  "use strict";

  var BLOB = { plan: 64, screens: 65, styles: 66 };
  // RacePlan.Kind: the bit for each alert. Never reorder.
  var ALERTS = ["finish", "stop", "gel", "note", "last", "half", "quarter", "pass", "hr", "slow", "fast", "slip", "back", "drink", "split", "clock"];
  var SPLITS = [1, 2, 5, 10];
  var LASTS = [10000, 5000, 3000, "mile", 1000, 400];
  var SLOTS_USED = { 2: [0, 4], 3: [0, 2, 4], 4: [0, 2, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };
  var MAX_STOPS = 24, MAX_NOTES = 6, NOTE_LENGTH = 16, MAX_SCREENS = 5, MAX_LENGTH = 600;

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
    if (type === "duration") { return durationText(value); }
    if (type === "plusOne") { return value - 1; }
    return value;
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
        do { byte = r.byte(); value += (byte & 0x7f) * Math.pow(2, shift); shift += 7; } while (byte & 0x80);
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
  function decodePlan(data) {
    var r = reader(data), p = defaultPlan(), flags = r.byte();
    p.buzz = !!(flags & 1); p.gelOn = !!(flags & 2); p.gelBy = flags & 4 ? "dist" : "time";
    p.gelWaits = !!(flags & 8); p.drinkOn = !!(flags & 16);
    p.show = r.byte();
    var low = r.byte(), high = r.byte();
    p.alerts = unbits(low + high * 256, ALERTS);
    p.splits = unbits(r.byte(), SPLITS);
    p.lasts = unbits(r.byte(), LASTS);
    p.clock = r.byte(); p.hr = r.byte();
    var every = r.number();
    if (p.gelBy === "dist") { p.gelMetres = every * 10; } else { p.gelMinutes = every; }
    p.drinkMinutes = r.byte(); p.warning = r.byte() * 10;
    var at = 0, i, count = r.byte();
    for (i = 0; i < count; i++) { var v = r.number(); at += Math.floor(v / 4); p.stops.push([at * 10, v % 4]); }
    count = r.byte();
    at = 0;
    for (i = 0; i < count; i++) {
      at += r.number();
      p.notes.push([at * 10, new TextDecoder().decode(new Uint8Array(r.bytes(r.byte())))]);
    }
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
  function decodeScreens(data) {
    var r = reader(data), secs = r.byte(), screens = [];
    while (r.left() > 0) {
      var layout = r.byte(), slots = [-1, -1, -1, -1, -1, -1, -1];
      if (!SLOTS_USED[layout]) { throw new Error("layout"); }
      SLOTS_USED[layout].forEach(function (slot) { slots[slot] = r.byte() - 1; });
      screens.push({ layout: layout, slots: slots });
    }
    return { seconds: secs, screens: screens };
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
      styles[data[at]] = { show: data[at + 1] & 3, average: (data[at + 1] >> 2) & 7, colour: data[at + 2] };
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
          if (seen[key]) { return null; }
          seen[key] = true;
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
    encode: encode, decode: decode, seconds: seconds, durationText: durationText, crc8: crc8, defaultPlan: defaultPlan,
    ALERTS: ALERTS, SPLITS: SPLITS, LASTS: LASTS, SLOTS_USED: SLOTS_USED,
    MAX_STOPS: MAX_STOPS, MAX_NOTES: MAX_NOTES, NOTE_LENGTH: NOTE_LENGTH, MAX_SCREENS: MAX_SCREENS, MAX_LENGTH: MAX_LENGTH
  };
  root.PacemakerSetupCode = api;
  if (typeof module !== "undefined") { module.exports = api; }
})(typeof window !== "undefined" ? window : globalThis);

// The watch's side of a setup code, written again from the watch app's own source (pacemaker source/SetupCode.mc,
// Settings.mc, RacePlan.mc and FieldStyle.mc) and sharing no code with the site. The tests read every code the site
// makes with this, so a change to the site that the watch would read differently fails even when the site still agrees
// with itself. Never import the site's scripts here, and never change it to suit the site: it changes only when the
// watch app does.
//
// The ids, keys and defaults are the newest frozen release's (tests/fixtures/catalogue-<version>.json).
import { readFileSync, readdirSync } from "node:fs";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const versions = readdirSync(new URL("./fixtures/", import.meta.url))
  .map((name) => name.match(/^catalogue-(\d+\.\d+)\.json$/)?.[1])
  .filter(Boolean)
  .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
// The newest release whose ids are frozen: what the watch app in the store understands
export const live = { version: versions.at(-1), catalogue: read(`./fixtures/catalogue-${versions.at(-1)}.json`) };
export const releases = versions.map((version) => ({ version, catalogue: read(`./fixtures/catalogue-${version}.json`), corpus: read(`./fixtures/setup-code-corpus-${version}.json`) }));

const VERSION = 1;
const RACE_METRES = [0, 1609.344, 5000, 8046.72, 10000, 15000, 16093.44, 21097.5, 42195, 50000];
const SLOTS = ["topMetric1", "topMetric2", "middleMetric1", "middleMetric2", "bottomMetric1", "bottomMetric2", "middleMetric3"];
const LAST_METRIC = 64;
const GOAL_LIMIT = 999999;

function crc8(bytes, count) {
  let crc = 0;
  for (let i = 0; i < count; i++) {
    crc ^= bytes[i];
    for (let bit = 0; bit < 8; bit++) crc = crc & 0x80 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff;
  }
  return crc;
}

// SetupCode.decode: only "#c=" marks a link to the code page, then everything that can't be part of a code goes
function bytesOf(code) {
  let text = code;
  const start = text.indexOf("#c=");
  if (start >= 0) {
    text = text.slice(start + 3);
    const end = text.indexOf("&");
    if (end >= 0) text = text.slice(0, end);
  }
  const clean = [...text].filter((c) => /^[A-Za-z0-9+/_-]$/.test(c)).join("");
  if (!clean.length || clean.length % 4 === 1) return null;
  return [...Buffer.from(clean, "base64url")];
}

// SetupCode.parse: { settings by key number, blobs by key number }, or null for a code the watch turns down
function parse(bytes, known, blobKeys) {
  const size = bytes.length;
  if (size < 2 || bytes[0] !== VERSION || crc8(bytes, size - 1) !== bytes[size - 1]) return null;
  const end = size - 1;
  const settings = new Map();
  const blobs = new Map();
  let i = 1;
  while (i < end) {
    const key = bytes[i++];
    let value = 0;
    let shift = 0;
    let more = true;
    while (more) {
      if (i >= end || shift > 21) return null;
      value |= (bytes[i] & 0x7f) << shift;
      more = (bytes[i++] & 0x80) !== 0;
      shift += 7;
    }
    let into = null;
    let stored = value;
    if (key >= 64) {
      if (value < 0 || i + value > end) return null;
      stored = bytes.slice(i, i + value);
      i += value;
      if (blobKeys.includes(key)) into = blobs;
    } else if (known.has(key)) into = settings;
    if (into) {
      if (into.has(key)) return null;
      into.set(key, stored);
    }
  }
  return { settings, blobs };
}

// Settings.parseDuration
function duration(text) {
  if (!/^ *\d+(:\d+){0,2} *$/.test(text)) return null;
  const total = text.trim().split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
  return total > 0 && total <= GOAL_LIMIT ? total : null;
}

function durationText(seconds) {
  if (seconds <= 0) return "";
  const s = String(seconds % 60).padStart(2, "0");
  const m = Math.floor(seconds / 60);
  return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

// RacePlan.read
function plan(bytes) {
  const p = {
    buzz: true, gelOn: false, gelByDistance: false, gelWaits: true, drinkOn: false, show: 5, alerts: 0x203f, splitSet: 4,
    lastSet: 16, clock: 30, hr: 170, gelEvery: 40, drinkMinutes: 20, warning: 200, stops: [], notes: [],
  };
  const size = bytes.length;
  if (size < 8) return p;
  const flags = bytes[0];
  Object.assign(p, {
    buzz: (flags & 1) !== 0, gelOn: (flags & 2) !== 0, gelByDistance: (flags & 4) !== 0, gelWaits: (flags & 8) !== 0,
    drinkOn: (flags & 16) !== 0, show: [3, 5, 8, 10].includes(bytes[1]) ? bytes[1] : 5, alerts: bytes[2] | (bytes[3] << 8),
    splitSet: bytes[4] & 15, lastSet: bytes[5] & 63, clock: bytes[6] || 30, hr: bytes[7] || 170,
  });
  let at = 8;
  const number = () => {
    let value = 0;
    for (let shift = 0; at < size && shift <= 21; shift += 7) {
      const b = bytes[at++];
      value |= (b & 0x7f) << shift;
      if (!(b & 0x80)) return value;
    }
    return null;
  };
  const every = number();
  if (every) p.gelEvery = p.gelByDistance ? every * 10 : every;
  if (at + 2 >= size) return p;
  p.drinkMinutes = bytes[at] || 20;
  p.warning = bytes[at + 1] * 10 || 200;
  const stops = bytes[at + 2];
  at += 3;
  let metres = 0;
  for (let i = 0; i < stops; i++) {
    const value = number();
    if (value === null) return p;
    metres += (value >> 2) * 10;
    if (value & 3 && p.stops.length < 24) p.stops.push([metres, value & 3]);
  }
  if (at >= size) return p;
  const notes = bytes[at++];
  metres = 0;
  for (let i = 0; i < notes; i++) {
    const delta = number();
    if (delta === null || at >= size) return p;
    metres += delta * 10;
    const length = bytes[at++];
    if (at + length > size) return p;
    if (length > 0 && p.notes.length < 6) p.notes.push([metres, Buffer.from(bytes.slice(at, at + length)).toString("utf8")]);
    at += length;
  }
  return p;
}

// Settings.readScreens: each screen is its layout and seven slots, from the first screen's where a byte is no use
function screens(bytes, first, slotsUsed) {
  const out = { seconds: 10, screens: [] };
  if (!bytes || !bytes.length) return out;
  if ([5, 10, 15, 20, 30].includes(bytes[0])) out.seconds = bytes[0];
  let at = 1;
  while (at < bytes.length && out.screens.length < 4) {
    const count = bytes[at];
    if (count < 2 || count > 7 || at + count >= bytes.length) break;
    at++;
    const slots = [...first];
    slotsUsed[count].forEach((slot, i) => {
      const metric = bytes[at + i] - 1;
      if (metric >= -1 && metric <= LAST_METRIC && !(metric === -1 && (slot % 2 === 0 || slot === 6))) slots[slot] = metric;
    });
    at += count;
    out.screens.push({ layout: count, slots });
  }
  return out;
}

// FieldStyle.read: by place (screen * 7 + slot). There are five screens at most, so a place past 34 is never drawn
// and is left out here.
function styles(bytes) {
  const out = {};
  if (!bytes || !bytes.length || bytes[0] < 3) return out;
  for (let at = 1; at + bytes[0] <= bytes.length; at += bytes[0]) {
    const show = bytes[at + 1] & 3;
    const average = (bytes[at + 1] >> 2) & 7;
    const colour = bytes[at + 2] <= 10 ? bytes[at + 2] : 0;
    if (bytes[at] >= 35) continue;
    if (show || average || colour) out[bytes[at]] = { show, average, colour };
    else delete out[bytes[at]];
  }
  return out;
}

// SetupCode.apply: the properties the watch holds after taking a code, on a watch with `before` (its defaults unless
// given), and the three blobs. Null when it says the code is not recognised.
export function watchApplies(code, catalogue = live.catalogue, before = catalogue.defaults) {
  const bytes = bytesOf(code);
  if (!bytes) return null;
  const table = new Map(catalogue.keys.map((k) => [k.key, k]));
  const parsed = parse(bytes, table, Object.values(catalogue.blobs));
  if (!parsed) return null;
  const properties = { ...before };
  for (const [key, value] of parsed.settings) {
    const { property, type } = table.get(key);
    if (type === "boolean") properties[property] = value !== 0;
    else if (type === "thousandths") properties[property] = value / 1000;
    else if (type === "duration") properties[property] = durationText(value);
    else if (type === "plusOne") properties[property] = value - 1;
    else properties[property] = value;
  }
  const blob = (name) => parsed.blobs.get(catalogue.blobs[name]);
  return { properties, blobs: { racePlan: blob("racePlan"), moreScreens: blob("moreScreens"), fieldStyles: blob("fieldStyles") } };
}

// Settings.load: what the watch actually runs with. Null when the code is turned down.
export function watchShows(code, catalogue = live.catalogue) {
  const applied = watchApplies(code, catalogue);
  if (!applied) return null;
  const p = applied.properties;
  const within = (value, low, high, fallback) => (value >= low && value <= high ? value : fallback);
  const unit = p.goalUnits === 1 ? 1609.344 : 1000;
  let distance = null;
  if (p.goalRace === 0) distance = p.customDistance > 0 && p.customDistance <= 1000 ? p.customDistance * unit : null;
  else if (p.goalRace > 0 && p.goalRace < RACE_METRES.length) distance = RACE_METRES[p.goalRace];
  let time = null;
  let pace = null;
  if (p.goalType === 1) {
    const seconds = duration(p.goalPace);
    pace = seconds === null ? null : seconds / unit;
    time = pace !== null && distance !== null ? Math.round(pace * distance * 1000) : null;
  } else {
    const seconds = duration(p.goalTime);
    time = seconds === null ? null : seconds * 1000;
  }
  const goalColour = (value, fallback) => ((value >= 0 && value <= 5) || (value >= 8 && value <= 14) ? value : fallback);
  const slots = SLOTS.map((key, i) => {
    const metric = p[key];
    const bad = metric < -1 || metric > LAST_METRIC || (metric === -1 && (i % 2 === 0 || i === 6));
    return bad ? catalogue.defaults[key] : metric;
  });
  const layout = within(p.layout, 2, 7, 6);
  const more = screens(applied.blobs.moreScreens, slots, catalogue.slotsUsed);
  const smoothing = (key) => ([-1, 0, 3, 5, 10, 30, 60].includes(p[key]) ? p[key] : catalogue.defaults[key]);
  return {
    goal: { distance, time, pace },
    colourByTarget: p.colourByTarget, ahead: goalColour(p.aheadColour, 0), behind: goalColour(p.behindColour, 1),
    whiteLines: p.whiteLines, lapCorrection: p.lapCorrection, words: p.titles === 1,
    // Only the slots a screen's layout shows are seen
    screens: [{ layout, slots }, ...more.screens].map((s) => ({ layout: s.layout, fields: catalogue.slotsUsed[s.layout].map((slot) => s.slots[slot]) })),
    screenSeconds: more.seconds,
    smoothing: ["paceSmoothing", "cadenceSmoothing", "heartRateSmoothing", "powerSmoothing"].map(smoothing),
    units: within(p.units, 0, 2, 0),
    plan: plan(applied.blobs.racePlan ?? []),
    styles: styles(applied.blobs.fieldStyles),
  };
}

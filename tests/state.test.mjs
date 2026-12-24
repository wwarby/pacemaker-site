// The designer keeps its setup in the browser between visits and takes setups from codes. Whatever it gets back (an
// older version's saved state, a newer one's, a half-written one, something edited by hand), it must end up with a
// whole setup it can draw, encode and hand to the watch.
import { test } from "node:test";
import assert from "node:assert/strict";
import { plain } from "./site-scripts.mjs";
import { releases, watchShows } from "./watch.mjs";
import { Codes, keys, defaults, TIMES, random, randomSetup, opened } from "./random.mjs";
import { assertWhole } from "./whole.mjs";

const tidy = (s) => Codes.tidy(s, defaults);
const accepted = releases.flatMap((r) => r.corpus.accepted);
// What localStorage does to the page's state
const saved = (s) => JSON.parse(JSON.stringify(s));

const JUNK = [undefined, null, true, false, 0, 1, -1, 2.5, 999, -999, 1e99, NaN, Infinity, "", "1", "abc", "constructor", "__proto__", [], [1], ["x"], [[]], {}, { a: 1 }, [null], [[1, 2]], [[-5, "x"]], [[100, 7]], [{}]];

function junked(value, r, depth = 0) {
  if (r.below(5) === 0) return r.from(JUNK);
  if (Array.isArray(value)) return value.map((v) => junked(v, r, depth + 1)).concat(r.below(6) === 0 ? [r.from(JUNK)] : []);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) if (r.below(8)) out[k] = junked(v, r, depth + 1);
    if (r.below(6) === 0) out[r.from(["extra", "9", "40", "-1", "x.y"])] = r.from(JUNK);
    return out;
  }
  return value;
}

function usable(state, what) {
  assertWhole(plain(state), what);
  const code = Codes.encode(state, keys);
  assert.ok(watchShows(code), `${what}: the watch turns down ${code}`);
  assert.ok(Codes.decode(code, keys), what);
  assert.deepEqual(plain(tidy(saved(state))), plain(state), `${what}: tidying again changes it`);
}

test("nothing saved at all is the watch's defaults", () => {
  for (const nothing of [undefined, null, 0, "", "x", [], {}]) {
    const state = tidy(nothing);
    usable(state, String(nothing));
    assert.equal(Codes.encode(state, keys), Codes.encode(tidy(defaults), keys));
  }
});

test("a setup the designer made comes back from storage exactly", () => {
  const r = random(7);
  for (let n = 0; n < 1000 * TIMES; n++) {
    const made = tidy(randomSetup(r));
    assert.deepEqual(plain(tidy(saved(made))), plain(made));
    usable(made, Codes.encode(made, keys));
  }
  for (const { name, code } of accepted) usable(opened(code), name);
});

test("whatever was saved, the page ends up with a whole setup", () => {
  const r = random(8);
  for (let n = 0; n < 5000 * TIMES; n++) {
    const state = tidy(junked(saved(randomSetup(r)), r));
    usable(state, `junk ${n}`);
  }
});

test("a setup saved before there were screens, plans or field looks keeps what it had", () => {
  const early = { goalRace: 7, goalTime: "1:45:00", layout: 4, topMetric1: 1 };
  const state = tidy({ ...defaults, ...early });
  for (const [k, v] of Object.entries(early)) assert.equal(state[k], v, k);
  assert.deepEqual(plain(state.moreScreens), []);
  assert.deepEqual(plain(state.styles), {});
  assert.deepEqual(plain(state.plan), plain(Codes.defaultPlan()));
  usable(state, "early");
});

test("a setup saved by a newer site keeps everything this one knows", () => {
  const state = tidy({ ...defaults, goalRace: 8, futureSetting: 4, plan: { ...Codes.defaultPlan(), future: true, alerts: ["gel", "teleport", "stop"], show: 8 } });
  assert.equal(state.goalRace, 8);
  assert.deepEqual(plain(state.plan.alerts).sort(), ["gel", "stop"]);
  assert.equal(state.plan.show, 8);
  assert.equal("futureSetting" in state, false);
  usable(state, "newer");
});

test("a field, layout or colour from a newer site falls back to one that works", () => {
  const state = tidy({ ...defaults, layout: 12, topMetric1: 999, topMetric2: 999, aheadColour: 55, units: 9, screenSeconds: 7, moreScreens: [{ layout: 4, slots: [999, 0, 1, 2, 3, 4, 5] }, { layout: 99, slots: [] }] });
  assert.equal(state.layout, defaults.layout);
  assert.equal(state.topMetric1, defaults.topMetric1);
  assert.equal(state.moreScreens.length, 1);
  assert.equal(state.moreScreens[0].slots[0], defaults.topMetric1);
  usable(state, "newer fields");
});

test("never more screens, stops or notes than the watch takes", () => {
  const many = (n, make) => Array.from({ length: n }, (_, i) => make(i));
  const state = tidy({ ...defaults, moreScreens: many(20, () => ({ layout: 2, slots: [0, -1, -1, -1, 1, -1, -1] })), plan: { ...Codes.defaultPlan(), stops: many(90, (i) => [100 * (i + 1), 1]), notes: many(30, (i) => [100 * (i + 1), "n".repeat(40)]) } });
  assert.equal(state.moreScreens.length, 4);
  assert.equal(state.plan.stops.length, 24);
  assert.equal(state.plan.notes.length, 6);
  assert.ok(state.plan.notes.every(([, text]) => text.length === 16));
  usable(state, "many");
});

// The page stops you making a code too long for Garmin's settings box; the longest setups must be the only ones near it
test("how long a code can get", () => {
  const full = tidy({
    ...defaults, goalRace: 0, customDistance: 999.999, goalTime: "277:46:39", goalPace: "277:46:39",
    moreScreens: Array.from({ length: 4 }, () => ({ layout: 7, slots: [63, 63, 63, 63, 63, 63, 63] })),
    styles: Object.fromEntries(Array.from({ length: 35 }, (_, i) => [i, { show: 3, average: 7, colour: 10 }])),
    plan: { ...Codes.defaultPlan(), stops: Array.from({ length: 24 }, (_, i) => [50000 * (i + 1), 3]), notes: Array.from({ length: 6 }, (_, i) => [200000 * (i + 1), "加油加油加油加油加油加油加油加油"]) },
  });
  const longest = Codes.encode(full, keys);
  assert.ok(longest.length > Codes.MAX_LENGTH, "the limit can be reached, so the page's warning matters");
  assert.ok(Codes.encode(tidy({ ...defaults, ...randomSetup(random(9)), styles: {}, plan: Codes.defaultPlan() }), keys).length < Codes.MAX_LENGTH);
  usable(full, "longest");
});

// ---------- Links to the code page ----------

test("every shape of link gives its code and watch", () => {
  const code = accepted[0].code;
  const link = (hash) => plain(Codes.readLink(hash));
  for (const hash of [`#c=${code}&w=fr265`, `#w=fr265&c=${code}`, `#c%3D${code}%26w%3Dfr265`, `c=${code}&w=fr265`]) assert.deepEqual(link(hash), { code, watch: "fr265" }, hash);
  for (const hash of [`#${code}`, `#c=${code}`]) assert.deepEqual(link(hash), { code, watch: "" }, hash);
  assert.deepEqual(link(""), { code: "", watch: "" });
  assert.deepEqual(link("#"), { code: "", watch: "" });
  assert.equal(link("#c=ab+cd/ef==").code, "ab+cd/ef==");
  assert.deepEqual(link(`#c=${code}%20&w=fr265%20`), { code, watch: "fr265" });
  assert.deepEqual(link(`#c=%0A${code}%0D%0A`), { code, watch: "" });
});

test("frozen codes survive being linked, as they are and percent encoded", () => {
  for (const { name, code } of accepted) {
    const padded = code + "=".repeat((4 - (code.length % 4)) % 4);
    for (const hash of [`#c=${code}`, `#${code}`, `#${padded}`, `#c=${padded}&w=venu3`, `#${encodeURIComponent(`c=${padded}&w=venu3`)}`, `#${encodeURIComponent(padded)}`]) {
      const read = Codes.readLink(hash);
      assert.deepEqual(plain(Codes.decode(read.code, keys)), plain(Codes.decode(code, keys)), `${name}: ${hash}`);
    }
  }
});

test("no address makes the code page fail", () => {
  const r = random(10);
  const bits = ["#", "c=", "w=", "&", "%", "%2", "%ZZ", "%E0%A4%A", "%3D", "%26", "=", "+", " ", "AQ", "é", "😀", "\u0000", "<script>"];
  for (let n = 0; n < 5000 * TIMES; n++) {
    const hash = Array.from({ length: r.below(12) }, () => r.from(bits)).join("");
    const read = Codes.readLink(hash);
    assert.equal(typeof read.code, "string", hash);
    assert.equal(typeof read.watch, "string", hash);
  }
});

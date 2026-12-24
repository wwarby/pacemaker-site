// The site and the watch must agree about every code, in both directions. The watch's side is tests/watch.mjs, which
// shares no code with the site.
import { test } from "node:test";
import assert from "node:assert/strict";
import { load, plain } from "./site-scripts.mjs";
import { releases, watchShows, live } from "./watch.mjs";
import { Codes, keys, defaults, TIMES, random, randomSetup, opened, SLOT_KEYS } from "./random.mjs";

const Race = load("setupcode", "race").PacemakerRace;
const UNITS = { 0: 0, 1: 1, 2: 2 };

// What the site draws for a code, in the watch's terms
function siteShows(code) {
  const s = opened(code);
  if (!s) return null;
  const goal = Race.goal(s);
  const p = s.plan;
  const bits = (chosen, all) => [...all].reduce((sum, x, i) => (chosen.includes(x) ? sum | (1 << i) : sum), 0);
  const screens = [{ layout: s.layout, slots: SLOT_KEYS.map((k) => s[k]) }, ...s.moreScreens];
  return plain({
    goal: {
      distance: goal.metres,
      time: goal.time === null ? null : Math.round(goal.time * 1000),
      pace: s.goalType === 1 ? goal.pace : null,
    },
    colourByTarget: s.colourByTarget, ahead: s.aheadColour, behind: s.behindColour,
    whiteLines: s.whiteLines, lapCorrection: s.lapCorrection, words: s.titles === 1,
    screens: screens.map((x) => ({ layout: x.layout, fields: Codes.SLOTS_USED[x.layout].map((slot) => x.slots[slot]) })),
    screenSeconds: s.screenSeconds,
    smoothing: [s.paceSmoothing, s.cadenceSmoothing, s.heartRateSmoothing, s.powerSmoothing],
    units: UNITS[s.units],
    plan: {
      buzz: p.buzz, gelOn: p.gelOn, gelByDistance: p.gelBy === "dist", gelWaits: p.gelWaits, drinkOn: p.drinkOn, show: p.show,
      alerts: bits(p.alerts, Codes.ALERTS), splitSet: bits(p.splits, Codes.SPLITS), lastSet: bits(p.lasts, Codes.LASTS), clock: p.clock,
      hr: p.hr, gelEvery: p.gelBy === "dist" ? p.gelMetres : p.gelMinutes, drinkMinutes: p.drinkMinutes, warning: p.warning,
      stops: p.stops, notes: p.notes,
    },
    styles: s.styles,
  });
}

function agree(code, what) {
  const watch = watchShows(code);
  const site = siteShows(code);
  if (watch === null) return assert.equal(site, null, `the watch turns ${what} down, the site takes it`);
  // Only a made-up code holds a note longer than the designer takes: the watch keeps it all, the designer cuts it
  watch.plan.notes = watch.plan.notes.map(([at, words]) => [at, words.slice(0, Codes.NOTE_LENGTH).replace(/[\ud800-\udbff]$/, "")]);
  assert.deepEqual(site, plain(watch), what);
}

test("the site and the watch read every frozen code the same way", () => {
  for (const { version, corpus } of releases) {
    for (const group of ["accepted", "older", "newer"]) {
      for (const { name, code } of corpus[group]) {
        assert.ok(watchShows(code), `${version} ${group} ${name}: the watch turns it down`);
        agree(code, `${version} ${group} ${name}`);
      }
    }
    for (const { name, code } of corpus.rejected) {
      assert.equal(watchShows(code), null, `${version} rejected ${name}`);
      assert.equal(Codes.decode(code, keys), null, `${version} rejected ${name}`);
    }
  }
});

test("cut codes are turned down or read alike by both", () => {
  for (const { corpus } of releases) {
    for (const { name, code } of corpus.accepted) for (let n = 1; n < code.length; n++) if (watchShows(code.slice(0, n)) || Codes.decode(code.slice(0, n), keys)) agree(code.slice(0, n), `${name}: first ${n}`);
  }
});

test("the watch takes every setup the designer can make, and runs exactly it", () => {
  const r = random(2);
  for (let n = 0; n < 3000 * TIMES; n++) {
    const setup = randomSetup(r);
    const code = Codes.encode(setup, keys);
    assert.ok(watchShows(code), code);
    agree(code, code);
    // Nothing the designer made is lost on the way back into the designer, but notes with no words, which the watch skips
    const kept = { ...setup, plan: { ...setup.plan, notes: setup.plan.notes.filter(([, words]) => words) } };
    assert.equal(Codes.encode(opened(code), keys), Codes.encode(kept, keys));
  }
});

test("codes with changed bytes are read the same way by both", () => {
  const r = random(3);
  const real = live && releases.at(-1).corpus.accepted;
  let taken = 0;
  for (let n = 0; n < 20000 * TIMES; n++) {
    const bytes = [...Buffer.from(r.from(real).code, "base64url")].slice(0, -1);
    for (let i = 1 + r.below(3); i > 0; i--) {
      const at = 1 + r.below(bytes.length - 1);
      const what = r.below(3);
      if (what === 0) bytes[at] = r.below(256);
      else if (what === 1) bytes.splice(at, 1);
      else bytes.splice(at, 0, r.below(256));
    }
    const code = Buffer.from([...bytes, Codes.crc8(bytes)]).toString("base64url");
    agree(code, code);
    if (watchShows(code)) taken++;
  }
  assert.ok(taken > 1000, `only ${taken} got through the watch's checks`);
});

test("made-up codes, whatever bytes they hold, are read the same way by both", () => {
  const r = random(4);
  const known = [...keys.map((k) => k.key), 64, 65, 66, 19, 67, 127, 200];
  for (let n = 0; n < 20000 * TIMES; n++) {
    const bytes = [1];
    for (let i = r.below(10); i > 0; i--) {
      const key = r.from(known);
      const number = () => { const out = []; for (let j = r.below(3); j > 0; j--) out.push(128 | r.below(128)); out.push(r.below(r.below(4) ? 12 : 128)); return out; };
      if (key >= 64) {
        const blob = Array.from({ length: r.below(40) }, () => r.below(r.below(3) ? 12 : 256));
        bytes.push(key, blob.length, ...blob);
      } else bytes.push(key, ...number());
    }
    const code = Buffer.from([...bytes, Codes.crc8(bytes)]).toString("base64url");
    agree(code, code);
  }
});

test("a goal typed wrongly is left out of the code, so the watch keeps the one it has", () => {
  for (const goalTime of ["abc", "1:2:3:4", "1.5", "-3", "0:00", "99999999", "1: 30"]) {
    const code = Codes.encode({ ...defaults, goalTime }, keys);
    assert.equal(Codes.decode(code, keys).goalTime, undefined, goalTime);
    assert.ok(watchShows(code), goalTime);
  }
  assert.equal(Codes.decode(Codes.encode({ ...defaults, goalTime: "" }, keys), keys).goalTime, "", "an empty goal clears it");
});

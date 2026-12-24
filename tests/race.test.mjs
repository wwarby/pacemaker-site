// The made-up race behind the designer's pictures: it must finish, and say something sensible, for any setup at all.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Codes, data, defaults, TIMES, random, randomSetup } from "./random.mjs";
import { Race, unit } from "./draw.mjs";

const whole = (s) => Codes.tidy(s, defaults);
const PAUSE = 3;

function ran(s, what) {
  const started = Date.now();
  const race = Race.run(s);
  const u = unit(s);
  const raced = Race.plan(s, race, u);
  assert.ok(race.END >= 1 && Number.isInteger(race.END) && race.END < 200000, `${what}: the race lasts ${race.END}`);
  let free = 0;
  for (const e of raced.events) {
    assert.ok(e.t >= free || e.t === race.END, `${what}: ${e.kind} at ${e.t} covers the one before it`);
    assert.ok(e.t > 0 && e.t <= race.END, `${what}: ${e.kind} at ${e.t}`);
    for (const [k, v] of Object.entries(e)) assert.ok(typeof v !== "number" || Number.isFinite(v), `${what}: ${e.kind} has ${k} ${v}`);
    free = e.t + s.plan.show + PAUSE;
  }
  for (const at of [0, 1, race.END * 0.25, race.END * 0.62, race.END - 1, race.END]) {
    const shown = Race.values(at, s, race, raced, u, new Date(2026, 5, 1, 9));
    for (const { id } of data.metrics) {
      const value = shown[id];
      assert.ok(value && typeof value[0] === "string" && value[0].length > 0 && value[0].length <= 16, `${what}: field ${id} at ${at} shows ${value?.[0]}`);
      assert.doesNotMatch(value[0], /NaN|undefined|Infinity|null/, `${what}: field ${id} at ${at}`);
      assert.ok([null, true, false].includes(value[1]), `${what}: field ${id} goal ${value[1]}`);
    }
  }
  for (const kind of Codes.ALERTS) {
    const sample = Race.sample(kind, s, race, raced.events, u);
    assert.equal(sample.kind, kind, what);
  }
  assert.ok(Date.now() - started < 4000, `${what}: took ${Date.now() - started} ms`);
}

test("every race, goal and unit", () => {
  for (let goalRace = -1; goalRace <= 9; goalRace++) {
    for (const goalType of [0, 1]) {
      for (const units of [0, 1, 2]) {
        for (const goalUnits of [0, 1]) ran(whole({ ...defaults, goalRace, goalType, units, goalUnits, customDistance: 12.5 }), `race ${goalRace} type ${goalType} units ${units}/${goalUnits}`);
      }
    }
  }
});

test("goals no one would run", () => {
  const all = { ...Codes.defaultPlan(), alerts: [...Codes.ALERTS], splits: [...Codes.SPLITS], lasts: [...Codes.LASTS], gelOn: true, drinkOn: true };
  for (const customDistance of [0, 0.001, 0.1, 1000]) {
    for (const goalTime of ["", "abc", "0:01", "99:99:99", "999999", "277:46:39"]) {
      ran(whole({ ...defaults, goalRace: 0, customDistance, goalTime, plan: all }), `${customDistance} in ${goalTime}`);
      ran(whole({ ...defaults, goalRace: 0, customDistance, goalType: 1, goalPace: goalTime, plan: all }), `${customDistance} at ${goalTime}`);
    }
  }
});

test("the shortest and longest of every plan choice", () => {
  const every = (n, plan) => whole({ ...defaults, goalRace: 9, plan: { ...Codes.defaultPlan(), ...plan } });
  ran(every(0, { alerts: [...Codes.ALERTS], gelOn: true, gelMinutes: 1, drinkOn: true, drinkMinutes: 1, clock: 1, hr: 1, warning: 1, show: 3 }), "as often as can be");
  ran(every(0, { gelOn: true, gelBy: "dist", gelMetres: 10, show: 10 }), "a gel every ten metres");
  ran(every(0, { gelOn: true, gelMinutes: 1e7, gelMetres: 2e9, drinkOn: true, drinkMinutes: 1e7, clock: 255, warning: 2550, stops: [[2e9, 3]], notes: [[2e9, "far"]] }), "as seldom as can be");
  // A saved setup edited by hand: zeros that would loop for ever if they got through
  ran(whole({ ...defaults, screenSeconds: 0, plan: { ...Codes.defaultPlan(), drinkOn: true, gelOn: true, drinkMinutes: 0, clock: 0, gelMinutes: 0, gelMetres: 0, show: 0 } }), "zeros");
});

test("random setups", () => {
  const r = random(5);
  for (let n = 0; n < 150 * TIMES; n++) {
    const s = whole(randomSetup(r));
    ran(s, Codes.encode(s, data.settings.keys));
  }
});

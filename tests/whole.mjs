// What every setup the designer holds must be, wherever it came from
import assert from "node:assert/strict";
import { Codes, data, SLOT_KEYS } from "./random.mjs";

export function assertWhole(s, what) {
  assert.ok(s.goalRace >= -1 && s.goalRace <= 9, what);
  assert.ok(s.layout >= 2 && s.layout <= 7, what);
  assert.ok(s.moreScreens.length <= 4, what);
  for (const [slot, key] of SLOT_KEYS.entries()) assert.ok(Number.isInteger(s[key]) && s[key] >= (slot % 2 === 0 || slot === 6 ? 0 : -1) && s[key] < data.metrics.length, `${what}: ${key} ${s[key]}`);
  for (const screen of s.moreScreens) {
    assert.ok(screen.layout >= 2 && screen.layout <= 7, what);
    assert.equal(screen.slots.length, 7, what);
    for (const slot of Codes.SLOTS_USED[screen.layout]) assert.ok(screen.slots[slot] < data.metrics.length, what);
  }
  assert.ok(Codes.SCREEN_SECONDS.includes(s.screenSeconds), what);
  assert.ok(s.plan.clock >= 1 && s.plan.drinkMinutes >= 1 && s.plan.hr >= 1, `${what}: a zero here would loop for ever`);
  assert.ok(s.plan.gelMinutes >= 1 && s.plan.gelMetres >= 10, what);
  assert.ok(s.plan.stops.length <= 24 && s.plan.notes.length <= 6, what);
  for (const style of Object.values(s.styles)) assert.ok(style.show <= 3 && style.average <= 7 && style.colour <= 10, what);
  assert.ok(Codes.GOAL_COLOURS.includes(s.aheadColour) && Codes.GOAL_COLOURS.includes(s.behindColour), what);
}

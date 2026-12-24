// The site's setup codes must be the app's, byte for byte: compare with scripts/setup_code.py in an app checkout.
// With an app checkout at ../pacemaker (or PACEMAKER_APP) these compare the two encoders; without one they skip,
// and tests/corpus.test.mjs holds the site to the codes the app's script froze.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const SetupCode = require("../assets/site/setupcode.js");
const app = process.env.PACEMAKER_APP || new URL("../../pacemaker", import.meta.url).pathname;
const data = JSON.parse(readFileSync(new URL("../_data/metrics.json", import.meta.url)));
const { keys, defaults } = data.settings;
const skip = existsSync(`${app}/scripts/setup_code.py`) ? false : "no app checkout";

// The app's script takes a plan as its own dict: gel as null, {minutes} or {metres}; drink as null or minutes
function forPython(p) {
  return {
    alerts: p.alerts, buzz: p.buzz, show: p.show, splits: p.splits, lasts: p.lasts, clock: p.clock, hr: p.hr,
    gel: p.gelOn ? (p.gelBy === "dist" ? { metres: p.gelMetres } : { minutes: p.gelMinutes }) : null,
    gelWaits: p.gelWaits, drink: p.drinkOn ? p.drinkMinutes : null, warning: p.warning, stops: p.stops, notes: p.notes
  };
}
function python(settings, plan, screens, styles) {
  const args = [`${app}/scripts/setup_code.py`, ...Object.entries(settings).map(([k, v]) => `${k}=${v === true ? 1 : v === false ? 0 : v}`)];
  if (plan) args.push("--plan", JSON.stringify(plan));
  if (screens) args.push("--screens", JSON.stringify(screens));
  if (styles) args.push("--styles", JSON.stringify(styles));
  return execFileSync("python3", args, { encoding: "utf8" }).trim();
}

const racing = {
  ...SetupCode.defaultPlan(), alerts: SetupCode.ALERTS.slice(), show: 8, splits: [1, 5], lasts: [5000, "mile", 400],
  clock: 15, hr: 165, gelOn: true, gelBy: "dist", gelMetres: 8000, drinkOn: true, drinkMinutes: 25, warning: 300,
  stops: [[15000, 2], [5000, 1], [10000, 3]], notes: [[13500, "Hill, ease off"], [17000, "Älä hätäile"]]
};
const screens = [{ layout: 4, slots: [10, -1, 6, 63, 64, -1, -1] }, { layout: 2, slots: [4, -1, -1, -1, 7, -1, -1] }];

test("the default setup is the app's default code", { skip }, () => {
  const xml = readFileSync(`${app}/resources/properties/properties.xml`, "utf8");
  const shipped = xml.match(/id="setupCode" type="string">([^<]+)</)[1];
  assert.equal(SetupCode.encode({ ...defaults, plan: SetupCode.defaultPlan(), moreScreens: [] }, keys), shipped);
});

test("a race plan and more screens match the app's script", { skip }, () => {
  const settings = { goalRace: 7, goalTime: "1:45:00", units: 2, titles: 1, aheadColour: 10, behindColour: 14, whiteLines: true };
  const ours = SetupCode.encode({ ...defaults, ...settings, plan: racing, moreScreens: screens, screenSeconds: 15 }, keys);
  assert.equal(ours, python(settings, forPython(racing), { seconds: 15, screens }));
});

test("gels by time, no drinks", { skip }, () => {
  const plan = { ...SetupCode.defaultPlan(), gelOn: true, gelMinutes: 45, stops: [[2000, 1]], notes: [] };
  assert.equal(SetupCode.encode({ ...defaults, plan }, keys), python({}, forPython(plan)));
});

test("fields with their own look match the app's script", { skip }, () => {
  // By place (screen * 7 + slot) here; by screen and slot with names in the app's script
  const styles = { 9: { show: 1, average: 5, colour: 0 }, 0: { show: 3, average: 0, colour: 9 }, 4: { show: 0, average: 7, colour: 1 }, 5: { show: 0, average: 0, colour: 0 }, 11: { show: 0, average: 0, colour: 10 } };
  const theirs = [{ slot: 0, show: "both", colour: "cyan" }, { slot: 4, average: "run", colour: "white" }, { screen: 1, slot: 2, show: "icon", average: 30 }, { screen: 1, slot: 4, colour: "fill" }];
  const ours = SetupCode.encode({ ...defaults, moreScreens: screens, screenSeconds: 10, styles }, keys);
  assert.equal(ours, python({}, null, { seconds: 10, screens }, theirs));
  assert.deepEqual(SetupCode.decode(ours, keys).styles, { 0: styles[0], 4: styles[4], 9: styles[9], 11: styles[11] });
  assert.deepEqual(SetupCode.decode(SetupCode.encode(defaults, keys), keys).styles, {});
});

test("a code reads back as what made it", () => {
  const settings = { ...defaults, goalRace: 8, plan: racing, moreScreens: screens, screenSeconds: 30 };
  const back = SetupCode.decode(SetupCode.encode(settings, keys), keys);
  assert.equal(back.goalRace, 8);
  assert.equal(back.screenSeconds, 30);
  assert.deepEqual(back.moreScreens, screens);
  assert.deepEqual(back.plan.stops, [[5000, 1], [10000, 3], [15000, 2]]);
  assert.deepEqual(back.plan.notes, racing.notes);
  assert.deepEqual(back.plan.lasts, racing.lasts);
  assert.equal(back.plan.gelBy, "dist");
  assert.equal(back.plan.gelMetres, 8000);
});

test("a code without a plan clears it", () => {
  const back = SetupCode.decode(SetupCode.encode(defaults, keys), keys);
  assert.deepEqual(back.plan, SetupCode.defaultPlan());
  assert.deepEqual(back.moreScreens, []);
});

test("a damaged code is turned down", () => {
  const code = SetupCode.encode({ ...defaults, plan: racing }, keys);
  assert.equal(SetupCode.decode(code.slice(0, -3), keys), null);
  assert.equal(SetupCode.decode(code + code, keys), null);
  assert.equal(SetupCode.decode("hello", keys), null);
});

test("a link to the code page is read for its code", () => {
  const code = SetupCode.encode(defaults, keys);
  assert.equal(SetupCode.decode(`https://pacemaker.wwarby.com/code/#c=${code}&w=fr265`, keys).goalRace, defaults.goalRace);
});

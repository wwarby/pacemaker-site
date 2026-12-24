// Seeded random setups, so every run tries the same cases and a failure can be run again.
import { json, load } from "./site-scripts.mjs";

export const data = json("_data/metrics.json");
export const { keys, defaults, values } = data.settings;
export const devices = json("_data/devices.json");
export const Codes = load("setupcode").PacemakerSetupCode;

// FUZZ=50 runs the random tests fifty times as long
export const TIMES = Number(process.env.FUZZ || 1);

export function random(seed) {
  let s = seed >>> 0;
  const next = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  return {
    next,
    below: (n) => Math.floor(next() * n),
    from: (list) => list[Math.floor(next() * list.length)],
    some: (list, chance) => list.filter(() => next() < chance),
  };
}

export const SLOT_KEYS = ["topMetric1", "topMetric2", "middleMetric1", "middleMetric2", "bottomMetric1", "bottomMetric2", "middleMetric3"];
const NOTES = ["Hill, ease off", "Älä hätäile", "Не спеши", "加油！", "Go 🔥 now", "a\"b'c<d>&e", "", "0123456789abcdef"];
const clock = (s) => Codes.durationText(s);

const field = (r, slot) => (slot % 2 === 1 && slot < 6 && r.below(5) === 0 ? -1 : r.below(data.metrics.length));

// Any setup the designer can make
export function randomSetup(r) {
  const slots = () => [0, 1, 2, 3, 4, 5, 6].map((slot) => field(r, slot));
  const s = { ...defaults };
  Object.assign(s, {
    goalRace: r.from(values.goalRace), goalUnits: r.below(2), goalType: r.below(2),
    customDistance: r.below(3) ? (1 + r.below(2000)) / 10 : 0,
    goalTime: clock(1 + r.below(40000)), goalPace: clock(1 + r.below(1200)),
    colourByTarget: r.below(4) > 0, whiteLines: r.below(4) === 0, lapCorrection: r.below(4) === 0,
    layout: r.from(values.layout), titles: r.below(2), units: r.below(3),
    aheadColour: r.from(Codes.GOAL_COLOURS), behindColour: r.from(Codes.GOAL_COLOURS),
  });
  slots().forEach((metric, slot) => (s[SLOT_KEYS[slot]] = metric));
  for (const key of ["paceSmoothing", "cadenceSmoothing", "heartRateSmoothing", "powerSmoothing"]) s[key] = r.from(Codes.SMOOTHING);
  const used = (layout, metrics) => metrics.map((m, slot) => (Codes.SLOTS_USED[layout].includes(slot) ? m : -1));
  s.moreScreens = Array.from({ length: r.below(5) }, () => {
    const layout = r.from(values.layout);
    return { layout, slots: used(layout, slots()) };
  });
  s.screenSeconds = s.moreScreens.length ? r.from(Codes.SCREEN_SECONDS) : 10;
  s.styles = {};
  for (let i = r.below(8); i > 0; i--) {
    const style = { show: r.below(4), average: r.below(8), colour: r.below(11) };
    if (style.show || style.average || style.colour) s.styles[r.below(7 * (s.moreScreens.length + 1))] = style;
  }
  const gelOn = r.below(2) === 0;
  const gelBy = gelOn && r.below(2) ? "dist" : "time";
  const drinkOn = r.below(2) === 0;
  const byDistance = (a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0);
  s.plan = {
    ...Codes.defaultPlan(), alerts: r.some(Codes.ALERTS, 0.5), buzz: r.below(2) === 0, show: r.from(Codes.SHOW_OPTIONS),
    splits: r.some(Codes.SPLITS, 0.4), lasts: r.some(Codes.LASTS, 0.3), clock: r.from([10, 15, 30, 60]), hr: 100 + r.below(121),
    gelOn, gelBy, gelMinutes: gelOn && gelBy === "time" ? 5 * (1 + r.below(24)) : 40,
    gelMetres: gelBy === "dist" ? 500 * (1 + r.below(60)) : 8000, gelWaits: r.below(2) === 0,
    drinkOn, drinkMinutes: drinkOn ? 5 * (1 + r.below(24)) : 20, warning: r.from([100, 200, 300, 500]),
    stops: Array.from({ length: r.below(10) }, () => [10 * (1 + r.below(4200)), 1 + r.below(3)]).sort(byDistance),
    notes: Array.from({ length: r.below(7) }, () => [10 * (1 + r.below(4200)), r.from(NOTES)]).sort(byDistance),
  };
  return s;
}

// The setup a designer page holds after opening a code
export const opened = (code) => {
  const read = Codes.decode(code, keys);
  return read && Codes.tidy({ ...defaults, ...read }, defaults);
};

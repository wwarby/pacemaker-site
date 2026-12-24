// The site's drawing and race code, loaded as the pages load it
import { load } from "./site-scripts.mjs";
import { data, devices } from "./random.mjs";

export const site = load("setupcode", "race", "screen", "alerts");
export const Race = site.PacemakerRace;
export const Screen = site.PacemakerScreen;
export const Alerts = site.PacemakerAlerts;
export const languages = Object.keys(data.text);
export const unit = (s) => (s.units === 2 || (s.units === 0 && s.goalUnits === 1) ? Race.MILE || 1609.344 : 1000);
export const shapes = [...new Map(devices.map((d) => [`${d.shape} ${d.width}x${d.height} ${d.amoled}`, d])).values()];

// Well-formed enough to draw: every tag closed in order, and no value that came out as nothing
export function wellFormed(svg) {
  const nothing = svg.replace(/>[^<]*</g, "><").match(/NaN|undefined|Infinity|\[object|="null"/);
  if (nothing) return `${nothing[0]} near …${svg.slice(Math.max(0, svg.indexOf(nothing[0]) - 80), svg.indexOf(nothing[0]) + 40)}…`;
  const open = [];
  for (const [, close, tag, , self] of svg.matchAll(/<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+=(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/g)) {
    if (self) continue;
    if (!close) open.push(tag);
    else if (open.pop() !== tag) return `</${tag}> closes nothing`;
  }
  if (open.length) return `<${open.at(-1)}> is never closed`;
  const stray = svg.replace(/<\/?[a-zA-Z]+(?:\s+[\w:-]+=(?:"[^"<]*"|'[^'<]*'))*\s*\/?>/g, "").match(/<|&(?!amp;|lt;|gt;|quot;|#\d+;)/);
  return stray ? `unescaped ${stray[0]}` : null;
}

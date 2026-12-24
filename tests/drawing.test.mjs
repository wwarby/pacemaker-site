// Every picture the site can draw of a watch: each shape of screen, layout, field, look and alert, in every language.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { Codes, data, devices, defaults, random } from "./random.mjs";
import { Race, Screen, Alerts, languages, shapes, unit, wellFormed } from "./draw.mjs";

const whole = (s) => Codes.tidy(s, defaults);
const LAYOUTS = [2, 3, 4, 5, 6, 7];
const NASTY = '<img src=x onerror="alert(1)">&\'';

const setup = whole({ ...defaults, goalRace: 8, goalTime: "3:45:00" });
const race = Race.run(setup);
const raced = Race.plan(setup, race, 1000);
const moments = [0, race.END * 0.62, race.END].map((at) => Race.values(at, setup, race, raced, 1000));

function draw(device, more) {
  return Screen.draw({ id: "t", device, layout: 6, slots: [0, 1, 4, 8, 7, 5, 10], values: moments[1], labels: data.text.en.labels, typical: data.metrics.map((m) => m.typical), ...more });
}

test("there is a screen shape of each kind", () => {
  assert.ok(shapes.some((d) => d.shape === "rectangle") && shapes.some((d) => d.shape !== "rectangle"));
  assert.ok(shapes.some((d) => d.amoled) && shapes.some((d) => !d.amoled));
  assert.equal(new Set(devices.map((d) => d.id)).size, devices.length);
});

test("every field in every place of every layout, on every shape of screen", () => {
  for (const device of shapes) {
    for (const layout of LAYOUTS) {
      for (let first = 0; first < data.metrics.length; first++) {
        const slots = [0, 1, 2, 3, 4, 5, 6].map((slot) => (first + slot) % data.metrics.length);
        for (const values of first % 8 === 0 ? moments : [moments[1]]) {
          const report = {};
          const svg = draw(device, { layout, slots, values, report, hit: true, light: first % 2 === 1 });
          assert.equal(wellFormed(svg), null, `${device.id} layout ${layout} from ${first}`);
          assert.deepEqual(Object.keys(report).map(Number).sort(), [...Codes.SLOTS_USED[layout]].sort(), `${device.id} layout ${layout}`);
          assert.equal(svg.match(/class="s-hit/g).length, Codes.SLOTS_USED[layout].length);
        }
      }
    }
  }
});

test("empty fields, words, every look and every colour", () => {
  const r = random(6);
  for (let n = 0; n < 3000; n++) {
    const layout = r.from(LAYOUTS);
    const slots = [0, 1, 2, 3, 4, 5, 6].map((slot) => (slot % 2 === 1 && slot < 6 && r.below(3) === 0 ? -1 : r.below(data.metrics.length)));
    const styles = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((slot) => [slot, { show: r.below(4), colour: r.below(11) }]));
    const language = r.from(languages);
    const svg = draw(r.from(shapes), {
      layout, slots, styles, labels: data.text[language].labels, words: r.below(2) === 0, plain: r.below(4) === 0, light: r.below(2) === 0,
      ahead: r.from(Codes.GOAL_COLOURS), behind: r.from(Codes.GOAL_COLOURS), values: r.from(moments), aria: NASTY,
    });
    assert.equal(wellFormed(svg), null, `${language} layout ${layout} ${slots}`);
  }
});

test("every alert in every language, in miles and kilometres", () => {
  const all = whole({ ...setup, plan: { ...Codes.defaultPlan(), alerts: [...Codes.ALERTS] } });
  const events = Race.plan(all, race, 1000).events;
  for (const language of languages) {
    const words = data.text[language].alerts;
    assert.equal(words.length, data.text.en.alerts.length, language);
    for (const device of shapes) {
      for (const kind of Codes.ALERTS) {
        for (const miles of [false, true]) {
          const sample = Race.sample(kind, all, race, events, miles ? 1609.344 : 1000);
          const variants = kind === "stop" ? [1, 2, 3].flatMap((extra) => [0, 12].map((gel) => ({ ...sample, extra, gel }))) : [sample, { ...sample, gap: -5000 }, { ...sample, gap: null }];
          for (const alert of variants) {
            const svg = Alerts.draw(alert, { id: "a", device, words, miles, ahead: 0, behind: 1, aria: kind });
            assert.equal(wellFormed(svg), null, `${language} ${kind} on ${device.id}`);
          }
        }
      }
    }
  }
});

test("every picture drawn is a file on the site, in both colours and in one colour for a filled field", () => {
  const missing = new Set();
  for (const light of [false, true]) {
    for (const colour of [0, Screen.FILL]) {
      for (const { id } of data.metrics) {
        for (const layout of [2, 6]) {
          const svg = draw(shapes[0], { layout, slots: [id, id, id, id, id, id, id], light, styles: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((s) => [s, { show: 1, colour }])), values: moments[1] });
          for (const [, href] of svg.matchAll(/<image href="([^"]+)"/g)) if (!existsSync(new URL(`..${href}`, import.meta.url))) missing.add(href);
        }
      }
    }
  }
  assert.deepEqual([...missing], []);
});

test("a note written to break the page is only ever text", () => {
  for (const device of shapes) {
    const svg = Alerts.draw({ kind: "note", text: NASTY, time: 60, gap: 0 }, { id: "a", device, words: data.text.en.alerts, ahead: 0, behind: 1, aria: NASTY });
    assert.equal(wellFormed(svg), null);
    assert.doesNotMatch(svg, /<img|onerror="/);
  }
});

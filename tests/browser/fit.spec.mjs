// The watch pictures in real fonts: every number, word and alert stays on the screen, on every shape of screen, in
// English, German and Japanese. Only one browser is needed for the sums, so these are @exhaustive.
import { test, expect, data, watches } from "./site.mjs";

const shapes = [...new Map(watches.map((d) => [`${d.shape} ${d.width}x${d.height} ${d.amoled}`, d])).values()];

// How far, in the drawing's units, any line of text reaches outside the screen
const outside = () => {
  window.outside = (svg, device) => {
    const host = document.body.appendChild(document.createElement("div"));
    host.innerHTML = svg;
    const drawing = host.firstChild;
    drawing.setAttribute("width", "520");
    const [, , w, h] = drawing.getAttribute("viewBox").split(" ").map(Number);
    let worst = -1e9, what = "";
    for (const text of drawing.querySelectorAll("text")) {
      if (!text.textContent.trim()) continue;
      const b = text.getBBox(), size = Number(text.getAttribute("font-size"));
      // The box a font reports has room above and below the letters: the ink of digits and capitals is this much of it
      const top = b.y + b.height / 2 - size * 0.34, bottom = b.y + b.height / 2 + size * 0.34;
      let by = Math.max(-b.x, b.x + b.width - w, -top, bottom - h);
      if (device.shape !== "rectangle") by = Math.max(by, ...[[b.x, top], [b.x + b.width, top], [b.x, bottom], [b.x + b.width, bottom]].map(([x, y]) => Math.hypot(x - w / 2, y - h / 2) - w / 2));
      if (by > worst) [worst, what] = [by, text.textContent];
    }
    host.remove();
    return { worst, what };
  };
};

test.beforeEach(async ({ setup, page }) => {
  await page.addInitScript(outside);
  await setup.open();
  await page.addScriptTag({ url: "/assets/site/alerts.js" });
  await page.evaluate(() => document.fonts.ready);
});

test("every field in every layout of every screen shape @exhaustive", async ({ page }) => {
  test.setTimeout(300_000);
  const found = await page.evaluate(({ shapes, count }) => {
    const { PacemakerSetupCode: Codes, PacemakerRace: Race, PacemakerScreen: Screen } = window;
    Screen.forget();
    const bad = [];
    // The longest numbers a run makes: an ultra of most of ten hours, at its start and near its end
    const setup = Codes.tidy({ goalRace: 9, goalTime: "9:59:59" }, window.PACEMAKER_METRICS.settings.defaults);
    const race = Race.run(setup), raced = Race.plan(setup, race, 1000);
    for (const at of [1, race.END * 0.62, race.END]) {
      const values = Race.values(at, setup, race, raced, 1000, new Date(2026, 0, 1, 23, 45));
      for (const device of shapes) {
        for (const layout of [2, 3, 4, 5, 6, 7]) {
          for (let first = 0; first < count; first++) {
            const slots = [0, 1, 2, 3, 4, 5, 6].map((slot) => (first + slot) % count);
            const { worst, what } = window.outside(Screen.draw({ id: "fit", device, layout, slots, values, labels: window.PACEMAKER_METRICS.labels, typical: window.PACEMAKER_METRICS.typical }), device);
            if (worst > 1) bad.push(`${device.id} layout ${layout} from ${first} at ${Math.round(at)}: "${what}" ${worst.toFixed(1)} over`);
          }
        }
      }
    }
    return bad;
  }, { shapes, count: data.metrics.length });
  expect(found.slice(0, 20), `${found.length} drawings spill`).toEqual([]);
});

test("every alert's words in English, German and Japanese @exhaustive", async ({ page }) => {
  test.setTimeout(300_000);
  const found = await page.evaluate(({ shapes, words }) => {
    const { PacemakerSetupCode: Codes, PacemakerRace: Race, PacemakerAlerts: Alerts, PacemakerScreen: Screen } = window;
    Screen.forget();
    const bad = [];
    const setup = Codes.tidy({ goalRace: 8, goalTime: "3:59:59", plan: { alerts: [...Codes.ALERTS] } }, window.PACEMAKER_METRICS.settings.defaults);
    const race = Race.run(setup), events = Race.plan(setup, race, 1000).events;
    for (const [language, list] of Object.entries(words)) {
      for (const device of shapes) {
        for (const kind of Codes.ALERTS) {
          for (const miles of [false, true]) {
            const sample = Race.sample(kind, setup, race, events, miles ? 1609.344 : 1000);
            const variants = kind === "stop" ? [1, 2, 3].map((extra) => ({ ...sample, extra, gel: 12 })) : [{ ...sample, gap: -599 }, { ...sample, gap: 3599 }];
            for (const alert of variants) {
              const { worst, what } = window.outside(Alerts.draw(alert, { id: "fit", device, words: list, miles, ahead: 0, behind: 1 }), device);
              if (worst > 1) bad.push(`${language} ${kind} on ${device.id}: "${what}" ${worst.toFixed(1)} over`);
            }
          }
        }
      }
    }
    return bad;
  }, { shapes, words: Object.fromEntries(["en", "de", "ja"].map((l) => [l, data.text[l].alerts])) });
  expect(found.slice(0, 30), `${found.length} drawings spill`).toEqual([]);
});

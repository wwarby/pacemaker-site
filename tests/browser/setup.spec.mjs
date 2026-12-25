// The setup page: every control, and after each the code, the pictures, the link and the QR code still say the same.
import AxeBuilder from "@axe-core/playwright";
import { test, expect, corpus, data, frozen, nameOf, watches, STANDARD, ORIGIN, SLOTS_USED, watchShows } from "./site.mjs";

test("a new visitor gets the watch's own settings and their code @live", async ({ setup, page }) => {
  await setup.open();
  expect(await setup.code()).toBe(STANDARD);
  const shows = await setup.agrees();
  expect(shows.screens.length).toBe(1);
  await expect(page.locator("[data-face] svg")).toBeVisible();
});

test("the race and goal reach the code", async ({ setup, page }) => {
  await setup.open();
  await page.locator("[data-goal-race]").selectOption("8");
  await page.locator("[data-goal-value]").fill("3:30:00");
  let shows = await setup.agrees();
  expect(shows.goal).toMatchObject({ distance: 42195, time: 12_600_000 });
  await expect(page.locator("[data-pace]")).toContainText("4:58 /km");
  await page.locator('[data-unit="2"]').click();
  await expect(page.locator("[data-pace]")).toContainText("8:00 /mi");
  await page.locator('[data-type-goal="1"]').click();
  await page.locator("[data-goal-value]").fill("5:00");
  shows = await setup.agrees();
  expect(shows.goal.pace).toBeCloseTo(0.3, 6);
  await expect(page.locator("[data-pace]")).toContainText("3:30:58");
  await page.locator('[data-goal-type] ~ .d-goal [data-gu="1"]').click();
  shows = await setup.agrees();
  expect(shows.goal.pace).toBeCloseTo(300 / 1609.344, 6);
});

test("a distance of the runner's own, in kilometres or miles", async ({ setup, page }) => {
  await setup.open();
  await page.locator("[data-goal-race]").selectOption("0");
  await page.locator("[data-goal-custom]").fill("12.5");
  expect((await setup.agrees()).goal.distance).toBe(12500);
  await page.locator('[data-custom] [data-gu="1"]').click();
  expect((await setup.agrees()).goal.distance).toBeCloseTo(12.5 * 1609.344, 1);
  // Nonsense is left alone
  for (const bad of ["0", "-3", "999"]) await page.locator("[data-goal-custom]").fill(bad);
  expect((await setup.agrees()).goal.distance).toBeCloseTo(12.5 * 1609.344, 1);
});

test("a goal typed wrongly is marked, and never reaches the watch as a wrong one", async ({ setup, page }) => {
  await setup.open();
  const goal = page.locator("[data-goal-value]");
  for (const bad of ["", "soon", "1:2:3:4", "1.5", "0:00", "99999999", "<b>"]) {
    await goal.fill(bad);
    await expect(goal, bad).toHaveClass(/is-invalid/);
    await setup.agrees();
  }
  await goal.fill("22:30");
  await expect(goal).not.toHaveClass(/is-invalid/);
  expect((await setup.agrees()).goal.time).toBe(1_350_000);
});

test("no particular race leaves only a pace to aim for", async ({ setup, page }) => {
  await setup.open();
  await page.locator("[data-goal-race]").selectOption("-1");
  await expect(page.locator('[data-type-goal="0"]')).toBeDisabled();
  const shows = await setup.agrees();
  expect(shows.goal.distance).toBeNull();
});

test("every layout can be chosen, with a field in every place @live", async ({ setup }) => {
  await setup.open();
  for (const layout of [2, 3, 4, 5, 6, 7]) {
    await setup.layout(layout);
    const shows = await setup.agrees();
    expect(shows.screens[0].layout).toBe(layout);
    expect(shows.screens[0].fields.length).toBe(SLOTS_USED[layout].length);
  }
});

test("picking fields changes the code to the screen shown @live", async ({ setup }) => {
  await setup.open();
  await setup.layout(7);
  const chosen = { 0: 8, 1: 10, 2: 4, 3: 0, 6: 63, 4: 64, 5: 57 };
  for (const [slot, id] of Object.entries(chosen)) await setup.pick(Number(slot), id);
  const shows = await setup.agrees();
  expect(shows.screens[0].fields).toEqual(SLOTS_USED[7].map((slot) => chosen[slot]));
});

test("a row's second field can be left empty", async ({ setup }) => {
  await setup.open();
  await setup.layout(6);
  await setup.pick(1, -1);
  await setup.pick(5, -1);
  const shows = await setup.agrees();
  expect(shows.screens[0].fields[1]).toBe(-1);
  // The first of a row, and the middle of three, always show something
  await setup.layout(7);
  await setup.openField(6);
  await expect(setup.page.locator("[data-picker-groups]")).toBeHidden();
  await setup.page.locator("[data-change]").click();
  await expect(setup.page.locator('[data-pick="-1"]')).toHaveCount(0);
});

test("tapping the watch itself chooses a place", async ({ setup, page }) => {
  await setup.open();
  await page.locator("[data-face] [data-slot]").first().click();
  await expect(page.locator("[data-inspector]")).toBeVisible();
  await page.locator("[data-change]").click();
  await page.locator('[data-pick="10"]').click();
  await page.locator("[data-picker-close]").click();
  expect((await setup.agrees()).screens[0].fields[0]).toBe(10);
});

test("the picker finds fields by name, steps through the places and backs out", async ({ setup, page }) => {
  await setup.open();
  await setup.openField(0);
  const count = page.locator("[data-picker-count]");
  const first = await count.textContent();
  await page.locator("[data-picker-next]").click();
  await expect(count).not.toHaveText(first);
  await page.locator("[data-picker-prev]").click();
  await expect(count).toHaveText(first);
  await page.locator("[data-picker-prev]").click();
  await expect(count).not.toHaveText(first);
  await page.locator("[data-change]").click();
  await page.locator("[data-picker-search]").fill("cadence");
  await expect(page.locator("[data-pick]:visible").first()).toBeVisible();
  for (const text of await page.locator("[data-pick] .field-name").allTextContents()) expect(text.toLowerCase()).toContain("cad");
  await page.locator("[data-picker-search]").fill("zzzz");
  await expect(page.locator("[data-pick]")).toHaveCount(0);
  await expect(page.locator("[data-picker-empty]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-editor]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-inspector]")).toBeHidden();
  expect(await setup.code()).toBe(STANDARD);
});

test("a field's own look reaches the code, and goes when set back", async ({ setup, page }) => {
  await setup.open();
  await setup.openField(0);
  const shows = () => page.locator("[data-show-seg] button:enabled[aria-pressed=false]").first();
  await shows().click();
  expect((await setup.agrees()).styles["0"].show).toBeGreaterThan(0);
  await page.locator('[data-field-swatches] [data-set-colour="7"]').click();
  expect((await setup.agrees()).styles["0"].colour).toBe(7);
  await page.locator('[data-field-swatches] [data-set-colour="0"]').click();
  expect((await setup.agrees()).styles["0"].colour).toBe(0);
  // Heart rate averages over a time the runner picks
  await page.locator("[data-change]").click();
  await page.locator('[data-pick="0"]').click();
  await page.locator('[data-set-average="4"]').click();
  expect((await setup.agrees()).styles["0"].average).toBe(4);
  await page.locator('[data-set-average="0"]').click();
  expect((await setup.agrees()).styles["0"]?.average ?? 0).toBe(0);
});

test("colouring a goal field's whole box", async ({ setup, page }) => {
  await setup.open();
  await setup.pick(0, 8);
  await setup.openField(0);
  await page.locator("[data-fill-seg] [data-set-colour]").nth(1).click();
  expect((await setup.agrees()).styles["0"].colour).toBe(10);
  await page.locator("[data-fill-seg] [data-set-colour]").first().click();
  expect((await setup.agrees()).styles["0"]?.colour ?? 0).toBe(0);
});

test("more screens, each its own, and they can be taken away", async ({ setup, page }) => {
  await setup.open();
  for (let n = 2; n <= 5; n++) {
    await page.locator("[data-add-screen]").click();
    await setup.layout(n);
    await setup.pick(0, 20 + n);
    expect((await setup.agrees()).screens.length).toBe(n);
  }
  await expect(page.locator("[data-add-screen]")).toHaveCount(0);
  await page.locator('[data-seconds] [data-secs="20"]').click();
  expect((await setup.agrees()).screenSeconds).toBe(20);
  // A look set on a later screen moves with it when an earlier one goes
  await page.locator('[data-screen="3"]').click();
  await setup.openField(0);
  await page.locator('[data-field-swatches] [data-set-colour="6"]').click();
  await page.locator("[data-picker-done]").click();
  await page.locator('[data-screen="1"]').click();
  await page.locator("[data-screen-remove]").click();
  const shows = await setup.agrees();
  expect(shows.screens.length).toBe(4);
  expect(shows.styles).toEqual({ 14: { show: 0, average: 0, colour: 6 } });
  for (let n = 3; n >= 1; n--) {
    await page.locator(`[data-screen="${n}"]`).click();
    await page.locator("[data-screen-remove]").click();
    await setup.agrees();
  }
  await expect(page.locator("[data-screen-remove]")).toBeHidden();
  expect((await setup.agrees()).styles).toEqual({});
});

test("stops: placed, moved, changed and removed", async ({ setup, page }) => {
  await setup.open();
  await page.locator("[data-goal-race]").selectOption("8");
  await setup.unfold("fuel");
  await page.locator('[data-add-stop="1"]').click();
  await page.locator('[data-add-stop="2"]').click();
  await page.locator('[data-add-stop="3"]').click();
  let shows = await setup.agrees();
  expect(shows.plan.stops).toEqual([[5000, 1], [10000, 2], [15000, 3]]);
  const first = page.locator("[data-stops] li").first();
  await first.locator("[data-stop-at]").fill("21.1");
  await first.locator("[data-stop-at]").press("Tab");
  shows = await setup.agrees();
  expect(shows.plan.stops).toEqual([[10000, 2], [15000, 3], [21100, 1]]);
  await page.locator("[data-stops] li").first().locator('[data-type="3"]').click();
  await page.locator("[data-stops] li").nth(1).locator('[data-del="stops"]').click();
  shows = await setup.agrees();
  expect(shows.plan.stops).toEqual([[10000, 3], [21100, 1]]);
  await page.locator('[data-chip="warning"][data-v="500"]').click();
  expect((await setup.agrees()).plan.warning).toBe(500);
  await page.locator("[data-every]").fill("3");
  await page.locator("[data-every]").press("Tab");
  await page.locator("[data-fill]").click();
  shows = await setup.agrees();
  expect(shows.plan.stops.length).toBe(13);
  expect(shows.plan.stops[0]).toEqual([3000, 1]);
  // Never more than the watch holds
  await page.locator("[data-every]").fill("0.5");
  await page.locator("[data-every]").press("Tab");
  await page.locator("[data-fill]").click();
  expect((await setup.agrees()).plan.stops.length).toBe(24);
  await expect(page.locator('[data-add-stop="1"]')).toBeDisabled();
});

test("gels and drinks, by time or distance", async ({ setup, page }) => {
  await setup.open();
  await setup.unfold("fuel");
  await page.locator('[data-gel-card] .switch').click();
  await page.locator('[data-num="gelMinutes"]').fill("25");
  await page.locator('[data-num="gelMinutes"]').press("Tab");
  let shows = await setup.agrees();
  expect(shows.plan).toMatchObject({ gelOn: true, gelByDistance: false, gelEvery: 25 });
  await page.locator('[data-by="dist"]').click();
  await page.locator('[data-num="gelDistance"]').fill("7.5");
  await page.locator('[data-num="gelDistance"]').press("Tab");
  shows = await setup.agrees();
  expect(shows.plan).toMatchObject({ gelOn: true, gelByDistance: true, gelEvery: 7500 });
  await page.locator('[data-toggle="gelWaits"]').uncheck();
  expect((await setup.agrees()).plan.gelWaits).toBe(false);
  await page.locator('[data-drink-card] .switch').click();
  await page.locator('[data-num="drinkMinutes"]').fill("15");
  await page.locator('[data-num="drinkMinutes"]').press("Tab");
  expect((await setup.agrees()).plan).toMatchObject({ drinkOn: true, drinkMinutes: 15 });
  // Silly numbers change nothing
  for (const bad of ["0", "-5", "1"]) {
    await page.locator('[data-num="drinkMinutes"]').fill(bad);
    await page.locator('[data-num="drinkMinutes"]').press("Tab");
  }
  expect((await setup.agrees()).plan.drinkMinutes).toBe(15);
});

test("notes to self, with any words", async ({ setup, page }) => {
  await setup.open();
  await setup.unfold("fuel");
  const words = ["Hill, ease off", "Ålesund før målet", "加油！加油！", '<img src=x>&"\'', "🔥🔥 go", "0123456789abcdefXYZ"];
  for (const text of words) {
    await page.locator("[data-add-note]").click();
    await page.locator("[data-note-text]").last().fill(text);
    await page.locator("[data-note-text]").last().press("Tab");
  }
  await expect(page.locator("[data-add-note]")).toBeHidden();
  const shows = await setup.agrees();
  expect(shows.plan.notes.map((n) => n[1]).sort()).toEqual(words.map((w) => w.slice(0, 16)).sort());
  await expect(page.locator("[data-notes] img")).toHaveCount(0);
  await page.locator('[data-notes] [data-del="notes"]').first().click();
  expect((await setup.agrees()).plan.notes.length).toBe(5);
});

test("alerts: the presets, each on its own, and its choices", async ({ setup, page }) => {
  await setup.open();
  await setup.unfold("alerts");
  const bits = () => setup.agrees().then((s) => s.plan.alerts);
  await page.locator('[data-preset="lots"]').click();
  expect(await bits()).toBe(0xffff);
  await page.locator('[data-preset="few"]').click();
  await expect(page.locator('[data-preset="few"]')).toHaveAttribute("aria-pressed", "true");
  await page.locator('[data-preset="some"]').click();
  const some = await bits();
  await page.locator('label:has([data-toggle="alert:hr"])').click();
  expect(await bits()).toBeGreaterThan(some);
  await page.locator('[data-num="hr"]').fill("182");
  await page.locator('[data-num="hr"]').press("Tab");
  expect((await setup.agrees()).plan.hr).toBe(182);
  await page.locator('label:has([data-toggle="alert:clock"])').click();
  await page.locator('[data-chip="clock"][data-v="15"]').click();
  expect((await setup.agrees()).plan.clock).toBe(15);
  await page.locator('[data-chip="splits"][data-v="1"]').click();
  await page.locator('[data-chip="splits"][data-v="5"]').click();
  expect((await setup.agrees()).plan.splitSet).toBe(1);
  // The last of them can't be taken off
  await page.locator('[data-chip="splits"][data-v="1"]').click();
  expect((await setup.agrees()).plan.splitSet).toBe(1);
  await page.locator('[data-showfor="10"]').click();
  await page.locator("label:has([data-buzz])").click();
  expect((await setup.agrees()).plan).toMatchObject({ show: 10, buzz: false });
});

test("every alert can be seen on the watch", async ({ setup, page }) => {
  await setup.open();
  await setup.unfold("alerts");
  const buttons = page.locator("[data-groups] [data-show]");
  await expect(buttons).toHaveCount(16);
  for (let i = 0; i < 16; i++) {
    await buttons.nth(i).click();
    await expect(page.locator("[data-face] svg[role=img]")).toBeVisible();
    await page.locator("[data-face]").click();
  }
  expect(await setup.code()).toBe(STANDARD);
});

test("the race plays, seeks and closes", async ({ setup, page }) => {
  await setup.open();
  await setup.unfold("fuel");
  await page.locator('[data-add-stop="1"]').click();
  const code = await setup.code();
  await page.locator("[data-run]").click();
  await expect(page.locator("[data-player]")).toBeVisible();
  await expect.poll(() => page.locator("[data-time]").textContent(), { timeout: 10_000 }).not.toBe("0:00");
  await page.locator("[data-play]").click();
  const stopped = await page.locator("[data-time]").textContent();
  await page.locator("[data-next]").click();
  await expect(page.locator("[data-time]")).not.toHaveText(stopped);
  await page.locator("[data-seek]").fill("1000");
  await expect(page.locator("[data-dist]")).toContainText("5.00");
  await page.locator("[data-seek]").fill("0");
  await page.locator("[data-close]").click();
  await expect(page.locator("[data-bar]")).toBeVisible();
  expect(await setup.code()).toBe(code);
  await setup.agrees();
});

test("colours, lines and lap correction reach the code", async ({ setup, page }) => {
  await setup.open();
  await setup.unfold("look");
  await page.locator('[data-swatches="aheadColour"] [data-v="9"]').click();
  await page.locator('[data-swatches="behindColour"] [data-v="14"]').click();
  await page.locator('label:has([data-setting="whiteLines"])').click();
  await page.locator('label:has([data-setting="lapCorrection"])').click();
  let shows = await setup.agrees();
  expect(shows).toMatchObject({ ahead: 9, behind: 14, whiteLines: true, lapCorrection: true, colourByTarget: true });
  await page.locator('label:has([data-setting="colourByTarget"])').click();
  shows = await setup.agrees();
  expect(shows.colourByTarget).toBe(false);
  await expect(page.locator("[data-colours]")).toBeHidden();
  // What only changes the picture never changes the code
  const code = await setup.code();
  await page.locator('[data-preview="light"]').click();
  await expect(page.locator("[data-setup-watch]")).toHaveClass(/is-light/);
  await page.locator('[data-preview="miles"]').click();
  expect(await setup.code()).toBe(code);
});

test("choosing a watch redraws it and goes in the link, not the code", async ({ setup, page }) => {
  await setup.open();
  const code = await setup.code();
  for (const id of ["venusq2", "fenix6pro", "fr965"]) {
    await setup.chooseWatch(id);
    expect(await setup.code()).toBe(code);
    await setup.agrees();
  }
  await page.reload();
  await expect(page.locator("select[data-device]")).toHaveValue("fr965");
});

test("every way of taking the code away gives the same code @live", async ({ setup, page, seen }) => {
  await setup.open();
  await setup.pick(0, 8);
  const code = await setup.code();
  const link = `${ORIGIN}/code/#c=${code}&w=fr265`;
  await page.locator(".code-box ~ .composer-actions [data-copy]").click();
  await expect.poll(() => seen.copied).toEqual([code]);
  await expect(page.locator("[data-toast]")).not.toBeEmpty();
  await page.locator("[data-copy-link]").click();
  await expect.poll(() => seen.copied).toEqual([code, link]);
  const quick = page.locator(".sp-quick [data-copy]");
  if (await quick.isVisible()) {
    await quick.click();
    await expect.poll(() => seen.copied).toEqual([code, link, code]);
  }
});

test("the phone's share sheet gets the link to the code @touch", async ({ setup, page, hasTouch }) => {
  test.skip(!hasTouch, "Share is offered on touch screens");
  await page.addInitScript(() => { navigator.share = (what) => { window.__shared = what; return Promise.resolve(); }; });
  await setup.open();
  await page.locator("[data-share]").click();
  expect(await page.evaluate(() => window.__shared.url)).toBe(`${ORIGIN}/code/#c=${await setup.code()}&w=fr265`);
});

for (const clipboard of ["refuses", "missing"]) {
  test.describe(`a clipboard that ${clipboard === "missing" ? "is missing" : "refuses"}`, () => {
    test.use({ clipboard });
    test("offers the code to copy by hand", async ({ setup, page, seen }) => {
      await setup.open();
      await page.locator(".code-box ~ .composer-actions [data-copy]").click();
      await expect.poll(() => seen.prompts.map((p) => p.text)).toEqual([await setup.code()]);
    });
  });
}

test("the setup is still there after a reload, and Reset brings back the watch's own", async ({ setup, page }) => {
  await setup.open();
  await setup.pick(0, 8);
  await page.locator("[data-goal-race]").selectOption("7");
  await page.locator("[data-add-screen]").click();
  await setup.unfold("fuel");
  await page.locator('[data-add-stop="2"]').click();
  const code = await setup.code();
  await page.reload();
  await expect(page.locator(".code-box")).toHaveText(code);
  await setup.agrees();
  await page.locator("[data-reset]").click();
  await expect(page.locator(".code-box")).toHaveText(STANDARD);
  await page.reload();
  await expect(page.locator(".code-box")).toHaveText(STANDARD);
});

test("a code pasted in opens for editing, and a bad one changes nothing", async ({ setup, page }) => {
  await setup.open();
  await setup.paste(frozen("race 8"));
  await expect(page.locator("[data-load-result]")).not.toBeEmpty();
  expect((await setup.agrees()).goal.distance).toBe(42195);
  const code = await setup.code();
  for (const bad of ["hello", code.slice(0, -1), `${code}${code}`, "", "<script>alert(1)</script>"]) {
    await setup.paste(bad);
    await expect(page.locator(".code-box")).toHaveText(code);
  }
  await page.locator("[data-load-input]").fill(`  “${STANDARD}” \n`);
  await page.locator("[data-load-input]").press("Enter");
  await expect(page.locator(".code-box")).toHaveText(STANDARD);
});

test("a share link pasted in opens too", async ({ setup, page }) => {
  await setup.open();
  const code = frozen("race 7");
  await setup.paste(`${ORIGIN}/code/#c=${code}&w=venu3`);
  await expect(page.locator(".code-box")).toHaveText(code);
});

test("a setup link opens its setup, once: later edits survive a reload", async ({ setup, page }) => {
  const code = frozen("race 8");
  await setup.open(`/setup/?code=${code}&w=venu3`);
  await expect(page.locator(".code-box")).toHaveText(code);
  await expect(page.locator("select[data-device]")).toHaveValue("venu3");
  await expect(page).toHaveURL(`${ORIGIN}/setup/`);
  await setup.layout(2);
  const edited = await setup.code();
  await page.reload();
  await expect(page.locator(".code-box")).toHaveText(edited);
});

test("a setup link with a broken code says so and opens the last setup", async ({ setup, page }) => {
  await setup.open();
  await setup.layout(3);
  const code = await setup.code();
  await setup.open(`/setup/?code=${code.slice(0, -3)}&w=nosuchwatch`);
  await expect(page.locator(".code-box")).toHaveText(code);
  await expect(page.locator("[data-load-result]")).not.toBeEmpty();
  await expect(page.locator("select[data-device]")).toHaveValue("fr265");
  await expect(page).toHaveURL(`${ORIGIN}/setup/`);
});

// What an older or newer visit, or a fault, might have left in the browser
const REMEMBERED = {
  "is from before screens and plans": JSON.stringify({ goalRace: 7, goalTime: "1:45:00", layout: 4, topMetric1: 8 }),
  "is from a newer site": JSON.stringify({ goalRace: 8, layout: 12, topMetric1: 999, moreScreens: [{ layout: 9 }], plan: { alerts: ["teleport"], show: 99, stops: [[1, 9]] }, styles: { 500: { show: 9 } }, other: 1 }),
  "has the wrong types": JSON.stringify({ goalRace: "8", goalTime: 5, layout: "x", plan: { stops: "none", notes: [[1]], splits: 5 }, moreScreens: {}, styles: [1] }),
  "would loop for ever": JSON.stringify({ screenSeconds: 0, plan: { drinkOn: true, drinkMinutes: 0, clock: 0, gelOn: true, gelMinutes: 0 } }),
  "is half written": '{"goalRace":8,"goalTime":"3:0',
  "is not an object": "42",
};
for (const [what, value] of Object.entries(REMEMBERED)) {
  test(`the page works when what the browser remembers ${what}`, async ({ setup, page }) => {
    await page.addInitScript(([value]) => {
      if (!sessionStorage.getItem("seeded")) {
        sessionStorage.setItem("seeded", "1");
        localStorage.setItem("pacemaker.setup", value);
        localStorage.setItem("pacemaker.device", "a watch that never was");
      }
    }, [value]);
    await setup.open();
    await setup.agrees();
    await setup.unfold();
    await setup.layout(2);
    await setup.agrees();
  });
}

test("setting up works in a browser that won't remember anything", async ({ setup, page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new DOMException("no", "SecurityError"); } });
  });
  await setup.open();
  await setup.pick(0, 8);
  await setup.chooseWatch("venu3");
  await setup.agrees();
});

test("setting up works when the browser's memory is full", async ({ setup, page }) => {
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; });
  await setup.open();
  await setup.pick(0, 8);
  await setup.agrees();
});

test("a setup too long for the watch's settings box says so", async ({ setup, page }) => {
  await setup.open();
  await expect(page.locator("[data-too-long]")).toBeHidden();
  const longest = corpus.map((c) => c.code).reduce((a, b) => (a.length > b.length ? a : b));
  await setup.paste(longest);
  if (longest.length > 600) await expect(page.locator("[data-too-long]")).toBeVisible();
  else await expect(page.locator("[data-too-long]")).toBeHidden();
  await setup.agrees();
});

test("the page stays inside the screen", async ({ setup, page }) => {
  await setup.open();
  await setup.unfold();
  await setup.layout(7);
  for (const width of [320, 375, (page.viewportSize() ?? { width: 1440 }).width]) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), { message: `at ${width}` }).toBeLessThanOrEqual(0);
    await setup.openField(0);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), { message: `editor at ${width}` }).toBeLessThanOrEqual(0);
    await page.locator("[data-picker-close]").click();
  }
});

test("nothing on the setup page shuts out people using assistive technology", async ({ setup, page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await setup.open();
  const check = async (what) => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    // The words inside an alert's thumbnail are part of its picture of the watch, not the button's label
    const found = violations.map((v) => ({ id: v.id, at: v.nodes.map((n) => String(n.target)).filter((t) => !(v.id === "label-content-name-mismatch" && t.startsWith("button[data-show="))) }));
    expect(found.filter((v) => v.at.length).map((v) => `${v.id}: ${v.at.join(", ")}`), what).toEqual([]);
  };
  await check("first sight");
  await setup.unfold();
  await page.locator('[data-add-stop="1"]').click();
  await page.locator("[data-add-note]").click();
  await page.locator("[data-add-screen]").click();
  await check("everything open");
  await setup.openField(0);
  await check("a field's settings");
  await page.locator("[data-change]").click();
  await check("the list of fields");
});

test("the designer can be used with a keyboard alone", async ({ setup, page, hasTouch }) => {
  test.skip(hasTouch, "a keyboard");
  await setup.open();
  await page.locator('[data-slot-button="0"]').focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-change]")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-picker-search]")).toBeFocused();
  await page.keyboard.type("elapsed");
  await page.locator("[data-pick]").first().focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-change]")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-inspector]")).toBeHidden();
  await setup.agrees();
});

test("a switch just flipped shows its choices at once, and the keyboard stays on what was pressed", async ({ setup, page }) => {
  await setup.open();
  await setup.unfold();
  for (const [toggle, choice] of [["gelOn", '[data-num="gelMinutes"]'], ["drinkOn", '[data-num="drinkMinutes"]']]) {
    const box = page.locator(`[data-toggle="${toggle}"]`);
    await box.focus();
    await page.keyboard.press("Space");
    await expect(page.locator(choice)).toBeVisible();
    await expect(box).toBeFocused();
  }
  for (const selector of ['[data-layouts] [data-layout="3"]', '[data-swatches="aheadColour"] [data-v="9"]', '[data-chip="warning"][data-v="300"]', '[data-unit="1"]', '[data-toggle="alert:hr"]', '[data-chip="lasts"][data-v="mile"]', '[data-showfor="8"]']) {
    const control = page.locator(selector);
    await control.focus();
    await page.keyboard.press("Space");
    await expect(control, selector).toBeFocused();
  }
  await setup.agrees();
});

test("every field can be picked, and the watch shows that field @exhaustive", async ({ setup, page }) => {
  test.setTimeout(240_000);
  await setup.open();
  await setup.layout(2);
  for (const { id } of data.metrics) {
    await setup.pick(0, id);
    expect((await setup.agrees()).screens[0].fields[0]).toBe(id);
  }
});

test("every watch can be chosen, and the page still agrees with it @exhaustive", async ({ setup, page }) => {
  test.setTimeout(240_000);
  await setup.open();
  await setup.layout(7);
  for (const { id, shape } of watches) {
    await setup.chooseWatch(id);
    await setup.agrees();
    if (shape === "rectangle") await expect(page.locator("[data-setup-watch]")).toHaveClass(/watch--rect/);
  }
});

test("every code a release gave out opens for editing and means the same to the watch @exhaustive", async ({ setup, page }) => {
  test.setTimeout(600_000);
  await setup.open();
  for (const { name, code } of corpus) {
    await setup.paste(code);
    const now = await setup.code();
    const before = watchShows(code), after = watchShows(now);
    // With no race a finish time says nothing, so the designer asks for a pace instead
    if (before.goal.distance === null && before.goal.pace === null) before.goal = after.goal;
    expect(after, name).toEqual(before);
  }
  await setup.agrees();
});

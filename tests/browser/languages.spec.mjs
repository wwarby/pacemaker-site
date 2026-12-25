// The setup page doing the same job in another language, nothing spilling off a phone, and visitors sent to theirs.
// English and German stand for every language, Japanese for one that shares nothing with them, and Arabic for one read
// right to left.
import { readFileSync } from "node:fs";
import { parse } from "yaml";
import { test, expect, frozen, STANDARD, ORIGIN } from "./site.mjs";

const languages = parse(readFileSync(new URL("../../_data/languages.yml", import.meta.url), "utf8"));
const spill = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (const { code: language, hreflang, dir } of languages.filter((l) => ["en", "de", "ja", "ar"].includes(l.code))) {
  const base = language === "en" ? "" : `/${language}`;
  const live = ["de", "ja", "ar"].includes(language) ? " @live" : "";

  test(`${language}: setting up a watch, start to finish${live}`, async ({ setup, page, seen }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await setup.open(`${base}/setup/`);
    await expect(page.locator("html")).toHaveAttribute("lang", hreflang);
    if (dir) await expect(page.locator("html")).toHaveAttribute("dir", dir);
    expect(await setup.code()).toBe(STANDARD);
    await setup.layout(7);
    await setup.pick(0, 8);
    await page.locator("[data-goal-race]").selectOption("8");
    await page.locator("[data-goal-value]").fill("3:45:00");
    await page.locator("[data-add-screen]").click();
    await setup.unfold();
    await page.locator('[data-add-stop="3"]').click();
    await page.locator("[data-gel-card] .switch").click();
    await page.locator("[data-drink-card] .switch").click();
    await page.locator("[data-add-note]").click();
    await page.locator('[data-preset="lots"]').click();
    await setup.agrees();
    await expect.poll(() => spill(page)).toBeLessThanOrEqual(0);
    await setup.openField(0);
    await expect.poll(() => spill(page)).toBeLessThanOrEqual(0);
    await page.locator("[data-picker-close]").click();
    // Nothing left unfilled
    expect(await page.locator("body").innerText()).not.toMatch(/undefined|NaN|\[object|%[a-z_]+%|\bd_[a-z]+_|\bsetup_[a-z]+/);
    const code = await setup.code();
    await page.locator(".code-box ~ .composer-actions [data-copy]").click();
    await expect.poll(() => seen.copied).toEqual([code]);
    await page.goto(await page.locator("[data-use]").getAttribute("href"));
    await expect(page.locator("[data-code-card] [data-code]")).toHaveText(code);
    await expect(page.locator("[data-code-screen] svg")).toBeVisible();
    await expect.poll(() => spill(page)).toBeLessThanOrEqual(0);
  });

  if (language === "en" || language === "de") test(`${language}: the home and help pages open`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    for (const path of [`${base}/`, `${base}/help/`]) {
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("lang", hreflang);
      await expect(page.locator("h1")).toBeVisible();
      await expect.poll(() => spill(page), { message: path }).toBeLessThanOrEqual(0);
    }
    await page.locator("[data-help-device]").selectOption("fr265", { force: true });
    await expect(page.locator("[data-pick-result]")).toContainText("Forerunner 265");
  });
}

// The redirect leaves robots where they are, and test browsers say they are one: these say they are not
const visitor = async (page, languagesWanted) => {
  await page.addInitScript((wanted) => {
    Object.defineProperty(navigator, "webdriver", { configurable: true, get: () => false });
    Object.defineProperty(navigator, "languages", { configurable: true, get: () => wanted });
    Object.defineProperty(navigator, "userAgent", { configurable: true, get: () => "Mozilla/5.0 (a person's browser)" });
  }, languagesWanted);
};

test("a German visitor lands on the German code page with their code @live", async ({ page }) => {
  await visitor(page, ["de-DE", "en"]);
  await page.goto(`/code/#c=${frozen("race 7")}&w=venu3`);
  await expect(page).toHaveURL(`${ORIGIN}/de/code/#c=${frozen("race 7")}&w=venu3`);
  await expect(page.locator("[data-code-card] [data-code]")).toHaveText(frozen("race 7"));
});

test("a setup link keeps its setup on the way to the visitor's language", async ({ setup, page }) => {
  await visitor(page, ["fr-CA"]);
  await page.goto(`/setup/?code=${frozen("race 8")}`);
  await expect(page).toHaveURL(`${ORIGIN}/fr/setup/`);
  await expect(page.locator(".code-box")).toHaveText(frozen("race 8"));
});

test("a language picked from the menu is kept, and the setup with it", async ({ setup, page }) => {
  await visitor(page, ["en-GB"]);
  await setup.open();
  await setup.layout(2);
  const code = await setup.code();
  await page.locator("[data-lang-menu] summary").click();
  await page.locator('[data-lang-menu] a[hreflang="nl"]').click();
  await expect(page).toHaveURL(`${ORIGIN}/nl/setup/`);
  await expect(page.locator(".code-box")).toHaveText(code);
  await page.goto("/setup/");
  await expect(page).toHaveURL(`${ORIGIN}/nl/setup/`);
  await page.locator("[data-lang-menu] summary").click();
  await page.locator('[data-lang-menu] a[hreflang="en"]').click();
  await expect(page).toHaveURL(`${ORIGIN}/setup/`);
  await expect(page.locator(".code-box")).toHaveText(code);
});

test("a visitor whose language the site doesn't have stays on English", async ({ page }) => {
  await visitor(page, ["xx-XX"]);
  await page.goto("/setup/");
  await expect(page.locator(".code-box")).not.toBeEmpty();
  await expect(page).toHaveURL(`${ORIGIN}/setup/`);
});

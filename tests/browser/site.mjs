// What every browser test shares: the built site served at its real address, everything outside it stood in for, and
// a check after each test that nothing went wrong unseen (a script error, a missing file).
import { test as base, expect } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import jsQR from "jsqr";
import { releases, watchShows } from "../watch.mjs";

export { expect, releases, watchShows };
export const ORIGIN = "https://pacemaker.wwarby.com";
export const API = "https://pacemaker-api.wwarby.com/contact";
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const BUILT = join(ROOT, "_site");
const LIVE = !!process.env.LIVE;
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon", ".woff2": "font/woff2", ".xml": "application/xml", ".txt": "text/plain",
};

const json = (path) => JSON.parse(readFileSync(join(ROOT, path), "utf8"));
export const data = json("_data/metrics.json");
export const watches = json("_data/devices.json");
export const corpus = releases.flatMap((r) => r.corpus.accepted.map((c) => ({ ...c, name: `${r.version} ${c.name}` })));
export const frozen = (name) => corpus.find((c) => c.name.endsWith(` ${name}`)).code;
// The code for the watch app's own settings: a new visitor's first code
export const STANDARD = frozen("default");
export const SLOTS_USED = releases.at(-1).catalogue.slotsUsed;
export const nameOf = (id, language = "en") => (id < 0 ? data.text[language].none : data.text[language].names[id]);

// As GitHub Pages serves it: folders by their index.html, and 404.html for anything missing
function serve(route) {
  const path = decodeURIComponent(new URL(route.request().url()).pathname);
  let file = normalize(join(BUILT, path));
  if (!file.startsWith(BUILT)) return route.abort();
  if (path.endsWith("/")) file = join(file, "index.html");
  const found = existsSync(file) && extname(file);
  if (!found) file = join(BUILT, "404.html");
  return route.fulfill({ status: found ? 200 : 404, contentType: TYPES[extname(file)] || "application/octet-stream", body: readFileSync(file) });
}

export const test = base.extend({
  // The visitor's clipboard: "works", "refuses" or "missing"
  clipboard: ["works", { option: true }],
  // What the contact service answers
  contactStatus: [200, { option: true }],
  // What went out and what went wrong. Runs for every test, whether it asks for it or not, or its pages would come from
  // the live site. Tests that expect a problem take it off the list
  seen: [async ({ context, page, clipboard, contactStatus }, use) => {
    if (!LIVE && !existsSync(join(BUILT, "index.html"))) throw new Error("No built site in _site: run scripts/test.sh");
    const seen = { problems: [], copied: [], contact: [], prompts: [], strangers: [] };
    await context.exposeFunction("__copied", (text) => seen.copied.push(text));
    await context.addInitScript((clipboard) => {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
        works: { writeText: (text) => window.__copied(text) }, refuses: { writeText: () => Promise.reject(new Error("no")) },
      }[clipboard] });
    }, clipboard);
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin === ORIGIN) return LIVE ? route.continue() : serve(route);
      if (["blob:", "data:"].includes(url.protocol)) return route.continue();
      if (url.host === "i.wwarby.com") return route.fulfill({ contentType: "text/javascript", headers: { "access-control-allow-origin": "*" }, body: "" });
      if (url.host === "challenges.cloudflare.com") return route.fulfill({ contentType: "text/javascript", body: TURNSTILE });
      if (url.href === API) {
        seen.contact.push(route.request().postData() ?? "");
        return route.fulfill({ status: contactStatus, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ ok: contactStatus === 200 }) });
      }
      seen.strangers.push(url.href);
      return route.abort();
    });
    page.on("pageerror", (error) => seen.problems.push(`script error: ${error.message}`));
    page.on("console", (message) => {
      // Said again, with less detail, by the response and failure checks below
      // 2152398850 is Firefox's NS_BINDING_ABORTED: a font still loading as the visitor moved to the next page
      if (message.type() === "error" && !/Failed to load resource|due to access control checks|download failed .* status=2152398850 /.test(message.text())) seen.problems.push(`console: ${message.text()}`);
    });
    page.on("response", (response) => {
      if (response.url().startsWith(ORIGIN) && response.status() >= 400) seen.problems.push(`${response.status()} ${response.url()}`);
    });
    page.on("requestfailed", (request) => {
      // Moving to the next page cancels what the last one was still loading, in each browser's own words
      const why = request.failure()?.errorText ?? "";
      if (request.url().startsWith(ORIGIN) && !/ERR_ABORTED|NS_BINDING_ABORTED|cancell?ed/i.test(why)) seen.problems.push(`${why} ${request.url()}`);
    });
    page.on("dialog", (dialog) => {
      seen.prompts.push({ message: dialog.message(), text: dialog.defaultValue() });
      dialog.dismiss();
    });
    await use(seen);
    expect(seen.problems, "nothing went wrong unseen").toEqual([]);
    expect(seen.strangers, "the page called nobody unexpected").toEqual([]);
  }, { auto: true }],
  setup: async ({ page, seen }, use) => use(new SetupPage(page, seen)),
});

// Cloudflare's spam check, always passing
const TURNSTILE = `window.turnstile = {
  render(el, o) { this.o = o; return "w"; }, execute() { setTimeout(() => this.o.callback("test-token"), 0); },
  reset() {}, remove() {}, getResponse() { return "test-token"; }, isExpired() { return false; }, ready(f) { f(); } };
  const name = new URL(document.currentScript.src).searchParams.get("onload"); if (name && window[name]) window[name]();`;

// The setup page, driven the way a person does: by what's on the screen
export class SetupPage {
  constructor(page, seen) {
    this.page = page;
    this.seen = seen;
    this.language = "en";
  }

  async open(path = "/setup/") {
    const first = path.split("/")[1];
    this.language = data.text[first] ? first : "en";
    await this.page.goto(path);
    await expect(this.page.locator(".code-box")).not.toBeEmpty();
  }

  code() {
    return this.page.locator(".code-box").textContent();
  }

  // The setup the page is keeping
  state() {
    return this.page.evaluate(() => JSON.parse(localStorage.getItem("pacemaker.setup")));
  }

  async unfold(...names) {
    for (const name of names.length ? names : ["fuel", "alerts", "look"]) {
      const fold = this.page.locator(`[data-fold="${name}"]`);
      if ((await fold.getAttribute("open")) === null) await fold.locator("summary").click();
    }
  }

  async chooseWatch(id) {
    const name = watches.find((w) => w.id === id).name;
    await this.page.locator(".wp-button").click();
    await this.page.locator(".wp-search").fill(name);
    await this.page.locator(".wp-option:visible").filter({ hasText: new RegExp(`^\\s*${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`) }).first().click();
    await expect(this.page.locator("[data-device]")).toHaveValue(id);
  }

  async layout(n) {
    await this.page.locator(`[data-layouts] [data-layout="${n}"]`).click();
  }

  async openField(slot) {
    await this.page.locator(`[data-slot-button="${slot}"]`).click();
    await expect(this.page.locator("[data-inspector]")).toBeVisible();
  }

  // Chooses what a place shows, and goes back to the steps
  async pick(slot, id) {
    await this.openField(slot);
    const list = this.page.locator("[data-picker-groups]");
    if (!(await list.isVisible())) await this.page.locator("[data-change]").click();
    await list.locator(`[data-pick="${id}"]`).click();
    await expect(this.page.locator("[data-editor]")).toBeVisible();
    await this.page.locator("[data-picker-done]").click();
    await expect(this.page.locator("[data-inspector]")).toBeHidden();
    await expect(this.page.locator(`[data-slot-button="${slot}"] .slot-name`)).toHaveText(nameOf(id, this.language));
  }

  async paste(code) {
    await this.page.locator("[data-load-input]").fill(code);
    await this.page.locator("[data-load]").click();
  }

  // The heart of these tests: the code on the page, read as the watch reads it, is what the page is showing, and every
  // way of taking the code away (both boxes, the phone button, the QR code) hands over that same code. Returns what the
  // watch will run.
  async agrees() {
    const page = await this.page.evaluate(() => {
      const $ = (s) => document.querySelector(s);
      const all = (s) => [...document.querySelectorAll(s)];
      const pressed = (s, attribute) => all(s).find((b) => b.getAttribute("aria-pressed") === "true")?.getAttribute(attribute);
      const svg = $("[data-qr] svg");
      return {
        codes: all("[data-code]").map((c) => c.textContent),
        next: $("[data-use]").href,
        device: $("select[data-device]").value,
        screen: Number(pressed("[data-screen]", "data-screen") ?? 0),
        screens: all("[data-screen]").length || 1,
        layout: Number(pressed("[data-layouts] [data-layout]", "data-layout")),
        fields: all("[data-slot-button]").map((b) => [Number(b.dataset.slotButton), b.querySelector(".slot-name").textContent]),
        tappable: all("[data-face] [data-slot]").map((h) => Number(h.getAttribute("data-slot"))),
        race: Number($("[data-goal-race]").value),
        goal: $("[data-goal-value]").value,
        qr: { size: Number(svg.getAttribute("viewBox").split(" ")[2]), path: svg.querySelector("path").getAttribute("d") },
        tooLong: !$("[data-too-long]").hidden,
      };
    });
    const [code] = page.codes;
    expect(page.codes, "both code boxes").toEqual([code, code]);
    const shows = watchShows(code);
    expect(shows, `the watch takes ${code}`).not.toBeNull();
    expect(page.tooLong).toBe(code.length > 600);
    expect(shows.screens.length).toBe(page.screens);
    const screen = shows.screens[page.screen];
    expect(page.layout).toBe(screen.layout);
    // The page lists places in the order they sit on the screen
    expect(Object.fromEntries(page.fields)).toEqual(Object.fromEntries(SLOTS_USED[screen.layout].map((slot, i) => [slot, nameOf(screen.fields[i], this.language)])));
    const drawn = [...page.tappable].sort();
    // The watch gives the whole row to a field whose partner is empty, so an empty place has nothing to tap
    expect(drawn).toEqual(SLOTS_USED[screen.layout].filter((_, i) => screen.fields[i] >= 0).sort());
    const link = `${ORIGIN}${this.language === "en" ? "" : `/${this.language}`}/code/#c=${code}&w=${page.device}`;
    expect(page.next).toBe(link);
    expect(readQr(page.qr)).toBe(link);
    return shows;
  }
}

// Reads a QR code drawn on the page, as a phone's camera would
export function readQr({ size, path }) {
  const scale = 4;
  const side = size * scale;
  const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
  for (const [, x, y] of path.matchAll(/M(\d+) (\d+)h1v1h-1z/g)) {
    for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) pixels.fill(0, ((y * scale + dy) * side + x * scale + dx) * 4, ((y * scale + dy) * side + x * scale + dx) * 4 + 3);
  }
  return jsQR(pixels, side, side)?.data;
}

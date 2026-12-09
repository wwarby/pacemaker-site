// node --test scripts/lang_detect.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { pick, isBot, langOfPath, target } = require("../_includes/lang-detect.js");
const yml = readFileSync(fileURLToPath(new URL("../_data/languages.yml", import.meta.url)), "utf8");
const codes = [...yml.matchAll(/^- code: (\S+)/gm)].map((m) => m[1]);

test("the site's languages are read", () => {
  assert.equal(codes.length, 36);
  assert.ok(codes.includes("zh-hant") && codes.includes("nb"));
});

test("picks exact, regional and aliased languages", () => {
  assert.equal(pick(["de-DE", "en"], codes), "de");
  assert.equal(pick(["pt-BR"], codes), "pt");
  assert.equal(pick(["es-419"], codes), "es");
  assert.equal(pick(["zh-TW"], codes), "zh-hant");
  assert.equal(pick(["zh-HK"], codes), "zh-hant");
  assert.equal(pick(["zh-Hant-SG"], codes), "zh-hant");
  assert.equal(pick(["zh-CN"], codes), "zh-hans");
  assert.equal(pick(["zh"], codes), "zh-hans");
  assert.equal(pick(["nn-NO"], codes), "nb");
  assert.equal(pick(["no"], codes), "nb");
  assert.equal(pick(["iw"], codes), "he");
  assert.equal(pick(["in"], codes), "id");
});

test("takes the first supported language in order of preference", () => {
  assert.equal(pick(["cy", "ga", "fr-CA", "de"], codes), "fr");
  assert.equal(pick(["en-GB", "de"], codes), "en");
  assert.equal(pick(["cy"], codes), null);
  assert.equal(pick([], codes), null);
});

test("knows crawlers and Lighthouse", () => {
  assert.ok(isBot({ userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1)" }));
  assert.ok(isBot({ userAgent: "Mozilla/5.0 ... Chrome-Lighthouse" }));
  assert.ok(isBot({ userAgent: "Mozilla/5.0 HeadlessChrome/120" }));
  assert.ok(isBot({ userAgent: "Mozilla/5.0", webdriver: true }));
  assert.ok(!isBot({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1" }));
});

test("reads a page's language from its path", () => {
  assert.equal(langOfPath("/", codes), "en");
  assert.equal(langOfPath("/setup/", codes), "en");
  assert.equal(langOfPath("/de/", codes), "de");
  assert.equal(langOfPath("/zh-hant/help/", codes), "zh-hant");
});

const base = { pageLang: "en", codes, stored: null, bot: false, preferred: ["de-DE"], path: "/setup/", search: "", hash: "#watch" };

test("sends a first visit to its language, keeping the page and hash", () => {
  assert.equal(target(base), "/de/setup/#watch");
});

test("a saved choice always wins", () => {
  assert.equal(target({ ...base, stored: "en" }), null);
  assert.equal(target({ ...base, stored: "fr" }), "/fr/setup/#watch");
  assert.equal(target({ ...base, stored: "fr", bot: true }), "/fr/setup/#watch");
});

test("never redirects crawlers, other languages or English speakers", () => {
  assert.equal(target({ ...base, bot: true }), null);
  assert.equal(target({ ...base, pageLang: "de", preferred: ["fr"] }), null);
  assert.equal(target({ ...base, preferred: ["en-US", "de"] }), null);
  assert.equal(target({ ...base, preferred: ["cy"] }), null);
  assert.equal(target({ ...base, stored: "xx" }), "/de/setup/#watch");
});

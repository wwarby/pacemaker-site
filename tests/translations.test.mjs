// Every language says everything English does, with the same placeholders and markup.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { read } from "./site-scripts.mjs";
import { data } from "./random.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const languages = parse(read("_data/languages.yml"));
const codes = languages.map((l) => l.code);
const words = Object.fromEntries(codes.map((c) => [c, parse(read(`_data/i18n/${c}.yml`))]));
const found = (text, pattern) => [...String(text).matchAll(pattern)].map((m) => m[0]).sort();
const PLACEHOLDERS = /%[a-z_]+%/g;
// <wbr> only says where a line may break, which differs by language
const TAGS = /<\/?(?!wbr)[a-z]+/g;

test("the languages, their files and their field names are the same list", () => {
  assert.equal(codes[0], "en");
  assert.deepEqual(readdirSync(`${root}/_data/i18n`).map((f) => f.replace(".yml", "")).sort(), [...codes].sort());
  assert.deepEqual(Object.keys(data.text).sort(), [...codes].sort());
});

function same(english, other, path) {
  if (Array.isArray(english)) {
    assert.ok(Array.isArray(other) && other.length === english.length, `${path}: ${other?.length} of ${english.length}`);
    english.forEach((v, i) => same(v, other[i], `${path}[${i}]`));
  } else if (english && typeof english === "object") {
    assert.deepEqual(Object.keys(other ?? {}).sort(), Object.keys(english).sort(), path);
    for (const [k, v] of Object.entries(english)) same(v, other[k], `${path}.${k}`);
  } else {
    assert.equal(typeof other, typeof english, path);
    if (typeof english !== "string") return;
    if (english.trim()) assert.ok(other.trim(), `${path} is empty`);
    assert.deepEqual(found(other, PLACEHOLDERS), found(english, PLACEHOLDERS), `${path}: ${other}`);
    assert.deepEqual(found(other, TAGS), found(english, TAGS), `${path}: ${other}`);
  }
}

test("every page's words", () => {
  for (const code of codes.slice(1)) same(words.en, words[code], code);
});

test("every field, setting and alert word", () => {
  for (const code of codes.slice(1)) same(data.text.en, data.text[code], `metrics ${code}`);
  // A bare "%" in an alert word is where the number goes
  for (const code of codes) {
    data.text.en.alerts.forEach((english, i) => assert.equal(data.text[code].alerts[i].split("%").length, english.split("%").length, `${code} alerts[${i}]: ${data.text[code].alerts[i]}`));
    assert.equal(data.text[code].names.length, data.metrics.length, code);
    assert.equal(data.text[code].labels.length, data.metrics.length, code);
  }
});

test("the generated language pages are up to date", () => {
  execFileSync("python3", ["scripts/language_pages.py", "--check"], { cwd: root, stdio: "pipe" });
});

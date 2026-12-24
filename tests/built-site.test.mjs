// The site as it will be published (scripts/build.sh first): every page there, every link and file behind it real.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { read } from "./site-scripts.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const site = `${root}_site`;
const ORIGIN = "https://pacemaker.wwarby.com";
const languages = parse(read("_data/languages.yml"));
assert.ok(existsSync(`${site}/index.html`), "build the site first: scripts/build.sh");

const files = readdirSync(site, { recursive: true }).filter((f) => statSync(`${site}/${f}`).isFile());
const pages = files.filter((f) => f.endsWith(".html"));
const html = Object.fromEntries(pages.map((f) => [f, readFileSync(`${site}/${f}`, "utf8")]));
const fileFor = (path) => (path.endsWith("/") ? `${path}index.html` : path).replace(/^\//, "");
// Markup only: what scripts and styles hold is not a link
const markup = (page) => page.replace(/<script\b([^>]*)>[\s\S]*?<\/script>/g, "<script$1></script>").replace(/<style[\s\S]*?<\/style>/g, "");

test("home, setup, code and help pages in every language", () => {
  for (const { code } of languages) {
    const base = code === "en" ? "" : `${code}/`;
    for (const section of ["", "setup/", "code/", "help/"]) assert.ok(html[`${base}${section}index.html`], `${base}${section}`);
  }
});

test("every link, picture, script and style on every page exists", () => {
  const broken = new Set();
  const ids = {};
  const idsOf = (file) => (ids[file] ??= new Set([...markup(html[file]).matchAll(/\s(?:id|name)="([^"]+)"/g)].map((m) => m[1])));
  for (const page of pages) {
    const url = new URL(`/${page.replace(/index\.html$/, "")}`, ORIGIN);
    for (const [, , value] of markup(html[page]).matchAll(/\s(href|src|poster)="([^"]*)"/g)) {
      const target = new URL(value.replace(/&amp;/g, "&"), url);
      if (target.origin !== ORIGIN) continue;
      const file = fileFor(decodeURIComponent(target.pathname));
      if (!files.includes(file)) broken.add(`${page}: ${value}`);
      else if (target.hash && !value.includes("c=") && file.endsWith(".html") && !idsOf(file).has(decodeURIComponent(target.hash.slice(1)))) broken.add(`${page}: ${value} (no such anchor)`);
    }
    for (const [, set] of markup(html[page]).matchAll(/\ssrcset="([^"]*)"/g)) {
      for (const source of set.split(",")) {
        const target = new URL(source.trim().split(/\s+/)[0], url);
        if (target.origin === ORIGIN && !files.includes(fileFor(target.pathname))) broken.add(`${page}: ${source}`);
      }
    }
  }
  assert.deepEqual([...broken], []);
});

test("every file the styles and scripts name exists", () => {
  const broken = [];
  for (const file of files.filter((f) => /\.(css|js|webmanifest)$/.test(f) && !f.includes("vendor"))) {
    for (const [, path] of readFileSync(`${site}/${file}`, "utf8").matchAll(/["'(](\/assets\/[^"')?#\s]+\.\w+)/g)) {
      if (!files.includes(path.slice(1))) broken.push(`${file}: ${path}`);
    }
  }
  assert.deepEqual(broken, []);
});

test("each page says its language, its own address and where the other languages are", () => {
  for (const { code, hreflang, dir } of languages) {
    const base = code === "en" ? "" : `${code}/`;
    for (const section of ["", "setup/", "help/"]) {
      const page = html[`${base}${section}index.html`];
      assert.match(page, new RegExp(`<html lang="${hreflang}"${dir ? ` dir="${dir}"` : ""}>`), `${base}${section}`);
      assert.ok(page.includes(`<link rel="canonical" href="${ORIGIN}/${base}${section}"`), `${base}${section}: canonical`);
      for (const other of languages) {
        const there = other.code === "en" ? "" : `${other.code}/`;
        assert.ok(page.includes(`hreflang="${other.hreflang}" href="${ORIGIN}/${there}${section}"`), `${base}${section}: ${other.code}`);
      }
      assert.ok(page.includes(`hreflang="x-default" href="${ORIGIN}/${section}"`), `${base}${section}: default`);
    }
  }
});

test("the sitemap lists real pages, and the domain is ours", () => {
  const listed = [...readFileSync(`${site}/sitemap.xml`, "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]));
  assert.ok(listed.length >= languages.length);
  for (const url of listed) {
    assert.equal(url.origin, ORIGIN);
    assert.ok(files.includes(fileFor(url.pathname)), url.href);
  }
  assert.equal(readFileSync(`${site}/CNAME`, "utf8").trim(), "pacemaker.wwarby.com");
});

test("no page is left half built", () => {
  for (const page of pages) {
    assert.doesNotMatch(markup(html[page]), /\{\{|\{%|Liquid (error|exception)/, page);
    // A missing translation leaves an empty heading or button. Places a script writes into carry a data- or aria-live.
    const empty = [...markup(html[page]).matchAll(/<(h[1-6]|button|option|label|li|p|title)(\s[^>]*)?>\s*<\/\1>/g)].filter((m) => !/\s(data-|aria-live|aria-label)/.test(m[2] ?? ""));
    assert.deepEqual(empty.map((m) => m[0]), [], page);
  }
});

test("only the site is published", () => {
  for (const file of files) assert.doesNotMatch(file, /^(tests|scripts|scratch|vendor|node_modules|contact-worker|docs|_data|_includes)\/|^(Gemfile|README|package)/, file);
});

// The repository and the site are public
test("nothing published or committed says what helped write it", () => {
  const words = new RegExp(["cla" + "ude", "anthro" + "pic", "co-auth" + "ored-by"].join("|"), "i");
  for (const page of pages) assert.doesNotMatch(html[page], words, page);
  const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root }).toString().split("\0").filter((f) => f && existsSync(`${root}${f}`) && !/\.(png|jpg|webp|ico|woff2?|mp4|gif)$/.test(f));
  for (const file of tracked) assert.doesNotMatch(readFileSync(`${root}${file}`, "utf8"), words, file);
});

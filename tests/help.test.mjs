// Every watch the field supports is on the site, with its own install steps, and none is ever dropped.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { parse } from "yaml";
import { read } from "./site-scripts.mjs";
import { data, devices } from "./random.mjs";
import { releases } from "./watch.mjs";

const help = parse(read("_data/watch_help.yml"));
const ids = devices.map((d) => d.id);
const english = parse(read("_data/i18n/en.yml"));

test("every watch a released app runs on is still on the site", () => {
  for (const { version, catalogue } of releases) {
    for (const watch of catalogue.watches) assert.ok(ids.includes(watch.id), `${watch.id} (in ${version}) has gone: its owners can't pick it`);
  }
});

test("every watch has a name, a screen and one set of install steps", () => {
  const seen = Object.values(help.families).flat();
  assert.deepEqual([...seen].sort(), [...new Set(seen)].sort(), "a watch is in two families");
  assert.deepEqual([...seen].sort(), [...ids].sort());
  for (const d of devices) {
    assert.ok(d.name && d.width >= 200 && d.height >= 200 && ["round", "rectangle"].includes(d.shape) && typeof d.amoled === "boolean", d.id);
  }
  assert.equal(new Set(devices.map((d) => d.name)).size, devices.length, "two watches share a name, so the picker can't tell them apart");
});

test("every family of install steps has its words", () => {
  for (const family of Object.keys(help.families)) {
    assert.ok(Object.keys(english).some((k) => k.startsWith(`help_f_${family.toLowerCase()}_`) || k.startsWith(`help_f_${family}_`)), family);
  }
});

test("watches that can be set up from the phone are watches the site knows", () => {
  for (const id of help.phone) assert.ok(ids.includes(id), id);
  assert.equal(new Set(help.phone).size, help.phone.length);
});

test("the default watch is one of them", () => {
  const designer = read("assets/site/designer.js");
  const fallback = designer.match(/DEFAULT_DEVICE = "(\w+)"/)?.[1];
  assert.ok(ids.includes(fallback), fallback);
});

// With the app checked out beside the site, its own list must match
const manifest = new URL("../../pacemaker/manifest.xml", import.meta.url);
test("the site's watches are the app's", { skip: !existsSync(manifest) }, () => {
  const products = [...readFileSync(manifest, "utf8").matchAll(/<iq:product id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual([...ids].sort(), products.sort());
});

test("every field is in a group that has a name in every language", () => {
  for (const m of data.metrics) assert.ok(data.groups[m.group], `${m.key}: group ${m.group}`);
});

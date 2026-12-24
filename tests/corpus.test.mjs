// Setup codes stay readable for ever. tests/fixtures holds codes frozen as each release of the watch app shipped, made
// by the app's own reference encoder (pacemaker scripts/freeze_corpus.py, never edited here). Every later version of
// the site must read them to the same setups and write them byte for byte the same way. These tests also attack the
// reader the ways codes get damaged when people copy and paste.
import { test } from "node:test";
import assert from "node:assert/strict";
import { plain } from "./site-scripts.mjs";
import { releases } from "./watch.mjs";
import { Codes, data, keys, defaults, TIMES, random, opened } from "./random.mjs";
import { assertWhole } from "./whole.mjs";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const byDistance = (a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0);

// A setup as the frozen files write it (the app script's own shapes) as the site holds one
function asSite(settings) {
  const s = { ...settings };
  if (s.racePlan) {
    const p = s.racePlan;
    s.plan = {
      ...Codes.defaultPlan(), alerts: Codes.ALERTS.filter((a) => p.alerts.includes(a)), buzz: p.buzz, show: p.show,
      splits: [...Codes.SPLITS].filter((x) => p.splits.includes(x)), lasts: [...Codes.LASTS].filter((x) => p.lasts.includes(x)),
      clock: p.clock, hr: p.hr, gelOn: !!p.gel, gelBy: p.gel && "metres" in p.gel ? "dist" : "time",
      gelMinutes: p.gel?.minutes ?? 40, gelMetres: p.gel?.metres ?? 8000, gelWaits: p.gelWaits,
      drinkOn: !!p.drink, drinkMinutes: p.drink ?? 20, warning: p.warning,
      stops: [...p.stops].sort(byDistance), notes: [...p.notes].sort(byDistance),
    };
    delete s.racePlan;
  }
  if (s.moreScreens) {
    s.screenSeconds = s.moreScreens.seconds;
    s.moreScreens = s.moreScreens.screens;
  }
  if (s.fieldStyles) {
    s.styles = Object.fromEntries(s.fieldStyles.map((f) => [(f.screen ?? 0) * 7 + f.slot, {
      show: ["auto", "icon", "label", "both"].indexOf(f.show ?? "auto"),
      average: [null, "now", 3, 5, 10, 30, 60, "run"].indexOf(f.average ?? null),
      colour: ["auto", "white", "green", "red", "blue", "orange", "yellow", "pink", "purple", "cyan", "fill"].indexOf(f.colour ?? "auto"),
    }]));
    delete s.fieldStyles;
  }
  return plain(s); // the site's arrays come from another realm, which deepEqual tells apart
}

const accepted = releases.flatMap(({ version, corpus }) => corpus.accepted.map((c) => ({ ...c, name: `${version} ${c.name}` })));

test("there is a frozen corpus, with hundreds of codes", () => {
  assert.ok(releases.length >= 1);
  assert.ok(accepted.length > 400, `${accepted.length} codes`);
});

test("every frozen code reads to its setup", () => {
  for (const { name, code, settings } of accepted) {
    const got = plain(Codes.decode(code, keys));
    assert.ok(got, name);
    for (const [property, value] of Object.entries(asSite(settings))) assert.deepEqual(got[property], value, `${name}: ${property}`);
  }
});

test("every frozen setup is written as its code", () => {
  for (const { name, code, settings } of accepted) assert.equal(Codes.encode({ ...defaults, ...asSite(settings) }, keys), code, name);
});

test("opening a frozen code in the designer and saving it again changes nothing", () => {
  for (const { name, code } of accepted) assert.equal(Codes.encode(opened(code), keys), code, name);
});

test("older codes read with what they don't carry at the watch's defaults", () => {
  for (const { corpus } of releases) {
    for (const { name, code, settings } of corpus.older) {
      const got = plain(opened(code));
      assert.ok(got, name);
      for (const [property, value] of Object.entries(settings)) assert.equal(got[property], value, `${name}: ${property}`);
      for (const { property } of keys) if (!(property in settings)) assert.equal(got[property], defaults[property], `${name}: ${property}`);
      assert.deepEqual(got.plan, plain(Codes.defaultPlan()), name);
      assert.deepEqual(got.moreScreens, [], name);
      assert.deepEqual(got.styles, {}, name);
    }
  }
});

test("newer codes read with what this site doesn't know skipped", () => {
  for (const { corpus } of releases) {
    for (const { name, code, settings } of corpus.newer) {
      const got = plain(Codes.decode(code, keys));
      assert.ok(got, name);
      for (const [property, value] of Object.entries(asSite(settings))) assert.deepEqual(got[property], value, `${name}: ${property}`);
    }
  }
});

test("damaged codes stay turned down", () => {
  for (const { corpus } of releases) for (const { name, code } of corpus.rejected) assert.equal(Codes.decode(code, keys), null, name);
});

test("codes wrapped in links, quotes, spaces and line breaks still read", () => {
  for (const { name, code } of accepted.filter((_, i) => i % 9 === 0)) {
    const whole = plain(Codes.decode(code, keys));
    const broken = code.match(/.{1,20}/g).join("\n");
    for (const wrapped of [`  ${code}\n`, `“${code}”`, `'${code}'`, ` ${code}\u200b`, broken, `\t${broken}\r\n`, `${code}==`,
      `https://pacemaker.wwarby.com/code/#c=${code}&w=fr265`, `https://pacemaker.wwarby.com/de/code/#c=${code}`]) {
      assert.deepEqual(plain(Codes.decode(wrapped, keys)), whole, `${name}: ${JSON.stringify(wrapped)}`);
    }
  }
});

// The checksum is one byte, so about one cut in 256 that ends tidily gets through, on the watch as on the site
// (watch-agreement.test.mjs checks they read such a one alike). Changing that would strand every watch already sold.
test("a half-copied code is turned down, but for the odd checksum fluke", () => {
  let cuts = 0, taken = 0;
  for (const { code } of accepted) {
    for (let n = 0; n < code.length; n++, cuts++) if (Codes.decode(code.slice(0, n), keys)) taken++;
  }
  assert.ok(taken / cuts < 1 / 256, `${taken} of ${cuts} cuts read`);
});

test("every single typo is turned down, or only touches the last character's spare bits", () => {
  for (const { name, code } of accepted.filter((_, i) => i % 40 === 0)) {
    const original = JSON.stringify(Codes.decode(code, keys));
    for (let i = 0; i < code.length; i++) {
      for (const c of ALPHABET) {
        if (c === code[i]) continue;
        const got = Codes.decode(code.slice(0, i) + c + code.slice(i + 1), keys);
        assert.ok(got === null || JSON.stringify(got) === original, `${name}: typo at ${i}`);
      }
    }
  }
});

test("codes pasted together are turned down", () => {
  const sample = accepted.filter((_, i) => i % 25 === 0);
  for (const a of sample) {
    for (const b of sample) {
      for (const joined of [a.code + b.code, `${a.code} ${b.code}`, `${a.code}\n${b.code}`]) assert.equal(Codes.decode(joined, keys), null, `${a.name} + ${b.name}`);
    }
  }
});

// Bytes with a good checksum, whatever they hold: what a damaged or hostile code can get past the first checks
function sealed(bytes) {
  return Buffer.from([...bytes, Codes.crc8(bytes)]).toString("base64url");
}

test("nothing pasted throws, and whatever reads is a whole setup", () => {
  const r = random(1);
  const chars = `${ALPHABET} +/=é😀&c=#%`;
  for (let n = 0; n < 20000 * TIMES; n++) {
    let code;
    if (n % 3 === 0) code = Array.from({ length: r.below(300) }, () => chars[r.below(chars.length)]).join("");
    else if (n % 3 === 1) code = sealed([1, ...Array.from({ length: r.below(120) }, () => r.below(256))]);
    else {
      // A real code with bytes changed, then sealed again, so the reader gets deep into it
      const bytes = [...Buffer.from(r.from(accepted).code, "base64url")].slice(0, -1);
      for (let i = 1 + r.below(6); i > 0; i--) bytes[1 + r.below(bytes.length - 1)] = r.below(256);
      code = sealed(bytes);
    }
    const setup = opened(code);
    if (!setup) continue;
    assertWhole(setup, code);
    // And it writes a code that reads back the same
    const again = opened(Codes.encode(setup, keys));
    assert.ok(again, code);
    assert.equal(Codes.encode(again, keys), Codes.encode(setup, keys), code);
  }
});

// ---------- The ids in codes people hold keep their meaning ----------

test("every frozen setup key keeps its property and type", () => {
  for (const { catalogue } of releases) {
    for (const want of catalogue.keys) assert.deepEqual(plain(keys.find((k) => k.key === want.key)), want, `key ${want.key}`);
    for (const [name, key] of Object.entries(catalogue.blobs)) assert.ok([64, 65, 66].includes(key), name);
  }
  assert.equal(new Set(keys.map((k) => k.key)).size, keys.length);
});

test("every frozen field keeps its number, and has a name and pictures", () => {
  for (const { catalogue } of releases) {
    for (const [name, id] of Object.entries(catalogue.metrics)) assert.equal(data.metrics.find((m) => m.id === id)?.key, name, `field ${id}`);
  }
});

test("alerts, splits, last stretches and layouts keep their order", () => {
  for (const { catalogue } of releases) {
    for (const [name, want] of [["ALERTS", catalogue.alerts], ["SPLITS", catalogue.splits], ["LASTS", catalogue.lasts]]) {
      assert.deepEqual(plain(Codes[name]).slice(0, want.length), want, name);
    }
    for (const [layout, slots] of Object.entries(catalogue.slotsUsed)) assert.deepEqual(plain(Codes.SLOTS_USED[layout]), slots, `layout ${layout}`);
  }
});

test("the site's own list of fields is the watch's", () => {
  const { catalogue } = releases.at(-1);
  assert.equal(data.metrics.length, Object.keys(catalogue.metrics).length, "a field the store's watch lacks: add it here only once that release is live");
  assert.equal(Codes.LAST_METRIC, data.metrics.length - 1);
  assert.deepEqual(data.order.slice().sort((a, b) => a - b), data.metrics.map((m) => m.id));
  assert.deepEqual(data.settings.keys, catalogue.keys);
  assert.deepEqual(data.settings.defaults, catalogue.defaults);
});

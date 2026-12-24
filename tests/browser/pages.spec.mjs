// The other pages: the code page a phone opens, the help page and its contact form, the home page, and addresses that
// don't exist.
import AxeBuilder from "@axe-core/playwright";
import { test, expect, corpus, frozen, watches, STANDARD } from "./site.mjs";

const box = (page) => page.locator("[data-code-card] [data-code]");
const drawing = (page) => page.locator("[data-code-screen] svg");

test("the link from the computer shows the code on the phone, ready to copy @live", async ({ page, seen }) => {
  const code = frozen("race 7");
  await page.goto(`/code/#c=${code}&w=venu3`);
  await expect(box(page)).toHaveText(code);
  await expect(drawing(page)).toBeVisible();
  await expect(page.locator("[data-code-missing]")).toBeHidden();
  await page.locator("[data-copy]").click();
  await expect.poll(() => seen.copied).toEqual([code]);
  await expect(page.locator("[data-copied]")).not.toBeEmpty();
});

test("from the setup page to the phone's copy, the code never changes", async ({ setup, page, seen }) => {
  await setup.open();
  await setup.layout(7);
  await setup.pick(0, 8);
  await page.locator("[data-add-screen]").click();
  await setup.unfold("fuel");
  await page.locator("[data-add-note]").click();
  await page.locator("[data-note-text]").fill("Älä hätäile & go");
  await page.locator("[data-note-text]").press("Tab");
  const code = await setup.code();
  await page.goto(await page.locator("[data-use]").getAttribute("href"));
  await expect(box(page)).toHaveText(code);
  await page.locator("[data-copy]").click();
  await expect.poll(() => seen.copied).toEqual([code]);
});

test("every shape of link people have opens", async ({ page }) => {
  const code = frozen("race 8");
  const padded = code + "=".repeat((4 - (code.length % 4)) % 4);
  for (const hash of [`c=${code}&w=fr265`, `w=fr265&c=${code}`, code, `c%3D${code}%26w%3Dfr265`, `c=${padded}`, padded, `c=${code}&w=not-a-watch`, `c=${code}%20`, `c=%22${code}%22`]) {
    await page.goto("about:blank");
    await page.goto(`/code/#${hash}`);
    // A padded code keeps its "=" in the box only if it has any: the watch ignores them
    await expect(box(page), hash).toHaveText(code);
    await expect(drawing(page), hash).toBeVisible();
  }
});

test("a link without a whole code says so, and offers no code to copy", async ({ page }) => {
  for (const hash of ["", "c=", "c=hello&w=fr265", `c=${STANDARD.slice(0, -2)}`, "%", "c=%E0%A4%A", "<script>alert(1)</script>", "w=fr265"]) {
    await page.goto("about:blank");
    await page.goto(`/code/#${hash}`);
    await expect(page.locator("[data-code-missing]"), hash).toBeVisible();
    await expect(page.locator("[data-code-card]"), hash).toBeHidden();
    await expect(page.locator("[data-code-watch]"), hash).toBeHidden();
  }
});

test("a second code scanned while the page is open shows the second", async ({ page }) => {
  await page.goto(`/code/#c=${frozen("race 7")}`);
  await expect(box(page)).toHaveText(frozen("race 7"));
  await page.goto(`/code/#c=${frozen("race 8")}`);
  await expect(box(page)).toHaveText(frozen("race 8"));
  await page.goto("/code/#c=nothing");
  await expect(page.locator("[data-code-card]")).toBeHidden();
});

test("Change this setup goes back to the setup page with the same setup and watch", async ({ setup, page }) => {
  const code = frozen("race 8");
  await page.goto(`/code/#c=${code}&w=venu3`);
  await page.locator("[data-edit]").click();
  await expect(page.locator(".code-box")).toHaveText(code);
  await expect(page.locator("select[data-device]")).toHaveValue("venu3");
});

// The phone's picture must be the computer's: fields, their own looks and colours
test("the phone draws the screen as the setup page does", async ({ setup, page }) => {
  await setup.open();
  await setup.layout(3);
  await setup.pick(0, 8);
  await setup.openField(0);
  await page.locator('[data-field-swatches] [data-set-colour="7"]').click();
  await page.locator("[data-show-seg] button:enabled[aria-pressed=false]").first().click();
  await page.locator("[data-picker-done]").click();
  await setup.unfold("look");
  await page.locator('label:has([data-setting="whiteLines"])').click();
  const picture = (root) => page.locator(`${root} svg`).evaluate((svg) => ({
    pictures: [...svg.querySelectorAll("image")].map((i) => i.getAttribute("href")),
    shapes: [...svg.querySelectorAll("text")].map((t) => t.getAttribute("fill")),
    lines: svg.querySelector(".s-lines").getAttribute("stroke"),
  }));
  const computer = await picture("[data-face]");
  await page.goto(await page.locator("[data-use]").getAttribute("href"));
  await expect(drawing(page)).toBeVisible();
  const phone = await picture("[data-code-screen]");
  expect(phone.pictures).toEqual(computer.pictures);
  expect(phone.lines).toBe(computer.lines);
  expect(phone.shapes[0]).toBe(computer.shapes[0]);
});

test("a setup with several screens cycles on the phone as on the watch", async ({ page }) => {
  const several = corpus.find((c) => c.settings.moreScreens?.screens.length >= 2 && c.settings.moreScreens.seconds === 5);
  test.skip(!several, "no frozen code with screens that change every five seconds");
  await page.clock.install();
  await page.goto(`/code/#c=${several.code}`);
  const first = await drawing(page).locator("image").evaluateAll((all) => all.map((i) => i.getAttribute("href")).join());
  await page.clock.runFor(6_000);
  await expect.poll(() => drawing(page).locator("image").evaluateAll((all) => all.map((i) => i.getAttribute("href")).join())).not.toBe(first);
});

for (const clipboard of ["refuses", "missing"]) {
  test.describe(`a phone whose clipboard ${clipboard === "missing" ? "is missing" : "refuses"}`, () => {
    test.use({ clipboard });
    test("selects the code and says what to do", async ({ page }) => {
      await page.goto(`/code/#c=${STANDARD}`);
      await page.locator("[data-copy]").click();
      await expect(page.locator("[data-copied]")).not.toBeEmpty();
      expect(await page.evaluate(() => String(getSelection()))).toBe(STANDARD);
    });
  });
}

test("every code a release gave out shows on the phone @exhaustive", async ({ page }) => {
  test.setTimeout(600_000);
  await page.goto("/code/");
  for (const { name, code } of corpus) {
    await page.evaluate((c) => { location.hash = `c=${c}`; }, code);
    await expect(box(page), name).toHaveText(code);
    await expect(drawing(page), name).toBeVisible();
  }
});

test("the help page has steps for every watch @live", async ({ page }) => {
  await page.goto("/help/");
  await expect(page.locator("[data-watch-pick]")).toBeVisible();
  for (const id of ["fr265", "fenix7", "venu3", "venusq2", "approachs50", "instinctcrossoveramoled"]) {
    await page.locator("[data-help-device]").selectOption(id, { force: true });
    await expect(page.locator("[data-pick-result]")).toContainText(watches.find((w) => w.id === id).name);
    await expect(page.locator("[data-menus] details[open]")).toHaveCount(1);
  }
});

test("every watch in the list has its own steps @exhaustive", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/help/");
  for (const { id, name } of watches) {
    await page.locator("[data-help-device]").selectOption(id, { force: true });
    await expect(page.locator("[data-pick-result]"), id).toContainText(name);
    await expect(page.locator("[data-menus] details[open]"), id).toHaveCount(1);
    await expect(page.locator("[data-menus] details[open] li").first(), id).toBeAttached();
  }
});

test("the help page remembers the watch picked on the setup page", async ({ setup, page }) => {
  await setup.open();
  await setup.chooseWatch("venu3");
  await page.goto("/help/");
  await expect(page.locator("[data-help-device]")).toHaveValue("venu3");
  await expect(page.locator("#contact-watch")).toHaveValue("Venu 3");
});

async function fill(page) {
  await page.locator("#contact-name").fill("Sam Runner");
  await page.locator("#contact-email").fill("sam@example.com");
  await page.locator("#contact-message").fill("The pace shows twice.");
}

test("the contact form sends the message and any files", async ({ page, seen }) => {
  await page.goto("/help/#contact");
  await fill(page);
  await page.locator("#contact-files").setInputFiles({ name: "run.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from("<gpx/>") });
  await expect(page.locator("[data-file-list] li")).toHaveCount(1);
  await page.locator("[data-contact-send]").click();
  await expect(page.locator("[data-contact-sent]")).toBeVisible();
  expect(seen.contact).toHaveLength(1);
  for (const part of ["Sam Runner", "sam@example.com", "The pace shows twice.", "run.gpx", "test-token"]) expect(seen.contact[0]).toContain(part);
  await page.locator("[data-contact-again]").click();
  await expect(page.locator("#contact-message")).toBeFocused();
  await expect(page.locator("#contact-message")).toHaveValue("");
});

test("the contact form says what is missing and sends nothing", async ({ page, seen }) => {
  await page.goto("/help/#contact");
  await page.locator("[data-contact-send]").click();
  await expect(page.locator("[data-contact-error]")).toBeVisible();
  await fill(page);
  await page.locator("#contact-email").fill("not-an-address");
  await page.locator("[data-contact-send]").click();
  await expect(page.locator("#contact-email")).toHaveAttribute("aria-invalid", "true");
  await page.locator("#contact-email").fill("sam@example.com");
  await page.locator("#contact-files").setInputFiles({ name: "virus.exe", mimeType: "application/octet-stream", buffer: Buffer.from("x") });
  await expect(page.locator("[data-contact-error]")).toBeVisible();
  await expect(page.locator("[data-file-list] li")).toHaveCount(0);
  expect(seen.contact).toHaveLength(0);
});

test.describe("when the contact service fails", () => {
  test.use({ contactStatus: 500 });
  test("the form says so and keeps what was written", async ({ page, seen }) => {
    await page.goto("/help/#contact");
    await fill(page);
    await page.locator("[data-contact-send]").click();
    await expect(page.locator("[data-contact-error]")).toBeVisible();
    await expect(page.locator("#contact-message")).toHaveValue("The pace shows twice.");
    await expect(page.locator("[data-contact-send]")).toBeEnabled();
  });
});

test("the home page draws its watches and leads to the setup page @live", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("svg.screen").first()).toBeVisible();
  // Phones and narrower windows fold the links into a menu
  if (await page.locator("[data-nav-menu]").isVisible()) await page.locator("[data-nav-menu]").click();
  await page.locator('nav a[href="/setup/"]:visible').first().click();
  await expect(page.locator(".code-box")).toHaveText(STANDARD);
});

test("the home page runs for a while without trouble, at every size", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  await page.clock.runFor(70_000);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.clock.runFor(2_000);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), { message: `at ${width}` }).toBeLessThanOrEqual(0);
  }
});

for (const path of ["/code/", "/help/", "/setup/"]) {
  test(`${path} stays inside the narrowest phone`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(path === "/code/" ? `/code/#c=${frozen("race 8")}` : path);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

for (const path of [`/code/#c=${STANDARD}`, "/help/", "/"]) {
  test(`nothing on ${path.split("#")[0]} shuts out people using assistive technology`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });
}

test("an address that doesn't exist shows the site's own page", async ({ page, seen }) => {
  const response = await page.goto("/no-such-page/");
  expect(response.status()).toBe(404);
  await expect(page.locator("a[href='/'], a[href='https://pacemaker.wwarby.com/']").first()).toBeVisible();
  // Being missing is the point
  seen.problems.splice(0, seen.problems.length, ...seen.problems.filter((p) => !p.includes("no-such-page")));
});

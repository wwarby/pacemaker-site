// Render the social preview image (Open Graph / Twitter, 1200x630) for every language from the built site:
// the home page's hero (brand, headline and the watch), with everything else hidden.
//
//   JEKYLL_NO_BUNDLER_REQUIRE=true BUNDLE_GEMFILE=/nonexistent jekyll build -d /tmp/pacemaker-og-site
//   node scripts/og_images.mjs /tmp/pacemaker-og-site        # writes assets/site/img/og/<code>.jpg
//
// Needs Playwright (preinstalled in cloud sessions; elsewhere `npx -p playwright node scripts/og_images.mjs ...`).
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const SITE = resolve(process.argv[2] || "_site");
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "assets/site/img/og");
const yml = readFileSync(join(ROOT, "_data/languages.yml"), "utf8");
const codes = (process.argv[3] ? process.argv[3].split(",") : [...yml.matchAll(/^- code: (\S+)/gm)].map((m) => m[1]));
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".png": "image/png",
  ".svg": "image/svg+xml", ".woff2": "font/woff2", ".jpg": "image/jpeg", ".json": "application/json" };

const CSS = `
  .nav, .skip, .pill, .hero-lede, .hero-cta, .hero-proof, main > :not(.hero), footer { display: none !important; }
  html, body { overflow: hidden !important; }
  .hero { min-height: 630px !important; height: 630px; padding: 0 !important; display: flex; align-items: center; }
  .hero-grid { width: 100%; align-items: center; }
  .og-brand { display: inline-flex !important; margin-bottom: 28px; font-size: 2rem !important; gap: 14px !important; }
  .og-brand .brand-mark img { width: 44px; height: 44px; }
`;

const server = createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (path.endsWith("/")) path += "index.html";
  try {
    const body = await readFile(join(SITE, path));
    res.writeHead(200, { "content-type": TYPES[extname(path)] || "application/octet-stream" });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const base = `http://localhost:${server.address().port}`;

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
try {
  for (const code of codes) {
    await page.goto(`${base}/${code === "en" ? "" : code + "/"}`, { waitUntil: "networkidle" });
    await page.addStyleTag({ content: CSS });
    await page.evaluate(() => {
      const brand = document.querySelector(".nav .brand").cloneNode(true);
      brand.classList.add("og-brand");
      document.querySelector(".hero-copy").prepend(brand);
    });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(OUT, `${code}.jpg`), type: "jpeg", quality: 85 });
    console.log(`og/${code}.jpg`);
  }
} finally {
  await browser.close();
  server.close();
}

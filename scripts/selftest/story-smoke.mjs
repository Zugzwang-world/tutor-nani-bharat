#!/usr/bin/env node
// The story's smoke check (TN-05 section 6), adapted from the Indore Saathi gate's smoke.mjs. It spends nothing and
// writes nothing: every /api call other than a GET is refused, and /api/reset is refused outright.
//
//   node scripts/selftest/story-smoke.mjs                              # http://localhost:3101
//   node scripts/selftest/story-smoke.mjs http://localhost:3000 --shots out/story-smoke
//   node scripts/selftest/story-smoke.mjs URL --pw <dir with node_modules/playwright> --no-old
//
// Lines: /story and /story?chapter=1 to 6 at 1440x900, 390x844 and 360x800. Each passes when the page logs no console or page
// error, shows six chapter headings, has no sideways scroll, shows none of the banned words, and ?chapter=N lands on
// chapter N. Then the old pages (/, /stage, /toy, /home-base, /wispr-flow) at 1440x900 must load with no page error.
// Prints PASS or FAIL per line; exits 1 when any line fails, 2 when it cannot start.
// The browser: Playwright from --pw, else $PW_DIR, else scripts/selftest/.cache/pw (where selftest.py installs it),
// else the main checkout's cache.
import { existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const argv = process.argv.slice(2);
const flag = (k) => argv.includes(`--${k}`);
const opt = (k, d) => {
  const i = argv.indexOf(`--${k}`);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : d;
};
const BASE = (argv.find((a) => /^https?:\/\//.test(a)) || "http://localhost:3101").replace(/\/+$/, "");
const SHOTS = opt("shots", "");
const SIZES = opt("sizes", "1440x900,390x844,360x800").split(",");
const OLD = flag("no-old") ? [] : ["/", "/stage", "/toy", "/home-base", "/wispr-flow"];
const BANNED = [/\bpending\b/i, /still measuring/i, /indore/i, /saathi/i, /rajwada/i, /lorem/i, /\bTODO\b/];

const pwCandidates = [opt("pw", ""), process.env.PW_DIR || "", join(REPO, "scripts/selftest/.cache/pw"), join(process.env.HOME || "", "code/tutor-nani-bharat/scripts/selftest/.cache/pw")].filter(Boolean);
const pwDir = pwCandidates.find((d) => existsSync(join(d, "node_modules", "playwright")));
if (!pwDir) {
  console.error("story-smoke: no Playwright found. Run python3 -I scripts/selftest/selftest.py once, or pass --pw <dir>.");
  process.exit(2);
}
const require = createRequire(join(pwDir, "package.json"));
const { chromium } = await import(pathToFileURL(require.resolve("playwright")).href).then((m) => m.default ?? m);
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
let failed = 0;
const line = (ok, name, why = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${why ? `  ${why}` : ""}`);
};

async function open(size) {
  const [w, h] = size.split("x").map(Number);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: w < 768, hasTouch: w < 768 });
  const refused = new Set();
  await ctx.route("**/api/**", (route) => {
    const req = route.request();
    if (req.method() !== "GET" || new URL(req.url()).pathname.startsWith("/api/reset")) {
      refused.add(req.url());
      return route.abort();
    }
    return route.continue();
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(`page: ${e.message}`));
  // Failed loads count only for the story page's own frame: the live panels are the old pages, checked below, and a
  // write this check refused itself is not the page's error.
  const mainFrame = (req) => {
    try {
      return req.frame() === page.mainFrame();
    } catch {
      return false;
    }
  };
  page.on("response", (r) => {
    if (r.status() >= 400 && mainFrame(r.request())) errs.push(`load: ${r.status()} ${r.url().replace(BASE, "")}`);
  });
  page.on("requestfailed", (req) => {
    if (!refused.has(req.url()) && mainFrame(req)) errs.push(`load failed: ${req.url().replace(BASE, "")}`);
  });
  page.on("console", (m) => {
    if (m.type() !== "error" || m.text().startsWith("Failed to load resource")) return;
    const f = m.location()?.url || "";
    if (f && !f.startsWith(BASE)) return;
    errs.push(`console: ${m.text()}${f ? ` (${f.replace(BASE, "")})` : ""}`);
  });
  return { ctx, page, errs };
}

for (const size of SIZES) {
  const w = Number(size.split("x")[0]);
  for (const q of ["", "?chapter=1", "?chapter=2", "?chapter=3", "?chapter=4", "?chapter=5", "?chapter=6"]) {
    const route = `/story${q}`;
    const name = `${route} @${size}`;
    const { ctx, page, errs } = await open(size);
    try {
      const res = await page.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 45000 });
      await page.waitForSelector("#ch-6-h", { timeout: 20000 });
      await sleep(1800);
      const r = await page.evaluate((n) => {
        const heads = [1, 2, 3, 4, 5, 6].filter((k) => document.getElementById(`ch-${k}-h`)?.textContent?.trim()).length;
        const sw = document.documentElement.scrollWidth;
        const vw = window.innerWidth;
        const el = n ? document.getElementById(`ch-${n}`) : null;
        const top = el ? Math.round(el.getBoundingClientRect().top) : 0;
        const rail = document.querySelector('.sty-rail [aria-current="step"]')?.getAttribute("aria-label") || "";
        return { heads, sw, vw, top, rail, text: document.body.innerText };
      }, Number(q.split("=")[1] || 0));
      const why = [];
      if (!res || res.status() >= 400) why.push(`status ${res?.status()}`);
      if (r.heads !== 6) why.push(`${r.heads} chapter headings`);
      if (r.sw > r.vw + 1) why.push(`sideways scroll ${r.sw} > ${r.vw}`);
      const n = Number(q.split("=")[1] || 0);
      if (n > 1 && Math.abs(r.top) > 60) why.push(`chapter ${n} top at ${r.top}px`);
      if (n > 1 && !r.rail.startsWith(`Chapter ${n}:`)) why.push(`rail says "${r.rail}"`);
      for (const b of BANNED) if (b.test(r.text)) why.push(`banned word ${b}`);
      if (errs.length) why.push(errs.slice(0, 3).join(" | "));
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `story${q.replace(/[?=]/g, "-") || ""}-${w}.png`) });
      line(why.length === 0, name, why.join("; "));
    } catch (e) {
      line(false, name, String(e?.message || e).split("\n")[0]);
    } finally {
      await ctx.close();
    }
  }
}

for (const route of OLD) {
  const name = `${route} @1440x900 (old page)`;
  const { ctx, page } = await open("1440x900");
  const pageErrs = [];
  page.on("pageerror", (e) => pageErrs.push(e.message));
  try {
    const res = await page.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 45000 });
    await sleep(2500);
    const why = [];
    if (!res || res.status() >= 400) why.push(`status ${res?.status()}`);
    if (pageErrs.length) why.push(pageErrs.slice(0, 2).join(" | "));
    line(why.length === 0, name, why.join("; "));
  } catch (e) {
    line(false, name, String(e?.message || e).split("\n")[0]);
  } finally {
    await ctx.close();
  }
}

await browser.close();
console.log(failed ? `\n${failed} line(s) failed` : "\nAll lines passed");
process.exit(failed ? 1 : 0);

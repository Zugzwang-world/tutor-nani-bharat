// A real-time screen take of the story site for the demo video (TN-05 section 8, shots H1, M2, L4 and N6): Chromium's own
// screencast at 1920x1080, cut by the frames' timestamps into a constant 30 fps H.264 file (silent; the captions carry the words).
//
//   node scripts/video/site_take.mjs --out out/video/segments/M2.mp4 --plan '[{"goto":"http://localhost:3106/story?chapter=2","wait":2,"secs":9}]'
//
// The plan is a list of parts, filmed one after another into one file:
//   goto     the page to open (the part starts filming once it has loaded and `wait` seconds have passed)
//   wait     seconds to let it settle before filming (default 2)
//   secs     seconds to film
//   scroll   optional: { "to": "<css selector>" | <px>, "from": "<css selector>" | <px>, "secs": N } a smooth scroll while filming
// It refuses to film a page that shows the "Running without keys" pill. Needs the self-test's Playwright (scripts/selftest/.cache/pw).
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { pathToFileURL, fileURLToPath } from "node:url";
import path from "node:path";
import os from "node:os";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
const OUT = arg("out");
const PLAN = JSON.parse(arg("plan", "[]"));
const PW = arg("pw", path.join(ROOT, "scripts/selftest/.cache/pw"));
if (!OUT || !PLAN.length) {
  console.error("usage: node scripts/video/site_take.mjs --out FILE.mp4 --plan '[{goto, wait, secs, scroll}]'");
  process.exit(2);
}
const require = createRequire(path.join(PW, "package.json"));
const { chromium } = await import(pathToFileURL(require.resolve("playwright")).href).then((m) => m.default ?? m);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tmp = path.join(os.tmpdir(), `site_take_${process.pid}`);
mkdirSync(tmp, { recursive: true });

const browser = await chromium.launch({ headless: true, args: ["--window-size=1920,1080", "--autoplay-policy=no-user-gesture-required", "--hide-scrollbars"] });
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, locale: "en-IN" });
await ctx.addInitScript(() => {
  const css = "::-webkit-scrollbar{display:none}html{scrollbar-width:none}";
  const add = () => {
    const s = document.createElement("style");
    s.textContent = css;
    document.head.appendChild(s);
  };
  if (document.head) add();
  else addEventListener("DOMContentLoaded", add);
});
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));

const cdp = await ctx.newCDPSession(page);
const frames = [];
const writes = [];
let n = 0;
let on = false;
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
  if (on) {
    const f = path.join(tmp, `${String(n++).padStart(6, "0")}.jpg`);
    frames.push({ f, ts: metadata?.timestamp ?? Date.now() / 1000 });
    writes.push(writeFile(f, Buffer.from(data, "base64")));
  }
  cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });

const yOf = (t) =>
  page.evaluate((t) => {
    if (typeof t === "number") return t;
    const el = document.querySelector(t);
    if (!el) return null;
    return Math.max(0, el.getBoundingClientRect().top + scrollY - 40);
  }, t);

const windows = []; // [start, end] epoch seconds per part
for (const p of PLAN) {
  await page.goto(p.goto, { waitUntil: "domcontentloaded", timeout: 60000 });
  await sleep((p.wait ?? 2) * 1000);
  const text = await page.locator("body").innerText({ timeout: 5000 }).catch(() => "");
  if (/Running without keys/i.test(text)) {
    console.error(`site_take: ${p.goto} shows the "Running without keys" pill: not filming it`);
    await browser.close();
    process.exit(3);
  }
  if (p.scroll?.from !== undefined) {
    const y0 = await yOf(p.scroll.from);
    if (y0 !== null) await page.evaluate((y) => window.scrollTo(0, y), y0);
    await sleep(600);
  }
  on = true;
  // a nudge so a static page still sends a first frame
  await page.evaluate(() => document.body.style.setProperty("outline", "0px solid transparent"));
  const t0 = Date.now() / 1000;
  if (p.scroll) {
    await sleep(800);
    const y1 = await yOf(p.scroll.to);
    if (y1 !== null) {
      await page.evaluate(
        ([y1, ms]) =>
          new Promise((res) => {
            const y0 = scrollY;
            const s = performance.now();
            const step = (now) => {
              const k = Math.min(1, (now - s) / ms);
              const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
              window.scrollTo(0, y0 + (y1 - y0) * e);
              if (k < 1) requestAnimationFrame(step);
              else res();
            };
            requestAnimationFrame(step);
          }),
        [y1, (p.scroll.secs ?? p.secs - 2) * 1000],
      );
    }
  }
  const left = p.secs - (Date.now() / 1000 - t0);
  if (left > 0) await sleep(left * 1000);
  on = false;
  windows.push([t0, t0 + p.secs]);
}
await cdp.send("Page.stopScreencast").catch(() => {});
await Promise.all(writes);
await browser.close();

// The concat list: each frame held until the next, per part; a part with no frames holds the last one.
const lines = ["ffconcat version 1.0"];
let last = null;
let total = 0;
for (const [a, b] of windows) {
  const fs = frames.filter((f) => f.ts >= a - 1 && f.ts <= b).sort((x, y) => x.ts - y.ts);
  let cur = a;
  for (let i = 0; i < fs.length; i++) {
    const nt = i + 1 < fs.length ? fs[i + 1].ts : b;
    const end = Math.min(Math.max(nt, cur), b);
    if (end - cur > 0.0005) {
      last = fs[i].f;
      lines.push(`file '${last}'`, `duration ${(end - cur).toFixed(4)}`);
    }
    cur = Math.max(cur, end);
  }
  if (cur < b && last) lines.push(`file '${last}'`, `duration ${(b - cur).toFixed(4)}`);
  total += b - a;
}
if (!last) {
  console.error("site_take: no frames");
  process.exit(4);
}
lines.push(`file '${last}'`);
const list = path.join(tmp, "list.txt");
writeFileSync(list, lines.join("\n") + "\n");
mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
const r = spawnSync(
  "ffmpeg",
  ["-nostdin", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-f", "lavfi", "-t", total.toFixed(3), "-i", "anullsrc=r=48000:cl=stereo",
    "-vf", "fps=30,scale=1920:1080:flags=lanczos:in_range=pc:out_range=tv,setsar=1,format=yuv420p", "-map", "0:v", "-map", "1:a", "-t", total.toFixed(3),
    "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-color_range", "tv", "-r", "30", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", OUT],
  { stdio: "inherit" },
);
rmSync(tmp, { recursive: true, force: true });
if (r.status) process.exit(r.status);
console.log(`site_take: ${OUT} ${total.toFixed(1)} s, ${frames.length} frames${errors.length ? `, page errors: ${errors.join(" | ")}` : ""}`);

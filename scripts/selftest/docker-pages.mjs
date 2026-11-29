// The browser half of the no-keys Docker check (G2, docker-check.sh): the six pages render, and /stage answers "key not set".
//
//   node docker-pages.mjs <playwright-dir> <base-url>
//
// One line per check on stdout: `PASS <name> | <detail>` or `FAIL <name> | <detail>`. Exit 0 only if every check passed.
// Every page: no uncaught page error, the document answers below 400, no Next.js error screen. Every page built with the app
// layout also shows the "Running without keys" note (`aside[aria-label="Keys"]`); /pitch.html is a static file with no layout.
// /stage, on two fresh loads: a typed line plus Enter, and a simulated Flow paste (a real clipboard paste into Nani's line box,
// `insertText` if paste does nothing) each get "key not set" back, seen as a `notice` event in the page log (`window.__nani.log`)
// or as the stage caption's "Key not set: Nani needs ..." note. A paste only counts when the page sends it by itself (no Enter).
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import path from "node:path";

const [pwDir, base] = process.argv.slice(2);
if (!pwDir || !base) {
  console.error("usage: node docker-pages.mjs <playwright-dir> <base-url>");
  process.exit(2);
}
const require = createRequire(path.join(pwDir, "package.json"));
const { chromium } = await import(pathToFileURL(require.resolve("playwright")).href).then((m) => m.default ?? m);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PASTE_KEY = process.platform === "darwin" ? "Meta+V" : "Control+V";
const BOX = `[aria-label="Aarav's line"]`;
const KEY_NOT_SET = /Key not set: Nani needs/i;
let fails = 0;
const say = (ok, name, detail = "") => {
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name} | ${detail}`);
};

const browser = await chromium.launch({ headless: true, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ["microphone", "clipboard-read", "clipboard-write"] });
// Counts the input events Nani's line box gets, whatever the page logs: the paste check decides on this, never on the box's value
// (a page that sends a dictation clears the box within ~0.4 s, so an empty box does not mean the paste failed).
await context.addInitScript(() => {
  window.__boxInputs = 0;
  addEventListener("input", (e) => { if (e.target && e.target.matches && e.target.matches(`[aria-label="Aarav's line"]`)) window.__boxInputs++; }, true);
});

async function open(p) {
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message || e).slice(0, 120)));
  const resp = await page.goto(base + p, { waitUntil: "domcontentloaded", timeout: 60000 }).catch((e) => ({ failed: String(e.message || e).slice(0, 100) }));
  return { page, errors, resp };
}

// ---- the six pages
const PAGES = [
  ["/", true],
  ["/stage", true],
  ["/toy", true],
  ["/home-base", true],
  ["/presenter", true],
  ["/pitch.html", false],
];
for (const [p, note] of PAGES) {
  const { page, errors, resp } = await open(p);
  if (resp.failed) {
    say(false, `${p} renders`, resp.failed);
    await page.close();
    continue;
  }
  await sleep(3500); // hydration, and the note's own fetch of /api/local/status
  const status = resp.status();
  const text = await page.locator("body").innerText({ timeout: 5000 }).catch(() => "");
  const broken = /Application error|Internal Server Error|This page couldn.t load|Unhandled Runtime Error/i.test(text);
  const noteText = note ? await page.evaluate(() => document.querySelector('aside[aria-label="Keys"]')?.textContent ?? "").catch(() => "") : "";
  const noteOk = !note || /Running without keys/i.test(noteText);
  const ok = status < 400 && !errors.length && !broken && noteOk && text.length > 20;
  say(ok, `${p} renders`, `status ${status}, ${errors.length} page error(s)${errors.length ? ` (${errors[0]})` : ""}${broken ? ", an error screen" : ""}, ${note ? (noteOk ? '"Running without keys" shown' : "no \"Running without keys\" note") : "static page"}, ${text.length} chars of text`);
  await page.close();
}

// ---- /stage: a typed line, and a simulated Flow paste, each answer "key not set"
async function freshStage() {
  const { page, errors, resp } = await open("/stage");
  if (resp.failed) throw new Error(resp.failed);
  const wake = page.getByText("Tap to wake Nani").first();
  await wake.waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
  if (await wake.isVisible().catch(() => false)) await wake.click({ timeout: 4000 }).catch(() => {});
  await wake.waitFor({ state: "hidden", timeout: 10000 }).catch(() => {});
  await sleep(1500);
  return { page, errors };
}

const snap = (page) =>
  page.evaluate(() => ({ n: (window.__nani?.log || []).filter((e) => e.t === "notice").length, cap: document.querySelector(".stg-caption")?.textContent || "", inserts: (window.__nani?.log || []).filter((e) => e.t === "insert").length })).catch(() => ({ n: 0, cap: "", inserts: 0 }));

async function waitNotice(page, before, ms = 20000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const s = await snap(page);
    if (s.n > before.n) return { via: "page log `notice`", ms: Date.now() - t0 };
    if (KEY_NOT_SET.test(s.cap) && !KEY_NOT_SET.test(before.cap)) return { via: "caption note", ms: Date.now() - t0 };
    await sleep(200);
  }
  return null;
}

try {
  const { page, errors } = await freshStage();
  const box = page.locator(BOX).first();
  await box.focus({ timeout: 5000 });
  const before = await snap(page);
  await page.keyboard.type("Hello Nani", { delay: 25 });
  await page.keyboard.press("Enter");
  const r = await waitNotice(page, before);
  say(!!r && !errors.length, "/stage typed line + Enter answers key not set", r ? `${r.via}, after ${r.ms} ms, ${errors.length} page error(s)` : "no notice in 20 s");
  await page.close();
} catch (e) {
  say(false, "/stage typed line + Enter answers key not set", String(e.message || e).slice(0, 160));
}

try {
  const { page, errors } = await freshStage();
  const box = page.locator(BOX).first();
  await box.focus({ timeout: 5000 });
  const before = await snap(page);
  let how = "paste";
  const inputs = async () => page.evaluate(() => window.__boxInputs ?? 0).catch(() => 0);
  const i0 = await inputs(); // before the paste, so the paste's own input event counts
  try {
    await page.evaluate(() => navigator.clipboard.writeText("Hello Nani"));
    await page.keyboard.press(PASTE_KEY);
  } catch {
    how = "insertText";
  }
  const t0 = Date.now();
  while (Date.now() - t0 < 1500 && (await inputs()) === i0) await sleep(60);
  if ((await inputs()) === i0) {
    how = "insertText";
    await page.keyboard.insertText("Hello Nani"); // paste fired no input event: the same words as an insertText event
  }
  const r = await waitNotice(page, before);
  say(!!r && !errors.length, "/stage simulated Flow paste answers key not set (no Enter)", r ? `${how}, ${r.via}, after ${r.ms} ms, ${errors.length} page error(s)` : `${how}: no notice in 20 s (the box sends a dictation by itself only on a build with the hearing layer)`);
  await page.close();
} catch (e) {
  say(false, "/stage simulated Flow paste answers key not set (no Enter)", String(e.message || e).slice(0, 160));
}

await browser.close();
process.exit(fails ? 1 : 0);

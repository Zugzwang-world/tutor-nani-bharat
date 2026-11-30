// One headless /stage page for the self-test's `script --via flow` mode (selftest.py, class FlowPage).
//
// Aarav's lines enter the page the way Wispr Flow's do: pasted into Nani's line box ([aria-label="Aarav's line"]) with a real
// clipboard paste (Meta+V on a Mac, Control+V elsewhere), or, when the probe finds that paste does not work in this browser,
// with keyboard.insertText (an `insertText` input event, no key events). Roars go through the paw: Chrome's fake microphone
// plays a WAV of the roar (--use-file-for-fake-audio-capture), the driver clicks the paw, waits, and clicks it again.
// Everything Nani did is read from the page log (`window.__nani.log`, lib/nani-log.ts), grouped by the page's own turn number.
//
//   node stage-page.mjs <playwright-dir> <url> <logfile> <roar-wav>
//
// The page is woken with one tap ("Tap to wake Nani", the presenter's setup tap); a watcher taps it again whenever it shows
// (first load, a reload, the server's `reset` broadcast). The bypass secret, when a preview needs it, arrives as the env var
// VERCEL_AUTOMATION_BYPASS_SECRET (bypass.mjs) and is never printed.
//
// stdin, one command per line. Plain words: status | reload | quit. Or JSON `{"cmd": ...}`:
//   probe                            find the paste path once (a throwaway textarea, no turn is sent)
//   line   {text, idleMs?}           wait for quiet, put the text in the line box, wait for the turn to end and for Nani to stop
//   paw    {kind: "turn"|"clip", ms} click the paw, wait ms, click it again; "turn": wait for the turn; "clip": wait for /api/clip
//   alt    {code}                    press Alt+<code> with the line box focused (the presenter shortcut)
//   endcall                          click "End call"
//   snapshot                         the page's text, the box value, the last log events (for debugging)
//   log                              the whole page log of this load
//   shot   {name}                    with --shots: a 1440×900 screenshot of the viewport now, as <dir>/<NNN>-<name>.png
//   mark   {name}                    with --record: note the wall time of a named moment (selftest.py marks each step's start and end)
// With `--shots <dir>` (anywhere in the arguments), every line, paw, alt and endcall command also saves a screenshot when it ends
// and names the file in its reply (`shot`).
// With `--record <dir>` (for the demo video, TN-05 section 8): the page is laid out at 1920x1080 at 1x, and Chromium's own
// screencast (started after the first load) sends 1920x1080 frames, written as <dir>/frames/NNNNNN.jpg with their epoch timestamps in <dir>/frames.ndjson.
// Every `mark` and every command's start and end go to <dir>/marks.ndjson, and <dir>/steps.json holds each step's start and
// end. Nani's own sound: each /api/turn response is read from a tee of the page's fetch, and each `say` event's audio is saved
// as <dir>/audio/NNN-iK.mp3 with <dir>/says.ndjson; the page log's events (send, say, play, done, ...) go to
// <dir>/events.ndjson with their wall times, so scripts/video/rec_cut.py can place every sentence at its `play`.
// stdout, one JSON per line: {"ev": "ready"|"awake"|"status"|"probe"|"line"|"paw"|"alt"|"endcall"|"snapshot"|"log"|"reloaded"|"error"|"bye", ...}
import { createRequire } from "node:module";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { addBypass } from "./bypass.mjs";

const argv = process.argv.slice(2);
let shotsDir = null;
const si = argv.indexOf("--shots");
if (si >= 0) {
  shotsDir = argv[si + 1];
  argv.splice(si, 2);
  if (shotsDir) mkdirSync(shotsDir, { recursive: true });
}
let recDir = null;
const ri = argv.indexOf("--record");
if (ri >= 0) {
  recDir = argv[ri + 1] ? path.resolve(argv[ri + 1]) : null;
  argv.splice(ri, 2);
  if (recDir) {
    mkdirSync(path.join(recDir, "frames"), { recursive: true });
    mkdirSync(path.join(recDir, "audio"), { recursive: true });
  }
}
const [pwDir, url, logFile, roarWav] = argv;
if (!pwDir || !url) {
  console.error("usage: node stage-page.mjs <playwright-dir> <url> [logfile] [roar-wav] [--shots <dir>] [--record <dir>]");
  process.exit(2);
}
const require = createRequire(path.join(pwDir, "package.json"));
const { chromium } = await import(pathToFileURL(require.resolve("playwright")).href).then((m) => m.default ?? m);

const out = (o) => process.stdout.write(JSON.stringify(o) + "\n");
const log = (s) => {
  if (logFile) appendFileSync(logFile, `${new Date().toISOString()} ${s}\n`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BOX = `[aria-label="Aarav's line"]`;
const PAW = `[aria-label="Tap to talk to Nani"], [aria-label="Listening. Tap to send"]`;
const PASTE_KEY = process.platform === "darwin" ? "Meta+V" : "Control+V";

const args = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"];
if (roarWav) args.push(`--use-file-for-fake-audio-capture=${roarWav}`);
if (recDir) args.push("--window-size=1920,1080");
const browser = await chromium.launch({ headless: true, args });
const context = await browser.newContext({
  viewport: recDir ? { width: 1920, height: 1080 } : { width: 1440, height: 900 },
  permissions: ["microphone", "clipboard-read", "clipboard-write"],
});
await addBypass(context, url);

// ---------------------------------------------------------------- --record: Nani's own sound and the page log, with wall times
let recSayN = 0;
let recClipN = 0;
const recAppend = (file, o) => {
  try {
    appendFileSync(path.join(recDir, file), JSON.stringify(o) + "\n");
  } catch {}
};
function recPush(kind, d) {
  if (!recDir || !d) return;
  if (kind === "say") {
    try {
      const bytes = Buffer.from(String(d.audio || ""), "base64");
      if (!bytes.length) return;
      const head = bytes.subarray(0, 4).toString("latin1");
      const ext = head.startsWith("ID3") || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) ? "mp3" : head === "RIFF" ? "wav" : head === "OggS" ? "ogg" : "bin";
      recSayN++;
      const file = `audio/${String(recSayN).padStart(3, "0")}-i${d.i}.${ext}`;
      writeFileSync(path.join(recDir, file), bytes);
      recAppend("says.ndjson", { n: recSayN, file, i: d.i, text: d.text, wall: d.wall / 1000, load: loads });
    } catch (e) {
      log(`[record] say: ${String(e.message || e).slice(0, 160)}`);
    }
  } else if (kind === "clip") {
    try {
      const bytes = Buffer.from(String(d.audio || ""), "base64");
      if (!bytes.length) return;
      recClipN++;
      const name = String(d.url || "").split("?")[0].split("/").pop().replace(/[^a-z0-9_.-]+/gi, "_").slice(-60) || "clip";
      const file = `clips/${String(recClipN).padStart(3, "0")}-${name}`;
      mkdirSync(path.join(recDir, "clips"), { recursive: true });
      writeFileSync(path.join(recDir, file), bytes);
      recAppend("clips.ndjson", { n: recClipN, file, url: d.url, wall: d.wall / 1000, load: loads });
    } catch (e) {
      log(`[record] clip: ${String(e.message || e).slice(0, 160)}`);
    }
  } else if (kind === "ev") {
    recAppend("events.ndjson", { ...d, wall: d.wall / 1000, load: loads });
  }
}
const recMarks = [];
function recMark(name, extra = {}) {
  if (!recDir) return null;
  const m = { name, wall: Date.now() / 1000, ...extra };
  recMarks.push(m);
  recAppend("marks.ndjson", m);
  // steps.json: { "run1-step06": { start, end } } from the marks named "<step>-start" / "<step>-end"
  const steps = {};
  for (const k of recMarks) {
    const mm = /^(.*)-(start|end)$/.exec(k.name);
    if (mm && /step\d+/.test(mm[1])) (steps[mm[1]] ??= {})[mm[2]] = k.wall;
  }
  try {
    writeFileSync(path.join(recDir, "steps.json"), JSON.stringify(steps, null, 1));
  } catch {}
  return m;
}
if (recDir) {
  await context.exposeBinding("__recPush", (_src, kind, data) => recPush(kind, data));
  // A tee of every /api/turn response: the page reads its stream as before; this reads the copy line by line.
  await context.addInitScript(() => {
    const of = window.fetch;
    const handle = (line) => {
      try {
        const ev = JSON.parse(line);
        if (ev && ev.t === "say" && ev.audio && typeof window.__recPush === "function") window.__recPush("say", { wall: Date.now(), i: ev.i, text: ev.text, audio: ev.audio });
      } catch {}
    };
    window.fetch = async function (input, init) {
      const res = await of.apply(this, arguments);
      try {
        const u = typeof input === "string" ? input : input && (input.url || String(input));
        const m = String((init && init.method) || (input && input.method) || "GET").toUpperCase();
        if (u && m === "POST" && /\/api\/turn(\?|$)/.test(u) && res.body) {
          const c = res.clone();
          (async () => {
            const rd = c.body.getReader();
            const dec = new TextDecoder();
            let buf = "";
            for (;;) {
              const { done, value } = await rd.read();
              if (done) break;
              buf += dec.decode(value, { stream: true });
              let k;
              while ((k = buf.indexOf("\n")) >= 0) {
                handle(buf.slice(0, k));
                buf = buf.slice(k + 1);
              }
            }
            if (buf.trim()) handle(buf);
          })().catch(() => {});
        } else if (u && m === "GET" && /^audio\//i.test(res.headers.get("content-type") || "")) {
          // A clip the page fetched to play (a routine reminder's voice, a pre-made line): saved with the time it arrived.
          const c = res.clone();
          c.arrayBuffer()
            .then((ab) => {
              const b = new Uint8Array(ab);
              let s = "";
              for (let k = 0; k < b.length; k += 0x8000) s += String.fromCharCode.apply(null, b.subarray(k, k + 0x8000));
              if (typeof window.__recPush === "function") window.__recPush("clip", { wall: Date.now(), url: u, audio: btoa(s) });
            })
            .catch(() => {});
        }
      } catch {}
      return res;
    };
  });
}

// Runs in every document before the page's own scripts. `__naniAll` keeps every page-log event: the page's own log is
// trimmed to 400 (naniLog splices the front), so a long turn on a long run would lose its first events. `__probe` records
// what the box received (input events) and what the keys did (was the default prevented?), whatever the page logs.
await context.addInitScript(() => {
  const all = [];
  const mine = [];
  const push = Array.prototype.push;
  mine.push = function (...a) {
    all.push(...a);
    if (typeof window.__recPush === "function") {
      for (const e of a) {
        try {
          if (e && typeof e === "object") window.__recPush("ev", { ...e, wall: Date.now() });
        } catch {}
      }
    }
    return push.apply(mine, a);
  };
  Object.defineProperty(window, "__nani", { configurable: true, writable: true, value: { log: mine } });
  Object.defineProperty(window, "__naniAll", { configurable: true, value: all });
  Object.defineProperty(window, "__naniMine", { configurable: true, value: mine });
  const probe = { inputs: [], keys: [] };
  Object.defineProperty(window, "__probe", { configurable: true, value: probe });
  addEventListener(
    "input",
    (e) => {
      const t = e.target;
      if (t && t.matches && t.matches(`[aria-label="Aarav's line"]`)) probe.inputs.push({ at: Math.round(performance.now()), inputType: e.inputType, data: e.data });
    },
    true,
  );
  addEventListener("keydown", (e) => {
    const r = { at: Math.round(performance.now()), code: e.code, key: e.key, alt: e.altKey, meta: e.metaKey, ctrl: e.ctrlKey, prevented: null };
    probe.keys.push(r);
    setTimeout(() => {
      r.prevented = e.defaultPrevented; // read after every listener has run
    }, 0);
  });
});

const page = await context.newPage();
let stopCast = null;
async function startCast() {
  // Chromium's screencast: a JPEG per painted frame, with its timestamp (epoch seconds). Static moments send no frames.
  const cdp = await context.newCDPSession(page);
  const fdir = path.join(recDir, "frames");
  const writes = [];
  let fn = 0;
  cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    const f = `${String(fn++).padStart(6, "0")}.jpg`;
    writes.push(writeFile(path.join(fdir, f), Buffer.from(data, "base64")).catch(() => {}));
    recAppend("frames.ndjson", { f, ts: metadata?.timestamp ?? Date.now() / 1000 });
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  recMark("cast-start");
  stopCast = async () => {
    recMark("cast-end");
    await cdp.send("Page.stopScreencast").catch(() => {});
    await Promise.all(writes);
    await cdp.detach().catch(() => {});
  };
}
let loads = 0;
let wakes = 0;
let closing = false;
const clips = []; // /api/clip responses
const turnPosts = []; // /api/turn requests: which `source` the page sent
page.on("console", (m) => log(`[console.${m.type()}] ${m.text()}`));
page.on("pageerror", (e) => log(`[pageerror] ${e.message}`));
page.on("framenavigated", (f) => {
  if (f === page.mainFrame()) {
    loads++;
    log(`[nav] ${f.url()}`);
  }
});
page.on("request", (r) => {
  if (r.method() === "POST" && /\/api\/turn(\?|$)/.test(r.url())) {
    const body = (r.postDataBuffer() || Buffer.alloc(0)).toString("latin1");
    const src = /name="source"\r\n\r\n([a-z]+)/.exec(body);
    turnPosts.push({ source: src ? src[1] : null, text: /name="text"\r\n\r\n([^\r]*)/.exec(body)?.[1] ?? null, audio: /name="audio"/.test(body) });
  }
});
page.on("response", async (r) => {
  if (r.request().method() === "POST" && /\/api\/clip(\?|$)/.test(r.url())) {
    let j = null;
    try {
      j = await r.json();
    } catch {}
    clips.push({ status: r.status(), ok: !!(j && j.ok), body: j });
  }
});

async function overlayShowing() {
  return page
    .getByText("Tap to wake Nani")
    .first()
    .isVisible()
    .catch(() => false);
}

async function wakeOnce() {
  if (!(await overlayShowing())) return false;
  await page.getByText("Tap to wake Nani").first().click({ timeout: 3000 }).catch(() => {});
  wakes++;
  out({ ev: "awake", n: wakes });
  return true;
}

const readAll = () =>
  page
    .evaluate(() => {
      const a = window.__naniAll || [];
      const p = window.__nani && window.__nani.log;
      return p && p !== window.__naniMine && p.length ? p.slice() : a.slice(); // the page replaced the log: read its own
    })
    .catch(() => []);
const readProbe = () => page.evaluate(() => ({ inputs: window.__probe.inputs.slice(), keys: window.__probe.keys.slice() })).catch(() => ({ inputs: [], keys: [] }));
const boxState = () =>
  page
    .evaluate((sel) => {
      const b = document.querySelector(sel);
      return { present: !!b, focused: !!b && document.activeElement === b, value: b ? b.value ?? b.textContent ?? "" : null };
    }, BOX)
    .catch(() => ({ present: false, focused: false, value: null }));
const eyes = () =>
  page
    .evaluate(() => {
      const f = document.querySelector(".stg-face svg[data-eyes]") || document.querySelector("svg[data-eyes]");
      return f ? f.getAttribute("data-eyes") : null;
    })
    .catch(() => null);

/** Nani is quiet: her face is not thinking, speaking or listening, for `ms` in a row. False if `cap` passes first. */
async function waitQuiet(ms = 600, cap = 45000) {
  const t0 = Date.now();
  let since = null;
  while (Date.now() - t0 < cap) {
    const e = await eyes();
    const busy = e === "thinking" || e === "speaking" || e === "listening";
    if (busy) since = null;
    else if (since === null) since = Date.now();
    else if (Date.now() - since >= ms) return true;
    await sleep(100);
  }
  return false;
}

/** After the action that starts a turn: wait for its `send`, then for the turn to end (done, a fallback, or the key-not-set notice). */
async function waitTurn(n0, loads0, { sendTimeout = 9000, turnTimeout = 80000 } = {}) {
  const t0 = Date.now();
  const from = () => (loads !== loads0 ? 0 : n0); // the page reloaded during the turn (a late reset broadcast): its new log starts at 0
  let send = null;
  let echo = null;
  while (Date.now() - t0 < sendTimeout) {
    const L = (await readAll()).slice(from());
    send = L.find((e) => e.t === "send");
    if (send) break;
    echo = L.find((e) => e.t === "echoDrop");
    if (echo) break;
    await sleep(100);
  }
  const grab = async () => (await readAll()).slice(from());
  if (!send) return { noSend: true, echoDrop: !!echo, events: await grab() };
  let ended = false;
  let vfSince = null;
  while (Date.now() - t0 < turnTimeout) {
    const mine = (await grab()).filter((e) => e.turn === send.turn);
    if (mine.some((e) => e.t === "done" || e.t === "notice" || (e.t === "fallback" && e.id !== "voice_failed"))) {
      ended = true;
      break;
    }
    if (mine.some((e) => e.t === "fallback" && e.id === "voice_failed")) {
      vfSince ??= Date.now();
      if (Date.now() - vfSince > 3000) {
        ended = true;
        break;
      }
    }
    await sleep(100);
  }
  let events = await grab();
  // A [[bye]] reply closes the session once it has played: wait for the `bye` event, then only a short quiet.
  const says = events.filter((e) => e.t === "say" && e.turn === send.turn);
  const hasBye = says.some((e) => (e.cues || []).some((c) => c.type === "bye"));
  let byeSeen = false;
  if (hasBye) {
    const tb = Date.now();
    while (Date.now() - tb < 40000) {
      events = await grab();
      if (events.some((e) => e.t === "bye" && e.turn === send.turn)) {
        byeSeen = true;
        break;
      }
      await sleep(150);
    }
  }
  const quiet = await waitQuiet(600, hasBye ? 3000 : 45000);
  events = await grab();
  return { turn: send.turn, ended, quiet, events, hasBye, byeSeen };
}

// ---------------------------------------------------------------- commands

let shotN = 0;
/** With --shots: save the viewport (1440×900) as <dir>/<NNN>-<name>.png and return the file name; otherwise null. */
async function shot(name) {
  if (!shotsDir) return null;
  shotN++;
  const file = path.join(shotsDir, `${String(shotN).padStart(3, "0")}-${String(name || "shot").replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 60)}.png`);
  try {
    await page.screenshot({ path: file, timeout: 10000 });
    return path.basename(file);
  } catch (e) {
    log(`[shot] ${String(e.message || e).slice(0, 160)}`);
    return null;
  }
}
const withShot = async (r, name) => (shotsDir ? { ...r, shot: await shot(name) } : r);

let pasteMode = "paste"; // "paste" until the probe says otherwise

async function probe() {
  const r = { pasteKey: PASTE_KEY, clipboard: false, pasted: false };
  const hadFocus = (await boxState()).focused;
  try {
    await page.evaluate(() => {
      const t = document.createElement("textarea");
      t.id = "__flowprobe";
      t.setAttribute("aria-label", "flow probe");
      t.style.cssText = "position:fixed;left:0;top:0;width:200px;height:40px;z-index:99999";
      document.body.appendChild(t);
      t.focus();
    });
    await page.evaluate(() => navigator.clipboard.writeText("flow probe words"));
    r.clipboard = true;
    await page.keyboard.press(PASTE_KEY);
    await sleep(250);
    const v = await page.evaluate(() => document.getElementById("__flowprobe")?.value ?? "");
    r.pasted = v === "flow probe words";
    r.value = v.slice(0, 40);
  } catch (e) {
    r.error = String(e.message || e).slice(0, 160);
  } finally {
    await page.evaluate(() => document.getElementById("__flowprobe")?.remove()).catch(() => {});
    if (hadFocus) await page.locator(BOX).first().focus({ timeout: 2000 }).catch(() => {}); // give the cursor back, so the probe does not cost line 1 its focus
  }
  pasteMode = r.pasted ? "paste" : "insertText";
  r.mode = pasteMode;
  return r;
}

async function enterText(text) {
  const box = page.locator(BOX).first();
  const before = await boxState();
  const res = { present: before.present, focusedBefore: before.focused, leftover: before.value || "", how: pasteMode };
  if (!before.present) return res;
  if (!before.focused) await box.focus({ timeout: 3000 }).catch(() => {});
  if (before.value) await box.fill("").catch(() => {});
  const n = (await readProbe()).inputs.length;
  if (pasteMode === "paste") {
    try {
      await page.evaluate((t) => navigator.clipboard.writeText(t), text);
      await page.keyboard.press(PASTE_KEY);
    } catch (e) {
      res.pasteError = String(e.message || e).slice(0, 120);
    }
    // Did the box get an input event? A late paste could still land, so wait before falling back.
    const t0 = Date.now();
    let got = false;
    while (Date.now() - t0 < 1500) {
      if ((await readProbe()).inputs.length > n) {
        got = true;
        break;
      }
      await sleep(60);
    }
    if (!got) {
      res.how = "insertText(fallback)";
      await page.keyboard.insertText(text);
    }
  } else {
    await page.keyboard.insertText(text);
  }
  const after = (await readProbe()).inputs.slice(n);
  res.inputTypes = after.map((i) => i.inputType);
  return res;
}

async function cmdLine({ text, idleMs = 600 }) {
  const quiet0 = await waitQuiet(idleMs, 45000);
  const L0 = await readAll();
  const n0 = L0.length;
  const loads0 = loads;
  const turnPosts0 = turnPosts.length;
  const entered = await enterText(text);
  const t = await waitTurn(n0, loads0);
  const st = await boxState();
  return { ev: "line", text, quietBefore: quiet0, ...entered, focusedAfter: st.focused, boxAfter: (st.value || "").slice(0, 60), logLen: (await readAll()).length, posts: turnPosts.slice(turnPosts0), ...t, load: loads };
}

async function cmdPaw({ kind = "turn", ms = 3500 }) {
  const quiet0 = await waitQuiet(600, 45000);
  const L0 = await readAll();
  const n0 = L0.length;
  const loads0 = loads;
  const turnPosts0 = turnPosts.length;
  const c0 = clips.length;
  const paw = page.locator(PAW).first();
  await paw.click({ timeout: 4000 });
  await sleep(ms);
  const listening = await page.locator(`[aria-label="Listening. Tap to send"]`).count();
  await page.locator(PAW).first().click({ timeout: 4000 });
  const res = { ev: "paw", kind, ms, quietBefore: quiet0, wasListening: listening > 0, load: loads };
  if (kind === "clip") {
    const t0 = Date.now();
    while (Date.now() - t0 < 15000 && clips.length <= c0) await sleep(100);
    res.clip = clips[c0] ?? null;
    return res;
  }
  const t = await waitTurn(n0, loads0);
  return { ...res, logLen: (await readAll()).length, posts: turnPosts.slice(turnPosts0), ...t };
}

async function cmdAlt({ code = "Digit2" }) {
  const box = page.locator(BOX).first();
  await box.focus({ timeout: 3000 }).catch(() => {});
  const before = await readProbe();
  await page.keyboard.press(`Alt+${code}`);
  await sleep(500);
  const after = await readProbe();
  const keys = after.keys.slice(before.keys.length).filter((k) => k.code === code && k.alt);
  const st = await boxState();
  return { ev: "alt", code, value: st.value, focused: st.focused, keys, typed: after.inputs.slice(before.inputs.length).map((i) => i.data) };
}

async function cmdEndCall() {
  const b = page.getByRole("button", { name: "End call" }).first();
  const showing = await b.isVisible().catch(() => false);
  if (showing) await b.click({ timeout: 3000 }).catch(() => {});
  return { ev: "endcall", clicked: showing };
}

async function status() {
  const showing = await overlayShowing();
  const text = await page.locator("body").innerText({ timeout: 3000 }).catch(() => "");
  const st = await boxState();
  const L = await readAll();
  return {
    ev: "status",
    awake: !showing && text.length > 0,
    micPending: /Allow the microphone/i.test(text),
    loads,
    wakes,
    url: page.url(),
    eyes: await eyes(),
    box: st.present,
    boxFocused: st.focused,
    logLen: L.length,
    pasteMode,
    text: text.replace(/\s+/g, " ").slice(0, 200),
  };
}

// The watcher: every 700 ms, tap the wake overlay if it is showing (first load, reload, server reset).
(async () => {
  while (!closing) {
    await wakeOnce().catch(() => {});
    await sleep(700);
  }
})();

await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
if (recDir) await startCast().catch((e) => log(`[record] screencast: ${String(e.message || e).slice(0, 160)}`));
out({ ev: "ready", pasteKey: PASTE_KEY });

let chain = Promise.resolve();
const rl = createInterface({ input: process.stdin });
rl.on("line", (line) => {
  chain = chain.then(async () => {
    let cmd = line.trim();
    if (!cmd) return;
    let a = {};
    if (cmd.startsWith("{")) {
      try {
        a = JSON.parse(cmd);
        cmd = a.cmd;
      } catch (e) {
        return out({ ev: "error", cmd: line.slice(0, 40), message: "bad json" });
      }
    }
    const marked = recDir && ["line", "paw", "alt", "endcall", "reload"].includes(cmd);
    if (marked) recMark(`cmd-${cmd}-start`, a.text ? { text: a.text } : {});
    try {
      if (cmd === "status") out(await status());
      else if (cmd === "reload") {
        await page.reload({ waitUntil: "domcontentloaded", timeout: 45000 });
        out({ ev: "reloaded" });
      } else if (cmd === "probe") out({ ev: "probe", ...(await probe()) });
      else if (cmd === "line") out(await withShot(await cmdLine(a), `line-${a.text || ""}`.slice(0, 40)));
      else if (cmd === "paw") out(await withShot(await cmdPaw(a), `paw-${a.kind || "turn"}`));
      else if (cmd === "alt") out(await withShot(await cmdAlt(a), `alt-${a.code || ""}`));
      else if (cmd === "endcall") out(await withShot(await cmdEndCall(), "endcall"));
      else if (cmd === "shot") out({ ev: "shot", file: await shot(a.name) });
      else if (cmd === "mark") out({ ev: "mark", mark: recMark(String(a.name || "mark")) });
      else if (cmd === "log") out({ ev: "log", load: loads, events: await readAll() });
      else if (cmd === "snapshot") {
        const st = await boxState();
        const L = await readAll();
        out({ ev: "snapshot", box: st, eyes: await eyes(), logLen: L.length, last: L.slice(-12), turnPosts: turnPosts.slice(-6), text: (await page.locator("body").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 400) });
      } else if (cmd === "quit") {
        closing = true;
        if (stopCast) await stopCast().catch(() => {});
        await browser.close().catch(() => {});
        out({ ev: "bye" });
        process.exit(0);
      }
    } catch (e) {
      out({ ev: "error", cmd, message: String(e.message || e).slice(0, 300) });
    }
    if (marked) recMark(`cmd-${cmd}-end`);
  });
});
rl.on("close", async () => {
  closing = true;
  if (stopCast) await stopCast().catch(() => {});
  await browser.close().catch(() => {});
  process.exit(0);
});

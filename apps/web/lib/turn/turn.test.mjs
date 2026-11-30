// The turn client's harness, no keys and no browser: a recorded NDJSON stream (fixture.ndjson) through
// TurnClient with a fake player, a fake fetch and a fake MediaRecorder. Run from the repo root:
//   node --test apps/web/lib/turn/turn.test.mjs
// Node 24 strips the TypeScript types itself. The hooks below let it load lib/keys.ts as it is (extensionless
// imports and the JSON config): the "key not set" test uses the real readKeyNotSet.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

registerHooks({
  resolve(spec, ctx, next) {
    try {
      return next(spec, ctx);
    } catch (e) {
      if (/^\.{1,2}\//.test(spec) && !/\.[a-z]+$/.test(spec)) return next(`${spec}.ts`, ctx);
      throw e;
    }
  },
  load(url, ctx, next) {
    if (!url.endsWith(".json")) return next(url, ctx);
    return { format: "module", source: `export default ${readFileSync(fileURLToPath(url), "utf8")};`, shortCircuit: true };
  },
});

globalThis.window ??= globalThis; // naniLog writes window.__nani.log
const { TurnClient, readNdjson } = await import("./client.ts");
const { PawRecorder } = await import("./recorder.ts");
const { naniLog } = await import("../nani-log.ts");
const { readKeyNotSet } = await import("../keys.ts");

const FIXTURE = readFileSync(fileURLToPath(new URL("./fixture.ndjson", import.meta.url)), "utf8").trim().split("\n");
const MP3 = JSON.parse(FIXTURE[1]).audio;
/** A short second reply: heard, one plain sentence, done. */
const SHORT = [FIXTURE[0], JSON.stringify({ t: "say", i: 0, text: "Achha!", cues: [], audio: MP3 }), FIXTURE[4]];
const REACTIONS = ["reaction_hmm", "reaction_achha", "reaction_achha_achha", "reaction_haanji"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(cond, what, ms = 3000) {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await sleep(5);
  }
}

// ---------- fakes ----------

/** Clips that end on a timer and write to the timeline: play:<id> when they start, end:<id> when they end. */
class FakePlayer {
  constructor(tl, { sayMs = 40, clipMs = 15, songMs = 30 } = {}) {
    Object.assign(this, { tl, sayMs, clipMs, songMs, live: new Set() });
  }
  clip(id, ms) {
    const tl = this.tl;
    let done = false;
    let timer;
    let resolve;
    const ended = new Promise((r) => (resolve = r));
    const finish = (how) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      this.live.delete(c);
      tl.push(`${how}:${id}`);
      resolve();
    };
    const c = {
      id,
      ended,
      playing: () => !done,
      stop: () => finish("stopped"),
      fade: (f = 250) => {
        tl.push(`fade:${id}`);
        clearTimeout(timer);
        timer = setTimeout(() => finish("faded"), Math.min(f, 20));
        return ended;
      },
    };
    timer = setTimeout(() => finish("end"), ms);
    this.live.add(c);
    tl.push(`play:${id}`);
    return c;
  }
  decode(bytes) {
    return Promise.resolve(bytes.byteLength ? { bytes: bytes.byteLength } : null);
  }
  load() {
    return Promise.resolve(null); // no AudioContext: the music plays the plain file through playId
  }
  play(buffer, id) {
    return this.clip(id, this.sayMs);
  }
  playId(id) {
    return this.clip(id, id === "wait_music" ? 10_000 : id === "song" ? this.songMs : this.clipMs); // the music loops
  }
  stopAll() {
    this.tl.push("stopAll");
    for (const c of [...this.live]) c.stop();
  }
}

const abortError = () => Object.assign(new Error("aborted"), { name: "AbortError" });

/**
 * A fetch that answers each call with the next script: lines streamed with a gap, each line split in two chunks
 * (so lines and multi-byte emoji span reads), honouring the abort signal. `hang` never answers; `respond` returns a Response.
 */
function fakeFetch(...scripts) {
  const calls = [];
  const f = async (url, init) => {
    const s = scripts[calls.length] ?? scripts.at(-1);
    const signal = init.signal;
    calls.push({ url, init, signal, form: init.body });
    if (signal.aborted) throw abortError();
    if (s.hang) return new Promise((_, rej) => signal.addEventListener("abort", () => rej(abortError())));
    if (s.respond) return s.respond();
    const enc = new TextEncoder();
    let ctrl;
    const body = new ReadableStream({ start: (c) => void (ctrl = c) });
    signal.addEventListener("abort", () => {
      try {
        ctrl.error(abortError());
      } catch {}
    });
    void (async () => {
      for (const line of s.lines) {
        await sleep(s.gapMs ?? 5);
        if (signal.aborted) return;
        const bytes = enc.encode(`${line}\n`);
        const cut = Math.floor(bytes.length / 2);
        ctrl.enqueue(bytes.slice(0, cut));
        ctrl.enqueue(bytes.slice(cut));
      }
      if (!signal.aborted) ctrl.close();
    })();
    return new Response(body, { status: 200, headers: { "content-type": "application/x-ndjson" } });
  };
  f.calls = calls;
  return f;
}

/** MediaRecorder for Node: one chunk of "audio" on stop, then onstop. */
class FakeMediaRecorder {
  static isTypeSupported(m) {
    return m === "audio/webm;codecs=opus";
  }
  constructor(stream, opts) {
    this.mimeType = opts?.mimeType ?? "";
    this.state = "inactive";
  }
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    setTimeout(() => {
      this.ondataavailable?.({ data: new Blob(["fake-opus"], { type: this.mimeType }) });
      this.onstop?.();
    }, 1);
  }
}
globalThis.MediaRecorder = FakeMediaRecorder;

/** A client with every dependency faked; `tl` is the timeline every fake writes to. */
function setup(fetch, over = {}) {
  window.__nani = { log: [] };
  const tl = [];
  const stats = [];
  const player = new FakePlayer(tl, over.player);
  const client = new TurnClient({
    player,
    recorder: new PawRecorder(),
    setEyes: (e) => tl.push(`eyes:${e}`),
    sendWall: (ev, p) => tl.push(ev === "cue" ? `wall:cue:${p.cue.type}` : ev === "timings" ? "wall:timings" : `wall:${ev}:${p.on}`),
    mic: () => ({ fake: "stream" }),
    sessionId: () => "session-1",
    lastEvent: () => null,
    clockOffsetMs: () => 0,
    showTimings: () => false,
    onStats: (s) => stats.push(s),
    onRecording: (on) => tl.push(`rec:${on}`),
    onSaying: (text) => tl.push(`saying:${text}`),
    onCall: (who) => tl.push(`call:${who}`),
    onBye: () => tl.push("bye"),
    log: naniLog,
    readKeyNotSet,
    reactions: REACTIONS,
    music: { id: "wait_music", file: "/audio/wait_music.mp3" },
    fetch,
    online: () => true,
    ...over.deps,
  });
  const last = () => stats.at(-1) ?? {};
  const log = () => window.__nani.log;
  return { client, tl, stats, last, log, player };
}

const idx = (tl, entry) => {
  const k = tl.indexOf(entry);
  assert.ok(k >= 0, `timeline has ${entry}: ${tl.join(" ")}`);
  return k;
};
const before = (tl, a, b) => assert.ok(idx(tl, a) < idx(tl, b), `${a} before ${b}: ${tl.join(" ")}`);
const ended = (h) => () => !h.client.busy && h.tl.includes("eyes:idle") && h.tl.lastIndexOf("eyes:idle") > h.tl.lastIndexOf("eyes:speaking");

// ---------- tests ----------

test("the NDJSON reader joins lines split across chunks, multi-byte emoji included, and reads a last line with no newline", async () => {
  const enc = new TextEncoder();
  const text = `${FIXTURE.join("\n")}\n{"t":"heard","text":"no newline 🌙"}`;
  const bytes = enc.encode(text);
  const body = new ReadableStream({
    start(c) {
      for (let k = 0; k < bytes.length; k += 7) c.enqueue(bytes.slice(k, k + 7)); // 7-byte chunks cut emoji in half
      c.close();
    },
  });
  const got = [];
  await readNdjson(body, (ev) => got.push(ev));
  assert.deepEqual(got.map((e) => e.t), ["heard", "say", "say", "say", "done", "heard"]);
  assert.equal(got[1].cues[0].emoji, "🌙");
  assert.equal(got[5].text, "no newline 🌙");

  const cut = new ReadableStream({
    start(c) {
      c.enqueue(enc.encode(`${FIXTURE[0]}\n{"t":"say","i":0,"text":"Arre`)); // a stream cut mid-line
      c.close();
    },
  });
  const got2 = [];
  await readNdjson(cut, (ev) => got2.push(ev));
  assert.deepEqual(got2.map((e) => e.t), ["heard"], "a cut last line is ignored");
});

test("a Flow line: posts the contract, plays each sentence in order, cues as it starts, call and bye after playback", async () => {
  const f = fakeFetch({ lines: FIXTURE, gapMs: 5 });
  const h = setup(f);
  h.client.say("  Haan Nani, Mumma ko call karo! Bye Nani!  ", "flow");
  await waitFor(() => h.tl.includes("bye") || (!h.client.busy && h.tl.includes("eyes:idle")), "the turn to end");
  const { tl } = h;

  // the request
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].url, "/api/turn");
  const form = f.calls[0].form;
  assert.equal(form.get("text"), "Haan Nani, Mumma ko call karo! Bye Nani!");
  assert.equal(form.get("source"), "flow");
  assert.equal(form.get("sessionId"), "session-1");
  assert.deepEqual(JSON.parse(form.get("board")), { spell: null, showing: null });
  assert.equal(form.get("lastEvent"), "null");
  assert.equal(form.get("clockOffsetMs"), "0");
  assert.equal(form.get("audio"), null);

  // the wait: a calm reaction at the send, the thinking scene
  assert.equal(tl[0], "stopAll", "say() stops whatever Nani was saying first");
  assert.ok(REACTIONS.includes(tl[1].slice("play:".length)), `then a calm reaction: ${tl[1]}`);
  before(tl, "eyes:thinking", "wall:thinking:true");
  before(tl, "wall:thinking:true", "wall:thinking:false");

  // sentence 0: show and sound go out as it starts, the lion roars before the speech
  before(tl, "wall:thinking:false", "wall:cue:show");
  before(tl, "wall:speaking:true", "wall:cue:show");
  before(tl, "wall:cue:show", "wall:cue:sound");
  before(tl, "wall:cue:sound", "play:animal_lion");
  before(tl, "end:animal_lion", "play:say_0");
  before(tl, "play:say_0", "saying:Arre wah, Aarav! Moon ko Hindi mein chand kehte hain.");
  // strictly in order, each cue at its own sentence's start
  before(tl, "end:say_0", "wall:cue:call");
  before(tl, "wall:cue:call", "play:say_1");
  before(tl, "end:say_1", "wall:cue:cheer");
  before(tl, "wall:cue:cheer", "play:sfx_cheer");
  before(tl, "wall:cue:bye", "play:say_2");
  // `done` arrived long before playback ended (5 ms gaps, 40 ms sentences): the call and the goodbye wait for it
  before(tl, "wall:timings", "end:say_1");
  before(tl, "end:say_2", "wall:speaking:false");
  before(tl, "wall:speaking:false", "call:mumma");
  before(tl, "call:mumma", "bye");
  assert.equal(tl.filter((x) => x.startsWith("call:")).length, 1);
  assert.equal(tl.filter((x) => x === "bye").length, 1);
  assert.ok(!tl.includes("play:wait_music"), "no wait music on a quick reply");

  // the stats: his words are the caption from the send, before the server's `heard`
  assert.equal(h.stats[0].heard, "Haan Nani, Mumma ko call karo! Bye Nani!");
  const s = h.last();
  assert.equal(s.turn, 1);
  assert.equal(s.source, "flow");
  assert.equal(s.heard, "Haan Nani, Mumma ko call karo! Bye Nani!");
  assert.ok(REACTIONS.includes(s.reaction));
  assert.ok(s.reactionMs >= 0 && s.firstSayMs >= 0 && s.firstVoiceMs >= s.firstSayMs, JSON.stringify(s));
  assert.equal(s.server.total, 3100);
  assert.equal(s.server.source, "flow");
  assert.equal(s.fallback, undefined);
  assert.equal(s.notice, undefined);

  // the board tracks what the wall shows (sent with the next turn)
  assert.equal(h.client.board.showing.type, "cheer");

  // the page log: every event once, one turn number (the order is the next test's)
  const log = h.log();
  assert.ok(log.every((e) => e.turn === 1));
  assert.deepEqual(
    log.map((e) => (e.t === "say" || e.t === "play" ? `${e.t}${e.i}` : e.t)).sort(),
    ["bye", "done", "heard", "play0", "play1", "play2", "say0", "say1", "say2", "send"],
  );
  assert.deepEqual(log[0], { t: "send", turn: 1, text: "Haan Nani, Mumma ko call karo! Bye Nani!", source: "flow", at: log[0].at });
  const first = (t, i) => log.find((e) => e.t === t && (i === undefined || e.i === i));
  assert.ok(first("say", 0).at <= first("play", 0).at && first("play", 0).at <= first("play", 1).at);
  assert.deepEqual(first("say", 2).cues.map((c) => c.type), ["cheer", "bye"]);
  assert.equal(log.at(-1).t, "bye");
  assert.equal(first("done").ms.total, 3100);
});

test("the page log order: send first, heard before any say, every play after its say, bye last", async () => {
  const h = setup(fakeFetch({ lines: FIXTURE, gapMs: 30 })); // slow lines: sentences play while the next ones arrive
  h.client.say("Bye Nani!", "flow");
  await waitFor(() => h.tl.includes("bye"), "bye");
  const seq = h.log().map((e) => (e.t === "say" || e.t === "play" ? `${e.t}${e.i}` : e.t));
  assert.equal(seq[0], "send");
  assert.equal(seq[1], "heard");
  for (const i of [0, 1, 2]) assert.ok(seq.indexOf(`say${i}`) < seq.indexOf(`play${i}`), seq.join(" "));
  assert.ok(seq.indexOf("play0") < seq.indexOf("say2"), `sentence 0 plays before sentence 2 arrives: ${seq.join(" ")}`);
  assert.equal(seq.at(-1), "bye");
});

test("barge-in: a new line while Nani talks stops her, aborts the request, and the old call and bye never fire", async () => {
  const f = fakeFetch({ lines: FIXTURE, gapMs: 40 }, { lines: SHORT, gapMs: 5 });
  const h = setup(f);
  h.client.say("Bye Nani!", "flow");
  await waitFor(() => h.tl.includes("play:say_0"), "sentence 0 to play");
  h.client.say("Ek aur kahani!", "flow");
  await waitFor(() => !h.client.busy && f.calls.length === 2, "the second turn to end");
  await sleep(150); // anything the first turn still had would have played by now
  const { tl } = h;
  assert.equal(f.calls[0].signal.aborted, true, "the first request was aborted");
  const bargeAt = tl.indexOf("stopAll", idx(tl, "play:say_0"));
  assert.ok(bargeAt > 0 && tl[bargeAt + 1] === "stopped:say_0", `the second line stops sentence 0 at once: ${tl.join(" ")}`);
  assert.ok(!tl.includes("play:say_1") && !tl.includes("play:say_2"), tl.join(" "));
  assert.ok(!tl.some((x) => x.startsWith("call:")) && !tl.includes("bye"), "no call and no bye after a barge-in");
  const log = h.log();
  assert.ok(!log.some((e) => e.t === "bye"));
  assert.deepEqual([...new Set(log.filter((e) => e.t === "send").map((e) => e.turn))], [1, 2]);
  assert.equal(log.filter((e) => e.t === "send")[1].source, "flow");
  assert.equal(h.last().turn, 2);
});

test("barge-in with stop() (the paw's tap) after the stream is fully read still drops the call and bye", async () => {
  const h = setup(fakeFetch({ lines: FIXTURE, gapMs: 1 }), { player: { sayMs: 60 } });
  h.client.say("Bye Nani!", "flow");
  await waitFor(() => h.tl.includes("play:say_1"), "sentence 1 to play");
  assert.ok(h.log().some((e) => e.t === "done"), "the server was done before the tap");
  h.client.stop();
  await sleep(200);
  assert.ok(!h.tl.some((x) => x.startsWith("call:")) && !h.tl.includes("bye"), h.tl.join(" "));
  assert.ok(!h.tl.includes("play:say_2"));
  assert.ok(!h.client.busy);
});

test("slow brain: wait music at the short override, then the request is aborted and slow_brain plays", async () => {
  const f = fakeFetch({ hang: true });
  const h = setup(f, { deps: { timing: { musicAtMs: 40, slowBrainAtMs: 150 } } });
  h.client.say("Nani?", "typed");
  await waitFor(() => !h.client.busy, "the turn to end");
  const { tl } = h;
  assert.equal(f.calls[0].signal.aborted, true);
  before(tl, "play:wait_music", "fade:wait_music");
  before(tl, "fade:wait_music", "play:slow_brain");
  before(tl, "play:slow_brain", "end:slow_brain");
  before(tl, "end:slow_brain", "eyes:idle");
  const s = h.last();
  assert.equal(s.fallback, "slow_brain");
  assert.ok(s.musicAtMs >= 40 && s.musicAtMs < 150, JSON.stringify(s));
  assert.ok(s.musicFadeLagMs >= 0);
  const fb = h.log().find((e) => e.t === "fallback");
  assert.equal(fb.id, "slow_brain");
  assert.ok(fb.at - h.log()[0].at >= 145, `slow_brain at ${fb.at - h.log()[0].at} ms`);
});

test("late reply: the music starts at the override and fades out under the first sentence", async () => {
  const h = setup(fakeFetch({ lines: FIXTURE, gapMs: 60 }), { deps: { timing: { musicAtMs: 30 } } });
  h.client.say("Hello Nani!", "flow");
  await waitFor(() => h.tl.includes("bye"), "the turn to end");
  before(h.tl, "play:wait_music", "fade:wait_music");
  before(h.tl, "fade:wait_music", "play:say_0");
  assert.equal(h.last().fallback, undefined);
  assert.ok(h.last().musicAtMs >= 30);
});

test("key not set: the 503 body becomes the notice; no fallback line, no music, the turn ends at once", async () => {
  const body = { error: "key not set", keys: ["ELEVENLABS_API_KEY"], note: "Key not set: Nani needs ELEVENLABS_API_KEY to talk." };
  const f = fakeFetch({ respond: () => Response.json(body, { status: 503 }) });
  const h = setup(f, { deps: { timing: { musicAtMs: 30 } } });
  h.client.say("Hello Nani!", "typed");
  await waitFor(() => !h.client.busy, "the turn to end");
  await sleep(60); // past the music override: it must not start
  const s = h.last();
  assert.equal(s.notice, body.note);
  assert.equal(s.heard, "Hello Nani!");
  assert.equal(s.fallback, undefined);
  const { tl } = h;
  assert.ok(!tl.some((x) => /^play:(wait_music|slow_brain|offline|not_heard|voice_failed)$/.test(x)), tl.join(" "));
  assert.equal(tl.filter((x) => x.startsWith("eyes:")).at(-1), "eyes:idle");
  const n = h.log().find((e) => e.t === "notice");
  assert.deepEqual([n.turn, n.text], [1, body.note]);
});

test("a 503 that is not a key-not-set body, and a network failure, end with slow_brain (offline with no network)", async () => {
  const h = setup(fakeFetch({ respond: () => new Response("busy", { status: 503 }) }));
  h.client.say("Nani?");
  await waitFor(() => !h.client.busy, "the turn to end");
  assert.equal(h.last().fallback, "slow_brain");
  assert.equal(h.log()[0].source, "typed", "say() defaults to typed");

  const g = setup(
    fakeFetch({ respond: () => Promise.reject(new TypeError("Failed to fetch")) }),
    { deps: { online: () => false } },
  );
  g.client.say("Nani?");
  await waitFor(() => !g.client.busy, "the turn to end");
  assert.equal(g.last().fallback, "offline");
  before(g.tl, "play:offline", "eyes:offline");
});

test("voice_failed after a sentence: it plays after the sentence that is playing, and nothing after it", async () => {
  const lines = [FIXTURE[0], FIXTURE[1], '{"t":"fallback","id":"voice_failed"}', FIXTURE[3], FIXTURE[4]];
  const h = setup(fakeFetch({ lines, gapMs: 5 }));
  h.client.say("Hello Nani!", "flow");
  await waitFor(() => !h.client.busy, "the turn to end");
  before(h.tl, "end:say_0", "play:voice_failed");
  assert.ok(!h.tl.includes("play:say_2"), "a line after the fallback is not played");
  assert.ok(!h.tl.includes("bye"), "its bye cue never counts");
  assert.equal(h.last().fallback, "voice_failed");
});

test("done with nothing to play and no fallback: slow_brain at once, not at the 8 s timer", async () => {
  const h = setup(fakeFetch({ lines: [FIXTURE[0], FIXTURE[4]], gapMs: 5 }));
  const t0 = Date.now();
  h.client.say("Hello Nani!", "flow");
  await waitFor(() => !h.client.busy, "the turn to end", 1000);
  assert.ok(Date.now() - t0 < 500);
  assert.equal(h.last().fallback, "slow_brain");
});

test("a stream that ends without done: after a sentence the turn just ends; with nothing said, slow_brain", async () => {
  const h = setup(fakeFetch({ lines: [FIXTURE[0], FIXTURE[1]], gapMs: 5 }));
  h.client.say("Hello Nani!", "flow");
  await waitFor(ended(h), "the turn to end");
  assert.equal(h.last().fallback, undefined);
  assert.ok(h.tl.includes("end:say_0"));

  const g = setup(fakeFetch({ lines: [FIXTURE[0]], gapMs: 5 }));
  g.client.say("Hello Nani!", "flow");
  await waitFor(() => !g.client.busy, "the turn to end");
  assert.equal(g.last().fallback, "slow_brain");
});

test("cues: tiles play tada or oops, a cue-only song line plays the song, and the board goes with the next turn", async () => {
  const lines = [
    '{"t":"heard","text":"M"}',
    `{"t":"say","i":0,"text":"Wah!","cues":[{"type":"spell","word":"MOON","gap":1,"tiles":["M","S","T"]},{"type":"tile","letter":"M","result":"right"}],"audio":"${MP3}"}`,
    '{"t":"say","i":1,"text":"","cues":[{"type":"song"}],"audio":""}',
    FIXTURE[4],
  ];
  const f = fakeFetch({ lines, gapMs: 5 }, { lines: SHORT, gapMs: 5 });
  const h = setup(f);
  h.client.say("M", "flow");
  await waitFor(() => h.tl.includes("end:song"), "the song");
  before(h.tl, "wall:cue:tile", "play:sfx_tada");
  before(h.tl, "play:sfx_tada", "play:say_0");
  before(h.tl, "end:say_0", "wall:cue:song");
  before(h.tl, "wall:cue:song", "play:song");
  const plays = h.log().filter((e) => e.t === "play").map((e) => e.i);
  assert.deepEqual(plays, [0, 1], "the cue-only line logs its play when its cues go out");
  await waitFor(() => !h.client.busy, "the turn to end");
  h.client.say("Aur?", "typed");
  await waitFor(() => f.calls.length === 2 && !h.client.busy, "the second turn");
  assert.deepEqual(JSON.parse(f.calls[1].form.get("board")).spell, { word: "MOON", gap: 1, tiles: ["M", "S", "T"], filled: true });
  assert.equal(f.calls[1].form.get("source"), "typed");
});

test("the paw: a tap under 250 ms sends nothing, a real press sends audio as paw, a tap within 400 ms is ignored", async () => {
  const f = fakeFetch({ lines: FIXTURE, gapMs: 5 });
  const h = setup(f);
  h.client.press();
  assert.equal(h.client.recording, true);
  h.client.release();
  await sleep(20);
  assert.equal(f.calls.length, 0, "a short tap sends nothing");
  assert.deepEqual(h.tl.slice(-3), ["eyes:listening", "rec:false", "eyes:idle"]);

  h.client.press();
  await sleep(270);
  h.client.release();
  await waitFor(() => f.calls.length === 1, "the paw turn to post");
  const form = f.calls[0].form;
  assert.equal(form.get("source"), "paw");
  assert.equal(form.get("text"), null);
  const audio = form.get("audio");
  assert.equal(audio.name, "turn.webm");
  assert.equal(audio.type, "audio/webm;codecs=opus");
  assert.equal(await audio.text(), "fake-opus");
  assert.deepEqual(h.log()[0], { t: "send", turn: 1, text: "", source: "paw", at: h.log()[0].at });

  h.client.press(); // the second tap of a double tap on send
  assert.equal(h.client.recording, false, "ignored");
  assert.ok(h.client.busy, "the turn just sent goes on");
  await waitFor(() => h.tl.includes("bye"), "the paw turn to play out");
});

test("the paw: pressing while Nani talks barges in and listens; cancel() drops the recording for a call", async () => {
  const f = fakeFetch({ lines: FIXTURE, gapMs: 5 });
  const h = setup(f, { player: { sayMs: 80 } });
  h.client.say("Hello Nani!", "flow");
  await waitFor(() => h.tl.includes("play:say_0"), "sentence 0");
  await sleep(10);
  h.client.press(); // a typed or Flow send never arms the double-tap guard
  assert.equal(h.client.recording, true);
  assert.equal(f.calls[0].signal.aborted, true);
  assert.ok(!h.tl.includes("bye"));
  h.client.cancel();
  assert.equal(h.client.recording, false);
  assert.deepEqual(h.tl.slice(-2), ["rec:false", "eyes:calling"]);
  await sleep(50);
  assert.equal(f.calls.length, 1, "a cancelled recording is never sent");
});

// ---------- TN-03: Kid Guard on what a person sees, and Learner Mode alongside the turn ----------

const maskPhone = (s) => s.replace(/\d[\d -]{7,}\d/g, "[phone]");
const WAV = () => new Blob([new Uint8Array(44 + 3200)], { type: "audio/wav" });
const MOON_RESULT = {
  verbatim: "mun",
  intended: "Moon",
  checks: [{ target: "Moon", verdict: "close", score: 0.55, heard: "mun", snap: true, hint: "oo lamba: Mooon" }],
  dictionary: [],
  engine: "cloud",
  guard: { flags: [] },
  ms: 420,
};

test("Kid Guard: the send and heard log text, the caption and the key-not-set caption all show the masked words", async () => {
  const heardRaw = JSON.stringify({ t: "heard", text: "mera number 98765 43210" });
  const f = fakeFetch({ lines: [heardRaw, ...SHORT.slice(1)], gapMs: 5 });
  const h = setup(f, { deps: { mask: maskPhone } });
  h.client.say("mera number 98765 43210", "flow");
  await waitFor(() => !h.client.busy, "the turn to end");
  assert.equal(f.calls[0].form.get("text"), "mera number 98765 43210", "the server gets his words to screen them itself");
  const log = h.log();
  assert.equal(log.find((e) => e.t === "send").text, "mera number [phone]");
  assert.equal(log.find((e) => e.t === "heard").text, "mera number [phone]");
  assert.equal(h.stats[0].heard, "mera number [phone]", "the caption at the send");
  assert.ok(h.stats.every((s) => !/98765/.test(s.heard ?? "")), "no caption ever shows the number");
  assert.ok(!JSON.stringify(log).includes("98765"), "the page log never holds it");

  const body = { error: "key not set", keys: ["ELEVENLABS_API_KEY"], note: "Key not set: Nani needs ELEVENLABS_API_KEY to talk." };
  const g = setup(fakeFetch({ respond: () => Response.json(body, { status: 503 }) }), { deps: { mask: maskPhone } });
  g.client.say("call 9876543210", "typed");
  await waitFor(() => !g.client.busy, "the turn to end");
  assert.equal(g.last().heard, "call [phone]");
  assert.equal(g.last().notice, body.note);
});

test("Learner Mode never slows Nani: a check that never answers, and the reply plays as fast as with none", async () => {
  const pending = [];
  const learner = {
    cut: () => ({ audio: WAV(), audioSec: 3, speechSec: 1.1 }),
    check: (req) => {
      pending.push({ req, at: performance.now() });
      return new Promise(() => {}); // never answers
    },
  };
  const a = setup(fakeFetch({ lines: FIXTURE, gapMs: 5 }));
  a.client.say("Moon!", "flow");
  await waitFor(() => a.tl.includes("bye"), "the plain turn");
  const firstPlay = (h) => h.log().find((e) => e.t === "play" && e.i === 0).at - h.log().find((e) => e.t === "send").at;
  const plain = firstPlay(a);
  const plainSay = a.last().firstSayMs;
  const b = setup(fakeFetch({ lines: FIXTURE, gapMs: 5 }), { deps: { learner } });
  b.client.say("Moon!", "flow", { pasteAt: performance.now() - 400 });
  await waitFor(() => b.tl.includes("bye"), "the turn with a check that never answers");
  assert.equal(pending.length, 1, "one check, started");
  const sendAt = b.log().find((e) => e.t === "send").at;
  const heardAt = b.log().find((e) => e.t === "heard").at;
  assert.ok(pending[0].at >= heardAt && heardAt >= sendAt, "the check starts at the server's heard, after the request is out");
  assert.equal(pending[0].req.flowText, "Haan Nani, Mumma ko call karo! Bye Nani!", "flowText is the server's (guarded) heard");
  assert.equal(b.last().fallback, undefined);
  assert.ok(b.tl.includes("call:mumma") && b.tl.includes("bye"), "the call and the goodbye still fire");
  console.log(`# first sentence heard (send to play0): ${plain} ms without Learner Mode, ${firstPlay(b)} ms with a check that never answers; firstSayMs ${plainSay} vs ${b.last().firstSayMs} ms`);
  assert.ok(Math.abs(firstPlay(b) - plain) < 40, "the same first-sentence time, within timer noise");
});

test("Learner Mode: a check that answers puts a word card on the wall, logs `learner`, and goes with the next turn once", async () => {
  const reqs = [];
  const learner = {
    cut: () => ({ audio: WAV(), audioSec: 2.4, speechSec: 0.9 }),
    check: async (req) => {
      reqs.push(req);
      await sleep(30);
      return MOON_RESULT;
    },
  };
  const moonHeard = JSON.stringify({ t: "heard", text: "Moon" });
  const f = fakeFetch({ lines: [moonHeard, ...SHORT.slice(1)], gapMs: 5 }, { lines: SHORT, gapMs: 5 }, { lines: SHORT, gapMs: 5 });
  const h = setup(f, { deps: { learner, mask: maskPhone } });
  h.client.board.showing = { type: "show", emoji: "🌙", word: "Moon", hindi: "chand" }; // the wall shows Moon
  h.client.say("Moon", "flow", { pasteAt: performance.now() });
  await waitFor(() => h.log().some((e) => e.t === "learner"), "the check to land");
  await waitFor(() => !h.client.busy, "the first turn");
  assert.deepEqual(reqs[0].targets, ["Moon"], "the word on the wall that he said is the target");
  assert.equal(reqs[0].audio.type, "audio/wav");
  assert.ok(h.tl.includes("wall:cue:word"), h.tl.join(" "));
  const ev = h.log().find((e) => e.t === "learner");
  assert.deepEqual({ ...ev, at: 0 }, { t: "learner", turn: 1, target: "Moon", verdict: "close", heard: "mun", snap: true, ms: ev.ms, engine: "cloud", at: 0 });
  assert.ok(ev.ms >= 25);
  assert.equal(f.calls[0].form.get("learner"), null, "nothing to send on the first turn");

  h.client.say("Aur?", "typed");
  await waitFor(() => f.calls.length === 2 && !h.client.busy, "the second turn");
  assert.deepEqual(JSON.parse(f.calls[1].form.get("learner")), [{ target: "Moon", verdict: "close", heard: "mun" }]);
  assert.equal(reqs.length, 1, "a typed line is never checked");
  h.client.say("Phir?", "typed");
  await waitFor(() => f.calls.length === 3 && !h.client.busy, "the third turn");
  assert.equal(f.calls[2].form.get("learner"), null, "sent once: Nani corrects a word only once");
});

test("Learner Mode on the paw: the cut of its window goes to the check, and audioSec/speechSec go with the turn", async () => {
  const cuts = [];
  const reqs = [];
  const learner = {
    cut: (w) => {
      cuts.push(w);
      return { audio: WAV(), audioSec: 0.3, speechSec: 0.21 };
    },
    check: async (req) => {
      reqs.push(req);
      return null; // neither judge answered: nothing happens
    },
  };
  const f = fakeFetch({ lines: SHORT, gapMs: 5 });
  const h = setup(f, { deps: { learner } });
  h.client.press();
  await sleep(300);
  h.client.release();
  await waitFor(() => !h.client.busy && reqs.length === 1, "the paw turn and its check");
  assert.equal(cuts.length, 1);
  assert.equal(cuts[0].source, "paw");
  assert.ok(cuts[0].to - cuts[0].from >= 280, JSON.stringify(cuts[0]));
  assert.equal(f.calls[0].form.get("audioSec"), "0.30");
  assert.equal(f.calls[0].form.get("speechSec"), "0.21");
  assert.equal(reqs[0].audio.type, "audio/wav", "the trimmed shadow cut, not the webm");
  assert.ok(!h.tl.includes("wall:cue:word"));
  assert.ok(!h.log().some((e) => e.t === "learner"));

  // No shadow buffer: the paw's own recording is checked, and audioSec is its held time.
  const reqs2 = [];
  const g = setup(fakeFetch({ lines: SHORT, gapMs: 5 }), { deps: { learner: { cut: () => null, check: async (r) => (reqs2.push(r), null) } } });
  g.client.press();
  await sleep(300);
  g.client.release();
  await waitFor(() => !g.client.busy && reqs2.length === 1, "the paw turn");
  assert.equal(await reqs2[0].audio.text(), "fake-opus");
  assert.ok(Number(g.tl.length) > 0);
});

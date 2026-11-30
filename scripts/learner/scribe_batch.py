# /// script
# requires-python = ">=3.11"
# dependencies = []
# ///
"""The Scribe batch for Kid Bench and the cloud judge (TN-03 lane L2).

ElevenLabs `scribe_v3` on the manifest's clips with `scribe_subset=1` (splits judge, dev and test), called exactly as
the product calls it (`apps/web/lib/eleven.ts` `stt()`: model scribe_v3, tag_audio_events=true, language_code from the
item's language), on the RAW clips (no trim: the bench measures raw clips). Two passes:

  plain    every scribe_subset clip, no keyterms           -> $DATA/runs/scribe.jsonl
  keyterm  the test clips again, que_text as the keyterm   -> $DATA/runs/scribe-keyterm.jsonl

Each output line is {clip_id, text, ms, lang, words?}: `words` are Scribe's word timings ([text, start, end]).
Resumable: clips already in the output are skipped. At most 4 requests in flight. Children are taken in a seeded
shuffle with each child's clips together, so a stop leaves whole children in every split.

Spend: every call is a line in the ledger (default <repo>/out/spend/scribe.jsonl, gitignored). The ElevenLabs balance
(GET /v1/user/subscription: character_limit - character_count) is read before starting and every 100 calls; the run
stops when fewer than 50,000 characters are left (Nani's reserve). After the first 200 calls it waits 3 minutes and
reads the balance again, to tell whether Scribe draws on the characters at all.

The key is read from apps/web/.env.local of the main checkout (or --env) inside this script and never printed.
Children's audio goes only to the speech-to-text call that checks it.

  uv run scripts/learner/scribe_batch.py --limit 5            # a 5-clip test
  uv run scripts/learner/scribe_batch.py --dry-run --data $DATA/fake
  nohup uv run scripts/learner/scribe_batch.py > $DATA/logs/scribe.log 2>&1 &
"""
from __future__ import annotations

import argparse
import csv
import json
import os
import random
import sys
import threading
import time
import urllib.error
import urllib.request
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
DATA_DEFAULT = os.environ.get("DATA", os.path.expanduser("~/code/tutor-nani-bharat-data"))
ENV_DEFAULT = os.path.expanduser("~/code/tutor-nani-bharat/apps/web/.env.local")
API = "https://api.elevenlabs.io"
MODEL = "scribe_v3"  # apps/web/lib/eleven.ts STT_MODEL
RESERVE = 52_500  # Nani's 50,000 reserve (TN-01) plus 2,500 for the gates (Coordinator, 30 Nov 13:00)
CHECK_EVERY = 100
SETTLE_AFTER = 200  # calls; then wait SETTLE_SEC and read the balance again
SETTLE_SEC = 180
SEED = 3


def now() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%S%z")


def read_key(env_path: str) -> str:
    v = os.environ.get("ELEVENLABS_API_KEY", "")
    if not v and Path(env_path).exists():
        for line in Path(env_path).read_text().splitlines():
            line = line.strip()
            if line.startswith("ELEVENLABS_API_KEY="):
                v = line.split("=", 1)[1]
    v = v.strip().strip('"').strip("'").strip()
    if not v or v.startswith("your-") or v.startswith("<"):
        sys.exit("ELEVENLABS_API_KEY not set")
    return v


class Ledger:
    def __init__(self, path: Path):
        self.path = path
        path.parent.mkdir(parents=True, exist_ok=True)
        self.lock = threading.Lock()

    def write(self, row: dict) -> None:
        with self.lock, self.path.open("a") as f:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")


class Out:
    def __init__(self, path: Path):
        self.path = path
        path.parent.mkdir(parents=True, exist_ok=True)
        self.lock = threading.Lock()
        self.done: set[str] = set()
        if path.exists():
            for line in path.read_text().splitlines():
                try:
                    self.done.add(json.loads(line)["clip_id"])
                except Exception:
                    pass

    def write(self, row: dict) -> None:
        with self.lock, self.path.open("a") as f:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
            self.done.add(row["clip_id"])


def multipart(fields: list[tuple[str, str]], file_field: str, filename: str, data: bytes, ctype: str) -> tuple[bytes, str]:
    b = uuid.uuid4().hex
    parts: list[bytes] = []
    for k, v in fields:
        parts.append(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
    parts.append(f'--{b}\r\nContent-Disposition: form-data; name="{file_field}"; filename="{filename}"\r\nContent-Type: {ctype}\r\n\r\n'.encode())
    parts.append(data)
    parts.append(f"\r\n--{b}--\r\n".encode())
    return b"".join(parts), f"multipart/form-data; boundary={b}"


def balance(key: str) -> dict:
    req = urllib.request.Request(f"{API}/v1/user/subscription", headers={"xi-api-key": key})
    with urllib.request.urlopen(req, timeout=20) as r:
        j = json.load(r)
    used, limit = int(j.get("character_count") or 0), int(j.get("character_limit") or 0)
    return {"used": used, "limit": limit, "left": limit - used}


class Stop(Exception):
    pass


def scribe(key: str, wav: Path, lang: str, keyterm: str | None) -> dict:
    fields = [("model_id", MODEL)]
    if lang:
        fields.append(("language_code", lang))
    if keyterm:
        fields.append(("keyterms", keyterm))
    fields.append(("tag_audio_events", "true"))
    body, ctype = multipart(fields, "file", "clip.wav", wav.read_bytes(), "audio/wav")
    req = urllib.request.Request(f"{API}/v1/speech-to-text", data=body, method="POST", headers={"xi-api-key": key, "Content-Type": ctype})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def keyterm_of(que_text: str) -> str:
    # Scribe keyterms: at most 50 characters and 5 words each (docs/LOOKUPS.md, 2026-11-28).
    t = " ".join(que_text.replace(".", " ").replace(",", " ").replace("?", " ").replace("!", " ").split())
    return " ".join(t.split()[:5])[:50]


def ordered(rows: list[dict]) -> list[list[dict]]:
    by: dict[str, list[dict]] = {}
    for r in rows:
        by.setdefault(r["child"], []).append(r)
    kids = sorted(by)
    random.Random(SEED).shuffle(kids)
    return [sorted(by[k], key=lambda r: r["clip_id"]) for k in kids]


def prioritised(sub: list[dict], outs: dict, mode: str) -> list[tuple[str, dict]]:
    """A credit-limited order (Coordinator, 30 Nov): 1. the test subset without keyterms on English W and S, 2. about 120
    misread English W and S test clips with the keyterm (the snap story), 3. the judge subset, 4. dev, 5. the rest."""
    flat = [r for kid in ordered(sub) for r in kid]  # whole children first within each tier
    ws = lambda r: r["lang"] == "en" and r["item"] in ("W", "S")
    plain_todo = lambda r: r["clip_id"] not in outs["plain"].done
    kt_todo = lambda r: r["clip_id"] not in outs["keyterm"].done
    tiers: list[tuple[str, dict]] = []
    want_plain, want_kt = mode in ("plain", "both"), mode in ("keyterm", "both")
    if want_plain:
        tiers += [("plain", r) for r in flat if r["split"] == "test" and ws(r) and plain_todo(r)]
    if want_kt:
        have = sum(1 for r in flat if r["split"] == "test" and ws(r) and r["is_correct"] == "0" and not kt_todo(r))
        tiers += [("keyterm", r) for r in flat if r["split"] == "test" and ws(r) and r["is_correct"] == "0" and kt_todo(r)][: max(0, 120 - have)]
    if want_plain:
        tiers += [("plain", r) for r in flat if r["split"] == "judge" and plain_todo(r)]
        tiers += [("plain", r) for r in flat if r["split"] == "dev" and plain_todo(r)]
        tiers += [("plain", r) for r in flat if r["split"] == "test" and not ws(r) and plain_todo(r)]
    if want_kt:
        seen = {r["clip_id"] for m, r in tiers if m == "keyterm"}
        tiers += [("keyterm", r) for r in flat if r["split"] == "test" and kt_todo(r) and r["clip_id"] not in seen]
    return tiers


def probe(a) -> None:
    """3 minutes with nothing in flight (does the balance still fall?), then one clip of about 10 s alone, read before and 60 s after."""
    key = read_key(a.env)
    led = Ledger(Path(a.ledger))
    b0 = balance(key)
    print(f"[probe] {now()} idle start: {b0['left']} left", flush=True)
    time.sleep(180)
    b1 = balance(key)
    print(f"[probe] {now()} idle end (180 s): {b1['left']} left; fell {b0['left'] - b1['left']}", flush=True)
    data = Path(a.data)
    rows = [r for r in csv.DictReader((data / "manifest" / "clips.csv").open()) if r.get("scribe_subset") == "1" and r["split"] in ("judge", "dev", "test")]
    done = Out(data / "runs" / "scribe.jsonl")
    r = min((r for r in rows if r["clip_id"] not in done.done), key=lambda r: abs(float(r["duration"] or 0) - 10))
    sec = float(r["duration"])
    b2 = balance(key)
    t0 = time.time()
    j = scribe(key, data / r["wav"], r["lang"], None)
    ms = round((time.time() - t0) * 1000)
    words = [[w.get("text", ""), w.get("start"), w.get("end")] for w in (j.get("words") or []) if w.get("type") == "word"]
    done.write({"clip_id": r["clip_id"], "text": (j.get("text") or "").strip(), "ms": ms, "lang": j.get("language_code"), "words": words})
    led.write({"at": now(), "kind": "call", "mode": "plain", "clip_id": r["clip_id"], "audioSec": sec, "ok": True, "ms": ms, "attempt": 1, "probe": True})
    time.sleep(60)
    b3 = balance(key)
    note = {"at": now(), "kind": "probe", "idleSec": 180, "idleFell": b0["left"] - b1["left"], "clipSec": sec,
            "before": b2["left"], "after60s": b3["left"], "clipDrew": b2["left"] - b3["left"]}
    led.write(note)
    print(f"[probe] {now()} one {sec:.1f} s clip: {b2['left']} before, {b3['left']} 60 s after; drew {b2['left'] - b3['left']}", flush=True)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", default=DATA_DEFAULT, help="the data folder (manifest/clips.csv, clips/, runs/)")
    ap.add_argument("--mode", choices=["plain", "keyterm", "both"], default="both")
    ap.add_argument("--limit", type=int, default=0, help="at most this many calls in all (0: no limit)")
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--ledger", default=str(REPO / "out" / "spend" / "scribe.jsonl"))
    ap.add_argument("--env", default=ENV_DEFAULT)
    ap.add_argument("--reserve", type=int, default=RESERVE)
    ap.add_argument("--dry-run", action="store_true", help="no API calls: echo que_text back (tests parsing, resume and the ledger)")
    ap.add_argument("--no-settle", action="store_true", help="skip the 3-minute wait after 200 calls")
    ap.add_argument("--balance", action="store_true", help="print the ElevenLabs balance and exit")
    ap.add_argument("--probe", action="store_true", help="does Scribe draw on the characters? 3 min idle, then one ~10 s clip alone")
    ap.add_argument("--priority", action="store_true", help="most valuable clips first (for a credit-limited run): test W/S plain, "
                    "~120 misread test W/S with the keyterm, judge, dev, then the rest")
    a = ap.parse_args()
    if a.balance:
        b = balance(read_key(a.env))
        print(f"[scribe] {now()} balance: {b['left']} characters left (used {b['used']} of {b['limit']})")
        return
    if a.probe:
        probe(a)
        return

    data = Path(a.data)
    rows = list(csv.DictReader((data / "manifest" / "clips.csv").open()))
    sub = [r for r in rows if r.get("scribe_subset") == "1" and r["split"] in ("judge", "dev", "test")]
    jobs: list[tuple[str, dict]] = []
    sfx = ".dryrun" if a.dry_run else ""  # a dry run never touches the real outputs or the real ledger
    outs = {"plain": Out(data / "runs" / f"scribe{sfx}.jsonl"), "keyterm": Out(data / "runs" / f"scribe-keyterm{sfx}.jsonl")}
    # One child at a time (seeded shuffle); a test child's keyterm pass follows his plain pass, so a stop for credit
    # leaves whole children in every split, each test child with both passes.
    if a.priority:
        jobs = prioritised(sub, outs, a.mode)
    else:
        for child_rows in ordered(sub):
            if a.mode in ("plain", "both"):
                jobs += [("plain", r) for r in child_rows if r["clip_id"] not in outs["plain"].done]
            if a.mode in ("keyterm", "both"):
                jobs += [("keyterm", r) for r in child_rows if r["split"] == "test" and r["clip_id"] not in outs["keyterm"].done]
    if a.limit:
        jobs = jobs[: a.limit]
    audio_left = sum(float(r["duration"] or 0) for _, r in jobs)
    print(f"[scribe] {now()} {len(sub)} clips in the subset; {len(jobs)} calls to make ({audio_left / 60:.1f} min of audio); "
          f"done already: plain {len(outs['plain'].done)}, keyterm {len(outs['keyterm'].done)}", flush=True)
    if not jobs:
        return

    ledger = Ledger(Path(a.ledger + sfx))
    key = "" if a.dry_run else read_key(a.env)
    read = (lambda: {"used": 0, "limit": 10**9, "left": 10**9}) if a.dry_run else (lambda: balance(key))

    b0 = read()
    ledger.write({"at": now(), "kind": "balance", "label": "start", **b0})
    print(f"[scribe] balance at start: {b0['left']} characters left (used {b0['used']} of {b0['limit']})", flush=True)
    if b0["left"] < a.reserve:
        sys.exit(f"[scribe] stop: {b0['left']} characters left, under the {a.reserve} reserve")

    stats = {"calls": 0, "ok": 0, "fail": 0, "audioSec": 0.0}
    fatal: list[str] = []

    def one(mode: str, r: dict) -> None:
        if fatal:
            return
        wav = data / r["wav"]
        sec = float(r["duration"] or 0)
        kt = keyterm_of(r["que_text"]) if mode == "keyterm" else None
        t0 = time.time()
        for attempt in range(1, 4):
            try:
                if a.dry_run:
                    j = {"text": r["que_text"], "language_code": r["lang"], "words": []}
                else:
                    j = scribe(key, wav, r["lang"], kt)
                ms = round((time.time() - t0) * 1000)
                words = [[w.get("text", ""), w.get("start"), w.get("end")] for w in (j.get("words") or []) if w.get("type") == "word"]
                outs[mode].write({"clip_id": r["clip_id"], "text": (j.get("text") or "").strip(), "ms": ms,
                                  "lang": j.get("language_code"), "words": words})
                ledger.write({"at": now(), "kind": "call", "mode": mode, "clip_id": r["clip_id"], "audioSec": sec, "ok": True, "ms": ms, "attempt": attempt})
                with lock:
                    stats["ok"] += 1
                    stats["audioSec"] += sec
                return
            except urllib.error.HTTPError as e:
                body = e.read()[:300].decode("utf8", "replace")
                ledger.write({"at": now(), "kind": "call", "mode": mode, "clip_id": r["clip_id"], "audioSec": sec, "ok": False, "status": e.code, "attempt": attempt})
                if e.code in (401, 402, 403) or "quota" in body.lower():
                    fatal.append(f"HTTP {e.code}: {body}")
                    return
                if e.code == 429 or e.code >= 500:
                    time.sleep(2 * attempt)
                    continue
                print(f"[scribe] {r['clip_id']} HTTP {e.code}: {body}", flush=True)
                break
            except Exception as e:  # network, timeout, a missing file
                ledger.write({"at": now(), "kind": "call", "mode": mode, "clip_id": r["clip_id"], "audioSec": sec, "ok": False, "error": str(e)[:200], "attempt": attempt})
                time.sleep(2 * attempt)
        with lock:
            stats["fail"] += 1

    lock = threading.Lock()
    b_settle = None
    t_start = time.time()
    with ThreadPoolExecutor(max_workers=min(4, a.workers)) as pool:
        for i in range(0, len(jobs), CHECK_EVERY):
            chunk = jobs[i : i + CHECK_EVERY]
            list(pool.map(lambda j: one(*j), chunk))
            stats["calls"] += len(chunk)
            if fatal:
                print(f"[scribe] stop: {fatal[0]}", flush=True)
                break
            b = read()
            ledger.write({"at": now(), "kind": "balance", "label": f"after {stats['calls']} calls", **b, "audioSec": round(stats["audioSec"], 1)})
            rate = stats["calls"] / max(1e-9, time.time() - t_start)
            print(f"[scribe] {now()} {stats['calls']}/{len(jobs)} calls (ok {stats['ok']}, failed {stats['fail']}), "
                  f"{stats['audioSec'] / 60:.1f} min of audio, {rate:.2f} calls/s; {b['left']} characters left", flush=True)
            if stats["calls"] >= SETTLE_AFTER and b_settle is None and not a.no_settle and not a.dry_run:
                print(f"[scribe] {SETTLE_AFTER} calls done: waiting {SETTLE_SEC} s, then reading the balance again", flush=True)
                time.sleep(SETTLE_SEC)
                b_settle = read()
                drew = b_settle["used"] - b0["used"]
                per_sec = drew / max(1e-9, stats["audioSec"])
                rest_sec = sum(float(r["duration"] or 0) for _, r in jobs[stats["calls"]:])
                note = {"at": now(), "kind": "settle", "calls": stats["calls"], "audioSec": round(stats["audioSec"], 1),
                        "usedBefore": b0["used"], "usedAfter": b_settle["used"], "drewCharacters": drew,
                        "charactersPerAudioSec": round(per_sec, 2), "projectedRest": round(per_sec * rest_sec),
                        "leftAfter": b_settle["left"], "drawsOnCharacters": drew > 0}
                ledger.write(note)
                print(f"[scribe] settle: Scribe {'DOES' if drew > 0 else 'does NOT'} draw on the characters: {drew} characters for "
                      f"{stats['audioSec'] / 60:.1f} min of audio; the rest ({rest_sec / 60:.0f} min) would take about "
                      f"{round(per_sec * rest_sec)}; {b_settle['left']} left", flush=True)
                b = b_settle
            # Characters drawn per call so far (billing may lag: the settle reading is the honest one). Stop when the
            # next chunk at that rate would take the balance under the reserve.
            per_call = max(0, b["used"] - b0["used"]) / max(1, stats["calls"])
            if b["left"] - per_call * CHECK_EVERY < a.reserve:
                print(f"[scribe] stop: {b['left']} characters left; the next {CHECK_EVERY} calls (about {round(per_call * CHECK_EVERY)}) "
                      f"would go under the {a.reserve} reserve", flush=True)
                break
    b1 = read()
    ledger.write({"at": now(), "kind": "balance", "label": "end", **b1, "calls": stats["calls"], "audioSec": round(stats["audioSec"], 1)})
    print(f"[scribe] {now()} done: {stats['ok']} ok, {stats['fail']} failed; characters used {b1['used'] - b0['used']} "
          f"(before {b0['left']} left, after {b1['left']} left)", flush=True)


if __name__ == "__main__":
    main()

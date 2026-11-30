# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = []
# ///
"""whisper.cpp (whisper-cli with Metal, ggml-small.bin fp16) on the Kid Bench clips (TN-03 §4.2).

Two modes:
  shipped   `-l en` / `-l hi` and whisper-cli's defaults otherwise (beam 5, best of 5,
            temperature fallback), `-nt` so no timestamps reach the text.
  prompted  the same plus `--prompt "<the item's que_text>"`, what a naive app would do.

Clips are grouped so one whisper-cli call handles many files (prompted: one call per
distinct prompt). ms per clip = (whisper-cli's total time - its model load time) / files.
--latency-sample N runs N clips one call each and records that call's total minus load.

    python3 scripts/learner/asr_cpp.py --mode shipped --split test --classes 1-3 --run cpp-small-test
    python3 scripts/learner/asr_cpp.py --mode prompted --split test --classes 1-3 --run cpp-small-prompted-test
    python3 scripts/learner/asr_cpp.py --mode shipped --split test --classes 1-3 --latency-sample 50 --run lat-cpp-small

Same JSONL as asr_hf.py ($DATA/runs/<run>.jsonl, {clip_id, text, ms, tokens, ...}), resumable.
Standard library only (it imports common.py, whose heavy imports are lazy).
"""
from __future__ import annotations

import argparse
import json
import os
import random
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common  # noqa: E402

CLI = shutil.which("whisper-cli") or "/opt/homebrew/bin/whisper-cli"
EOT = 50257  # ids below this are text tokens


def parse():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--mode", choices=["shipped", "prompted"], default="shipped")
    p.add_argument("--split", default="test")
    p.add_argument("--lang", default="all")
    p.add_argument("--items", default="all")
    p.add_argument("--classes", default="all", help="e.g. 1-3, 4-5 or all")
    p.add_argument("--limit", type=int)
    p.add_argument("--run", required=True)
    p.add_argument("--chunk", type=int, default=150, help="files per whisper-cli call")
    p.add_argument("--latency-sample", type=int, default=0, metavar="N")
    p.add_argument("--model", default="ggml-small")
    p.add_argument("--manifest")
    return p.parse_args()


def timings(stderr: str):
    def grab(name):
        m = re.search(rf"whisper_print_timings:\s+{name} time =\s+([\d.]+) ms", stderr)
        return float(m.group(1)) if m else None
    return grab("load"), grab("total")


def call(model, lang, prompt, rows, tmp: Path):
    """One whisper-cli call over `rows`; returns ({clip_id: (text, tokens)}, compute_ms, wall_ms)."""
    shutil.rmtree(tmp, ignore_errors=True)
    tmp.mkdir(parents=True)
    files = []
    for r in rows:
        link = tmp / f"{r['clip_id']}.wav"
        os.symlink(r["wav_path"], link)
        files.append(str(link))
    cmd = [CLI, "-m", model, "-l", lang, "-nt", "-ojf"]  # not -np: it hides whisper_print_timings
    if prompt is not None:
        cmd += ["--prompt", prompt]
    t0 = time.time()
    p = subprocess.run(cmd + files, capture_output=True, text=True)
    wall = (time.time() - t0) * 1000
    load, total = timings(p.stderr)
    if total is None:
        common.log("whisper-cli printed no timings; ms falls back to wall time including the model load")
    compute = (total - (load or 0)) if total is not None else wall
    out = {}
    for r in rows:
        j = tmp / f"{r['clip_id']}.wav.json"
        if not j.exists():
            continue
        d = json.loads(j.read_text(encoding="utf-8", errors="replace"))
        segs = d.get("transcription", [])
        text = "".join(s.get("text", "") for s in segs).strip()
        toks = sum(1 for s in segs for t in s.get("tokens", []) if t.get("id", EOT) < EOT)
        out[r["clip_id"]] = (text, toks)
    shutil.rmtree(tmp, ignore_errors=True)
    if p.returncode != 0:
        common.log(f"whisper-cli exit {p.returncode}: {p.stderr.strip().splitlines()[-1:] if p.stderr else ''}")
    return out, compute, wall


def main():
    a = parse()
    common.check_disk()
    model = common.ggml_path(a.model)
    rows = common.load_manifest(a.manifest, splits=a.split, langs=a.lang, items=a.items, classes=a.classes)
    if a.limit:
        rows = rows[: a.limit]
    run = common.JsonlRun(a.run)
    tmp = common.DATA / "tmp" / f"cpp-{a.run}"
    common.log(f"{a.run}: whisper.cpp {a.mode} {Path(model).name}, {len(rows)} clips selected, {len(run.done)} done")

    if a.latency_sample:
        sample = random.Random(0).sample(rows, min(a.latency_sample, len(rows)))  # the same picks as asr_hf.py
        call(model, sample[0]["lang"], None, sample[:1], tmp)  # warm-up (Metal shaders), not written
        for r in sample:
            if r["clip_id"] in run.done:
                continue
            res, compute, wall = call(model, r["lang"], r["que_text"] if a.mode == "prompted" else None, [r], tmp)
            text, toks = res.get(r["clip_id"], ("", 0))
            run.write({"clip_id": r["clip_id"], "text": text, "ms": round(compute, 1), "ms_wall": round(wall, 1),
                       "tokens": toks, "split": r["split"], "lang": r["lang"], "latency": 1,
                       "duration": r["duration"], "mode": a.mode})
        run.close()
        common.log(f"{a.run}: latency sample of {len(sample)} -> {run.path}")
        return

    todo = [r for r in rows if r["clip_id"] not in run.done]
    groups = {}
    for r in todo:
        key = (r["lang"], r["que_text"] if a.mode == "prompted" else None)
        groups.setdefault(key, []).append(r)
    t_start, done, missing = time.time(), 0, 0
    for (lang, prompt), group in sorted(groups.items(), key=lambda kv: (kv[0][0], kv[0][1] or "")):
        for i in range(0, len(group), a.chunk):
            chunk = group[i: i + a.chunk]
            res, compute, _ = call(model, lang, prompt, chunk, tmp)
            ms = compute / max(1, len(chunk))
            for r in chunk:
                if r["clip_id"] not in res:
                    missing += 1
                    continue
                text, toks = res[r["clip_id"]]
                run.write({"clip_id": r["clip_id"], "text": text, "ms": round(ms, 1), "tokens": toks,
                           "split": r["split"], "lang": lang, "mode": a.mode})
            done += len(chunk)
            rate = done / max(1e-6, time.time() - t_start)
            common.log(f"{a.run}: {done}/{len(todo)} clips, {rate:.1f} clips/s, "
                       f"eta {(len(todo) - done) / max(rate, 1e-6) / 60:.1f} min")
    run.close()
    common.log(f"{a.run}: done, {done - missing} written, {missing} without output (rerun to retry) -> {run.path}")


if __name__ == "__main__":
    main()

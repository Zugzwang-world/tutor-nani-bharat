# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["torch==2.14.1", "transformers==5.18.0", "peft==0.22.0", "soundfile==0.14.0", "numpy==2.5.5"]
# ///
"""Batched greedy Whisper inference with transformers on MPS (Kid Bench, TN-03 §4.2).

The same decoding for every model (common.greedy_batch): greedy, no prompt, no
timestamps, task transcribe, the language token per item. That makes base whisper-small
and whisper-small + the Kid ASR adapter the fair H1 comparison.

    uv run scripts/learner/asr_hf.py --model small --split test --classes 1-3 --run hf-small-test
    uv run scripts/learner/asr_hf.py --model small --adapter $DATA/models/kid/small/best \\
        --split judge,dev,test --features --run kid-small-test
    uv run scripts/learner/asr_hf.py --model vaani --lang hi --split test --run vaani-small-test
    uv run scripts/learner/asr_hf.py --model small --split test --latency-sample 50 --run lat-hf-small

Writes $DATA/runs/<run>.jsonl, one row per clip {clip_id, text, ms, tokens, ...}, where
ms is the clip's share of its batch's wall time; reruns skip clip_ids already written.
--latency-sample N times N clips one at a time instead (the honest per-clip latency).
--features adds the teacher-forced log-likelihood of que_text and of the free decode.
"""
from __future__ import annotations

import argparse
import random
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common  # noqa: E402  (sets HF_HOME before transformers loads)


def parse():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--model", default="small", help="small | base | vaani | a Hugging Face repo id")
    p.add_argument("--adapter", help="a LoRA adapter folder (the Kid ASR head)")
    p.add_argument("--split", default="test", help="comma list: test,dev,judge,...")
    p.add_argument("--lang", default="all", help="en, hi or all")
    p.add_argument("--items", default="all", help="comma list of CL,SL,W,S,L,WD or all")
    p.add_argument("--classes", default="all", help="e.g. 1-3, 4-5 or all")
    p.add_argument("--limit", type=int, help="at most this many clips (after filters)")
    p.add_argument("--run", required=True, help="run name: $DATA/runs/<run>.jsonl")
    p.add_argument("--batch", type=int, default=24)
    p.add_argument("--dtype", default="fp16", choices=list(common.DTYPES))
    p.add_argument("--max-new-tokens", type=int, default=96)
    p.add_argument("--latency-sample", type=int, default=0, metavar="N")
    p.add_argument("--features", action="store_true", help="add log-likelihood features (judge, C3)")
    p.add_argument("--manifest", help="default $DATA/manifest/clips.csv")
    return p.parse_args()


def main():
    a = parse()
    common.check_disk()
    rows = common.load_manifest(a.manifest, splits=a.split, langs=a.lang, items=a.items, classes=a.classes)
    if a.model == "vaani":
        rows = [r for r in rows if r["lang"] == "hi"]  # Vaani is a Hindi model
    if a.limit:
        rows = rows[: a.limit]
    run = common.JsonlRun(a.run)
    import torch
    model, processor, dev = common.load_asr(a.model, a.adapter, a.dtype)
    dtype = getattr(torch, common.DTYPES[a.dtype])
    common.log(f"{a.run}: model {a.model}{' + ' + a.adapter if a.adapter else ''} on {dev} {a.dtype}, "
               f"{len(rows)} clips selected, {len(run.done)} already done, norm {common.NORM_SOURCE}")

    if a.latency_sample:
        latency(a, rows, run, model, processor, dev, dtype)
        return

    todo = [r for r in rows if r["clip_id"] not in run.done]
    todo.sort(key=lambda r: (r["lang"], r["duration"]))
    t_start, done = time.time(), 0
    for lang in ("en", "hi"):
        group = [r for r in todo if r["lang"] == lang]
        for i in range(0, len(group), a.batch):
            batch = group[i: i + a.batch]
            t0 = time.time()
            wavs = [common.load_wav(r["wav_path"]) for r in batch]
            feats = common.features(processor, wavs, dev, dtype)
            texts, ids = common.greedy_batch(model, processor, feats, lang, a.max_new_tokens)
            common.sync(dev)
            ms = (time.time() - t0) * 1000 / len(batch)
            feats_ll = (common.ll_features(model, processor, feats, lang, [r["que_text"] for r in batch], ids)
                        if a.features else [{}] * len(batch))
            for r, text, tid, f in zip(batch, texts, ids, feats_ll):
                run.write({"clip_id": r["clip_id"], "text": text, "ms": round(ms, 1), "tokens": len(tid),
                           "split": r["split"], "lang": lang, **f})
            done += len(batch)
            if (i // a.batch) % 10 == 0:
                rate = done / max(1e-6, time.time() - t_start)
                common.log(f"{a.run}: {done}/{len(todo)} clips, {rate:.1f} clips/s, "
                           f"eta {(len(todo) - done) / max(rate, 1e-6) / 60:.1f} min")
    run.close()
    common.log(f"{a.run}: done, {done} new clips in {time.time() - t_start:.0f} s -> {run.path}")


def latency(a, rows, run, model, processor, dev, dtype):
    """N clips one at a time, each timed end to end (read, features, decode)."""
    rng = random.Random(0)
    sample = rng.sample(rows, min(a.latency_sample, len(rows)))
    for r in sample[:2]:  # warm-up, not written
        common.greedy_batch(model, processor, common.features(processor, [common.load_wav(r["wav_path"])], dev, dtype),
                            r["lang"], a.max_new_tokens)
    for r in sample:
        if r["clip_id"] in run.done:
            continue
        common.sync(dev)
        t0 = time.time()
        feats = common.features(processor, [common.load_wav(r["wav_path"])], dev, dtype)
        texts, ids = common.greedy_batch(model, processor, feats, r["lang"], a.max_new_tokens)
        common.sync(dev)
        run.write({"clip_id": r["clip_id"], "text": texts[0], "ms": round((time.time() - t0) * 1000, 1),
                   "tokens": len(ids[0]), "split": r["split"], "lang": r["lang"], "latency": 1,
                   "duration": r["duration"]})
    run.close()
    common.log(f"{a.run}: latency sample of {len(sample)} -> {run.path}")


if __name__ == "__main__":
    main()

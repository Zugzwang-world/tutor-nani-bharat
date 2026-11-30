# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = []
# ///
"""A synthetic fixture for the bench stages: a manifest with no audio and made-up system
outputs, so bench.py, judge.py, replay.py and kid_card.py can be run end to end before the
real runs exist. The numbers mean nothing and never reach content/ (bench_common refuses).

    uv run scripts/learner/bench_fixture.py                    # -> $DATA/fake-bench/
    uv run scripts/learner/run.py bench judge replay card --manifest $DATA/fake-bench/manifest/clips.csv
"""
from __future__ import annotations

import argparse
import csv
import json
import os
import random
from pathlib import Path

DATA = Path(os.environ.get("LEARNER_DATA") or str(Path.home() / "code" / "tutor-nani-bharat-data"))

EN = {
    "CL": list("ABCDEFGHIJKLMNOPQRSTUVWXYZ"),
    "SL": list("abcdefghijklmnopqrstuvwxyz"),
    "W": ["sun", "cat", "man", "red", "fan", "cow", "big", "boy", "hot", "rat", "pen", "cup", "hen", "bus", "dog"],
    "S": ["Where is your house?", "I like to play.", "I have a big house.", "This is a red ball.", "The sun is hot."],
}
HI = {"L": list("कखगमरतन"), "WD": ["नानी", "पीला", "हीरा", "किला", "गाना", "ताला", "रोटी", "मोती"]}
HELD = {"k", "z", "big", "hot", "I have a big house.", "ग", "रोटी"}
MIS = {"CL": 0.12, "SL": 0.08, "W": 0.25, "S": 0.23, "L": 0.12, "WD": 0.2}
COLS = ["clip_id", "child", "class", "region", "lang", "item", "que_id", "que_text", "is_correct", "split",
        "prompt_heldout", "duration", "wav", "scribe_subset", "flow_sample"]


def misread(t, item, rng):
    if item in ("CL", "SL"):
        return rng.choice([x for x in EN[item] if x != t])
    if item == "L":
        return rng.choice([x for x in HI["L"] if x != t])
    if item == "S":
        w = t.split()
        return " ".join(w[:-1]) if len(w) > 2 else t + " no"
    if item == "WD":
        return t[:-1] + "ा" if not t.endswith("ा") else t[:-1]
    vowels = "aeiou"
    for i, ch in enumerate(t):
        if ch in vowels:
            return t[:i] + rng.choice([v for v in vowels if v != ch]) + t[i + 1:]
    return t + "a"


def noise(t, item, rng):
    names = {"a": "ay", "b": "bee", "m": "em", "h": "edge", "z": "dad"}
    if item in ("CL", "SL"):
        return rng.choice([names.get(t.lower(), t), t + ".", "Hey", t.lower() + " " + t.lower()])
    return misread(t, item, rng)


def system_text(sysid, t, said, correct, item, lang, rng):
    p = {  # (right on correct, snap on misread, hears the misread)
        "hf-small": (0.55, 0.20, 0.55), "cpp-small": (0.6, 0.22, 0.5), "cpp-small-prompted": (0.8, 0.55, 0.3),
        "scribe": (0.7, 0.25, 0.6), "scribe-keyterm": (0.85, 0.6, 0.3), "kid-small": (0.8, 0.3, 0.55),
        "vaani-small": (0.6, 0.2, 0.6), "wispr-flow": (0.85, 0.65, 0.25),
    }[sysid]
    u = rng.random()
    if correct:
        out = t if u < p[0] else noise(t, item, rng)
    else:
        out = t if u < p[1] else (said if u < p[1] + p[2] else noise(said, item, rng))
    if lang == "hi" and sysid not in ("vaani-small",) and rng.random() < 0.4:
        out = "Nani" if out == "नानी" else out
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=str(DATA / "fake-bench"))
    ap.add_argument("--children", type=int, default=240)
    ap.add_argument("--seed", type=int, default=11)
    a = ap.parse_args()
    rng = random.Random(a.seed)
    root = Path(a.root)
    (root / "manifest").mkdir(parents=True, exist_ok=True)
    (root / "runs").mkdir(parents=True, exist_ok=True)
    rows = []
    for c in range(1, a.children + 1):
        kid = f"k-{9000 + c}"
        cls = rng.choice([1, 2, 3, 1, 2, 3, 4, 5])
        u = rng.random()
        if cls >= 4:
            split = "test" if u < 0.2 else "extra"
        else:
            split = "asr" if u < 0.56 else "judge" if u < 0.70 else "dev" if u < 0.80 else "test"
        n = 0
        for lang, items in (("en", EN), ("hi", HI)):
            for item, prompts in items.items():
                for t in rng.sample(prompts, min(len(prompts), 3 if item in ("CL", "SL") else 2)):
                    n += 1
                    ok = 0 if rng.random() < MIS[item] * (1.4 if cls == 1 else 1.0) else 1
                    dur = round({"CL": 2.3, "SL": 2.1, "W": 3.2, "S": 5.7, "L": 2.2, "WD": 3.0}[item] * rng.uniform(0.5, 1.6), 3)
                    rows.append({"clip_id": f"{kid}-{n:03d}", "child": kid, "class": cls, "region": rng.choice(["RJ", "UP"]),
                                 "lang": lang, "item": item, "que_id": f"HI_S1_{item}_{n}", "que_text": t, "is_correct": ok,
                                 "split": split, "prompt_heldout": int(t in HELD or t.lower() in HELD), "duration": dur,
                                 "wav": f"clips/{kid}/{kid}-{n:03d}.wav", "scribe_subset": 0, "flow_sample": 0})
    test13 = [r for r in rows if r["split"] == "test" and r["class"] <= 3]
    for lang, items in (("en", EN), ("hi", HI)):
        for item in items:
            cell = [r for r in test13 if r["lang"] == lang and r["item"] == item]
            mis = [r for r in cell if not r["is_correct"]][:12]
            cor = [r for r in cell if r["is_correct"]][: len(mis)]
            for r in mis + cor:
                r["scribe_subset"] = 1
    en_test = [r for r in test13 if r["lang"] == "en"]
    rng.shuffle(en_test)
    for r in [x for x in en_test if x["is_correct"]][:25] + [x for x in en_test if not x["is_correct"]][:25]:
        r["flow_sample"] = 1
    with open(root / "manifest" / "clips.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=COLS)
        w.writeheader()
        w.writerows(rows)
    (root / "manifest" / "READY").write_text("fixture\n")

    said = {r["clip_id"]: (r["que_text"] if r["is_correct"] else misread(r["que_text"], r["item"], rng)) for r in rows}
    outs = {}
    for sysid, splits, subset in (("hf-small", {"test", "dev"}, None), ("cpp-small", {"test"}, None),
                                  ("cpp-small-prompted", {"test"}, None), ("vaani-small", {"test"}, None),
                                  ("scribe", {"test", "judge", "dev"}, "scribe_subset"),
                                  ("scribe-keyterm", {"test"}, "scribe_subset"),
                                  ("kid-small", {"judge", "dev", "test"}, None), ("wispr-flow", {"test"}, "flow_sample")):
        name = {"scribe": "scribe", "scribe-keyterm": "scribe-keyterm", "wispr-flow": "wispr-flow"}.get(sysid, sysid + "-test")
        lines = []
        for r in rows:
            if r["split"] not in splits or (subset and not r[subset] and r["split"] == "test"):
                continue
            if sysid == "vaani-small" and r["lang"] != "hi":
                continue
            if sysid == "cpp-small" and r["class"] > 3:  # as the real queue does: class 1-3 test only
                continue
            if sysid.startswith("scribe") and r["split"] != "test" and rng.random() < 0.7:
                continue
            text = system_text(sysid, r["que_text"], said[r["clip_id"]], r["is_correct"], r["item"], r["lang"], rng)
            if sysid == "hf-small" and rng.random() < 0.01:
                text = "Go, go away honey. Go away and go to the market now please."
            row = {"clip_id": r["clip_id"], "text": text, "ms": round(rng.uniform(80, 400), 1), "tokens": 3,
                   "split": r["split"], "lang": r["lang"]}
            if sysid == "kid-small":
                ok = r["is_correct"]
                t = rng.gauss(-0.35, 0.25) if ok else rng.gauss(-1.4, 0.7)
                d = rng.gauss(-0.25, 0.15)
                nt = max(1, len(r["que_text"]) // 3)
                row.update({"ll_tgt_mean": round(t, 4), "ll_tgt_sum": round(t * nt, 4), "n_tgt": nt,
                            "ll_dec_mean": round(d, 4), "ll_dec_sum": round(d * nt, 4), "n_dec": nt,
                            "ll_diff_mean": round(t - d, 4), "ll_diff_sum": round((t - d) * nt, 4)})
            lines.append(row)
        outs[name] = lines
    outs["lat-hf-small"] = [dict(x, latency=1, ms=round(rng.uniform(150, 450), 1)) for x in outs["hf-small-test"][:40]]
    outs["lat-kid-small"] = [dict(x, latency=1, ms=round(rng.uniform(150, 450), 1)) for x in outs["kid-small-test"][:40]]
    for name, lines in outs.items():
        with open(root / "runs" / f"{name}.jsonl", "w", encoding="utf-8") as f:
            for x in lines:
                f.write(json.dumps(x, ensure_ascii=False) + "\n")
    kid = root / "models" / "kid"
    (kid / "small" / "best").mkdir(parents=True, exist_ok=True)
    with open(kid / "small-train.csv", "w", newline="") as f:  # L1a's CSV_COLS (train_kid.py)
        w = csv.writer(f)
        w.writerow(["time", "step", "epoch", "clips_seen", "loss", "lr", "sec_per_step", "scale", "dev_cer", "dev_em",
                    "dev_cer_seen", "dev_cer_unseen", "dev_cer_en", "dev_cer_hi", "dev_n", "eval_s", "note"])
        for s in range(0, 1001, 100):
            w.writerow([f"2026-11-30 14:{s // 50:02d}:00", s, round(s / 400, 2), s * 16, round(2.0 / (1 + s / 200), 3), 5e-4,
                        0.9, "", round(0.5 - s / 4000 + (0.05 if s > 800 else 0), 4), "", "", "", "", "", 300, 60, ""])
    (kid / "small" / "best" / "adapter_config.json").write_text(json.dumps(
        {"r": 32, "lora_alpha": 64, "lora_dropout": 0.05, "target_modules": ["q_proj", "k_proj", "v_proj", "out_proj"],
         "base_model_name_or_path": "openai/whisper-small"}))
    (kid / "small" / "best" / "state.json").write_text(json.dumps({"step": 800, "train_clips": 1057, "splits": ["asr"]}))
    (kid / "timing.jsonl").write_text(json.dumps({"model": "small", "sec_per_step": 0.9, "lora_params": 3538944}) + "\n")
    print(f"fixture: {len(rows)} clips, {a.children} children -> {root}")


if __name__ == "__main__":
    main()

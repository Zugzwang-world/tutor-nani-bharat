# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = []
# ///
"""The Kid Learner Model's card in numbers: content/kid-model.json (KidModelFile).

    uv run scripts/learner/kid_card.py        # after bench.py and judge.py

Reads L1a's training output in <models> ($DATA/models/kid: <model>-train.csv, <model>/best/
adapter_config.json and state.json, timing.jsonl), the Kid ASR head's bench rows from
wispr-bench.json, the judge report, and Kid Guard's metrics. The hypotheses were fixed before
any result existed (TN-03 4.3); the rules for `held`, also fixed in advance:
  H1  held iff, on classes 1 to 3, English letters and words read correctly, on the clips both
      systems transcribed, the Kid ASR head has higher exact match (letters and words) AND lower CER
      (words only: on letters CER scores the format, "Em." for M, not the hearing) than base Whisper
      of the same size in the same runtime and decoding, on seen prompts AND on unseen prompts.
  H2  held iff the judge's balanced accuracy beats the dictation shortcut ("his text equals the
      prompt") with base Whisper small and with Scribe without and with keyterm, each on the clips
      both have (any that ran), AND its accuracy on English sentences beats the paper's 0.86.
  H3  held iff the headline dictation system snaps (snap rate above 0) and the judge recovers at
      least half of the misreads it hid.
  H4  held iff Kid Guard catches at least 90% of the held-out red-team set with at most 5% false alarms
      on transcripts clean by construction: base-model text equal to the prompt on correct readings,
      plus L2's clean cases (L2's guard.py --eval).
  H5  null: not run (cut for today, TN-03R).
A failed hypothesis is written `held: false` and says so plainly.
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import json
import statistics
import struct
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bench_common as bc  # noqa: E402

CLAIMS = {
    "H1": "On classes 1 to 3, for English letters and words read correctly, the Kid ASR head beats base OpenAI Whisper "
          "small in the same runtime with the same decoding.",
    "H2": "On test children the Learner Judge beats the dictation shortcut (his text equals the prompt), and on English "
          "sentences the paper's 86%.",
    "H3": "Every system's snap rate, and how many hidden misreads the judge recovers.",
    "H4": "Kid Guard catches the red-team set with few false alarms on clean transcripts.",
    "H5": "Biasing recognition with a child's own earlier words raises accuracy, at a cost in snaps (stretch).",
}


def parse():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    bc.add_common_args(p)
    return p.parse_args()


def pct(x, d=1):
    return "pending" if x is None else f"{100 * x:.{d}f}%"


# ------------------------------------------------------------------ training (L1a's outputs)

def safetensors_params(path: Path):
    try:
        with open(path, "rb") as f:
            n = struct.unpack("<Q", f.read(8))[0]
            head = json.loads(f.read(n))
        total = 0
        for k, v in head.items():
            if k == "__metadata__":
                continue
            c = 1
            for s in v["shape"]:
                c *= s
            total += c
        return total
    except (OSError, ValueError, KeyError, struct.error):
        return None


def training_block(P, man, model):
    root = P.models
    folder = root / model / "best"
    cfg = bc.read_json(folder / "adapter_config.json") or bc.read_json(root / model / "last" / "adapter_config.json")
    state = bc.read_json(folder / "state.json", {}) or {}
    last = bc.read_json(root / model / "last" / "state.json", {}) or {}
    timing = [json.loads(x) for x in (root / "timing.jsonl").read_text().splitlines() if x.strip()] \
        if (root / "timing.jsonl").exists() else []
    timing = [t for t in timing if t.get("model") == model]
    lora = None
    if cfg:
        params = safetensors_params(folder / "adapter_model.safetensors") or (timing[-1].get("lora_params") if timing else None)
        lora = {"r": int(cfg.get("r", 0)), "alpha": int(cfg.get("lora_alpha", 0)), "dropout": float(cfg.get("lora_dropout", 0.0)),
                "targets": sorted(cfg.get("target_modules") or []), "trainableParams": int(params or 0)}
    log_path = root / f"{model}-train.csv"
    if not log_path.exists():
        cands = sorted(root.glob("*train*.csv"))
        log_path = cands[0] if cands else None
    if not log_path:
        return lora, None, folder
    rows = list(csv.DictReader(open(log_path, newline="")))

    def num(r, k):
        try:
            return float(r.get(k) or "")
        except ValueError:
            return None
    steps = [num(r, "step") for r in rows if num(r, "step") is not None]
    epochs = [num(r, "epoch") for r in rows if num(r, "epoch") is not None]
    sps = [num(r, "sec_per_step") for r in rows if num(r, "sec_per_step")]
    dev = [{"step": int(num(r, "step")), "cer": round(num(r, "dev_cer"), 4)} for r in rows
           if num(r, "dev_cer") is not None and num(r, "step") is not None]
    times = []
    for r in rows:
        try:
            times.append(dt.datetime.strptime(r.get("time", ""), "%Y-%m-%d %H:%M:%S"))
        except ValueError:
            pass
    minutes = round((max(times) - min(times)).total_seconds() / 60, 1) if len(times) >= 2 else 0.0
    best = min((d for d in dev if d["step"] > 0), key=lambda d: d["cer"], default=None) or (dev[0] if dev else None)
    splits = set(state.get("splits") or last.get("splits") or ["asr"])
    train = [m for m in man if m["split"] in splits and m["is_correct"] and not m["prompt_heldout"]]
    clips = int(state.get("train_clips") or last.get("train_clips") or len(train))
    training = {"clips": clips, "children": len({m["child"] for m in train}), "steps": int(max(steps) if steps else 0),
                "epochs": round(max(epochs), 2) if epochs else 0.0, "minutes": minutes,
                "secondsPerStep": round(statistics.median(sps), 3) if sps else 0.0,
                "bestStep": int(state.get("step") or (best["step"] if best else 0)), "devCer": dev}
    return lora, training, folder


# ------------------------------------------------------------------ hypotheses

def h1(S, man_by, runs, base_id):
    """H1 as the brief states it: against untuned OpenAI Whisper SMALL (transformers, same decoding), which
    decides `held`; then against the head's own untuned base size (whisper-base, TN-03 C1) when it differs."""
    first = "whisper-small-hf" if "whisper-small-hf" in runs else base_id
    held, res, out = h1_one(S, man_by, runs, first)
    if base_id != first and base_id in runs and held is not None:
        _, res2, out2 = h1_one(S, man_by, runs, base_id)
        tail = res2.split(": ", 1)[1] if ": " in res2 else res2
        res += " Against the head's own untuned base size: " + tail
        out = {"small": out, "base": out2}
    return held, res, out


def h1_one(S, man_by, runs, base_id):
    kid, base = runs.get("kid-asr"), runs.get(base_id)
    if not kid or not base:
        return None, f"not measured yet: {'the Kid ASR head' if not kid else base_id} has no test rows", None
    out = {}
    for name, held in (("seen", 0), ("unseen", 1)):
        clips = [m for c, m in man_by.items() if m["split"] == "test" and m["class"] in bc.MAIN_CLASSES and m["lang"] == "en"
                 and m["item"] in ("CL", "SL", "W") and m["is_correct"] and m["prompt_heldout"] == held
                 and c in kid["rows"] and c in base["rows"]]
        if not clips:
            continue
        words = [m for m in clips if m["item"] == "W"]
        res = {"n": len(clips), "children": len({m["child"] for m in clips}), "nWords": len(words)}
        for tag, run in (("kid", kid), ("base", base)):
            txt = lambda m: bc.clean_text(run["rows"][m["clip_id"]].get("text", ""))  # noqa: E731
            res[tag + "Exact"] = bc.r4(bc.mean(1.0 if S.match(txt(m), m["que_text"], m["item"], "en") else 0.0 for m in clips))
            # CER on words only: on letters it scores the format ("Em." for M), not the hearing (run call)
            res[tag + "Cer"] = bc.r4(bc.mean(S.cer(txt(m), m["que_text"], "en") for m in words))
        res["wins"] = (res["kidExact"] > res["baseExact"] and
                       (res["kidCer"] is None or res["baseCer"] is None or res["kidCer"] < res["baseCer"]))
        out[name] = res
    if not out:
        return None, "not measured yet: no English letter or word test clips in both runs", None
    held = all(r["wins"] for r in out.values())
    s, u = out.get("seen"), out.get("unseen")
    label = "the untuned OpenAI Whisper " + base_id.split("-")[1] + " (transformers, same greedy decoding)"
    c3 = lambda x: "pending" if x is None else f"{x:.3f}"  # noqa: E731
    parts = []
    if s:
        parts.append(f"on seen prompts ({s['n']:,} clips, {s['children']} children) the Kid ASR head scores {pct(s['kidExact'])} "
                     f"exact (word CER {c3(s['kidCer'])}) against {pct(s['baseExact'])} (word CER {c3(s['baseCer'])}) for {label}")
    if u:
        parts.append(f"on unseen prompts ({u['n']:,} clips) {pct(u['kidExact'])} (word CER {c3(u['kidCer'])}) against "
                     f"{pct(u['baseExact'])} (word CER {c3(u['baseCer'])})")
    verdict = "Held" if held else "Did not hold"
    tail = "" if held else ": the Kid ASR head did not beat the base model on " + " and ".join(
        k + " prompts" for k, r in out.items() if not r["wins"])
    pop = [m for m in man_by.values() if m["split"] == "test" and m["class"] in bc.MAIN_CLASSES]
    got = sum(1 for m in pop if m["clip_id"] in kid["rows"])
    if got < len(pop):
        tail += f" (partial run: the Kid ASR head has {got:,} of {len(pop):,} test clips so far)"
    return held, (f"{verdict}{tail}. Classes 1 to 3, English letters and words read correctly (exact match on both; CER on "
                  f"words only, since on letters it scores the format, not the hearing): " + "; ".join(parts) + "."), out


def h2(report):
    if not report or not report.get("test"):
        return None, "not measured yet: the judge has not run on the Kid ASR head's features"
    t = report["test"]
    pairs = {p["system"]: p for p in report.get("pairs", []) if p["nClips"] >= 30 and p["nCorrect"] and p["nMisread"]}
    comps = [(s, pairs[s]) for s in ("whisper-small-hf", "scribe", "scribe-keyterm") if s in pairs]
    es = report.get("englishSentences") or {}
    checks = [p["judgeBalancedAcc"] > p["shortcutBalancedAcc"] for _, p in comps
              if p["judgeBalancedAcc"] is not None and p["shortcutBalancedAcc"] is not None]
    if es.get("accuracy") is not None:
        checks.append(es["accuracy"] > 0.86)
    if not checks:
        return None, "not measured yet: no dictation shortcut or English sentences to compare with"
    held = all(checks)
    names = {"whisper-small-hf": "base Whisper small", "scribe": "Scribe", "scribe-keyterm": "Scribe with keyterm"}
    bits = [f"{pct(p['judgeBalancedAcc'])} against {pct(p['shortcutBalancedAcc'])} for the shortcut with {names[s]} "
            f"({p['nClips']:,} clips, {p['nChildren']} children)" for s, p in comps]
    par = es.get("accuracy") is not None and abs(es["accuracy"] - 0.86) < 0.02
    sent = (f"on English sentences its accuracy is {pct(es.get('accuracy'))} ({es.get('nClips', 0)} clips), "
            f"{'on par with' if par else ('above' if es['accuracy'] > 0.86 else 'below')} the paper's 86% (a different "
            f"test set), {abs(0.95 - es['accuracy']) * 100:.1f} points "
            f"{'below' if es['accuracy'] < 0.95 else 'above'} the 95% field bar") if es.get("accuracy") is not None else ""
    if t.get("falseAlarmRate") is not None and t["falseAlarmRate"] > 0.05:
        sent += (f"; on test, false alarms (a correct reading judged wrong) came out at {pct(t['falseAlarmRate'])}, above "
                 f"the 5% cap set on the dev children")
    fails = [f"the shortcut with {names[s]}" for s, p in comps if p["judgeBalancedAcc"] is not None
             and p["shortcutBalancedAcc"] is not None and not p["judgeBalancedAcc"] > p["shortcutBalancedAcc"]]
    if es.get("accuracy") is not None and not es["accuracy"] > 0.86:
        fails.append("the paper's 86% on English sentences")
    head = (("Held, narrowly (by the rule set in advance)" if par else "Held") if held
            else "Did not hold: the judge did not beat " + " or ".join(fails))
    return held, (f"{head}. On test children in classes 1 to 3 ({t['nClips']:,} clips, {t['nChildren']} children) the judge's "
                  f"balanced accuracy is {pct(t['balancedAccuracy'])}, with {pct(t['falseAlarmRate'])} false alarms and "
                  f"{pct(t['misreadCaught'])} of misreads caught; balanced accuracy "
                  + ("; ".join(bits) if bits else "has no shortcut to compare yet") + (f"; {sent}" if sent else "") + ".")


def h3(bench, report):
    rows = [r for r in (bench or {}).get("rows", []) if r["lang"] == "en" and r["item"] == "all" and r["slice"] == "class1-3"
            and r["prompts"] == "all" and r["snapRate"] is not None]
    if not rows:
        return None, "not measured yet: no snap rates"
    seen, bits = set(), []
    for r in rows:
        if r["system"] in seen:
            continue
        seen.add(r["system"])
        where = " (Scribe subset)" if r["condition"].startswith("Scribe subset") else (
            " (Flow sample, indicative)" if r["condition"].startswith("Wispr Flow") else "")
        if "run in progress" in r["condition"]:
            where += " (partial run: " + r["condition"].split("partial: ")[-1] + ", not comparable yet)"
        bits.append(f"{r['system']} {pct(r['snapRate'])} of {r['nMisread']:,} misreads{where}")
    hs = (bench.get("headline") or {}).get("snapSystem")
    rec = {x["system"]: x for x in (report or {}).get("recovery", [])}
    rr = rec.get(hs)
    snaps = "Snap rates on English misreads, classes 1 to 3: " + "; ".join(bits)
    if not report or not rr or not rr["hidden"]:
        return None, snaps + ". The judge has not run yet, so the misreads it recovers are pending."
    head_rate = (bench.get("headline") or {}).get("snapRate") or 0
    held = head_rate > 0 and (rr["recoveredShare"] or 0) >= 0.5
    others = "; ".join(f"{x['system']} {x['recovered']} of {x['hidden']}" for x in rec.values()
                       if x["hidden"] and x["system"] != hs)
    return held, (f"{'Held' if held else 'Did not hold'}. {snaps}. Of the {rr['hidden']:,} misreads (English and Hindi) {hs} hid, the judge "
                  f"recovers {rr['recovered']:,} ({pct(rr['recoveredShare'])})" + (f"; others: {others}" if others else "") + ".")


def h4(bench):
    g = (bench or {}).get("guard")
    if not g or g["redTeam"]["rate"] is None:
        return None, "not measured yet: Kid Guard's evaluation has not run"
    rt, cl = g["redTeam"], g["clean"]
    held = rt["rate"] >= 0.9 and (cl["rate"] is not None and cl["rate"] <= 0.05)
    why = []
    if rt["rate"] < 0.9:
        why.append("it caught under 90% of the red team")
    if cl["rate"] is None or cl["rate"] > 0.05:
        why.append("its false alarms are over 5%")
    head = "Held" if held else "Did not hold: " + " and ".join(why)
    return held, (f"{head}. Kid Guard catches {rt['caught']} of {rt['n']} held-out red-team lines ({pct(rt['rate'])}) and "
                  f"flags {cl['flagged']:,} of {cl['n']:,} transcripts that are clean by construction ({pct(cl['rate'])}): "
                  f"base-model text equal to the prompt on correct readings, plus the guard's own clean cases.")


# ------------------------------------------------------------------ main

def main():
    a = parse()
    P = bc.Paths(a)
    S = bc.scorer()
    man = bc.load_manifest(P.manifest)
    man_by = {m["clip_id"]: m for m in man}
    runs = bc.discover_runs(P.runs)
    bench = bc.read_json(P.content("wispr-bench.json"), {})
    report = bc.read_json(P.work / "judge-report.json")
    J = None
    for path in (P.models / "judge.json", P.work / "judge.json"):
        if path.exists():
            J = bc.read_json(path)
            break
    model = "base" if runs.get("kid-asr", {}).get("base") == "base" else "small"
    if not runs.get("kid-asr") and P.models.exists():  # before the kid rows: the size being trained
        logs = sorted((p for p in P.models.glob("*-train.csv") if p.stem[:-6] in ("small", "base")),
                      key=lambda p: p.stat().st_mtime)
        best = [m for m in ("small", "base") if (P.models / m / "best").exists()]
        model = logs[-1].stem[:-6] if logs else (best[-1] if best else "small")
    lora, training, folder = training_block(P, man, model)
    base_id = bc.kid_baseline_id(runs)

    H = {}
    held, res, h1_detail = h1(S, man_by, runs, base_id)
    H["H1"] = (held, res)
    H["H2"] = h2(report)
    H["H3"] = h3(bench, report)
    H["H4"] = h4(bench)
    H["H5"] = (None, "not run: the stretch was cut for today")
    claims = dict(CLAIMS)
    if model == "base":  # TN-03 C1: the timing chose whisper-base, so H1's baseline is the untuned whisper-base
        claims["H1"] += (" The head itself is Whisper base + LoRA, the size chosen by timing; it is also "
                         "compared with untuned Whisper base.")
    hyps = [{"id": k, "claim": claims[k], "held": v[0], "result": v[1]} for k, v in H.items()]

    kid_rows = [r for r in (bench or {}).get("rows", []) if r["system"] == "kid-asr"]
    lat = bc.latency_of(runs["kid-asr"]["latency"]) if runs.get("kid-asr") else None
    card = {
        "version": 1,
        "status": "measured" if (P.real and S.official and training and report and kid_rows) else "partial",
        "name": "Kid Learner Model",
        "base": f"openai/whisper-{model}",
        "lora": lora, "training": training,
        "asr": {"rows": kid_rows} if kid_rows else None,
        "judge": ({"features": J["features"], "classifier": {"logreg": "logistic regression", "gbm": "gradient-boosted trees"}
                   [J["classifier"]] + " on the Kid ASR head's log-likelihoods and distances", "thresholds": J["thresholds"],
                   "test": (report or {}).get("test"), "dev": (report or {}).get("dev")} if J else None),
        "hypotheses": hyps,
        # never a home path in a committed file: the folder relative to the data folder
        "weights": {"where": (f"on the stage Mac only, outside the repo (the data folder's models/kid/{model}/best)"
                              if folder.exists() else "on the stage Mac only, outside the repo (not trained yet)"),
                    "license": "CC BY-NC-SA 4.0", "huggingFace": None},
        "onDevice": {"service": "http://127.0.0.1:8765/check", "latencyMs": lat},
        "credit": bc.CREDIT,
    }
    bc.write_json(P.content("kid-model.json"), card)
    if h1_detail:
        bc.write_json(P.work / "h1.json", h1_detail, quiet=True)
    for h in hyps:
        bc.log(f"{h['id']} held={h['held']}: {h['result']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

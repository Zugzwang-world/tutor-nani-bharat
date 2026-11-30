# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["numpy==2.5.5", "scikit-learn==1.9.1"]
# ///
"""The on-device Learner Judge (TN-03 C3, C4): did he say the word he was trying to say?

    uv run scripts/learner/judge.py                      # the real runs -> $DATA/models/kid/judge.json
    uv run scripts/learner/judge.py --manifest $DATA/fake-bench/manifest/clips.csv   # the fixture

Features come from the Kid ASR head's rows written with --features (L1a's asr_hf.py on the judge,
dev and test children): the log-likelihood of the target and of its own free decode, their
difference, the edit and sound distance between the decode and the target, the length ratio, the
duration, the item type and the language (bench_features.py, the one copy serve.py also uses).

Honesty rules, in code:
  * train on the `judge` children only, prompts held out of training excluded;
  * choose the classifier (logistic regression or a small gradient-boosted model, by dev ROC AUC)
    and both thresholds on the `dev` children, held-out prompts excluded;
  * the "wrong" threshold keeps false alarms (a correct reading judged wrong) at or under 5% on dev;
    the "correct" threshold is the best balanced accuracy on dev; between them is "close";
  * evaluate once on the `test` children: seen and unseen prompts apart, by item type, English
    sentences next to the paper's 86% (a different test set) and the 95% field bar, against the
    dictation shortcut "his text equals the prompt" on the same clips.

Writes: $DATA/models/kid/judge.json (the fitted judge, plain JSON, scored by bench_features),
<work>/judge-report.json (every metric, read by bench.py and kid_card.py) and
<work>/judge-preds.jsonl (one verdict per dev and test clip: clip_id, split, score, verdict).
"""
from __future__ import annotations

import argparse
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bench_common as bc  # noqa: E402
import bench_features as bf  # noqa: E402

FALSE_ALARM_CAP = 0.05
SHORTCUT_COVERAGE = 0.95  # a shortcut is listed next to the judge only on (nearly) the same clips


def parse():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    bc.add_common_args(p)
    p.add_argument("--judge-out", help="default <models>/judge.json for the real manifest, else <work>/judge.json")
    return p.parse_args()


# ------------------------------------------------------------------ metrics

def judge_metrics(cond, items, verdicts, shortcut=None, by_item=True):
    """JudgeMetrics (content-types.ts) for clips `items` (manifest rows) and {clip_id: verdict}."""
    cor = [m for m in items if m["is_correct"]]
    mis = [m for m in items if not m["is_correct"]]
    v = lambda m: verdicts[m["clip_id"]]  # noqa: E731
    tp = sum(1 for m in cor if v(m) == "correct")
    tn = sum(1 for m in mis if v(m) != "correct")
    fa = sum(1 for m in cor if v(m) == "wrong")
    n = len(items)
    tpr = tp / len(cor) if cor else None
    tnr = tn / len(mis) if mis else None
    out = {
        "condition": cond, "nClips": n, "nChildren": len({m["child"] for m in items}), "nCorrect": len(cor),
        "nMisread": len(mis),
        "accuracy": bc.r4((tp + tn) / n) if n else None,
        "balancedAccuracy": bc.r4((tpr + tnr) / 2) if tpr is not None and tnr is not None else None,
        "falseAlarmRate": bc.r4(fa / len(cor)) if cor else None,
        "misreadCaught": bc.r4(tnr),
        "verdicts": {k: sum(1 for m in items if v(m) == k) for k in ("correct", "close", "wrong")} if n else None,
        "confusion": [{"label": lab, "verdict": k, "n": sum(1 for m in grp if v(m) == k)}
                      for lab, grp in (("correct", cor), ("misread", mis)) for k in ("correct", "close", "wrong")] if n else None,
        "byItem": None, "shortcut": shortcut,
    }
    if by_item and n:
        bi = {}
        for it in bc.ITEMS:
            c = [m for m in items if m["item"] == it]
            if c:
                sub = judge_metrics(cond, c, verdicts, by_item=False)
                bi[it] = {"n": len(c), "accuracy": sub["accuracy"], "balancedAccuracy": sub["balancedAccuracy"]}
        out["byItem"] = bi or None
    return out


def shortcut_ba(items, recs):
    """Balanced accuracy of "his text equals the prompt" (match -> read correctly)."""
    cor = [m for m in items if m["is_correct"]]
    mis = [m for m in items if not m["is_correct"]]
    if not cor or not mis:
        return None
    tpr = sum(1 for m in cor if recs[m["clip_id"]]) / len(cor)
    tnr = sum(1 for m in mis if not recs[m["clip_id"]]) / len(mis)
    return bc.r4((tpr + tnr) / 2)


def auc(scores, labels):
    pos = [s for s, y in zip(scores, labels) if y]
    neg = [s for s, y in zip(scores, labels) if not y]
    if not pos or not neg:
        return None
    ranked = sorted(range(len(scores)), key=lambda i: scores[i])
    ranks = [0.0] * len(scores)
    i = 0
    while i < len(ranked):
        j = i
        while j + 1 < len(ranked) and scores[ranked[j + 1]] == scores[ranked[i]]:
            j += 1
        for k in range(i, j + 1):
            ranks[ranked[k]] = (i + j) / 2 + 1
        i = j + 1
    rp = sum(r for r, y in zip(ranks, labels) if y)
    return (rp - len(pos) * (len(pos) + 1) / 2) / (len(pos) * len(neg))


# ------------------------------------------------------------------ thresholds (dev only)

def pick_thresholds(scores, labels):
    cor = sorted(s for s, y in zip(scores, labels) if y)
    mis = [s for s, y in zip(scores, labels) if not y]
    note = []
    # wrong: the largest threshold with at most 5% of correct readings below it
    k = math.floor(FALSE_ALARM_CAP * len(cor))
    wrong = cor[k] if k < len(cor) else cor[-1]
    while k > 0 and sum(1 for s in cor if s < wrong) > FALSE_ALARM_CAP * len(cor):
        k -= 1
        wrong = cor[k]
    # correct: the best balanced accuracy of "score >= t means read correctly"
    best, best_t = -1.0, None
    for t in sorted(set(scores)):
        tpr = sum(1 for s in cor if s >= t) / len(cor)
        tnr = sum(1 for s in mis if s < t) / len(mis)
        ba = (tpr + tnr) / 2
        if ba > best:
            best, best_t = ba, t
    correct = best_t
    if correct < wrong:
        note.append("the best balanced-accuracy threshold fell below the false-alarm threshold, so it was raised to it "
                    "and the close band is empty")
        correct = wrong
    return {"wrong": round(wrong, 6), "correct": round(correct, 6)}, round(best, 4), "; ".join(note)


# ------------------------------------------------------------------ models

def fit_models(Xtr, ytr, Xdev, ydev, names):
    import numpy as np
    from sklearn.ensemble import GradientBoostingClassifier
    from sklearn.linear_model import LogisticRegression
    from sklearn.preprocessing import StandardScaler
    from sklearn.utils.class_weight import compute_sample_weight

    Xtr, Xdev = np.asarray(Xtr, dtype=float), np.asarray(Xdev, dtype=float)
    ytr = np.asarray(ytr, dtype=int)
    sc = StandardScaler().fit(Xtr)
    sd = np.where(sc.scale_ > 0, sc.scale_, 1.0)
    lr = LogisticRegression(C=1.0, class_weight="balanced", max_iter=5000).fit((Xtr - sc.mean_) / sd, ytr)
    J_lr = {"classifier": "logreg", "features": names,
            "scaler": {"mean": [round(float(x), 8) for x in sc.mean_], "std": [round(float(x), 8) for x in sd]},
            "weights": {"bias": round(float(lr.intercept_[0]), 8), "coef": [round(float(x), 8) for x in lr.coef_[0]]},
            "trees": None}
    sw = compute_sample_weight("balanced", ytr)
    gb = GradientBoostingClassifier(n_estimators=150, max_depth=3, learning_rate=0.05, subsample=0.8,
                                    random_state=0).fit(Xtr, ytr, sample_weight=sw)
    trees = []
    for est in gb.estimators_[:, 0]:
        t = est.tree_
        trees.append({"feature": [int(x) for x in t.feature], "threshold": [float(x) for x in t.threshold],
                      "left": [int(x) for x in t.children_left], "right": [int(x) for x in t.children_right],
                      "value": [float(x) for x in t.value[:, 0, 0]]})
    x0 = Xtr[:1]
    init = float(gb.decision_function(x0)[0] - gb.learning_rate * sum(e.predict(x0)[0] for e in gb.estimators_[:, 0]))
    J_gb = {"classifier": "gbm", "features": names, "scaler": None, "weights": None,
            "trees": {"init": init, "learningRate": float(gb.learning_rate), "trees": trees}}
    # the exported JSON must score exactly as sklearn does
    chk = []
    for J, ref in ((J_lr, lr.predict_proba((Xdev - sc.mean_) / sd)[:, 1]), (J_gb, gb.predict_proba(Xdev)[:, 1])):
        mine = [bf.judge_score(J, dict(zip(names, row))) for row in Xdev.tolist()]
        chk.append(max((abs(a - b) for a, b in zip(mine, ref)), default=0.0))
    return J_lr, J_gb, chk


# ------------------------------------------------------------------ main

def main():
    a = parse()
    P = bc.Paths(a)
    S = bc.scorer()
    man = bc.load_manifest(P.manifest)
    man_by = {m["clip_id"]: m for m in man}
    runs = bc.discover_runs(P.runs)
    kid = runs.get("kid-asr")
    if not kid:
        bc.log("judge: no Kid ASR rows yet (kid-small-*.jsonl with --features); nothing written")
        return 0
    data = {}
    for cid, r in kid["rows"].items():
        m = man_by.get(cid)
        if not m or m["split"] not in ("judge", "dev", "test") or not bf.has_ll(r):
            continue
        f = bf.judge_features(bc.clean_text(r.get("text", "")), m["que_text"], m["item"], m["lang"], m["duration"], r)
        data[cid] = bf.vector(f)
    by_split = {s: [man_by[c] for c in data if man_by[c]["split"] == s] for s in ("judge", "dev", "test")}
    train = [m for m in by_split["judge"] if not m["prompt_heldout"]]
    dev = [m for m in by_split["dev"] if not m["prompt_heldout"]]
    test = by_split["test"]
    bc.log(f"judge: features for {len(data)} clips; train {len(train)} (judge children, seen prompts), "
           f"dev {len(dev)} (seen prompts), test {len(test)}; scorer {S.source}")
    if len(train) < 20 or len(dev) < 10 or len({m['is_correct'] for m in train}) < 2:
        bc.log("judge: too few labelled clips with features to train; nothing written")
        return 0

    names = bf.FEATURES
    Xtr, ytr = [data[m["clip_id"]] for m in train], [m["is_correct"] for m in train]
    Xdev, ydev = [data[m["clip_id"]] for m in dev], [m["is_correct"] for m in dev]
    J_lr, J_gb, chk = fit_models(Xtr, ytr, Xdev, ydev, names)
    dev_auc = {}
    for J in (J_lr, J_gb):
        dev_auc[J["classifier"]] = auc([bf.judge_score(J, dict(zip(names, x))) for x in Xdev], ydev)
    pick = max((J_lr, J_gb), key=lambda J: dev_auc[J["classifier"]] or 0.0)
    bc.log(f"judge: dev ROC AUC logreg {dev_auc['logreg']:.4f}, gbm {dev_auc['gbm']:.4f} -> {pick['classifier']}; "
           f"export check max |diff| logreg {chk[0]:.2e}, gbm {chk[1]:.2e}")
    picked_chk = chk[0] if pick["classifier"] == "logreg" else chk[1]
    if picked_chk >= 1e-4 and (chk[0] < 1e-4):  # the trees do not export cleanly: use the regression instead
        bc.log(f"judge: the exported gbm differs by {chk[1]:.2e}; falling back to logreg")
        pick, picked_chk = J_lr, chk[0]
    assert picked_chk < 1e-4, "the exported judge does not score like the fitted one"

    dev_scores = [bf.judge_score(pick, dict(zip(names, x))) for x in Xdev]
    th, dev_best_ba, th_note = pick_thresholds(dev_scores, ydev)
    J = {"version": 1, "engine": "on-device", "name": "Learner Judge (Kid Learner Model head)", **pick, "thresholds": th,
         "score": "P(read correctly), 0..1",
         "verdict": "score < thresholds.wrong -> wrong; score >= thresholds.correct -> correct; else close",
         "featureCode": "scripts/learner/bench_features.py (judge_features, judge_score, judge_verdict)",
         "asrRun": kid["files"], "trainedOn": f"{len(train)} clips of {len({m['child'] for m in train})} judge children "
                                               "(prompts held out of training excluded)",
         "credit": bc.CREDIT}

    # one verdict per dev and test clip (every prompt)
    verdicts, preds = {}, []
    for m in by_split["dev"] + test:
        s = bf.judge_score(J, dict(zip(names, data[m["clip_id"]])))
        v = bf.judge_verdict(J, s)
        verdicts[m["clip_id"]] = v
        preds.append({"clip_id": m["clip_id"], "split": m["split"], "score": round(s, 5), "verdict": v})

    # the shortcut "his text equals the prompt" for every dictation system, per clip
    match = {sid: {c: S.match(bc.clean_text(r.get("text", "")), man_by[c]["que_text"], man_by[c]["item"], man_by[c]["lang"])
                   for c, r in runs[sid]["rows"].items() if c in man_by}
             for sid in bc.DICTATION if sid in runs}

    pairs_by_cond = {}

    def with_shortcuts(cond, items):
        """JudgeMetrics with the shortcut of every system that covers (nearly) the same clips; and,
        in the report only, each system paired with the judge on exactly the clips both have."""
        sc, pairs = [], []
        for sid in bc.DICTATION:
            if sid not in match:
                continue
            got = [m for m in items if m["clip_id"] in match[sid]]
            if not got:
                continue
            ba = shortcut_ba(got, match[sid])
            if len(got) >= SHORTCUT_COVERAGE * len(items):
                sc.append({"system": sid, "balancedAccuracy": ba})
            jm = judge_metrics(cond, got, verdicts, by_item=False)
            pairs.append({"system": sid, "nClips": len(got), "nChildren": len({m["child"] for m in got}),
                          "nCorrect": jm["nCorrect"], "nMisread": jm["nMisread"],
                          "judgeBalancedAcc": jm["balancedAccuracy"], "shortcutBalancedAcc": ba})
        pairs_by_cond[cond] = pairs
        return judge_metrics(cond, items, verdicts, shortcut=sc or None)

    t13 = [m for m in test if m["class"] in bc.MAIN_CLASSES]
    C = "test children (held out), classes 1 to 3"
    report = {
        "classifier": pick["classifier"], "features": names, "thresholds": th, "thresholdNote": th_note,
        "devBestBalancedAcc": dev_best_ba, "devAuc": {k: bc.r4(v) for k, v in dev_auc.items()},
        "exportCheck": {"logreg": chk[0], "gbm": chk[1]}, "scorer": S.source, "asrRun": kid["files"],
        "train": {"clips": len(train), "children": len({m["child"] for m in train}),
                  "correct": sum(ytr), "misread": len(ytr) - sum(ytr)},
        "dev": judge_metrics("dev children, seen prompts (the classifier and thresholds were chosen here)", dev, verdicts),
        "test": with_shortcuts(C + ", seen and unseen prompts", t13),
        "testSeen": with_shortcuts(C + ", seen prompts", [m for m in t13 if not m["prompt_heldout"]]),
        "testUnseen": with_shortcuts(C + ", prompts held out of all training", [m for m in t13 if m["prompt_heldout"]]),
        "testAll": (with_shortcuts("test children (held out), classes 1 to 5", test)
                    if any(m["class"] not in bc.MAIN_CLASSES for m in test) else None),
    }
    sub = [m for m in t13 if m["scribe_subset"]]
    if sub and any(s in match for s in ("scribe", "scribe-keyterm")):
        report["scribeSubset"] = with_shortcuts(C + ", the Scribe subset (balanced)", sub)
    flow = [m for m in t13 if m["flow_sample"]]
    if flow and "wispr-flow" in match:
        report["flowSample"] = with_shortcuts(C + ", the Wispr Flow sample (indicative, n = 50)", flow)
    report["pairs"] = pairs_by_cond.get(C + ", seen and unseen prompts", [])
    en_s = [m for m in t13 if m["lang"] == "en" and m["item"] == "S"]
    report["englishSentences"] = judge_metrics(C + ", English sentences", en_s, verdicts, by_item=False) if en_s else None

    # H3: the misreads each dictation system hid (its text equals the prompt) that the judge recovers
    rec = []
    for sid in bc.DICTATION:
        if sid not in match:
            continue
        mis = [m for m in t13 if not m["is_correct"] and m["clip_id"] in match[sid]]
        hid = [m for m in mis if match[sid][m["clip_id"]]]
        got = [m for m in hid if verdicts[m["clip_id"]] != "correct"]
        rec.append({"system": sid, "condition": C, "misreads": len(mis), "hidden": len(hid), "recovered": len(got),
                    "recoveredShare": bc.r4(len(got) / len(hid)) if hid else None,
                    "children": len({m["child"] for m in mis})})
    report["recovery"] = rec
    report["generatedAt"] = bc.now_iso()

    J["metrics"] = {"dev": report["dev"], "test": report["test"]}
    out = Path(a.judge_out) if a.judge_out else (P.models / "judge.json" if P.real else P.work / "judge.json")
    bc.write_json(out, J)
    bc.write_json(P.work / "judge-report.json", report)
    tmp = P.work / "judge-preds.jsonl.tmp"
    tmp.write_text("".join(__import__("json").dumps(p) + "\n" for p in preds), encoding="utf-8")
    tmp.replace(P.work / "judge-preds.jsonl")
    t = report["test"]
    s_item = (t.get("byItem") or {}).get("S") or {}
    bc.log(f"judge: test classes 1-3 balanced acc {t['balancedAccuracy']}, acc {t['accuracy']}, false alarms "
           f"{t['falseAlarmRate']}, misreads caught {t['misreadCaught']}; English sentences acc {s_item.get('accuracy')} "
           f"(paper 0.86); thresholds {th} {th_note}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

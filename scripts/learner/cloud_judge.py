# /// script
# requires-python = ">=3.11"
# dependencies = []
# ///
"""The cloud judge (TN-02 5.2, TN-03 C4, C5): logistic regression on the Scribe-without-keyterms features of
apps/web/lib/learner/features.ts, trained on the judge children, thresholds picked on the dev children, evaluated once on
the test children. Writes content/learner-judge.json (LearnerJudgeFile in apps/web/lib/learner/content-types.ts).

  uv run scripts/learner/cloud_judge.py            # feature rows (node scripts/learner/cloud_features.mjs), then train
  uv run scripts/learner/cloud_judge.py --no-rows  # train on the rows already in $DATA/runs/cloud-features.jsonl

Thresholds: score < wrong -> "wrong", score >= correct -> "correct", between -> "close" ("phir se bolo", never "wrong").
"wrong" is the highest threshold that keeps false alarms on dev (a correct reading judged wrong) at or under 5%;
"correct" maximises balanced accuracy on dev (correct vs. close-or-wrong). Pure Python: no numpy, no model files.
"""
from __future__ import annotations

import json
import math
import os
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
DATA = Path(os.environ.get("DATA", str(Path.home() / "code" / "tutor-nani-bharat-data")))
ROWS = DATA / "runs" / "cloud-features.jsonl"
OUT = REPO / "content" / "learner-judge.json"
FA_MAX = 0.05
L2 = 1.0
ITEMS = ["CL", "SL", "W", "S", "L", "WD"]
# The text features must point the sensible way (more alike -> more likely read right); a feature whose fitted weight
# points the other way is dropped and the model refitted (collinear distances otherwise trade signs).
SIGNS = {"cer": -1, "wer": -1, "phon_dist": -1, "phon_exact": 1, "exact": 1, "found_word": 1, "letter_match": 1, "empty": -1}
# Never "correct" without textual evidence: the prompt matched, the letter matched, the word found, or CER <= cerMax.
# apps/web/lib/learner/judge.ts applies the same rule from the file's `evidence` field.
EVIDENCE = {"cerMax": 0.34}


def features_and_rows(make: bool) -> tuple[list[str], list[dict]]:
    names = None
    if make:
        p = subprocess.run(["node", str(REPO / "scripts" / "learner" / "cloud_features.mjs"), "--data", str(DATA), "--out", str(ROWS)],
                           capture_output=True, text=True, cwd=REPO)
        if p.returncode != 0:
            sys.exit(p.stderr[-2000:])
        for line in p.stdout.splitlines():
            print(line) if line.startswith("cloud features") else None
            if line.startswith('{"features"'):
                names = json.loads(line)["features"]
    rows = [json.loads(l) for l in ROWS.read_text().splitlines() if l.strip()]
    if names is None:
        prev = json.loads(OUT.read_text()) if OUT.exists() else {}
        names = prev.get("features") or []
        if len(names) != len(rows[0]["row"]):
            sys.exit("feature names unknown: run without --no-rows once")
    return names, rows


# ---------- logistic regression (Newton steps, L2 on the weights, balanced classes) ----------

def solve(a: list[list[float]], b: list[float]) -> list[float]:
    n = len(b)
    m = [row[:] + [b[i]] for i, row in enumerate(a)]
    for c in range(n):
        p = max(range(c, n), key=lambda r: abs(m[r][c]))
        m[c], m[p] = m[p], m[c]
        if abs(m[c][c]) < 1e-12:
            continue
        for r in range(n):
            if r != c:
                f = m[r][c] / m[c][c]
                if f:
                    for k in range(c, n + 1):
                        m[r][k] -= f * m[c][k]
    return [m[i][n] / m[i][i] if abs(m[i][i]) > 1e-12 else 0.0 for i in range(n)]


def sigmoid(z: float) -> float:
    return 1 / (1 + math.exp(-z)) if z > -50 else 0.0


def fit(x: list[list[float]], y: list[int]) -> tuple[float, list[float]]:
    n, d = len(x), len(x[0])
    npos = sum(y)
    wpos, wneg = n / (2 * max(1, npos)), n / (2 * max(1, n - npos))
    sw = [wpos if t else wneg for t in y]
    beta = [0.0] * (d + 1)  # bias first
    for _ in range(30):
        g = [0.0] * (d + 1)
        h = [[0.0] * (d + 1) for _ in range(d + 1)]
        for xi, yi, wi in zip(x, y, sw):
            v = [1.0] + xi
            p = sigmoid(sum(b * t for b, t in zip(beta, v)))
            r = wi * (p - yi)
            s = wi * p * (1 - p)
            for j in range(d + 1):
                g[j] += r * v[j]
                sj = s * v[j]
                for k in range(j, d + 1):
                    h[j][k] += sj * v[k]
        for j in range(d + 1):
            for k in range(j):
                h[j][k] = h[k][j]
        for j in range(1, d + 1):
            g[j] += L2 * beta[j]
            h[j][j] += L2
        step = solve(h, g)
        beta = [b - s for b, s in zip(beta, step)]
        if max(abs(s) for s in step) < 1e-7:
            break
    return beta[0], beta[1:]


# ---------- metrics ----------

def verdict(score: float, t: dict, ev: bool = True) -> str:
    return "wrong" if score < t["wrong"] else "correct" if score >= t["correct"] and ev else "close"


def evidence_of(row: list, names: list[str]) -> bool:
    g = lambda n: row[names.index(n)] or 0
    return bool(g("exact") or g("letter_match") or g("found_word") >= 1 or g("cer") <= EVIDENCE["cerMax"])


def fit_signed(x: list[list[float]], y: list[int], names: list[str]) -> tuple[float, list[float], list[str]]:
    active = list(range(len(names)))
    dropped: list[str] = []
    while True:
        bias, c = fit([[xi[j] for j in active] for xi in x], y)
        bad = [active[k] for k, w in enumerate(c) if names[active[k]] in SIGNS and w * SIGNS[names[active[k]]] < 0]
        if not bad:
            coef = [0.0] * len(names)
            for k, j in enumerate(active):
                coef[j] = c[k]
            return bias, coef, dropped
        worst = max(bad, key=lambda j: abs(c[active.index(j)]))
        dropped.append(names[worst])
        active.remove(worst)


def bal_acc(pred_ok: list[int], y: list[int]):
    pos = [p for p, t in zip(pred_ok, y) if t == 1]
    neg = [p for p, t in zip(pred_ok, y) if t == 0]
    if not pos or not neg:
        return None
    return round((sum(pos) / len(pos) + (len(neg) - sum(neg)) / len(neg)) / 2, 4)


def metrics(rows: list[dict], scores: list[float], t: dict, condition: str, shortcuts: bool, names: list[str]) -> dict:
    y = [r["is_correct"] for r in rows]
    v = [verdict(s, t, evidence_of(r["row"], names)) for s, r in zip(scores, rows)]
    ok = [1 if x == "correct" else 0 for x in v]
    n_c, n_m = sum(y), len(y) - sum(y)
    conf = [{"label": lab, "verdict": vv, "n": sum(1 for yy, x in zip(y, v) if (yy == 1) == (lab == "correct") and x == vv)}
            for lab in ("correct", "misread") for vv in ("correct", "close", "wrong")]
    by_item = {}
    for it in ITEMS:
        idx = [i for i, r in enumerate(rows) if r["item"] == it]
        if idx:
            yy = [y[i] for i in idx]
            oo = [ok[i] for i in idx]
            by_item[it] = {"n": len(idx), "accuracy": round(sum(1 for a, b in zip(oo, yy) if a == b) / len(idx), 4),
                           "balancedAccuracy": bal_acc(oo, yy)}
    out = {
        "condition": condition,
        "nClips": len(rows),
        "nChildren": len({r["child"] for r in rows}),
        "nCorrect": n_c,
        "nMisread": n_m,
        "accuracy": round(sum(1 for a, b in zip(ok, y) if a == b) / len(y), 4) if y else None,
        "balancedAccuracy": bal_acc(ok, y),
        "falseAlarmRate": round(sum(1 for yy, x in zip(y, v) if yy == 1 and x == "wrong") / n_c, 4) if n_c else None,
        "misreadCaught": round(sum(1 for yy, x in zip(y, v) if yy == 0 and x != "correct") / n_m, 4) if n_m else None,
        "verdicts": {k: v.count(k) for k in ("correct", "close", "wrong")},
        "confusion": conf,
        "byItem": by_item,
        "shortcut": None,
    }
    if shortcuts:
        sc = [{"system": "scribe", "balancedAccuracy": bal_acc([r["exact_plain"] for r in rows], y), "n": len(rows)}]
        kt = [i for i, r in enumerate(rows) if r.get("exact_keyterm") is not None]
        if kt:
            yk = [y[i] for i in kt]
            sc.append({"system": "scribe-keyterm", "balancedAccuracy": bal_acc([rows[i]["exact_keyterm"] for i in kt], yk), "n": len(kt),
                       "judgeOnSameClips": bal_acc([ok[i] for i in kt], yk), "scribeOnSameClips": bal_acc([rows[i]["exact_plain"] for i in kt], yk)})
        out["shortcut"] = sc
    return out


def main() -> None:
    names, rows = features_and_rows("--no-rows" not in sys.argv)
    tr = [r for r in rows if r["split"] == "judge"]
    dv = [r for r in rows if r["split"] == "dev"]
    te = [r for r in rows if r["split"] == "test"]
    if len(tr) < 50 or len(dv) < 20 or len(te) < 20:
        sys.exit(f"too few rows: judge {len(tr)}, dev {len(dv)}, test {len(te)}")
    d = len(names)
    mean = []
    std = []
    for j in range(d):
        col = [r["row"][j] for r in tr if r["row"][j] is not None]
        mu = sum(col) / len(col) if col else 0.0
        sd = math.sqrt(sum((c - mu) ** 2 for c in col) / len(col)) if col else 1.0
        mean.append(round(mu, 6))
        std.append(round(sd if sd > 1e-9 else 1.0, 6))

    def scale(r):
        return [((r["row"][j] if r["row"][j] is not None else mean[j]) - mean[j]) / std[j] for j in range(d)]

    bias0, coef0 = fit([scale(r) for r in tr], [r["is_correct"] for r in tr])  # unconstrained, for the notes
    bias, coef, dropped = fit_signed([scale(r) for r in tr], [r["is_correct"] for r in tr], names)
    bias, coef = round(bias, 6), [round(c, 6) for c in coef]

    def score(r):
        return sigmoid(bias + sum(c * x for c, x in zip(coef, scale(r))))

    # thresholds on dev
    ds = [score(r) for r in dv]
    good = sorted(s for s, r in zip(ds, dv) if r["is_correct"] == 1)
    k = int(math.floor(FA_MAX * len(good)))
    wrong = good[k] if k < len(good) else 0.5  # fewer than k correct readings fall under it
    wrong = math.floor(max(0.0, wrong - 1e-9) * 1e6) / 1e6  # rounded down: never past the k-th correct reading
    best = (None, wrong)
    for c in sorted(set(ds)):
        if c < wrong:
            continue
        ba = bal_acc([1 if s >= c and evidence_of(r["row"], names) else 0 for s, r in zip(ds, dv)], [r["is_correct"] for r in dv])
        if ba is not None and (best[0] is None or ba > best[0]):
            best = (ba, c)
    t = {"wrong": wrong, "correct": round(best[1], 6)}

    cond = ("test children (held out), Scribe v3 without keyterms on raw clips; the credit-limited Scribe subset: whole children, "
            "English words and sentences first")
    m_test = metrics(te, [score(r) for r in te], t, cond, True, names)
    m_dev = metrics(dv, ds, t, "dev children (thresholds picked here), Scribe v3 without keyterms on raw clips", True, names)
    # for the notes only: the unconstrained model on dev with its own thresholds (no evidence rule)
    s0 = [sigmoid(bias0 + sum(c * x for c, x in zip(coef0, scale(r)))) for r in dv]
    g0 = sorted(s for s, r in zip(s0, dv) if r["is_correct"] == 1)
    w0 = g0[int(math.floor(FA_MAX * len(g0)))] - 1e-9
    ba0 = max((bal_acc([1 if s >= c else 0 for s in s0], [r["is_correct"] for r in dv]) or 0) for c in sorted(set(s0)) if c >= w0)
    n_tr_kids = len({r["child"] for r in tr})
    s_items = m_test["byItem"].get("S")
    out = {
        "version": 1,
        "status": "partial",
        "engine": "cloud",
        "trainedOn": f"Scribe v3 transcripts (no keyterms) of the judge children's clips ({len(tr)} clips, {n_tr_kids} children)",
        "features": names,
        "scaler": {"mean": mean, "std": std},
        "weights": {"bias": bias, "coef": coef},
        "thresholds": t,
        "evidence": EVIDENCE,
        "metrics": {"test": m_test, "dev": m_dev},
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "command": "uv run scripts/learner/cloud_judge.py",
        "notes": [
            "status partial: the Scribe batch stopped at the ElevenLabs reserve, so the judge, dev and test sets are subsets (whole children).",
            "English sentences on their own: accuracy " + (str(s_items["accuracy"]) if s_items else "n/a") + f" (n = {s_items['n'] if s_items else 0}) "
            "next to the ASER paper's 86% (its test set differs) and the 95% it says field use needs.",
            "shortcut: 'Scribe's text equals the prompt' as the judge; scribe-keyterm is on the test clips that also have a keyterm pass.",
            f"text features held to their sensible sign; dropped and refitted: {', '.join(dropped) or 'none'}. The unconstrained model's dev balanced accuracy was {round(ba0, 4)}.",
            f"never 'correct' without textual evidence (prompt or letter matched, word found, or CER <= {EVIDENCE['cerMax']}): it stays 'close'.",
        ],
        "credit": "Children's reading audio: ASER dataset (Pratham, 2019), CC BY-NC-SA 4.0.",
    }
    OUT.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({"thresholds": t, "test": {k: m_test[k] for k in ("nClips", "nChildren", "nCorrect", "nMisread", "accuracy", "balancedAccuracy", "falseAlarmRate", "misreadCaught", "shortcut", "verdicts")},
                      "test_byItem": m_test["byItem"], "dev": {k: m_dev[k] for k in ("nClips", "accuracy", "balancedAccuracy", "falseAlarmRate", "misreadCaught")}}, indent=1))
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()

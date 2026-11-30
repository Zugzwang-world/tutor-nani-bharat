# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = []
# ///
"""Validate the three content files this lane writes against apps/web/lib/learner/content-types.ts
(WisprBench, KidModelFile, LearnerEngineFile): exact key sets, types, enums, the literals, and that
nothing in them carries a device ID, an audio path or a clip file name.

    uv run scripts/learner/bench_check.py                 # content/
    uv run scripts/learner/bench_check.py out/learner/fixture
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
ITEM = {"CL", "SL", "W", "S", "L", "WD"}
GROUP = ITEM | {"letters", "words", "sentences", "all"}
STATUS = {"placeholder", "partial", "measured"}
VERDICT = {"correct", "close", "wrong"}
errors: list[str] = []


def err(path, msg):
    errors.append(f"{path}: {msg}")


def num(v, path, null=False, lo=None, hi=None):
    if v is None:
        if not null:
            err(path, "is null")
        return
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        err(path, f"not a number: {v!r}")
        return
    if lo is not None and v < lo or hi is not None and v > hi:
        err(path, f"out of range: {v}")


def keys(o, path, required, optional=()):
    if not isinstance(o, dict):
        err(path, "not an object")
        return False
    miss = set(required) - set(o)
    extra = set(o) - set(required) - set(optional)
    if miss:
        err(path, f"missing {sorted(miss)}")
    if extra:
        err(path, f"unexpected {sorted(extra)}")
    return True


def string(v, path, null=False):
    if v is None and null:
        return
    if not isinstance(v, str):
        err(path, f"not a string: {v!r}")


def lat(v, path):
    if v is None:
        return
    if keys(v, path, ["median", "p90"]):
        num(v["median"], path + ".median", lo=0)
        num(v["p90"], path + ".p90", lo=0)


def bench_row(r, p):
    if not keys(r, p, ["system", "lang", "item", "slice", "prompts", "condition", "nClips", "nChildren", "nCorrect",
                       "nMisread", "exact", "cer", "letterAcc", "snapRate", "scriptDevanagari", "hallucinationRate", "latencyMs"]):
        return
    string(r["system"], p + ".system")
    if r["lang"] not in ("en", "hi"):
        err(p, f"lang {r['lang']}")
    if r["item"] not in GROUP:
        err(p, f"item {r['item']}")
    if r["slice"] not in ("class1-3", "all"):
        err(p, f"slice {r['slice']}")
    if r["prompts"] not in ("seen", "unseen", "all"):
        err(p, f"prompts {r['prompts']}")
    string(r["condition"], p + ".condition")
    for k in ("nClips", "nChildren", "nCorrect", "nMisread"):
        num(r[k], f"{p}.{k}", lo=0)
        if not isinstance(r[k], int):
            err(p, f"{k} not an integer")
    if r["nCorrect"] + r["nMisread"] != r["nClips"]:
        err(p, "nCorrect + nMisread != nClips")
    for k in ("exact", "letterAcc", "snapRate", "scriptDevanagari", "hallucinationRate"):
        num(r[k], f"{p}.{k}", null=True, lo=0, hi=1)
    num(r["cer"], p + ".cer", null=True, lo=0)
    lat(r["latencyMs"], p + ".latencyMs")


def judge_metrics(j, p):
    if j is None:
        return
    if not keys(j, p, ["condition", "nClips", "nChildren", "nCorrect", "nMisread", "accuracy", "balancedAccuracy",
                       "falseAlarmRate", "misreadCaught", "verdicts", "confusion", "byItem", "shortcut"]):
        return
    for k in ("accuracy", "balancedAccuracy", "falseAlarmRate", "misreadCaught"):
        num(j[k], f"{p}.{k}", null=True, lo=0, hi=1)
    if j["verdicts"] is not None and keys(j["verdicts"], p + ".verdicts", ["correct", "close", "wrong"]):
        if sum(j["verdicts"].values()) != j["nClips"]:
            err(p, "verdicts do not add up to nClips")
    for i, c in enumerate(j["confusion"] or []):
        if keys(c, f"{p}.confusion[{i}]", ["label", "verdict", "n"]):
            if c["label"] not in ("correct", "misread") or c["verdict"] not in VERDICT:
                err(p, f"confusion[{i}] enum")
    for it, v in (j["byItem"] or {}).items():
        if it not in ITEM:
            err(p, f"byItem key {it}")
        keys(v, f"{p}.byItem.{it}", ["n", "accuracy", "balancedAccuracy"])
    for i, s in enumerate(j["shortcut"] or []):
        keys(s, f"{p}.shortcut[{i}]", ["system", "balancedAccuracy"])


def check_bench(b, p="wispr-bench"):
    if not keys(b, p, ["version", "status", "generatedAt", "command", "credit", "dataset", "systems", "rows", "examples",
                       "guard", "headline"]):
        return
    if b["version"] != 1 or b["status"] not in STATUS:
        err(p, "version or status")
    d = b["dataset"]
    if keys(d, p + ".dataset", ["children", "clips", "hours", "split", "misreadShare", "heldoutPrompts"]):
        if d["split"] is not None:
            keys(d["split"], p + ".dataset.split", ["asr", "judge", "dev", "test"])
        for k in ("misreadShare", "heldoutPrompts"):
            if d[k] is not None and set(d[k]) - ITEM:
                err(p, f"dataset.{k} keys")
    ids = set()
    for i, s in enumerate(b["systems"]):
        if keys(s, f"{p}.systems[{i}]", ["id", "label", "kind", "runtime", "indicative"], ["note"]):
            ids.add(s["id"])
            if s["kind"] not in ("open", "cloud", "ours", "dictation"):
                err(p, f"systems[{i}].kind")
            if not isinstance(s["indicative"], bool):
                err(p, f"systems[{i}].indicative")
    for i, r in enumerate(b["rows"]):
        bench_row(r, f"{p}.rows[{i}]")
        if isinstance(r, dict) and r.get("system") not in ids:
            err(p, f"rows[{i}].system {r.get('system')} not in systems")
    for i, e in enumerate(b["examples"]):
        q = f"{p}.examples[{i}]"
        if keys(e, q, ["target", "item", "read", "lines", "judge"]):
            if e["item"] not in ITEM or e["read"] not in ("correct", "misread"):
                err(q, "enum")
            for j, ln in enumerate(e["lines"]):
                keys(ln, f"{q}.lines[{j}]", ["system", "text"])
            if e["judge"] is not None and keys(e["judge"], q + ".judge", ["verdict", "score"]):
                if e["judge"]["verdict"] not in VERDICT:
                    err(q, "judge.verdict")
    g = b["guard"]
    if g is not None and keys(g, p + ".guard", ["redTeam", "clean", "latencyMs"]):
        keys(g["redTeam"], p + ".guard.redTeam", ["n", "caught", "rate", "byKind"])
        keys(g["clean"], p + ".guard.clean", ["n", "flagged", "rate", "source"])
        lat(g["latencyMs"], p + ".guard.latencyMs")
    h = b["headline"]
    if keys(h, p + ".headline", ["snapRate", "snapSystem", "judgeBalancedAcc", "judgeAcc", "paperBaseline", "fieldBar",
                                 "children", "clips"]):
        if h["paperBaseline"] != 0.86 or h["fieldBar"] != 0.95:
            err(p, "headline literals")


def check_card(c, p="kid-model"):
    if not keys(c, p, ["version", "status", "name", "base", "lora", "training", "asr", "judge", "hypotheses", "weights",
                       "onDevice", "credit"]):
        return
    if c["version"] != 1 or c["status"] not in STATUS or c["name"] != "Kid Learner Model":
        err(p, "version, status or name")
    if c["lora"] is not None:
        keys(c["lora"], p + ".lora", ["r", "alpha", "dropout", "targets", "trainableParams"])
    if c["training"] is not None and keys(c["training"], p + ".training", ["clips", "children", "steps", "epochs", "minutes",
                                                                            "secondsPerStep", "bestStep", "devCer"]):
        for i, x in enumerate(c["training"]["devCer"]):
            keys(x, f"{p}.training.devCer[{i}]", ["step", "cer"])
    if c["asr"] is not None and keys(c["asr"], p + ".asr", ["rows"]):
        for i, r in enumerate(c["asr"]["rows"]):
            bench_row(r, f"{p}.asr.rows[{i}]")
    if c["judge"] is not None and keys(c["judge"], p + ".judge", ["features", "classifier", "thresholds", "test", "dev"]):
        if c["judge"]["thresholds"] is not None:
            keys(c["judge"]["thresholds"], p + ".judge.thresholds", ["wrong", "correct"])
        judge_metrics(c["judge"]["test"], p + ".judge.test")
        judge_metrics(c["judge"]["dev"], p + ".judge.dev")
    hs = [h.get("id") for h in c["hypotheses"]]
    if hs != ["H1", "H2", "H3", "H4", "H5"]:
        err(p, f"hypotheses ids {hs}")
    for i, h in enumerate(c["hypotheses"]):
        if keys(h, f"{p}.hypotheses[{i}]", ["id", "claim", "held", "result"]) and h["held"] not in (True, False, None):
            err(p, f"hypotheses[{i}].held")
    keys(c["weights"], p + ".weights", ["where", "license", "huggingFace"])
    if keys(c["onDevice"], p + ".onDevice", ["service", "latencyMs"]):
        lat(c["onDevice"]["latencyMs"], p + ".onDevice.latencyMs")


def check_engine(e, p="learner-engine"):
    if not keys(e, p, ["version", "status", "label", "children", "wordsChecked", "mastered", "inProgress", "mistakesCaught",
                       "hiddenByDictation", "dictionarySuggestions", "guardFlags", "masteryCurve", "children_examples"]):
        return
    if e["version"] != 1 or e["status"] not in STATUS:
        err(p, "version or status")
    if e["label"] != "a replay of held-out children from a public dataset":
        err(p, "label")
    for k in ("children", "wordsChecked", "mastered", "inProgress", "mistakesCaught", "hiddenByDictation", "dictionarySuggestions"):
        num(e[k], f"{p}.{k}", null=True, lo=0)
    if e["guardFlags"] is not None and set(e["guardFlags"]) - {"crude", "hallucination", "personal", "borderline", "topic"}:
        err(p, "guardFlags keys")
    for i, x in enumerate(e["masteryCurve"] or []):
        if keys(x, f"{p}.masteryCurve[{i}]", ["checks", "masteredShare"], ["children"]):
            num(x["masteredShare"], f"{p}.masteryCurve[{i}].masteredShare", lo=0, hi=1)
    for i, x in enumerate(e["children_examples"] or []):
        if keys(x, f"{p}.children_examples[{i}]", ["child", "mastered", "inProgress", "caught"]):
            if not re.fullmatch(r"k-\d{4}", x["child"]):
                err(p, f"children_examples[{i}].child is not an anonymised id")


LEAKS = [(re.compile(r"\.(wav|mp3|3gp|amr)\b", re.I), "an audio file name"),
         (re.compile(r"device_?id", re.I), "a device id field"),
         (re.compile(r"recordingName|HI_S\d_[A-Z]+_\d+\.mp3"), "a recording name")]


def main():
    folder = Path(sys.argv[1]) if len(sys.argv) > 1 else REPO / "content"
    for name, fn in (("wispr-bench.json", check_bench), ("kid-model.json", check_card), ("learner-engine.json", check_engine)):
        path = folder / name
        if not path.exists():
            err(name, "missing")
            continue
        text = path.read_text(encoding="utf-8")
        for rx, what in LEAKS:
            if rx.search(text):
                err(name, f"contains {what}")
        fn(json.loads(text), name)
    for e in errors:
        print("FAIL", e)
    print(f"bench_check: {folder}: {'ok' if not errors else str(len(errors)) + ' problems'}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())

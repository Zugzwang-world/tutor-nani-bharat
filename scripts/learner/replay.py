# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = []
# ///
"""The data engine at scale (TN-03 5.2): replay every held-out test child's items in order through
the Learner Judge's verdicts, building each child's word profile as Learner Mode would, and write
the aggregates to content/learner-engine.json, "a replay of held-out children from a public dataset".

    uv run scripts/learner/replay.py                     # needs <work>/judge-preds.jsonl (judge.py)

Profile rules (the same as the live profile, TN-02 5.5):
  * a word is mastered when its latest check says "correct", in progress otherwise;
  * a mistake caught is a clip the examiner marked misread that the judge called "close" or "wrong";
    it was hidden by dictation when any dictation system that ran on the clip wrote the prompt;
  * Dictionary suggestions are the child's words in progress (English and Hindi words, not letters
    or sentences): the words Flow should be ready to hear from him;
  * the mastery curve is the share of the words seen so far that are mastered, after each child's
    k-th check, averaged over the children with at least k checks (points with 30 or more children).
Guard flags: L2's guard.py over every system's test transcripts, counted by kind, leaving out the
transcripts that are clean by construction (bench.py's false-alarm set). These are what the guard
caught on real model output (mostly true hallucinations: Hindi repetition loops), never false alarms.
Order is the clip order inside each child (the order of the dataset's sequence list).
"""
from __future__ import annotations

import argparse
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bench_common as bc  # noqa: E402

LABEL = "a replay of held-out children from a public dataset"
CURVE_AT = [1, 2, 3, 5, 8, 10, 15, 20, 25, 30, 40, 50, 60]


def parse():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    bc.add_common_args(p)
    return p.parse_args()


def main():
    a = parse()
    P = bc.Paths(a)
    S, G = bc.scorer(), bc.guard()
    preds_path = P.work / "judge-preds.jsonl"
    man = bc.load_manifest(P.manifest)
    man_by = {m["clip_id"]: m for m in man}
    preds = ({r["clip_id"]: r for r in bc.read_jsonl(preds_path) if r.get("split") == "test" and r["clip_id"] in man_by}
             if preds_path.exists() else {})
    if not preds:
        bc.log("replay: no judge predictions yet (judge.py); writing the guard flags only")
    runs = bc.discover_runs(P.runs)
    snapped = defaultdict(set)  # clip -> dictation systems that wrote the prompt
    for sid in bc.DICTATION:
        if sid == "kid-asr" or sid not in runs:
            continue
        for cid, r in runs[sid]["rows"].items():
            m = man_by.get(cid)
            if m and m["split"] == "test" and S.match(bc.clean_text(r.get("text", "")), m["que_text"], m["item"], m["lang"]):
                snapped[cid].add(sid)

    by_child = defaultdict(list)
    for cid in sorted(preds):
        by_child[man_by[cid]["child"]].append(man_by[cid])
    profiles, curve = [], defaultdict(list)
    for child, items in sorted(by_child.items()):
        state, caught, hidden = {}, 0, 0
        for k, m in enumerate(items, 1):
            v = preds[m["clip_id"]]["verdict"]
            key = (m["lang"], m["item"], bc.pkey(m["que_text"]))
            state[key] = (v, m)
            if not m["is_correct"] and v != "correct":
                caught += 1
                if snapped.get(m["clip_id"]):
                    hidden += 1
            if k in CURVE_AT:
                curve[k].append(sum(1 for vv, _ in state.values() if vv == "correct") / len(state))
        mastered = [mm["que_text"] for vv, mm in state.values() if vv == "correct"]
        progress = [mm["que_text"] for vv, mm in state.values() if vv != "correct"]
        dictionary = [mm["que_text"] for vv, mm in state.values() if vv != "correct" and mm["item"] in ("W", "WD")]
        profiles.append({"child": child, "class": items[0]["class"], "checks": len(items), "mastered": mastered,
                         "inProgress": progress, "caught": caught, "hiddenByDictation": hidden, "dictionary": dictionary})

    flags = None
    if G.available:
        # what the guard caught on real model output: every system's test transcripts except the ones that are
        # clean by construction (bench.py's false-alarm set: base-model text equal to the prompt on a correct read)
        flags = Counter()
        speech = bc.read_json(P.work / "speech.json", {}) or {}
        base = runs.get(bc.CLEAN_SOURCE, {}).get("rows", {})
        clean = bc.clean_set({c: {"match": S.match(bc.clean_text(r.get("text", "")), man_by[c]["que_text"], man_by[c]["item"],
                                                   man_by[c]["lang"])} for c, r in base.items() if c in man_by}, man_by)
        for sid, d in runs.items():
            for cid, r in d["rows"].items():
                m = man_by.get(cid)
                if not m or m["split"] != "test" or (sid == bc.CLEAN_SOURCE and cid in clean):
                    continue
                g = G.check(bc.clean_text(r.get("text", "")), who="child", audio_sec=m["duration"], speech_sec=speech.get(cid))
                for f in (g or {}).get("flags", []):
                    flags[f["kind"]] += 1
        flags = {k: int(flags.get(k, 0)) for k in ("crude", "hallucination", "personal", "borderline", "topic")}

    ex = [p for p in profiles if p["checks"] >= 10 and p["caught"] >= 1 and p["mastered"] and p["inProgress"]]
    ex.sort(key=lambda p: bc.stable_hash("replay-ex", p["child"]))
    examples = [{"child": p["child"], "mastered": p["mastered"][:8], "inProgress": p["inProgress"][:8], "caught": p["caught"]}
                for p in ex[:4]]
    report = bc.read_json(P.work / "judge-report.json", {}) or {}
    measured = P.real and S.official and G.available and bool(report)
    have = bool(profiles)
    engine = {
        "version": 1, "status": "measured" if (measured and have) else "partial", "label": LABEL,
        "children": len(profiles) if have else None,
        "wordsChecked": sum(p["checks"] for p in profiles) if have else None,
        "mastered": sum(len(p["mastered"]) for p in profiles) if have else None,
        "inProgress": sum(len(p["inProgress"]) for p in profiles) if have else None,
        "mistakesCaught": sum(p["caught"] for p in profiles) if have else None,
        "hiddenByDictation": sum(p["hiddenByDictation"] for p in profiles) if have and (snapped or any(
            s in runs for s in bc.DICTATION if s != "kid-asr")) else None,
        "dictionarySuggestions": sum(len(p["dictionary"]) for p in profiles) if have else None,
        "guardFlags": flags,
        "masteryCurve": [{"checks": k, "masteredShare": bc.r4(sum(v) / len(v)), "children": len(v)} for k, v in sorted(curve.items())
                         if len(v) >= 30] or None,
        "children_examples": examples or None,
    }
    bc.write_json(P.content("learner-engine.json"), engine)
    tmp = P.work / "replay-profiles.jsonl.tmp"
    tmp.write_text("".join(__import__("json").dumps(p, ensure_ascii=False) + "\n" for p in profiles), encoding="utf-8")
    tmp.replace(P.work / "replay-profiles.jsonl")
    bc.log(f"replay: {engine['children']} children, {engine['wordsChecked']} checks, {engine['mistakesCaught']} mistakes "
           f"caught, {engine['hiddenByDictation']} of them hidden by dictation; guard {G.source}; status {engine['status']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

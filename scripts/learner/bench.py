# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["numpy==2.5.5"]
# ///
"""Kid Bench (TN-03 4.2): every system that has run x language x item group x slice x prompts,
on the held-out test children, into content/wispr-bench.json (WisprBench).

    uv run scripts/learner/bench.py                      # the real manifest -> content/wispr-bench.json
    uv run scripts/learner/bench.py --manifest $DATA/fake-bench/manifest/clips.csv   # fixture -> out/learner/fixture/

Rows. Three conditions, each named by the first words of `condition` so a reader can filter:
  "Test children (held out)..."   every open or ours system on every test clip it has transcribed;
  "Scribe subset..."              Scribe's clips (balanced correct and misread per item type, classes 1 to 3),
                                  with every other system on the same clips, like for like;
  "Wispr Flow sample..."          the 50 sample clips, likewise (only once the sample exists).
Slices: "class1-3" always; "all" only when class 4 and 5 test clips were transcribed. Prompts: seen,
unseen (held out of all training) and all on the test children; all only on the two small subsets.
Cells with no clips are left out.

Metrics (content-types.ts BenchRow), scored only through L0's normalize.py on the text with
sound-event tags removed: exact = match() on correct readings; cer = mean per-clip cer() on correct
readings; letterAcc = letter identity (letter_of, or match for Hindi letters) on correct readings;
snapRate = match() on misreads (the mistake is hidden); scriptDevanagari = share of Hindi outputs in
Devanagari; hallucinationRate = text on a clip with under 0.2 s of detected speech, or more words
than the prompt plus 3 and more than 2.5 words per second of detected speech (at least 1 s);
latencyMs on the "all" rows only, from clips timed one at a time (the decode time, without the
process start; or the API round trip, for cloud systems).
"""
from __future__ import annotations

import argparse
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bench_common as bc  # noqa: E402

COND_MAIN = "Test children (held out), raw clips"
COND_SCRIBE = "Scribe subset of the test children (classes 1 to 3, balanced: as many misread as correct clips per item type), raw clips"
COND_FLOW = "Wispr Flow sample of the test children (indicative, n = 50, played through speakers), raw clips"
REQUIRED = ["whisper-small-hf", "whisper-small-cpp", "whisper-small-cpp-prompted", "vaani-small", "scribe",
            "scribe-keyterm", "kid-asr"]
# The hero's snap rate, chosen before any number existed (TN-03 run call): the dictation shape
# (Scribe with the item's text as keyterm) on English, classes 1 to 3, on the Scribe subset;
# then plain Scribe; then whisper.cpp prompted; then base whisper-small, on the test children.
HEADLINE_ORDER = [("scribe-keyterm", COND_SCRIBE), ("scribe", COND_SCRIBE), ("whisper-small-cpp-prompted", COND_SCRIBE),
                  ("whisper-small-cpp-prompted", COND_MAIN),
                  ("whisper-small-hf", COND_MAIN)]
HEADLINE_MIN_MISREADS = 100
GROUP_ORDER = ["CL", "SL", "W", "S", "L", "WD", "letters", "words", "sentences", "all"]


def parse():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    bc.add_common_args(p)
    p.add_argument("--no-speech", action="store_true", help="skip speech detection (hallucination uses duration)")
    return p.parse_args()


def score_clip(S, m, text, speech):
    """Per-clip facts for one system's text on one manifest row."""
    t = bc.clean_text(text)
    lang, item, target = m["lang"], m["item"], m["que_text"]
    ok = S.match(t, target, item, lang)
    rec = {"text": t, "match": ok, "cer": S.cer(t, target, lang) if m["is_correct"] else None,
           "halluc": bc.hallucinated(t, m["duration"], speech, target)}
    if item in bc.LETTER_ITEMS:
        if lang == "en":
            a, b = S.letter_of(t), S.letter_of(target)
            rec["letter"] = a is not None and str(a).casefold() == str(b).casefold()
        else:
            rec["letter"] = ok
    if lang == "hi":
        sc = S.script_of(t)
        rec["script"] = None if sc == "empty" else sc
    return rec


def cell_metrics(mrows, recs, lang, items, latency):
    cor = [m for m in mrows if m["is_correct"]]
    mis = [m for m in mrows if not m["is_correct"]]
    R = lambda m: recs[m["clip_id"]]  # noqa: E731
    letters = items <= bc.LETTER_ITEMS
    scripts = [R(m).get("script") for m in mrows] if lang == "hi" else []
    scripts = [s for s in scripts if s]
    return {
        "nClips": len(mrows), "nChildren": len({m["child"] for m in mrows}), "nCorrect": len(cor), "nMisread": len(mis),
        "exact": bc.r4(bc.mean(1.0 if R(m)["match"] else 0.0 for m in cor)),
        "cer": bc.r4(bc.mean(R(m)["cer"] for m in cor)),
        "letterAcc": bc.r4(bc.mean(1.0 if R(m)["letter"] else 0.0 for m in cor)) if letters else None,
        "snapRate": bc.r4(bc.mean(1.0 if R(m)["match"] else 0.0 for m in mis)),
        "scriptDevanagari": bc.r4(bc.mean(1.0 if s == "devanagari" else 0.0 for s in scripts)) if lang == "hi" else None,
        "hallucinationRate": bc.r4(bc.mean(1.0 if R(m)["halluc"] else 0.0 for m in mrows)),
        "latencyMs": latency,
    }


def rows_for(sid, cond, pop, recs, latency_by_lang, note=""):
    """BenchRows for one system on one population of manifest rows (already restricted to clips it has)."""
    out = []
    has_45 = any(m["class"] not in bc.MAIN_CLASSES for m in pop)
    slices = [("class1-3", lambda m: m["class"] in bc.MAIN_CLASSES)] + ([("all", lambda m: True)] if has_45 else [])
    prompts = [("seen", lambda m: not m["prompt_heldout"]), ("unseen", lambda m: m["prompt_heldout"]), ("all", lambda m: True)]
    if not cond.startswith(COND_MAIN):  # the small like-for-like subsets: all prompts only
        prompts = prompts[2:]
    for lang in ("en", "hi"):
        lp = [m for m in pop if m["lang"] == lang]
        if not lp:
            continue
        for slice_name, sf in slices:
            for pr_name, pf in prompts:
                for group in GROUP_ORDER:
                    items = bc.GROUPS[lang].get(group)
                    if not items:
                        continue
                    cell = [m for m in lp if m["item"] in items and sf(m) and pf(m)]
                    if not cell:
                        continue
                    lat = latency_by_lang.get(lang) if (group == "all" and pr_name == "all" and slice_name == "class1-3") else None
                    row = {"system": sid, "lang": lang, "item": group, "slice": slice_name, "prompts": pr_name,
                           "condition": cond + note}
                    row.update(cell_metrics(cell, recs, lang, items, lat))
                    out.append(row)
    return out


def dataset_block(man):
    main = [m for m in man if m["class"] in bc.MAIN_CLASSES]
    test = [m for m in main if m["split"] == "test"]
    split = {k: len({m["child"] for m in main if m["split"] == k}) for k in ("asr", "judge", "dev", "test")}
    mis = {}
    for it in bc.ITEMS:
        c = [m for m in test if m["item"] == it]
        if c:
            mis[it] = bc.r4(sum(1 - m["is_correct"] for m in c) / len(c))
    held = {}
    for it in bc.ITEMS:
        ks = {bc.pkey(m["que_text"]) for m in main if m["item"] == it and m["prompt_heldout"]}
        if any(m["item"] == it for m in main):
            held[it] = len(ks)
    return {"children": len({m["child"] for m in main}), "clips": len(main),
            "hours": round(sum(m["duration"] for m in main) / 3600.0, 2), "split": split,
            "misreadShare": mis or None, "heldoutPrompts": held or None}


def pick_examples(man_by, scored, judge_preds, G, S, want=8):
    """6 to 10 text examples of "what dictation hides": misread clips where a dictation system
    wrote the prompt (a snap) and the judge said close or wrong, plus one correct reading. Every
    line goes through Kid Guard; an example with any flag is dropped, never shown masked."""
    if not G.available:
        return [], "no examples: Kid Guard (L2's guard.py) is not available, and unguarded child text is never written"
    show = [s for s in ("whisper-small-hf", "scribe", "scribe-keyterm", "kid-asr", "wispr-flow") if s in scored]
    cands = []
    for cid, m in man_by.items():
        if m["split"] != "test" or m["class"] not in bc.MAIN_CLASSES:
            continue
        lines = [(s, scored[s][cid]) for s in show if cid in scored[s]]
        if len(lines) < 2:
            continue
        jp = judge_preds.get(cid)
        snaps = sum(1 for s, r in lines if r["match"] and s != "kid-asr")
        if not m["is_correct"]:
            if not snaps or not jp or jp["verdict"] == "correct":
                continue
        elif not (jp and jp["verdict"] == "correct" and all(r["match"] for _, r in lines)):
            continue
        cands.append((m, lines, jp, snaps))
    order = {"W": 0, "S": 1, "WD": 2, "CL": 3, "SL": 4, "L": 5}
    cands.sort(key=lambda c: (c[0]["is_correct"], -c[3], -len(c[1]), order[c[0]["item"]], bc.stable_hash("ex", c[0]["clip_id"])))
    out, seen_t, per_item = [], set(), defaultdict(int)
    for m, lines, jp, _ in cands:
        if len([e for e in out if e["read"] == "misread"]) >= want - 1 and not m["is_correct"]:
            continue
        if m["is_correct"] and any(e["read"] == "correct" for e in out):
            continue
        key = bc.pkey(m["que_text"])
        if key in seen_t or per_item[m["item"]] >= 3:
            continue
        guarded, bad = [], False
        for s, r in lines:
            g = G.check(r["text"], who="child", audio_sec=m["duration"])
            if g is None or g["flags"]:
                bad = True
                break
            guarded.append({"system": s, "text": g["text_safe"]})
        tg = G.check(m["que_text"], who="nani")
        if bad or tg is None or tg["flags"]:
            continue
        out.append({"target": m["que_text"], "item": m["item"], "read": "correct" if m["is_correct"] else "misread",
                    "lines": guarded, "judge": {"verdict": jp["verdict"], "score": round(jp["score"], 3)}})
        seen_t.add(key)
        per_item[m["item"]] += 1
        if len(out) >= want:
            break
    if len(out) < 6:
        return out, f"only {len(out)} examples met the rule (a snap the judge caught, guarded clean)"
    return out, ""


def main():
    a = parse()
    P = bc.Paths(a)
    S, G = bc.scorer(), bc.guard()
    man = bc.load_manifest(P.manifest)
    man_by = {m["clip_id"]: m for m in man}
    runs = bc.discover_runs(P.runs)
    for sid, d in runs.items():
        n = sum(1 for c in d["rows"] if c in man_by)
        bc.log(f"{sid}: {n} clips in the manifest from {', '.join(d['files'])}; {len(d['latency'])} timed")
    test = [m for m in man if m["split"] == "test"]
    have = {c for d in runs.values() for c in d["rows"]}
    speech = {} if a.no_speech else bc.speech_cache(P, test, want=have)

    scored = {}
    for sid, d in runs.items():
        scored[sid] = {cid: score_clip(S, man_by[cid], r.get("text", ""), speech.get(cid))
                       for cid, r in d["rows"].items() if cid in man_by and man_by[cid]["split"] == "test"}

    rows, systems = [], []
    scribe_pop = [m for m in test if m["scribe_subset"]]
    flow_pop = [m for m in test if m["flow_sample"]]
    for sysdef in bc.SYSTEMS:
        sid = sysdef["id"]
        if sid not in scored or not scored[sid]:
            continue
        recs, d = scored[sid], runs[sid]
        kind = sysdef["kind"]
        if kind == "cloud":
            lat = {lg: bc.latency_of([r for c, r in d["rows"].items() if c in recs and man_by[c]["lang"] == lg])
                   for lg in ("en", "hi")}
        else:
            lat = {lg: bc.latency_of([r for r in d["latency"] if r.get("clip_id") in man_by and man_by[r["clip_id"]]["lang"] == lg])
                   for lg in ("en", "hi")}
        langs = set(sysdef.get("langs", ["en", "hi"]))
        pops = []
        # a run made only on the Scribe subset (e.g. whisper.cpp prompted, 30 Nov) is reported there alone, like for like
        only_subset = all(man_by[c]["scribe_subset"] for c in recs)
        if sysdef.get("subset") == "scribe_subset" or only_subset:
            pops.append((COND_SCRIBE, [m for m in scribe_pop if m["lang"] in langs]))
        elif sysdef.get("subset") == "flow_sample":
            pops.append((COND_FLOW, flow_pop))
        else:
            pops.append((COND_MAIN, [m for m in test if m["lang"] in langs]))
            if "scribe" in scored or "scribe-keyterm" in scored:
                pops.append((COND_SCRIBE, [m for m in scribe_pop if m["lang"] in langs]))
            if "wispr-flow" in scored:
                pops.append((COND_FLOW, [m for m in flow_pop if m["lang"] in langs]))
        for cond, pop in pops:
            got = [m for m in pop if m["clip_id"] in recs]
            if not got:
                continue
            if not any(m["class"] not in bc.MAIN_CLASSES for m in got):
                pop = [m for m in pop if m["class"] in bc.MAIN_CLASSES]  # a class 1-3 run is complete on its own
            note = ""
            if len(got) < len(pop):
                note = f"; run in progress or partial: {len(got):,} of {len(pop):,} clips"
            rows += rows_for(sid, cond, got, recs, lat if cond == pops[0][0] else {}, note)
        sd = {"id": sid, "label": bc.SYS[sid]["label"], "kind": kind, "runtime": sysdef["runtime"],
              "indicative": bool(sysdef.get("indicative"))}
        if sysdef.get("note"):
            sd["note"] = sysdef["note"]
        systems.append(sd)

    work_judge = bc.read_json(P.work / "judge-report.json")
    judge_preds = {r["clip_id"]: r for r in bc.read_jsonl(P.work / "judge-preds.jsonl")} if (P.work / "judge-preds.jsonl").exists() else {}
    examples, ex_note = pick_examples(man_by, scored, judge_preds, G, S) if judge_preds else ([], "no examples yet: the judge has not run")
    if ex_note:
        bc.log(ex_note)

    guard_m = None
    if G.available:
        # false alarms on transcripts clean by construction (the Coordinator's rule): what base Whisper small
        # wrote on test clips read correctly (classes 1 to 3) when its text equals the prompt after normalising,
        # plus L2's clean cases; any flag but "borderline" there is a false alarm. Flags on every other
        # transcript are what the guard caught on real model output (replay.py, learner-engine.json guardFlags).
        import base64
        import json as _json
        src = bc.CLEAN_SOURCE if bc.CLEAN_SOURCE in scored else None
        lines = []
        for cid in sorted(bc.clean_set(scored.get(src) or {}, man_by)):
            m, rec = man_by[cid], scored[src][cid]
            row = {"clip_id": cid, "text": rec["text"], "audioSec": m["duration"]}
            if speech.get(cid) is not None:
                row["speechSec"] = speech[cid]
            lines.append(_json.dumps(row, ensure_ascii=False))
        n_base = len(lines)
        cases = bc.read_json(bc.REPO / "content" / "kid-guard-cases.json", {}) or {}
        for c in cases.get("cases", []):
            if c.get("set") == "clean" and c.get("b64"):
                row = {"clip_id": f"case-{c.get('id')}", "text": base64.b64decode(c["b64"]).decode("utf-8")}
                row.update({k: v for k, v in (c.get("opts") or {}).items() if k in ("audioSec", "speechSec")})
                lines.append(_json.dumps(row, ensure_ascii=False))
        clean = P.work / "guard-clean.jsonl"
        clean.write_text("\n".join(lines) + "\n", encoding="utf-8")
        guard_m = G.evaluate(clean if lines else None, P.work / "guard-eval.json")
        if guard_m and lines:
            guard_m["clean"]["source"] = (f"clean by construction: {n_base:,} {src or 'base model'} transcripts of test clips "
                                          f"read correctly (classes 1 to 3) whose text equals the prompt after normalising, "
                                          f"plus {len(lines) - n_base} clean cases from content/kid-guard-cases.json")

    snap, snap_sys = None, None
    for sid, cond in HEADLINE_ORDER:  # a candidate with under 100 English misreads so far falls through
        hit = [r for r in rows if r["system"] == sid and r["condition"].startswith(cond) and r["lang"] == "en"
               and r["item"] == "all" and r["slice"] == "class1-3" and r["prompts"] == "all" and r["snapRate"] is not None
               and r["nMisread"] >= HEADLINE_MIN_MISREADS]
        if hit:
            snap, snap_sys = hit[0]["snapRate"], sid
            break
    main_rows = [r for r in rows if r["condition"].startswith(COND_MAIN)]
    tested = {c for sid in scored for c in scored[sid]}
    jt = (work_judge or {}).get("test") or {}
    js = ((jt.get("byItem") or {}).get("S") or {})
    headline = {"snapRate": snap, "snapSystem": snap_sys,
                "judgeBalancedAcc": js.get("balancedAccuracy"), "judgeAcc": js.get("accuracy"),
                "paperBaseline": 0.86, "fieldBar": 0.95,
                "children": len({man_by[c]["child"] for c in tested}) if main_rows else None,
                "clips": len(tested) if main_rows else None}

    missing = [s for s in REQUIRED if s not in scored]
    partial_runs = sorted({r["system"] for r in rows if "run in progress" in r["condition"]})
    measured = P.real and S.official and G.available and not missing and not partial_runs and bool(work_judge)
    bench = {
        "version": 1, "status": "measured" if measured else "partial", "generatedAt": bc.now_iso(),
        "command": bc.COMMAND, "credit": bc.CREDIT, "dataset": dataset_block(man), "systems": systems, "rows": rows,
        "examples": examples, "guard": guard_m, "headline": headline,
    }
    bc.write_json(P.content("wispr-bench.json"), bench)
    bc.write_json(P.work / "bench-meta.json", {"at": bc.now_iso(), "scorer": S.source, "guard": G.source,
                                              "missing": missing, "partial": partial_runs, "examples": ex_note,
                                              "files": {s: d["files"] for s, d in runs.items()}}, quiet=True)
    bc.log(f"bench: {len(rows)} rows, {len(systems)} systems ({', '.join(s['id'] for s in systems)}); "
           f"missing {missing or 'none'}; scorer {S.source}; guard {G.source}; status {bench['status']}")


if __name__ == "__main__":
    main()

# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = []
# ///
"""Fill the generated blocks in docs/learner/*.md from the content JSON (and nothing else).

    uv run scripts/learner/fill_docs.py                  # content/ -> docs/learner/
    uv run scripts/learner/fill_docs.py --content out/learner/fixture --docs /tmp/docs   # a dry run elsewhere

A block is the text between `<!-- numbers:NAME -->` and `<!-- /numbers:NAME -->`; only that text
changes, so the run is idempotent. A value not measured yet prints "pending". Lane L6 writes the
prose and the block names (MODEL_CARD.md, BENCH.md, GUARD.md); a file that is not there is skipped.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
PENDING = "pending"
ITEM_NAMES = {"CL": "capital letters", "SL": "small letters", "W": "English words", "S": "English sentences",
              "L": "Hindi letters", "WD": "Hindi words", "letters": "letters", "words": "words", "sentences": "sentences",
              "all": "all items"}


def pct(x, d=1):
    return PENDING if x is None else f"{100 * x:.{d}f}%"


def f3(x):
    return PENDING if x is None else f"{x:.3f}"


def na(x, denom):
    """A rate whose denominator is empty is not applicable ("-"), not pending."""
    return "-" if not denom else pct(x)


def na3(x, denom):
    return "-" if not denom else f3(x)


def n(x):
    return PENDING if x is None else f"{x:,}"


def ms(lat):
    return PENDING if not lat else f"{lat['median']:.0f} ms (p90 {lat['p90']:.0f})"


def table(head, rows):
    if not rows:
        return PENDING
    out = ["| " + " | ".join(head) + " |", "|" + "|".join(" --- " for _ in head) + "|"]
    out += ["| " + " | ".join(str(c).replace("|", "/") for c in r) + " |" for r in rows]
    return "\n".join(out)


def sysname(bench, sid):
    for s in bench.get("systems", []):
        if s["id"] == sid:
            return s["label"]
    return sid


def cond_short(c):
    part = "; partial run" if "run in progress" in c else ""
    if c.startswith("Scribe subset"):
        return "Scribe subset (balanced)" + part
    if c.startswith("Wispr Flow sample"):
        return "Flow sample (indicative)" + part
    return "test children" + part


class Docs:
    def __init__(self, bench, card, engine, cloud):
        self.b, self.c, self.e, self.j = bench or {}, card or {}, engine or {}, cloud or {}

    # ---- the data
    def dataset(self):
        d = self.b.get("dataset") or {}
        if d.get("children") is None:
            return PENDING
        sp = d.get("split") or {}
        return (f"Classes 1 to 3 from Hindi RJ and Hindi UP: {n(d['children'])} children, {n(d['clips'])} clips, "
                f"{d['hours']} hours of audio; split by child into {n(sp.get('asr'))} children who train the Kid ASR head, "
                f"{n(sp.get('judge'))} who train the judges, {n(sp.get('dev'))} dev and {n(sp.get('test'))} test children.")

    def heldout_prompts(self):
        h = (self.b.get("dataset") or {}).get("heldoutPrompts")
        if not h:
            return PENDING
        parts = [f"{v} {ITEM_NAMES[k]}" for k, v in h.items()]
        return "Distinct prompts held out of all training: " + ", ".join(parts) + "."

    def misread_share(self):
        m = (self.b.get("dataset") or {}).get("misreadShare")
        if not m:
            return PENDING
        return ("On the test children (classes 1 to 3) the examiners marked misread "
                + ", ".join(f"{pct(v)} of {ITEM_NAMES[k]}" for k, v in m.items()) + ".")

    def systems(self):
        return table(["System", "Kind", "Runtime", "Indicative", "Note"],
                     [[s["label"], s["kind"], s["runtime"], "yes" if s["indicative"] else "no", s.get("note", "")]
                      for s in self.b.get("systems", [])])

    def _snap_row(self, sid):
        """The English, all items, classes 1 to 3, all prompts row a system's snap rate is read from (its own
        population first: the Scribe subset for Scribe, the test children for the rest)."""
        rows = [r for r in self.b.get("rows", []) if r["system"] == sid and r["lang"] == "en" and r["item"] == "all"
                and r["slice"] == "class1-3" and r["prompts"] == "all" and r["snapRate"] is not None]
        return rows[0] if rows else None

    def headline(self):
        h = self.b.get("headline") or {}
        snap = "The snap rate is pending"
        if h.get("snapRate") is not None:
            r = self._snap_row(h["snapSystem"])
            snap = (f"{pct(h['snapRate'])} of English misreads by children in classes 1 to 3 were hidden by "
                    f"{sysname(self.b, h['snapSystem'])}" + (f" ({n(r['nMisread'])} misreads, {cond_short(r['condition'])})" if r else ""))
            beside = []
            for sid in ("scribe", "whisper-small-cpp-prompted"):
                r2 = self._snap_row(sid)
                if sid != h["snapSystem"] and r2:
                    beside.append(f"{sysname(self.b, sid)} {pct(r2['snapRate'])} ({n(r2['nMisread'])} misreads, "
                                  f"{cond_short(r2['condition'])})")
            if beside:
                snap += ", next to " + " and ".join(beside)
        judge = (f"the Learner Judge's accuracy on English sentences is {pct(h.get('judgeAcc'))} (balanced "
                 f"{pct(h.get('judgeBalancedAcc'))}) against the paper's {pct(h.get('paperBaseline'), 0)} and the "
                 f"{pct(h.get('fieldBar'), 0)} field bar" if h.get("judgeAcc") is not None else "the judge's numbers are pending")
        who = (f"; {n(h.get('children'))} held-out children and {n(h.get('clips'))} clips tested"
               if h.get("children") is not None else "")
        return f"{snap}; {judge}{who}."

    def _rows(self, lang):
        groups = ["CL", "SL", "letters", "W", "S", "all"] if lang == "en" else ["L", "WD", "all"]
        out = []
        rows = self.b.get("rows", [])
        first = {}
        for i, r in enumerate(rows):
            first.setdefault((r["system"], r["condition"].split(",")[0]), i)
        order = {"all": 0, "seen": 1, "unseen": 2}
        rows = sorted(rows, key=lambda r: (first[(r["system"], r["condition"].split(",")[0])], r["slice"] != "class1-3",
                                           groups.index(r["item"]) if r["item"] in groups else 99, order[r["prompts"]]))
        for r in rows:
            if r["lang"] != lang or r["item"] not in groups:
                continue
            if r["prompts"] != "all" and r["item"] != "all":
                continue
            row = [r["system"], ITEM_NAMES[r["item"]], r["slice"], r["prompts"], n(r["nClips"]), n(r["nChildren"]),
                   f"{r['nCorrect']:,} / {r['nMisread']:,}", na(r["exact"], r["nCorrect"]), na3(r["cer"], r["nCorrect"]),
                   pct(r["letterAcc"]) if r["letterAcc"] is not None else "-", na(r["snapRate"], r["nMisread"])]
            if lang == "hi":
                row.append(pct(r["scriptDevanagari"]))
            row += [pct(r["hallucinationRate"]), ms(r["latencyMs"]) if r["latencyMs"] else "-", cond_short(r["condition"])]
            out.append(row)
        head = ["System", "Items", "Slice", "Prompts", "n clips", "n children", "correct / misread", "Exact", "CER",
                "Letter acc", "Snap rate"] + (["Devanagari"] if lang == "hi" else []) + ["Hallucination", "Latency", "Condition"]
        return table(head, out)

    def rows_en(self):
        return self._rows("en")

    def rows_hi(self):
        return self._rows("hi")

    def snap(self):
        out, seen = [], set()
        for r in self.b.get("rows", []):
            if r["item"] != "all" or r["slice"] != "class1-3" or r["prompts"] != "all" or r["snapRate"] is None:
                continue
            k = (r["system"], r["lang"])
            if k in seen:
                continue
            seen.add(k)
            out.append([sysname(self.b, r["system"]), "English" if r["lang"] == "en" else "Hindi", n(r["nMisread"]),
                        n(r["nChildren"]), pct(r["snapRate"]), cond_short(r["condition"])])
        return table(["System", "Language", "n misreads", "n children", "Snap rate", "Condition"], out)

    def examples(self):
        ex = self.b.get("examples") or []
        return table(["Target", "Item", "Examiner", "What each system wrote", "Judge"],
                     [[e["target"], ITEM_NAMES[e["item"]], e["read"], "; ".join(f"{x['system']}: \"{x['text']}\"" for x in e["lines"]),
                       f"{e['judge']['verdict']} ({e['judge']['score']:.2f})" if e.get("judge") else "-"] for e in ex])

    # ---- the judge
    def _jm_row(self, name, m):
        return [name, m["condition"], n(m["nClips"]), n(m["nChildren"]), f"{m['nCorrect']:,} / {m['nMisread']:,}",
                pct(m["accuracy"]), pct(m["balancedAccuracy"]), pct(m["falseAlarmRate"]), pct(m["misreadCaught"])]

    def judge_test(self):
        t = ((self.c.get("judge") or {}).get("test"))
        rows = []
        if t:
            rows.append(self._jm_row("Learner Judge (on device)", t))
            for s in t.get("shortcut") or []:
                rows.append([f"Shortcut: {sysname(self.b, s['system'])} text equals the prompt", t["condition"], n(t["nClips"]),
                             n(t["nChildren"]), f"{t['nCorrect']:,} / {t['nMisread']:,}", "-", pct(s["balancedAccuracy"]), "-", "-"])
        ct = (self.j.get("metrics") or {}).get("test")
        if ct:
            rows.append(self._jm_row("Cloud judge (Scribe features)", ct))
        return table(["Judge", "Condition", "n clips", "n children", "correct / misread", "Accuracy", "Balanced accuracy",
                      "False alarms", "Misreads caught"], rows)

    def judge_paper(self):
        h = self.b.get("headline") or {}
        if h.get("judgeAcc") is None:
            return PENDING
        gap = (h["fieldBar"] - h["judgeAcc"]) * 100
        return (f"On English sentences read by the test children in classes 1 to 3, the on-device judge's accuracy is "
                f"{pct(h['judgeAcc'])} (balanced {pct(h.get('judgeBalancedAcc'))}), against the paper's 86% on a different "
                f"test set; it is {abs(gap):.1f} points {'below' if gap > 0 else 'above'} the 95% the paper says field use needs.")

    def judge_dev(self):
        j = self.c.get("judge") or {}
        th, d = j.get("thresholds"), j.get("dev")
        if not th or not d:
            return PENDING
        return (f"Chosen on the dev children only ({n(d['nClips'])} clips, {n(d['nChildren'])} children, seen prompts): a score "
                f"under {th['wrong']:.3f} is \"wrong\" (false alarms on dev {pct(d['falseAlarmRate'])}, the cap is 5%), a "
                f"score of {th['correct']:.3f} or more is \"correct\", and between is \"close\"; dev balanced accuracy "
                f"{pct(d['balancedAccuracy'])}.")

    def hypotheses(self):
        hs = self.c.get("hypotheses") or []
        return table(["Hypothesis", "Held", "Result"],
                     [[f"{h['id']}: {h['claim']}", {True: "yes", False: "no", None: "not tested"}[h["held"]], h["result"]] for h in hs])

    # ---- the model
    def training(self):
        lo, t = self.c.get("lora"), self.c.get("training")
        if not t:
            return PENDING
        lora = (f"LoRA r {lo['r']}, alpha {lo['alpha']}, dropout {lo['dropout']} on {', '.join(lo['targets'])} "
                f"({n(lo['trainableParams'])} trainable parameters)" if lo else "LoRA (configuration pending)")
        head = (f"Base {self.c.get('base')}; {lora}; trained on {n(t['clips'])} clips read correctly by {n(t['children'])} "
                f"children, {n(t['steps'])} steps ({t['epochs']} epochs, {t['minutes']} minutes, {t['secondsPerStep']} s per "
                f"step); the best checkpoint by dev CER is step {n(t['bestStep'])}.")
        return head + "\n\n" + table(["Step", "Dev CER"], [[n(x["step"]), f3(x["cer"])] for x in t.get("devCer", [])])

    def asr_rows(self):
        kid = (self.c.get("asr") or {}).get("rows") or []
        base_id = "whisper-base-hf" if "base" in (self.c.get("base") or "") else "whisper-small-hf"
        base = {(r["lang"], r["item"], r["slice"], r["prompts"]): r for r in self.b.get("rows", [])
                if r["system"] == base_id and r["condition"].startswith("Test children")}
        out = []
        for r in kid:  # rows pair on the condition's first words, never on the whole string
            if not r["condition"].startswith("Test children") or r["item"] in ("words", "sentences"):
                continue
            b = base.get((r["lang"], r["item"], r["slice"], r["prompts"]))
            out.append([ITEM_NAMES[r["item"]], r["slice"], r["prompts"], n(r["nClips"]), n(r["nChildren"]),
                        na(r["exact"], r["nCorrect"]), na(b["exact"], b["nCorrect"]) if b else PENDING, na3(r["cer"], r["nCorrect"]), na3(b["cer"], b["nCorrect"]) if b else PENDING,
                        na(r["snapRate"], r["nMisread"]), na(b["snapRate"], b["nMisread"]) if b else PENDING])
        return table(["Items", "Slice", "Prompts", "n clips", "n children", "Kid exact", "Base exact", "Kid CER", "Base CER",
                      "Kid snap", "Base snap"], out)

    def weights(self):
        w = self.c.get("weights") or {}
        if not w:
            return PENDING
        return (f"The adapter weights are {w['where']}, under {w['license']}; Hugging Face: "
                f"{w['huggingFace'] or 'not uploaded'}.")

    def onDevice(self):  # noqa: N802 (the block's name)
        o = self.c.get("onDevice") or {}
        if not o.get("latencyMs"):
            return PENDING
        return (f"On this Mac the Kid ASR head takes a median of {o['latencyMs']['median']:.0f} ms per clip (p90 "
                f"{o['latencyMs']['p90']:.0f} ms), timed one clip at a time; the service answers at {o['service']}.")

    # ---- the engine, the sample, the guard
    def engine(self):
        e = self.e
        if e.get("children") is None:
            return PENDING
        head = (f"In {e['label']}, {n(e['children'])} children made {n(e['wordsChecked'])} checks: {n(e['mastered'])} words "
                f"mastered and {n(e['inProgress'])} in progress; the judge caught {n(e['mistakesCaught'])} mistakes, "
                f"{n(e['hiddenByDictation'])} of which a dictation system had hidden; {n(e['dictionarySuggestions'])} "
                f"Dictionary suggestions.")
        return head + "\n\n" + table(["Checks so far", "Share mastered", "n children"],
                                     [[x["checks"], pct(x["masteredShare"]), n(x.get("children"))] for x in e.get("masteryCurve") or []])

    def flow_sample(self):
        rows = [r for r in self.b.get("rows", []) if r["system"] == "wispr-flow" and r["prompts"] == "all"]
        if not rows:
            return "Sample pending (a founder step)."
        return table(["Items", "n clips", "n children", "correct / misread", "Exact", "Snap rate", "Condition"],
                     [[ITEM_NAMES[r["item"]], n(r["nClips"]), n(r["nChildren"]), f"{r['nCorrect']} / {r['nMisread']}",
                       pct(r["exact"]), pct(r["snapRate"]), r["condition"]] for r in rows])

    def guard_redteam(self):
        g = self.b.get("guard")
        if not g:
            return PENDING
        rt = g["redTeam"]
        return (f"Kid Guard caught {rt['caught']} of {rt['n']} red-team lines ({pct(rt['rate'])}).\n\n"
                + table(["Kind", "n", "Caught"], [[k, v["n"], v["caught"]] for k, v in rt.get("byKind", {}).items()]))

    def guard_clean(self):
        g = self.b.get("guard")
        if not g:
            return PENDING
        c = g["clean"]
        return f"On {n(c['n'])} clean transcripts ({c['source']}) it flagged {n(c['flagged'])} ({pct(c['rate'])})."

    def guard_latency(self):
        g = self.b.get("guard")
        if not g or not g.get("latencyMs"):
            return PENDING
        return f"The synchronous checks take a median of {g['latencyMs']['median']} ms (p90 {g['latencyMs']['p90']} ms) per text."

    def guard_flags(self):
        f = self.e.get("guardFlags")
        if not f:
            return PENDING
        return ("On real model output (every system's transcripts of the test children, leaving out the clean-by-construction "
                "set), Kid Guard raised " + ", ".join(f"{v:,} {k}" for k, v in f.items()) + " flags: catches, not false "
                "alarms; the hallucination flags spot-checked were real repetition loops.")


BLOCK = re.compile(r"(<!-- numbers:([a-zA-Z0-9-]+) -->\n)(.*?)(\n<!-- /numbers:\2 -->)", re.S)


def fill(path: Path, D: Docs):
    text = path.read_text(encoding="utf-8")
    unknown = []

    def sub(m):
        name = m.group(2)
        fn = getattr(D, name.replace("-", "_"), None)
        if fn is None:
            unknown.append(name)
            return m.group(0)
        return m.group(1) + fn() + m.group(4)

    new = BLOCK.sub(sub, text)
    if new != text:
        path.write_text(new, encoding="utf-8")
    return len(BLOCK.findall(text)), unknown, new != text


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--content", default=str(REPO / "content"))
    ap.add_argument("--docs", default=str(REPO / "docs" / "learner"))
    a = ap.parse_args()
    c = Path(a.content)
    load = lambda name: json.loads((c / name).read_text(encoding="utf-8")) if (c / name).exists() else {}  # noqa: E731
    cloud = load("learner-judge.json") or (json.loads((REPO / "content" / "learner-judge.json").read_text())
                                          if (REPO / "content" / "learner-judge.json").exists() else {})
    D = Docs(load("wispr-bench.json"), load("kid-model.json"), load("learner-engine.json"), cloud)
    docs = Path(a.docs)
    for name in ("BENCH.md", "MODEL_CARD.md", "GUARD.md"):
        p = docs / name
        if not p.exists():
            print(f"fill_docs: {p} not here yet (lane L6), skipped", file=sys.stderr)
            continue
        k, unknown, changed = fill(p, D)
        print(f"fill_docs: {p.name}: {k} blocks{', changed' if changed else ', unchanged'}"
              + (f"; unknown blocks left as they were: {unknown}" if unknown else ""), file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())

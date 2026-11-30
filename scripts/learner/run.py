# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = []
# ///
"""One command from the manifest to the numbers (TN-03 4.5):

    uv run scripts/learner/run.py all                    # every stage in order
    uv run scripts/learner/run.py bench                  # one stage (or several: bench judge card)
    uv run scripts/learner/run.py all --manifest $DATA/fake-bench/manifest/clips.csv   # the synthetic fixture

Stages, in order: libs, data, baselines, scribe, train, kid-eval, judge, cloud-judge, bench, guard,
replay, card, docs, numbers, check.

  libs        copies the other lanes' modules (L0's normalize.py, L2's guard.py) from their pushed
              branches into out/learner/lib/ when they are not merged into this checkout yet
  data        L0's data_build.py all; skipped when the manifest's READY exists (unless --force)
  baselines   GPU (L1a's gpu_queue.sh baselines); skipped when the base runs exist
  scribe      cloud (L2's scribe_batch.py); skipped when scribe.jsonl and scribe-keyterm.jsonl exist
  train       GPU (gpu_queue.sh train); skipped when <models>/<model>/best exists
  kid-eval    GPU (gpu_queue.sh kid); skipped when the kid runs with --features exist
  judge       judge.py: the on-device Learner Judge, its thresholds and its test metrics
  cloud-judge L2's cloud_judge.py (content/learner-judge.json), when it is merged
  bench       bench.py: content/wispr-bench.json
  guard       L2's guard.py --eval (bench.py also reads it into wispr-bench.json's guard)
  replay      replay.py: content/learner-engine.json
  card        kid_card.py: content/kid-model.json, H1 to H5
  docs        fill_docs.py: the generated blocks in docs/learner/*.md
  numbers     node scripts/wispr/numbers.mjs (the README and docs/deck/numbers.json), real data only
  check       bench_check.py: the three content files against content-types.ts

GPU and paid stages never start on their own: a missing GPU output needs --gpu (and no GPU job
running), a missing Scribe run needs --cloud. --force reruns a stage whose outputs exist.
"""
from __future__ import annotations

import argparse
import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bench_common as bc  # noqa: E402

STAGES = ["libs", "data", "baselines", "scribe", "train", "kid-eval", "judge", "cloud-judge", "bench", "guard",
          "replay", "card", "docs", "numbers", "check"]
GPU_JOB = {"baselines": "baselines", "train": "train", "kid-eval": "kid"}


def parse():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("stages", nargs="+", help="all, or stage names")
    bc.add_common_args(p)
    p.add_argument("--force", action="store_true", help="rerun stages whose outputs exist")
    p.add_argument("--gpu", action="store_true", help="allow GPU stages to start (one job at a time)")
    p.add_argument("--cloud", action="store_true", help="allow the paid Scribe stage to start")
    return p.parse_args()


def passthrough(a):
    out = ["--manifest", a.manifest]
    for k in ("runs", "out", "work", "models"):
        v = getattr(a, k)
        if v:
            out += [f"--{k}", v]
    return out


def sh(cmd, **kw):
    bc.log("$", " ".join(str(c) for c in cmd))
    return subprocess.run([str(c) for c in cmd], cwd=str(bc.REPO), **kw).returncode


def uv(script, args):
    return sh(["uv", "run", "-q", HERE / script, *args])


def gpu_busy():
    r = subprocess.run(["pgrep", "-f", "asr_hf.py|asr_cpp.py|train_kid.py|whisper-cli|gpu_queue.sh"],
                       capture_output=True, text=True)
    return [x for x in r.stdout.split() if x.strip() and int(x) != os.getpid()]


def has_runs(P, prefixes):
    return any(any(p.name.startswith(x) for x in prefixes) for p in P.runs.glob("*.jsonl")) if P.runs.exists() else False


def gpu_stage(name, a, P, done):
    if done and not a.force:
        bc.log(f"{name}: outputs exist, skipped")
        return 0
    queue = HERE / "gpu_queue.sh"
    if not a.gpu:
        bc.log(f"{name}: GPU outputs missing; not started (pass --gpu, or run `bash scripts/learner/gpu_queue.sh "
               f"{GPU_JOB[name]}` from the frozen worktree)")
        return 0
    busy = gpu_busy()
    if busy:
        bc.log(f"{name}: a GPU job is running (pids {', '.join(busy)}); not started")
        return 1
    if not queue.exists():
        bc.log(f"{name}: scripts/learner/gpu_queue.sh is not merged here (lane L1a); not started")
        return 1
    return sh(["bash", queue, GPU_JOB[name]])


def main():
    a = parse()
    want = STAGES if "all" in a.stages else a.stages
    bad = [s for s in want if s not in STAGES]
    if bad:
        sys.exit(f"unknown stages {bad}; stages: {', '.join(STAGES)}")
    P = bc.Paths(a)
    args = passthrough(a)
    failed = []
    for st in [s for s in STAGES if s in want]:
        bc.log(f"== {st}")
        rc = 0
        if st == "libs":
            bc.log("libs:", bc.fetch_libs())
        elif st == "data":
            if (P.manifest.parent / "READY").exists() and not a.force:
                bc.log("data: the manifest is READY, skipped")
            elif (HERE / "data_build.py").exists():
                rc = uv("data_build.py", ["all"])
            else:
                bc.log("data: data_build.py is not merged here (lane L0); skipped")
        elif st == "baselines":
            rc = gpu_stage(st, a, P, has_runs(P, ["hf-small-test", "cpp-small-test", "vaani-small-test"]))
        elif st == "train":
            rc = gpu_stage(st, a, P, any((P.models / m / "best" / "adapter_config.json").exists() for m in ("small", "base")))
        elif st == "kid-eval":
            rc = gpu_stage(st, a, P, has_runs(P, ["kid-small-test", "kid-base-test"]))
        elif st == "scribe":
            done = (P.runs / "scribe.jsonl").exists() and (P.runs / "scribe-keyterm.jsonl").exists()
            if done and not a.force:
                bc.log("scribe: scribe.jsonl and scribe-keyterm.jsonl exist (resumable runs are L2's), skipped")
            elif not a.cloud:
                bc.log("scribe: not started (paid; pass --cloud, or run L2's scribe_batch.py)")
            elif (HERE / "scribe_batch.py").exists():
                rc = uv("scribe_batch.py", [])
            else:
                bc.log("scribe: scribe_batch.py is not merged here (lane L2); skipped")
        elif st == "judge":
            rc = uv("judge.py", args)
        elif st == "cloud-judge":
            if (HERE / "cloud_judge.py").exists() and P.real:
                rc = uv("cloud_judge.py", [])
            else:
                bc.log("cloud-judge: cloud_judge.py is not merged here (lane L2), or this is the fixture; skipped")
        elif st == "bench":
            rc = uv("bench.py", args)
        elif st == "guard":
            g = bc.guard()
            m = bc.read_json(P.work / "guard-eval.json")
            bc.log("guard:", g.source + "; " + (f"red team {m['redTeam']['caught']}/{m['redTeam']['n']}, clean "
                                               f"{m['clean']['flagged']}/{m['clean']['n']} (bench.py ran guard.py --eval)"
                                               if m else "no evaluation yet (bench.py runs guard.py --eval)"))
        elif st == "replay":
            rc = uv("replay.py", args)
        elif st == "card":
            rc = uv("kid_card.py", args)
        elif st == "docs":
            rc = uv("fill_docs.py", ["--content", P.out] + ([] if P.out == bc.CONTENT.resolve() else
                                                            ["--docs", P.work / "docs"]))
        elif st == "numbers":
            mjs = bc.REPO / "scripts" / "wispr" / "numbers.mjs"
            if P.out == bc.CONTENT.resolve() and mjs.exists():
                rc = sh(["node", mjs])
            else:
                bc.log("numbers: skipped (numbers.mjs not merged here, or not the real content)")
        elif st == "check":
            rc = uv("bench_check.py", [P.out])
        if rc:
            failed.append(st)
            bc.log(f"{st}: exit {rc}")
    bc.log("run: done" + (f"; failed: {failed}" if failed else ""))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())

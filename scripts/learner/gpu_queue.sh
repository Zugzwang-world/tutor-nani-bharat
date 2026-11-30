#!/bin/bash
# The GPU queue for TN-03 (lane L1a): one job at a time, each with its own log in
# $DATA/logs/<job>.log, and a start/end line per job in $DATA/logs/queue.log.
# Run it from a frozen worktree (the Coordinator), in the background. bash 3.2 safe.
#
#   bash scripts/learner/gpu_queue.sh baselines  # (a) class 1-3 test: base whisper-small and whisper-base in
#                                                #     transformers, whisper.cpp as shipped and prompted, Vaani (Hindi), latency
#   bash scripts/learner/gpu_queue.sh train      # (b) the Kid ASR head, --stop-at $STOP_AT (default 16:00)
#   bash scripts/learner/gpu_queue.sh kid        # (c) the kid adapter on class 1-3 test, judge, dev with --features
#   bash scripts/learner/gpu_queue.sh more       # (d) the dev baselines, then every system on class 4-5 test
#   bash scripts/learner/gpu_queue.sh timing     # C1: 50 training steps
#
# Env: LEARNER_DATA (default /Users/hrishikesh/code/tutor-nani-bharat-data), STOP_AT (16:00),
# KID_MODEL (base: C1 timing, small did not fit one epoch), KID_BATCH (16), LEARNER_DISK_FLOOR (10 GB; a job below it is skipped).
# Run files: $DATA/runs/<system>-<split>.jsonl; class 4-5 test rows append to the same -test files.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
DATA="${LEARNER_DATA:-/Users/hrishikesh/code/tutor-nani-bharat-data}"
LOGS="$DATA/logs"
QLOG="$LOGS/queue.log"
FLOOR="${LEARNER_DISK_FLOOR:-10}"
STOP_AT="${STOP_AT:-16:00}"
KID_MODEL="${KID_MODEL:-base}"
KID_BATCH="${KID_BATCH:-16}"
ADAPTER="$DATA/models/kid/$KID_MODEL/best"
export LEARNER_DATA="$DATA" HF_HOME="$DATA/hf"
mkdir -p "$LOGS"

HF="uv run -q $HERE/asr_hf.py"
CPP="uv run -q $HERE/asr_cpp.py"
TRAIN="uv run -q $HERE/train_kid.py"

note() { echo "$(date '+%F %T') $*" | tee -a "$QLOG"; }
free_gb() { df -g "$DATA" | awk 'NR==2 {print $4}'; }

job() {  # job NAME COMMAND...   (runs even when an earlier job failed; logs the exit code)
  name="$1"; shift
  free=$(free_gb)
  if [ "$free" -lt "$FLOOR" ]; then note "SKIP $name: disk $free GB < $FLOOR GB"; return 1; fi
  note "START $name (disk $free GB): $*"
  t0=$(date +%s)
  "$@" >> "$LOGS/$name.log" 2>&1
  rc=$?
  note "END $name rc=$rc $(( $(date +%s) - t0 ))s"
  return $rc
}

need() {  # need FILE: stop unless the marker exists
  if [ ! -f "$1" ]; then note "STOP: $1 is missing"; exit 1; fi
}

caffeinate -i -w $$ &  # keep the Mac awake while the queue runs

T13="--split test --classes 1-3"
T45="--split test --classes 4-5"

case "${1:-}" in
  baselines)
    need "$DATA/manifest/READY"
    note "QUEUE baselines (a): class 1-3 test"
    job hf-small-test           $HF  --model small $T13 --run hf-small-test
    job hf-base-test            $HF  --model base  $T13 --run hf-base-test
    job cpp-small-test          $CPP --mode shipped  $T13 --run cpp-small-test
    job cpp-small-prompted-test $CPP --mode prompted $T13 --run cpp-small-prompted-test
    job vaani-small-test        $HF  --model vaani --lang hi $T13 --run vaani-small-test
    job lat-hf-small            $HF  --model small $T13 --latency-sample 50 --run lat-hf-small
    job lat-hf-base             $HF  --model base  $T13 --latency-sample 50 --run lat-hf-base
    job lat-cpp-small           $CPP --mode shipped  $T13 --latency-sample 50 --run lat-cpp-small
    job lat-cpp-small-prompted  $CPP --mode prompted $T13 --latency-sample 50 --run lat-cpp-small-prompted
    job lat-vaani-small         $HF  --model vaani --lang hi $T13 --latency-sample 50 --run lat-vaani-small
    note "QUEUE baselines done"
    ;;
  train)
    need "$DATA/manifest/READY"
    note "QUEUE train (b): $KID_MODEL, batch $KID_BATCH, stop at $STOP_AT"
    job "train-kid-$KID_MODEL" $TRAIN --model "$KID_MODEL" --batch "$KID_BATCH" --stop-at "$STOP_AT"
    ;;
  kid)
    need "$DATA/manifest/READY"
    need "$ADAPTER/adapter_model.safetensors"
    note "QUEUE kid (c): $ADAPTER on class 1-3 test, judge, dev"
    K="--model $KID_MODEL --adapter $ADAPTER --features"
    job "kid-$KID_MODEL-test"  $HF $K $T13 --run "kid-$KID_MODEL-test"
    job "kid-$KID_MODEL-judge" $HF $K --split judge --classes 1-3 --run "kid-$KID_MODEL-judge"
    job "kid-$KID_MODEL-dev"   $HF $K --split dev --classes 1-3 --run "kid-$KID_MODEL-dev"
    job "lat-kid-$KID_MODEL"   $HF --model "$KID_MODEL" --adapter "$ADAPTER" $T13 --latency-sample 50 --run "lat-kid-$KID_MODEL"
    note "QUEUE kid done"
    ;;
  more)
    need "$DATA/manifest/READY"
    note "QUEUE more (d): dev baselines, then class 4-5 test"
    job hf-small-dev            $HF  --model small --split dev --run hf-small-dev
    job hf-base-dev             $HF  --model base  --split dev --run hf-base-dev
    job cpp-small-dev           $CPP --mode shipped --split dev --run cpp-small-dev
    job vaani-small-dev         $HF  --model vaani --lang hi --split dev --run vaani-small-dev
    if [ -f "$DATA/manifest/READY2" ]; then
      job hf-small-test45           $HF  --model small $T45 --run hf-small-test
      job hf-base-test45            $HF  --model base  $T45 --run hf-base-test
      job cpp-small-test45          $CPP --mode shipped  $T45 --run cpp-small-test
      job cpp-small-prompted-test45 $CPP --mode prompted $T45 --run cpp-small-prompted-test
      job vaani-small-test45        $HF  --model vaani --lang hi $T45 --run vaani-small-test
      if [ -f "$ADAPTER/adapter_model.safetensors" ]; then
        job "kid-$KID_MODEL-test45" $HF --model "$KID_MODEL" --adapter "$ADAPTER" --features $T45 --run "kid-$KID_MODEL-test"
      fi
    else
      note "SKIP class 4-5 test: $DATA/manifest/READY2 is missing"
    fi
    note "QUEUE more done"
    ;;
  timing)
    need "$DATA/manifest/READY"
    job "timing-$KID_MODEL" $TRAIN --model "$KID_MODEL" --batch "$KID_BATCH" --timing 50 --window "${WINDOW:-14:00-16:00}"
    tail -1 "$DATA/models/kid/timing.jsonl"
    ;;
  *)
    sed -n '2,20p' "$0"
    exit 2
    ;;
esac

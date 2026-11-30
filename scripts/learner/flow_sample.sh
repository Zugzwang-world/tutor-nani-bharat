#!/bin/bash
# The Wispr Flow loopback sample (TN-02 5.6), run attended by the founder at the stage Mac.
# 1. Open https://tutor-nani-bharat.vercel.app/wispr-flow/bench (it loads the 50 clip ids) and click its text box.
# 2. Run this script in a terminal beside it. For each clip it prints the id, counts down, then plays the clip at moderate
#    volume with afplay. Press Ctrl+Enter on the page before each clip (it marks the clip), press Flow's key when the count
#    reaches 1, and press it again when the clip ends. Flow's paste lands in the page's box and is logged against the clip.
# 3. When done, press "Copy JSON" on the page and save it as $DATA/runs/wispr-flow-sample.json; the bench script reads it.
# Clips never leave the Mac except through Flow itself (Flow transcribes what it hears through the microphone).
DATA="${LEARNER_DATA:-$HOME/code/tutor-nani-bharat-data}"
HERE="$(cd "$(dirname "$0")" && pwd)"
CLIPS="$HERE/../../apps/web/public/wispr-bench-clips.json"
ids=$(python3 -I -c "import json,sys; print(' '.join(c['id'] for c in json.load(open(sys.argv[1]))['clips']))" "$CLIPS")
n=0
for id in $ids; do
  n=$((n+1)); wav=$(python3 -I -c "import csv,sys; print(next(r['wav'] for r in csv.DictReader(open(sys.argv[1])) if r['clip_id']==sys.argv[2]))" "$DATA/manifest/clips.csv" "$id")
  [ -f "$DATA/$wav" ] || { echo "missing $id"; continue; }
  printf "\n[%d/50] %s — Ctrl+Enter on the page, then Flow's key at 1\n" "$n" "$id"
  for c in 3 2 1; do printf "%s " "$c"; sleep 1; done; echo
  afplay -v 0.6 "$DATA/$wav"; sleep 2.5
  printf "press Flow's key to stop; Enter for the next clip "; read -r _
done

#!/usr/bin/env bash
# The check for every render (TN-05 section 8, step 8), then the copy:
#   scripts/video/promote.sh out/video/cut2/cut2.mp4 [out/video/demo.mp4]
# Passes when ffprobe opens the file, it runs 170 s or less, the video is 1920x1080 and there is an audio stream.
# Only then is it copied over demo.mp4. Prints one line either way.
set -eo pipefail
SRC="$1"
DST="${2:-$(cd "$(dirname "$0")/../.." && pwd)/out/video/demo.mp4}"
[ -f "$SRC" ] || { echo "promote: no file $SRC"; exit 1; }
DUR=$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$SRC") || { echo "promote: ffprobe cannot open $SRC"; exit 1; }
WH=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "$SRC")
AUD=$(ffprobe -v error -select_streams a -show_entries stream=codec_name -of csv=p=0 "$SRC" | head -1)
BR=$(ffprobe -v error -show_entries format=bit_rate -of default=nw=1:nk=1 "$SRC")
OK=$(awk -v d="$DUR" 'BEGIN { print (d > 0 && d <= 170) ? 1 : 0 }')
if [ "$OK" = "1" ] && [ "$WH" = "1920,1080" ] && [ -n "$AUD" ]; then
  cp "$SRC" "$DST.part" && mv -f "$DST.part" "$DST"
  echo "promote: PASS $SRC -> $DST (${DUR} s, ${WH}, audio ${AUD}, $((BR / 1000)) kb/s)"
else
  echo "promote: FAIL $SRC (${DUR} s, ${WH}, audio '${AUD}'): demo.mp4 left as it was"
  exit 1
fi

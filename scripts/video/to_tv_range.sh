#!/usr/bin/env bash
# Screencast JPEGs are full range (yuvj420p, "pc"); the cards are limited range ("tv"). Joined with -c copy, the
# first piece's flag wins and the cards play with the wrong contrast. This re-encodes each given clip to limited-range
# yuv420p in place (audio copied), so every piece agrees:   scripts/video/to_tv_range.sh a.mp4 b.mp4 ...
set -eo pipefail
for f in "$@"; do
  r=$(ffprobe -v error -select_streams v:0 -show_entries stream=color_range -of csv=p=0 "$f")
  if [ "$r" != "pc" ]; then echo "to_tv_range: $f is $r already"; continue; fi
  (ffmpeg -nostdin -v error -y -i "$f" -vf "scale=in_range=pc:out_range=tv,format=yuv420p" -color_range tv \
     -c:v libx264 -preset fast -crf 16 -c:a copy -movflags +faststart "${f%.mp4}.tv.mp4" && mv -f "${f%.mp4}.tv.mp4" "$f" \
     && echo "to_tv_range: $f -> tv") &
done
wait

#!/usr/bin/env bash
# Assemble the demo video with ffmpeg (generalised from the Innodata run's make_video.sh).
#
#   scripts/video/make_video.sh                  # the founder's clips and voice memo from inbox/
#   scripts/video/make_video.sh --placeholders   # labelled slates for every missing shot: proves the pipeline
#   options: --root DIR (the idea repo), --edit FILE, --numbers FILE, --inbox DIR, --work DIR, --name NAME
#
# The edit list is docs/video/edit.yaml. video_kit.py plan matches the founder's camera clips and
# voice-over to the shots, draws the title cards and slates, stretches a shot whose voice-over runs
# long, and times the captions (work/plan.tsv, captions.ass, captions.srt). This script then
# normalises every piece to 1920 x 1080, 30 fps, H.264 and 48 kHz stereo AAC, joins them, burns in
# the captions and evens out the loudness:
#
#   out/video/NAME.mp4   the video (NAME defaults to demo)      out/video/captions.srt   the same captions, separate
#
# If burning the captions fails, the video ships without them and captions.srt goes beside it.
# Screen segments come from docs/video/segments/ (scripts/video/record_page.py records them).
set -eo pipefail  # not -u: bash 3.2 (macOS) treats an empty array as unbound

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="${KIT_VIDEO_ROOT:-$(cd "$HERE/../.." && pwd)}"
WORK=""
NAME="demo"
ARGS=()
while [ $# -gt 0 ]; do
  case "$1" in
    --root) ROOT="$(cd "$2" && pwd)"; shift 2 ;;
    --work) WORK="$2"; shift 2 ;;
    --name) NAME="$2"; shift 2 ;;
    --edit|--numbers|--inbox) ARGS+=("$1" "$2"); shift 2 ;;
    *) ARGS+=("$1"); shift ;;
  esac
done
WORK="${WORK:-$ROOT/out/video}"
mkdir -p "$WORK"
WORK="$(cd "$WORK" && pwd)"
cd "$ROOT"

uv run "$HERE/video_kit.py" plan --root "$ROOT" --work "$WORK" ${ARGS[@]+"${ARGS[@]}"}

PIECES="$WORK/pieces"
mkdir -p "$PIECES"
: > "$WORK/concat.txt"
ENC=(-c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k -ar 48000 -ac 2)
PAD="${KIT_VIDEO_PAD:-white}"  # bars around a source that is not 16:9 (0x12060f for a dark design)
SCALE="scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=$PAD,setsar=1"

while IFS=$'\t' read -r idx sid kind video is_image zoom audio own_audio dur; do
  out="$PIECES/$idx.mp4"
  frames=$(awk -v d="$dur" 'BEGIN { printf "%d", d * 30 + 0.5 }')
  if [[ "$is_image" == "1" ]]; then
    if [[ "$zoom" == "1" ]]; then  # a still: a slow push-in over the whole shot
      vf="scale=3840:2160:force_original_aspect_ratio=decrease,pad=3840:2160:(ow-iw)/2:(oh-ih)/2:color=$PAD,zoompan=z='1+0.06*on/$frames':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=$frames:s=1920x1080:fps=30,setsar=1,format=yuv420p"
    else
      vf="$SCALE,fps=30,format=yuv420p"
    fi
    vin=(-loop 1 -framerate 30 -t "$dur" -i "$video")
  else  # a clip: hold its last frame if the shot runs longer (a long voice-over)
    vf="$SCALE,fps=30,format=yuv420p,tpad=stop_mode=clone:stop_duration=$dur"
    vin=(-i "$video")
  fi
  if [[ "$own_audio" == "1" ]]; then
    ain=() ; amap="0:a:0"
  elif [[ "$audio" != "-" ]]; then
    ain=(-i "$audio") ; amap="1:a:0"
  else
    ain=(-f lavfi -t "$dur" -i "anullsrc=r=48000:cl=stereo") ; amap="1:a:0"
  fi
  ffmpeg -nostdin -v error -y "${vin[@]}" ${ain[@]+"${ain[@]}"} \
    -filter_complex "[0:v]$vf[v];[$amap]aresample=48000,apad[a]" \
    -map "[v]" -map "[a]" -t "$dur" "${ENC[@]}" "$out"
  echo "file '$out'" >> "$WORK/concat.txt"
  printf '  %s %-3s %-6s %6.2f s  %s\n' "$idx" "$sid" "$kind" "$dur" "$(basename "$video")"
done < "$WORK/plan.tsv"

ffmpeg -nostdin -v error -y -f concat -safe 0 -i "$WORK/concat.txt" -c copy "$WORK/joined.mp4"

FINAL="$WORK/$NAME.mp4"
# The ass filter takes a path inside a filtergraph: run it from the work folder so the path is just a file name.
if (cd "$WORK" && ffmpeg -nostdin -v error -y -i joined.mp4 \
     -vf "ass=captions.ass" -af "loudnorm=I=-16:TP=-1.5:LRA=11" \
     -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k -ar 48000 \
     -movflags +faststart "$FINAL"); then
  echo "make_video: $FINAL with burnt-in captions ($(du -h "$FINAL" | cut -f1)); also $WORK/captions.srt"
else
  echo "make_video: burning captions failed; shipping without them, captions in $WORK/captions.srt" >&2
  ffmpeg -nostdin -v error -y -i "$WORK/joined.mp4" -af "loudnorm=I=-16:TP=-1.5:LRA=11" -c:v copy \
    -c:a aac -b:a 192k -movflags +faststart "$FINAL"
fi
ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$FINAL" | \
  awk '{ t = $1; printf "make_video: length %d:%04.1f\n", t / 60, t % 60 }'

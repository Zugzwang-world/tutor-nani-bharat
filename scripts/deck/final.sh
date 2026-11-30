#!/bin/bash
# The whole deck build, one command, and a check that must pass before the PDF replaces the old one.
#
#   scripts/deck/final.sh [DEST [PUBLIC]]   DEST defaults to out/deck/deck.pdf in this checkout; PUBLIC, if given, gets the same checked file
#                                           (for example apps/web/public/story/deck.pdf)
#
# Steps: the numbers (node scripts/wispr/numbers.mjs, the one source), the template if it is missing, the .pptx, the PDF
# (Quick Look + headless Chromium, shrunk under 10 MB with its text kept as text), then the checks below. DEST is replaced
# only when every check passes; otherwise the old file stays and the script exits 1. Bash 3.2 safe.
set -u
set -o pipefail
cd "$(dirname "$0")/../.." || exit 1
ROOT=$(pwd)
DEST=${1:-$ROOT/out/deck/deck.pdf}
WORK=$ROOT/out/deck/build
MAX_BYTES=$((10 * 1000 * 1000))   # the organisers' 10 MB, counted in decimal megabytes to be safe
fail() { echo "final.sh: FAIL: $*" >&2; exit 1; }

mkdir -p "$WORK" "$(dirname "$DEST")"
node scripts/wispr/numbers.mjs || fail "numbers.mjs"
[ -f docs/deck/template.pptx ] || uv run scripts/deck/make_template.py || fail "template"
uv run scripts/deck/build_deck.py --template docs/deck/template.pptx --content docs/deck/deck.yaml --out "$WORK/deck.pptx" \
  | tee "$WORK/build.log" || fail "build_deck"
grep -q "no value in" "$WORK/build.log" && fail "a {{KEY}} has no value in numbers.json (see the log above)"
uv run scripts/deck/render_deck.py "$WORK/deck.pptx" --out-dir "$WORK" --max-mb 10 \
  --google-font "Bricolage Grotesque:400;700" --google-font "IBM Plex Sans:400;600" || fail "render_deck"
PDF=$WORK/deck.pdf
[ -f "$PDF" ] || fail "no PDF was written"

# ---- the checks ----
pdfinfo "$PDF" > "$WORK/info.txt" 2>&1 || fail "the PDF does not open (pdfinfo)"
PAGES=$(awk '/^Pages:/ {print $2}' "$WORK/info.txt")
SLIDES=$(grep -c '^  - layout:' docs/deck/deck.yaml)
[ "$PAGES" = "$SLIDES" ] || fail "the PDF has $PAGES pages but deck.yaml has $SLIDES slides"
BYTES=$(stat -f %z "$PDF" 2>/dev/null || stat -c %s "$PDF")
[ "$BYTES" -le "$MAX_BYTES" ] || fail "the PDF is $BYTES bytes, over 10 MB"
pdftotext -layout "$PDF" "$WORK/deck.txt" || fail "pdftotext cannot read the PDF"
# the text is kept as text: every page must carry words
i=1
while [ "$i" -le "$PAGES" ]; do
  N=$(pdftotext -f "$i" -l "$i" "$PDF" - | wc -w | tr -d ' ')
  [ "$N" -ge 15 ] || fail "page $i has only $N words of text: the text is not kept as text"
  i=$((i + 1))
done
tr '\n' ' ' < "$WORK/deck.txt" | tr -s ' ' > "$WORK/deck.flat.txt"
for BAD in 'pending' 'still running' 'still measuring' 'Indore' 'Saathi' 'lorem' 'TODO' '{{'; do
  grep -qi -- "$BAD" "$WORK/deck.flat.txt" && fail "the deck says \"$BAD\""
done
need() { grep -qF -- "$1" "$WORK/deck.flat.txt" || fail "the deck is missing: $1"; }
need 'https://tutor-nani-bharat.vercel.app/story'
need 'One story, one link'
need 'H1 held, H2 held narrowly, H3 and H4 did not hold, H5 was not run'
need 'not run in this round'
need 'ASER dataset (Pratham, 2019), CC BY-NC-SA 4.0'
need 'No real children have used Nani yet'
# CHECKLIST 16 to 20: problem and solution, who and how many, dependencies and what if they stop, launch plan, market
need 'The problem'
need 'What we built'
need 'Who it is for and how many'
need 'What it depends on, 1 of 2'
need 'What it depends on, 2 of 2'
need 'If it stops or gets costly'
need 'Launch plan'
need 'Addressable market'

cp "$PDF" "$DEST.new" || fail "cannot write $DEST.new"
pdfinfo "$DEST.new" > /dev/null 2>&1 || { rm -f "$DEST.new"; fail "the copy does not open"; }
mv "$DEST.new" "$DEST"
if [ -n "${2:-}" ]; then cp "$DEST" "$2" || fail "cannot write $2"; fi
echo "final.sh: OK: $DEST, $PAGES pages, $((BYTES / 1024)) KB, text kept as text, checks passed"

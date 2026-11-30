"""A tiny fake manifest for smoke tests, in the same format as lane L0's clips.csv.

The clips are macOS `say` voices (Rishi en_IN, Samantha en_US, Lekha hi_IN), not
children, so the numbers mean nothing; they only prove the pipeline runs.

    python3 scripts/learner/fake_manifest.py            # -> $LEARNER_DATA/fake/manifest/clips.csv
"""
import csv
import os
import subprocess
import sys
import tempfile
from pathlib import Path

DATA = Path(os.environ.get("LEARNER_DATA", str(Path.home() / "code" / "tutor-nani-bharat-data")))
OUT = DATA / "fake"

EN = [("CL", "A"), ("CL", "B"), ("CL", "M"), ("CL", "H"), ("SL", "a"), ("SL", "p"), ("SL", "z"),
      ("W", "cat"), ("W", "sun"), ("W", "cow"), ("W", "man"), ("W", "red"), ("W", "fan"),
      ("S", "Where is your house?"), ("S", "I like to play.")]
HI = [("L", "क"), ("L", "म"), ("WD", "नानी"), ("WD", "पीला"), ("WD", "हीरा")]
HELDOUT = {"M", "z", "fan", "red", "म"}
MISREAD = {"cat": "cut", "sun": "son", "A": "hey", "नानी": "नाना"}  # what a child might say instead
CHILDREN = [("k-901", "asr"), ("k-902", "asr"), ("k-903", "asr"), ("k-904", "asr"), ("k-905", "asr"),
            ("k-906", "extra"), ("k-907", "judge"), ("k-908", "dev"), ("k-909", "dev"),
            ("k-910", "test"), ("k-911", "test")]
COLS = ["clip_id", "child", "class", "region", "lang", "item", "que_id", "que_text", "is_correct",
        "split", "prompt_heldout", "duration", "wav", "scribe_subset", "flow_sample"]


def speak(text, voice, rate, wav):
    with tempfile.TemporaryDirectory() as t:
        aiff = os.path.join(t, "x.aiff")
        subprocess.run(["say", "-v", voice, "-r", str(rate), "-o", aiff, text], check=True)
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", aiff, "-ar", "16000", "-ac", "1",
                        "-c:a", "pcm_s16le", str(wav)], check=True)
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                          str(wav)], capture_output=True, text=True, check=True).stdout
    return round(float(out.strip()), 3)


def main():
    (OUT / "clips").mkdir(parents=True, exist_ok=True)
    (OUT / "manifest").mkdir(parents=True, exist_ok=True)
    rows = []
    for ci, (child, split) in enumerate(CHILDREN):
        for lang, items in (("en", EN), ("hi", HI)):
            for ii, (item, text) in enumerate(items):
                wrong = (ci + ii) % 5 == 0 and text in MISREAD
                said = MISREAD[text] if wrong else text
                voice = "Lekha" if lang == "hi" else ("Rishi" if ci % 2 else "Samantha")
                rate = 120 + 15 * (ci % 4)
                cid = f"{child}-{lang}-{item}-{ii}"
                wav = OUT / "clips" / f"{cid}.wav"
                dur = speak(said, voice, rate, wav)
                rows.append({"clip_id": cid, "child": child, "class": 1 + ci % 3, "region": "RJ" if ci % 2 else "UP",
                             "lang": lang, "item": item, "que_id": f"{lang.upper()}_S1_{item}_{ii}", "que_text": text,
                             "is_correct": 0 if wrong else 1, "split": split,
                             "prompt_heldout": int(text in HELDOUT), "duration": dur,
                             "wav": f"clips/{cid}.wav", "scribe_subset": 0, "flow_sample": 0})
    with open(OUT / "manifest" / "clips.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=COLS)
        w.writeheader()
        w.writerows(rows)
    (OUT / "manifest" / "READY").write_text("fake\n")
    print(f"{len(rows)} clips -> {OUT / 'manifest' / 'clips.csv'}", file=sys.stderr)


if __name__ == "__main__":
    main()

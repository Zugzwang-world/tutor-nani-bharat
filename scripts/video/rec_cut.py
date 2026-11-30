# ruff: noqa: E501
"""Cut a shot from a recorded self-test run (`selftest.py script --via flow --record DIR`), with Nani's own sound.

    python3 -I scripts/video/rec_cut.py --rec out/tn05/rec --steps 1-4 --max 38 --out out/video/inbox/D1.mp4
    python3 -I scripts/video/rec_cut.py --rec out/tn05/rec --steps 6,11,12 --max 26 --out out/video/inbox/D4.mp4
    python3 -I scripts/video/rec_cut.py --rec out/tn05/rec --steps 14 --tail 9 --max 12 --out out/video/segments/S2.mp4

The recording (stage-page.mjs --record) holds Chromium's screencast (frames/ + frames.ndjson, epoch timestamps, variable
frame rate), the step marks (steps.json, marks.ndjson), Nani's sentences (audio/ + says.ndjson), the clips the page fetched
(clips/ + clips.ndjson) and the page log with wall times (events.ndjson).

For each step: a line step keeps its paste and every sentence Nani played; a chat step (a parent's line, posted by the
self-test) keeps the moment the line appears and the reply arriving (`--tail` seconds after the step ends). The sentences
are placed at their `play` times (after an animal sound, if the sentence had one), the tile and cheer effects at the same
moment, and a routine reminder's voice (a clip fetched during the step that is not a pre-made file) where it arrived.
If the shot runs longer than `--max`, the idle stretches (Nani thinking, the agents writing) are cut; a sentence is never cut.
Output: 1920x1080, 30 fps, H.264 crf 16, AAC 192k, 48 kHz stereo.
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SFX_GAIN = 0.6  # lib/turn/client.ts


def nd(path):
    if not os.path.exists(path):
        return []
    out = []
    for line in open(path, encoding="utf-8"):
        line = line.strip()
        if line:
            try:
                out.append(json.loads(line))
            except ValueError:
                pass
    return out


_dur = {}


def dur(path):
    if path not in _dur:
        try:
            r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", path], capture_output=True, text=True, timeout=20)
            _dur[path] = float(r.stdout.strip() or 0)
        except Exception:
            _dur[path] = 0.0
    return _dur[path]


def parse_steps(s):
    out = []
    for part in s.split(","):
        if "-" in part:
            a, b = part.split("-")
            out += list(range(int(a), int(b) + 1))
        elif part.strip():
            out.append(int(part))
    return out


def merge(iv, gap=0.0):
    iv = sorted((a, b) for a, b in iv if b > a)
    out = []
    for a, b in iv:
        if out and a <= out[-1][1] + gap:
            out[-1] = (out[-1][0], max(out[-1][1], b))
        else:
            out.append((a, b))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--rec", required=True)
    ap.add_argument("--steps", required=True)
    ap.add_argument("--run", type=int, default=1)
    ap.add_argument("--max", type=float, default=0, help="seconds; over it, idle stretches are cut")
    ap.add_argument("--tail", type=float, default=2.5, help="a chat step: seconds kept after the step ends (the reply on screen)")
    ap.add_argument("--out", required=True)
    ap.add_argument("--dry", action="store_true")
    a = ap.parse_args()
    R = os.path.abspath(a.rec)

    frames = sorted(nd(os.path.join(R, "frames.ndjson")), key=lambda f: f["ts"])
    marks = nd(os.path.join(R, "marks.ndjson"))
    steps = json.load(open(os.path.join(R, "steps.json")))
    evs = nd(os.path.join(R, "events.ndjson"))
    says = nd(os.path.join(R, "says.ndjson"))
    clips = nd(os.path.join(R, "clips.ndjson"))
    manifest = {e["file"]: e for e in json.load(open(os.path.join(ROOT, "content", "audio.json")))}
    pub = os.path.join(ROOT, "apps", "web", "public")
    if not frames:
        sys.exit("rec_cut: no frames in " + R)
    cast_end = max([m["wall"] for m in marks if m["name"] == "cast-end"] or [frames[-1]["ts"]])
    cmd_starts = sorted(m["wall"] for m in marks if m["name"].startswith("cmd-") and m["name"].endswith("-start"))

    # ---- every sound, with its wall time: Nani's sentences at their play, effects, routine clips
    used = set()
    say_ev = {}
    for e in evs:
        if e.get("t") == "say":
            say_ev[(e.get("load"), e.get("turn"), e.get("i"))] = e

    def say_file(e_say):
        best = None
        for k, s in enumerate(says):
            if k in used or s.get("load") != e_say.get("load") or s.get("i") != e_say.get("i") or s.get("text") != e_say.get("text"):
                continue
            d = abs(s["wall"] - e_say["wall"])
            if best is None or d < best[0]:
                best = (d, k)
        if best is None or best[0] > 30:
            return None
        used.add(best[1])
        return os.path.join(R, says[best[1]]["file"])

    sounds = []  # (start wall, file, volume, kind)
    for e in evs:
        if e.get("t") != "play":
            continue
        es = say_ev.get((e.get("load"), e.get("turn"), e.get("i")))
        t = e["wall"]
        if es:
            for c in es.get("cues") or []:
                if c.get("type") == "tile":
                    sounds.append((t, os.path.join(pub, "audio", ("sfx_tada" if c.get("result") == "right" else "sfx_oops") + ".mp3"), SFX_GAIN, "sfx"))
                if c.get("type") == "cheer":
                    sounds.append((t, os.path.join(pub, "audio", "sfx_cheer.mp3"), SFX_GAIN, "sfx"))
            for c in es.get("cues") or []:
                if c.get("type") == "sound":
                    f = os.path.join(pub, "audio", f"animal_{c.get('name')}.mp3")
                    if os.path.exists(f):
                        sounds.append((t, f, 1.0, "sfx"))
                        t += dur(f)
            f = say_file(es)
            if f:
                sounds.append((t, f, 1.0, "say"))
    for c in clips:
        path = "/" + c.get("url", "").split("://", 1)[-1].split("/", 1)[-1] if "://" in c.get("url", "") else c.get("url", "")
        path = path.split("?")[0]
        if path in manifest:
            continue
        sounds.append((c["wall"] + 0.05, os.path.join(R, c["file"]), 1.0, "clip"))
    sounds = [(t, f, v, k) for t, f, v, k in sounds if os.path.exists(f) and dur(f) > 0.05]
    sounds.sort()

    # ---- what to keep, step by step
    full, keeps = [], []
    for n in parse_steps(a.steps):
        st = steps.get(f"run{a.run}-step{n:02d}")
        if not st or "start" not in st:
            print(f"rec_cut: step {n} is not in the recording", file=sys.stderr)
            continue
        S, E = st["start"], st.get("end", cast_end)
        nxt = min([w for w in cmd_starts if w > E + 0.05] + [cast_end])
        cmds = [w for w in cmd_starts if S <= w <= E]
        hi = E if cmds else min(E + a.tail, nxt - 0.2)
        mine = [(t, t + dur(f)) for t, f, v, k in sounds if S - 0.2 <= t <= hi]
        k = []
        if cmds:
            for w in cmds:
                k.append((w - 0.6, w + 1.4))
        else:
            k.append((S - 0.2, S + 2.4))  # the parent's line lands in the chat
            k.append((max(S, E - 1.5), hi))  # the reply arrives and stays
            for t0, _ in [(t, f) for t, f, v, kk in sounds if kk == "clip" and S <= t <= hi]:
                k.append((t0 - 3.5, t0))  # the reply just before a routine reminder plays
        if not cmds:
            k = [(x, min(y, nxt - 0.1)) for x, y in k]  # a chat step's own keeps stop before the next line is pasted
        for t0, t1 in mine:
            k.append((t0 - 0.4, t1 + 0.7))  # a sentence or a reminder always plays to its end
        lo = min(x for x, _ in k)
        top = max(y for _, y in k)
        full.append((lo, top))
        keeps += [(max(lo, x), min(top, y)) for x, y in k]
    if not full:
        sys.exit("rec_cut: nothing to cut")
    segs = merge(full)
    total = sum(b - x for x, b in segs)
    if a.max and total > a.max:
        segs = merge(keeps, gap=0.8)
        print(f"rec_cut: {total:.1f} s at real speed is over {a.max:.0f} s: idle stretches cut", file=sys.stderr)
    total = sum(b - x for x, b in segs)

    # ---- video: the screencast frames of each segment, each held until the next (concat demuxer, then 30 fps)
    lines = []
    last = None
    ts = [f["ts"] for f in frames]
    import bisect

    for x, b in segs:
        i = max(0, bisect.bisect_right(ts, x) - 1)
        cur = x
        while i < len(frames) and (frames[i]["ts"] <= b):
            nt = frames[i + 1]["ts"] if i + 1 < len(frames) else b
            end = min(max(nt, cur), b)
            d = end - cur
            if d > 0.0005:
                last = os.path.join(R, "frames", frames[i]["f"])
                lines += [f"file '{last}'", f"duration {d:.4f}"]
            cur = end
            i += 1
            if cur >= b:
                break
        if cur < b and last:
            lines += [f"file '{last}'", f"duration {b - cur:.4f}"]
    if last:
        lines.append(f"file '{last}'")

    # ---- audio: every sound that starts inside a kept segment, at its place in the output
    placed = []
    off = 0.0
    for x, b in segs:
        for t, f, v, k in sounds:
            if x - 0.05 <= t < b:
                placed.append((off + max(0.0, t - x), f, v, k))
        off += b - x
    print(f"rec_cut: {len(segs)} segment(s), {total:.1f} s, {len(placed)} sound(s): " + ", ".join(f"{p[3]}@{p[0]:.1f}" for p in placed), file=sys.stderr)
    if a.dry:
        return

    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False) as fh:
        fh.write("ffconcat version 1.0\n" + "\n".join(lines) + "\n")
        lst = fh.name
    cmd = ["ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst,
           "-f", "lavfi", "-t", f"{total:.3f}", "-i", "anullsrc=r=48000:cl=stereo"]
    fc = ["[0:v]fps=30,scale=1920:1080:flags=lanczos:in_range=pc:out_range=tv,setsar=1,format=yuv420p[v]"]
    mix = ["[1:a]"]
    for j, (o, f, v, k) in enumerate(placed):
        cmd += ["-i", f]
        ms = int(round(o * 1000))
        fc.append(f"[{j + 2}:a]aresample=48000,aformat=channel_layouts=stereo,volume={v},adelay={ms}|{ms}[s{j}]")
        mix.append(f"[s{j}]")
    fc.append("".join(mix) + f"amix=inputs={len(mix)}:duration=first:normalize=0,atrim=0:{total:.3f}[a]")
    cmd += ["-filter_complex", ";".join(fc), "-map", "[v]", "-map", "[a]", "-t", f"{total:.3f}",
            "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", "-color_range", "tv", "-r", "30",
            "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", a.out]
    r = subprocess.run(cmd)
    os.unlink(lst)
    if r.returncode:
        sys.exit(f"rec_cut: ffmpeg failed ({r.returncode})")
    print(f"rec_cut: wrote {a.out} ({dur(a.out):.1f} s)")


if __name__ == "__main__":
    main()

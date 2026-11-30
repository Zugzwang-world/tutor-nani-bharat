#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.9"
# dependencies = []
# ///
"""TN-03 lane L0, stage 2: turn the ASER zips into clips and a manifest.

Reads the Hindi RJ and Hindi UP zips fetched by data_fetch.py (one zip per child),
keeps English letters/words/sentences (CL, SL, W, S) and Hindi letters/words
(L, WD), converts each clip (AMR-WB in 3GPP, named .mp3) to 16 kHz mono WAV, and
writes the manifest the GPU lane reads.

Stages (all idempotent; `all` runs them in order):
  scan      read every summary*.json; assign anonymised child ids (k-0001...);
            write manifest/private_children.csv, manifest/items.jsonl,
            manifest/children_split.csv, manifest/heldout_prompts.json
  convert   --pool main|extra  zip -> wav, 8 in parallel; drops bad/short/long clips
  manifest  --pool main|all    clips.csv, stats.json (READY after main, READY2 after all)
  cleanup   delete the downloaded zips and extraction folders
  all       scan, convert main, manifest main, READY, convert extra, manifest all

    uv run scripts/learner/data_build.py all
    uv run scripts/learner/data_build.py all --cleanup      # also delete the zips at the end

Hard limits kept here:
  * zips are untrusted: members are read with zipfile only, names are checked to
    stay inside their own folder, size-capped, never executed;
  * deviceID is never read into any output; the zip-name -> k-id map lives only in
    $DATA/manifest/private_children.csv;
  * nothing under $DATA is ever written into the repo;
  * no torch, no speech model.

Split rule (seed 3, hash-ordered so it does not depend on the Python version):
  main pool = studClass 1, 2, 3 ("ages 5 to 8"): children split train 70 / dev 10 /
  test 20 stratified by class and region; 20% of the train children are `judge`
  children. split values: asr 56%, judge 14%, dev 10%, test 20%.
  extra pool = studClass 4, 5: 20% of the children (seeded, stratified by class and region) are
  split `test` (so the bench can report "class 1 to 3 versus all"), the other 80% are `extra`
  (speech-model training only). scribe_subset and flow_sample stay class 1 to 3 only.
  READY is touched once the class 1-3 manifest is written; READY2 once the class 4-5 rows are in.
"""
import argparse
import collections
import concurrent.futures as cf
import csv
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import time
import unicodedata
import wave
import zipfile
from pathlib import Path

DATA = Path(os.environ.get("TN_DATA", Path.home() / "code/tutor-nani-bharat-data"))
ASER = DATA / "aser" / "repo" / "Data"
CLIPS = DATA / "clips"
MAN = DATA / "manifest"
EXTRACT = DATA / "aser" / "extract"
SEED = 3
REGIONS = [("RJ", "Hindi RJ"), ("UP", "Hindi UP")]
EN_LEVELS = ("CL", "SL", "W", "S")
HI_LEVELS = ("L", "WD")
MAIN_CLASSES = (1, 2, 3)
EXTRA_CLASSES = (4, 5)
MIN_SEC, MAX_SEC = 0.25, 30.0
MAX_MEMBER_BYTES = 8 * 1024 * 1024
MAX_SUMMARY_BYTES = 4 * 1024 * 1024
WORKERS = 8
DISK_FLOOR_GB = 10

COLUMNS = ["clip_id", "child", "class", "region", "lang", "item", "que_id", "que_text",
           "is_correct", "split", "prompt_heldout", "duration", "wav", "scribe_subset",
           "flow_sample"]
CELL_ORDER = [("en", "W"), ("en", "S"), ("en", "CL"), ("en", "SL"), ("hi", "WD"), ("hi", "L")]
SCRIBE_CAPS = {"test": 1500, "judge": 1200, "dev": 600}


# ----------------------------------------------------------------------------- helpers

def h(*parts):
    """Deterministic ordering key: a hash, so splits never depend on random() internals."""
    return hashlib.sha1(":".join(str(p) for p in parts).encode("utf-8")).hexdigest()


def pkey(s):
    """Prompt identity: NFC, collapsed spaces, trimmed, case-folded."""
    return re.sub(r"\s+", " ", unicodedata.normalize("NFC", s or "")).strip().casefold()


def free_gb():
    return shutil.disk_usage(str(DATA)).free / 1e9


def atomic_write(path, text):
    path = Path(path)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    tmp.replace(path)


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def to_bool(v):
    if isinstance(v, bool):
        return v
    return str(v).strip().lower() in ("true", "1", "yes")


def to_class(v):
    m = re.search(r"\d+", str(v))
    return int(m.group(0)) if m else None


# ----------------------------------------------------------------------------- scan

def require_fetch_complete():
    """k-ids are enumerated from the zips on disk, so refuse to run on a partial fetch."""
    tree = json.loads((DATA / "aser" / "tree.json").read_text())
    bad = [p for p, size in tree if not (ASER.parent / p).exists() or (ASER.parent / p).stat().st_size != size]
    if bad:
        raise SystemExit("fetch incomplete (%d of %d zips missing or wrong size, e.g. %s); "
                         "run scripts/learner/data_fetch.py first" % (len(bad), len(tree), bad[0]))
    return len(tree)


def scan():
    n_zips = require_fetch_complete()
    log("fetch complete:", n_zips, "zips match the GitHub tree")
    MAN.mkdir(parents=True, exist_ok=True)
    skips = collections.Counter()
    level_seen = collections.Counter()
    prefix_seen = collections.Counter()
    class_seen = collections.Counter()
    script_check = collections.defaultdict(collections.Counter)  # level -> latin/devanagari/other
    iscorrect_types = collections.Counter()
    member_fixes = collections.Counter()
    children = []  # dicts: stem, region, cls, items
    for region, folder in REGIONS:
        for zp in sorted((ASER / folder).glob("*.zip")):
            try:
                zf = zipfile.ZipFile(str(zp))
                members = {}  # lower-case basename -> real member name
                for i in zf.infolist():
                    members.setdefault(os.path.basename(i.filename).lower(), i.filename)
                names = [i for i in zf.infolist()
                         if os.path.basename(i.filename).lower().startswith("summary")
                         and i.filename.lower().endswith(".json")]
                if not names or names[0].file_size > MAX_SUMMARY_BYTES:
                    skips["child: no usable summary"] += 1
                    continue
                d = json.loads(zf.read(names[0]).decode("utf-8", "replace"))
            except Exception:
                skips["child: unreadable zip or json"] += 1
                continue
            cls = to_class(d.get("studClass"))
            class_seen[str(d.get("studClass"))] += 1
            if cls not in MAIN_CLASSES + EXTRA_CLASSES:
                skips["child: class outside 1-5"] += 1
                continue
            items, seen_rec = [], set()
            for it in d.get("sequenceList") or []:
                qid = str(it.get("que_id") or "")
                parts = qid.split("_")
                if len(parts) < 4:
                    skips["item: odd que_id"] += 1
                    continue
                level = parts[-2]
                prefix_seen["_".join(parts[:-2])] += 1
                if parts[0] != "HI":
                    # Marathi (MR_) items sit in a few children's zips inside the Hindi folders; no Marathi.
                    # English levels carry the HI_ prefix too: the prefix is the child's set, not the item language.
                    skips["item: prefix %s (Marathi, dropped)" % parts[0]] += 1
                    continue
                level_seen[level] += 1
                if level in EN_LEVELS:
                    lang = "en"
                elif level in HI_LEVELS:
                    lang = "hi"
                else:
                    skips["item: level %s not kept" % level] += 1
                    continue
                rec = str(it.get("recordingName") or "").strip()
                if not rec or rec in seen_rec:
                    skips["item: no or duplicate recordingName"] += 1
                    continue
                if rec not in members.values():
                    real = members.get(os.path.basename(rec).lower())
                    if real is None:
                        skips["item: recording not in zip"] += 1
                        continue
                    member_fixes["recordingName matched case-insensitively or by basename"] += 1
                    rec = real
                seen_rec.add(rec)
                text = re.sub(r"\s+", " ", unicodedata.normalize("NFC", str(it.get("que_text") or ""))).strip()
                if not text:
                    skips["item: empty que_text"] += 1
                    continue
                raw_ok = it.get("isCorrect")
                iscorrect_types[type(raw_ok).__name__ if not isinstance(raw_ok, str) else "str:" + raw_ok.lower()] += 1
                if raw_ok is None or (isinstance(raw_ok, str) and raw_ok.strip().lower() not in ("true", "false")):
                    skips["item: isCorrect missing or not true/false (dropped, not guessed)"] += 1
                    continue
                dev = sum(1 for ch in text if "\u0900" <= ch <= "\u097f")
                lat = sum(1 for ch in text if ch.isascii() and ch.isalpha())
                script_check[level]["devanagari" if dev > lat else "latin" if lat else "other"] += 1
                items.append({"lang": lang, "item": level, "que_id": qid, "que_text": text,
                              "is_correct": 1 if to_bool(raw_ok) else 0, "rec": rec})
            if not items:
                skips["child: no kept items"] += 1
                continue
            children.append({"stem": zp.stem, "region": region, "cls": cls, "items": items})

    log("children read:", len(children), "classes seen:", dict(class_seen))
    log("levels seen:", dict(level_seen))
    log("distinct que_id prefixes (language_set), first 12:", prefix_seen.most_common(12))
    log("skips:", dict(skips))
    log("que_text script per level (EN levels should be latin, HI levels devanagari):",
        {k: dict(v) for k, v in script_check.items()})
    log("isCorrect value types:", dict(iscorrect_types), " member fixes:", dict(member_fixes))

    # anonymised ids, ordered by a seeded hash so k-ids carry no trace of the zip order
    children.sort(key=lambda c: h(SEED, "kid", c["region"], c["stem"]))
    for n, c in enumerate(children, 1):
        c["kid"] = "k-%04d" % n

    # private map (never committed, never printed)
    with open(str(MAN / "private_children.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["zip_name", "region", "k_id", "class"])
        for c in sorted(children, key=lambda c: c["kid"]):
            w.writerow([c["stem"] + ".zip", c["region"], c["kid"], c["cls"]])
    os.chmod(str(MAN / "private_children.csv"), 0o600)

    # item rows (no device id, no zip name)
    with open(str(MAN / "items.jsonl"), "w", encoding="utf-8") as f:
        for c in sorted(children, key=lambda c: c["kid"]):
            for n, it in enumerate(c["items"], 1):
                row = {"clip_id": "%s-%03d" % (c["kid"], n), "child": c["kid"], "class": c["cls"],
                       "region": c["region"]}
                row.update(it)
                f.write(json.dumps(row, ensure_ascii=False) + "\n")

    split = assign_splits(children)
    with open(str(MAN / "children_split.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["child", "class", "region", "split"])
        for c in sorted(children, key=lambda c: c["kid"]):
            w.writerow([c["kid"], c["cls"], c["region"], split[c["kid"]]])

    held = compute_heldout(children)
    atomic_write(MAN / "heldout_prompts.json", json.dumps(held, ensure_ascii=False, indent=2) + "\n")
    scan_info = {"children": len(children), "skips": dict(skips), "levels": dict(level_seen),
                 "que_id_prefixes": dict(prefix_seen), "classes_seen": dict(class_seen),
                 "script_per_level": {k: dict(v) for k, v in script_check.items()},
                 "iscorrect_types": dict(iscorrect_types), "member_fixes": dict(member_fixes)}
    atomic_write(MAN / "scan_info.json", json.dumps(scan_info, ensure_ascii=False, indent=2) + "\n")
    log("scan done:", len(children), "children;", sum(len(c["items"]) for c in children), "items")


def assign_splits(children):
    """Child-level split, seeded, stratified by class and region (main pool only)."""
    out = {}
    strata = collections.defaultdict(list)
    strata45 = collections.defaultdict(list)
    for c in children:
        if c["cls"] in MAIN_CLASSES:
            strata[(c["cls"], c["region"])].append(c)
        else:
            strata45[(c["cls"], c["region"])].append(c)
    # classes 4 and 5 (Coordinator, 30 Nov): 20% of the children are `test` so the bench can report
    # "class 1 to 3 versus all"; the other 80% are `extra` (speech-model training only).
    for key in sorted(strata45):
        grp = sorted(strata45[key], key=lambda c: h(SEED, "split", c["kid"]))
        n_test = int(0.2 * len(grp) + 0.5)
        for c in grp[:n_test]:
            out[c["kid"]] = "test"
        for c in grp[n_test:]:
            out[c["kid"]] = "extra"
    for key in sorted(strata):
        grp = sorted(strata[key], key=lambda c: h(SEED, "split", c["kid"]))
        n = len(grp)
        n_test = int(0.2 * n + 0.5)
        n_dev = int(0.1 * n + 0.5)
        test, dev, train = grp[:n_test], grp[n_test:n_test + n_dev], grp[n_test + n_dev:]
        n_judge = int(0.2 * len(train) + 0.5)
        train = sorted(train, key=lambda c: h(SEED, "judge", c["kid"]))
        judge, asr = train[:n_judge], train[n_judge:]
        for c in test:
            out[c["kid"]] = "test"
        for c in dev:
            out[c["kid"]] = "dev"
        for c in judge:
            out[c["kid"]] = "judge"
        for c in asr:
            out[c["kid"]] = "asr"
    return out


def compute_heldout(children):
    """About a fifth of the distinct prompts per (language, item type), seeded.
    Letters are held out by identity across CL and SL together (M held out => m too)."""
    prompts = collections.defaultdict(collections.Counter)  # cell -> key -> clips
    shown = {}
    for c in children:
        for it in c["items"]:
            k = pkey(it["que_text"])
            if it["lang"] == "en" and it["item"] in ("CL", "SL"):
                cell = "en/letters"
            else:
                cell = "%s/%s" % (it["lang"], it["item"])
            prompts[cell][k] += 1
            shown.setdefault((cell, k), it["que_text"])
    out = {"seed": SEED,
           "rule": ("about a fifth of the distinct prompts per (language, item type), seeded and "
                    "hash-ordered; prompts compared after NFC, trimming and case-folding; English "
                    "letters (CL and SL) are held out by letter identity across both, so if M is "
                    "held out so is m"),
           "cells": {}, "counts": {}}
    for cell in sorted(prompts):
        keys = sorted(prompts[cell], key=lambda k: h(SEED, "prompt", cell, k))
        n_held = max(1, int(len(keys) / 5.0 + 0.5))
        held = sorted(keys[:n_held])
        out["cells"][cell] = held
        out["counts"][cell] = {"distinct": len(keys), "heldout": len(held)}
    out["note"] = "keys are NFC, trimmed, case-folded que_text; en/letters covers CL and SL together"
    return out


# ----------------------------------------------------------------------------- convert

def load_items():
    rows = []
    with open(str(MAN / "items.jsonl"), encoding="utf-8") as f:
        for line in f:
            rows.append(json.loads(line))
    return rows


def load_private():
    m = {}
    with open(str(MAN / "private_children.csv"), newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            m[r["k_id"]] = r
    return m


def load_convlog():
    p = MAN / "convert_log.csv"
    out = {}
    if p.exists():
        with open(str(p), newline="", encoding="utf-8") as f:
            for r in csv.DictReader(f):
                out[r["clip_id"]] = (r["status"], float(r["duration"] or 0))
    return out


def save_convlog(log_):
    tmp = MAN / "convert_log.csv.tmp"
    with open(str(tmp), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["clip_id", "status", "duration"])
        for cid in sorted(log_):
            st, d = log_[cid]
            w.writerow([cid, st, "%.3f" % d])
    tmp.replace(MAN / "convert_log.csv")


def wav_duration(p):
    with wave.open(str(p), "rb") as w:
        return w.getnframes() / float(w.getframerate())


def safe_extract(zf, name, dest_dir):
    """Copy one member out of the zip into dest_dir, refusing anything odd."""
    if (name != os.path.basename(name) or not name or name.startswith(".")
            or "\\" in name or ".." in name or "\x00" in name):
        raise ValueError("unsafe member name")
    info = zf.getinfo(name)
    if info.file_size > MAX_MEMBER_BYTES:
        raise ValueError("member too large")
    root = dest_dir.resolve()
    target = (root / name).resolve()
    if root not in target.parents:
        raise ValueError("member escapes its folder")
    with zf.open(info) as src:
        data = src.read(MAX_MEMBER_BYTES + 1)
    if len(data) > MAX_MEMBER_BYTES:
        raise ValueError("member too large")
    target.write_bytes(data)
    return target


def convert_child(kid, items, zip_path, cache):
    """Convert one child's clips. Returns {clip_id: (status, duration)}."""
    out = {}
    cdir = CLIPS / kid
    cdir.mkdir(parents=True, exist_ok=True)
    ext = EXTRACT / kid
    zf = None
    try:
        for it in items:
            cid = it["clip_id"]
            wav = cdir / (cid + ".wav")
            prev = cache.get(cid)
            if prev and prev[0] != "ok":
                out[cid] = prev  # a known drop; not retried
                continue
            if wav.exists() and wav.stat().st_size > 44:
                try:
                    d = wav_duration(wav)
                    out[cid] = ("ok", d)
                    continue
                except Exception:
                    wav.unlink()
            try:
                if zf is None:
                    zf = zipfile.ZipFile(str(zip_path))
                    ext.mkdir(parents=True, exist_ok=True)
                if it["rec"] not in zf.namelist():
                    out[cid] = ("missing", 0.0)
                    continue
                src = safe_extract(zf, it["rec"], ext)
            except Exception:
                out[cid] = ("missing", 0.0)
                continue
            tmp = cdir / (cid + ".wav.part")
            r = subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-i", str(src),
                                "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", "-f", "wav", str(tmp)],
                               stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, timeout=120)
            try:
                src.unlink()
            except Exception:
                pass
            if r.returncode != 0 or not tmp.exists():
                if tmp.exists():
                    tmp.unlink()
                out[cid] = ("fail", 0.0)
                continue
            try:
                d = wav_duration(tmp)
            except Exception:
                tmp.unlink()
                out[cid] = ("fail", 0.0)
                continue
            if d < MIN_SEC:
                tmp.unlink()
                out[cid] = ("short", d)
            elif d > MAX_SEC:
                tmp.unlink()
                out[cid] = ("long", d)
            else:
                tmp.replace(wav)
                out[cid] = ("ok", d)
    finally:
        shutil.rmtree(str(ext), ignore_errors=True)
    return out


def convert(pool):
    classes = MAIN_CLASSES if pool == "main" else EXTRA_CLASSES
    items = [r for r in load_items() if r["class"] in classes]
    priv = load_private()
    cache = load_convlog()
    by_child = collections.OrderedDict()
    for r in items:
        by_child.setdefault(r["child"], []).append(r)
    log("convert %s: %d children, %d clips (free %.1f GB)" % (pool, len(by_child), len(items), free_gb()))
    folder = dict(REGIONS)
    done, t0 = 0, time.time()
    try:
        with cf.ThreadPoolExecutor(WORKERS) as ex:
            futs = {}
            for kid, its in by_child.items():
                p = priv[kid]
                zp = ASER / folder[p["region"]] / p["zip_name"]
                futs[ex.submit(convert_child, kid, its, zp, cache)] = kid
            for fu in cf.as_completed(futs):
                cache.update(fu.result())
                done += 1
                if done % 100 == 0:
                    el = time.time() - t0
                    log("  %d/%d children, %.0f s, ETA %.0f s, free %.1f GB"
                        % (done, len(by_child), el, el / done * (len(by_child) - done), free_gb()))
                    if free_gb() < DISK_FLOOR_GB:
                        raise SystemExit("disk below %d GB, stopping" % DISK_FLOOR_GB)
                if done % 300 == 0:
                    save_convlog(cache)
    finally:
        save_convlog(cache)
    c = collections.Counter(cache[r["clip_id"]][0] for r in items if r["clip_id"] in cache)
    log("convert %s done:" % pool, dict(c))


# ----------------------------------------------------------------------------- manifest

def class_round_robin(rows, tag):
    """Order rows so classes alternate (children of every class), hash-ordered inside a class."""
    groups = collections.defaultdict(list)
    for r in rows:
        groups[r["class"]].append(r)
    for g in groups.values():
        g.sort(key=lambda r: h(SEED, tag, r["clip_id"]))
    order = []
    keys = sorted(groups)
    i = 0
    while any(groups[k][i:i + 1] for k in keys):
        for k in keys:
            if i < len(groups[k]):
                order.append(groups[k][i])
        i += 1
    return order


def pick_scribe_subset(rows):
    """Per split in judge, dev, test and per (lang, item): every misread clip plus an equal number of
    correct clips (class round-robin, seeded), class 1 to 3 only. Over the cap, English W and S keep
    everything first; the rest of the budget is shared evenly by the other four cells (CL, SL, WD, L),
    cells with fewer pairs than their share give the rest back."""
    chosen = set()
    stats = {}
    for split, cap in SCRIBE_CAPS.items():
        pairs = {}
        for lang, item in CELL_ORDER:
            cell = [r for r in rows if r["split"] == split and r["lang"] == lang and r["item"] == item
                    and r["class"] in MAIN_CLASSES]
            mis = class_round_robin([r for r in cell if r["is_correct"] == 0], "scribe-mis")
            cor = class_round_robin([r for r in cell if r["is_correct"] == 1], "scribe-cor")
            k = min(len(mis), len(cor))
            pairs[(lang, item)] = (mis[:k], cor[:k])
        budget = cap // 2  # pairs
        take = {}
        for cell in CELL_ORDER[:2]:  # English W and S first
            take[cell] = min(len(pairs[cell][0]), budget)
            budget -= take[cell]
        rest = sorted(CELL_ORDER[2:], key=lambda c: len(pairs[c][0]))
        for n, cell in enumerate(rest):
            share = budget // (len(rest) - n)
            take[cell] = min(len(pairs[cell][0]), share)
            budget -= take[cell]
        for cell in CELL_ORDER:
            k = take[cell]
            for r in pairs[cell][0][:k] + pairs[cell][1][:k]:
                chosen.add(r["clip_id"])
            stats["%s/%s/%s" % (split, cell[0], cell[1])] = 2 * k
    return chosen, stats


def pick_flow_sample(rows):
    """50 test clips: 20 letters (10 CL + 10 SL), 15 words, 15 sentences; 25 correct and 25
    misread; 1 to 8 s; different children first, then different prompts."""
    quotas = [("CL", 5, 5), ("SL", 5, 5), ("W", 7, 8), ("S", 8, 7)]  # (item, correct, misread)
    test = [r for r in rows if r["split"] == "test" and r["class"] in MAIN_CLASSES and r["lang"] == "en"
            and 1.0 <= r["duration"] <= 8.0]
    used_child, used_prompt, chosen = set(), set(), []
    for item, n_cor, n_mis in quotas:
        for correct, n in ((1, n_cor), (0, n_mis)):
            pool = [r for r in test if r["item"] == item and r["is_correct"] == correct]
            for _ in range(n):
                if not pool:
                    log("WARNING flow sample short: no more %s correct=%d clips of 1-8 s in test" % (item, correct))
                    break
                # different child first, then a different prompt (the relaxations come in that order)
                best = min(pool, key=lambda r: (r["child"] in used_child, pkey(r["que_text"]) in used_prompt,
                                                h(SEED, "flow", r["clip_id"])))
                pool.remove(best)
                used_child.add(best["child"])
                used_prompt.add(pkey(best["que_text"]))
                chosen.append(best["clip_id"])
    got = [r for r in test if r["clip_id"] in set(chosen)]
    log("flow sample: %d clips, %d children, %d correct, %d misread"
        % (len(got), len({r["child"] for r in got}), sum(r["is_correct"] for r in got),
           sum(1 - r["is_correct"] for r in got)))
    assert len(got) == 50, "flow sample is not 50 clips (%d)" % len(got)
    assert sum(r["is_correct"] for r in got) == 25, "flow sample is not half correct"
    return set(chosen)


def manifest(pool):
    items = load_items()
    cache = load_convlog()
    split_of = {}
    with open(str(MAN / "children_split.csv"), newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            split_of[r["child"]] = r["split"]
    held = json.loads((MAN / "heldout_prompts.json").read_text(encoding="utf-8"))["cells"]
    classes = MAIN_CLASSES if pool == "main" else MAIN_CLASSES + EXTRA_CLASSES

    rows, drops = [], collections.defaultdict(collections.Counter)
    for r in items:
        if r["class"] not in classes:
            continue
        pool_name = "main" if r["class"] in MAIN_CLASSES else "extra"
        st, d = cache.get(r["clip_id"], ("unconverted", 0.0))
        if st != "ok":
            drops[pool_name][st] += 1
            continue
        wav = "clips/%s/%s.wav" % (r["child"], r["clip_id"])
        if not (DATA / wav).exists():
            drops[pool_name]["wav missing on disk"] += 1
            continue
        cell = "en/letters" if (r["lang"] == "en" and r["item"] in ("CL", "SL")) else "%s/%s" % (r["lang"], r["item"])
        k = pkey(r["que_text"])
        rows.append({"clip_id": r["clip_id"], "child": r["child"], "class": r["class"], "region": r["region"],
                     "lang": r["lang"], "item": r["item"], "que_id": r["que_id"], "que_text": r["que_text"],
                     "is_correct": r["is_correct"], "split": split_of[r["child"]],
                     "prompt_heldout": 1 if k in held.get(cell, []) else 0,
                     "duration": round(d, 3), "wav": wav, "scribe_subset": 0, "flow_sample": 0})
    rows.sort(key=lambda r: r["clip_id"])

    sub, sub_stats = pick_scribe_subset(rows)
    flow = pick_flow_sample(rows)
    for r in rows:
        r["scribe_subset"] = 1 if r["clip_id"] in sub else 0
        r["flow_sample"] = 1 if r["clip_id"] in flow else 0

    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(COLUMNS)
    for r in rows:
        w.writerow([("%.3f" % r[c]) if c == "duration" else r[c] for c in COLUMNS])
    text = buf.getvalue()
    if pool == "all" and (MAN / "clips.csv").exists():
        # the GPU lane may already be reading the READY version: its (main) rows must not change
        old = set((MAN / "clips.csv").read_text(encoding="utf-8").splitlines())
        same = old <= set(text.splitlines())
        log("main rows unchanged after the extra append:", same)
        assert same, "main rows changed"
    atomic_write(MAN / "clips.csv", text)

    stats = build_stats(rows, drops, held, sub_stats, flow)
    stats["pool"] = pool
    atomic_write(MAN / "stats.json", json.dumps(stats, ensure_ascii=False, indent=2) + "\n")
    if pool == "main":
        # a rewritten class 1-3 manifest has no class 4-5 rows until `manifest --pool all` runs again
        if (MAN / "READY2").exists():
            (MAN / "READY2").unlink()
        (MAN / "READY").touch()
    elif pool == "all":
        (MAN / "READY2").touch()  # class 4 and 5 rows (test and extra) are in clips.csv
    log("manifest %s: %d clips, %d children; READY=%s READY2=%s"
        % (pool, len(rows), len({r["child"] for r in rows}), (MAN / "READY").exists(), (MAN / "READY2").exists()))
    print_summary(stats)


def build_stats(rows, drops, held, sub_stats, flow):
    def nested():
        return collections.defaultdict(lambda: collections.defaultdict(lambda: collections.defaultdict(
            lambda: collections.defaultdict(lambda: collections.defaultdict(int)))))
    clips_cube, kids_cube = nested(), nested()
    kid_sets = collections.defaultdict(set)
    hours = collections.defaultdict(float)
    for r in rows:
        lab = "correct" if r["is_correct"] else "misread"
        clips_cube[r["split"]][r["lang"]][r["item"]][lab][str(r["class"])] += 1
        kid_sets[(r["split"], r["lang"], r["item"], lab, str(r["class"]))].add(r["child"])
        hours[r["split"]] += r["duration"] / 3600.0
        hours["lang:" + r["lang"]] += r["duration"] / 3600.0
        hours["total"] += r["duration"] / 3600.0
    for (s, lg, it, lab, cl), kids in kid_sets.items():
        kids_cube[s][lg][it][lab][cl] = len(kids)

    def plain(o):
        if isinstance(o, dict):
            return {k: plain(v) for k, v in o.items()}
        return o

    by_split_kids = collections.defaultdict(set)
    by_class_region = collections.defaultdict(set)
    for r in rows:
        by_split_kids[r["split"]].add(r["child"])
        by_class_region["%s|class%s|%s" % (r["split"], r["class"], r["region"])].add(r["child"])
    by_split_clips = collections.Counter(r["split"] for r in rows)
    misread = collections.defaultdict(lambda: [0, 0])
    for r in rows:
        key = "%s/%s" % (r["lang"], r["item"])
        misread[key][0] += 1
        misread[key][1] += 1 - r["is_correct"]
    prompts = {}
    distinct = collections.defaultdict(set)
    for r in rows:
        cell = "en/letters" if (r["lang"] == "en" and r["item"] in ("CL", "SL")) else "%s/%s" % (r["lang"], r["item"])
        distinct[cell].add(pkey(r["que_text"]))
    for cell, ks in sorted(distinct.items()):
        prompts[cell] = {"distinct_in_manifest": len(ks), "heldout": len([k for k in ks if k in held.get(cell, [])]),
                         "heldout_in_cell_overall": len(held.get(cell, []))}
    heldout_clips = collections.Counter(r["split"] for r in rows if r["prompt_heldout"])
    return {
        "generated": time.strftime("%Y-%m-%d %H:%M:%S"),
        "seed": SEED,
        "clips_total": len(rows),
        "children_total": len({r["child"] for r in rows}),
        "children_by_split": {k: len(v) for k, v in sorted(by_split_kids.items())},
        "clips_by_split": dict(sorted(by_split_clips.items())),
        "children_by_split_class_region": {k: len(v) for k, v in sorted(by_class_region.items())},
        "class_4_5": {sp: {"children": len({r["child"] for r in rows if r["class"] in EXTRA_CLASSES and r["split"] == sp}),
                           "clips": sum(1 for r in rows if r["class"] in EXTRA_CLASSES and r["split"] == sp)}
                      for sp in ("test", "extra")},
        "misread_share_by_lang_item": {k: {"clips": v[0], "misread": v[1], "share": round(v[1] / float(v[0]), 4)}
                                       for k, v in sorted(misread.items())},
        "prompts": prompts,
        "heldout_prompt_clips_by_split": dict(sorted(heldout_clips.items())),
        "scribe_subset_clips": {"total": sum(sub_stats.values()), "by_split_lang_item": sub_stats},
        "flow_sample_clips": len(flow),
        "conversion_drops": {k: dict(v) for k, v in drops.items()},
        "hours": {k: round(v, 3) for k, v in sorted(hours.items())},
        "clips_cube_split_lang_item_correct_class": plain(clips_cube),
        "children_cube_split_lang_item_correct_class": plain(kids_cube),
    }


def print_summary(st):
    log("children by split:", st["children_by_split"])
    log("clips by split:", st["clips_by_split"])
    log("misread share:", {k: v["share"] for k, v in st["misread_share_by_lang_item"].items()})
    log("held-out prompts:", st["prompts"])
    log("scribe subset:", st["scribe_subset_clips"]["total"], " flow sample:", st["flow_sample_clips"])
    log("drops:", st["conversion_drops"], " hours:", st["hours"])


# ----------------------------------------------------------------------------- cleanup

def cleanup():
    for p in (DATA / "aser" / "repo", EXTRACT):
        if p.exists():
            shutil.rmtree(str(p), ignore_errors=True)
            log("deleted", p)
    log("free %.1f GB" % free_gb())


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("stage", choices=["scan", "convert", "manifest", "cleanup", "all"])
    ap.add_argument("--pool", choices=["main", "extra", "all"], default=None)
    ap.add_argument("--cleanup", action="store_true", help="with `all`: delete the zips at the end")
    a = ap.parse_args()
    if free_gb() < DISK_FLOOR_GB:
        raise SystemExit("disk below %d GB" % DISK_FLOOR_GB)
    if a.stage == "scan":
        scan()
    elif a.stage == "convert":
        convert(a.pool or "main")
    elif a.stage == "manifest":
        manifest(a.pool or "main")
    elif a.stage == "cleanup":
        cleanup()
    else:
        scan()
        convert("main")
        manifest("main")
        convert("extra")
        manifest("all")
        if a.cleanup:
            cleanup()


if __name__ == "__main__":
    main()

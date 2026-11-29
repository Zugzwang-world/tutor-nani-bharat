#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.9"
# dependencies = []
# ///
"""TN-03 lane L0, stage 1: fetch the ASER Hindi zips (one zip per child).

Fetches only `Data/Hindi RJ` and `Data/Hindi UP` of PrathamOrg/ASER-Dataset
into $DATA/aser/repo/Data/ and checks every zip against the GitHub tree (name and size).
Marathi MH is never fetched (the product is Hindi to English).

The zips are untrusted data: this script never opens or runs anything in them.
Safe to re-run: an existing complete checkout is left alone.

    uv run scripts/learner/data_fetch.py            # per-zip fetches from raw GitHub, 8 workers, size-checked
    uv run scripts/learner/data_fetch.py --clone    # try the shallow sparse clone first, then per-zip

On 30 Nov 2026 the sparse blob-filtered clone sat at 0 bytes for 90 s while GitHub built
the pack, so the per-zip fetch (about 4 min for 565 MB) is the default.

DATA defaults to ~/code/tutor-nani-bharat-data (override with TN_DATA).
ASER audio is CC BY-NC-SA 4.0: it never goes into git or under the repo.
"""
import concurrent.futures as cf
import json
import os
import subprocess
import sys
import urllib.request
from pathlib import Path

DATA = Path(os.environ.get("TN_DATA", Path.home() / "code/tutor-nani-bharat-data"))
ASER = DATA / "aser"
REPO = ASER / "repo"
URL = "https://github.com/PrathamOrg/ASER-Dataset"
FOLDERS = ["Data/Hindi RJ", "Data/Hindi UP"]
RAW = "https://raw.githubusercontent.com/PrathamOrg/ASER-Dataset/master/"
API_TREE = "https://api.github.com/repos/PrathamOrg/ASER-Dataset/git/trees/master?recursive=1"


def run(cmd, cwd=None):
    print("+", " ".join(cmd), flush=True)
    return subprocess.run(cmd, cwd=cwd, check=True)


def count_zips():
    return {f: len(list((REPO / f).glob("*.zip"))) for f in FOLDERS}


def clone():
    ASER.mkdir(parents=True, exist_ok=True)
    if not (REPO / ".git").exists():
        run(["git", "clone", "--depth", "1", "--filter=blob:none", "--sparse", URL, str(REPO)])
    run(["git", "sparse-checkout", "set", *FOLDERS], cwd=str(REPO))
    # sparse-checkout set pulls the blobs for the chosen folders in batches
    n = count_zips()
    print("zips after clone:", n, flush=True)
    if min(n.values()) < 100:
        raise RuntimeError("clone looks incomplete: %r" % n)


def tree_zips():
    """The authoritative list of (path, size) from the GitHub tree API (cached in $DATA/aser/tree.json)."""
    cache = ASER / "tree.json"
    if cache.exists():
        return json.loads(cache.read_text())
    req = urllib.request.Request(API_TREE, headers={"User-Agent": "tn-data/1"})
    tree = json.load(urllib.request.urlopen(req, timeout=60))["tree"]
    out = [[t["path"], t["size"]] for t in tree
           if t["type"] == "blob" and t["path"].lower().endswith(".zip")
           and any(t["path"].startswith(f + "/") for f in FOLDERS)]
    cache.write_text(json.dumps(out))
    return out


def raw_fetch(workers=8):
    items = tree_zips()
    print("raw per-zip fetch:", len(items), "zips", flush=True)

    def get(item):
        p, size = item
        dst = REPO / p
        if dst.exists() and dst.stat().st_size == size:
            return 0
        dst.parent.mkdir(parents=True, exist_ok=True)
        url = RAW + urllib.request.quote(p)
        last = None
        for attempt in range(4):
            try:
                data = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "tn-data/1"}), timeout=60).read()
                if len(data) != size:
                    raise RuntimeError("size %d != %d" % (len(data), size))
                tmp = dst.with_suffix(".part")
                tmp.write_bytes(data)
                tmp.rename(dst)
                return 1
            except Exception as e:  # noqa
                last = e
        print("FAILED", p, last, flush=True)
        return 0

    with cf.ThreadPoolExecutor(workers) as ex:
        got = sum(ex.map(get, items))
    print("fetched", got, flush=True)


def verify():
    """Every zip in the tree is on disk with the tree's size. Returns the number of problems."""
    bad = 0
    for p, size in tree_zips():
        f = REPO / p
        if not f.exists() or f.stat().st_size != size:
            print("MISSING or wrong size:", p, flush=True)
            bad += 1
    print("verify: %d zips in the tree, %d problems" % (len(tree_zips()), bad), flush=True)
    return bad


def main():
    ASER.mkdir(parents=True, exist_ok=True)
    if "--clone" in sys.argv:
        try:
            clone()
        except Exception as e:  # noqa
            print("clone failed (%s); falling back to raw per-zip fetches" % e, flush=True)
    raw_fetch()
    for _ in range(3):
        if verify() == 0:
            break
        raw_fetch()
    bad = verify()
    print("done:", count_zips(), "problems:", bad, flush=True)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()

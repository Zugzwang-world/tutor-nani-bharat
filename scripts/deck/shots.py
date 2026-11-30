#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.12"
# dependencies = ["playwright==1.64.0"]
# ///
"""One 1440x900 screenshot per story chapter, for the deck (a slide with `when_image` in docs/deck/deck.yaml uses it).

    uv run scripts/deck/shots.py --base http://localhost:3411 [--out out/story-shots] [--chapters 2,3,4,5,6] [--wait 5]

Opens BASE/story?chapter=N in its own browser context (never touches production state: it only looks, it does not click),
waits for the page and its live panel to settle, and writes OUT/chN.png. It refuses a shot whose page shows the
"Running without keys" pill, an error boundary or a banned word, and says which. The playwright pin matches the Chromium
already in ~/Library/Caches/ms-playwright; nothing here downloads a browser.
"""

from __future__ import annotations

import argparse
import re
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

BAD = re.compile(r"running without keys|\bpending\b|still measuring|\bindore\b|\bsaathi\b|rajwada|\blorem\b|\btodo\b|something went wrong", re.I)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--base", required=True, help="the local build, for example http://localhost:3411")
    ap.add_argument("--out", default="out/story-shots")
    ap.add_argument("--chapters", default="2,3,4,5,6")
    ap.add_argument("--wait", type=float, default=5.0, help="seconds to let the infographic and the live panel settle")
    ap.add_argument("--path", default="/story?chapter={n}", help="URL path template ({n} is the chapter number)")
    a = ap.parse_args()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    bad = 0
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for n in [int(x) for x in a.chapters.split(",") if x]:
            ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
            page = ctx.new_page()
            errors: list[str] = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(a.base.rstrip("/") + a.path.format(n=n), wait_until="load", timeout=60000)
            time.sleep(a.wait)
            text = page.inner_text("body")
            hit = BAD.search(text)
            dest = out / f"ch{n}.png"
            if hit or errors:
                bad += 1
                dest.unlink(missing_ok=True)  # no shot beats a shot with a pill or an error in it
                print(f"ch{n}: NOT saved ({'banned text: ' + hit.group(0) if hit else 'page error: ' + errors[0][:120]})")
            else:
                page.screenshot(path=str(dest))
                print(f"ch{n}: {dest} ({dest.stat().st_size // 1024} KB)")
            ctx.close()
        browser.close()
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()

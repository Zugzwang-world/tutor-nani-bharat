# /// script
# requires-python = ">=3.10"
# dependencies = ["pypdf>=5.1", "pillow>=10.4"]
# ///
"""Bring a deck PDF under a size cap by downsampling its embedded images. Text stays text.

  uv run scripts/deck/shrink_pdf.py IN.pdf --max-mb 5 [--out OUT.pdf] [--check-text]

An AI evaluator is likely to read the PDF's text, so pages are never rasterised: only images
are re-encoded, in passes that lower the longest side and the JPEG quality until the file fits.
Images with real transparency are left as they are. With --check-text it extracts every page's
text before and after (pypdf) and fails if any page's title line or text changed.

Prints the size before and after and the pass that fitted. Exit 0 when the file fits,
1 when even the smallest pass does not (the output is still written), 2 on bad input.
Default output: IN-<N>mb.pdf beside the input.
"""
from __future__ import annotations

import argparse
import io
import sys
from pathlib import Path

from PIL import Image
from pypdf import PdfReader, PdfWriter

# (longest side in px, JPEG quality): gentle first, then harder.
PASSES = [(2400, 85), (1920, 80), (1600, 75), (1280, 72), (1024, 68), (800, 62), (640, 55)]


def page_texts(path: Path) -> list[str]:
    return [(p.extract_text() or "").strip() for p in PdfReader(str(path)).pages]


def title(text: str) -> str:
    return next((ln.strip() for ln in text.splitlines() if ln.strip()), "")


def opaque_rgb(img: Image.Image) -> Image.Image | None:
    """The image as RGB or L, or None when it has real transparency (left untouched)."""
    if img.mode in ("RGB", "L"):
        return img
    if img.mode in ("RGBA", "LA", "P", "PA"):
        rgba = img.convert("RGBA")
        if rgba.getchannel("A").getextrema()[0] < 255:
            return None
        return rgba.convert("RGB")
    if img.mode == "CMYK":
        return img.convert("RGB")
    return img.convert("RGB")


def shrink_once(src: Path, dst: Path, max_side: int, quality: int) -> tuple[int, int]:
    writer = PdfWriter(clone_from=str(src))
    changed = skipped = 0
    for page in writer.pages:
        for image in page.images:
            try:
                img = opaque_rgb(image.image)
                if img is None:
                    skipped += 1
                    continue
                if max(img.size) > max_side:
                    img = img.copy()
                    img.thumbnail((max_side, max_side), Image.LANCZOS)
                image.replace(img, quality=quality)
                changed += 1
            except Exception:  # an image pypdf cannot decode or replace stays as it is
                skipped += 1
    # No compress_identical_objects(): on a Keynote PDF it dropped a shared ICC profile and broke untouched images.
    with open(dst, "wb") as fh:
        writer.write(fh)
    return changed, skipped


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("pdf", type=Path)
    ap.add_argument("--max-mb", type=float, required=True, help="the size cap in MB (1 MB = 1,000,000 bytes, as portals count)")
    ap.add_argument("--out", type=Path)
    ap.add_argument("--check-text", action="store_true", help="fail if any page's text changed")
    a = ap.parse_args()
    if not a.pdf.is_file():
        print(f"shrink_pdf: no file {a.pdf}", file=sys.stderr)
        return 2
    cap = int(a.max_mb * 1_000_000)
    out = a.out or a.pdf.with_name(f"{a.pdf.stem}-{a.max_mb:g}mb.pdf")
    before = a.pdf.stat().st_size
    print(f"before: {before / 1e6:.2f} MB, cap {a.max_mb:g} MB")
    if before <= cap:
        out.write_bytes(a.pdf.read_bytes())
        print(f"already under the cap: copied to {out}")
        fitted = True
    else:
        fitted = False
        for side, q in PASSES:
            changed, skipped = shrink_once(a.pdf, out, side, q)
            size = out.stat().st_size
            print(f"pass {side}px q{q}: {size / 1e6:.2f} MB ({changed} images re-encoded, {skipped} left as they are)")
            if size <= cap:
                fitted = True
                break
    after = out.stat().st_size
    print(f"after: {after / 1e6:.2f} MB -> {out}")
    ok = fitted
    if a.check_text:
        old, new = page_texts(a.pdf), page_texts(out)
        same_pages = len(old) == len(new)
        bad = [i + 1 for i, (x, y) in enumerate(zip(old, new)) if x != y]
        for i, t in enumerate(new, 1):
            print(f"page {i} title: {title(t)[:80] or '(no text on this page)'}")
        if not same_pages or bad:
            print(f"TEXT CHANGED on pages {bad or 'count'}", file=sys.stderr)
            ok = False
        else:
            print(f"text check: all {len(new)} pages extract the same text as before")
    if not fitted:
        print(f"still over {a.max_mb:g} MB after the smallest pass: cut pictures from the deck", file=sys.stderr)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())

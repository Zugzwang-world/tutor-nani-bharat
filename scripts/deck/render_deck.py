#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.12"
# dependencies = ["playwright==1.64.0", "python-pptx>=1.0.2"]
# ///
"""Render a .pptx to one PNG per slide and a PDF, for checking by eye and for portals that want a PDF (generalised from the Innodata run's render_slides.py).

    uv run scripts/deck/render_deck.py out/deck/deck.pptx [--out-dir out/deck] [--google-font "League Spartan:400,700"] [--max-mb 5]

macOS only. Keynote's scripting needs an automation permission an unattended run cannot grant (a known lesson), and LibreOffice
is not installed, so this uses two pieces every Mac here already has:

1. Quick Look (`qlmanage -p -o`) converts the .pptx to HTML with Apple's Office importer: every slide as absolutely placed
   text boxes, shapes and images, the way PowerPoint lays them out.
2. Headless Chromium (Playwright; the build already in ~/Library/Caches/ms-playwright) renders that HTML to a 1920-wide PNG per
   slide and a vector PDF with one page per slide.

Fonts: a font the Mac does not have is replaced by Chromium's default (a serif: if the PNGs look like Times, that is why).
--google-font NAME[=GOOGLE_FAMILY][:WEIGHTS] (repeatable) loads a family from Google Fonts under the name the template uses, e.g.
--google-font "League Spartan:400,700" --google-font "League Spartan Medium=League Spartan:500" (needs network; if it cannot
load, the script says so and falls back).
Quick Look is an approximation of PowerPoint: line wrapping, and effects it cannot express (some gradients, WordArt), can differ.
Treat the PNGs as a check, and open the .pptx itself for the final word. Writes OUT_DIR/png/slide_NN.png and OUT_DIR/NAME.pdf.
--max-mb N (a portal's PDF size cap) then runs shrink_pdf.py on that PDF in place: images downsampled, text kept as text, and
every page's text checked unchanged.
"""

from __future__ import annotations

import argparse
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request
from pathlib import Path

from playwright.sync_api import sync_playwright

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140 Safari/537.36"
PNG_W = 1920


def without_notes(pptx: Path, work: Path) -> Path:
    """A temporary copy with the speaker-notes slides removed. Quick Look's Office importer produces NO preview for a .pptx
    that python-pptx has given notes (checked 26 Nov 2026 on macOS 15: with notes, `qlmanage` says "did not produce any
    preview"; the same deck without them previews fine). The real .pptx keeps its notes; only the rendered copy loses them."""
    from pptx import Presentation

    prs = Presentation(str(pptx))
    for slide in prs.slides:
        for rid, rel in list(slide.part.rels.items()):
            if rel.reltype.endswith("/notesSlide"):
                slide.part.drop_rel(rid)
    out = work / "render_copy.pptx"
    prs.save(str(out))
    return out


def quicklook_html(pptx: Path, work: Path) -> Path:
    pptx = without_notes(pptx, work)
    r = subprocess.run(["qlmanage", "-p", "-o", str(work), str(pptx)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                       timeout=120)  # fmt: skip
    html = work / f"{pptx.name}.qlpreview" / "Preview.html"
    if r.returncode or not html.is_file():
        sys.exit(f"render_deck: Quick Look wrote no preview for {pptx} (exit {r.returncode})")
    # Quick Look draws shapes it cannot express in HTML (rounded boxes, arrows) as small PDFs, which an <img> cannot show:
    # convert each to SVG (vector, so the PDF stays sharp); without poppler, to a bitmap.
    text = html.read_text(encoding="utf-8")
    for pdf in sorted(html.parent.glob("Attachment*.pdf")):
        if shutil.which("pdftocairo"):
            out = pdf.with_suffix(".svg")
            subprocess.run(["pdftocairo", "-svg", str(pdf), str(out)], check=True)
        else:
            out = pdf.with_suffix(".png")
            subprocess.run(["sips", "-s", "format", "png", str(pdf), "--out", str(out)], check=True, stdout=subprocess.DEVNULL)
        text = text.replace(f'"{pdf.name}"', f'"{out.name}"')
    html.write_text(text, encoding="utf-8")
    return html


def font_css(fonts: list[str]) -> tuple[str, list[str]]:
    """@font-face rules for each --google-font NAME[=GOOGLE_FAMILY][:WEIGHTS]; returns (css, notes about fonts that did not load).

    NAME is the family name the template uses (see the font-family names in the render, or the template's theme); GOOGLE_FAMILY is
    the Google Fonts family to load for it when the names differ ("League Spartan Medium=League Spartan:500"). With a single
    weight the face answers to every weight, so a name that is really "the medium cut" renders as that cut, bold or not."""
    css_out, notes = [], []
    for spec in fonts:
        head, _, weights = spec.partition(":")
        name, _, gfam = head.partition("=")
        gfam = gfam or name
        wl = [w for w in (weights or "400;700").replace(",", ";").split(";") if w]
        url = f"https://fonts.googleapis.com/css2?family={urllib.parse.quote_plus(gfam)}:wght@{';'.join(wl)}&display=block"
        try:
            css = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=20).read().decode()
        except OSError as e:
            notes.append(f"{gfam} did not load ({e}); Chromium's default stands in")
            continue
        for blk in re.findall(r"@font-face\s*{[^}]*}", css):
            blk = re.sub(r"font-family:\s*[^;]+;", f'font-family: "{name}";', blk)
            if len(wl) == 1:
                blk = re.sub(r"font-weight:\s*[^;]+;", "font-weight: 100 900;", blk)
            css_out.append(blk)
    return "\n".join(css_out), notes


def render(pptx: Path, out_dir: Path, fonts: list[str]) -> None:
    png_dir = out_dir / "png"
    png_dir.mkdir(parents=True, exist_ok=True)
    for old in png_dir.glob("slide_*.png"):
        old.unlink()
    pdf = out_dir / f"{pptx.stem}.pdf"
    with tempfile.TemporaryDirectory() as tmp:
        html = quicklook_html(pptx, Path(tmp))
        css, notes = font_css(fonts)
        page_html = html.read_text(encoding="utf-8")
        page_html = page_html.replace("<head>", f"<head><style>{css}</style>", 1)
        html.write_text(page_html, encoding="utf-8")
        with sync_playwright() as p:
            try:
                browser = p.chromium.launch()
            except Exception as e:  # never download a browser here
                sys.exit(f"render_deck: Chromium would not start ({str(e).splitlines()[0]}); run machine/check.sh. "
                         "The playwright pin must match ~/Library/Caches/ms-playwright")  # fmt: skip
            page = browser.new_page(viewport={"width": 1400, "height": 900})
            page.goto(html.as_uri())
            page.wait_for_load_state("networkidle")
            page.evaluate("document.fonts.ready.then(() => true)")
            slides = page.query_selector_all("div.slide")
            if not slides:
                sys.exit("render_deck: Quick Look's HTML has no div.slide: is this a PowerPoint file?")
            box = slides[0].bounding_box()
            sw, sh = round(box["width"]), round(box["height"])  # slide size in CSS px (Quick Look uses points)
            page.close()
            page = browser.new_page(viewport={"width": sw + 40, "height": sh + 40}, device_scale_factor=PNG_W / sw)
            page.goto(html.as_uri())
            page.wait_for_load_state("networkidle")
            page.evaluate("document.fonts.ready.then(() => true)")
            loaded = page.evaluate("[...document.fonts].filter(f => f.status === 'loaded').length")
            for i, el in enumerate(page.query_selector_all("div.slide"), 1):
                el.screenshot(path=str(png_dir / f"slide_{i:02d}.png"))
            page.add_style_tag(content=f"@page {{ size: {sw}px {sh}px; margin: 0; }} "
                               "@media print { body { margin: 0 !important; background: white !important; } "
                               "div.slide { margin: 0 !important; box-shadow: none !important; break-after: page; } }")  # fmt: skip
            page.emulate_media(media="print")
            page.pdf(path=str(pdf), width=f"{sw}px", height=f"{sh}px", print_background=True,
                     margin={"top": "0", "bottom": "0", "left": "0", "right": "0"})  # fmt: skip
            n = len(page.query_selector_all("div.slide"))
            browser.close()
    print(f"{n} slides -> {png_dir}/slide_NN.png ({PNG_W} px wide) and {pdf} ({pdf.stat().st_size // 1024} KB); "
          f"{loaded} web font faces loaded" + ("; " + "; ".join(notes) if notes else ""))  # fmt: skip


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("pptx")
    ap.add_argument("--out-dir", default="out/deck")
    ap.add_argument("--google-font", action="append", default=[], metavar="NAME[=GOOGLE_FAMILY][:WEIGHTS]")
    ap.add_argument("--max-mb", type=float, help="shrink the PDF under this cap (shrink_pdf.py), text kept as text")
    a = ap.parse_args()
    if sys.platform != "darwin" or not shutil.which("qlmanage"):
        sys.exit("render_deck: needs macOS Quick Look (qlmanage); on another system, see the module README")
    pptx = Path(a.pptx)
    if not pptx.is_file():
        sys.exit(f"render_deck: {pptx} not found")
    render(pptx, Path(a.out_dir), a.google_font)
    if a.max_mb:
        pdf = Path(a.out_dir) / f"{pptx.stem}.pdf"
        tmp = pdf.with_name(pdf.stem + ".shrunk.pdf")
        shrink = Path(__file__).with_name("shrink_pdf.py")
        r = subprocess.run(["uv", "run", "--quiet", str(shrink), str(pdf), "--max-mb", f"{a.max_mb:g}", "--out", str(tmp), "--check-text"])
        if r.returncode != 0:
            sys.exit(f"render_deck: {pdf} could not be brought under {a.max_mb:g} MB with its text intact (see above)")
        tmp.replace(pdf)


if __name__ == "__main__":
    main()

#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.12"
# dependencies = ["python-pptx>=1.0.2", "pyyaml>=6"]
# ///
"""Build a deck on the organizers' PowerPoint template.

    uv run scripts/deck/build_deck.py --template docs/deck/template.pptx --list-layouts
    uv run scripts/deck/build_deck.py --template docs/deck/template.pptx --content docs/deck/deck.yaml --out out/deck/deck.pptx
    uv run scripts/deck/render_deck.py out/deck/deck.pptx        # PNG per slide and a PDF

The template is the organizers' file, exported as .pptx (from Google Slides: File, Download, PowerPoint). Slides are built
from ITS layouts and placeholders, so the organizers' design (backgrounds, logos, fonts, footer bars) comes through as they
made it. Nothing about the template is hard-coded: `--list-layouts` shows what it has, deck.yaml names layouts.

deck.yaml (see docs/deck/deck.yaml):

    slides:
      - layout: Title Slide          # a layout name in the template (exact; case-insensitive)
        title: "Idea name"
        subtitle: "One line"
      - layout: Title and Content
        title: "The problem"
        bullets: ["First point", "Second point with {{HEADLINE_NUMBER}} in it"]
        image: docs/media/shot.png    # into the layout's picture placeholder, else beside the text
        image_pos: [8.2, 1.9, 4.2]    # optional: x, y, width (and height) in inches, to place the picture exactly
        body_box: [0.8, 1.85, 7.0, 5.0]  # optional: x, y, width, height in inches, to narrow the text
        size: 16                         # optional: bullet font size in points, for a slide with more words
        when_image: {image: out/shots/ch2.png, image_pos: [7.6, 2.0, 5.1], body_box: [0.8, 1.85, 6.6, 5.0], size: 15}
                                         # optional: these keys apply only if the picture file exists (the chapter screenshots)
        notes: "What to say"

Some templates (a Google Slides export is often like this) keep their design on EXAMPLE SLIDES rather than in layouts: a header
picture, a footer bar, logos drawn on slide 2. For those, give `base: N` (1-based, as `--list-layouts` counts the example slides):
the new slide gets the layout of example slide N and a copy of its non-placeholder shapes (pictures, bars, logos, text boxes).
When the example's text is in text boxes rather than placeholders, set it with `fields: {"Shape name": "new text"}` (the names
and current text are printed by --list-layouts); the first run's formatting is kept. Image shapes cannot be set that way.

Slide fields fill placeholders by type: title -> title; subtitle -> subtitle; bullets -> the first body placeholder (one
paragraph each; "  - " prefix for a second level); image -> the first picture placeholder (or a free picture); empty
placeholders are removed so no "Click to add text" shows. The template's own example slides are dropped unless
--keep-template-slides. `{{KEY}}` in any text is filled from --numbers (default docs/deck/numbers.json); keys with no value
stay as they are and are listed, so a number is never typed into the deck by hand: refresh numbers.json from its one source of
truth and run this again.
"""

from __future__ import annotations

import argparse
import copy
import json
import re
import sys
from pathlib import Path

import yaml
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import PP_PLACEHOLDER
from pptx.oxml.ns import qn
from pptx.util import Emu, Inches, Pt

TITLE = {PP_PLACEHOLDER.TITLE, PP_PLACEHOLDER.CENTER_TITLE}
BODY = {PP_PLACEHOLDER.BODY, PP_PLACEHOLDER.OBJECT}
PICTURE = {PP_PLACEHOLDER.PICTURE}
KEY = re.compile(r"\{\{([A-Za-z0-9_]+)\}\}")


def die(msg: str, code: int = 1) -> None:
    print(f"build_deck: {msg}", file=sys.stderr)
    sys.exit(code)


def list_layouts(prs: Presentation) -> None:
    w, h = prs.slide_width / 914400, prs.slide_height / 914400
    print(f"slide size {w:.2f} x {h:.2f} in; {len(prs.slides)} example slides; layouts:")
    for i, sl in enumerate(prs.slides, 1):
        decor = sum(1 for sh in sl.shapes if not sh.is_placeholder)
        title = sl.shapes.title.text[:40] if sl.shapes.title is not None else ""
        print(f"  example slide {i}: layout {sl.slide_layout.name!r}, {decor} non-placeholder shapes, title {title!r}")
        for sh in sl.shapes:
            if not sh.is_placeholder:
                txt = sh.text_frame.text.replace("\n", " / ")[:50] if sh.has_text_frame else ""
                print(f"      shape {sh.name!r} ({sh.shape_type.name if sh.shape_type else 'shape'}){': ' + repr(txt) if txt else ''}")
    for lay in prs.slide_layouts:
        ph = ", ".join(f"{p.placeholder_format.type.name.lower() if p.placeholder_format.type else '?'}#{p.placeholder_format.idx}"
                       for p in lay.placeholders)  # fmt: skip
        print(f"  {lay.name!r}: {ph or 'no placeholders'}")


def pick_layout(prs: Presentation, name: str):
    for lay in prs.slide_layouts:
        if lay.name.lower() == name.lower():
            return lay
    die(f"the template has no layout {name!r}; it has: {', '.join(repr(l.name) for l in prs.slide_layouts)}")


class Filler:
    def __init__(self, numbers: dict[str, str]):
        self.numbers, self.missing = numbers, set()

    def __call__(self, text: str) -> str:
        def sub(m: re.Match) -> str:
            v = self.numbers.get(m.group(1))
            if v is None:
                self.missing.add(m.group(1))
                return m.group(0)
            return str(v)

        return KEY.sub(sub, str(text))


def set_bullets(ph, items: list[str], fill: Filler, size: float | None = None) -> None:
    tf = ph.text_frame
    tf.clear()
    for i, raw in enumerate(items):
        level = 1 if raw.startswith("  - ") else 0
        text = raw[4:] if level else raw
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.text = fill(text)
        p.level = level
        if size:  # a slide that needs smaller text than the template's body size
            for r in p.runs:
                r.font.size = Pt(size)


def remove(shape) -> None:
    shape._element.getparent().remove(shape._element)


def set_text_keep_format(shape, text: str) -> None:
    """Replace a text box's text with `text` (lines split on \\n), keeping the first run's formatting."""
    tf = shape.text_frame
    first = tf.paragraphs[0]
    runs = first.runs
    lines = str(text).split("\n")
    if runs:
        runs[0].text = lines[0]
        for r in runs[1:]:
            r._r.getparent().remove(r._r)
    else:
        first.text = lines[0]
    for extra in tf.paragraphs[1:]:
        extra._p.getparent().remove(extra._p)
    for line in lines[1:]:
        p = tf.add_paragraph()
        p.text = line
        if runs:
            src = runs[0]._r.rPr
            if src is not None and p.runs:
                p.runs[0]._r.insert(0, copy.deepcopy(src))


def clone_decor(src, dst) -> None:
    """Copy src's non-placeholder shapes (pictures, bars, logos) to the back of dst, re-linking their images."""
    spTree, at = dst.shapes._spTree, 2  # after nvGrpSpPr and grpSpPr: behind everything else
    next_id = max([int(i) for i in spTree.xpath(".//p:cNvPr/@id")] + [1]) + 1
    for shp in src.shapes:
        if shp.is_placeholder:
            continue
        el = copy.deepcopy(shp._element)
        for c in el.xpath(".//p:cNvPr"):  # shape ids must be unique on a slide, or PowerPoint offers to repair the file
            c.set("id", str(next_id))
            next_id += 1
        for node in el.iter():
            for attr in (qn("r:embed"), qn("r:link"), qn("r:id")):
                rid = node.get(attr)
                if rid and rid in src.part.rels:
                    rel = src.part.rels[rid]
                    new = dst.part.relate_to(rel.target_ref, rel.reltype, is_external=True) if rel.is_external \
                        else dst.part.relate_to(rel.target_part, rel.reltype)  # fmt: skip
                    node.set(attr, new)
        spTree.insert(at, el)
        at += 1


def add_slide(prs: Presentation, spec: dict, fill: Filler, root: Path, examples: list) -> None:
    extra = spec.get("when_image")  # a picture that may not exist yet: used, with its layout changes, only if the file is there
    if extra and (root / extra["image"]).is_file():
        spec = {**{k: v for k, v in spec.items() if k != "when_image"}, **extra}
    base = None
    if "base" in spec:
        n = int(spec["base"])
        if not 1 <= n <= len(examples):
            die(f"base: {n} but the template has {len(examples)} example slides")
        base = examples[n - 1]
    layout = pick_layout(prs, spec["layout"]) if "layout" in spec else (base.slide_layout if base is not None else None)
    if layout is None:
        die("each slide needs a layout: (or base: N); see --list-layouts")
    slide = prs.slides.add_slide(layout)
    if base is not None:
        clone_decor(base, slide)
    for name, text in (spec.get("fields") or {}).items():
        target = next((sh for sh in slide.shapes if sh.name == name and sh.has_text_frame), None)
        if target is None:
            die(f"fields: no text shape named {name!r} on this slide (see --list-layouts for the example slides' shape names)")
        set_text_keep_format(target, fill(text))
    used = set()
    phs = list(slide.placeholders)
    for ph in phs:
        t = ph.placeholder_format.type
        if t in TITLE and "title" in spec:
            ph.text_frame.text = fill(spec["title"])
            used.add(ph.placeholder_format.idx)
        elif t == PP_PLACEHOLDER.SUBTITLE and "subtitle" in spec:
            ph.text_frame.text = fill(spec["subtitle"])
            used.add(ph.placeholder_format.idx)
    bodies = [p for p in phs if p.placeholder_format.type in BODY and p.placeholder_format.idx not in used]
    if "bullets" in spec:
        if not bodies:
            die(f"layout {spec['layout']!r} has no body placeholder for bullets")
        set_bullets(bodies[0], spec["bullets"], fill, spec.get("size"))
        used.add(bodies[0].placeholder_format.idx)
    if "text" in spec and not used.intersection(p.placeholder_format.idx for p in bodies):
        if bodies:
            bodies[0].text_frame.text = fill(spec["text"])
            used.add(bodies[0].placeholder_format.idx)
    if "body_box" in spec:  # x, y, width, height in inches: narrow the text to leave room for a picture
        if not bodies:
            die(f"layout {spec['layout']!r} has no body placeholder for body_box")
        x, y, w, h = spec["body_box"]
        bodies[0].left, bodies[0].top, bodies[0].width, bodies[0].height = Inches(x), Inches(y), Inches(w), Inches(h)
    if "image" in spec:
        img = root / spec["image"]
        if not img.is_file():
            die(f"image {img} not found")
        pics = [p for p in slide.placeholders if p.placeholder_format.type in PICTURE]
        if "image_pos" in spec:  # x, y, width in inches (height follows the picture's shape), or x, y, width, height
            pos = spec["image_pos"]
            pic = slide.shapes.add_picture(str(img), Inches(pos[0]), Inches(pos[1]), width=Inches(pos[2]),
                                           height=Inches(pos[3]) if len(pos) > 3 else None)  # fmt: skip
            pic.line.color.rgb = RGBColor.from_string("D8C9B0")  # a hairline, so a paper-coloured screenshot has an edge
            pic.line.width = Pt(1)
        elif pics:
            pics[0].insert_picture(str(img))
            used.add(pics[0].placeholder_format.idx)
        else:  # no picture placeholder: the right half of the slide, below the title area, kept inside the slide
            w, h = prs.slide_width, prs.slide_height
            slide.shapes.add_picture(str(img), Emu(int(w * 0.52)), Emu(int(h * 0.25)), width=Emu(int(w * 0.42)))
    for ph in list(slide.placeholders):  # no empty "Click to add text" boxes in the output
        if ph.placeholder_format.idx not in used:
            remove(ph)
    if spec.get("notes"):
        slide.notes_slide.notes_text_frame.text = fill(spec["notes"])


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--template", required=True, help="the organizers' template (.pptx)")
    ap.add_argument("--content", help="the deck content (yaml)")
    ap.add_argument("--out", help="the .pptx to write")
    ap.add_argument("--numbers", help="{KEY: value} json (default docs/deck/numbers.json beside --content's repo root, if present)")
    ap.add_argument("--root", help="folder that image paths are relative to (default: the current folder)")
    ap.add_argument("--list-layouts", action="store_true", help="print the template's layouts and placeholders, then stop")
    ap.add_argument("--keep-template-slides", action="store_true", help="keep the template's example slides")
    a = ap.parse_args()
    template = Path(a.template)
    if not template.is_file():
        die(f"template {template} not found")
    prs = Presentation(str(template))
    if a.list_layouts:
        list_layouts(prs)
        return
    if not (a.content and a.out):
        die("--content and --out are needed to build (or --list-layouts to look)", 2)
    root = Path(a.root or ".")
    numbers_path = Path(a.numbers) if a.numbers else root / "docs/deck/numbers.json"
    numbers = json.loads(numbers_path.read_text()) if numbers_path.is_file() else {}
    spec = yaml.safe_load(Path(a.content).read_text())
    fill = Filler({k: v for k, v in numbers.items()})
    examples = list(prs.slides)  # the template's own example slides, kept until the new ones are built (base: N copies from them)
    for s in spec["slides"]:
        add_slide(prs, s, fill, root, examples)
    if not a.keep_template_slides:
        ids = prs.slides._sldIdLst
        for sld in list(ids)[: len(examples)]:
            prs.part.drop_rel(sld.get(qn("r:id")))
            ids.remove(sld)
    out = Path(a.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    prs.save(str(out))
    print(f"build_deck: {len(spec['slides'])} slides on {template.name} -> {out}")
    if fill.missing:
        print(f"build_deck: no value in {numbers_path.name} for: {', '.join(sorted(fill.missing))} (left as {{{{KEY}}}} in the deck)")


if __name__ == "__main__":
    main()

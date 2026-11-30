#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.12"
# dependencies = ["python-pptx>=1.0.2"]
# ///
"""Make docs/deck/template.pptx: a plain 16:9 template on warm paper with marigold titles.

    uv run scripts/deck/make_template.py [--out docs/deck/template.pptx]

There is no organizers' template, so this builds one from python-pptx's default layouts. It sets the slide to 13.333 x 7.5 in,
paints the master warm paper (#f6efe3), makes titles marigold (#b0560e, Bricolage Grotesque) and body text ink (IBM Plex Sans),
and lays out the placeholders of "Title Slide", "Title and Content" and "Title Only" for 16:9. The look is the story site's.
Fonts are named, not embedded: render_deck.py loads them from Google Fonts (--google-font) when it renders the PDF.
"""

from __future__ import annotations

import argparse
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.oxml.ns import qn
from pptx.util import Emu, Inches, Pt
from lxml import etree

PAPER, INK, NANI, MUTED, CLOUD = "F6EFE3", "2A211A", "B0560E", "6B5B4B", "1D6B73"
HEAD, BODY = "Bricolage Grotesque", "IBM Plex Sans"
W, H = Inches(13.333), Inches(7.5)


def rgb(h: str) -> RGBColor:
    return RGBColor.from_string(h)


def set_bg(el_parent, color: str) -> None:
    """Solid background on a master (the <p:bg> element sits first in <p:cSld>)."""
    cSld = el_parent._element.find(qn("p:cSld"))
    for old in cSld.findall(qn("p:bg")):
        cSld.remove(old)
    bg = etree.SubElement(cSld, qn("p:bg"))
    cSld.remove(bg)
    cSld.insert(0, bg)
    pr = etree.SubElement(bg, qn("p:bgPr"))
    fill = etree.SubElement(pr, qn("a:solidFill"))
    clr = etree.SubElement(fill, qn("a:srgbClr"))
    clr.set("val", color)
    etree.SubElement(pr, qn("a:effectLst"))


def style_runs(tf, font: str, size: float, color: str, bold: bool = False) -> None:
    for p in tf.paragraphs:
        for r in p.runs:
            r.font.name, r.font.size, r.font.bold = font, Pt(size), bold
            r.font.color.rgb = rgb(color)


def place(shape, x, y, w, h) -> None:
    shape.left, shape.top, shape.width, shape.height = Inches(x), Inches(y), Inches(w), Inches(h)


def set_level_style(txBody_style, lvl: int, font: str, size: float, color: str, bullet: str | None, indent_in: float) -> None:
    """Rewrite one a:lvlNpPr in a master's p:bodyStyle / p:titleStyle."""
    tag = qn(f"a:lvl{lvl}pPr")
    old = txBody_style.find(tag)
    if old is not None:
        txBody_style.remove(old)
    ppr = etree.SubElement(txBody_style, tag)
    ppr.set("marL", str(int(Inches(indent_in * lvl))) if bullet else "0")
    ppr.set("indent", str(int(-Inches(0.3))) if bullet else "0")
    ppr.set("algn", "l")
    sp = etree.SubElement(ppr, qn("a:spcBef"))
    etree.SubElement(sp, qn("a:spcPts")).set("val", "700" if lvl == 1 else "300")
    if bullet:
        bc = etree.SubElement(ppr, qn("a:buClr"))
        etree.SubElement(bc, qn("a:srgbClr")).set("val", NANI)
        etree.SubElement(ppr, qn("a:buFont")).set("typeface", "Arial")
        etree.SubElement(ppr, qn("a:buChar")).set("char", bullet)
    else:
        etree.SubElement(ppr, qn("a:buNone"))
    d = etree.SubElement(ppr, qn("a:defRPr"))
    d.set("sz", str(int(size * 100)))
    d.set("b", "0")
    f = etree.SubElement(d, qn("a:solidFill"))
    etree.SubElement(f, qn("a:srgbClr")).set("val", color)
    etree.SubElement(d, qn("a:latin")).set("typeface", font)
    etree.SubElement(d, qn("a:ea")).set("typeface", font)
    etree.SubElement(d, qn("a:cs")).set("typeface", font)
    # keep the children in schema order: lvl1pPr .. lvl9pPr before extLst
    parent = txBody_style
    kids = sorted((k for k in parent if k.tag.startswith("{http://schemas.openxmlformats.org/drawingml/2006/main}lvl")),
                  key=lambda k: k.tag)
    for k in kids:
        parent.remove(k)
    for k in kids:
        parent.append(k)


def set_lst(ph, font: str, size: float, color: str, bold: bool) -> None:
    """Left-aligned, one font, size and colour for a layout placeholder, through its a:lstStyle (what slides inherit)."""
    txBody = ph._element.find(qn("p:txBody"))
    lst = txBody.find(qn("a:lstStyle"))
    for k in list(lst):
        lst.remove(k)
    ppr = etree.SubElement(lst, qn("a:lvl1pPr"))
    ppr.set("marL", "0")
    ppr.set("indent", "0")
    ppr.set("algn", "l")
    sp = etree.SubElement(ppr, qn("a:spcBef"))
    etree.SubElement(sp, qn("a:spcPts")).set("val", "900")
    etree.SubElement(ppr, qn("a:buNone"))
    d = etree.SubElement(ppr, qn("a:defRPr"))
    d.set("sz", str(int(size * 100)))
    d.set("b", "1" if bold else "0")
    f = etree.SubElement(d, qn("a:solidFill"))
    etree.SubElement(f, qn("a:srgbClr")).set("val", color)
    etree.SubElement(d, qn("a:latin")).set("typeface", font)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--out", default="docs/deck/template.pptx")
    a = ap.parse_args()
    prs = Presentation()
    old_w, old_h = prs.slide_width, prs.slide_height
    prs.slide_width, prs.slide_height = W, H
    sx, sy = W / old_w, H / old_h

    master = prs.slide_master
    # rescale every explicit placeholder frame on the master and the layouts from 4:3 to 16:9
    for holder in [master, *prs.slide_layouts]:
        for sh in holder.shapes:
            if sh.left is not None and sh.width is not None:
                sh.left, sh.top = Emu(int(sh.left * sx)), Emu(int(sh.top * sy))
                sh.width, sh.height = Emu(int(sh.width * sx)), Emu(int(sh.height * sy))

    set_bg(master, PAPER)
    style = master._element.find(qn("p:txStyles"))
    title_style, body_style = style.find(qn("p:titleStyle")), style.find(qn("p:bodyStyle"))
    set_level_style(title_style, 1, HEAD, 34, NANI, None, 0)
    title_style.find(qn("a:lvl1pPr")).set("algn", "l")
    # the default title style has bold off and a centered paragraph: left, bold-ish head font
    title_style.find(qn("a:lvl1pPr")).find(qn("a:defRPr")).set("b", "1")
    for lvl, (size, bullet) in enumerate([(18, "•"), (16, "–"), (14, "–"), (14, "–"), (14, "–"), (14, "–"), (14, "–"), (14, "–"),
                                          (14, "–")], 1):  # fmt: skip
        set_level_style(body_style, lvl, BODY, size, INK, bullet, 0.3)

    # master placeholders: title top-left, body below it
    for sh in master.placeholders:
        t = sh.placeholder_format.type
        name = sh.name.lower()
        if "title" in name:
            place(sh, 0.8, 0.5, 11.7, 1.1)
            sh.text_frame.vertical_anchor = MSO_ANCHOR.MIDDLE
        elif "text" in name:
            place(sh, 0.8, 1.75, 11.7, 5.1)
        # date / footer / slide number: small and muted, along the bottom
        elif "date" in name:
            place(sh, 0.8, 6.95, 2.5, 0.35)
        elif "footer" in name:
            place(sh, 4.4, 6.95, 4.5, 0.35)
        elif "number" in name:
            place(sh, 10.0, 6.95, 2.5, 0.35)

    # a marigold rule under the title area, drawn once on the master
    sp = etree.fromstring(
        '<p:sp xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" '
        'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'
        '<p:nvSpPr><p:cNvPr id="90" name="Marigold rule"/><p:cNvSpPr/><p:nvPr userDrawn="1"/></p:nvSpPr>'
        f'<p:spPr><a:xfrm><a:off x="{int(Inches(0.8))}" y="{int(Inches(1.62))}"/><a:ext cx="{int(Inches(1.2))}" cy="{int(Inches(0.06))}"/></a:xfrm>'
        f'<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="{NANI}"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr>'
        '</p:sp>'
    )
    master.shapes._spTree.append(sp)

    for lay in prs.slide_layouts:
        if lay.name == "Title Slide":
            lay._element.set("showMasterSp", "0")  # no master rule here; the title slide draws its own below the title
            for sh in lay.placeholders:
                if "subtitle" in sh.name.lower():
                    place(sh, 0.9, 4.0, 11.5, 2.6)
                    sh.text_frame.vertical_anchor = MSO_ANCHOR.TOP
                    set_lst(sh, BODY, 22, INK, False)
                elif "title" in sh.name.lower():
                    place(sh, 0.9, 1.3, 11.5, 2.0)
                    sh.text_frame.vertical_anchor = MSO_ANCHOR.BOTTOM
                    set_lst(sh, HEAD, 54, NANI, True)
            rule = etree.fromstring(
                '<p:sp xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" '
                'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'
                '<p:nvSpPr><p:cNvPr id="91" name="Marigold rule"/><p:cNvSpPr/><p:nvPr userDrawn="1"/></p:nvSpPr>'
                f'<p:spPr><a:xfrm><a:off x="{int(Inches(0.98))}" y="{int(Inches(3.55))}"/><a:ext cx="{int(Inches(1.6))}" cy="{int(Inches(0.07))}"/></a:xfrm>'
                f'<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="{NANI}"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr>'
                '</p:sp>'
            )
            lay.shapes._spTree.append(rule)
        elif lay.name in ("Title and Content", "Title Only"):
            for sh in lay.placeholders:
                n = sh.name.lower()
                if "title" in n:
                    place(sh, 0.8, 0.5, 11.7, 1.1)
                elif "content" in n or "text" in n:
                    place(sh, 0.8, 1.85, 11.7, 5.0)
    out = Path(a.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    prs.save(str(out))
    print(f"make_template: {out} ({len(prs.slide_layouts)} layouts, 13.333 x 7.5 in)")


if __name__ == "__main__":
    main()

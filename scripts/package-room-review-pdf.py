#!/usr/bin/env python3
"""Package native source-rendered room stills into a room-by-room approval PDF.

Run from any directory with the environment's Python runtime:
    python scripts/package-room-review-pdf.py

Requires ReportLab, Pillow and PyMuPDF. Does not render a browser or modify art.
"""
from __future__ import annotations

import io
import json
from collections import OrderedDict
from pathlib import Path

import fitz
from PIL import Image
from reportlab import rl_config
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas

# Embed JPEG bytes directly instead of ASCII85-expanding each image stream.
rl_config.useA85 = 0


ROOT = Path(__file__).resolve().parents[1]
STILLS = ROOT / "docs" / "room-review-stills"
OUT = ROOT / "review"
PDF = OUT / "tower-all-rooms-before-after.pdf"
W, H = landscape(A4)
MARGIN = 32
GAP = 14
CONTENT = W - MARGIN * 2
PANEL_W = (CONTENT - GAP) / 2
PANEL_H = PANEL_W * 440 / 840

BG = colors.HexColor("#101219")
PANEL = colors.HexColor("#171b24")
INK = colors.HexColor("#edf0f5")
MUTED = colors.HexColor("#aeb7c6")
GOLD = colors.HexColor("#dfb76d")
RULE = colors.HexColor("#343b49")
GREEN = colors.HexColor("#9dc8b6")

manifest = json.loads((STILLS / "manifest.json").read_text())
entries = manifest["entries"]
assert len(entries) == 254, f"Expected 254 room pairs, found {len(entries)}"
assert len({r["id"] for r in entries}) == len(entries), "Room IDs must be unique"
places: OrderedDict[str, list[dict]] = OrderedDict()
for entry in entries:
    places.setdefault(entry["towerId"], []).append(entry)


def text(c, x, y, value, size=11, color=INK, font="Helvetica"):
    c.setFillColor(color)
    c.setFont(font, size)
    c.drawString(x, y, str(value))


def right(c, x, y, value, size=11, color=INK, font="Helvetica"):
    c.setFillColor(color)
    c.setFont(font, size)
    c.drawRightString(x, y, str(value))


def wrap(value, width, font="Helvetica", size=11):
    result = []
    for paragraph in value.split("\n"):
        line = ""
        for word in paragraph.split():
            trial = f"{line} {word}".strip()
            if line and stringWidth(trial, font, size) > width:
                result.append(line)
                line = word
            else:
                line = trial
        result.append(line)
    return result


def paragraph(c, value, x, y, width, size=11, leading=16, color=MUTED, font="Helvetica"):
    for line in wrap(value, width, font, size):
        text(c, x, y, line, size, color, font)
        y -= leading
    return y


def line(c, x1, y1, x2, y2, color=RULE, width=.6):
    c.setStrokeColor(color)
    c.setLineWidth(width)
    c.line(x1, y1, x2, y2)


def page_base(c, number, section):
    c.setFillColor(BG)
    c.rect(0, 0, W, H, fill=1, stroke=0)
    text(c, MARGIN, H - 27, "TOWER", 11, GOLD, "Helvetica-Bold")
    text(c, MARGIN + 62, H - 27, "ROOM GRAPHICS / APPROVAL COPY", 9, MUTED)
    right(c, W - MARGIN, H - 27, "UNCOMMITTED CANDIDATE", 9, GOLD, "Helvetica-Bold")
    line(c, MARGIN, 33, W - MARGIN, 33)
    text(c, MARGIN, 19, "Source-rendered stills. Native HTML gallery is the in-app reference.", 8.5, MUTED)
    right(c, W - MARGIN, 19, f"{section}  |  {number} / {len(entries) + 2}", 8.5, MUTED)


def jpeg_reader(file):
    # JPEG is only packaging compression for the PDF. Runtime WebPs are untouched.
    image = Image.open(STILLS / file).convert("RGB")
    assert image.size == (840, 440), f"Unexpected image size: {file}"
    memory = io.BytesIO()
    image.save(memory, format="JPEG", quality=88, subsampling=0, optimize=True)
    memory.seek(0)
    return ImageReader(memory)


def draw_room_image(c, entry, variant, x, y, w=PANEL_W, h=PANEL_H):
    c.drawImage(jpeg_reader(entry[variant]["file"]), x, y, width=w, height=h, mask=None)
    c.setStrokeColor(RULE)
    c.setLineWidth(.6)
    c.rect(x, y, w, h, fill=0, stroke=1)


def checkbox(c, x, y, label):
    c.setStrokeColor(MUTED)
    c.setLineWidth(.8)
    c.rect(x, y - 2, 10, 10, fill=0, stroke=1)
    text(c, x + 17, y, label, 11, INK)


MATERIALS = {
    "crooked": "Accepted violet blockstone, native banners and warm torchlight.",
    "bloodspire": "Painted violet blockstone with native red cracks, windows and moonlight.",
    "fangs": "Damp teal fieldstone, quiet stone faces and native moss, vines and breaches.",
    "bloodfangs": "Damp teal fieldstone with native webs, thorns, cocoons and blood moon details.",
    "beacon": "Wet green-grey brick with native brass lanterns, portholes and nautical props.",
    "bloodbeacon": "Wet green-grey brick with native red portholes, sea water and tentacle details.",
    "ziggurat": "Broad sandstone faces with native jade, gold, stepped trim and braziers.",
    "bloodziggurat": "Broad sandstone faces with native blood windows, rune light and floating masonry.",
    "needle": "Tall dark glass slabs with controlled violet sheen and native crystal details.",
    "bloodneedle": "Tall dark glass slabs with native blood rifts, red crystals and orbiting shards.",
    "summit": "Dark glass from the Needle family, preserving the summit's native final encounter.",
    "bloodsummit": "Dark glass from the Needle family, preserving the Blood Summit's final encounter.",
}


def cover(c):
    page_base(c, 1, "Overview")
    c.bookmarkPage("overview")
    c.addOutlineEntry("Overview", "overview", level=0)
    text(c, MARGIN, H - 80, "Every room, ready for review", 31, INK, "Helvetica-Bold")
    text(c, MARGIN, H - 109, "254 rooms  /  12 places  /  before and after", 17, GOLD)
    paragraph(c, "A complete review of the approved hybrid material treatment extended across the towers, Blood Moon rooms and both final summits.", MARGIN, H - 140, CONTENT, 12, 17)

    # Material-family samples, all taken from the actual candidate room exports.
    sample_ids = ["crooked-f05-r02", "fangs-f01-r02", "beacon-f01-r03", "ziggurat-f03-r02", "needle-f03-r01"]
    labels = ["SPIRE", "FANGS", "BEACON", "ZIGGURAT", "NEEDLE"]
    by_id = {r["id"]: r for r in entries}
    thumb_gap = 8
    thumb_w = (CONTENT - 4 * thumb_gap) / 5
    thumb_h = thumb_w * 440 / 840
    thumb_y = H - 271
    for i, (rid, label) in enumerate(zip(sample_ids, labels)):
        x = MARGIN + i * (thumb_w + thumb_gap)
        draw_room_image(c, by_id[rid], "after", x, thumb_y, thumb_w, thumb_h)
        text(c, x, thumb_y - 17, label, 9.5, GOLD, "Helvetica-Bold")

    x2 = MARGIN + CONTENT / 2 + 12
    col_w = CONTENT / 2 - 20
    y = H - 324
    text(c, MARGIN, y, "What the two panels show", 14, INK, "Helvetica-Bold")
    y = paragraph(c, "Before is the current approved preview. After is the new candidate. Both use the same room, actors, camera, chest state and frozen pose.", MARGIN, y - 25, col_w, 11, 16)
    paragraph(c, "The 23 ordinary Crooked Spire rooms already use the approved material and remain unchanged. The new pass covers 207 additional interiors and 24 bridges.", MARGIN, y - 8, col_w, 11, 16)

    text(c, x2, H - 324, "How to give a decision", 14, INK, "Helvetica-Bold")
    y = paragraph(c, "Each room starts Pending. Choose Approve or Revise and add a note. Return annotated pages, or send the room IDs and your decisions in chat. The companion HTML gallery also records and exports individual choices.", x2, H - 349, col_w, 11, 16)
    paragraph(c, "No room is approved automatically. This PDF does not commit, publish or change the accepted game.", x2, y - 8, col_w, 11, 16, GOLD)

    line(c, MARGIN, 103, W - MARGIN, 103)
    paragraph(c, "These are source-rendered stills from the game's native scenery and figure code, with CSS geometry and lighting reproduced on CPU canvas. They are not live browser screenshots. Use the native HTML gallery to judge exact browser presentation.", MARGIN, 88, CONTENT, 9.5, 13, MUTED)
    text(c, MARGIN, 43, "Accepted baseline: " + manifest["baselineCommit"], 8.2, MUTED, "Courier")
    c.showPage()


def coverage(c):
    page_base(c, 2, "Coverage index")
    c.bookmarkPage("coverage")
    c.addOutlineEntry("Coverage index", "coverage", level=0)
    text(c, MARGIN, H - 78, "Coverage index", 28, INK, "Helvetica-Bold")
    text(c, MARGIN, H - 106, "Every playable room has an individual review page and stable ID.", 12, MUTED)
    y = H - 147
    columns = [MARGIN + 12, MARGIN + 450, MARGIN + 552, W - MARGIN - 12]
    text(c, columns[0], y, "PLACE", 10, GOLD, "Helvetica-Bold")
    right(c, columns[1], y, "ROOMS", 10, GOLD, "Helvetica-Bold")
    text(c, columns[2], y, "PAGES", 10, GOLD, "Helvetica-Bold")
    right(c, columns[3], y, "INITIAL STATUS", 10, GOLD, "Helvetica-Bold")
    y -= 14
    line(c, MARGIN, y, W - MARGIN, y)
    start = 3
    for i, (place_id, rooms) in enumerate(places.items()):
        top = y
        y -= 23
        if i % 2 == 0:
            c.setFillColor(PANEL)
            c.rect(MARGIN, y - 7, CONTENT, 25, fill=1, stroke=0)
        text(c, columns[0], y, rooms[0]["place"], 11, INK)
        right(c, columns[1], y, str(len(rooms)), 11, INK, "Helvetica-Bold")
        text(c, columns[2], y, f"{start}-{start + len(rooms) - 1}", 11, INK)
        right(c, columns[3], y, "Pending", 10, MUTED)
        c.linkRect("", "place-" + place_id, (MARGIN, y - 7, W - MARGIN, top + 4), relative=0, thickness=0)
        start += len(rooms)
    line(c, MARGIN, y - 14, W - MARGIN, y - 14)
    text(c, MARGIN + 12, y - 39, "TOTAL", 11, GOLD, "Helvetica-Bold")
    right(c, columns[1], y - 39, "254", 12, GOLD, "Helvetica-Bold")
    text(c, columns[2], y - 39, "3-256", 11, GOLD)
    paragraph(c, "Room kinds: 148 combat, 24 bridges, 22 treasure rooms, 20 elite rooms, 16 corridors, 12 gates and 12 boss rooms. Repeated room names remain separate approvals. The two summit entries in each act are included.", MARGIN, 93, CONTENT, 10, 14)
    c.showPage()


def room_page(c, entry, ordinal, first_in_place):
    page_number = ordinal + 2
    page_base(c, page_number, f"Room {ordinal} / {len(entries)}")
    if first_in_place:
        c.bookmarkPage("place-" + entry["towerId"])
        c.addOutlineEntry(entry["place"], "place-" + entry["towerId"], level=0)
    c.bookmarkPage(entry["id"])
    c.addOutlineEntry(f"F{entry['floor']:02d} R{entry['room']:02d} - {entry['name']}", entry["id"], level=1)

    text(c, MARGIN, H - 64, entry["place"].upper(), 10, GOLD, "Helvetica-Bold")
    title_size = 27
    while stringWidth(entry["name"], "Helvetica-Bold", title_size) > CONTENT - 190:
        title_size -= 1
    text(c, MARGIN, H - 96, entry["name"], title_size, INK, "Helvetica-Bold")
    right(c, W - MARGIN, H - 72, f"FLOOR {entry['floor']}  /  ROOM {entry['room']}", 10, MUTED, "Helvetica-Bold")
    right(c, W - MARGIN, H - 92, entry["type"].upper(), 10, MUTED)
    text(c, MARGIN, H - 116, entry["id"], 10.5, MUTED, "Courier")

    label_y = H - 149
    image_top = H - 161
    image_y = image_top - PANEL_H
    x_after = MARGIN + PANEL_W + GAP
    text(c, MARGIN, label_y, "BEFORE", 10.5, GOLD, "Helvetica-Bold")
    right(c, MARGIN + PANEL_W, label_y, "Current approved preview", 9.5, MUTED)
    text(c, x_after, label_y, "AFTER", 10.5, GOLD, "Helvetica-Bold")
    right(c, W - MARGIN, label_y, "Uncommitted candidate", 9.5, MUTED)
    draw_room_image(c, entry, "before", MARGIN, image_y)
    draw_room_image(c, entry, "after", x_after, image_y)

    if entry["changedPixels"] == 0:
        description = "Unchanged in this pass: this Crooked Spire room already has the accepted material treatment."
        color = GREEN
    elif entry["type"] == "bridge":
        description = "Review focus: smoother exterior sky and painted stone faces, with native rails, deck and pixel figures retained."
        color = MUTED
    else:
        description = "Review focus: " + MATERIALS[entry["towerId"]]
        color = MUTED
    paragraph(c, description, MARGIN, image_y - 20, CONTENT, 10.3, 14, color)

    decision_y = 170
    line(c, MARGIN, decision_y + 20, W - MARGIN, decision_y + 20)
    text(c, MARGIN, decision_y, "DECISION", 10, GOLD, "Helvetica-Bold")
    checkbox(c, MARGIN + 92, decision_y, "Pending")
    checkbox(c, MARGIN + 204, decision_y, "Approve")
    checkbox(c, MARGIN + 322, decision_y, "Revise")
    right(c, W - MARGIN, decision_y, "No decision recorded", 9.5, MUTED)
    text(c, MARGIN, 140, "NOTES / REQUESTED CHANGES", 9.5, MUTED, "Helvetica-Bold")
    for y in [117, 91, 65]:
        line(c, MARGIN, y, W - MARGIN, y, RULE, .45)
    c.showPage()


def validate_and_render():
    doc = fitz.open(PDF)
    assert len(doc) == 256, f"Expected 256 pages, found {len(doc)}"
    # Image XObjects may be shared for unchanged pairs; count displayed panels.
    image_count = sum(len(page.get_image_info()) for page in doc)
    assert image_count == 513, f"Expected 508 room panels plus 5 cover samples, found {image_count}"
    errors = []
    for index, page in enumerate(doc):
        assert abs(page.rect.width - W) < .02 and abs(page.rect.height - H) < .02
        for block in page.get_text("dict")["blocks"]:
            if "lines" not in block:
                continue
            for ln in block["lines"]:
                for span in ln["spans"]:
                    x0, y0, x1, y1 = span["bbox"]
                    if x0 < 20 or y0 < 10 or x1 > W - 20 or y1 > H - 10:
                        errors.append({"page": index + 1, "text": span["text"], "box": span["bbox"]})
    assert not errors, f"Text outside safe bounds: {errors[:5]}"
    # Representative native/Moon scene plus title page and long index.
    qa_id = "bloodfangs-f03-r01"
    qa_index = next(i for i, r in enumerate(entries) if r["id"] == qa_id) + 2
    doc[qa_index].get_pixmap(matrix=fitz.Matrix(1.5, 1.5), alpha=False).save(OUT / "tower-room-review-QA.png")
    doc[0].get_pixmap(matrix=fitz.Matrix(1.2, 1.2), alpha=False).save(OUT / "tower-room-review-cover-QA.png")
    doc[1].get_pixmap(matrix=fitz.Matrix(1.2, 1.2), alpha=False).save(OUT / "tower-room-review-index-QA.png")
    summary = {
        "file": str(PDF.relative_to(ROOT)),
        "pages": len(doc),
        "room_pages": len(entries),
        "image_occurrences": image_count,
        "dimensions_points": [W, H],
        "bookmarks": len(doc.get_toc()),
        "bytes": PDF.stat().st_size,
        "text_within_safe_bounds": True,
        "images_per_room_page": [len(doc[i + 2].get_image_info()) for i in range(len(entries))],
        "qa_room": qa_id,
        "qa_page": qa_index + 1,
        "encoding": "JPEG quality 88, chroma subsampling 0, embedded from 840x440 source stills",
    }
    assert all(n == 2 for n in summary["images_per_room_page"]), "Every room page needs two panels"
    (OUT / "tower-room-review-pdf-validation.json").write_text(json.dumps(summary, indent=2) + "\n")
    print(json.dumps({k: v for k, v in summary.items() if k != "images_per_room_page"}, indent=2))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    c = canvas.Canvas(str(PDF), pagesize=(W, H), pageCompression=1, invariant=1)
    c.setTitle("Tower — All Rooms: Before and After Approval Review")
    c.setAuthor("Tower graphics review")
    c.setSubject("254 individual room comparisons. Uncommitted candidate. Source-rendered stills.")
    c.setKeywords("Tower, graphics, before and after, room approval, source-rendered stills")
    cover(c)
    coverage(c)
    last_place = None
    for ordinal, entry in enumerate(entries, start=1):
        room_page(c, entry, ordinal, entry["towerId"] != last_place)
        last_place = entry["towerId"]
    c.save()
    validate_and_render()


if __name__ == "__main__":
    main()

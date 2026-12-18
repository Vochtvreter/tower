"""Lay out exact source-rendered still pairs; no art retouching or grading."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json

ROOT = Path(__file__).resolve().parents[1]
STILLS = ROOT / 'docs/room-review-stills'
OUT = ROOT / 'review'
ROOMS = {r['id']: r for r in json.loads((STILLS / 'manifest.json').read_text())['entries']}
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def font(size, bold=False):
    return ImageFont.truetype(BOLD if bold else FONT, size)

def board(filename, title, ids):
    pad, gap, iw, ih = 32, 24, 840, 440
    width = pad * 2 + gap + iw * 2
    header, row, footer = 154, 512, 68
    canvas = Image.new('RGB', (width, header + len(ids) * row + footer), '#100e18')
    d = ImageDraw.Draw(canvas)
    d.text((pad, 25), 'TOWER / ALL-ROOM GRAPHICS REVIEW', font=font(16, True), fill='#c4a878')
    d.text((pad, 54), title, font=font(35), fill='#eee8f5')
    d.text((pad, 115), 'BEFORE  /  APPROVED PREVIEW', font=font(17, True), fill='#b9a7c7')
    d.text((pad + iw + gap, 115), 'AFTER  /  REVIEW CANDIDATE', font=font(17, True), fill='#e8cc9f')
    for i, rid in enumerate(ids):
        entry = ROOMS[rid]
        y = header + i * row
        d.text((pad, y), f"{entry['place']} · {entry['name']}", font=font(23, True), fill='#e9e1ef')
        detail = f"Floor {entry['floor']} · Room {entry['room']} · {rid}"
        box = d.textbbox((0, 0), detail, font=font(16))
        d.text((width - pad - (box[2] - box[0]), y + 5), detail, font=font(16), fill='#a194ae')
        for j, variant in enumerate(['before', 'after']):
            image = Image.open(STILLS / entry[variant]['file']).convert('RGB')
            assert image.size == (iw, ih)
            x = pad + j * (iw + gap)
            canvas.paste(image, (x, y + 42))
            d.rectangle((x, y + 42, x + iw - 1, y + 42 + ih - 1), outline='#82694e' if j else '#46394f', width=1)
    y = canvas.height - footer
    d.line((pad, y, width - pad, y), fill='#3c3047')
    d.text((pad, y + 17), 'Source-rendered stills from the actual game art and rigs. Same pose on both sides. Uncommitted candidate.', font=font(17), fill='#a89ab6')
    d.text((pad, y + 41), 'All 254 rooms are individually reviewable in the native HTML gallery and the complete PDF.', font=font(15), fill='#8e7c9e')
    OUT.mkdir(exist_ok=True)
    output = OUT / filename
    canvas.save(output, optimize=True)
    print(output.name, canvas.size, output.stat().st_size)

board('tower-materials-before-after.png', 'Painted materials. Original pixel characters.', [
    'fangs-f01-r02', 'beacon-f01-r04', 'ziggurat-f12-r01', 'needle-f03-r01',
])
board('tower-special-rooms-before-after.png', 'Blood Moon rooms, bridges and the summit.', [
    'bloodspire-f05-r02', 'bloodfangs-f03-r01', 'bloodbeacon-f01-r02', 'bloodsummit-f01-r02',
])

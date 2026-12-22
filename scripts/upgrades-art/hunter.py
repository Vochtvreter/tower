"""The Demon Hunter's art for the Upgrades window, from his Lantern-lit parts (dump.cjs): the big climber
(hero-hunter.png: each layer in each look, eight idle frames), his three pieces alone at each look (added under
the others in pieces.png) and his two nav icons (added to nav.png)."""
import json, sys
from PIL import Image
parts = json.load(open(sys.argv[1]))
OUT = sys.argv[2]
def rgb(s): return tuple(int(s[i:i+2], 16) for i in (1, 3, 5))
def image(grid, scale):
    n = len(grid)
    im = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    for y, row in enumerate(grid):
        for x, c in enumerate(row):
            if c: im.putpixel((x, y), rgb(c) + (255,))
    return im.resize((n * scale, n * scale), Image.NEAREST)

# The big climber: 104 x 124 a frame, eight frames, a row for each layer in each look (gearArt.ts FIGURES.hunter).
FW, FH, FRAMES, SCALE = 104, 124, 8, 3
LAYERS = [('hunterBody', [0, 0, 1, 1, 1, 1, 0, 0]), ('hunterCross', [0, 0, 0, 1, 1, 2, 1, 1]), ('hunterArm', [0, 0, 1, 1, 1, 1, 0, 0]), ('hunterBow', [0, 0, 1, 1, 1, 1, 0, 0])]
sheet = Image.new('RGBA', (FW * FRAMES, FH * len(LAYERS) * 5), (0, 0, 0, 0))
row = 0
for name, bob in LAYERS:
    for look in range(5):
        im = image(parts[f'{name}@{look}'], SCALE)
        for f in range(FRAMES):
            sheet.alpha_composite(im, (f * FW + 4, row * FH + FH - 96 - 2 + bob[f]))
        row += 1
sheet.save(f'{OUT}/hero-hunter.png')

# The pieces alone: a row a piece under the others in pieces.png, five looks across.
pieces = Image.open(f'{OUT}/pieces.png').convert('RGBA')
W0, H0 = pieces.size
def bbox(names):
    xs, ys = [], []
    for name in names:
        for look in range(5):
            for y, r in enumerate(parts[f'{name}@{look}']):
                for x, c in enumerate(r):
                    if c and not (name == 'hunterCross' and y == 13 and x >= 7): xs.append(x); ys.append(y)
    return min(xs), min(ys), max(xs) + 1, max(ys) + 1
rows = [('weapon', ['hunterBow'], 5), ('offhand', ['hunterCross'], 6), ('armor', ['hunterBody', 'hunterArm'], 3)]
cells = []
y = H0 + 2
add = []
for piece, names, scale in rows:
    x0, y0, x1, y1 = bbox(names)
    w, h = (x1 - x0) * scale, (y1 - y0) * scale
    for look in range(5):
        cell = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
        for name in names:
            grid = parts[f'{name}@{look}']
            # the Cross alone, without the hand that holds it (row 13, right of the post)
            if name == 'hunterCross': grid = [[c if not (y == 13 and x >= 7) else None for x, c in enumerate(r)] for y, r in enumerate(grid)]
            cell.alpha_composite(image(grid, 1))
        add.append((cell.crop((x0, y0, x1, y1)).resize((w, h), Image.NEAREST), look * w, y))
    cells.append((piece, w, h, y))
    y += h + 2
out = Image.new('RGBA', (max(W0, max(w * 5 for _, w, _, _ in cells)), y), (0, 0, 0, 0))
out.alpha_composite(pieces, (0, 0))
for im, x, yy in add:
    out.alpha_composite(im, (x, yy))
out.save(f'{OUT}/pieces.png')
print('pieces.png', out.size, {p: dict(w=w, h=h, y=yy) for p, w, h, yy in cells})

# Two nav icons, 20 x 20: his hat (Character) and two crossed bolts (Skills), after the five there.
HAT = [
    '....................',
    '....................',
    '....................',
    '.......kddddk.......',
    '......kdmmmmdk......',
    '......kdmllmdk......',
    '......kdmmmmdk......',
    '......RRRRRRRR......',
    '......rrrrrrrR......',
    '..kkddddmmmmmmddkk..',
    '.kddmmmmmmmmmmmmddk.',
    '..kkkkkkkkkkkkkkkk..',
    '.......KKKKKK.......',
    '.......KKyKKy.......',
    '.......rrrrrr.......',
    '......rrrrrrRR......',
    '.......rrr..RR......',
    '............R.......',
    '....................',
    '....................',
]
BOLTS = [
    '....................',
    '.oy..............yo.',
    '.yWy............yWy.',
    '..yLl..........lLy..',
    '...lLl........lLl...',
    '....lLl......lLl....',
    '.....lLl....lLl.....',
    '......lLl..lLl......',
    '.......lLllLl.......',
    '........lUUl........',
    '........lUUl........',
    '.......lLllLl.......',
    '......uUu..uUu......',
    '.....uUu....uUu.....',
    '....uUu......uUu....',
    '...rRu........uRr...',
    '..rRr..........rRr..',
    '.rRr............rRr.',
    '.rr..............rr.',
    '....................',
]
PAL = {'K': '#0d0b18', 'k': '#1b1832', 'd': '#2f2b52', 'm': '#4b4778', 'l': '#7b77aa', 'L': '#cfcbee', 'y': '#ffe9a8', 'o': '#ffb84a', 'r': '#d8434a', 'R': '#8a2432', 'W': '#ffffff', 'u': '#6b4a2a', 'U': '#a8743a'}
nav = Image.open(f'{OUT}/nav.png').convert('RGBA')
if nav.size[0] < 140:
    wide = Image.new('RGBA', (140, 20), (0, 0, 0, 0))
    wide.alpha_composite(nav, (0, 0))
    for i, rows_ in enumerate((HAT, BOLTS)):
        for yy, r in enumerate(rows_):
            for xx, ch in enumerate(r):
                if ch != '.': wide.putpixel((100 + i * 20 + xx, yy), rgb(PAL[ch]) + (255,))
    wide.save(f'{OUT}/nav.png')

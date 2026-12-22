"""What the painters of the Upgrades art share (hunter.py, clown.py): a class's parts as dump.cjs wrote them, and
turning grids of colours into images."""
import json
from PIL import Image


def load(path):
    """Every part of the class, by name: its `base` (`keys`, `palette`) and its five `looks` (those and `colours`; see dump.cjs)."""
    with open(path) as f:
        return json.load(f)


def join(under, over):
    """
    Two parts as one, in every look: `over` in front of `under`. Its keys get names of their own, for the two may use one
    key for different things (a look dyes the clown's trousers by the key that his eye shadow is painted with).
    """
    own = lambda k: k if k == '.' else chr(ord(k) + 256)
    laid = lambda a, b, empty: [[q if q != empty else p for p, q in zip(r, s)] for r, s in zip(a, b)]

    def both(a, b):
        whole = {'keys': [''.join(r) for r in laid(a['keys'], [[own(k) for k in row] for row in b['keys']], '.')],
                 'palette': {**a['palette'], **{own(k): c for k, c in b['palette'].items()}}}
        return {**whole, 'colours': laid(a['colours'], b['colours'], None)} if 'colours' in a else whole
    return {'base': both(under['base'], over['base']), 'looks': [both(a, b) for a, b in zip(under['looks'], over['looks'])]}


def rgb(s):
    return tuple(int(s[i:i + 2], 16) for i in (1, 3, 5))


def image(grid, scale=1):
    """A grid of colours (None is empty) as an image, `scale` pixels to a cell."""
    h, w = len(grid), len(grid[0])
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    for y, row in enumerate(grid):
        for x, c in enumerate(row):
            if c: im.putpixel((x, y), rgb(c) + (255,))
    return im.resize((w * scale, h * scale), Image.NEAREST)


def bbox(grids):
    """The box round everything drawn in any of the grids: left, top, right and bottom, the last two past the end."""
    xs = [x for g in grids for row in g for x, c in enumerate(row) if c]
    ys = [y for g in grids for y, row in enumerate(g) if any(row)]
    return min(xs), min(ys), max(xs) + 1, max(ys) + 1

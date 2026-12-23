"""The Clown's art for the Upgrades window, painted from his Lantern-lit parts (dump.cjs) on three sheets of his own:
the big climber (hero-clown.png: each layer in each look, eight idle frames), his three pieces alone at each look
(pieces-clown.png) and his two nav icons (nav-clown.png). Nothing here is placed by hand: his nose, eyes, ruff, hem,
pompoms and hands are found in the parts by their colours, so a redrawn sprite only needs this run again. It ends by
printing the numbers gearArt.ts has to hold."""
import json
import math
import sys
from PIL import Image
from PIL.PngImagePlugin import PngInfo
from fine import INK, at, ball, box, dim, disc, edges, family, fuzz, gloss, groups, ink, light, lit, mix, seams, smooth, stamp, vivid, weave
from parts import image, join, load, rgb

parts = load(sys.argv[1])
OUT = sys.argv[2]
# His head is a part of its own in the game, to turn on his neck. Here he is painted whole, so no seam shows, and it is
# taken off again for the big climber's sheet: a moon tier's cast is laid on his clothes and not on his face.
HEAD = {(x, y) for y, row in enumerate(parts['clownHead']['base']['keys']) for x, k in enumerate(row) if k != '.'}
parts['clownBody'] = join(parts['clownBody'], parts.pop('clownHead'))
LOOKS = 5
WORN, DOTTED, SEQUINED, HARLEQUIN = 0, 2, 3, 4

# ---------------------------------------------------------------- finding him

# Where his hands are, in cells: the horn in the back one, the mallet in the front one.
HORN_HAND, MALLET_HAND = (4.5, 14.4), (26.5, 21.4)

# Each part's rows of keys, and what each key is made of: its colour in his first dressed look says so, for his suit is
# pink there, his hair orange, his shoes and nose red, his trousers blue, and the ruff, the gloves and his teeth white.
BASE = {name: [r.ljust(32, '.') for r in part['base']['keys']] for name, part in parts.items()}
STUFF = {name: {k: family(c) for k, c in part['base']['palette'].items()} for name, part in parts.items()}


def find(name, stuff, top=0, end=32):
    """The cells of a part made of one stuff (or of any of several), between two rows."""
    return [(x, y) for y in range(top, end) for x, k in enumerate(BASE[name][y]) if k != '.' and STUFF[name][k] in stuff.split()]


def wide(stuff, n, top, end=32):
    """The rows of his body with at least `n` cells of a stuff."""
    return [y for y in range(top, end) if len(find('clownBody', stuff, y, y + 1)) >= n]


# The ruff's first full row (the white over the suit; over it is his head), the trousers' first under the hem, and the shoes'.
NECK = wide('pink', 6, 12)[0]
while len(find('clownBody', 'white', NECK - 1, NECK)) >= 7: NECK -= 1
LEGS = wide('blue', 5, NECK + 4)
HEM, SHOES = LEGS[0], wide('red', 8, LEGS[-1] + 1)[0]


def glove(name, spot):
    """The glove a part is held by: the white cells round the hand's place."""
    return {c for g in groups(find(name, 'white')) if min(abs(x + .5 - spot[0]) + abs(y + .5 - spot[1]) for x, y in g) < 4 for c in g}


GLOVES = {'clownHorn': glove('clownHorn', HORN_HAND), 'clownMallet': glove('clownMallet', MALLET_HAND)}


class Pic:
    """
    One part in one look, `u` pixels to a cell: `px`, the colours, and what each pixel is made of (`made`). `without`
    are cells left out, and `rows` the cells' rows to draw, if not all, each with how far it is moved sideways. What
    the look patched on is in `marks`, as groups of (x, y, colour). Those of one cell come off before the part is
    enlarged, which would blur them, for the cloth to be given them afresh (a polka dot, a sequin); `keep` leaves them.
    """

    def __init__(self, name, look, u, without=(), rows=tuple((y, 0) for y in range(32)), keep=False):
        part = parts[name]
        self.u, self.look, self.stuff, self.tones = u, look, STUFF[name], part['base']['palette']
        self.pal = part['looks'][look]['palette']
        self.base, self.drawn = [self.clear(k, without, rows) for k in (part['base']['keys'], part['looks'][look]['keys'])]
        cells = [(x, y) for y, r in enumerate(self.drawn) for x, k in enumerate(r) if k != '.' and self.base[y][x] != '.']
        # a key's own colour in this look: the one most of its cells have
        seen = {}
        for x, y in cells: seen.setdefault(self.base[y][x], []).append(self.drawn[y][x])
        self.now = {k: max(sorted(set(v)), key=v.count) for k, v in seen.items()}
        patched = [(x, y) for x, y in cells if self.drawn[y][x] != self.now[self.base[y][x]]]
        self.marks = [[(x, y, self.pal[self.drawn[y][x]]) for x, y in g] for g in groups(patched)]
        keys = [r[:] for r in self.drawn]
        for (x, y, _), *more in self.marks:
            if not more and not keep: keys[y][x] = self.now[self.base[y][x]]
        self.kind = smooth(self.base, u)
        self.px = [[self.pal[k] if k != '.' else None for k in r] for r in smooth(keys, u)]
        self.h, self.w = len(self.px), len(self.px[0])

    @staticmethod
    def clear(keys, cells, rows):
        """The rows with some cells taken out; what they hid of a shaft is drawn on, as it is over and under them."""
        g = [list(r.ljust(32, '.')) for r in keys]
        for x, y in cells: g[y][x] = '.'
        for x, y in cells:
            up = next((g[j][x] for j in range(y - 1, max(-1, y - 7), -1) if (x, j) not in cells), '.')
            down = next((g[j][x] for j in range(y + 1, min(32, y + 7)) if (x, j) not in cells), '.')
            if up != '.' and down != '.': g[y][x] = up
        return [[r[x - by] if 0 <= x - by < 32 else '.' for x in range(32)] for y, by in rows for r in [g[y]]]

    def get(self, x, y): return at(self.px, x, y, None)

    def made(self, x, y):
        k = at(self.kind, x, y)
        return self.stuff[k] if k != '.' else None

    def put(self, x, y, c, over=True):
        """Colours a pixel; `over`: only where there is something already."""
        if 0 <= y < self.h and 0 <= x < self.w and (self.px[y][x] or not over): self.px[y][x] = c

    def shade(self, x, y, change, t):
        if self.get(x, y): self.px[y][x] = change(self.px[y][x], t)

    def middle(self, group):
        """A group of cells' middle and size, in pixels."""
        x0, y0, x1, y1 = box(group)
        return (x0 + x1) / 2 * self.u, (y0 + y1) / 2 * self.u, (x1 - x0) * self.u, (y1 - y0) * self.u


# A curl of hair, 1 to 4 from light to dark.
CURL = [
    '...1112..',
    '.11222222',
    '112333223',
    '123222323',
    '123233323',
    '122322233',
    '.22333233',
    '.3222233.',
    '...4444..',
]


# ---------------------------------------------------------------- his clothes

def spread(a, b, step):
    """Even places between a and b, about `step` apart."""
    n = max(1, round((b - a) / step))
    return [a + (b - a) * (i + .5) / n for i in range(n)]


def cloth_marks(p, on, f=None):
    """
    What a look sews on his cloth (`on` says if a key at a row is cloth): polka dots round, sequins as stars, patches
    with their stitches. The sequins catch the light in turns, by the idle's frame `f` (all at once without one).
    """
    u = p.u
    for mark in p.marks:
        if not all(on(p.base[y][x], y) for x, y, _ in mark): continue
        if len(mark) == 1:
            x, y, c = mark[0]
            cx, cy = (x + .5) * u, (y + .5) * u
            if p.look != SEQUINED:
                for i, j in disc(cx, cy, u * .8): p.put(i, j, dim(c, .15) if i + .5 - cx + j + .5 - cy > u * .7 else c)
                continue
            arm = u // 2 + 1 if f is None or (x * 3 + y * 5 + f) % FRAMES < 3 else 0
            for k in range(-arm, arm + 1):
                for i, j in ((int(cx) + k, int(cy)), (int(cx), int(cy) + k)):
                    if p.get(i, j): p.put(i, j, c if abs(k) < 2 else lit(p.get(i, j), .5))
        elif p.look == WORN and len(mark) > 2:
            cells = {(x, y) for x, y, _ in mark}
            for x, y, c in mark:
                for i in range(u):
                    for dx, dy, px, py in ((0, -1, x * u + i, y * u), (0, 1, x * u + i, y * u + u - 1), (-1, 0, x * u, y * u + i), (1, 0, x * u + u - 1, y * u + i)):
                        if (x + dx, y + dy) not in cells: p.put(px, py, lit(c, .45) if i % 3 == 0 else dim(c, .2))


def diamonds(p, on):
    """The harlequin: his cloth in diamonds of every colour the look has on it, each as light or dark as the suit is there, sewn with gold."""
    u = p.u
    cells = [(x, y) for y in range(len(p.base)) for x in range(32) if '.' not in (p.base[y][x], p.drawn[y][x]) and on(p.base[y][x], y)]
    ramps = {}
    for x, y in cells: ramps.setdefault(family(p.pal[p.drawn[y][x]]), []).append(p.pal[p.drawn[y][x]])
    ramps = {stuff: sorted(set(c), key=light, reverse=True) for stuff, c in ramps.items() if len(c) >= len(cells) * .08}
    # what is gold on it is the thread the sprite sews it with
    bold = [ramp for stuff, ramp in ramps.items() if stuff not in ('yellow', 'orange', 'skin')]
    ramps = bold if len(bold) > 1 else list(ramps.values())
    if len(ramps) < 2: return
    tones = {}
    for stuff in {p.stuff[p.base[y][x]] for x, y in cells}:
        keys = sorted({p.base[y][x] for x, y in cells if p.stuff[p.base[y][x]] == stuff}, key=lambda k: light(p.tones[k]), reverse=True)
        for i, k in enumerate(keys): tones[k] = i / max(1, len(keys) - 1)
    wide, tall = 4 * u, 6 * u
    for y in range(p.h):
        for x in range(p.w):
            k = at(p.kind, x, y)
            if k not in tones or not p.px[y][x] or not on(k, y // u): continue
            a, b = (x + .5) / wide + (y + .5) / tall, (x + .5) / wide - (y + .5) / tall
            ramp = ramps[(math.floor(a) + math.floor(b)) % len(ramps)]
            c = ramp[round(tones[k] * (len(ramp) - 1))]
            thread = min(a % 1, b % 1) < 1 / wide
            p.px[y][x] = mix(c, '#ffd23f', .55) if thread and (x + y) % 3 else c


def suit(look, u, f=None, **how):
    """All of him but the hat, the front arm and what he holds: his face, the ruff, the suit, the trousers and the shoes."""
    p = Pic('clownBody', look, u, **how)
    weave(p)
    top, hem, shoes, line = NECK * u, HEM * u, SHOES * u, max(1, u // 3)
    # His trousers are cut from the harlequin too, in a look that dresses them so.
    legs = [family(p.pal[p.drawn[y][x]]) for x, y in find('clownBody', 'blue', HEM, SHOES) if y < len(p.drawn) and p.drawn[y][x] != '.']
    dressed = lambda k, y: y >= NECK and (p.stuff[k] == 'pink' or (p.stuff[k] == 'blue' and legs.count('blue') * 2 < len(legs)))
    if look == HARLEQUIN: diamonds(p, dressed)
    cloth = lambda x, y: y >= top and p.made(x, y) == 'pink'
    ruff = lambda x, y: top - u <= y < top + 4 * u and p.made(x, y) == 'white'
    # Gathers, where the cloth is caught under the ruff and at the hem: it is three sizes too big.
    for i, x in enumerate(range(u, p.w, 2 * u)):
        column = [y for y in range(p.h) if cloth(x, y)]
        if not column: continue
        for start, step, long in ((column[-1], -1, (3, 6, 4, 7)[i % 4]), (column[0], 1, (4, 3, 5, 3)[i % 4])):
            if p.get(x, start) == p.get(x, start - step): continue
            for k in range(long * line):
                for w in range(line):
                    y = start + k * step
                    if cloth(x + w, y): p.shade(x + w, y, dim, .24)
                    if cloth(x - 1 - w, y) and k < (long - 1) * line: p.shade(x - 1 - w, y, lit, .16)
    if look != HARLEQUIN: cloth_marks(p, dressed, f)
    seams(p, cloth)
    for y in range(p.h):
        for x in range(p.w):
            if ruff(x, y) and x % (u + 1) == 0: p.shade(x, y, dim, .16)
    seams(p, ruff, .45, .1, .34)
    seams(p, lambda x, y: y >= shoes and p.made(x, y) == 'red', .35, 0, 0)
    pompoms(p)
    if p.get(round(NOSE[0] * u), round(NOSE[1] * u)):
        face(p, f == BLINK)
        curls(p)
    edges(p)
    return p


def pompoms(p):
    """The woolly balls down his front, where the look has them still."""
    for g in groups(find('clownBody', 'yellow', NECK, HEM + 1)):
        cx, cy, w, h = p.middle(g)
        if not 10 * p.u < cx < 22 * p.u or max(w, h) > 5 * p.u: continue
        if any(y >= len(p.drawn) or p.drawn[y][x] != p.now.get(p.base[y][x]) for x, y in g): continue
        tones = sorted({p.pal[p.drawn[y][x]] for x, y in g}, key=light)
        fuzz(p, cx, cy, max(3, w + h) / 4 + p.u / 6, [lit(tones[-1], .5), tones[-1], tones[0] if len(tones) > 1 else dim(tones[0], .2), dim(tones[0], .35)])


# ---------------------------------------------------------------- his head

def nose():
    """His nose, as the round that fits the red in the middle of his face best: its middle and radius, in cells."""
    rows, tones = BASE['clownBody'], parts['clownBody']['base']['palette']
    red = set(find('clownBody', 'red', 0, NECK))
    bright = {(x, y) for x, y in red if rgb(tones[rows[y][x]])[0] > 240 and rgb(tones[rows[y][x]])[1] < 110}
    best = None
    for r2 in range(3, 8):
        for y2 in range(6, NECK * 2):
            for x2 in range(16, 46):
                inside = disc(x2 / 2, y2 / 2, r2 / 2)
                glint = {c for c in inside if c not in red and STUFF['clownBody'].get(at(rows, *c)) == 'white'}
                score = sum(1 if c in red or (c in glint and len(glint) == 1) else -1.6 for c in inside) - 3 * len(bright - set(inside))
                if best is None or score > best[0]: best = (score, x2 / 2, y2 / 2, r2 / 2)
    return best[1:]


NOSE = nose()


def eyes():
    """His pupils: the black cells over the end of his nose, with his face all round them."""
    rows = BASE['clownBody']
    return [g for g in groups(find('clownBody', 'ink', 0, int(NOSE[1] + NOSE[2]))) if all(at(rows, x + i, y + j) != '.' for x, y in g for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)))]


def face(p, blink):
    u = p.u
    # the hat's shadow on his forehead
    for x in range(p.w):
        y = next((y for y in range(NECK * u) if p.made(x, y) == 'skin'), None)
        for j in range(u * 2 // 3): p.shade(x, y + j if y is not None else -1, dim, .22)
    # the nose: a red ball, and its shadow
    cx, cy, r = [v * u for v in NOSE]
    for x, y in disc(cx + u * .4, cy + u * .55, r): p.shade(x, y, dim, .14)
    ball(p, cx, cy, r, '#ff4d5e', '#c8323f', '#ff8a94', '#ffffff')
    for g in eyes(): (shut if blink else eye)(p, g)
    # the gaps between his teeth
    teeth = [c for c in find('clownBody', 'white', 0, NECK) if c[1] >= NOSE[1] + NOSE[2] - 1]
    for x, y in teeth:
        for i in range(u):
            for j in range(u):
                if (x * u + i) % (u + 1) == 0: p.shade(x * u + i, y * u + j, dim, .25)


def eye(p, pupil):
    """Wide open, with a glint."""
    cx, cy, w, h = p.middle(pupil)
    w, h, g = round(max(w, p.u * 1.34)), round(max(h, p.u * 1.67)), p.u // 3
    x0, y0 = round(cx - w / 2), round(cy - h / 2)
    for y in range(h):
        for x in range(w):
            if x not in (0, w - 1) or y not in (0, h - 1): p.put(x0 + x, y0 + y, INK)
    for y in range(g + 1):
        for x in range(g): p.put(x0 + 1 + x, y0 + 1 + y, '#ffffff')


def shut(p, pupil):
    """Squeezed shut: the lid over all the white of it, and a line curved like a smile."""
    white = {c for c in find('clownBody', 'white', 0, int(NOSE[1] + NOSE[2]))}
    ball_of = next(g for g in groups(white | set(pupil)) if pupil[0] in g)
    x0, y0, x1, y1 = [v * p.u for v in box(ball_of)]
    skin = max((p.tones[BASE['clownBody'][y][x]] for x, y in find('clownBody', 'skin', 0, NECK)), key=light)
    for x, y in ball_of:
        for i in range(p.u):
            for j in range(p.u): p.put(x * p.u + i, y * p.u + j, skin)
    line, wide = p.u // 3, x1 - x0
    for x in range(-line, wide + line):
        low = min(2, min(x + line, wide + line - 1 - x) // (2 * line))
        for k in range(line): p.put(x0 + x, (y0 + y1) // 2 + k + low * line - line, INK)


def curls(p):
    """His hair is a heap of curls, one laid over the next, each in the colour the hair has there."""
    u = p.u
    for tuft in groups(find('clownBody', 'orange', 0, NECK + 1)):
        if len(tuft) < 6: continue
        x0, y0, x1, y1 = box(tuft)
        spots = []
        for j, cy in enumerate(spread(y0, y1, 2.5)):
            row = [x for x, y in tuft if y == int(cy)]
            if row: spots += [(cx + (.5 if j % 2 else -.5), cy) for cx in spread(min(row), max(row) + 1, 2.5)]
        for cx, cy in reversed(spots):
            x, y = min(tuft, key=lambda c: abs(c[0] + .5 - cx) + abs(c[1] + .5 - cy))
            c = p.pal[p.drawn[y][x]]
            stamp(p, CURL, cx * u, cy * u, {'1': lit(c, .4), '2': c, '3': dim(c, .28), '4': dim(c, .5)})


def hat(look, u):
    p = Pic('clownHat', look, u)
    weave(p)
    band = lambda x, y: p.made(x, y) == 'pink'
    cloth_marks(p, lambda k, y: p.stuff[k] == 'pink')
    seams(p, band, .25, .15, .3)
    edges(p)
    return p


# ---------------------------------------------------------------- what he carries

def horn(look, u, held=True):
    p = Pic('clownHorn', look, u, without=() if held else GLOVES['clownHorn'])
    weave(p)
    gloss(p, lambda x, y: p.made(x, y) not in ('white', 'ink'))
    edges(p, .35)
    return p


def sleeve(look, u, f=None):
    p = Pic('clownArm', look, u)
    weave(p)
    dressed = lambda k, y: p.stuff[k] == 'pink'
    if look == HARLEQUIN: diamonds(p, dressed)
    else: cloth_marks(p, dressed, f)
    seams(p, lambda x, y: p.made(x, y) == 'yellow', .3, .1, .3)
    edges(p, .35)
    return p


def mallet(look, u, held=True, **how):
    p = Pic('clownMallet', look, u, without=() if held else GLOVES['clownMallet'], keep=True, **how)
    shaft = lambda x, y: p.made(x, y) == 'orange'
    end = next(y for y in range(p.h) if any(p.get(x, y) for x in range(p.w)) and all(shaft(x, y) for x in range(p.w) if p.made(x, y)))
    head = lambda x, y: y < end and p.made(x, y) not in (None, 'white', 'ink')
    twist(p, shaft, end)
    weave(p)
    for y in range(end, p.h):
        for x in range(p.w):
            if not shaft(x, y): continue
            # the head's shadow down the handle, and the grain of the wood
            if y < end + u: p.shade(x, y, dim, .4)
            elif (x * 5 + y // (u + 2) * 3) % 7 == 0: p.shade(x, y, dim, .22)
    if look != WORN: gloss(p, head)
    emblem(p, head)
    edges(p, .35)
    return p


def twist(p, shaft, end):
    """A handle painted in bands is painted like a stick of rock: the bands wind round it."""
    src = [r[:] for r in p.px]
    for y in range(end, p.h):
        row = [x for x in range(p.w) if shaft(x, y)]
        for x in row:
            up = y - (x - row[0]) * 2 // 3
            if up >= end and shaft(x, up) and src[up][x]: p.px[y][x] = src[up][x]


def emblem(p, head):
    """What is painted on the mallet's head stands out: a line of shade under what is light, and of light under a dent."""
    plain = {p.pal[k] for k in p.now.values()}
    paint = {c for mark in p.marks for _, _, c in mark} - plain
    src = [r[:] for r in p.px]
    for y in range(p.h):
        for x in range(p.w):
            over = at(src, x, y - 1, None) if at(src, x, y - 1, None) in paint else at(src, x - 1, y, None)
            if not src[y][x] or src[y][x] in paint or over not in paint or not head(x, y): continue
            p.px[y][x] = dim(src[y][x], .34) if light(over) > light(src[y][x]) else lit(src[y][x], .22)


# ---------------------------------------------------------------- the big climber

# One frame of it (FIGURE_W and FIGURE_H in gearArt.ts), three pixels to a cell, his feet near the foot of it.
W, H, U, FRAMES, X0, Y0 = 104, 124, 3, 8, 4, 26
# His idle is a bounce: how far down he is in each frame (up is less than nothing), and how far his hat, the horn and
# the mallet are from where they would be if they kept up with him. The hat hangs in the air as he drops and lands late.
BOUNCE = [0, 1, 2, 2, 0, -1, -2, -1]
HAT = [-2, -3, -2, 0, 1, 1, 0, -1]
HORN = [-1, -1, -1, 0, 2, 1, 1, -1]
MALLET = [-1, -1, -1, 0, 1, 1, 1, 0]
NOD = [0, 1, 1, 1, 0, -1, -1, -1]
BLINK, HONK = 3, (5, 6)


def frame(p, where):
    """One frame's pixels: `where` says which of the part's pixels shows at a place."""
    return [[p.get(*where(x - X0, y - Y0)) for x in range(W)] for y in range(H)]


def body_frame(look, f):
    p, top, d = suit(look, U, f), hat(look, U), BOUNCE[f]
    # what the hat hides stays hidden when it sinks: only what it bares by hopping up is kept
    for y in range(p.h):
        for x in range(p.w):
            if top.get(x, y) and top.get(x, y + 2 - min(HAT)): p.px[y][x] = None
    hem, shoes = HEM * U, SHOES * U
    belly = [x for x in range(p.w) if p.made(x, hem - 2 * U) == 'pink']
    left, right = belly[0] + len(belly) // 4, belly[-1] - len(belly) // 4

    def where(x, y):
        # the shoes stay put, the trousers give, and his belly spreads as he lands
        if y >= shoes: return x, y
        if y >= hem + d: return x, hem + (y - hem - d) * (shoes - hem) // (shoes - hem - d)
        if d > 0 and (NECK + 3) * U <= y - d: x = min(x + 1, left) if x < left else max(x - 1, right) if x > right else x
        return x, y - d
    return ink(frame(p, where)), lambda x, y: heads(*where(x - X0, y - Y0))


def heads(x, y):
    """Whether a pixel is his head's: by the cell it is in, or the nearest that is not empty (his outline's are)."""
    body, near = BASE['clownBody'], []
    for j in range(y // U - 1, y // U + 2):
        for i in range(x // U - 1, x // U + 2):
            if at(body, i, j) == '.': continue
            near.append((max(i * U - x, x - i * U - U + 1, 0) ** 2 + max(j * U - y, y - j * U - U + 1, 0) ** 2, (i, j) not in HEAD))
    return bool(near) and not min(near)[1]


def suit_frame(look, f, head=False):
    im, on_head = body_frame(look, f)
    for y in range(H):
        for x in range(W):
            if on_head(x, y) != head: im.putpixel((x, y), (0, 0, 0, 0))
    return im


def head_frame(look, f):
    return suit_frame(look, f, head=True)


def hat_frame(look, f):
    p, d = hat(look, U), BOUNCE[f] + HAT[f]
    band = find('clownHat', 'pink')
    side, top = (max(x for x, _ in band) + 1) * U, min(y for _, y in band) * U

    def where(x, y):
        # the flower beside the crown nods on its spring
        return (x - NOD[f] if x >= side and y - d < top else x), y - d
    return ink(frame(p, where))


def horn_frame(look, f):
    p, d, honk = horn(look, U), BOUNCE[f] + HORN[f], f in HONK
    bulb = max(groups(find('clownHorn', 'red')), key=len)
    x0, y0, x1, y1 = [v * U for v in box(bulb)]

    def where(x, y):
        # a squeeze: the bulb goes thin
        if honk and y0 <= y - d < y1: x += -1 if x < (x0 + x1) // 2 else 1
        return x, y - d
    im = ink(frame(p, where))
    if honk: toot(im, bulb, d, f - HONK[0])
    return im


def toot(im, bulb, d, late):
    """The honk: strokes flying out of the bell, away from the bulb, further out a frame later."""
    cells = [(x, y) for y, r in enumerate(BASE['clownHorn']) for x, k in enumerate(r) if k != '.']
    top = min(y for _, y in cells)
    bell = [c for c in cells if c[1] < top + 5]
    middle = lambda group: (sum(x + .5 for x, _ in group) / len(group), sum(y + .5 for _, y in group) / len(group))
    (bx, by), (qx, qy) = middle(bell), middle(bulb)
    away = math.atan2(by - qy, bx - qx)
    for turn in (-.8, 0, .8):
        vx, vy = math.cos(away + turn), math.sin(away + turn)
        for k in range(4 + late):
            r = 9 + 2 * late + k
            for i in (0, 1):
                x, y = round(X0 + bx * U + vx * r) + i, round(Y0 + by * U + vy * r + d)
                if 0 <= x < W and 0 <= y < H and not im.getpixel((x, y))[3]: im.putpixel((x, y), rgb('#ffe9a8') + (255,))


def sleeve_frame(look, f):
    return ink(frame(sleeve(look, U, f), lambda x, y: (x, y - BOUNCE[f])))


def mallet_frame(look, f):
    return ink(frame(mallet(look, U), lambda x, y: (x, y - BOUNCE[f] - MALLET[f])))


LAYERS = [('suit', suit_frame), ('head', head_frame), ('hat', hat_frame), ('horn', horn_frame), ('sleeve', sleeve_frame), ('mallet', mallet_frame)]


# ---------------------------------------------------------------- the pieces alone

# The Gear page draws a piece twice as big when it is at most about 160 pixels tall, and beside him an upright phone has
# room for 175 across. Each piece is painted at the most pixels a cell that fits (ALONE), its line of ink and its shine
# counted; the mallet is cut to 17 cells for it. ROOM is the empty pixels round a piece, for the ink and the shine.
TALL, WIDE, MALLET_CELLS, ROOM = 160, 175, 17, 14


def span(name):
    """The rows a part is drawn on in any look: the first, and the one past the last."""
    rows = [y for look in parts[name]['looks'] for y, r in enumerate(look['keys']) if r.strip('.')]
    return min(rows), max(rows) + 1


def collar(p):
    """The suit's empty neck: the back of the ruff, and the dark inside it."""
    u, (left, _, right, _) = p.u, box(find('clownBody', 'skin', 0, NECK - 1))
    ruff = [c for c in find('clownBody', 'white', NECK - 1, NECK + 2) if c not in HEAD and left - 4 <= c[0] < right + 4]
    x0, _, x1, _ = box(ruff)
    keys = [p.pal[p.now[p.base[y][x]]] for x, y in ruff if p.base[y][x] in p.now]
    back = max(sorted(set(keys)), key=keys.count)
    cx, cy, rx = (x0 + x1) / 2 * u, NECK * u, (x1 - x0) / 2 * u - u / 2
    for rim, ry, c in ((0, 1.7, dim(back, .3)), (u, 1.2, dim(back, .72))):
        for x, y in disc(cx, cy, rx - rim, ry * u):
            if not p.get(x, y) or (rim and y < cy): p.put(x, y, dim(c, .2) if not rim and x % (u + 1) == 0 else c, over=False)


def stack(*pics):
    """Parts laid over one another, each with its line of ink, on a sheet with room round them."""
    w, h = max(p.w for p, _ in pics), max(p.h for p, _ in pics)
    im = Image.new('RGBA', (w + 2 * ROOM, h + 2 * ROOM), (0, 0, 0, 0))
    for p, down in pics:
        g = [[None] * im.width for _ in range(im.height)]
        for y in range(p.h):
            for x in range(p.w):
                if p.px[y][x] and 0 <= y + ROOM + down < im.height: g[y + ROOM + down][x + ROOM] = p.px[y][x]
        im.alpha_composite(ink(g))
    return im


def shine(im, p, stuff):
    """What his best pieces give off, in the colour the look gave what `p` is mostly made of: sparkles past their edge, and in the last look a glow in dots all round."""
    if p.look < SEQUINED: return im
    colour = lit(max((p.pal[k] for base, k in p.now.items() if p.stuff[base] == stuff), key=vivid), .2)
    solid = im.getchannel('A').load()
    there = lambda x, y: 0 <= x < im.width and 0 <= y < im.height and solid[x, y] == 255
    out = im.copy()
    dots = out.load()
    if p.look == HARLEQUIN:
        for y in range(im.height):
            for x in range(im.width):
                if solid[x, y]: continue
                near = min((max(abs(i), abs(j)) for j in range(-3, 4) for i in range(-3, 4) if there(x + i, y + j)), default=9)
                if (near < 3 and (x + y) % 2 == 0) or (near == 3 and x % 2 == y % 4 == 0): dots[x, y] = rgb(colour) + (150 if near < 3 else 90,)
    _, top, _, foot = im.getbbox()
    # each beside the piece at a height of its own, to the left or the right of all that is near there
    for side, down, arm in ((1, .1, 3), (-1, .36, 2)) if p.look == SEQUINED else ((1, .1, 3), (-1, .2, 2), (1, .44, 2), (-1, .66, 3)):
        y = round(top + (foot - top) * down)
        xs = [x for x in range(im.width) if any(there(x, y + k) for k in range(-4, 5))]
        x = max(xs) + 7 if side > 0 else min(xs) - 7
        for k in range(-arm, arm + 1):
            for a, b in ((k, 0), (0, k)):
                if 0 <= x + a < im.width and 0 <= y + b < im.height: dots[x + a, y + b] = rgb('#ffffff' if abs(k) < 2 else lit(colour, .4)) + (255,)
    return out


def mallet_alone(look, u):
    """The mallet let go of, big: as much of its handle as there is room for, and then its end, moved over to join it."""
    held, rows, (top, foot) = GLOVES['clownMallet'], BASE['clownMallet'], span('clownMallet')
    shaft = lambda y: [x for x, k in enumerate(rows[y]) if (x, y) not in held and k != '.' and STUFF['clownMallet'][k] == 'orange']
    bare = [y for y in range(32) if shaft(y) and len(shaft(y)) == len(rows[y].replace('.', ''))]
    # its end: what is under the hand if that is not handle (a knob), or the handle's own last row
    end = list(range(max(bare + [y for _, y in held]) + 1, foot)) or bare[-1:]
    upper = [y for y in bare if y < end[0]][:MALLET_CELLS - (bare[0] - top) - len(end)]
    over = min(shaft(upper[-1])) - min(shaft(bare[-1]))
    p = mallet(look, u, held=False, rows=[(y, 0) for y in range(bare[0])] + [(y, 0) for y in upper] + [(y, over) for y in end])
    return shine(stack((p, 0)), p, 'red')


def horn_alone(look, u):
    p = horn(look, u, held=False)
    return shine(stack((p, 0)), p, 'yellow')


def suit_alone(look, u):
    """The suit standing by itself, as if someone were in it, with the hat over where the head was."""
    body, top = suit(look, u, without=HEAD), hat(look, u)
    collar(body)
    foot = max(y for y in range(top.h) if any(top.px[y]))
    return shine(stack((body, 0), (sleeve(look, u), 0), (top, NECK * u - foot - u * 7 // 3)), body, 'pink')


# Each piece, and the pixels a cell it may be painted at, the best first.
ALONE = [('weapon', mallet_alone, (9, 8)), ('offhand', horn_alone, (9, 8, 7)), ('armor', suit_alone, (6, 5))]


def fitted(alone, sizes):
    """A piece in its five looks, each cut to the one box that holds them all, at the first of the sizes that fits the page."""
    for u in sizes:
        looks = [alone(look, u) for look in range(LOOKS)]
        x0, y0, x1, y1 = [side([im.getbbox()[i] for im in looks]) for i, side in enumerate((min, min, max, max))]
        if x1 - x0 <= WIDE and y1 - y0 <= TALL: break
    return x1 - x0, y1 - y0, [im.crop((x0, y0, x1, y1)) for im in looks]


# ---------------------------------------------------------------- the nav's icons

# A custard pie, for his Gags.
PIE = [
    '....................',
    '....................',
    '........KKKK........',
    '.......KrrrRK.......',
    '......KrzrrrRK......',
    '......KrrrrrRK......',
    '...KKKKRrrrRRKKKK...',
    '..KWWWWWRRRRwWWWnK..',
    '.KWWWwWWWWWWWWwWWnK.',
    '.KWWWWWWwWWWWWWWwnK.',
    'KKWWwWWWWWWwWWWWWnKK',
    'KyYWWWyWWWWWyWWWyYoK',
    'KyYYyYYYyWyYYYyYYoTK',
    'KTYYYUYYYYUYYYYUYoUK',
    '.KTUTToTUTToTUTTUUK.',
    '..KlLWLLLLLLLLLlqK..',
    '...KlLWLLLLLLllqK...',
    '....KKKKKKKKKKKK....',
    '....................',
    '....................',
]
PIE_COLOURS = {'K': INK, 'r': '#ff5d6c', 'R': '#b02a3c', 'z': '#ffc8ce', 'W': '#ffffff', 'w': '#f3ead8', 'n': '#d9cdb8', 'y': '#ffe08a', 'Y': '#ffc23f', 'o': '#e0962a', 'U': '#a8743a', 'T': '#d09a55', 'L': '#d6d3ee', 'l': '#a7a3cc', 'q': '#6f6b95'}


def face_icon():
    """His face under his hat, cell for pixel, as the sprite has it in his first dressed look. His hair is cut to leave room for the ink."""
    left = int(NOSE[0]) - 10
    g = [[None] * 20 for _ in range(20)]
    for name in ('clownBody', 'clownHat'):
        look = parts[name]['looks'][1]
        for y in range(NECK + 2):
            for x, k in enumerate(look['keys'][y]):
                if k != '.' and 0 < x - left < 19: g[y + 1][x - left] = look['palette'][k]
    return ink(g)


# ---------------------------------------------------------------- the sheets

def main():
    hero = Image.new('RGBA', (W * FRAMES, H * len(LAYERS) * LOOKS), (0, 0, 0, 0))
    for i, (_, layer) in enumerate(LAYERS):
        for look in range(LOOKS):
            for f in range(FRAMES): hero.paste(layer(look, f), (f * W, (i * LOOKS + look) * H))
    hero.save(f'{OUT}/hero-clown.png')

    rows, y = [], 0
    for piece, alone, sizes in ALONE:
        w, h, looks = fitted(alone, sizes)
        rows.append((piece, w, h, y, looks))
        y += h + 2
    pieces = Image.new('RGBA', (max(w for _, w, *_ in rows) * LOOKS, y), (0, 0, 0, 0))
    for _, w, h, y, looks in rows:
        for look, im in enumerate(looks): pieces.paste(im, (look * w, y))
    # the sheet says where its own cells are, for gearArt.test.ts to hold gearArt.ts to
    said = PngInfo()
    said.add_text('cells', json.dumps({piece: {'w': w, 'h': h, 'y': y} for piece, w, h, y, _ in rows}))
    pieces.save(f'{OUT}/pieces-clown.png', pnginfo=said)

    nav = Image.new('RGBA', (40, 20), (0, 0, 0, 0))
    nav.paste(face_icon(), (0, 0))
    nav.paste(image([[PIE_COLOURS.get(k) for k in r] for r in PIE]), (20, 0))
    nav.save(f'{OUT}/nav-clown.png')

    cells = ', '.join(f'{piece}: {{ w: {w}, h: {h}, y: {y} }}' for piece, w, h, y, _ in rows)
    print('src/ui/gearArt.ts has to say (a test checks it):')
    print(f"  PIECE_SHEETS  clown: {{ src: clownPieces, w: {pieces.width}, h: {pieces.height} }},")
    print(f'  CELLS         clown: {{ {cells} }},')
    print(f"  FIGURES       rows: rowsOf([{', '.join(repr(name) for name, _ in LAYERS)}]),")


main()

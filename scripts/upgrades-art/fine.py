"""Finer pixel art from a part's 32 cells (clown.py): enlarging it without the stairs, and the light, ink and wool drawn
on it pixel by pixel. Grids are lists of rows; '.' is an empty key, None an empty colour. A picture (`p`) here is
clown.py's Pic: `px`, its pixels' colours, `u` of them to a cell, `w` by `h`."""
import colorsys
import math
from PIL import Image
from parts import rgb

INK = '#0d0b18'


def hexed(c): return '#%02x%02x%02x' % tuple(max(0, min(255, round(v))) for v in c)
def mix(a, b, t): return hexed([p + (q - p) * t for p, q in zip(rgb(a), rgb(b))])
def lit(c, t=.35): return mix(c, '#fff6e0', t)
def dim(c, t=.35): return mix(c, '#140d2a', t)
def light(c): return sum(v * k for v, k in zip(rgb(c), (.3, .59, .11)))
def vivid(c): return max(rgb(c)) - min(rgb(c))


def family(colour):
    """A colour's plain name."""
    r, g, b = [v / 255 for v in rgb(colour)]
    h, s, v = colorsys.rgb_to_hsv(r, g, b)
    h *= 360
    if v < .16: return 'ink'
    if s < .3: return 'skin' if r > b and s > .08 else 'white'
    if h < 8 or h >= 338: return 'red'
    return 'orange' if h < 34 else 'yellow' if h < 70 else 'teal' if h < 200 else 'blue' if h < 290 else 'pink'


def at(g, x, y, none='.'):
    return g[y][x] if 0 <= y < len(g) and 0 <= x < len(g[0]) else none


def scale3(g):
    """Three pixels to a cell, the stairs rounded off (the Scale3x rule)."""
    out = [['.'] * (len(g[0]) * 3) for _ in range(len(g) * 3)]
    for y, row in enumerate(g):
        for x, e in enumerate(row):
            a, b, c, d, _, f, q, h, i = [at(g, x + dx, y + dy) for dy in (-1, 0, 1) for dx in (-1, 0, 1)]
            n = [e] * 9
            if b != h and d != f:
                if d == b: n[0] = d
                if (d == b and e != c) or (b == f and e != a): n[1] = b
                if b == f: n[2] = f
                if (d == b and e != q) or (d == h and e != a): n[3] = d
                if (b == f and e != i) or (h == f and e != c): n[5] = f
                if d == h: n[6] = d
                if (d == h and e != i) or (h == f and e != q): n[7] = h
                if h == f: n[8] = f
            for k in range(9): out[y * 3 + k // 3][x * 3 + k % 3] = n[k]
    return out


def scale2(g):
    """Two pixels to a cell, the stairs rounded off (the Scale2x rule)."""
    out = [['.'] * (len(g[0]) * 2) for _ in range(len(g) * 2)]
    for y, row in enumerate(g):
        for x, p in enumerate(row):
            a, b, c, d = at(g, x, y - 1), at(g, x + 1, y), at(g, x - 1, y), at(g, x, y + 1)
            out[y * 2][x * 2] = a if c == a and c != d and a != b else p
            out[y * 2][x * 2 + 1] = b if a == b and a != c and b != d else p
            out[y * 2 + 1][x * 2] = c if d == c and d != b and c != a else p
            out[y * 2 + 1][x * 2 + 1] = d if b == d and b != a and d != c else p
    return out


def smooth(rows, u):
    """Rows of keys at `u` pixels to a cell: by threes and twos where they make it (3, 6, 8, 9), and else picked from the rows at nine."""
    steps = {3: [scale3], 6: [scale3, scale2], 8: [scale2] * 3, 9: [scale3, scale3]}
    for enlarge in steps.get(u, steps[9]): rows = enlarge(rows)
    if u in steps: return rows
    middles = lambda n: [(2 * i + 1) * 9 // (2 * u) for i in range(n // 9 * u)]
    return [[rows[y][x] for x in middles(len(rows[0]))] for y in middles(len(rows))]


def groups(cells):
    """Cells that touch by a side, group by group."""
    left, out = set(cells), []
    while left:
        todo, group = [left.pop()], []
        while todo:
            x, y = todo.pop()
            group.append((x, y))
            for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if n in left:
                    left.remove(n)
                    todo.append(n)
        out.append(sorted(group, key=lambda c: (c[1], c[0])))
    return sorted(out, key=lambda g: (g[0][1], g[0][0]))


def box(cells):
    xs, ys = [c[0] for c in cells], [c[1] for c in cells]
    return min(xs), min(ys), max(xs) + 1, max(ys) + 1


def disc(cx, cy, rx, ry=None):
    """The pixels of a round, from its middle and radius."""
    ry = ry or rx
    ys, xs = range(int(cy - ry) - 1, int(cy + ry) + 2), range(int(cx - rx) - 1, int(cx + rx) + 2)
    return [(x, y) for y in ys for x in xs if ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1]


def ink(px, line=True):
    """The pixels as an image, with a line of ink round what they draw (one pixel, so the grid needs that much room at its edges)."""
    h, w = len(px), len(px[0])
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    put = im.load()
    for y in range(h):
        for x in range(w):
            c = px[y][x]
            if c: put[x, y] = rgb(c) + (255,)
            elif line and any(at(px, x + i, y + j, None) for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))): put[x, y] = rgb(INK) + (255,)
    return im


# ---------------------------------------------------------------- light on a picture

def edges(p, side=.7):
    """The light on a part's own edge: warm from the left, soft from above, shade underneath and to the right."""
    src = [r[:] for r in p.px]
    for y in range(p.h):
        for x in range(p.w):
            c = src[y][x]
            if not c: continue
            if not at(src, x - 1, y, None): p.px[y][x] = mix(c, '#ffb84a', side)
            elif not at(src, x, y - 1, None): p.px[y][x] = mix(c, '#ffe6b8', .3)
            elif not at(src, x + 1, y, None) or not at(src, x, y + 1, None): p.px[y][x] = dim(c, .28)


def seams(p, stuff, top=.3, low=.22, fall=.3):
    """
    The edges of one stuff on a part (`stuff` says if a pixel is of it): lit on top, dark underneath, and its shadow on
    what is below. Where a look goes on past an edge in the same colour (a coat's tails over the trousers), there is none.
    """
    src = [r[:] for r in p.px]
    for y in range(p.h):
        for x in range(p.w):
            c, up, down = src[y][x], at(src, x, y - 1, None), at(src, x, y + 1, None)
            if not c: continue
            here = stuff(x, y)
            if here and up not in (None, c) and not stuff(x, y - 1): p.px[y][x] = lit(c, top)
            elif here and down not in (None, c) and not stuff(x, y + 1): p.px[y][x] = dim(c, low)
            elif not here and up != c and stuff(x, y - 1): p.px[y][x] = dim(c, fall)


def gloss(p, stuff):
    """Polish: a bright line just inside the lit edge, broken here and there, and a dull one inside the other."""
    d, src = max(1, p.u // 3), [r[:] for r in p.px]
    for y in range(p.h):
        for x in range(p.w):
            if not src[y][x] or not stuff(x, y): continue
            if all(at(src, x - k, y, None) for k in range(1, d + 1)) and not at(src, x - d - 1, y, None) and y % (5 * d) < 4 * d: p.px[y][x] = lit(src[y][x], .5)
            elif all(at(src, x + k, y, None) for k in range(1, d + 1)) and not at(src, x + d + 1, y, None): p.px[y][x] = dim(src[y][x], .16)


def weave(p):
    """Where two shades of one colour meet they are woven into each other for a pixel or two, so a big flat piece looks rounded."""
    deep, src = p.u // 4, [r[:] for r in p.px]
    if not deep: return
    for y in range(p.h):
        for x in range(p.w):
            if not src[y][x] or (x + y) % 2: continue
            for k in range(1, deep + 1):
                for i, j in ((k, 0), (0, k), (k, k), (-k, 0), (0, -k)):
                    c = at(src, x + i, y + j, None)
                    if c and c != src[y][x] and light(c) < light(src[y][x]) and family(c) == family(src[y][x]): p.px[y][x] = c


def ball(p, cx, cy, r, base, dark, light, glint):
    """A round thing: its colour, a darker crescent low on the right, a lighter one and a glint high on the left."""
    for x, y in disc(cx, cy, r):
        lean = (x + .5 - cx) / r * .7 + (y + .5 - cy) / r * .8
        p.put(x, y, dim(dark, .3) if lean > .86 else dark if lean > .42 else light if lean < -.62 else base, over=False)
    for x, y in disc(cx - r * .34, cy - r * .38, max(1, r * .22)): p.put(x, y, glint)


def stamp(p, rows, cx, cy, colours):
    """A little drawing, rows of keys at three pixels to a cell, with its middle at a place."""
    g = scale2([list(r) for r in rows]) if p.u == 6 else rows
    x0, y0 = round(cx - len(g[0]) / 2), round(cy - len(g) / 2)
    for y, r in enumerate(g):
        for x, k in enumerate(r):
            if k in colours: p.put(x0 + x, y0 + y, colours[k], over=False)


def chance(i):
    """A number from 0 to 1 that looks like luck and is the same on every run."""
    return math.sin(i * 12.9898) * 43758.5453 % 1


def fuzz(p, cx, cy, r, tones):
    """A woolly ball, `tones` from light to dark: strands of all lengths stick out round its edge, and a big one is flecked with them."""
    n = max(9, round(r * 2.1))
    for x, y in disc(cx, cy, r * 1.2):
        dx, dy = (x + .5 - cx) / r, (y + .5 - cy) / r
        far, turn = math.hypot(dx, dy), math.atan2(dy, dx) / math.tau * n % n
        strand, middle = int(turn), 1 - abs(turn % 1 - .5) * 2
        if far > .89 + .22 * middle * (1 - .8 * chance(strand)): continue
        lean = dx * .6 + dy * .75 + (.5 - middle) * .4 * min(1, far * 1.4)
        tone = 0 if lean < -.55 else 1 if lean < .28 else 2 if lean < .82 else 3
        fleck = chance(strand * 7.1 + int(far * 4) * 3.7)
        if r > 6 and .2 < far < .95: tone = max(0, min(3, tone + (fleck > .8) - (fleck < .22)))
        p.put(x, y, tones[tone], over=False)

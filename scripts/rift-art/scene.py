"""The timewarp's rift as a full scene, painted like the meditation terrace (scripts/meditation-art): 355x200 art pixels at 4x, the terrace's own foreground, a night sky whose galaxy spirals into the rift, the five towers on the far ridge, a black hole at the rift's heart, and a magical hourglass on the parapet gathering the particles the rift gives off (its lower bulb is the gauge). Only the rift's part of the scene moves.

Run: python3 scripts/rift-art/scene.py <out-folder>  (needs Pillow). Writes scene-bg.png (the still scene, 1420x800) and scene-rift-<state>.png (eight frames of the moving part, RX..RX+RW by RY..RY+RH, each 512x576), plus scene-<state>.png stills.
"""
import math, os, random, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
FORE = os.path.join(HERE, '..', '..', 'src', 'ui', 'meditation', 'sc-fore.png')

W, H, F, S = 355, 200, 8, 4
RW, RH = 128, 148          # the part that moves, centred on the rift (RX, RY below)
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
# ramps from the meditation painter (scripts/meditation-art/paint.py), darkest first
STEEL = ['#0b0a14', '#120f22', '#1f1b38', '#2f2b52', '#4b4778', '#6a659c', '#9a94c4', '#d8d4ee']
GOLD = ['#5a3a12', '#8a5a1c', '#c98a2b', '#ffb84a', '#ffd27a', '#ffe9a8']
TEAL = ['#05080c', '#071a1c', '#0d3236', '#12505a', '#1f9c88', '#3fe0c5', '#b8fff0', '#ffffff']
SKY = ['#07060d', '#0b0a14', '#12101f', '#1b1740', '#241d52', '#2c2360', '#3d2f6e', '#4a3878']
MATS = [('#b9b3d9', '#ffffff'), ('#8a5a2b', '#d9a06a'), ('#6fd36a', '#c8ffb0'), ('#ffd23f', '#fff3a8'),
        ('#ff6a8a', '#ffc0cc'), ('#8ee8d8', '#e8fffa'), ('#a65bff', '#e0c0ff'), ('#e5484d', '#ff9a8a')]

STATES = {
    #          vortex level, spin, runes lit and their colour, corona, particles streaming to the hourglass, how full its lower bulb is
    'dormant': dict(level=0.35, speed=1, lit=3, rune='teal', corona=0, stream=3, fill=0.22, core=0, streaks=False),
    'filling': dict(level=0.75, speed=1, lit=8, rune='teal', corona=1, stream=10, fill=0.64, core=1, streaks=False),
    'ready':   dict(level=0.9, speed=1, lit=12, rune='amber', corona=2, stream=0, fill=1.0, core=2, streaks=False),
    'warping': dict(level=1.0, speed=3, lit=12, rune='white', corona=3, stream=16, fill=0.3, core=3, streaks=True),
}


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def mix(a, b, t):
    A, B = rgb(a), rgb(b)
    return '#%02x%02x%02x' % tuple(round(A[i] + (B[i] - A[i]) * t) for i in range(3))


def dith(x, y, f):
    return f > (BAYER[y % 4][x % 4] + 0.5) / 16


def ramp(r, v, x, y):
    """v in 0..1 picks a step of the ramp, dithered between steps."""
    v = max(0.0, min(1.0, v)) * (len(r) - 1)
    i = int(v)
    if i < len(r) - 1 and dith(x, y, v - i):
        i += 1
    return r[i]


def hsh(x, y):
    h = (x * 374761393 + y * 668265263) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return (h ^ (h >> 16)) / 0xffffffff


class Px:
    def __init__(s):
        s.c = [[None] * W for _ in range(H)]
    def put(s, x, y, c):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < W and 0 <= y < H and c:
            s.c[y][x] = c
    def get(s, x, y):
        return s.c[y][x]


fore = Image.open(FORE).convert('RGBA')
# the merlons of the parapet: the rift stands over the one nearest x=120
row = [fore.getpixel((x, 151))[3] > 0 for x in range(W)]
runs, x = [], 0
while x < W:
    if row[x]:
        x0 = x
        while x < W and row[x]:
            x += 1
        runs.append((x0, x - 1))
    x += 1
mer = min((r for r in runs if r[1] - r[0] < 30), key=lambda r: abs((r[0] + r[1]) / 2 - 120))
CX = (mer[0] + mer[1]) // 2
CY = 58
R_IN, R_OUT = 28, 39
RX, RY = CX - RW // 2, 6
MER_TOP = min(y for y in range(130, H) if fore.getpixel((CX, y))[3] > 0)

rnd = random.Random(5)
STARS = [(rnd.randrange(W), rnd.randrange(150), rnd.random()) for _ in range(420)]


def background(px, gx=None, gy=None, gr=None):
    """Sky, the galaxy drawn into the rift (or into gx, gy, clear of it inside gr), stars, the far ridge and the five towers. Never changes."""
    gx = CX if gx is None else gx
    gy = CY if gy is None else gy
    gr = R_OUT + 14 if gr is None else gr
    for y in range(H):
        v = min(len(SKY) - 1.001, (y / 150) ** 1.25 * (len(SKY) - 1))
        i = int(v)
        for x in range(W):
            px.put(x, y, SKY[i + 1] if dith(x, y, v - i) else SKY[i])
    # the galaxy: two arms of a log spiral winding into the rift
    for y in range(150):
        for x in range(W):
            dx, dy = x - gx, (y - gy) * 1.25
            r = math.hypot(dx, dy)
            if r < gr:
                continue
            th = math.atan2(dy, dx)
            ts = math.log(r / 20) / 0.34
            d = min(abs(((th - ts + k * math.pi) + math.pi) % (2 * math.pi) - math.pi) for k in (0, 1))
            width = 0.7
            if d < width:
                fade = (1 - d / width) ** 2 * min(1, (r - gr) / 30) * max(0.0, 1 - r / 330)
                base = px.get(x, y)
                if dith(x, y, fade * 0.9):
                    px.put(x, y, mix(base, '#3c3470', 0.55))
                if hsh(x, y) < fade * 0.16:
                    px.put(x, y, ['#5b5580', '#7d76a6', '#c2bedb', '#8ee8d8'][int(hsh(y, x) * 4)])
    for (sx, sy, b) in STARS:
        px.put(sx, sy, '#c2bedb' if b > 0.85 else '#7d76a6' if b > 0.45 else '#5b5580')
    for (sx, sy) in [(18, 22), (300, 14), (342, 60), (40, 96), (224, 36)]:
        for ox, oy in [(0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)]:
            px.put(sx + ox, sy + oy, '#d8d4ee' if (ox, oy) == (0, 0) else '#7d76a6')
    # the far ridge, lit teal on the flanks that face the rift
    rr = random.Random(3)
    h = 132.0
    tops = []
    for x in range(W):
        h += rr.uniform(-1.4, 1.4)
        h = max(122, min(140, h))
        tops.append(h)
    for x in range(W):
        top = int(tops[x])
        for y in range(top, 152):
            c = '#1b1740' if y > top + 1 else '#241d52'
            slope = tops[min(W - 1, x + 1)] - tops[max(0, x - 1)]
            facing = (slope < 0 and x < CX) or (slope > 0 and x > CX)
            if y == top and facing and abs(x - CX) < 140 and abs(slope) > 0.8:
                c = '#12505a' if abs(x - CX) > 70 else '#1f9c88'
            px.put(x, y, c)
    # the five towers on the ridge: shapes of their own, a window or a lamp each
    def tower(x0, base, cols, lamp=None, windows=()):
        for dx, ht in cols:
            for y in range(base - ht, base):
                lit_edge = dx == (cols[-1][0] if x0 < CX else cols[0][0])
                px.put(x0 + dx, y, '#173d48' if lit_edge else '#12101f')
        for (wx, wy) in windows:
            px.put(x0 + wx, base - wy, '#ffb84a')
        if lamp:
            px.put(x0 + lamp[0], base - lamp[1], '#ffe9a8')
            px.put(x0 + lamp[0] - 1, base - lamp[1], '#ffb84a')
    b = lambda x: int(tops[x]) + 3
    tower(14, b(16), [(0, 10), (1, 18), (2, 22), (3, 24), (4, 26), (5, 24), (6, 30), (7, 33), (8, 22), (9, 18), (10, 10)], windows=[(5, 14), (3, 9)])
    tower(42, b(46), [(0, 8), (1, 20), (2, 28), (3, 16), (4, 12), (5, 14), (6, 22), (7, 34), (8, 20), (9, 9)], windows=[(7, 18)])
    tower(238, b(240), [(0, 6), (1, 26), (2, 30), (3, 31), (4, 30), (5, 26), (6, 6)], lamp=(3, 33))
    tower(266, b(270), [(0, 4), (1, 4), (2, 9), (3, 9), (4, 14), (5, 14), (6, 18), (7, 18), (8, 18), (9, 14), (10, 14), (11, 9), (12, 9), (13, 4), (14, 4)], windows=[(7, 16)])
    tower(320, b(322), [(0, 6), (1, 14), (2, 30), (3, 44), (4, 30), (5, 14), (6, 6)], windows=[(3, 24)])


def halo(px, p):
    """A dithered glow round the rift, as the meditation moon has."""
    if p['level'] < 0.5:
        return
    for y in range(RY, RY + RH):
        for x in range(RX, RX + RW):
            d = math.hypot(x - CX, y - CY)
            if R_OUT < d < 52:
                t = (1 - (d - R_OUT) / (52 - R_OUT)) ** 1.6 * 0.55 * p['level']
                if dith(x, y, t):
                    px.put(x, y, mix(px.get(x, y), '#3fe0c5' if p['rune'] != 'amber' else '#ffb84a', 0.18))


def streaks(px, f):
    """While warping, light rushes out of the rift along straight lines."""
    for k in range(22):
        a = k / 22 * 2 * math.pi + (k % 3) * 0.11
        off = ((f / F) + hsh(k, 7)) % 1
        for j in range(7):
            r = R_OUT + 8 + off * 30 + j
            x, y = CX + math.cos(a) * r, CY + math.sin(a) * r
            if RX <= x < RX + RW and RY <= y < RY + RH and y < MER_TOP - 2:
                px.put(x, y, TEAL[6] if j == 0 else TEAL[5] if j < 3 else TEAL[4])


def corona(px, p, f):
    if not p['corona']:
        return
    cols = {1: [TEAL[3], TEAL[4], TEAL[5]], 2: [GOLD[1], GOLD[3], GOLD[5]], 3: [TEAL[4], TEAL[6], TEAL[7]]}[p['corona']]
    n = 16
    beat = 2 if p['speed'] > 1 else 1
    lens = [2 + 1.5 * p['corona'] + (3 if k % 2 == 0 else 0) + 2 * (math.sin(2 * math.pi * beat * f / F + k * 2.1) + 1) / 2 for k in range(n)]
    for y in range(RY, RY + RH):
        for x in range(RX, RX + RW):
            dx, dy = x - CX + 0.5, y - CY + 0.5
            r = math.hypot(dx, dy)
            if r < R_OUT - 1:
                continue
            th = math.atan2(dy, dx) % (2 * math.pi)
            k = round(th / (2 * math.pi / n)) % n
            a = k * 2 * math.pi / n
            along = r - R_OUT + 1
            if along > lens[k]:
                continue
            across = abs(math.sin(th - a)) * r
            half = 3.2 * (1 - along / (lens[k] + 1))
            if across <= half:
                t = 1 - along / (lens[k] + 1)
                t *= 1 - 0.5 * across / (half + 0.01)
                px.put(x, y, ramp(cols, t, x, y))


SHARD = [(0, 0), (1, 0), (2, 0), (-1, 1), (0, 1), (1, 1), (2, 1), (3, 1), (0, 2), (1, 2), (2, 2), (1, 3)]


def shards(px, f, front):
    """Four chips of tower stone orbiting the ring, a quarter turn a loop."""
    for k in range(4):
        a = k * math.pi / 2 + (math.pi / 2) * f / F + 0.5
        x, y = CX + math.cos(a) * 56, CY + math.sin(a) * 12 - 4
        if (math.sin(a) > 0) != front:
            continue
        for (ox, oy) in SHARD:
            c = STEEL[5] if oy == 0 else STEEL[4] if ox < 1 else STEEL[3]
            if ox == 3 or (oy == 3):
                c = STEEL[2]
            px.put(x + ox, y + oy, c)
        px.put(x + 3, y + 1, TEAL[4])


GLYPHS = [
    ["#...#", ".#.#.", "..#..", ".#.#.", "#...#"],
    ["..#..", ".###.", "#.#.#", "..#..", "..#.."],
    ["#####", ".###.", "..#..", ".###.", "#####"],
    [".###.", "#...#", "#.#.#", "#...#", ".###."],
    ["#.#.#", "#.#.#", "#.#.#", "#.#.#", "#.#.#"],
    ["..#..", ".#.#.", "#...#", "..#..", ".#.#."],
]


def ring(px, p, f):
    """Twelve blocks of tower stone with depth, shaded from the upper left, lit teal inside and warm from the brazier below."""
    seg = 2 * math.pi / 12
    # its thickness, seen to the lower right
    for y in range(RY, RY + RH):
        for x in range(RX, RX + RW):
            r = math.hypot(x - CX - 2.5, y - CY - 2.5)
            if R_IN <= r <= R_OUT:
                px.put(x, y, STEEL[1] if r > R_OUT - 1.5 else STEEL[2])
    for y in range(RY, RY + RH):
        for x in range(RX, RX + RW):
            dx, dy = x - CX + 0.5, y - CY + 0.5
            r = math.hypot(dx, dy)
            if not (R_IN <= r <= R_OUT):
                continue
            th = (math.atan2(dy, dx) + math.pi / 2) % (2 * math.pi)
            k = int(th / seg)
            local = (th % seg) / seg
            nx, ny = dx / r, dy / r
            band = (r - R_IN) / (R_OUT - R_IN)
            if k == 4 and local > 0.55 and band > 0.55 + (1 - local) * 0.8:
                continue   # a chipped block
            if local < 0.03 or local > 0.97:
                px.put(x, y, STEEL[0])
                continue
            out = -(nx * 0.6 + ny * 0.8)    # the outer face, toward the upper-left light
            if band > 0.86:
                v = 0.42 + 0.42 * out
                if ny > 0.55 and dith(x, y, (ny - 0.55) * 2.2):
                    c = ramp(TEAL[2:6] if p['rune'] != 'amber' else GOLD[1:5], 0.3 + 0.5 * (ny - 0.55) * 2.2, x, y)   # the hourglass's light from below
                    px.put(x, y, c)
                    continue
            elif band < 0.14:
                glow = p['level']
                px.put(x, y, ramp(TEAL[2:7], glow * (0.45 + 0.45 * (nx * 0.6 + ny * 0.8 + 1) / 2), x, y))
                continue
            else:
                v = 0.36 + 0.28 * out
                v += (hsh(x // 2, y // 2) - 0.5) * 0.16   # grain
                if local < 0.09:
                    v += 0.22                             # the lit bevel
                elif local > 0.91:
                    v -= 0.16
                if band > 0.78:
                    v += 0.12
                if band < 0.24:
                    v -= 0.1
            px.put(x, y, ramp(STEEL[1:], v, x, y))
    # cracks
    for (a0, r0, steps) in [(0.6, 37, [(1, 1), (1, 0), (1, 1), (0, 1)]), (3.9, 40, [(-1, 1), (0, 1), (-1, 1)]), (5.2, 35, [(1, -1), (1, 0), (1, -1)])]:
        x, y = CX + math.cos(a0) * r0, CY + math.sin(a0) * r0
        for (sx, sy) in steps:
            px.put(x, y, STEEL[0])
            x += sx
            y += sy
    # the hour runes, carved in each block; lit ones glow and light the stone round them
    for k in range(12):
        a = (k + 0.5) * seg - math.pi / 2
        x0, y0 = round(CX + math.cos(a) * 33.5 - 2.5), round(CY + math.sin(a) * 33.5 - 2.5)
        lit = k < p['lit']
        g = GLYPHS[k % len(GLYPHS)]
        if lit:
            core, mid = {'teal': (TEAL[6], TEAL[4]), 'amber': (GOLD[5], GOLD[3]), 'white': (TEAL[7] if (k + f) % 3 else GOLD[5], TEAL[5])}[p['rune']]
            if p['rune'] == 'amber' and (k + f) % 6 == 0:
                core = '#ffffff'
            for j in range(-1, 6):
                for i in range(-1, 6):
                    inside = 0 <= j < 5 and 0 <= i < 5 and g[j][i] == '#'
                    near = any(0 <= j + b < 5 and 0 <= i + a < 5 and g[j + b][i + a] == '#' for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                    if not inside and near and (i + j + k) % 3 == 0:
                        px.put(x0 + i, y0 + j, mid)
        for j in range(5):
            for i in range(5):
                if g[j][i] == '#':
                    px.put(x0 + i, y0 + j, core if lit else STEEL[0])
                    if not lit and (j == 4 or g[j + 1][i] != '#'):
                        px.put(x0 + i, y0 + j + 1, STEEL[5])


def vortex(px, p, f):
    phase = 2 * math.pi * f / F * p['speed']
    for y in range(CY - R_IN, CY + R_IN + 1):
        for x in range(CX - R_IN, CX + R_IN + 1):
            dx, dy = x - CX + 0.5, y - CY + 0.5
            r = math.hypot(dx, dy)
            if r >= R_IN:
                continue
            th = math.atan2(dy, dx)
            s = math.sin(4 * th + 9 * math.log(r + 1) - phase) * 0.5 + 0.5
            s2 = math.sin(2 * th + 5 * math.log(r + 1) - phase + 1.3) * 0.5 + 0.5
            rim = r / R_IN
            v = (0.2 + 0.55 * s ** 1.6 + 0.15 * s2) * (0.35 + 0.65 * rim) * p['level']
            v *= min(1, r / 7) ** 0.7
            v += max(0.0, 1 - r / 9) * 0.12 * p['level']   # a faint light in the eye
            px.put(x, y, ramp(TEAL, v, x, y))
    # stars falling in along the arms
    for k in range(18):
        t = ((f / F) * (2 if p['speed'] > 1 else 1) + k / 18) % 1
        r = (R_IN - 2) * (1 - t) ** 0.8 + 3
        a = k * 2.39996 + math.log(r + 1) * 2.25 - phase / 4
        c = TEAL[7] if k % 3 == 0 else TEAL[6] if k % 3 == 1 else GOLD[5]
        px.put(CX + math.cos(a) * r - 0.5, CY + math.sin(a) * r - 0.5, c if p['level'] > 0.5 or k % 2 else TEAL[4])


HG = [
    "BBBBBBBBBBBBB",
    ".bbbbbbbbbbb.",
    ".p.g.....g.p.",
    ".p.g.....g.p.",
    ".p..g...g..p.",
    ".p...g.g...p.",
    ".p....g....p.",
    ".p...g.g...p.",
    ".p..g...g..p.",
    ".p.g.....g.p.",
    ".p.g.....g.p.",
    ".bbbbbbbbbbb.",
    "BBBBBBBBBBBBB",
]


def blackhole(px, p, f):
    """The heart of the rift: a black hole. A disc of nothing, a thin ring of bent light round it, and a tilted disk of matter
    whose near side crosses in front and whose far side is bent up over the top, as light round a black hole is."""
    EH = 7.5
    hot = {0: TEAL[4:7], 1: TEAL[4:8], 2: GOLD[2:6], 3: TEAL[5:8] + ['#ffffff']}[p['core']]
    spin = 2 * math.pi * f / F * p['speed']
    for y in range(CY - 18, CY + 19):
        for x in range(CX - 22, CX + 23):
            dx, dy = x - CX + 0.5, y - CY + 0.5
            r = math.hypot(dx, dy)
            # the disk, seen nearly edge on: an ellipse band
            e = math.hypot(dx / 19, dy / 4.2)
            on_disk = 0.42 < e < 1.0
            front = dy > 0
            th = math.atan2(dy, dx)
            bright = 0.55 + 0.45 * math.sin(3 * th - spin) * (1 - e)
            bright *= 1.25 if dx < 0 else 0.8     # the side turning toward us is brighter
            if r < EH:
                if on_disk and front:
                    px.put(x, y, ramp(hot, bright * 0.9, x, y))
                else:
                    px.put(x, y, '#000000')
            elif r < EH + 1.2:
                px.put(x, y, hot[-1] if (int(th * 6) + f) % 4 else hot[-2])   # the photon ring
            elif on_disk:
                px.put(x, y, ramp(hot, bright * (1.05 - e * 0.6), x, y))
            elif EH + 1.2 <= r < EH + 4.5 and dy < 0 and abs(dx) < EH + 3:
                # the far side of the disk, bent up and over the top
                t = 1 - (r - EH - 1.2) / 3.3
                if dith(x, y, t * 0.9):
                    px.put(x, y, ramp(hot, 0.35 + 0.5 * t, x, y))

def glass_shape():
    """The hourglass on the merlon: caps, posts and two bulbs, as rows of half-widths."""
    top = MER_TOP - 40
    neck = top + 19
    bottom = MER_TOP - 4
    rows = {}
    for y in range(top + 3, bottom - 1):
        if y <= neck:
            u = (neck - y) / (neck - top - 3)
        else:
            u = (y - neck) / (bottom - 2 - neck)
        rows[y] = 1 + 7.5 * math.sin(min(1, u * 1.7) * math.pi / 2) ** 0.8
    return top, neck, bottom, rows


def hourglass(px, p, f):
    """A magical hourglass of brass and glass on the merlon, gathering the rift's particles: its lower bulb fills with the gauge."""
    top, neck, bottom, rows = glass_shape()
    amber = p['rune'] == 'amber'
    sand = [GOLD[2], GOLD[3], GOLD[4]] if amber else [TEAL[3], TEAL[4], TEAL[5]]
    spark = [GOLD[5], '#ffffff'] if amber else [TEAL[6], TEAL[7]]
    # its glow on the stone and the air round it
    for y in range(top - 6, MER_TOP + 3):
        for x in range(CX - 22, CX + 23):
            d = math.hypot((x - CX) * 0.8, y - (neck + bottom) / 2)
            t = (1 - d / 22) * (0.25 + 0.35 * p['fill']) * (1.3 if amber else 1)
            if t > 0 and dith(x, y, t * 0.6):
                px.put(x, y, mix(px.get(x, y) or '#12101f', GOLD[3] if amber else TEAL[5], 0.25 if y < MER_TOP else 0.45))
    level_rows = [y for y in rows if y > neck]
    fill_from = bottom - 2 - round(p['fill'] * len(level_rows)) - (2 if p['fill'] >= 1 else 0)
    for y, w in rows.items():
        wi = round(w)
        for x in range(CX - wi, CX + wi + 1):
            edge = abs(x - CX) == wi
            if edge:
                px.put(x, y, TEAL[6] if x < CX else TEAL[5])
                continue
            mound = 0 if p['fill'] >= 1 else abs(x - CX) * 0.35
            if y > neck and y >= fill_from + mound:
                c = ramp(sand, 0.4 + 0.5 * (1 - (y - fill_from) / max(1, bottom - fill_from)) + (hsh(x, y + f) - 0.5) * 0.4, x, y)
                if hsh(x * 3 + f, y) > 0.9:
                    c = spark[(x + y + f) % 2]
                px.put(x, y, c)
            else:
                px.put(x, y, mix(px.get(x, y) or '#12101f', '#3fe0c5', 0.18 if dith(x, y, 0.5) else 0.08))
        if y < neck - 2 and y % 3 == 0:
            px.put(CX - wi + 2, y, '#ffffff')   # a glint on the glass
    # the thread of particles through the neck
    if p['fill'] < 1:
        for y in range(neck - 1, fill_from + 1):
            if (y + f * (3 if p['speed'] > 1 else 1)) % 3 != 0:
                px.put(CX, y, spark[0])
    # particles swirling in the upper bulb as they gather
    for k in range(5 if p['stream'] else 2):
        t = (f / F + k / 5) % 1
        a = t * 2 * math.pi + k
        y = top + 5 + round((math.sin(a * 2) + 1) * 4)
        x = CX + math.cos(a) * min(5, rows.get(y, 2) - 1.5)
        px.put(x, y, spark[k % 2])
    # brass caps with a finial, and turned posts
    for y in (top, top + 1, top + 2, bottom - 1, bottom, bottom + 1):
        for x in range(CX - 11, CX + 12):
            c = ramp(GOLD[:5], 0.75 - abs(x - CX) / 26 - (0.25 if y in (top + 2, bottom + 1) else 0), x, y)
            px.put(x, y, c)
    for (dx, dy, c) in [(0, -1, GOLD[3]), (-1, -1, GOLD[2]), (1, -1, GOLD[2]), (0, -2, TEAL[6] if not amber else GOLD[5]), (0, -3, GOLD[4])]:
        px.put(CX + dx, top + dy, c)
    for y in range(top + 3, bottom - 1):
        for side in (-10, 10):
            px.put(CX + side, y, GOLD[3] if (y + (side > 0)) % 3 == 0 else GOLD[1] if side > 0 else GOLD[2])

def particles(px, p, f):
    """Motes of light flung off the tips of the black hole's disk, out across the ring and down, curving, into the hourglass."""
    top, neck, bottom, rows = glass_shape()
    n = p['stream']
    hot = p['speed'] > 1
    for i in range(n):
        t = ((f / F) * (2 if hot else 1) + i / max(1, n)) % 1
        side = -1 if i % 2 else 1
        x0, y0 = CX + side * 18, CY + (i % 3) - 1
        cx, cy = CX + side * (40 + (i % 4) * 3), CY + 30
        x1, y1 = CX, top - 4
        def at(t):
            return ((1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1)
        x, y = at(t)
        for k, c in enumerate([TEAL[5], TEAL[6]] if not hot else [TEAL[6], TEAL[7]]):
            tx, ty = at(max(0.0, t - 0.035 * (2 - k)))
            px.put(tx, ty, c)
        core = '#ffffff' if (i + f) % 2 == 0 else (TEAL[7] if not hot else GOLD[5])
        px.put(x, y, core)
        if i % 3 == 0:
            for ox, oy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                px.put(x + ox, y + oy, TEAL[6])

def candles():
    """Where the terrace's candles end: the first wax pixel from the top of each, grouped by candle."""
    tops = {}
    for x in range(W):
        for y in range(140, H):
            c = fore.getpixel((x, y))
            if c[3] and c[:3] == (255, 243, 214):
                tops[x] = y
                break
    groups, xs = [], sorted(tops)
    for x in xs:
        if groups and x - groups[-1][-1] == 1 and tops[x] == tops[groups[-1][-1]]:
            groups[-1].append(x)
        else:
            groups.append([x])
    return [((g[0] + g[-1]) / 2, tops[g[0]]) for g in groups]


CANDLES = candles()


def flames(px):
    """Still flames on the terrace's candles (the meditation scene animates its own)."""
    for (x, y) in CANDLES:
        x = int(x)
        for (ox, oy, c) in [(0, -1, GOLD[3]), (1, -1, GOLD[3]), (0, -2, GOLD[5]), (1, -2, GOLD[4]), (0, -3, GOLD[5]), (1, -4, GOLD[3]), (0, -4, GOLD[4])]:
            px.put(x + ox, y + oy, c)


def paint(state, f, bg):
    p = STATES[state]
    px = Px()
    px.c = [row[:] for row in bg.c]
    halo(px, p)
    if p['streaks']:
        streaks(px, f)
    shards(px, f, front=False)
    corona(px, p, f)
    ring(px, p, f)
    vortex(px, p, f)
    blackhole(px, p, f)
    shards(px, f, front=True)
    img = Image.new('RGBA', (W, H))
    data = img.load()
    for y in range(H):
        for x in range(W):
            data[x, y] = rgb(px.c[y][x]) + (255,)
    img.alpha_composite(fore)
    data = img.load()
    # what stands in front of the terrace's wall, painted over the finished scene so the glass and its glow tint what is behind them
    top = Px()
    top.c = [['#%02x%02x%02x' % data[x, y][:3] for x in range(W)] for y in range(H)]
    flames(top)
    hourglass(top, p, f)
    particles(top, p, f)
    for y in range(H):
        for x in range(W):
            data[x, y] = rgb(top.c[y][x]) + (255,)
    return img


def main(out):
    bg = Px()
    background(bg)
    still = paint('filling', 0, bg)
    still.resize((W * S, H * S), Image.NEAREST).save(f'{out}/scene-bg.png', optimize=True)
    for st in STATES:
        sheet = Image.new('RGBA', (RW * F, RH))
        for f in range(F):
            im = paint(st, f, bg)
            sheet.paste(im.crop((RX, RY, RX + RW, RY + RH)), (RW * f, 0))
            if f == 0:
                im.resize((W * 3, H * 3), Image.NEAREST).save(f'{out}/scene-{st}.png')
        sheet.resize((RW * F * S, RH * S), Image.NEAREST).save(f'{out}/scene-rift-{st}.png', optimize=True)
    print('ok', CX, CY, MER_TOP, (RX * S, RY * S, RW * S, RH * S))


if __name__ == '__main__':
    main(sys.argv[1])

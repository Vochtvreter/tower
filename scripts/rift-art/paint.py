"""The timewarp's rift (docs/specs/time-magic.md), drawn the way the game's monsters are: flat shapes in the Lantern palette (src/ui/lanternKit.ts), no outline, a warm rim of torch light on the left and top edges, and only the runes, the vortex and the hourglass glowing on their own, ringed by a corona like the Crimson Eclipse's. 96x54 art pixels, eight frames for each of four states (dormant, filling, ready, warping), saved as sprite sheets scaled x4 without smoothing.

Run: python3 scripts/rift-art/paint.py <out-folder>  (needs Pillow). Writes rift-<state>.png sheets and preview-<state>.png stills.
"""
import math, random, sys
from PIL import Image

W, H, F, S = 96, 54, 8, 4
CX, CY = 48, 22
R_IN, R_OUT = 12.5, 18.5

# The Lantern palette, by its one-letter keys (lanternKit.ts PALETTE), and the night sky of the meditation terrace.
P = {
    'K': '#0d0b18', 'k': '#1b1832', 'd': '#2f2b52', 'm': '#4b4778', 'l': '#7b77aa', 'L': '#cfcbee',
    'y': '#ffe9a8', 'o': '#ffb84a', 'U': '#a8743a', 'u': '#6b4a2a', 'R': '#8a2432',
    't': '#3fe0c5', 'T': '#b8fff0', 's': '#2c6a72', 'S': '#173d48', 'W': '#ffffff', 'c': '#fff3d6',
    'N': '#8a86a6', 'q': '#55516f', 'j': '#5e6bb0',
}
RIM_SIDE, RIM_TOP = '#ffb84a', '#b06a3a'   # WARM in lanternKit.ts: the torch is on the left
GLOW = {P[k] for k in 'yotTcWLK'}
SKY = ['#07060d', '#0b0a14', '#12101f', '#1b1740', '#241d52']
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]

STATES = {
    'dormant': dict(arms=1, speed=1, lit=3, rune='t', corona=0, flare=None, sand=0, specks=2, core='dim'),
    'filling': dict(arms=2, speed=1, lit=8, rune='t', corona=1, flare=('s', 't'), sand=1, specks=5, core='dim'),
    'ready':   dict(arms=3, speed=1, lit=12, rune='o', corona=2, flare=('U', 'o'), sand=2, specks=6, core='glow'),
    'warping': dict(arms=3, speed=3, lit=12, rune='T', corona=3, flare=('t', 'T'), sand=3, specks=8, core='bright'),
}

rnd = random.Random(11)
STARS = [(rnd.randrange(W), rnd.randrange(30), rnd.random()) for _ in range(40)]


class Layer:
    """A grid of palette colours (None is empty), drawn over the frame in order."""
    def __init__(s):
        s.px = {}
    def put(s, x, y, c):
        x, y = int(x), int(y)
        if 0 <= x < W and 0 <= y < H and c:
            s.px[(x, y)] = P.get(c, c)
    def rim(s):
        """lanternKit's rimLight: the first lit pixel from the left of each row takes the torch's colour, the first from the top of each column a darker one. Glowing colours keep their own."""
        first_x, first_y = {}, {}
        for (x, y) in s.px:
            first_x[y] = min(first_x.get(y, W), x)
            first_y[x] = min(first_y.get(x, H), y)
        for (x, y), c in list(s.px.items()):
            if c in GLOW:
                continue
            if first_x[y] == x:
                s.px[(x, y)] = RIM_SIDE
            elif first_y[x] == y:
                s.px[(x, y)] = RIM_TOP
        return s


def hx(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def sky(img):
    """Bands of night, dithered only where one band gives way to the next, and still stars."""
    px = img.load()
    for y in range(H):
        v = min(len(SKY) - 1.001, (y / 44) ** 1.3 * (len(SKY) - 1))
        i = int(v)
        f = v - i
        for x in range(W):
            edge = f > 0.75 and BAYER[y % 4][x % 4] / 16 < (f - 0.75) * 4
            px[x, y] = hx(SKY[i + 1] if edge else SKY[i])


def towers(L):
    """The five towers far off on the horizon, one dark shade, the lighthouse's lamp the one light."""
    base = 44
    shapes = [
        (4, [(0, 4), (1, 7), (2, 9), (3, 8), (4, 8), (5, 10), (6, 6)]),          # the Crooked Spire
        (14, [(0, 5), (1, 9), (2, 6), (3, 4), (4, 6), (5, 11), (6, 5)]),         # the Fangs, twin points
        (71, [(0, 5), (1, 13), (2, 14), (3, 13), (4, 5)]),                        # the Beacon
        (79, [(0, 3), (1, 5), (2, 5), (3, 7), (4, 7), (5, 7), (6, 5), (7, 5), (8, 3)]),  # the Ziggurat's steps
        (90, [(0, 3), (1, 7), (2, 16), (3, 7), (4, 3)]),                          # the Needle
    ]
    for x0, cols in shapes:
        for dx, h in cols:
            for y in range(base - h, base):
                L.put(x0 + dx, y, 'K')
    L.put(73, base - 14, 'o')   # the Beacon's lamp


def terrace(L, lit):
    """Flagstones of tower stone, lit along their top edges, and teal under the rift while it is lit."""
    for y in range(44, H):
        for x in range(W):
            row = y - 44
            if row == 0:
                c = 'm'
            elif row in (1, 2, 3):
                c = 'd'
            elif row == 4:
                c = 'K'
            else:
                c = 'k'
            joint = (x + (0 if row < 4 else 6)) % 13 == 0
            if joint and 0 < row < 4 or joint and row > 4:
                c = 'K'
            if lit and row == 0 and abs(x - CX) < 26 and BAYER[y % 4][x % 4] < 16 - abs(x - CX) * 0.6:
                c = 's' if abs(x - CX) > 14 else 't'
            L.put(x, y, c)


def plinth(L, glowing):
    """The altar the rift hangs over: two steps of cut stone, an hourglass carved in its face."""
    for y in range(37, 45):
        w = 9 if y < 41 else 12
        for x in range(CX - w, CX + w):
            top = y in (37, 41)
            c = 'l' if top else 'm' if x < CX - w + 3 else 'd'
            if y == 40 or y == 44:
                c = 'k'
            L.put(x, y, c)
    mark = 't' if glowing else 's'
    for (dx, dy) in [(-1, 1), (0, 1), (1, 1), (0, 2), (-1, 3), (0, 3), (1, 3)]:
        L.put(CX + dx, 37 + dy, mark)


def torch(L, x0, f, side):
    """A torch on an iron post: the light the figures' rims come from."""
    for y in range(31, 44):
        L.put(x0, y, 'd' if y > 32 else 'm')
        L.put(x0 + 1, y, 'k')
    L.put(x0 - 1, 32, 'm'); L.put(x0 + 2, 32, 'k')
    flick = [(0, 0), (1, 0), (0, 1), (1, 1), (0, 0), (-1, 0), (1, 1), (0, 1)][f]
    flame = [(0, 30, 'o'), (1, 30, 'o'), (0, 29, 'o'), (1, 29, 'y'), (0, 28, 'y'), (flick[0], 27, 'o'), (flick[1], 26 - flick[1], 'y')]
    for dx, y, c in flame:
        L.put(x0 + dx, y, c)


def corona(L, p, f):
    """Tongues of light round the ring, as round the Crimson Eclipse: solid, wide at the stone and tapering, longer the fuller the rift."""
    if not p['corona']:
        return
    lo, hi = p['flare']
    n = 12
    beat = 2 if p['speed'] > 1 else 1
    lengths = [p['corona'] + 1 + (k % 2 == 0) + round((math.sin(2 * math.pi * beat * f / F + k * 2.1) + 1) / 2 * (1 + p['corona'] // 2)) for k in range(n)]
    for y in range(H):
        for x in range(W):
            dx, dy = x - CX + 0.5, y - CY + 0.5
            r = math.hypot(dx, dy)
            if r < R_OUT - 0.5:
                continue
            th = math.atan2(dy, dx) % (2 * math.pi)
            k = round(th / (2 * math.pi / n)) % n
            a = k * 2 * math.pi / n
            along = r - R_OUT + 0.5
            if along > lengths[k]:
                continue
            across = abs(math.sin(th - a)) * r
            half = 1.9 * (1 - along / (lengths[k] + 0.6))
            if across <= half:
                L.put(x, y, hi if across < half - 1 else lo)


def ring(L, p, f):
    """Twelve blocks of tower stone, flat-shaded by how they face the torch at the upper left, the inner faces lit by the vortex."""
    seg = 2 * math.pi / 12
    for y in range(H):
        for x in range(W):
            dx, dy = x - CX + 0.5, y - CY + 0.5
            r = math.hypot(dx, dy)
            if not (R_IN <= r <= R_OUT):
                continue
            th = (math.atan2(dy, dx) + math.pi / 2) % (2 * math.pi)
            local = (th % seg) / seg
            if local < 0.07:
                L.put(x, y, 'K')   # the joint between two blocks
                continue
            face = -(dx / r) * 0.7 - (dy / r) * 0.7   # +1 facing the upper left
            band = (r - R_IN) / (R_OUT - R_IN)
            if band < 0.17:
                c = 't' if p['arms'] >= 2 and face < 0.2 else 's'
            elif band > 0.83:
                c = 'm' if face > -0.3 else 'd'
            else:
                c = 'l' if face > 0.45 else 'm' if face > -0.35 else 'd'
                if local < 0.17 and c != 'l':
                    c = {'m': 'l', 'd': 'm'}[c]   # each block's lit bevel
            L.put(x, y, c)
    # the hour runes, one in each block: lit ones glow on their own
    glyphs = [[(0, -1), (0, 0), (0, 1)], [(0, -1), (1, 0), (0, 1)], [(-1, 0), (0, 0), (1, 0), (0, 1)]]
    for k in range(12):
        a = (k + 0.55) * seg - math.pi / 2
        x, y = CX + math.cos(a) * 15.6 - 0.5, CY + math.sin(a) * 15.6 - 0.5
        lit = k < p['lit']
        if lit and p['rune'] == 'T':
            col = 'W' if (k + f) % 3 == 0 else 'T'
        elif lit and p['rune'] == 'o':
            col = 'y' if (k + f) % 6 == 0 else 'o'
        else:
            col = 't' if lit else 'K'
        for ox, oy in glyphs[k % 3]:
            L.put(round(x) + ox, round(y) + oy, col)


def vortex(L, p, f):
    """Flat bands of teal spiralling into the dark: three tones, no noise."""
    phase = 2 * math.pi * f / F * p['speed']
    tones = {1: ['K', 'K', 'S', 'S'], 2: ['K', 'S', 's', 't'], 3: ['K', 'S', 's', 't']}[p['arms']]
    for y in range(H):
        for x in range(W):
            dx, dy = x - CX + 0.5, y - CY + 0.5
            r = math.hypot(dx, dy)
            if r >= R_IN:
                continue
            th = math.atan2(dy, dx)
            s = math.sin(3 * th + 6 * math.log(r + 1) - phase) * 0.5 + 0.5
            fade = min(1, r / 5)   # the eye of it stays dark
            v = s * (0.55 + 0.45 * (r / R_IN)) * fade
            i = 0 if v < 0.3 else 1 if v < 0.5 else 2 if v < 0.72 else 3
            L.put(x, y, tones[i])
    # sparks of light riding the arms inward
    for k in range(p['sand'] * 3):
        t = ((f / F) * (2 if p['speed'] > 1 else 1) + k / (p['sand'] * 3)) % 1
        r = (R_IN - 1.5) * (1 - t) + 4
        a = k * 2.39996 + (1 - r / R_IN) * 2.2 - phase / 3
        L.put(CX + math.cos(a) * r - 0.5, CY + math.sin(a) * r - 0.5, 'T' if p['speed'] > 1 or k % 2 else 'y')


def hourglass(L, p, f):
    """The heart of it: a brass hourglass, its sand running down over the loop."""
    gx, gy = CX - 3, CY - 5
    frame_c = 'U' if p['core'] == 'dim' else 'o'
    for i in range(7):
        L.put(gx + i, gy, frame_c)
        L.put(gx + i, gy + 9, frame_c)
    glass = ["#.....#", ".#...#.", "..#.#..", "...#...", "..#.#..", ".#...#.", "#.....#", "#.....#"]
    for j, row in enumerate(glass):
        for i, ch in enumerate(row):
            if ch == '#':
                L.put(gx + i, gy + 1 + j, 'T' if p['core'] == 'bright' else 't' if p['core'] == 'glow' else 's')
    top = [(1, 1), (2, 1), (3, 1), (4, 1), (5, 1), (2, 2), (3, 2), (4, 2), (3, 3)]
    bottom = [(1, 7), (2, 7), (3, 7), (4, 7), (5, 7), (1, 6), (2, 6), (4, 6), (5, 6)]
    sand_lo, sand_hi = {'dim': ('U', 'o'), 'glow': ('o', 'y'), 'bright': ('y', 'W')}[p['core']]
    run = f % F
    for (i, j) in top[: 9 - run]:
        L.put(gx + i, gy + j, sand_lo)
    for n, (i, j) in enumerate(bottom[: run + 1]):
        L.put(gx + i, gy + j, sand_hi if n % 2 == 0 else sand_lo)
    L.put(gx + 3, gy + 4 + (f % 2), sand_hi)


def specks(L, p, f):
    """What the rift craves, drawn in from both sides: clumps of material in their own colours."""
    mats = [('#b9b3d9', '#ffffff'), ('#8a5a2b', '#d9a06a'), ('#6fd36a', '#c8ffb0'), ('#ffd23f', '#fff3a8'),
            ('#ff6a8a', '#ffc0cc'), ('#8ee8d8', '#e8fffa'), ('#a65bff', '#e0c0ff'), ('#e5484d', '#ff9a8a')]
    for i in range(p['specks']):
        side = -1 if i % 2 else 1
        t = ((f / F) + i / p['specks']) % 1
        x = CX + side * (44 - 24 * t)
        y = CY - 2 + math.sin(t * math.pi * 1.4 + i) * 7 * (1 - t) + (i % 3 - 1) * 4 * (1 - t)
        base, light = mats[i % len(mats)]
        if math.hypot(x - CX, y - CY) > R_OUT + 2:
            L.put(x, y, base); L.put(x + 1, y, base); L.put(x, y + 1, base); L.put(x + 1, y + 1, base)
            L.put(x, y, light)
            L.put(x + 2 * side, y + 1, 's')   # its trail


def streaks(L, f):
    """While warping, the stars smear into lines rushing past."""
    for k, (sx, sy, b) in enumerate(STARS):
        x0 = (sx - f * 6 - k * 3) % W
        for j in range(4):
            L.put(x0 + j, sy, 'T' if j == 0 else 'j' if j < 3 else 'd')


def frame(st, f):
    p = STATES[st]
    img = Image.new('RGB', (W, H))
    sky(img)
    back = Layer()
    if p['speed'] > 1:
        streaks(back, f)
    else:
        for (sx, sy, b) in STARS:
            tw = (b + f / F) % 1
            back.put(sx, sy, 'L' if tw > 0.85 else 'N' if tw > 0.4 else 'q')
    towers(back)
    terrace(back, p['arms'] >= 2)
    halo = Layer()
    corona(halo, p, f)
    figure = Layer()
    ring(figure, p, f)
    figure.rim()
    stone = Layer()
    plinth(stone, p['arms'] >= 2)
    stone.rim()
    posts = [Layer(), Layer()]
    torch(posts[0], 22, f, 1)
    torch(posts[1], 73, (f + 3) % F, -1)
    core = Layer()
    vortex(core, p, f)
    hourglass(core, p, f)
    front = Layer()
    specks(front, p, f)
    px = img.load()
    for L in (back, stone, *posts, halo, figure, core, front):
        for (x, y), c in L.px.items():
            px[x, y] = hx(c)
    return img


out = sys.argv[1]
for st in STATES:
    sheet = Image.new('RGB', (W * F, H))
    for f in range(F):
        sheet.paste(frame(st, f), (W * f, 0))
    sheet.resize((W * F * S, H * S), Image.NEAREST).save(f'{out}/rift-{st}.png', optimize=True)
    frame(st, 0).resize((W * 6, H * 6), Image.NEAREST).save(f'{out}/preview-{st}.png')
print('ok')

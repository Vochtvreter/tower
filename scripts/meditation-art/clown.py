"""The meditating Clown on his whoopee cushion: base, breathing upper half and the flower bobbing on its spring (cl-*.png),
what is drawn over him (a butterfly on his nose, a sleeper's bubble, the cushion's puff), and his ghost from lantern.ts's rows."""
import sys, math
D = sys.argv[1]
from paint import *
W, H = 152, 140
C = 76  # his middle; every x below is counted from it. A little wider than the others, for the cushion's neck and the mallet
SUIT = ['#2a0a2a', '#4a1038', '#7a1f56', '#b83a80', '#e85aa3', '#ff8fc6', '#ffc8e6']
FACE = ['#5f5678', '#948aa2', '#bdb1b8', '#ddd2cb', '#f0e5d4', '#fbf4e6']
GLOVE = ['#353058', '#5f5a92', '#9690c2', '#c4bfe2', '#e4e0f6', '#f8f6ff']
HAIR = ['#3a1408', '#64270f', '#a8461a', '#ef7a2c', '#ffab5e', '#ffd49a']
NOSE = ['#5a0a14', '#8a1424', '#c8202e', '#f0323a', '#ff6a64', '#ffc0b8']
SHOE = ['#2a0814', '#5a1424', '#8a2432', '#c22f36', '#e84a44', '#ff7d6a', '#ffc0a8']
JEANS = ['#0b1030', '#141d4a', '#24347a', '#3450a8', '#4f74d0', '#84abf2']
YEL = ['#5a3208', '#8a5a10', '#b97a18', '#e8a92c', '#ffd23f', '#ffe98a', '#fff6c8']
HAT = ['#0b0a14', '#151329', '#1f1b38', '#2f2b52', '#4b4778', '#7b77aa']
RUBBER = ['#2e0c1e', '#521a34', '#7e2c4a', '#ab4660', '#d0687a', '#f0a0a0']
WOOD = ['#2e1a10', '#4a2a16', '#6b3f1c', '#8f5a2c', '#b57c42', '#dba868']
BLUE = ['#141d4a', '#1c2c70', '#2c4aa8', '#3f6ad8', '#6a94f0']
LIPS = ['#4a0a18', '#7a1424', '#b01e2c', '#e02c38', '#ff5a58', '#ff9a90']
BLUSH = ['#7a4a6a', '#b0708a', '#e89aa8', '#ffb4bc', '#ffc4c8']
INK = '#120f22'
WARM = dict(warm=('#ffb84a', 90))  # an edge the candles catch
c = Canvas(W, H)

# ---------------------------------------------------------------- shapes: what a part covers
def where(test): return lambda d: d.point([(x, y) for y in range(H) for x in range(W) if test(x - C, y)], 1)
def poly(*pts): return lambda d: d.polygon([(C + x, y) for x, y in pts], 1)
def box(x0, y0, x1, y1): return lambda d: d.rectangle((C + min(x0, x1), y0, C + max(x0, x1), y1), 1)
def many(*shapes): return lambda d: [s(d) for s in shapes]
def turned(x, y, cx, cy, turn):
    ca, sa = math.cos(turn), math.sin(turn)
    return (x - cx) * ca + (y - cy) * sa, (y - cy) * ca - (x - cx) * sa
def egg(cx, cy, rx, ry, turn=0):
    def test(x, y):
        u, v = turned(x, y, cx, cy, turn)
        return (u / (rx + .4)) ** 2 + (v / (ry + .4)) ** 2 <= 1
    return where(test)
def nearest(x, y, x0, y0, x1, y1):
    """How far along a line a point lies (0 to 1), and which way and how far off it."""
    dx, dy = x1 - x0, y1 - y0
    t = max(0, min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)))
    return t, x - x0 - t * dx, y - y0 - t * dy
def roll(x0, y0, x1, y1, r0, r1):
    """A sausage from one point to the other, `r0` thick at one end and `r1` at the other."""
    def test(x, y):
        t, px, py = nearest(x, y, x0, y0, x1, y1)
        return math.hypot(px, py) <= r0 + (r1 - r0) * t + .3
    return where(test)

# ---------------------------------------------------------------- light: from 0, dark, to 1
MOON = (-0.52, -0.60, 0.61)  # the way to the moon: up, to the left and a little in front
def lit(nx, ny, low):
    """How much of it a point of something round takes, by which way the point faces."""
    q = nx * nx + ny * ny
    if q > 1: nx, ny, q = nx / q ** .5, ny / q ** .5, 1
    return low + (1 - low) * max(0, nx * MOON[0] + ny * MOON[1] + (1 - q) ** .5 * MOON[2])
def far(x): return .002 * max(0, x + 12)   # all of him is a little darker, the further he is from the moon's side
def ball(cx, cy, rx, ry, turn=0, low=.1):
    ca, sa = math.cos(turn), math.sin(turn)
    def f(x, y):
        u, v = turned(x, y, cx, cy, turn)
        u, v = u / (rx + .5), v / (ry + .5)
        return lit(u * ca - v * sa, u * sa + v * ca, low) - far(x)
    return f
def limb(x0, y0, x1, y1, r0, r1, low=.1):
    def f(x, y):
        t, px, py = nearest(x, y, x0, y0, x1, y1)
        r = r0 + (r1 - r0) * t + .5
        return lit(px / r, py / r, low) - far(x)
    return f
def ring(cx, cy, r, half, low=.1):
    def f(x, y):
        d = math.hypot(x - cx, y - cy) or 1
        k = (d - r) / half / d
        return lit((x - cx) * k, (y - cy) * k, low)
    return f
def fold(x0, y0, x1, y1, k):
    """A fold in the cloth: dark along its line, light beside it on the moon's side, fading towards its end."""
    def f(x, y):
        t, px, py = nearest(x, y, x0, y0, x1, y1)
        d = math.hypot(px, py)
        k2 = k * (1 - t * .6)
        return -k2 if d < 1 else 0 if d >= 3.2 else k2 * (.45 if px * MOON[0] + py * MOON[1] > 0 else -.35)
    return f
def shadow(shape, dx, dy, k):
    """What a shape in front keeps from what lies behind it, down and to the right."""
    m = c.mask(shape)
    return lambda x, y: -k if 0 <= x + C - dx < W and 0 <= y - dy < H and m[y - dy][x + C - dx] else 0

# ---------------------------------------------------------------- parts
def P(shape, ramp, light, **kw): c.part(shape, ramp, flat=0, tex=lambda x, y: light(x - C, y), spec=False, **kw)
def flat(step, ramp): return lambda x, y: step / (len(ramp) - 1)
def add(*lights): return lambda x, y: sum(f(x, y) for f in lights)
def oval(x, y, rx, ry, ramp, *more, turn=0, low=.1, **kw): P(egg(x, y, rx, ry, turn), ramp, add(ball(x, y, rx, ry, turn, low), *more), **kw)
def sausage(x0, y0, x1, y1, r0, r1, ramp, *more, low=.1, **kw): P(roll(x0, y0, x1, y1, r0, r1), ramp, add(limb(x0, y0, x1, y1, r0, r1, low), *more), **kw)
def stamp(rows, x0, y0, inks, light=lambda x, y: 0, mirror=False):
    """Pixels placed by hand: rows of keys, each a ramp under `light`."""
    pid = c.n; c.n += 1
    for y, row in enumerate(rows, y0):
        for x, ch in enumerate(reversed(row) if mirror else row, x0):
            if ch not in inks: continue
            n = len(inks[ch]) - 1
            c.px[y][C + x] = inks[ch][max(0, min(n, int(light(x, y) * n + .5)))]; c.owner[y][C + x] = pid

# ---------------------------------------------------------------- the cushion he sits on: a whoopee cushion, of course
P(poly((-48, 122), (-60, 121), (-70, 115), (-73, 117), (-73, 131), (-70, 133), (-60, 129), (-48, 132)), RUBBER, limb(-48, 126, -74, 124, 6, 9), **WARM)
P(egg(-73, 123.5, 3, 8), RUBBER, flat(3, RUBBER), contour=False)
P(egg(-73, 123.5, 2, 6), RUBBER, flat(0, RUBBER), contour=False)
on_cushion = ball(0, 129, 70, 18, low=.05)
P(egg(0, 122, 60, 15.5), RUBBER, lambda x, y: min(.75, on_cushion(x, y)) - (.6 if y < 121 and abs(x) < 52 else 0), **WARM)   # dark under his legs
LETTERS = {'W': ['X...X', 'X...X', 'X.X.X', 'XX.XX', 'X...X'], 'H': ['X..X', 'X..X', 'XXXX', 'X..X', 'X..X'], 'O': ['.XX.', 'X..X', 'X..X', 'X..X', '.XX.'],
           'P': ['XXX.', 'X..X', 'XXX.', 'X...', 'X...'], 'E': ['XXX', 'X..', 'XX.', 'X..', 'XXX']}
x = -16
for ch in 'WHOOPEE':
    stamp(LETTERS[ch], x, 130, {'X': RUBBER[:1]})
    x += len(LETTERS[ch][0]) + 1

# ---------------------------------------------------------------- the squeaky mallet beside him, tipped a step every six pixels
MX, MY = 60, 47
def step(n): return math.floor(n / 6 + .5)
def head(x0, x1, r): return where(lambda x, y: x0 <= x - MX <= x1 and abs(y - MY - step(x - MX)) <= r)
def round_head(r, ribs=0): return lambda x, y: lit(0, (y - MY - step(x - MX)) / (r + .5), .1) * 1.1 - far(x) - (ribs if (x - MX) % 3 == 0 else 0)
P(where(lambda x, y: MY < y < 124 and abs(x - MX + step(y - MY)) <= 2), WOOD, lambda x, y: [.8, .6, .6, .4, .2][x - MX + step(y - MY) + 2])
P(head(-8, 8, 9), LIPS, round_head(9))
P(head(-15, -9, 10), YEL, round_head(10, .25))
P(head(9, 15, 10), YEL, round_head(10, .25))

# ---------------------------------------------------------------- legs crossed: knees out, turn-ups, striped socks, and enormous shoes past the knees
def leg(s):
    """From the knee down to the other side: a striped sock, and over it the trouser leg with its turn-up."""
    line = (-s * 4, 109, -s * 17, 117)
    on_sock = limb(*line, 5, 5, .2)
    P(roll(*line, 5, 5), GLOVE, on_sock)
    P(where(lambda x, y: math.hypot(*nearest(x, y, *line)[1:]) <= 5.3 and (y - s * x) % 7 < 3), NOSE[1:5], on_sock, contour=False)
    sausage(s * 45, 98, -s * 2, 108, 12, 6.5, JEANS, fold(s * 40, 90, s * 34, 108, .3), fold(s * 24, 95, s * 19, 111, .3), fold(s * 9, 99, s * 5, 112, .25), low=.25, **WARM)
    oval(-s * 5, 109, 3, 7, JEANS, turn=s * .5, low=.45, **WARM)
def shoe(s):
    """An enormous shoe pointing out to one side (s: -1 left, 1 right): heel, instep and the great round toe, in one."""
    toe, instep = ball(s * 47.5, 115, 12.5, 11), limb(s * 6, 121, s * 40, 121.5, 6, 6)
    def light(x, y):
        t = max(0, min(1, (abs(x) - 30) / 7))
        seam = -.3 if abs(math.hypot(x - s * 47.5, (y - 115) * 1.1) - 13.6) < .5 and abs(x) < 47 else 0
        return instep(x, y) * (1 - t) + toe(x, y) * t + seam
    P(many(poly((s * 8, 126), (s * 7, 119), (s * 10, 116), (s * 21, 115), (s * 30, 118), (s * 36, 116), (s * 48, 126)), egg(s * 47.5, 115, 12, 11)), SHOE, light, **WARM)
    P(many(box(s * 7, 125, s * 56, 126), box(s * 7, 126, s * 18, 128), box(s * 28, 126, s * 54, 128)), SHOE, flat(0, SHOE), contour=False, **WARM)
    for i in range(3): P(lambda d, i=i: d.line([(C + s * (17 + i * 5), 117 + i // 2), (C + s * (19 + i * 5), 121 + i // 2)], 1, 2), YEL, flat(4 if s < 0 else 3, YEL), contour=False)
for s in (-1, 1): leg(s); shoe(-s)   # one crossed over the other

base = [row[:] for row in c.px]   # all of the lower half, also what the upper half hides: a breath lifts that a pixel
upper = c.n
# ---------------------------------------------------------------- the suit, three sizes too big
FACE_SHAPE = many(egg(0, 42.5, 20, 18.5), egg(0, 52, 23, 17))
under_ruff = shadow(egg(0, 69, 31, 11), 1, 3, .3)
P(many(egg(0, 91, 31, 14), poly((-21, 73), (21, 73), (30, 91), (-30, 91))), SUIT,
  add(ball(-2, 88, 37, 25), under_ruff, fold(-17, 80, -22, 98, .3), fold(15, 82, 21, 98, .3), fold(-14, 102, -4, 92, .25)))
for y in (85, 94): oval(-1, y, 4, 4, YEL)
# his left arm, and the big glove pinching the ring that every wise man's hand makes
sausage(-21, 82, -32, 95, 8, 9, SUIT, under_ruff, fold(-27, 80, -29, 93, .3), fold(-41, 97, -29, 99, .3))
sausage(-32, 95, -45, 92, 9, 7, SUIT, fold(-45, 99, -36, 90, .3))
oval(-50, 90, 8, 4, YEL, turn=-.35)
oval(-53, 81, 9, 9, GLOVE, low=.2)
for x0, y0, x1, y1 in ((-58, 82, -68, 70), (-56, 78, -61, 63), (-52, 76, -52, 60)): sausage(x0, y0, x1, y1, 4.2, 3.6, GLOVE, low=.2)
RX, RY = -43, 74
P(where(lambda x, y: 3 < math.hypot(x - RX, y - RY) <= 9.3), GLOVE, ring(RX, RY, 6, 3.3, .2))
for y in range(H):   # nothing of the hand shows through the ring
    for x in range(W):
        if math.hypot(x - C - RX, y - RY) <= 3: c.px[y][x] = None; c.owner[y][x] = -1
for i in range(4): c.dot(C + RX + 4 + i, RY - 2 - i // 2, GLOVE[1])   # where finger and thumb meet
# the horn in his lap: bell, tube and the red bulb, with the other glove on it, ready
P(poly((7, 95), (7, 99), (-2, 99), (-10, 102), (-16, 107), (-16, 86), (-10, 91), (-2, 95)), YEL, limb(7, 97, -16, 96.5, 2.5, 10.5))
P(egg(-16, 96.5, 3, 10), YEL, flat(5, YEL), contour=False)
P(egg(-16, 96.5, 2, 8), YEL, flat(0, YEL), contour=False)
P(box(4, 93, 9, 101), GLOVE, limb(4, 97, 9, 97, 4, 4))
oval(16, 97, 9, 8, NOSE)
sausage(21, 82, 38, 95, 8, 9, SUIT, under_ruff, fold(29, 80, 33, 92, .3), fold(46, 92, 34, 96, .3), **WARM)
sausage(38, 95, 34, 98, 9, 7, SUIT, fold(38, 104, 35, 94, .3), **WARM)
oval(32, 97, 4, 7, YEL)
oval(27, 96, 6, 7, GLOVE, low=.2)
for y0, y1 in ((91, 89), (96, 95), (101, 101)): sausage(25, y0, 19, y1, 3, 2.8, GLOVE, low=.2)

# ---------------------------------------------------------------- the ruff, the hair and the face
under_chin = shadow(FACE_SHAPE, 1, 3, .22)
def pleats(ks, r, long, low):
    for k in ks:
        a = k * .30
        oval(math.sin(a) * (r + 14), 63 + math.cos(a) * r, 4.6, long, GLOVE, under_chin, turn=-a, low=low, contour='#4b4778')
pleats([-4.5, 4.5, -3.5, 3.5, -2.5, 2.5, -1.5, 1.5, -.5, .5], 12, 7, .05)
pleats([-5, 5, -4, 4, -3, 3, -2, 2, -1, 1, 0], 9, 7.5, .25)
for s in (-1, 1):
    for x, y, r in ((26, 31, 6), (33, 35, 7), (36, 44, 7), (32, 53, 7), (25, 57, 6), (26, 43, 8)): oval(s * x, y, r, r, HAIR, contour=HAIR[0])
TILT = -.16
BRIM = egg(0, 26, 16, 3, TILT)
on_face = add(ball(0, 47, 25.5, 23.5, low=.25), shadow(BRIM, 1, 3, .25))
P(FACE_SHAPE, FACE, on_face)
for s in (-1, 1): oval(s * 18, 49, 4, 3, BLUSH, contour=False)
def smile(x, deep): return 51 + deep * (1 - (x / 19) ** 2) ** .5
P(where(lambda x, y: abs(x) < 19 and smile(x, 5.6) < y <= smile(x, 15.2)), LIPS, on_face, contour=False)
for x in range(-17, 18): c.dot(C + x, round(smile(x, 9.7)), LIPS[0])
EYE = ['....b....', '....b....', '...bbb...', '...bbb...', '...bbb...', '..bbbbb..', '..bbbbb..', '.bbbbbbb.', '.bKKKKKb.', '.KKKKKKK.', 'KKK...KKK', 'KK.....KK',
       '....b....', '...bbb...', '...bbb...', '....b....']   # shut, smiling, with greasepaint over and under
for x, mirror in ((-16, False), (8, True)): stamp(EYE, x, 29, {'b': BLUE, 'K': [INK]}, on_face, mirror)
oval(0, 48, 7, 7, NOSE)

# ---------------------------------------------------------------- the small hat, tipped
def tipped(*pts):
    ca, sa = math.cos(TILT), math.sin(TILT)
    return poly(*[(x * ca - (y - 26) * sa, 26 + x * sa + (y - 26) * ca) for x, y in pts])
def shine(ramp):
    """The hat's side: a gleam down its left, dark to the right."""
    n = len(ramp) - 1
    def f(x, y):
        u = turned(x, y, 0, 26, TILT)[0] / 10
        return (n - 2 if u < -.8 else n if u < -.55 else n - 2 if u < -.1 else n - 3 if u < .5 else n - 4) / n
    return f
P(BRIM, HAT, ball(0, 26, 16.5, 4.5, TILT, .15))
P(tipped((-8.5, 25), (-10, 11.5), (-5, 10.6), (5, 10.6), (10, 11.5), (8.5, 25), (4, 26), (-4, 26)), HAT, shine(HAT))
P(tipped((-8.5, 25), (-9, 20.5), (-4, 21.5), (4, 21.5), (9, 20.5), (8.5, 25), (4, 26), (-4, 26)), SUIT, shine(SUIT), contour=False)

def save(px, path):
    im = Image.new('RGBA', (len(px[0]), len(px)), (0, 0, 0, 0))
    for y, row in enumerate(px):
        for x, p in enumerate(row):
            if p: im.putpixel((x, y), rgb(p) + (int(p[7:] or 'ff', 16),))
    im.save(path)
def beside(frames): return [sum((f[y] for f in frames), []) for y in range(len(frames[0]))]
save(base, f'{D}/cl-base.png')
save([[p if c.owner[y][x] >= upper else None for x, p in enumerate(row)] for y, row in enumerate(c.px)], f'{D}/cl-upper.png')

# ---------------------------------------------------------------- the flower on its spring, bobbing (4 frames)
frames = []
for tx, ty, turn in ((27, 10, 0), (27, 7, .3), (30, 10, .6), (28, 14, .3)):
    c = Canvas(W, H)
    dx, dy = tx - 9, ty - 20
    l = math.hypot(dx, dy)
    for back in (True, False):   # five loops of wire: the far half of each, then the near half over it
        for k in range(5):
            x, y = 9 + round(dx * (k + .4) / 5), 20 + round(dy * (k + .4) / 5)
            for i in range(41):
                w = (i / 40 + back) * math.pi
                across, along = math.cos(w) * 3.2, math.sin(w) * 1.6
                c.dot(C + round(x - (dy * across + dx * along) / l), round(y + (dx * across - dy * along) / l), GLOVE[1 if back else 4])
    for i in range(6):
        a = turn + i * math.tau / 6
        oval(tx + round(math.sin(a) * 4.4), ty - round(math.cos(a) * 4.4), 2.3, 2.3, GLOVE, low=.35, contour=GLOVE[1])
    oval(tx, ty, 2.4, 2.4, YEL, low=.35, contour=YEL[1])
    frames.append(c.px)
save(beside(frames), f'{D}/cl-flower.png')

# ---------------------------------------------------------------- what is drawn over him (render/meditation.ts says when)
def drawn(rows, inks): return [[inks.get(ch) for ch in row] for row in rows]
# a butterfly settled on his nose, wings spread, now and then folding them (6 frames)
WINGS = {'K': INK, 'A': '#1d6b63', 'B': '#2fae9c', 'b': '#3fe0c5', 'c': '#b8fff0', 'y': '#ffe9a8'}
OPEN = ['...K...K...', 'AAA.K.K.AAA', 'AccbAKAbbbA', 'AcbybKbybBA', '.AbbbKbbBA.', '..AbbKbBA..', '.AcbAKAbBA.', '.AbA.K.ABA.', '..A.....A..']
HALF = ['....K.K....', '..AA.K.AA..', '..AcAKAbA..', '..AcbKbBA..', '..AbbKbBA..', '...AbKBA...', '..AcAKABA..', '...A.K.A...', '...........']
SHUT = ['....K.K....', '...AAKAA...', '...AcKbA...', '...AcKBA...', '...AbKBA...', '...AbKBA...', '....cKB....', '....AKA....', '...........']
save(beside([drawn(r, WINGS) for r in (OPEN, OPEN, OPEN, HALF, SHUT, HALF)]), f'{D}/cl-fly.png')
# the bubble of someone fast asleep, from small to full (8 frames of 20 x 20), growing down and to the right from 3, 5
def bubble(r):
    cx, cy = 3 + round(r * .7), 5 + round(r * .55)
    def at(x, y):
        d = math.hypot(x - cx, y - cy)
        if d > r + .3: return None
        if d > r - .7: return '#5a86dde0'
        return '#e4f0ff%02x' % int(60 + 70 * max(0, (x - cx + y - cy) / r))
    px = [[at(x, y) for x in range(20)] for y in range(20)]
    for dx, dy in ((-.6, -.3), (-.45, -.5), (-.25, -.62), (.5, .45)):
        if r > 3: px[round(cy + dy * r)][round(cx + dx * r)] = '#ffffff'
    return px
save(beside([bubble(r) for r in range(2, 10)]), f'{D}/cl-bubble.png')
# the cushion's puff, out of its neck to the left and up until it is gone (6 frames of 30 x 38), and what the terrace's third candle does as it drifts past
FIRE = {'a': '#ffb84a', 'b': '#ffe9a8', 'w': '#ffffff'}
FLARE = [[], [], [],
         ['....a.....', '...a...a..', '..aab.....', '..abba....', '.aabbba...', '.abbwba...', 'aabwwbba..', 'abbwwwba..', 'abwwwwbba.', 'abwwwwbba.', '.abwwwba..', '.aabbbaa..', '...aaa....'],
         ['....a.....', '......a...', '...aa.....', '...ab.....', '..aabba...', '..abbba.a.', '..abbbaa..', '.aabbbba..', '.abbwbbaa.', '.abbwwbba.', 'aabwwwbba.', 'abbwwwwbba', 'abbwwwwbba', 'abwwwwwbba',
          'abwwwwwbba', 'abbwwwwbba', '.abwwwwba.', '.aabwwbaa.', '..aabbaa..', '....aa....'],
         ['...a......', '..........', '....ab....', '...abba...', '..aabba...', '..abwbba..', '.abbwwba..', '.abwwwbba.', '.abwwwbba.', '.aabwwba..', '..aabba...', '....aa....']]
def puff(f):
    blobs = [((27, 28, 2.6),), ((24, 28, 4), (27, 26, 2.5)), ((19, 27, 5), (24, 25, 3.6), (22, 30, 3)), ((14, 25, 5.4), (20, 23, 4.2), (18, 28, 3.6)),
             ((9, 22, 5), (16, 19, 4), (13, 25, 3.4)), ((6, 18, 4), (12, 15, 3.2))][f]
    thin = (0, 0, .1, .3, .6, .85)[f]
    def at(x, y):
        k = max((1 - math.hypot(x - bx, y - by) / r, bx - x + by - y, r) for bx, by, r in blobs)
        if k[0] <= 0 or (BAYER[y % 4][x % 4] + .5) / 16 < thin - k[0] * .5: return None
        lean = k[1] / k[2]
        return GLOVE[4 if lean > .5 else 3 if lean > -.5 else 2] + 'd8'
    px = [[at(x, y) for x in range(30)] for y in range(38)]
    for y, row in enumerate(FLARE[f], 32 - len(FLARE[f])):
        for x, ch in enumerate(row, 9): px[y][x] = FIRE.get(ch, px[y][x])
    return px
save(beside([puff(f) for f in range(6)]), f'{D}/cl-puff.png')

# ---------------------------------------------------------------- ghost: the standing clown as one pale shape
stand = open(sys.argv[2]).read().split('\n#\n')
gh = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
for part in stand:
    for y, row in enumerate(part.split('\n')[:32]):
        for x, ch in enumerate(row):
            if ch not in '. ' and x < 32: gh.putpixel((x, y), rgb('#ffc8e6') + (255,))
gh.save(f'{D}/cl-ghost.png')

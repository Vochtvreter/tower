"""The timewarp's rift (docs/specs/time-magic.md): 96x54 art pixels in the game's palette, eight frames for each of four states (dormant, filling, ready, warping), saved as sprite sheets scaled x4 without smoothing.

Run: python3 scripts/rift-art/paint.py <out-folder>  (needs Pillow). Writes rift-<state>.png sheets and preview-<state>.png stills.
"""
import math, random, sys
from PIL import Image

W, H, F, S = 96, 54, 8, 4
CX, CY = 48, 24
def hx(h): return tuple(int(h[i:i+2], 16) for i in (1, 3, 5))
BG = [hx('#07060d'), hx('#0b0a14'), hx('#12101f')]
TEAL = [hx(c) for c in ('#071a1c', '#0d3236', '#12505a', '#1f9c88', '#3fe0c5', '#b5fff0')]
AMBER = [hx(c) for c in ('#5a3410', '#d98a2b', '#ffb84a', '#ffe9a8')]
STONE = [hx(c) for c in ('#141127', '#2a2550', '#3c3470', '#5b5580', '#7d76a6', '#b9b3d9')]
WHITE = hx('#f4efe1')
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
R_IN, R_OUT = 14.5, 22.0

STATES = {
    #           vortex level, speed, runes lit, rune colour, sand, core
    'dormant': dict(level=0.42, speed=1, lit=3, rune='teal', sand=3, core='dim', streaks=False),
    'filling': dict(level=0.72, speed=1, lit=8, rune='teal', sand=9, core='dim', streaks=False),
    'ready':   dict(level=0.9, speed=1, lit=12, rune='amber', sand=12, core='glow', streaks=False),
    'warping': dict(level=1.0, speed=3, lit=12, rune='white', sand=16, core='bright', streaks=True),
}

rnd = random.Random(11)
STARS = [(rnd.randrange(W), rnd.randrange(H), rnd.random()) for _ in range(46)]
BROKEN = 4  # the segment with a chip out of it

def dith(v, x, y, n):
    """v in 0..1 -> index 0..n-1 with ordered dithering."""
    t = (BAYER[y % 4][x % 4] + 0.5) / 16
    return max(0, min(n - 1, int(v * (n - 1) + t)))

def frame(st, f):
    p = STATES[st]
    im = Image.new('RGB', (W, H), BG[1])
    px = im.load()
    phase = 2 * math.pi * f / F * p['speed']
    # sky: a faint teal haze round the ring, stars
    for y in range(H):
        for x in range(W):
            dx, dy = x - CX, (y - CY) * 1.0
            r = math.hypot(dx, dy)
            haze = max(0.0, 1 - (r - R_OUT) / 26) * p['level'] * 0.55
            if r > R_OUT and haze > 0:
                i = dith(haze * 0.5, x, y, 3)
                px[x, y] = [BG[1], TEAL[0], TEAL[1]][i]
    for (sx, sy, b) in STARS:
        if math.hypot(sx - CX, sy - CY) > R_OUT + 2:
            tw = (b + f / F) % 1
            px[sx, sy] = STONE[4] if tw > 0.8 else STONE[2] if tw > 0.35 else STONE[1]
    # two broken pillars, lit teal on the side facing the rift
    for (x0, top_y, face) in ((5, 21, 1), (82, 17, -1)):
        for y in range(top_y, H):
            for i in range(9):
                x = x0 + i
                crack = (y == top_y and i in (0, 1, 6)) or (y == top_y + 1 and i == 0)
                if crack:
                    continue
                edge = i == (8 if face > 0 else 0)
                c = STONE[2] if i % 4 else STONE[1]
                if (y - top_y) % 7 == 0:
                    c = STONE[0]
                if edge:
                    c = TEAL[3] if p['level'] > 0.6 else TEAL[2]
                elif i == (7 if face > 0 else 1):
                    c = STONE[3]
                if y == top_y or (y == top_y + 1 and i == 2):
                    c = STONE[4]
                px[x, y] = c
    # the altar stone the rift floats over
    for y in range(48, 53):
        w = 14 - (y - 48) * 2
        for x in range(CX - w, CX + w):
            c = STONE[3] if y == 48 else STONE[2] if y < 51 else STONE[1]
            if y == 48 and abs(x - CX) < 10:
                c = TEAL[3] if p['level'] > 0.6 else TEAL[2]
            px[x, y] = c
    # the craving: specks of material drawn in from both sides
    MATC = ['#b9b3d9', '#8a5a2b', '#6fd36a', '#f2d7ff', '#ffd23f', '#3a4a52', '#ff6a8a', '#8ee8d8']
    for i in range(8 if p['sand'] > 3 else 4):
        side = -1 if i % 2 else 1
        t = ((f / F) + i / 8) % 1
        sx = CX + side * (46 - 22 * t)
        sy = CY + math.sin(t * math.pi * 1.5 + i) * (10 - 8 * t) + (i % 4 - 1.5) * 3 * (1 - t)
        x, y = int(sx), int(sy)
        if 0 <= x < W and 0 <= y < H and math.hypot(x - CX, y - CY) > R_OUT:
            px[x, y] = hx(MATC[i])
            tx = x + side
            if 0 <= tx < W:
                px[tx, y] = TEAL[2]
    # streaks flying outward while warping
    if p['streaks']:
        for k in range(14):
            a = k / 14 * 2 * math.pi + 0.3 * (k % 3)
            off = ((f / F) + k * 0.37) % 1
            for j in range(4):
                rr = R_OUT + 2 + off * 30 + j
                x, y = int(CX + math.cos(a) * rr * 1.6), int(CY + math.sin(a) * rr)
                if 0 <= x < W and 0 <= y < H:
                    px[x, y] = TEAL[5 - min(j, 2)] if j < 2 else TEAL[3]
    # the vortex
    for y in range(H):
        for x in range(W):
            dx, dy = x - CX + 0.5, y - CY + 0.5
            r = math.hypot(dx, dy)
            if r >= R_IN:
                continue
            th = math.atan2(dy, dx)
            s = math.sin(3 * th + 7 * math.log(r + 1.2) - phase)
            depth = 1 - r / R_IN
            v = (0.28 + 0.55 * (s * 0.5 + 0.5)) * (0.45 + 0.55 * (1 - depth) ** 0.6)
            v = v * p['level'] + depth ** 3 * 0.25
            px[x, y] = TEAL[dith(min(1, v), x, y, len(TEAL))]
    # sand drawn inward along the arms
    for i in range(p['sand']):
        t = ((f / F) * p['speed'] * 0.5 + i / max(1, p['sand'])) % 1
        rr = (R_IN - 1) * (1 - t) + 1
        a = i * 2.39996 + (1 - rr / R_IN) * 2.2 + phase / 3
        for tail in range(2 if p['speed'] > 1 else 1, -1, -1):
            ra = rr + tail * 1.3
            x, y = int(CX + math.cos(a - tail * 0.18) * ra), int(CY + math.sin(a - tail * 0.18) * ra)
            if 0 <= x < W and 0 <= y < H and math.hypot(x - CX, y - CY) < R_IN:
                px[x, y] = AMBER[3 - min(tail, 2)] if tail == 0 else AMBER[1]
    # the ring of stones: twelve bevelled blocks, one chipped
    seg = 2 * math.pi / 12
    for y in range(H):
        for x in range(W):
            dx, dy = x - CX + 0.5, y - CY + 0.5
            r = math.hypot(dx, dy)
            if not (R_IN <= r <= R_OUT):
                continue
            th = math.atan2(dy, dx) + math.pi / 2
            k = int((th % (2 * math.pi)) / seg)
            local = (th % seg) / seg
            if k == BROKEN and local > 0.5 and r > R_IN + 3.5:
                continue
            if local < 0.05 or local > 0.965:
                px[x, y] = STONE[0]
                continue
            band = (r - R_IN) / (R_OUT - R_IN)
            nx, ny = dx / r, dy / r
            lit = nx * -0.6 + ny * -0.8  # light from the upper left
            if band < 0.12:
                c = TEAL[4] if p['level'] > 0.6 else TEAL[3]
            elif band < 0.24:
                c = TEAL[2] if p['level'] > 0.6 else STONE[2]
            elif band > 0.9:
                c = STONE[5] if lit > 0.35 else STONE[1] if lit < -0.2 else STONE[3]
            elif local < 0.12 or band > 0.8:
                c = STONE[4] if lit > 0 else STONE[2]
            else:
                v = 0.5 + 0.4 * lit
                c = STONE[1 + dith(max(0, min(1, v)), x, y, 4)]
            px[x, y] = c
    # runes, one in each stone: a small notch like a clock's hour
    for k in range(12):
        a = (k + 0.5) * seg - math.pi / 2
        x, y = int(round(CX + math.cos(a) * 18.6 - 0.5)), int(round(CY + math.sin(a) * 18.6 - 0.5))
        lit = k < p['lit']
        if p['rune'] == 'white' and lit:
            col = WHITE if (k + f) % 4 == 0 else TEAL[5]
        elif p['rune'] == 'amber' and lit:
            col = AMBER[3] if (k + f) % 6 == 0 else AMBER[2]
        else:
            col = TEAL[4] if lit else STONE[0]
        shape = [(0, -1), (0, 0), (1, 0), (0, 1), (1, 1), (1, 2)] if k % 3 == 0 else [(0, -1), (0, 0), (0, 1), (1, 1)] if k % 3 == 1 else [(0, 0), (1, 0), (1, 1), (0, 2)]
        for (ox, oy) in shape:
            if 0 <= x + ox < W and 0 <= y + oy < H:
                px[x + ox, y + oy] = col
    # a clock hand: one stone shard sweeping the inner rim
    ha = 2 * math.pi * f / F - math.pi / 2
    for rr in (R_IN - 1.5, R_IN - 0.5):
        x, y = int(CX + math.cos(ha) * rr), int(CY + math.sin(ha) * rr)
        px[x, y] = STONE[5] if p['level'] < 0.8 else AMBER[3]
    # shards orbiting on a wide ellipse (four, so an eighth of a quarter turn loops)
    for k in range(4):
        a = k * math.pi / 2 + (math.pi / 2) * f / F + 0.4
        x, y = int(CX + math.cos(a) * 30), int(CY + math.sin(a) * 17)
        front = math.sin(a) > 0
        for (ox, oy, c) in [(0, 0, STONE[4]), (1, 0, STONE[3]), (0, 1, STONE[2]), (1, 1, STONE[1]), (-1, 1, STONE[2]), (1, -1, TEAL[3] if front else STONE[2])][: 6 if k % 2 == 0 else 4]:
            if 0 <= x + ox < W and 0 <= y + oy < H:
                px[x + ox, y + oy] = c
    # the hourglass at the heart, with its glow
    sand = {'dim': (AMBER[1], AMBER[2]), 'glow': (AMBER[2], AMBER[3]), 'bright': (AMBER[3], WHITE)}[p['core']]
    halo = {'dim': 3.2, 'glow': 6.0, 'bright': 7.0}[p['core']]
    for y in range(CY - 8, CY + 8):
        for x in range(CX - 8, CX + 8):
            d = math.hypot(x - CX + 0.5, y - CY + 0.5)
            if d < halo and (x + y + f) % 2 == 0:
                px[x, y] = AMBER[0] if d > halo - 1.5 else AMBER[1] if p['core'] != 'bright' else AMBER[2]
    glass = ["#######", "#.....#", ".#...#.", "..#.#..", "...#...", "..#.#..", ".#...#.", "#.....#", "#######"]
    gx, gy = CX - 4, CY - 5
    for j, row in enumerate(glass):
        for i, ch in enumerate(row):
            if ch == '#':
                px[gx + i, gy + j] = STONE[4] if j in (0, 8) else BG[0]
            elif row[:i].count('#') == 1 and row[i:].count('#') == 1:
                px[gx + i, gy + j] = BG[2]
    level = f % F
    top = [(1, 1), (2, 1), (3, 1), (4, 1), (5, 1), (2, 2), (3, 2), (4, 2), (3, 3)]
    bottom = [(1, 7), (2, 7), (3, 7), (4, 7), (5, 7), (2, 6), (3, 6), (4, 6), (3, 5)]
    for n, (i, j) in enumerate(top[: 9 - level]):
        px[gx + i, gy + j] = sand[0]
    for n, (i, j) in enumerate(bottom[: level + 1]):
        px[gx + i, gy + j] = sand[1] if n < 5 else sand[0]
    px[gx + 3, gy + 4] = sand[1] if f % 2 == 0 else sand[0]
    return im

out = sys.argv[1]
for st in STATES:
    sheet = Image.new('RGB', (W * F, H))
    for f in range(F):
        sheet.paste(frame(st, f), (W * f, 0))
    sheet.resize((W * F * S, H * S), Image.NEAREST).save(f'{out}/rift-{st}.png', optimize=True)
    frame(st, 0).resize((W * 6, H * 6), Image.NEAREST).save(f'{out}/preview-{st}.png')
print('ok')

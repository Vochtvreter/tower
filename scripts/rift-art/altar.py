"""The timewarp's setting (timewarp.py): an aetherial altar floating in the void, fading from darkness on the left, where the black hole hangs in the sky, to the light on the right, where the hourglass stands on the altar. A ring of floating rune stones behind the hourglass like a clock's face, two carved obelisks crowned with crystals, a three-tiered dais carved with glowing runes and trimmed in gold, with braziers of aether on its middle step and a gold circle inlaid under the hourglass, over a rock that floats in mist, stepping stones leading in from the dark, and drifting debris. Static: painted once under everything that moves.
"""
import math

from scene import W, H, GOLD, TEAL, dith, ramp, mix, hsh

STONE = ['#0d0b18', '#1b1832', '#2f2b52', '#4b4778', '#7b77aa', '#a9a5d6', '#cfcbee']
ROCK = ['#0d0b18', '#1b1832', '#2a2548', '#3d3766', '#55508a']
VOID = '#05040a'
# little rune glyphs, 3x3, carved in the stone and lit from inside
GLYPHS = [(0b010, 0b111, 0b010), (0b101, 0b010, 0b101), (0b111, 0b001, 0b011), (0b110, 0b010, 0b011),
          (0b011, 0b110, 0b010), (0b111, 0b101, 0b111), (0b100, 0b111, 0b001)]


def over(px, x, y, c, k):
    x, y = int(round(x)), int(round(y))
    if 0 <= x < W and 0 <= y < H:
        px.put(x, y, mix(px.get(x, y), c, max(0.0, min(1.0, k))))


def glyph(px, x, y, g, lit):
    for r in range(3):
        for c in range(3):
            if GLYPHS[g][r] >> (2 - c) & 1:
                px.put(x + c, y + r, lit)


def sky(px, lx, ly):
    """The void: near black, lifting toward the altar's light into violet and teal, in smooth bands; stars, and a few
    long ribbons of aether."""
    for y in range(H):
        for x in range(W):
            d = math.hypot((x - lx) / 1.4, (y - ly) / 1.0)
            v = max(0.0, 1 - d / 240) ** 1.6 * 0.9 + 0.08 * (y / H)
            px.put(x, y, ramp(['#05040a', '#0b0a18', '#13102a', '#1d1840', '#272257', '#2c3563', '#2a4a6a'], v, x, y))
    for i in range(420):                              # stars, more and brighter toward the light
        x, y = int(hsh(i, 11) * W), int(hsh(i, 12) * H)
        b = hsh(i, 13)
        if hsh(i, 14) < 0.25 + 0.6 * x / W:
            c = '#cfcbee' if b > 0.92 else '#7b77aa' if b > 0.6 else '#4b4778'
            px.put(x, y, c)
            if b > 0.97:
                for (ox, oy) in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    over(px, x + ox, y + oy, '#7b77aa', 0.6)
    for r in range(5):                                # ribbons of aether drifting across the void
        y0 = 22 + r * 23 + 10 * hsh(r, 3)
        for x in range(W):
            y = y0 + 7 * math.sin(x * 0.021 + r * 1.9) + 3 * math.sin(x * 0.07 + r)
            k = (0.5 + 0.5 * math.sin(x * 0.012 + r * 2.3)) * (x / W) ** 1.2
            for oy in range(-3, 4):
                a = k * (1 - abs(oy) / 4) * 0.16
                if a > 0.02 and dith(x, int(y + oy), 0.6):
                    over(px, x, y + oy, '#3fe0c5' if r % 2 else '#a65bff', a)


def halo(px, cx, cy, R):
    """A ring of rune stones behind the hourglass, floating apart like the hours on a clock's face, with a thin ring of
    gold inside and a tick between each pair."""
    for y in range(cy - R - 14, cy + R + 14):        # its faint light
        for x in range(cx - R - 14, cx + R + 14):
            d = abs(math.hypot(x - cx, y - cy) - R)
            if d < 12:
                k = math.ceil((1 - d / 12) * 3) / 3
                over(px, x, y, '#3fe0c5', 0.07 * k)
    for h in range(12):
        a0 = (h / 12) * 2 * math.pi + 0.06
        a1 = ((h + 1) / 12) * 2 * math.pi - 0.06
        for k in range(60):
            a = a0 + (a1 - a0) * k / 59
            for dr in range(-3, 4):
                r = R + dr
                x, y = cx + r * math.cos(a), cy + r * math.sin(a)
                lightside = math.cos(a - 0.6)              # lit from the upper right
                v = 0.45 + 0.25 * lightside - abs(dr) * 0.05
                c = ramp(STONE, v, int(x), int(y))
                if abs(dr) == 3:
                    c = STONE[5] if (dr < 0) == (lightside > 0) else STONE[1]
                px.put(x, y, c)
        am = (a0 + a1) / 2                            # a rune on each stone
        gx, gy = cx + R * math.cos(am) - 1, cy + R * math.sin(am) - 1
        glyph(px, int(gx), int(gy), h % len(GLYPHS), TEAL[5] if h % 3 else TEAL[6])
        ta = (h / 12) * 2 * math.pi                   # the tick in each gap
        for dr in (-6, -5):
            px.put(cx + (R + dr) * math.cos(ta), cy + (R + dr) * math.sin(ta), GOLD[4])
    for k in range(720):                              # the gold ring inside, dotted
        a = k / 720 * 2 * math.pi
        if (k // 6) % 3:
            px.put(cx + (R - 9) * math.cos(a), cy + (R - 9) * math.sin(a), GOLD[3] if math.cos(a - 0.6) > 0 else GOLD[1])


def obelisk(px, x0, base, top, lit):
    """A slender obelisk on a floating plinth: banded with gold, a panel of runes lit from inside running down its face,
    its capstone hanging over it with a crystal in a halo of light."""
    for y in range(top, base):
        t = (y - top) / (base - top)
        hw = 3 + int(t * 2.5)
        for x in range(x0 - hw, x0 + hw + 1):
            side = (x - x0) / (hw + 0.5)
            v = 0.42 + 0.24 * side * lit - 0.12 * t
            c = ramp(STONE, v, x, y)
            if (y - top) % 14 in (0, 1):
                c = (GOLD[4] if side * lit > 0.3 else GOLD[3] if side * lit > -0.3 else GOLD[1]) if (y - top) % 14 == 0 else STONE[1]
            elif abs(x - x0) == hw - 1 and (y - top) % 14 > 2:
                c = STONE[2] if side * lit < 0 else STONE[4]                 # the panel's sunken edge
            px.put(x, y, c)
        px.put(x0 + hw * lit, y, STONE[5])            # the edge toward the light
    for k in range((base - top) // 14):               # a rune in each panel
        glyph(px, x0 - 1, top + 14 * k + 6, (k + x0) % len(GLYPHS), TEAL[5] if k % 2 else TEAL[4])
    for (dx, dy) in [(0, -5), (-1, -4), (0, -4), (1, -4), (-2, -3), (-1, -3), (0, -3), (1, -3), (2, -3),
                     (-3, -2), (-2, -2), (-1, -2), (0, -2), (1, -2), (2, -2), (3, -2)]:
        px.put(x0 + dx, top + dy, ramp(STONE, 0.6 + 0.1 * dx * lit - 0.04 * (dy + 5), x0 + dx, top + dy))   # the capstone
    for (dx, dy, c) in [(0, -12, '#ffffff'), (0, -11, TEAL[6]), (-1, -10, TEAL[5]), (0, -10, TEAL[6]), (1, -10, TEAL[6]),
                        (-1, -9, TEAL[4]), (0, -9, TEAL[5]), (1, -9, TEAL[5]), (0, -8, TEAL[4])]:
        px.put(x0 + dx, top + dy, c)                  # the crystal
    for y in range(top - 20, top + 1):
        for x in range(x0 - 10, x0 + 11):
            d = math.hypot(x - x0, y - (top - 10)) / 10
            if d < 1:
                over(px, x, y, '#3fe0c5', 0.18 * math.ceil((1 - d) * 3) / 3)
    slab(px, x0, base + 1, 9, 2.5, 3, carve=False, lit=lit)


def brazier(px, x0, y0):
    """A brass bowl on three legs holding a crystal flame of aether, its light on the stone round it."""
    for y in range(y0 - 30, y0 + 8):
        for x in range(x0 - 18, x0 + 19):
            d = math.hypot(x - x0, (y - (y0 - 12)) * 1.2) / 18
            if d < 1:
                over(px, x, y, '#3fe0c5', 0.18 * math.ceil((1 - d) * 3) / 3)
    for dy in range(0, 5):                            # legs
        px.put(x0 - 3 + (dy > 2) * -1, y0 - dy, GOLD[3])
        px.put(x0 + 3 + (dy > 2), y0 - dy, GOLD[1])
        px.put(x0, y0 - dy, GOLD[2])
    for dx in range(-5, 6):                           # the bowl, wide at the rim
        px.put(x0 + dx, y0 - 8, GOLD[5] if dx < -2 else GOLD[4] if dx < 2 else GOLD[2])
        if abs(dx) < 5:
            px.put(x0 + dx, y0 - 7, GOLD[3] if dx < 1 else GOLD[1])
        if abs(dx) < 4:
            px.put(x0 + dx, y0 - 6, GOLD[2] if dx < 1 else GOLD[0])
        if abs(dx) < 2:
            px.put(x0 + dx, y0 - 5, GOLD[1])
    flame = [(0, -9, TEAL[4]), (-2, -9, TEAL[4]), (2, -9, TEAL[3]), (-1, -9, TEAL[5]), (1, -9, TEAL[5]),
             (-1, -10, TEAL[5]), (0, -10, TEAL[6]), (1, -10, TEAL[5]), (-2, -10, TEAL[4]), (0, -11, '#ffffff'),
             (-1, -11, TEAL[6]), (1, -11, TEAL[5]), (0, -12, TEAL[6]), (-1, -12, TEAL[5]), (0, -13, TEAL[6]),
             (1, -13, TEAL[4]), (0, -14, TEAL[5]), (-1, -15, TEAL[4]), (0, -16, TEAL[4])]
    for (dx, dy, c) in flame:
        px.put(x0 + dx, y0 + dy, c)


def inlay(px, cx, cy, rx, ry):
    """A gold circle inlaid in the altar's top, with runes between its two rings, under the hourglass."""
    for k in range(400):
        a = k / 400 * 2 * math.pi
        for r, c in ((1.0, GOLD[3]), (0.78, GOLD[2])):
            x, y = cx + rx * r * math.cos(a), cy + ry * r * math.sin(a)
            px.put(x, y, c if math.cos(a) > -0.4 else GOLD[1])
    for k in range(10):
        a = k / 10 * 2 * math.pi
        px.put(cx + rx * 0.89 * math.cos(a), cy + ry * 0.89 * math.sin(a), TEAL[5])


def slab(px, cx, ytop, rx, ry, h, carve=True, lit=1, seed=0):
    """A round slab of stone seen a little from above: its top face, its front face (carved with runes and trimmed in
    gold when carve is set), lit from the hourglass's side."""
    for x in range(int(cx - rx), int(cx + rx) + 1):
        u = (x - cx) / rx
        if abs(u) > 1:
            continue
        e = ry * math.sqrt(1 - u * u)
        for y in range(int(math.floor(ytop - e)), int(math.ceil(ytop + e)) + 1):
            v = 0.66 + 0.12 * u * lit + (hsh(x + seed, y) - 0.5) * 0.12
            c = ramp(STONE, v, x, y)
            if y >= ytop + e - 1:
                c = STONE[6] if u * lit > -0.3 else STONE[5]      # the lit lip
            px.put(x, y, c)
        y0 = int(math.ceil(ytop + e)) + 1
        for y in range(y0, y0 + h):
            t = (y - y0) / max(1, h - 1)
            v = 0.46 + 0.16 * u * lit - 0.18 * t + (hsh(x * 3 + seed, y) - 0.5) * 0.1
            c = ramp(STONE, v, x, y)
            if hsh(x + seed * 7, y * 5) > 0.95:
                c = STONE[1]                          # a crack
            if carve and (y == y0 or y == y0 + h - 1):
                c = GOLD[3] if u * lit > 0 else GOLD[2] if u * lit > -0.5 else GOLD[1]
            px.put(x, y, c)
        px.put(x, y0 + h, STONE[0])
    if carve and h >= 5:
        y0 = ytop + ry
        n = int(rx * 2 // 8)
        for i in range(n):                            # runes round the front, glowing
            u = -0.85 + 1.7 * (i + 0.5) / n
            x = cx + u * rx
            e = ry * math.sqrt(max(0.0, 1 - u * u))
            gy = int(math.ceil(ytop + e)) + 1 + (h - 3) // 2
            glyph(px, int(x) - 1, gy, (i + seed) % len(GLYPHS), TEAL[5] if u * lit > -0.4 else TEAL[4])


def island(px, cx, ytop, rx):
    """The rock the altar floats on: a craggy underside narrowing into the mist, with crystals hanging from it."""
    for x in range(cx - rx, cx + rx + 1):
        u = (x - cx) / rx
        depth = (1 - u * u) ** 0.8 * 22 + 4 * (hsh(x // 3, 5) - 0.5)
        for y in range(ytop, int(ytop + depth)):
            t = (y - ytop) / max(1, depth)
            v = 0.6 - 0.5 * t + 0.15 * u + (hsh(x, y * 3) - 0.5) * 0.2
            px.put(x, y, ramp(ROCK, v, x, y))
    for x in range(cx - rx, cx + rx + 1):             # the aether's teal light along its underside
        u = (x - cx) / rx
        depth = (1 - u * u) ** 0.8 * 22 + 4 * (hsh(x // 3, 5) - 0.5)
        px.put(x, ytop + depth - 1, '#1f6f7a' if hsh(x, 9) > 0.3 else '#3fe0c5')
    for i in range(9):                                # crystals hanging from the rock
        x = cx - rx * 0.8 + rx * 1.6 * hsh(i, 21)
        u = (x - cx) / rx
        y = ytop + (1 - u * u) ** 0.8 * 22 - 3
        n = 3 + int(5 * hsh(i, 22))
        for k in range(n):
            px.put(x, y + k, TEAL[5] if k < n - 1 else TEAL[6])
            if k < n - 2:
                px.put(x + 1, y + k, TEAL[3])


def stepping(px, lit):
    """Stones leading in from the dark, rising toward the altar."""
    for i, (x, y, r) in enumerate([(60, 196, 9), (92, 192, 11), (124, 188, 12), (154, 185, 13)]):
        y += H - 200                                  # the tall scene's foot is lower
        slab(px, x, y, r, 2.5, 4, carve=False, lit=lit, seed=i * 13)
        for k in range(3):                            # their crumbling undersides
            px.put(x - 2 + k * 2, y + 8 + k % 2, ROCK[2])


def debris(px, lx, ly):
    """Chunks of stone drifting round the altar, lit on the side toward the hourglass."""
    for i in range(16):
        x = 150 + 205 * hsh(i, 31)
        y = 30 + (H - 50) * hsh(i, 32)
        if abs(x - lx) < 50 and ly - 110 < y < ly + 25:
            continue                                  # keep clear of the hourglass and the altar
        s = 1 + int(3 * hsh(i, 33))
        for dy in range(-s, s + 1):
            for dx in range(-s - 1, s + 2):
                if abs(dx) + abs(dy) * 1.3 <= s + 0.5:
                    side = 1 if x < lx else -1
                    v = 0.4 + 0.2 * (dx * side) / (s + 1) - 0.1 * dy / (s + 1)
                    px.put(x + dx, y + dy, ramp(STONE, v, int(x + dx), int(y + dy)))
        px.put(x + (s + 1) * (1 if x < lx else -1), y, '#3fe0c5' if hsh(i, 34) > 0.5 else STONE[5])


def mist(px):
    """Aether mist under the altar, thicker toward the light."""
    for y in range(H - 50, H):
        for x in range(W):
            k = ((y - (H - 50)) / 50) ** 1.4 * (0.25 + 0.75 * (x / W) ** 1.3)
            wave = 0.5 + 0.5 * math.sin(x * 0.05 + y * 0.3 + math.sin(x * 0.013) * 3)
            v = k * (0.6 + 0.4 * wave)
            if v > 0.05:
                band = math.ceil(v * 4) / 4
                over(px, x, y, "#2a4a6a" if band < 0.75 else "#3a6a7a", 0.32 * band)


def darkness(px):
    """The fade from the dark on the left to the light on the right."""
    for y in range(H):
        for x in range(W):
            t = max(0.0, 1 - x / 230)
            k = t * t * (3 - 2 * t) * 0.85
            if k > 0.02:
                px.put(x, y, mix(px.get(x, y), VOID, k))


def paint(px, hx, hb):
    """The whole setting into px, for an hourglass centred on hx whose foot stands on the altar's top at hb."""
    sky(px, hx, hb - 30)
    halo(px, hx, hb - 50, 58)
    debris(px, hx, hb)
    obelisk(px, hx - 78, hb + 24, hb - 92, 1)
    obelisk(px, hx + 80, hb + 26, hb - 86, -1)
    island(px, hx, hb + 27, 56)
    slab(px, hx, hb + 20, 64, 8, 7, lit=1, seed=3)
    slab(px, hx, hb + 10, 48, 6, 7, lit=1, seed=7)
    brazier(px, hx - 40, hb + 12)
    brazier(px, hx + 40, hb + 12)
    slab(px, hx, hb + 1, 33, 4, 6, lit=1, seed=11)
    inlay(px, hx, hb + 1, 30, 3.4)
    stepping(px, 1)
    mist(px)
    darkness(px)

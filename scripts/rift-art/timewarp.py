"""The timewarp as chosen from siphon.py's designs (Siphon): a big, tilted black hole close in the sky, ringed by the even glow of its event horizon, a funnel of particles drawn off the underside of its disk and falling into an ornate hourglass shaped like the owner's reference whose energy has weight: it pools, drains, falls faster as it drops and splashes. Over the meditation terrace (scene.py) with a cool glow along the horizon. Four states (dormant, filling, ready, warping), twelve frames each, 192x152 art pixels at 4x for the moving part.

Run: python3 scripts/rift-art/timewarp.py <out-folder>  (needs Pillow). Writes timewarp-<state>.png sheets, timewarp-bg.png (the still scene, 1420x800) and timewarp-<state>-still.png.
"""
import math, os, sys
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import scene as sc
from scene import Px, W, H, S, CX, MER_TOP, TEAL, GOLD, dith, ramp, mix, hsh, rgb
from siphon import DISK, NEBULA, PILE, MOTES, nebula_at

F = 12
RX, RY, RW, RH = 10, 0, 192, 152     # the part that moves; the rest of the scene is a still
BX, BY, BR, BA, BT, ROT = 70, 36, 12, 52, 0.26, math.radians(-14)   # the black hole: centre, horizon, disk radius, tilt of the disk, its turn in the frame
GLASS_H, GLASS_W = 78, 15        # glass about 0.45 as wide as it is tall, as in the owner's reference
STATES = {
    #          how bright the hole burns, motes in the ribbon, its speed, the bulbs' fill, the energy's colour
    'dormant': dict(bright=0.55, motes=36, speed=1, top=0.3, low=0.2, hue='teal', stream=0.5),
    'filling': dict(bright=1.0, motes=140, speed=1, top=0.7, low=0.6, hue='teal', stream=1.0),
    'ready':   dict(bright=0.9, motes=0, speed=1, top=0.15, low=1.0, hue='amber', stream=0.0),
    'warping': dict(bright=1.25, motes=190, speed=2, top=0.85, low=0.35, hue='white', stream=1.4),
}


def rot(dx, dy):
    c, s = math.cos(-ROT), math.sin(-ROT)
    return dx * c - dy * s, dx * s + dy * c


def unrot(x, y):
    c, s = math.cos(ROT), math.sin(ROT)
    return x * c - y * s, x * s + y * c


def cool_sky(px):
    """An even glow along the horizon: smooth bands of cool light rising from behind the ridge, dithered only where one band meets the next."""
    bands = [(0.0, None), (0.12, '#1b2f5a'), (0.24, '#1d4a6a'), (0.36, '#1f6f7a')]
    for y in range(40, 152):
        t = max(0.0, (y - 40) / 108) ** 2.2
        for x in range(W):
            v = t * 3
            i = int(v)
            if i < 3 and dith(x, y, v - i):
                i += 1
            if i:
                k, c = bands[min(3, i)]
                px.put(x, y, mix(px.get(x, y), c, k))


def bands(px, x, y, t, colours, alpha, steps=6):
    """Light in even bands: t (0..1) is cut into steps, each a ring of its own, with no dither inside a ring."""
    if t <= 0:
        return
    k = math.ceil(min(1.0, t) * steps) / steps
    c = colours[min(len(colours) - 1, int(k * (len(colours) - 1) + 0.5))]
    px.put(x, y, mix(px.get(x, y), c, alpha * k))


def blackhole(px, f, st):
    """A black hole turned a little in the frame and close: the even glow of its event horizon in rings, the hole, a hard
    photon ring, the disk crossing in front of the hole with the side turning toward us brighter, and the far side of the
    disk bent up over the top of the hole and (thinner) under it."""
    bright = st['bright']
    b = BA * BT
    spin = 2 * math.pi * f / F * st['speed']
    halo = ['#3d1a5c', '#7a2450', '#c9452e', '#ff8a2a', '#ffb84a', '#ffe9a8']
    for y in range(BY - 44, BY + 40):
        for x in range(BX - BA - 6, BX + BA + 7):
            dx, dy = x - BX + 0.5, y - BY + 0.5
            r = math.hypot(dx, dy)
            if r >= BR:
                bands(px, x, y, max(0.0, 1 - (r - BR) / (BR * 2.6)) ** 1.8 * bright, halo, 0.6, 7)
    inner = BR * 1.25
    for y in range(BY - 40, BY + 36):
        for x in range(BX - BA - 3, BX + BA + 4):
            dx, dy = x - BX + 0.5, y - BY + 0.5
            r = math.hypot(dx, dy)
            u, v = rot(dx, dy)                       # in the disk's own frame
            rd = math.hypot(u / BA, v / b) * BA
            phi = math.atan2(v / b, u / BA)
            on_disk = inner <= rd <= BA
            dopp = 1 + 0.45 * (-u / BA)              # the side turning toward us is brighter
            def disk(k=1.0):
                t = 1 - (rd - inner) / (BA - inner)
                streak = 0.5 + 0.5 * math.sin(phi * 4 + rd * 0.55 - spin * 2)
                fine = 0.5 + 0.5 * math.sin(phi * 9 - rd * 1.3 - spin * 3)
                lane = 0.5 + 0.5 * math.sin(rd * 1.1)          # dark lanes between rings, as in the reference
                clump = hsh(int(phi * 8 + spin * 1.3) & 63, int(rd / 3))
                val = (t ** 0.6) * (0.45 + 0.2 * streak + 0.12 * fine + 0.18 * lane + 0.1 * clump) * dopp * bright * k
                if rd > BA - 4 and not dith(x, y, (BA - rd) / 4):
                    return None                       # its outer edge frays into the sky
                return ramp(DISK, val, x, y)
            if v >= 0 and on_disk:
                c = disk()
                if c:
                    px.put(x, y, c)
                continue
            if r < BR:
                px.put(x, y, '#000000')
            elif r < BR + 1.4:
                ang = math.atan2(dy, dx)
                px.put(x, y, '#ffffff' if (dopp > 0.95 or (int(ang * 7) + f) % 5) else DISK[6])   # the photon ring, even all round
            elif r < BR + 2:
                px.put(x, y, DISK[6])
            elif r < BR * 2.0:
                t = 1 - (r - BR - 2) / (BR * 1.0 - 2)
                if v < 0:                             # the far disk bent over the top, a broad bright arch
                    if dith(x, y, min(1.0, t * 1.8)):
                        px.put(x, y, ramp(DISK, (0.35 + 0.65 * t) * dopp * bright, x, y))
                    elif on_disk:
                        c = disk(0.7)
                        if c:
                            px.put(x, y, c)
                elif r < BR + 3.5:                    # and a thin image of it underneath
                    px.put(x, y, ramp(DISK, 0.75 * dopp * bright, x, y))
            elif on_disk:
                c = disk(0.75)
                if c:
                    px.put(x, y, c)


def bez(p, t):
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = p
    m = 1 - t
    return (m ** 3 * x0 + 3 * m * m * t * x1 + 3 * m * t * t * x2 + t ** 3 * x3,
            m ** 3 * y0 + 3 * m * m * t * y1 + 3 * m * t * t * y2 + t ** 3 * y3)


def siphon(px, f, st, mouth):
    """Motes drawn off the underside of the disk all along its near edge: a funnel of them twisting down, slow where they
    leave the disk and faster and faster as they fall, narrowing into the hourglass's open crown."""
    n = st['motes']
    if not n:
        return
    pal = MOTES if st['hue'] != 'white' else ['#ffffff', '#b8fff0', '#3fe0c5', '#ffe9a8']
    spin = 2 * math.pi * f / F * st['speed']
    def start(s):
        u = BA * (-0.15 + 0.95 * s)                   # along the near edge, from under the hole to the right tip
        v = BT * math.sqrt(max(0.0, BA * BA - u * u)) * 0.85
        dx, dy = unrot(u, v)
        return BX + dx, BY + dy
    def at(s, t, ph):
        sx, sy = start(s)
        p = ((sx, sy), (sx + 6, sy + 10), (mouth[0] + (sx - mouth[0]) * 0.25, mouth[1] - 14), mouth)
        x, y = bez(p, t)
        w = 5 * (1 - t) ** 1.2                        # each strand twists round its own line, less as the funnel narrows
        return x + w * math.sin(t * 3 * math.pi + ph - spin), y
    # a faint veil where the funnel runs
    for k in range(24):
        s = k / 23
        for j in range(60):
            t = j / 60
            x, y = at(s, t, k)
            if dith(int(x), int(y), 0.5):
                px.put(x, y, mix(px.get(int(x) % W, int(y) % H), '#ffb84a' if t < 0.35 else '#3fe0c5', 0.16 * st['stream'] * (0.5 + t)))
    for i in range(n):
        s = hsh(i, 1)
        t0 = ((f / F) * st['speed'] + hsh(i, 2)) % 1
        t = t0 ** 1.5                                 # gravity: slow off the disk, fast into the glass
        ph = hsh(i, 3) * 2 * math.pi
        x, y = at(s, t, ph)
        c = pal[i % len(pal)]
        px.put(x, y, c)
        if t > 0.45:                                  # falling fast: a streak behind it
            for k in (1, 2, 3):
                x2, y2 = at(s, max(0, t - 0.03 * k), ph)
                px.put(x2, y2, mix(c, px.get(int(x2) % W, int(y2) % H), 0.3 * k))
        elif i % 3 == 1:
            px.put(x + 1, y, c)
    # a few motes still circling the hole before they are torn away
    for i in range(n // 5):
        th = -((f / F) * st['speed'] + i / (n // 5)) * 2 * math.pi
        rr = BA * (0.55 + 0.4 * hsh(i, 3))
        u, v = rr * math.cos(th), rr * math.sin(th) * BT
        if v < 0 and abs(u) < BR * 2:
            continue                                  # behind the hole
        dx, dy = unrot(u, v)
        px.put(BX + dx, BY + dy, pal[i % len(pal)])


def profile(u):
    """A bulb's half-width from the neck (0) to its end (1), as in the reference: a long, curving taper into the neck,
    widest two thirds of the way out, then rounding off to the cap."""
    if u < 0.66:
        return math.sin(math.pi / 2 * u / 0.66) ** 1.6
    k = (u - 0.66) / 0.34
    return math.sqrt(1 - 0.62 * k * k)


def hourglass(px, f, st):
    """A slender hourglass of brass and glass. A stepped base on clawed feet, a cap with an open crown that takes in the
    siphon, a lit gem on a spire, three twisted posts with beads and scrolls, a waist collar and a tilted ring of brass
    round the waist. Inside, time with weight: it pools at the foot of the upper bulb and dips where it drains, falls
    faster as it drops (the motes spread out), and splashes back in arcs off the heap below."""
    cx, base = CX, MER_TOP - 1
    hue = st['hue']
    lo_ramp = {'teal': PILE, 'amber': ['#8a5a1c', '#c98a2b', '#ffb84a', '#ffd27a', '#ffe9a8', '#ffffff'],
               'white': ['#1f6f7a', '#3fe0c5', '#b8fff0', '#ffffff']}[hue]
    light = {'teal': '#3fe0c5', 'amber': '#ffb84a', 'white': '#b8fff0'}[hue]
    gem = {'teal': TEAL[6], 'amber': GOLD[5], 'white': '#ffffff'}[hue]
    top = base - GLASS_H
    cap = 5
    g0, g1 = top + cap + 1, base - cap - 1           # the glass runs between the caps
    neck = (g0 + g1) // 2
    rows = {}
    for y in range(g0, g1 + 1):
        u = (neck - y) / (neck - g0) if y <= neck else (y - neck) / (g1 - neck)
        rows[y] = 0.9 + (GLASS_W - 0.9) * profile(min(1.0, u))
    PW = GLASS_W + 3                                  # where the posts stand
    # its light on the air and the stone, in even rings
    for y in range(top - 10, base + 3):
        for x in range(cx - 48, cx + 49):
            d = math.hypot((x - cx) / 1.25, (y - (neck + g1) / 2) / 1.1)
            bands(px, x, y, max(0.0, 1 - d / 38) ** 1.6 * (0.5 + 0.5 * st['low']), [light], 0.22, 4)
    # the ring round the waist, its back half first
    def ring(front):
        for k in range(120):
            a = k / 120 * 2 * math.pi
            x, y = cx + 10 * math.cos(a), neck + 2.6 * math.sin(a) - 1.5 * math.cos(a)
            if (math.sin(a) > 0) == front:
                px.put(x, y, GOLD[4] if math.cos(a) < -0.3 else GOLD[3] if math.cos(a) < 0.4 else GOLD[1])
        for k in range(6):                            # runes riding the ring
            a = k / 6 * 2 * math.pi + 2 * math.pi * f / F * 0.5 * st['speed'] / 3
            if (math.sin(a) > 0) == front:
                px.put(cx + 10 * math.cos(a), neck + 2.6 * math.sin(a) - 1.5 * math.cos(a), gem)
    ring(False)
    upper = [y for y in rows if y < neck]
    lower = [y for y in rows if y > neck]
    surf = neck - 1 - int(st['top'] * len(upper))   # the upper energy's surface
    heap = g1 - int(st['low'] * len(lower))          # the heap's top
    for y, hw in rows.items():
        wi = max(1, int(round(hw)))
        for x in range(cx - wi, cx + wi + 1):
            dxn = abs(x - cx)
            if dxn == wi:
                px.put(x, y, '#e8f6ff' if x < cx else '#5a86dd')
                continue
            if y < neck:
                dip = (1 - dxn / (wi + 0.5)) * 3      # the surface sinks where it drains
                if y >= surf + dip:
                    depth = (y - surf) / max(1, neck - surf)
                    v = 0.22 + nebula_at(x, y, f) * 0.35 + depth ** 1.2 * 0.5      # denser and brighter as it settles
                    c = ramp({'teal': NEBULA, 'amber': ['#3d2f6e', '#8a5a1c', '#ffb84a', '#ffe9a8'],
                              'white': ['#1b1740', '#1f6f7a', '#3fe0c5', '#b8fff0', '#ffffff']}[hue], v, x, y)
                    if hsh(x * 5 + f, y * 3) > 0.95:
                        c = '#ffffff'
                    px.put(x, y, c)
                    continue
            elif y >= heap + (dxn * 0.7) ** 1.3 * 0.7:   # the heap, a mound with a meniscus
                k = (y - heap) / max(1, g1 - heap)
                v = 0.95 - 0.5 * k - 0.25 * dxn / (wi + 1) + (hsh(x, y + f * 5) - 0.5) * 0.25
                c = ramp(lo_ramp, v, x, y)
                if hsh(x * 3 + f, y) > 0.95:
                    c = '#ffffff'
                px.put(x, y, c)
                continue
            px.put(x, y, mix(px.get(x, y), '#5a86dd', 0.12))   # the glass
        if wi >= 3:
            px.put(cx - wi + 1, y, mix(px.get(cx - wi + 1, y), '#ffffff', 0.5 if (y // 3) % 2 else 0.25))   # a long glint
    # the falling thread: motes spread wider as they fall faster
    if st['low'] < 1:
        span = heap - neck
        for k in range(7):
            t = ((f / F) * st['speed'] + k / 7) % 1
            y = neck + 1 + span * t * t
            px.put(cx, y, '#ffffff' if k % 2 else lo_ramp[-2])
            if t > 0.4:
                px.put(cx, y - 1, lo_ramp[-3])
        for k in range(6):                            # splashes thrown up off the heap, falling back in arcs
            t = ((f / F) * st['speed'] + k / 6 + 0.08) % 1
            vx = (0.8 + (k % 3) * 0.6) * (1 if k % 2 else -1)
            x = cx + vx * t * 3
            y = heap - 1 - (4 * t - 4 * t * t) * 1.8
            if abs(x - cx) < rows.get(int(y), 1) - 0.5:
                px.put(x, y, lo_ramp[-1] if k % 3 else light)
    # the frame
    def brass(y, x0, x1, l=0.75):
        for x in range(x0, x1 + 1):
            px.put(x, y, ramp(GOLD[:6], l - abs(x - cx) / 45 + (0.12 if x < cx else 0), x, y))
    for i, (wd, l) in enumerate([(PW + 4, 0.5), (PW + 3, 0.85), (PW + 2, 0.6), (PW + 1, 0.9), (PW - 1, 0.55)]):
        brass(base - i, cx - wd, cx + wd, l)          # the stepped base
        brass(top + i, cx - wd, cx + wd, l + 0.05)    # and cap
    for side in (-1, 1):                              # clawed feet
        for (ox, oy) in [(0, 1), (1, 1), (-1, 1), (0, 0)]:
            px.put(cx + side * (PW + 3) + ox, base + oy, GOLD[2] if ox * side > 0 else GOLD[4])
    for x in range(cx - PW - 1, cx + PW + 2, 3):     # runes set in the base and cap
        px.put(x, base - 1, gem)
        px.put(x, top + 1, gem)
    # the open crown on the cap that takes in the siphon
    for side in (-1, 1):
        for (ox, oy) in [(3, -1), (4, -1), (4, -2), (5, -2), (5, -3), (6, -3), (6, -4)]:
            px.put(cx + side * ox, top + oy, GOLD[4] if side < 0 else GOLD[2])
    for x in range(cx - 2, cx + 3):
        px.put(x, top, '#12101f' if abs(x - cx) < 2 else GOLD[1])
    # the posts: twisted, beaded, with scrolls under the cap and over the base; the middle one stands behind the glass
    for side in (-1, 1):
        x0 = cx + side * PW
        for y in range(top + cap, base - cap + 1):
            twist = (y + (side > 0) * 2) % 4
            px.put(x0, y, GOLD[5] if twist == 0 else GOLD[3] if twist == 1 else GOLD[2] if side < 0 else GOLD[1])
            if (y - top) % 10 == 5 and abs(y - neck) > 3:
                for ox in (-1, 0, 1):
                    px.put(x0 + ox, y, GOLD[4] if ox * side <= 0 else GOLD[2])   # beads
                px.put(x0, y - 1, GOLD[4])
                px.put(x0, y + 1, GOLD[2])
        for (ox, oy) in [(1, 0), (2, 0), (2, 1), (1, 2), (3, 0)]:   # scrolls curling in
            px.put(x0 - side * ox, top + cap + oy, GOLD[3])
            px.put(x0 - side * ox, base - cap - oy, GOLD[3])
        for (ox, oy) in [(1, -1), (2, -1), (2, 0), (1, 1), (2, 1)]: # curls out at the waist
            px.put(x0 + side * ox, neck + oy, GOLD[3] if oy else GOLD[4])
    # the collar at the waist
    for x in range(cx - 2, cx + 3):
        px.put(x, neck, GOLD[4] if x < cx else GOLD[2])
        px.put(x, neck - 1, GOLD[2] if abs(x - cx) == 2 else None)
        px.put(x, neck + 1, GOLD[2] if abs(x - cx) == 2 else None)
    ring(True)
    # the spire and its lit gem, with a small even halo
    for y in range(top - 18, top - 4):
        for x in range(cx - 6, cx + 7):
            d = math.hypot(x - cx, y - (top - 11))
            bands(px, x, y, max(0.0, 1 - d / 4.5) ** 1.3, [light], 0.3, 2)
    for (ox, oy, c) in [(0, -5, GOLD[4]), (0, -6, GOLD[3]), (0, -7, GOLD[4]), (-1, -8, GOLD[2]), (1, -8, GOLD[2]),
                        (0, -9, gem), (-1, -10, gem), (1, -10, gem), (0, -10, '#ffffff'), (0, -11, gem),
                        (-1, -12, GOLD[2]), (1, -12, GOLD[2]), (0, -13, GOLD[4]), (0, -14, GOLD[5]), (0, -15, '#ffffff')]:
        px.put(cx + ox, top + oy, c)
    return top


def paint(state, f, bg):
    st = STATES[state]
    px = Px()
    px.c = [row[:] for row in bg.c]
    blackhole(px, f, st)
    img = Image.new('RGBA', (W, H))
    data = img.load()
    for y in range(H):
        for x in range(W):
            data[x, y] = rgb(px.c[y][x]) + (255,)
    img.alpha_composite(sc.fore)
    data = img.load()
    top = Px()
    top.c = [['#%02x%02x%02x' % data[x, y][:3] for x in range(W)] for y in range(H)]
    sc.flames(top)
    gtop = hourglass(top, f, st)
    siphon(top, f, st, (CX, gtop))
    for y in range(H):
        for x in range(W):
            data[x, y] = rgb(top.c[y][x]) + (255,)
    return img


def main(out):
    bg = Px()
    sc.background(bg, BX, BY, BA + 8)
    cool_sky(bg)
    paint('filling', 0, bg).resize((W * S, H * S), Image.NEAREST).save(f'{out}/timewarp-bg.png', optimize=True)
    for st in STATES:
        sheet = Image.new('RGBA', (RW * F, RH))
        for f in range(F):
            im = paint(st, f, bg)
            sheet.paste(im.crop((RX, RY, RX + RW, RY + RH)), (RW * f, 0))
            if f == 0:
                im.crop((RX, RY, RX + RW, RY + RH)).resize((RW * 4, RH * 4), Image.NEAREST).save(f'{out}/timewarp-{st}-still.png')
        sheet.resize((RW * F * S, RH * S), Image.NEAREST).save(f'{out}/timewarp-{st}.png', optimize=True)
        print(st, 'ok')


if __name__ == '__main__':
    main(sys.argv[1])

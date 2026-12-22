"""The timewarp as chosen from siphon.py's designs (Siphon), with depth: a big black hole far off in the sky to the left, tilted and hazed by the distance, ringed by the even glow of its event horizon; a stream of particles drawn off its disk that snakes across the sky in a rolling sine wave and grows as it comes nearer, to fall into an ornate hourglass standing close on the right, on an aetherial altar (altar.py), shaped like the owner's reference, whose energy has weight: it pools, drains, falls faster as it drops and splashes. When a warp is ready the stream stops and the power turns gently in the lower bulb; while warping the hole is cut off and the power spirals up out of the glass in a widening column and comes apart into wisps and motes drifting across the scene. The scene fades from darkness on the left to the altar's light on the right. Four states (dormant, filling, ready, warping), twelve frames each, the whole 355x200 scene at 4x.

Run: python3 scripts/rift-art/timewarp.py <out-folder> [src/ui/timewarp]  (needs Pillow; with RIFT_TALL=1 and src/ui/timewarp/tall for the tall scene). Writes timewarp-<state>.png (the frames in a column), timewarp-bg.png (a still, 1420x800) and timewarp-<state>-still.png for the design canvas; with the second folder, also <state>.webp at the art's own size for the game.
"""
import math, os, sys
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import scene
# RIFT_TALL=1 paints the tall scene: 355x266, the sky higher over the altar and the black hole further up it, for a page
# nearer 4:3 (a tablet on its side), where the wide scene would lose its sides or leave an empty band
TALL = 66 if os.environ.get('RIFT_TALL') else 0
scene.H += TALL                      # before altar reads it; Px sizes itself from it
import altar
from scene import Px, W, H, S, TEAL, GOLD, dith, ramp, mix, hsh, rgb
from siphon import DISK, NEBULA, PILE, MOTES, nebula_at

F = 12
BX, BY, BR, BA, BT, ROT = 96, 52 + TALL // 3, 11, 50, 0.24, math.radians(-12)   # the black hole: centre, horizon, disk radius, tilt of the disk, its turn in the frame
HAZE = 0.32                          # how much of the sky lies between us and the black hole
HX, HB, HH, HW = 236, 150 + TALL, 98, 20   # the hourglass: centre, foot, height, the glass's half-width (about 0.45 as wide as tall, as in the reference)
STATES = {
    #          how bright the hole burns, motes in the stream, its speed, the bulbs' fill, the energy's colour; link: the stream
    #          joins the hole to the glass; swirl: the power spins gently in the lower bulb ('low') or hard in both ('all');
    #          warp: it pours out over the whole scene
    'dormant': dict(bright=0.55, motes=36, speed=1, top=0.3, low=0.2, hue='teal', stream=0.5, link=True, swirl=False, warp=False),
    'filling': dict(bright=1.0, motes=140, speed=1, top=0.7, low=0.6, hue='teal', stream=1.0, link=True, swirl=False, warp=False),
    'ready':   dict(bright=0.8, motes=0, speed=1, top=0.0, low=1.0, hue='amber', stream=0.0, link=False, swirl='low', warp=False),
    'warping': dict(bright=0.6, motes=0, speed=1, top=0.0, low=0.8, hue='white', stream=0.0, link=False, swirl='low', warp=True),
}


def rot(dx, dy):
    c, s = math.cos(-ROT), math.sin(-ROT)
    return dx * c - dy * s, dx * s + dy * c


def unrot(x, y):
    c, s = math.cos(ROT), math.sin(ROT)
    return x * c - y * s, x * s + y * c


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


# the stream's colours from the disk to the glass: the disk's fire cooling through rose and violet into the hourglass's
# own time-blue and teal, so it arrives already the colour of what the glass holds
WAVES = 2.5                          # the stream's sine: whole waves along it, from the disk to the crown
SWIRL = {'amber': ['#3d1a5c', '#8a5a1c', '#c98a2b', '#ffb84a', '#ffd27a', '#ffe9a8', '#ffffff'],
         'white': ['#1b1740', '#2c2360', '#1f6f7a', '#1f9c88', '#3fe0c5', '#b8fff0', '#ffffff'],
         'teal': NEBULA}
STREAM = {'teal': ['#ff8a2a', '#ffb84a', '#ff6a8a', '#a65bff', '#5a86dd', '#3fe0c5', '#b8fff0'],
          'white': ['#ffb84a', '#ffe9a8', '#d8b8ff', '#b8fff0', '#ffffff', '#ffffff', '#ffffff']}


def stream_colour(hue, t, x, y):
    return ramp(STREAM['white' if hue == 'white' else 'teal'], t, x, y)


def siphon(px, f, st, mouth):
    """A river of time drawn off the disk's near edge and carried across the sky to the hourglass. It starts far off,
    thin and dim through the haze, and grows wider and brighter as it comes nearer: a bright core, three strands twisting
    round it, a soft glow in even bands and motes riding it, its colour cooling from the disk's fire to the glass's teal.
    Over the crown it winds into a whirlpool, tighter and faster, and pours in (the hourglass carries it on inside)."""
    n = st['motes']
    if not n:
        return
    hue = st['hue']
    spin = 2 * math.pi * f / F * st['speed']
    mx, my = mouth
    sx, sy = unrot(BA * 0.85, BT * BA * 0.45)
    sx, sy = BX + sx, BY + sy
    path = ((sx, sy), (sx + 62, sy - 16), (mx + 14, my - 62), (mx, my))
    def centre(t):
        """The stream's line: the arc from the disk to the crown, swung to and fro in a sine wave that rolls along it toward
        the glass (one wavelength a loop of the frames). The swing grows as the stream comes nearer and dies away before
        the crown, so it leaves the disk and drops into the glass cleanly."""
        x, y = bez(path, t)
        x2, y2 = bez(path, min(1.0, t + 0.002))
        if t >= 0.998:
            x2, y2 = x, y + 1
        nx, ny = -(y2 - y), x2 - x
        ln = math.hypot(nx, ny) or 1
        if t < 0.12:
            env = math.sin(math.pi / 2 * t / 0.12) ** 0.5
        elif t < 0.55:
            env = 1.0
        else:
            env = 0.5 + 0.5 * math.cos(math.pi * min(1.0, (t - 0.55) / 0.32))
        amp = (7 + 8 * t) * env
        wave = math.sin(2 * math.pi * (WAVES * t) - 2 * math.pi * f / F)
        return x + nx / ln * amp * wave, y + ny / ln * amp * wave
    def turn(t):
        return t * 4 * math.pi + 26 * max(0.0, t - 0.8) ** 1.6 * math.pi    # the whirl speeds up over the crown
    def width(t):
        w = 1 + 8 * t
        return w * (1 - max(0.0, (t - 0.78) / 0.22) ** 0.7)                 # drawn in to nothing at the crown
    def at(t, ph, k=1.0):
        x, y = centre(t)
        a = turn(t) + ph - spin
        w = width(t) * k
        return x + w * math.sin(a), y + w * math.cos(a) * 0.4, math.cos(a)
    def near(t):
        return 0.25 + 0.75 * t                                             # how much of it shows through the haze
    def over(x, y, c, k):
        px.put(x, y, mix(px.get(int(x) % W, int(y) % H), c, min(1.0, k)))
    flow = st['stream']
    # a soft glow round the whole stream, in even bands
    glow = {}
    for j in range(700):
        t = j / 700
        x, y = centre(t)
        r = 2 + 7 * t * (1 - max(0.0, (t - 0.85) / 0.15))
        for yy in range(int(y - r - 1), int(y + r + 2)):
            for xx in range(int(x - r - 1), int(x + r + 2)):
                d = math.hypot(xx - x, yy - y) / r
                if d < 1:
                    v = (1 - d) * near(t)
                    if v > glow.get((xx, yy), (0, 0))[0]:
                        glow[(xx, yy)] = (v, t)
    for (xx, yy), (v, t) in glow.items():
        k = math.ceil(v * 3) / 3
        over(xx, yy, STREAM['teal'][min(6, int(t * 6.99))] if hue != 'white' else '#b8fff0', 0.16 * k * flow)
    # three strands twisting round the core, the side turning away first, then the core, then the side toward us
    for side in (-1, 1):
        for s3 in range(3):
            for j in range(900):
                t = j / 900
                x, y, z = at(t, s3 * 2 * math.pi / 3)
                if (z < 0) == (side < 0):
                    c = stream_colour(hue, t, int(x), int(y))
                    over(x, y, c if z > 0.3 else mix(c, '#12101f', 0.45), (0.35 + 0.5 * t) * near(t) * flow)
        if side < 0:
            for j in range(900):                                           # the bright core
                t = j / 900
                x, y = centre(t)
                over(x, y, '#ffffff' if t > 0.5 else stream_colour(hue, min(1.0, t + 0.3), int(x), int(y)), (0.2 + 0.6 * t) * near(t) * flow)
    # motes riding the stream, far ones first so the near ones cover them
    order = sorted(range(n), key=lambda i: ((f / F) * st['speed'] + hsh(i, 2)) % 1)
    for i in order:
        t = (((f / F) * st['speed'] + hsh(i, 2)) % 1) ** 1.4               # gravity: slow off the disk, fast at the end
        x, y, z = at(t, hsh(i, 3) * 2 * math.pi, 0.6 + 0.9 * hsh(i, 4))
        c = stream_colour(hue, t, int(x), int(y))
        if hsh(i, 5) > 0.85:
            c = '#ffffff'
        k = near(t)
        over(x, y, c, k + 0.2)
        if t > 0.55:
            over(x + 1, y, c, k * 0.6)
            for kk in (1, 2):                                              # a short trail behind it
                x2, y2, _ = at(max(0, t - 0.018 * kk), hsh(i, 3) * 2 * math.pi, 0.6 + 0.9 * hsh(i, 4))
                over(x2, y2, c, k * (0.5 - 0.18 * kk))
            if i % 9 == 0 and t < 0.85:                                    # a few spark as they come close
                for (ox, oy) in ((0, -1), (0, 1), (-1, 0), (2, 0)):
                    over(x + ox, y + oy, c, 0.5)
                px.put(x, y, '#ffffff')
    for i in range(n // 5):                                                # motes still circling the hole
        th = -((f / F) * st['speed'] + i / (n // 5)) * 2 * math.pi
        rr = BA * (0.55 + 0.4 * hsh(i, 3))
        u, v = rr * math.cos(th), rr * math.sin(th) * BT
        if v < 0 and abs(u) < BR * 2:
            continue                                                       # behind the hole
        dx, dy = unrot(u, v)
        over(BX + dx, BY + dy, MOTES[i % len(MOTES)], 1 - HAZE)


def inflow(px, f, st, rows, g0, surf):
    """The stream carried on inside the glass: from the crown it fans out and falls through the empty top of the upper
    bulb, faster as it drops, and sinks into the energy there, so the stream and what the glass holds are one."""
    if not st['motes']:
        return
    hue = st['hue']
    for i in range(int(st['motes'] * 0.3)):
        t = (((f / F) * st['speed'] + hsh(i, 7)) % 1) ** 2               # gravity
        y = g0 + (surf + 3 - g0) * t
        lim = rows.get(int(y), 1) - 1.5
        x = HX + (hsh(i, 8) - 0.5) * 2 * lim * min(1.0, t * 1.6 + 0.1) + math.sin(t * 6 + i) * 1.2
        if abs(x - HX) < lim:
            c = stream_colour(hue, 0.8 + 0.2 * hsh(i, 9), int(x), int(y))
            px.put(x, y, c)
            if t > 0.3:
                px.put(x, y - 1, mix(c, px.get(int(x), int(y) - 1), 0.5))
    for y in range(g0, g0 + 5):                                            # where it pours in under the crown
        for x in range(HX - 2, HX + 3):
            if abs(x - HX) < rows.get(y, 1) - 1:
                px.put(x, y, mix(px.get(x, y), '#ffffff' if abs(x - HX) < 1 and y < g0 + 3 else stream_colour(hue, 0.95, x, y), 0.7 - 0.1 * (y - g0)))


def profile(u):
    """A bulb's half-width from the neck (0) to its end (1), as in the reference: a long, curving taper into the neck,
    widest two thirds of the way out, then rounding off to the cap."""
    if u < 0.66:
        return math.sin(math.pi / 2 * u / 0.66) ** 1.6
    k = (u - 0.66) / 0.34
    return math.sqrt(1 - 0.62 * k * k)


def disc(px, cx, cy, rx, ry, light, dark, rim=None):
    """A brass disc seen a little from above or below: an ellipse, lit on the left, with a bright rim on its near edge."""
    for y in range(int(cy - ry - 1), int(cy + ry + 2)):
        for x in range(int(cx - rx - 1), int(cx + rx + 2)):
            e = ((x - cx) / rx) ** 2 + ((y - cy) / max(0.5, ry)) ** 2
            if e <= 1:
                v = light - (x - cx) / rx * 0.25 - 0.15 * e
                px.put(x, y, ramp(GOLD, v, x, y) if e < 0.7 or rim is None else rim)


def hourglass(px, f, st):
    """An hourglass standing close, on the terrace's near ledge: glass in the reference's shape between a stepped base seen
    a little from above and a cap seen a little from below, held by two twisted posts,
    a brass ring tilted round the waist and an open crown that takes in the stream. Inside, time with weight: it pools at
    the foot of the upper bulb and dips where it drains, falls faster as it drops (the motes spread out), and splashes back
    in arcs off the heap below."""
    cx, base = HX, HB
    hue = st['hue']
    lo_ramp = {'teal': PILE, 'amber': ['#8a5a1c', '#c98a2b', '#ffb84a', '#ffd27a', '#ffe9a8', '#ffffff'],
               'white': ['#1f6f7a', '#3fe0c5', '#b8fff0', '#ffffff']}[hue]
    hi_ramp = {'teal': NEBULA, 'amber': ['#3d2f6e', '#8a5a1c', '#ffb84a', '#ffe9a8'],
               'white': ['#1b1740', '#1f6f7a', '#3fe0c5', '#b8fff0', '#ffffff']}[hue]
    light = {'teal': '#3fe0c5', 'amber': '#ffb84a', 'white': '#b8fff0'}[hue]
    gem = {'teal': TEAL[6], 'amber': GOLD[5], 'white': '#ffffff'}[hue]
    top = base - HH
    capb, capt = 10, 8                                # the base's and the cap's height
    g0, g1 = top + capt + 1, base - capb - 1          # the glass runs between them
    neck = (g0 + g1) // 2
    rows = {}
    for y in range(g0, g1 + 1):
        u = (neck - y) / (neck - g0) if y <= neck else (y - neck) / (g1 - neck)
        rows[y] = 1.2 + (HW - 1.2) * profile(min(1.0, u))
    PW = HW + 5                                       # where the posts stand
    # its light on the air, the parapet and the ledge, in even rings
    for y in range(top - 14, base + 6):
        for x in range(cx - 66, cx + 67):
            d = math.hypot((x - cx) / 1.2, (y - (neck + g1) / 2) / 1.05)
            bands(px, x, y, max(0.0, 1 - d / 54) ** 1.6 * (0.5 + 0.5 * st['low']), [light], 0.24, 4)
    R, r = HW * 0.6, 3.5                              # the ring round the waist
    def ring(front):
        for k in range(240):
            a = k / 240 * 2 * math.pi
            x, y = cx + R * math.cos(a), neck + r * math.sin(a) - 2 * math.cos(a)
            if (math.sin(a) > 0) == front:
                px.put(x, y, GOLD[4] if math.cos(a) < -0.3 else GOLD[3] if math.cos(a) < 0.4 else GOLD[1])
                px.put(x, y + 1, GOLD[1] if front else GOLD[0])
        for k in range(8):                            # runes riding the ring
            a = k / 8 * 2 * math.pi + 2 * math.pi * f / F * st['speed'] / 8
            if (math.sin(a) > 0) == front:
                px.put(cx + R * math.cos(a), neck + r * math.sin(a) - 2 * math.cos(a), gem)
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
            if dxn == wi - 1 and wi > 4:
                px.put(x, y, mix(px.get(x, y), '#9ad0ff' if x < cx else '#2c3f8a', 0.45))   # the glass's thickness
                continue
            if (st['swirl'] == 'all' and (y >= surf if y < neck else y >= heap)) or (st['swirl'] == 'low' and y > neck and y >= heap):
                # the power spinning in the glass: a helix of bright bands turning round the glass's axis
                lon = math.asin(max(-1.0, min(1.0, (x - cx) / max(1, wi - 1))))
                sgn = 1 if y < neck else -1
                neb = nebula_at(x * 0.8, y * 0.8, f)
                gentle = st['swirl'] == 'low'
                ph = lon * 2 + y * 0.22 * sgn - 2 * math.pi * f / F * (2 if st['warp'] else 1 if gentle else 2) + neb * (1.2 if gentle else 2.2)
                band = 0.5 + 0.5 * math.sin(2 * ph)
                core = (1 - abs(x - cx) / (wi + 1)) ** 3
                if gentle:                            # a slow, soft turning: low contrast, brightest at the heart
                    v = 0.3 + 0.2 * band ** 2 * math.cos(lon) + 0.18 * neb + 0.25 * core - 0.12 * (y - neck) / (g1 - neck)
                else:
                    v = 0.12 + 0.42 * band ** 3 * math.cos(lon) + 0.22 * neb + 0.3 * core + 0.1 * (1 - abs(y - neck) / (neck - g0))
                c = ramp(SWIRL[hue], v, x, y)
                if hsh(x * 5 + f, y * 3) > 0.97:
                    c = '#ffffff'
                px.put(x, y, c)
                continue
            if y < neck:
                dip = (1 - dxn / (wi + 0.5)) * 4      # the surface sinks where it drains
                if y >= surf + dip:
                    depth = (y - surf) / max(1, neck - surf)
                    v = 0.22 + nebula_at(x * 0.7, y * 0.7, f) * 0.35 + depth ** 1.2 * 0.5   # denser and brighter as it settles
                    c = ramp(hi_ramp, v, x, y)
                    if hsh(x * 5 + f, y * 3) > 0.96:
                        c = '#ffffff'
                    px.put(x, y, c)
                    continue
            elif y >= heap + (dxn * 0.6) ** 1.3 * 0.55:   # the heap, a mound with a meniscus
                k = (y - heap) / max(1, g1 - heap)
                v = 0.95 - 0.5 * k - 0.25 * dxn / (wi + 1) + (hsh(x, y + f * 5) - 0.5) * 0.25
                c = ramp(lo_ramp, v, x, y)
                if hsh(x * 3 + f, y) > 0.96:
                    c = '#ffffff'
                px.put(x, y, c)
                continue
            px.put(x, y, mix(px.get(x, y), '#5a86dd', 0.12))   # the glass
        if wi >= 4:
            px.put(cx - wi + 2, y, mix(px.get(cx - wi + 2, y), '#ffffff', 0.55 if (y // 3) % 2 else 0.3))   # a long glint
        if wi >= 8 and abs(y - (neck - (neck - g0) * 0.62)) < 3 or wi >= 8 and abs(y - (neck + (g1 - neck) * 0.6)) < 2:
            px.put(cx + wi - 4, y, '#ffffff')                                                          # and a small one
    if st['link']:
        inflow(px, f, st, rows, g0, surf)
    if st['swirl']:
        # motes circling the axis in a helix through both bulbs, through the neck and round again
        gentle = st['swirl'] == 'low'
        for i in range(14 if gentle else 48):
            t = ((f / F) + i / (14 if gentle else 48)) % 1
            if gentle:                                # a few motes drifting round the lower bulb, one turn a loop
                y = neck + 6 + (g1 - neck - 10) * (0.5 + 0.4 * math.sin(2 * math.pi * hsh(i, 1) + 2 * math.pi * f / F))
                th = 2 * math.pi * ((f / F) + hsh(i, 2))
            else:
                y = g0 + 2 + (g1 - g0 - 4) * (0.5 - 0.5 * math.cos(2 * math.pi * (t + hsh(i, 1))))
                th = 2 * math.pi * (t * 3 + hsh(i, 2))
            w = rows.get(int(y), 1) - 2
            x = cx + w * math.sin(th)
            c = '#ffffff' if math.cos(th) > 0.3 else SWIRL[hue][-3] if math.cos(th) > -0.3 else SWIRL[hue][2]
            px.put(x, y, c)
            if math.cos(th) > 0.6:
                px.put(x, y - 1, mix(c, px.get(int(x), int(y) - 1), 0.5))
    if st['warp']:
        # the power rising: a helix of motes climbing out of the heap, squeezed through the neck, widening through the
        # empty upper bulb and out of the crown, faster as they go
        for i in range(60):
            t = ((f / F) * 2 + i / 60) % 1
            y = heap - (heap - g0 + 1) * t ** 0.8
            th = 2 * math.pi * (t * 4 + hsh(i, 2)) - 2 * math.pi * f / F * 2
            w = max(0.0, rows.get(int(y), 1) - 2.5) * (0.4 + 0.4 * hsh(i, 3))
            x = cx + w * math.sin(th)
            front = math.cos(th)
            c = '#ffffff' if front > 0.5 else '#b8fff0' if front > -0.2 else '#1f9c88'
            px.put(x, y, c)
            if t > 0.3 and front > 0:
                px.put(x, y + 1, mix(c, px.get(int(x), int(y) + 1), 0.55))
    # the falling thread: motes spread wider as they fall faster
    if st['low'] < 1 and not st['swirl']:
        span = heap - neck
        for k in range(9):
            t = ((f / F) * st['speed'] + k / 9) % 1
            y = neck + 1 + span * t * t
            px.put(cx, y, '#ffffff' if k % 2 else lo_ramp[-2])
            if t > 0.35:
                px.put(cx, y - 1, lo_ramp[-3])
        for k in range(8):                            # splashes thrown up off the heap, falling back in arcs
            t = ((f / F) * st['speed'] + k / 8 + 0.08) % 1
            vx = (1 + (k % 4) * 0.8) * (1 if k % 2 else -1)
            x = cx + vx * t * 4
            y = heap - 1 - (4 * t - 4 * t * t) * 3
            if abs(x - cx) < rows.get(int(y), 1) - 1.5:
                px.put(x, y, lo_ramp[-1] if k % 3 else light)
    # the base: a stepped plinth seen a little from above, on clawed feet
    for side in (-1, 1):
        for (ox, oy, c) in [(0, 0, GOLD[4]), (1, 0, GOLD[3]), (-1, 0, GOLD[3]), (0, -1, GOLD[3]), (2, 1, GOLD[1]), (-2, 1, GOLD[2]), (0, 1, GOLD[2]), (1, 1, GOLD[1]), (-1, 1, GOLD[3])]:
            px.put(cx + side * (PW + 2) + ox, base + oy, c)
    for y in range(base - 3, base + 1):
        for x in range(cx - PW - 6, cx + PW + 7):
            px.put(x, y, ramp(GOLD, 0.5 - (x - cx) / (PW + 6) * 0.3 - (y - base + 3) * 0.08, x, y))
    disc(px, cx, base - 4, PW + 6, 2.5, 0.85, GOLD[1], rim=GOLD[5])
    for y in range(base - 8, base - 4):
        for x in range(cx - PW - 2, cx + PW + 3):
            px.put(x, y, ramp(GOLD, 0.55 - (x - cx) / (PW + 2) * 0.3, x, y))
    for x in range(cx - PW, cx + PW + 1, 4):         # runes set round the plinth
        px.put(x, base - 6, gem)
        px.put(x, base - 1, gem if (x // 4) % 2 else GOLD[2])
    disc(px, cx, base - 9, PW + 2, 2, 0.95, GOLD[1], rim=GOLD[5])
    # the cap: seen a little from below, its underside in shadow
    for y in range(top + 1, top + capt - 1):
        for x in range(cx - PW - 2, cx + PW + 3):
            px.put(x, y, ramp(GOLD, 0.7 - (x - cx) / (PW + 2) * 0.3 - (0.15 if y == top + 1 else 0), x, y))
    disc(px, cx, top + capt - 1, PW + 2, 2, 0.35, GOLD[0], rim=GOLD[2])
    for x in range(cx - PW - 4, cx + PW + 5):
        px.put(x, top, ramp(GOLD, 0.95 - (x - cx) / (PW + 4) * 0.3, x, top))
    for (ox, oy, c) in [(0, 0, gem), (-1, 0, light), (1, 0, light), (0, -1, light), (0, 1, light), (0, 0, '#ffffff')]:
        px.put(cx + ox, top + 4 + oy, c if (ox, oy) != (0, 0) or f % 4 else gem)                   # a gem set in the cap's face
    for x in range(cx - PW, cx + PW + 1, 4):
        if abs(x - cx) > 3:
            px.put(x, top + 4, gem)
    # the open crown that takes in the stream
    for side in (-1, 1):
        for (ox, oy) in [(4, -1), (5, -1), (5, -2), (6, -2), (6, -3), (7, -4), (7, -5), (8, -5), (8, -6), (9, -7)]:
            px.put(cx + side * ox, top + oy, GOLD[4] if side < 0 else GOLD[2])
        for (ox, oy) in [(11, -1), (12, -2), (12, -3)]:
            px.put(cx + side * ox, top + oy, GOLD[3])
    for x in range(cx - 3, cx + 4):
        px.put(x, top, ('#ffffff' if (st['link'] or st['warp']) and abs(x - cx) < 2 else '#12101f') if abs(x - cx) < 3 else GOLD[1])
        px.put(x, top - 1, (stream_colour(hue, 0.95, x, top) if st['link'] or st['warp'] else mix(light, '#12101f', 0.3)) if abs(x - cx) < 3 else None)
    # the front posts: twisted, two pixels thick, with beads, and scrolls under the cap and over the base
    for side in (-1, 1):
        x0 = cx + side * PW
        for y in range(top + capt, base - capb + 1):
            tw = (y + (side > 0) * 2) % 5
            px.put(x0, y, [GOLD[5], GOLD[4], GOLD[3], GOLD[2], GOLD[3]][tw] if side < 0 else [GOLD[3], GOLD[2], GOLD[1], GOLD[1], GOLD[2]][tw])
            px.put(x0 + side, y, GOLD[2] if tw < 2 else GOLD[1] if side < 0 else GOLD[0])
            if (y - top) % 14 == 7 and abs(y - neck) > 4:
                for ox in (-2, -1, 0, 1, 2, 3):
                    px.put(x0 + ox * side, y, GOLD[5] if ox <= 0 else GOLD[3] if ox < 2 else GOLD[1])
                for ox in (-1, 0, 1, 2):
                    px.put(x0 + ox * side, y - 1, GOLD[4])
                    px.put(x0 + ox * side, y + 1, GOLD[1])
        for (ox, oy) in [(1, 0), (2, 0), (3, 0), (3, 1), (3, 2), (2, 2), (4, 0)]:   # scrolls curling in
            px.put(x0 - side * ox, top + capt + oy, GOLD[3])
            px.put(x0 - side * ox, base - capb - oy, GOLD[3])
        for (ox, oy) in [(2, -1), (3, -2), (4, -2), (5, -1), (5, 0), (4, 1), (3, 0)]:  # curls out at the waist
            px.put(x0 + side * ox, neck + oy, GOLD[4] if oy < 0 else GOLD[2])
    # the collar at the waist
    for x in range(cx - 3, cx + 4):
        px.put(x, neck, GOLD[4] if x < cx else GOLD[2])
        for dy in (-1, 1):
            px.put(x, neck + dy, GOLD[3] if abs(x - cx) >= 2 else None)
    ring(True)
    return top


def haze(px, bg):
    """The sky between us and the black hole: everything painted over the sky in its bounds is drawn toward it."""
    for y in range(max(0, BY - 46), min(H, BY + 42)):
        for x in range(max(0, BX - BA - 8), min(W, BX + BA + 9)):
            c, b = px.c[y][x], bg.c[y][x]
            if c != b:
                px.c[y][x] = mix(c, mix(b, '#2c2a5a', 0.4), HAZE)


def warp_rise(px, f):
    """The warp, out of the glass: the power spirals up from the crown in a column that widens and sways as it climbs,
    and comes apart into wisps and motes that drift out over the whole scene and fade."""
    top = HB - HH
    spin = 2 * math.pi * f / F
    HMAX = top + 6                                    # the column climbs to the top of the scene
    def axis(h):
        return HX + 5 * math.sin(h * 0.045 - spin) * min(1.0, h / 30)
    def radius(h):
        return 2.5 + h * 0.3
    def over(x, y, c, k):
        if 0 <= x < W and 0 <= y < H:
            px.put(x, y, mix(px.get(int(x), int(y)), c, max(0.0, min(1.0, k))))
    # wisps: soft veils torn off the column, curling out to each side and rising as they spread, thinning as they go
    for w in range(7):
        side = -1 if w % 2 else 1
        h0 = 16 + w * 10                              # where it leaves the column
        y0 = top - h0
        reach = 60 + 30 * hsh(w, 1) + (40 if side < 0 else 0)
        best = {}
        for k in range(int(reach * 3)):
            u = k / (reach * 3)                       # 0 at the column, 1 at its far end
            xx = axis(h0) + side * (radius(h0) + reach * 1.7 * u)
            yy = y0 - 26 * u ** 1.2 + 9 * math.sin(u * 4 + w * 1.7 + spin)
            th = 2.5 + 9 * u
            flowv = 0.5 + 0.5 * math.sin(u * 9 - spin * 2 + w)   # its texture flows outward
            a = (1 - u) ** 1.1 * (0.45 + 0.55 * flowv) * min(1.0, u * 8)
            for oy in range(-int(th) - 1, int(th) + 2):
                fall = max(0.0, 1 - abs(oy) / (th + 1)) ** 0.7
                key = (int(xx), int(yy + oy))
                best[key] = max(best.get(key, 0), a * fall)
        for (xx, yy), v in best.items():
            k = math.ceil(v * 4) / 4                  # even bands, no dither
            if k > 0:
                over(xx, yy, '#3fe0c5' if k >= 0.75 else '#1f9c88' if k >= 0.5 else '#3a4a9a', 0.2 * k)
    # a soft glow round the column
    for y in range(0, top):
        h = top - 1 - y
        r = radius(h) + 5
        for x in range(int(axis(h) - r), int(axis(h) + r) + 1):
            v = (1 - abs(x - axis(h)) / r) * (1 - h / HMAX * 0.7)
            k = math.ceil(v * 3) / 3
            if k > 0:
                over(x, y, '#1f9c88' if k < 1 else '#3fe0c5', 0.13 * k)
    # the column: three strands winding upward round a swaying axis, widening as they climb and coming apart near the top
    for s3 in range(3):
        for j in range(int(HMAX * 6)):
            h = j / 6
            th = h * 0.2 - spin * 2 + s3 * 2 * math.pi / 3     # the pattern climbs: two strands' turns a loop
            x = axis(h) + radius(h) * math.sin(th)
            y = top - 1 - h
            z = math.cos(th)
            gone = h / HMAX                           # how far it has come apart
            if not dith(int(x), int(y), max(0.0, 1 - gone * 1.1)):
                continue
            c = '#ffffff' if z > 0.6 and gone < 0.4 else '#b8fff0' if z > 0.2 else '#3fe0c5' if z > -0.4 else '#1f6f7a'
            over(x, y, c, (0.95 - 0.6 * gone) * (0.55 + 0.45 * (z + 1) / 2))
            if z > 0.2 and gone < 0.6:
                over(x, y + 1, c, (0.6 - 0.6 * gone) * (z + 1) / 2)       # the strand toward us is thicker
    # motes: up the column, then out across the scene, slowing and fading
    pal = ['#b8fff0', '#3fe0c5', '#ffffff', '#d8b8ff', '#3fe0c5']
    for i in range(110):
        t = ((f / F) + hsh(i, 1)) % 1
        hd = 20 + 70 * hsh(i, 2)                      # the height where it leaves the column
        side = -1 if hsh(i, 3) < 0.55 else 1
        h = min(t * 150, hd)
        out = max(0.0, t * 150 - hd)                  # how far it has drifted since
        th = h * 0.2 - spin * 2 + i
        x = axis(h) + radius(h) * math.sin(th) + side * (out * 1.6 - out * out * 0.002)
        y = top - 1 - h - out * 0.22 + 3 * math.sin(out * 0.08 + i)
        fade = 1 - min(1.0, out / 140)
        if fade <= 0:
            continue
        c = pal[i % 5]
        over(x, y, c, 0.9 * fade)
        if out > 40 and hsh(i, 4) > 0.5:
            over(x + side, y, c, 0.5 * fade)


def paint(state, f, bg):
    st = STATES[state]
    px = Px()
    px.c = [row[:] for row in bg.c]
    blackhole(px, f, st)
    haze(px, bg)
    if st['link']:
        siphon(px, f, st, (HX, HB - HH - 1))
    hourglass(px, f, st)
    if st['warp']:
        warp_rise(px, f)
    img = Image.new('RGBA', (W, H))
    data = img.load()
    for y in range(H):
        for x in range(W):
            data[x, y] = rgb(px.c[y][x]) + (255,)
    return img


def main(out, game=None):
    """
    Each state's frames, the whole scene each, stacked in a column (the warp
    reaches every corner), at 4x for the design canvas in `out`; with `game`,
    also at the art's own size for the game (src/ui/timewarp/), which draws
    them on one small canvas scaled up without smoothing.
    """
    bg = Px()
    altar.paint(bg, HX, HB)
    paint('filling', 0, bg).resize((W * S, H * S), Image.NEAREST).save(f'{out}/timewarp-bg.png', optimize=True)
    for st in STATES:
        sheet = Image.new('RGBA', (W, H * F))
        for f in range(F):
            im = paint(st, f, bg)
            sheet.paste(im, (0, H * f))
            if f == 0:
                im.resize((W * 2, H * 2), Image.NEAREST).save(f'{out}/timewarp-{st}-still.png')
        sheet.resize((W * S, H * F * S), Image.NEAREST).save(f'{out}/timewarp-{st}.png', optimize=True)
        if game:
            sheet.save(f'{game}/{st}.webp', lossless=True, quality=100, method=6)
        print(st, 'ok')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)

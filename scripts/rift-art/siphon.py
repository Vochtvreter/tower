"""The timewarp as a black hole and an hourglass (docs/specs/time-magic.md): a swirl of particles siphoned out of a pixel-art black hole into an hourglass full of time-warp energy, over the meditation terrace (scene.py's sky and foreground). Four designs to choose from, each twelve frames of the part that moves (128x148 art pixels at 4x, the size of the Character page's portrait).

Run: python3 scripts/rift-art/siphon.py <out-folder>  (needs Pillow). Writes siphon-<design>.png sheets, siphon-<design>-bg.png (the still scene) and siphon-<design>-still.png.
"""
import math, os, sys
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import scene as sc
from scene import Px, W, H, S, RW, RH, RX, RY, CX, MER_TOP, TEAL, GOLD, STEEL, BAYER, dith, ramp, mix, hsh, rgb

F = 12
# the disk of matter round the hole: cold purple at its rim, white at its inner edge (as in the reference's warm core)
DISK = ['#1a0b2e', '#3d1a5c', '#7a2450', '#c9452e', '#ff8a2a', '#ffb84a', '#ffe9a8', '#ffffff']
# what the hourglass holds: time as a nebula, violet and teal, burning gold where it runs out
NEBULA = ['#0b0a20', '#1b1740', '#2c2360', '#3d2f6e', '#3a4a9a', '#1f9c88', '#3fe0c5', '#ffb84a', '#ffe9a8']
PILE = ['#5a1424', '#a8323a', '#e8603a', '#ff8a2a', '#ffb84a', '#ffd27a', '#ffe9a8']
MOTES = ['#ffb84a', '#ffe9a8', '#ffffff', '#3fe0c5', '#b8fff0', '#a65bff', '#d8b8ff', '#ff8a2a', '#5a86dd']


def blackhole(px, cx, cy, R, a, tilt, f, bright=1.0):
    """A black hole seen nearly edge on: the hole, a thin ring of bent light, the disk crossing in front of it, and the
    disk's far side bent up over the top and under the bottom. The side turning toward us is the brighter one."""
    b = a * tilt
    spin = 2 * math.pi * f / F
    ymin, ymax = int(cy - R * 2.6 - 3), int(cy + max(b, R * 2.6) + 3)
    for y in range(max(0, ymin), min(H, ymax)):
        for x in range(max(0, int(cx - a - 6)), min(W, int(cx + a + 7))):
            dx, dy = x - cx + 0.5, y - cy + 0.5
            r = math.hypot(dx, dy)
            u, v = dx / a, dy / b
            e = math.hypot(u, v)
            rd = e * a
            phi = math.atan2(v, u)
            on_disk = R * 1.45 <= rd <= a
            dopp = 1 + 0.38 * (-dx / a)
            def disk_colour(k=1.0):
                t = 1 - (rd - R * 1.45) / (a - R * 1.45)
                streak = 0.5 + 0.5 * math.sin(phi * 4 + rd * 0.9 - spin * 2)
                fine = 0.5 + 0.5 * math.sin(phi * 9 - rd * 1.7 - spin * 3)
                val = (t ** 0.75) * (0.62 + 0.25 * streak + 0.13 * fine) * dopp * bright * k
                return ramp(DISK, val, x, y)
            if dy >= 0 and on_disk:
                px.put(x, y, disk_colour())                    # the near side, in front of everything
            elif r < R:
                px.put(x, y, '#000000')
            elif r < R + 1.1:
                hot = dopp > 1.05
                px.put(x, y, '#ffffff' if hot and (int(phi * 5) + f) % 3 else DISK[6] if dopp > 0.9 else DISK[5])
            elif dy < 0 and R + 1.1 <= r < R * 1.9 + 1.5:
                # the far side of the disk, bent up and over the hole
                t = 1 - (r - R - 1.1) / (R * 0.9 + 0.4)
                val = t * 0.85 * dopp * bright
                if dith(x, y, min(1.0, t * 1.6)):
                    px.put(x, y, ramp(DISK, val, x, y))
            elif dy > 0 and R + 1.1 <= r < R + 2.2 and abs(dx) < R:
                px.put(x, y, DISK[4] if dith(x, y, 0.5) else DISK[3])   # and a thin image of it under the hole
            elif dy < 0 and on_disk:
                px.put(x, y, disk_colour(0.8))                 # the far side behind the hole
    # a dithered glow round it all
    for y in range(max(0, int(cy - a * 0.9)), min(H, int(cy + a * 0.9))):
        for x in range(max(0, int(cx - a * 1.25)), min(W, int(cx + a * 1.25))):
            d = math.hypot((x - cx) / 1.25, (y - cy) / 0.85)
            if a * 0.75 < d < a * 1.05 and dith(x, y, (1 - (d - a * 0.75) / (a * 0.3)) * 0.35 * bright):
                px.put(x, y, mix(px.get(x, y), '#ff8a2a', 0.15))


def swirl(px, bx, by, a, tilt, f, exit_angle, n=48):
    """Motes torn off the disk, spiralling outward round the hole to where the siphon takes them."""
    for i in range(n):
        t = ((f / F) + i / n) % 1
        r = a * (0.55 + 0.75 * t)
        th = exit_angle - (1 - t) * 2 * math.pi * 1.1 + hsh(i, 1) * 0.25
        x = bx + math.cos(th) * r
        y = by + math.sin(th) * r * tilt * 1.6
        c = MOTES[i % len(MOTES)]
        px.put(x, y, c if math.sin(th) > -0.2 or r > a * 0.95 else mix(c, '#12101f', 0.4))
        if i % 4 == 0:
            px.put(x + 1, y, c)


def bezier(p, t):
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = p
    m = 1 - t
    return (m ** 3 * x0 + 3 * m * m * t * x1 + 3 * m * t * t * x2 + t ** 3 * x3,
            m ** 3 * y0 + 3 * m * m * t * y1 + 3 * m * t * t * y2 + t ** 3 * y3)


def stream(px, path, f, n=56, width=6.0, twist=3.0, speed=1, ribbon=True):
    """A ribbon of motes siphoned along a path, twisting round it, narrowing as it nears the glass."""
    if ribbon:
        for k in range(160):
            t = k / 160
            x, y = bezier(path, t)
            x2, y2 = bezier(path, min(1, t + 0.01))
            nx, ny = -(y2 - y), x2 - x
            ln = math.hypot(nx, ny) or 1
            w = width * (1 - t * 0.75)
            for s in (-1, 1):
                off = s * w * 0.45 * math.sin(t * twist * 2 * math.pi - 2 * math.pi * f / F * speed)
                px_, py_ = x + nx / ln * off, y + ny / ln * off
                if dith(int(px_), int(py_), 0.8):
                    px.put(px_, py_, mix(px.get(int(round(px_)) % W, int(round(py_)) % H) or '#12101f', '#ffb84a' if t < 0.5 else '#3fe0c5', 0.45))
            for k2 in range(int(w * 0.6)):
                ox = (hsh(k, k2) - 0.5) * w * 1.6
                oy = (hsh(k2, k) - 0.5) * w * 1.6
                if hsh(k * 3 + f, k2) > 0.82:
                    px.put(x + ox, y + oy, mix(px.get(int(round(x + ox)) % W, int(round(y + oy)) % H), MOTES[(k + k2) % len(MOTES)], 0.55))
    for i in range(n):
        t = ((f / F) * speed + i / n + hsh(i, 3) * 0.02) % 1
        x, y = bezier(path, t)
        x2, y2 = bezier(path, min(1, t + 0.01))
        nx, ny = -(y2 - y), x2 - x
        ln = math.hypot(nx, ny) or 1
        w = width * (1 - t * 0.75)
        off = w * math.sin(t * twist * 2 * math.pi + i * 2.4) * (0.4 + 0.6 * hsh(i, 9))
        x, y = x + nx / ln * off, y + ny / ln * off
        c = MOTES[i % len(MOTES)]
        big = t < 0.45 and i % 3 == 0
        px.put(x, y, c)
        if big:
            px.put(x + 1, y, c)
            px.put(x, y + 1, mix(c, '#000000', 0.35))
            px.put(x + 1, y + 1, mix(c, '#000000', 0.2))
        if (i + f) % 4 == 0:
            px.put(x, y, '#ffffff')


def profile(u):
    """How wide a bulb is, from its neck (u = 0) to its end (u = 1): tapering out of the neck, widest past halfway, rounding in at the end."""
    return math.sin(math.pi * u * 0.8) ** 0.75


def nebula_at(x, y, f):
    """Time as a swirling cloud: three slow waves folded together."""
    t = 2 * math.pi * f / F
    v = (math.sin(x * 0.41 + y * 0.13 + t) + math.sin(y * 0.37 - x * 0.21 - t + 1.3) + math.sin((x + y) * 0.23 + t * 2) * 0.6) / 2.6
    return v * 0.5 + 0.5


def hourglass(px, cx, base, h, w, f, frame='glass', top_fill=0.75, low_fill=0.55, open_top=False, spill=False, energy=1.0):
    """An hourglass of time-warp energy: a nebula in the upper bulb, a golden thread through the neck, a glowing heap
    splashing in the lower bulb. frame is 'glass' (bare, as in the reference) or 'brass' (caps and posts)."""
    neck_w = 1.2
    cap = 3 if frame == 'brass' else 1
    top = base - h
    neck = top + h // 2
    rows = {}
    for y in range(top + cap, base - cap + 1):
        if y <= neck:
            u = (neck - y) / (neck - top - cap)
        else:
            u = (y - neck) / (base - cap - neck)
        rows[y] = neck_w + (w - neck_w) * profile(min(1.0, u))
    upper = [y for y in rows if y < neck]
    lower = [y for y in rows if y > neck]
    # the light it throws on the stone and the air
    for y in range(top - 4, min(H, base + 4)):
        for x in range(cx - w - 9, cx + w + 10):
            d = math.hypot((x - cx) / 1.2, y - (neck + base) / 2)
            t = (1 - d / (w + 12)) * 0.5 * energy
            if t > 0 and dith(x, y, t):
                px.put(x, y, mix(px.get(x, y), '#ffb84a' if y > neck else '#3fe0c5', 0.22))
    neb_from = neck - 1 - int(top_fill * len(upper))
    pile_from = base - cap - int(low_fill * len(lower))
    for y, hw in rows.items():
        wi = int(round(hw))
        for x in range(cx - wi, cx + wi + 1):
            dxn = abs(x - cx)
            if dxn == wi:
                if open_top and y < top + cap + 3 and (x + y + f) % 2:
                    continue   # the rim dissolving as the motes pour in
                if spill and y > base - cap - 4 and (x * 7 + y) % 3 == 0:
                    continue   # cracks the energy seeps through
                px.put(x, y, '#d8f4ff' if x < cx else TEAL[4])
                continue
            if y < neck and y >= neb_from:
                v = nebula_at(x, y, f)
                depth = (y - neb_from) / max(1, neck - neb_from)          # gold where it gathers to run out
                val = 0.15 + 0.55 * v + 0.35 * depth ** 1.5
                c = ramp(NEBULA, val * energy, x, y)
                if hsh(x * 5 + f, y * 3) > 0.94:
                    c = '#ffffff' if (x + f) % 2 else '#ffe9a8'
                px.put(x, y, c)
            elif y > neck and y >= pile_from + dxn * 0.45:
                k = (y - pile_from) / max(1, base - pile_from)
                val = 0.95 - 0.55 * k - 0.2 * dxn / (wi + 1) + (hsh(x, y + f * 7) - 0.5) * 0.3
                c = ramp(PILE, val * energy, x, y)
                if hsh(x * 3 + f, y) > 0.93:
                    c = ['#3fe0c5', '#ffffff', '#5a86dd', '#ffe9a8'][(x + y + f) % 4]
                px.put(x, y, c)
            else:
                px.put(x, y, mix(px.get(x, y), '#5a86dd', 0.12 if dith(x, y, 0.5) else 0.05))   # the glass itself
        # glints on the glass
        if (y < neck - 2 and (y - top) % 4 < 2) or (neck + 2 < y < base - 4 and (y - neck) % 5 == 0):
            px.put(cx - wi + 2, y, '#ffffff')
    # the golden thread through the neck, and its splash
    for y in range(neck - 1, pile_from + 2):
        if (y + f) % 4 != 3:
            px.put(cx, y, '#ffe9a8' if (y + f) % 2 else '#ffb84a')
    for k in range(7):
        t = (f / F + k / 7) % 1
        a = (k * 2.1 + 0.6) * (1 if k % 2 else -1)
        x = cx + a * t * 5
        y = pile_from - 1 - math.sin(t * math.pi) * 5
        px.put(x, y, ['#ffe9a8', '#ffffff', '#3fe0c5', '#ff8a2a'][k % 4])
    if frame == 'brass':
        for y in list(range(top, top + cap)) + list(range(base - cap + 1, base + 1)):
            for x in range(cx - w - 3, cx + w + 4):
                px.put(x, y, ramp(GOLD[:5], 0.8 - abs(x - cx) / (2.2 * w) - (0.25 if y in (top + cap - 1, base) else 0), x, y))
        for y in range(top + cap, base - cap + 1):
            for side in (-w - 2, w + 2):
                px.put(cx + side, y, GOLD[3] if (y + (side > 0)) % 3 == 0 else GOLD[1] if side > 0 else GOLD[2])
        for (dx, dy, c) in [(0, -1, GOLD[3]), (-1, -1, GOLD[2]), (1, -1, GOLD[2]), (0, -2, TEAL[6]), (0, -3, GOLD[4])]:
            px.put(cx + dx, top + dy, c)
    else:
        for x in range(cx - int(rows[top + cap]) - 1, cx + int(rows[top + cap]) + 2):
            if not open_top:
                px.put(x, top, '#b8d8e8' if x < cx else '#5a86dd')
        for x in range(cx - int(rows[base - cap]) - 2, cx + int(rows[base - cap]) + 3):
            px.put(x, base, '#b8d8e8' if x < cx else '#3a4a9a')
    if spill:
        # the energy seeps out and pools on the stone, as in the reference
        for y in range(base - 1, min(H, base + 3)):
            spread = 30 - (y - base + 1) * 4
            for x in range(cx - spread, cx + spread + 1):
                d = abs(x - cx) / spread
                if dith(x, y, (1 - d) ** 0.6 * 0.95):
                    val = 0.85 - d * 0.6 + (hsh(x, y + f) - 0.5) * 0.4
                    c = ramp(PILE, val, x, y) if (x + y) % 5 else ['#5a86dd', '#3fe0c5', '#a65bff'][x % 3]
                    px.put(x, y, c)
        for k in range(9):
            t = (f / F + k / 9) % 1
            x = cx + (k - 4) * 4 + math.sin(k) * 2
            y = base + 2 - math.sin(t * math.pi) * 4
            px.put(x, y, ['#ffe9a8', '#3fe0c5', '#ff8a2a', '#a65bff'][k % 4])
    return top, neck


def funnel(px, cx, y0, y1, f, r0=17, r1=3):
    """A twisting column of motes, wide under the hole and narrow at the glass."""
    n = 140
    for i in range(n):
        t = ((f / F) + i / n) % 1
        r = r0 + (r1 - r0) * t ** 0.8
        th = t * 6 * math.pi + i * 2.4 + 2 * math.pi * f / F
        x = cx + math.cos(th) * r
        y = y0 + (y1 - y0) * t + math.sin(th) * r * 0.25
        back = math.sin(th) < 0
        c = MOTES[i % len(MOTES)]
        px.put(x, y, mix(c, '#12101f', 0.45) if back else c)
        if not back and i % 4 == 0 and t < 0.5:
            px.put(x + 1, y, c)
    for y in range(int(y0), int(y1)):
        t = (y - y0) / (y1 - y0)
        r = r0 + (r1 - r0) * t ** 0.8
        for x in range(int(cx - r), int(cx + r) + 1):
            if dith(x, y, 0.32 * (1 - abs(x - cx) / (r + 1))):
                px.put(x, y, mix(px.get(x, y), '#ffb84a' if t < 0.5 else '#3fe0c5', 0.35))


DESIGNS = {
    # black hole (x, y, horizon, disk radius, tilt) and how it is drawn
    'siphon': dict(bh=(80, 40, 6, 24, 0.3), glass=dict(h=58, w=14, frame='glass'),
                   path=((101, 44), (150, 48), (146, 86), (CX, 88)), title='Siphon'),
    'funnel': dict(bh=(CX, 32, 8, 30, 0.28), glass=dict(h=62, w=15, frame='glass', open_top=True), title='Funnel'),
    'eclipse': dict(bh=(CX, 54, 12, 56, 0.22), glass=dict(h=66, w=15, frame='brass', top_fill=0.6), title='Eclipse'),
    'spill': dict(bh=(150, 26, 4, 15, 0.32), glass=dict(h=56, w=14, frame='glass', low_fill=0.95, spill=True),
                  path=((138, 30), (104, 14), (66, 58), (CX, 92)), title='Spill'),
}


def paint(name, f, bg):
    d = DESIGNS[name]
    bx, by, R, a, tilt = d['bh']
    px = Px()
    px.c = [row[:] for row in bg.c]
    blackhole(px, bx, by, R, a, tilt, f)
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
    g = d['glass']
    gtop, neck = hourglass(top, CX, MER_TOP - 1, g['h'], g['w'], f, frame=g['frame'], top_fill=g.get('top_fill', 0.75),
                           low_fill=g.get('low_fill', 0.55), open_top=g.get('open_top', False), spill=g.get('spill', False))
    if name == 'funnel':
        funnel(top, CX, by + R + 3, gtop + 4, f)
    elif name == 'eclipse':
        for side in (-1, 1):
            path = ((CX + side * 22, by + 7), (CX + side * 54, by + 24), (CX + side * 30, gtop - 10), (CX + side * 2, gtop + 1))
            stream(top, path, (f + (6 if side > 0 else 0)) % F, n=70, width=6, twist=2)
    else:
        sx, sy = d['path'][0]
        swirl(top, bx, by, a, tilt, f, math.atan2((sy - by) / (tilt * 1.6), sx - bx), n=40 if name == 'siphon' else 26)
        stream(top, d['path'], f, n=110 if name == 'siphon' else 80, width=8 if name == 'siphon' else 6, twist=3)
    for y in range(H):
        for x in range(W):
            data[x, y] = rgb(top.c[y][x]) + (255,)
    return img


def main(out):
    for name, d in DESIGNS.items():
        bx, by, R, a, tilt = d['bh']
        bg = Px()
        sc.background(bg, bx, by, a + 10)
        still = paint(name, 0, bg)
        still.resize((W * S, H * S), Image.NEAREST).save(f'{out}/siphon-{name}-bg.png', optimize=True)
        still.crop((RX, RY, RX + RW, RY + RH)).resize((RW * 4, RH * 4), Image.NEAREST).save(f'{out}/siphon-{name}-still.png')
        sheet = Image.new('RGBA', (RW * F, RH))
        for f in range(F):
            sheet.paste(paint(name, f, bg).crop((RX, RY, RX + RW, RY + RH)), (RW * f, 0))
        sheet.resize((RW * F * S, RH * S), Image.NEAREST).save(f'{out}/siphon-{name}.png', optimize=True)
        print(name, 'ok')


if __name__ == '__main__':
    main(sys.argv[1])

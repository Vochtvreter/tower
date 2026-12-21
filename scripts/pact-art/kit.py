"""Shared by scripts/pact-art/demons.py: a small kit for painting pixel art in code: a canvas of colours, shapes as sets of pixels, shading by a light
from the upper left with Bayer dithering between the steps of a ramp, outlines, rim light and soft glows."""
import math
from PIL import Image

BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def hexc(t):
    return '#%02x%02x%02x' % tuple(max(0, min(255, round(v))) for v in t)


def mix(a, b, t):
    A, B = rgb(a), rgb(b)
    return hexc(tuple(A[i] + (B[i] - A[i]) * t for i in range(3)))


def dith(x, y, f):
    return f > (BAYER[y % 4][x % 4] + 0.5) / 16


def hsh(x, y, s=0):
    h = (x * 374761393 + y * 668265263 + s * 2246822519) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return (h ^ (h >> 16)) / 0xffffffff


def ramp(r, v, x, y):
    v = max(0.0, min(1.0, v)) * (len(r) - 1)
    i = int(v)
    f = v - i
    if i < len(r) - 1 and (f > 0.68 or (f > 0.32 and dith(x, y, 0.5))):
        i += 1
    return r[i]


class Canvas:
    def __init__(s, w, h):
        s.w, s.h = w, h
        s.c = {}

    def put(s, x, y, c):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < s.w and 0 <= y < s.h and c:
            s.c[(x, y)] = c

    def get(s, x, y):
        return s.c.get((x, y))

    def blend(s, x, y, c, k):
        x, y = int(round(x)), int(round(y))
        if not (0 <= x < s.w and 0 <= y < s.h) or k <= 0:
            return
        b = s.c.get((x, y))
        s.c[(x, y)] = c if b is None and k >= 1 else mix(b or '#000000', c, min(1.0, k)) if b else None
        if b is None and k < 1:
            s.c[(x, y)] = None if k < 0.5 else c
            if s.c[(x, y)] is None:
                del s.c[(x, y)]

    def fill(s, px, c):
        for (x, y) in px:
            s.put(x, y, c)

    def shade(s, px, r, light=(-0.6, -0.8), lift=0.0, span=1.0, centre=None, edge=0.0):
        """Shade a shape as a soft dome lit from `light`: its own bounding box sets the scale."""
        if not px:
            return
        xs = [p[0] for p in px]; ys = [p[1] for p in px]
        cx = centre[0] if centre else (min(xs) + max(xs)) / 2
        cy = centre[1] if centre else (min(ys) + max(ys)) / 2
        rx = max(1, (max(xs) - min(xs)) / 2); ry = max(1, (max(ys) - min(ys)) / 2)
        lx, ly = light
        for (x, y) in px:
            dx, dy = (x - cx) / rx, (y - cy) / ry
            v = 0.55 + (dx * lx + dy * ly) * 0.45 * span + lift
            if edge:
                # pixels at the shape's dark edge fall off
                if (x + 1, y) not in px or (x, y + 1) not in px:
                    v -= edge
            s.put(x, y, ramp(r, v, x, y))

    def outline(s, px, c, diag=False):
        out = set()
        ns = [(1, 0), (-1, 0), (0, 1), (0, -1)] + ([(1, 1), (-1, -1), (1, -1), (-1, 1)] if diag else [])
        for (x, y) in px:
            for (ox, oy) in ns:
                q = (x + ox, y + oy)
                if q not in px:
                    out.add(q)
        for (x, y) in out:
            s.put(x, y, c)

    def rim(s, px, c, side=(-1, 0), top=None):
        """Light the edge of a shape that faces the light: a pixel whose neighbour towards the light is outside."""
        for (x, y) in px:
            if (x + side[0], y + side[1]) not in px:
                s.put(x, y, c)
            elif top and (x, y - 1) not in px:
                s.put(x, y, top)

    def glow(s, cx, cy, R, c, k=0.6, squash=1.0):
        for y in range(int(cy - R * squash) - 1, int(cy + R * squash) + 2):
            for x in range(int(cx - R) - 1, int(cx + R) + 2):
                d = math.hypot(x - cx, (y - cy) / squash) / R
                if d < 1:
                    a = (1 - d) ** 1.8 * k
                    if (x, y) in s.c and dith(x, y, min(1, a * 1.6)):
                        s.c[(x, y)] = mix(s.c[(x, y)], c, min(1, a * 1.2))

    def save(s, path, scale=4, bg=None):
        im = Image.new('RGBA', (s.w, s.h), (0, 0, 0, 0) if bg is None else rgb(bg) + (255,))
        for (x, y), c in s.c.items():
            if c:
                im.putpixel((x, y), rgb(c) + (255,))
        if scale != 1:
            im = im.resize((s.w * scale, s.h * scale), Image.NEAREST)
        im.save(path)
        return im


# shapes: each returns a set of pixels
def ellipse(cx, cy, rx, ry):
    return {(x, y) for y in range(int(cy - ry) - 1, int(cy + ry) + 2) for x in range(int(cx - rx) - 1, int(cx + rx) + 2)
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1}


def rect(x0, y0, x1, y1):
    return {(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)}


def poly(pts):
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    out = set()
    n = len(pts)
    for y in range(int(min(ys)), int(max(ys)) + 1):
        yc = y + 0.5
        cuts = []
        for i in range(n):
            (x1, y1), (x2, y2) = pts[i], pts[(i + 1) % n]
            if (y1 <= yc < y2) or (y2 <= yc < y1):
                cuts.append(x1 + (yc - y1) * (x2 - x1) / (y2 - y1))
        cuts.sort()
        for a, b in zip(cuts[::2], cuts[1::2]):
            for x in range(int(math.ceil(a - 0.5)), int(math.floor(b - 0.5)) + 1):
                out.add((x, y))
    return out


def line(x0, y0, x1, y1, w=1):
    out = set()
    n = int(max(abs(x1 - x0), abs(y1 - y0)) * 2) + 1
    for i in range(n + 1):
        t = i / n
        x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
        r = (w - 1) / 2
        for oy in range(-int(r + 0.5), int(r + 0.5) + 1):
            for ox in range(-int(r + 0.5), int(r + 0.5) + 1):
                if ox * ox + oy * oy <= r * r + 0.3:
                    out.add((int(round(x + ox)), int(round(y + oy))))
    return out


def curve(pts, w=1, steps=40):
    """A Catmull-Rom curve through pts."""
    out = set()
    P = [pts[0]] + pts + [pts[-1]]
    prev = None
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for k in range(steps + 1):
            t = k / steps
            t2, t3 = t * t, t * t * t
            x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
            y = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
            if prev:
                out |= line(prev[0], prev[1], x, y, w)
            prev = (x, y)
    return out


def ring(cx, cy, r0, r1, squash=1.0):
    return {(x, y) for y in range(int(cy - r1) - 1, int(cy + r1) + 2) for x in range(int(cx - r1) - 1, int(cx + r1) + 2)
            if r0 <= math.hypot(x - cx, (y - cy) / squash) <= r1}


def mirror(px, cx):
    """Mirror a shape about x = cx (cx at a pixel's centre or between two)."""
    return px | {(int(round(2 * cx - x)), y) for (x, y) in px}

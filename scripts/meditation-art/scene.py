"""The meditation terrace: sky, clouds, twinkling stars, beams, flame and foreground (sc-*.png), with the Crooked Spire's wall, floor and banner from inputs/."""
import sys, math, random
D = sys.argv[1]; SC = sys.argv[2]
from paint import *
W, H = 355, 200
R = random.Random(7)
def img(w, h): return Image.new('RGBA', (w, h), (0,0,0,0))
def put(im, x, y, c, a=255):
    if 0 <= x < im.width and 0 <= y < im.height: im.putpixel((x, y), rgb(c) + (a,))
def dith(x, y, f): return f > (BAYER[y%4][x%4] + 0.5) / 16
def mix(a, b, t):
    A, B = rgb(a), rgb(b); return '#%02x%02x%02x' % tuple(round(A[i] + (B[i]-A[i])*t) for i in range(3))
sky = img(W, H)
BANDS = ['#07060d', '#0b0a14', '#12101f', '#1b1740', '#241d52', '#2c2360', '#3d2f6e', '#4a3878']
# sky: banded, dithered between bands, a little lighter toward the horizon
for y in range(H):
    v = min(len(BANDS)-1.001, (y / 150) ** 1.25 * (len(BANDS)-1))
    i = int(v); f = v - i
    for x in range(W):
        put(sky, x, y, BANDS[i+1] if dith(x, y, f) else BANDS[i])
# the milky way: a soft diagonal haze full of tiny stars
for y in range(0, 130):
    for x in range(W):
        d = abs((x - 40) * 0.42 - y + 10) / 26
        if d < 1:
            haze = (1 - d) ** 2 * 0.55
            base = sky.getpixel((x, y))[:3]
            if dith(x, y, haze): put(sky, x, y, mix('#%02x%02x%02x' % base, '#3c3470', 0.45))
            if R.random() < (1 - d) * 0.08: put(sky, x, y, R.choice(['#7d76a6', '#c2bedb', '#5b5580']))
for _ in range(260):
    x, y = R.randrange(W), R.randrange(140)
    put(sky, x, y, R.choice(['#5b5580', '#7d76a6', '#7d76a6', '#c2bedb']))
# the moon, with halo rings (painted again in red for the sky after the Blood Moon, sc-sky-blood.png)
MX, MY, MR = 282, 40, 17
MOON = ['#8a86a6', '#aaa6c4', '#c9c5dc', '#e4e0ee', '#f4efe1', '#ffffff']
# the Blood Moon's ramp (BLOOD_MOON in src/ui/scenery/install.ts), with a light at the top as the pale moon has
BLOOD = ['#2a0a14', '#5a1020', '#8a2432', '#c22a3a', '#ff7a6a', '#ffb0a0']
craters = [(-6, -4, 4), (5, 6, 5), (7, -7, 2.5), (-8, 7, 2.5), (0, 0, 2)]
unlit = sky.copy()
def paint_moon(im, ramp, halo):
    for y in range(MY-44, MY+44):
        for x in range(MX-44, MX+44):
            d = math.hypot(x-MX, y-MY)
            if MR < d < 42:
                t = (1 - (d - MR) / (42 - MR)) ** 1.8 * 0.6
                if dith(x, y, t): put(im, x, y, mix('#%02x%02x%02x' % im.getpixel((x,y))[:3], halo, 0.35))
    for y in range(MY-MR, MY+MR+1):
        for x in range(MX-MR, MX+MR+1):
            dx, dy = x-MX, y-MY
            if dx*dx + dy*dy > MR*MR: continue
            lit = 0.75 - (dx + dy) / (2.6 * MR)
            for cx, cy, cr in craters:
                cd = math.hypot(dx-cx, dy-cy)
                if cd < cr: lit -= 0.28 if cd < cr - 1 else -0.1
            v = max(0, min(5, lit * 5)); i = int(v)
            if i < 5 and dith(x, y, v - i): i += 1
            put(im, x, y, ramp[i])
paint_moon(sky, MOON, '#7d76a6')
# far mountains, moonlit on their right flanks
def ridge(seed, base, amp, col, lit):
    rr = random.Random(seed); h = base; prev = []
    for x in range(W):
        h += rr.uniform(-1.6, 1.6); h = max(base-amp, min(base+amp*0.4, h)); prev.append(h)
    for x in range(W):
        top = int(prev[x])
        for y in range(top, H): put(sky, x, y, col)
        if x > 0 and prev[x] < prev[x-1]: put(sky, x, top, lit)
    return prev
ridge(3, 146, 14, '#1f1946', '#3c3470')
ridge(11, 156, 8, '#171334', '#2c2360')
# the other towers on the horizon
DARK, EDGE, WIN = '#120f26', '#2c2360', '#ffb84a'
def column(x0, x1, top, bottom, col=DARK, edge=EDGE):
    for y in range(top, bottom):
        for x in range(x0, x1): put(sky, x, y, col)
        put(sky, x1-1, y, edge)
def window(x, y, c=WIN): put(sky, x, y, c)
# the Twin Fangs (left): two curved spikes
for k, (bx, hgt, lean) in enumerate([(26, 78, 4), (44, 64, -3)]):
    for y in range(160 - hgt, 160):
        t = (y - (160 - hgt)) / hgt
        w = 1 + int(7 * t ** 0.8); cx = bx + int(lean * (1 - t) ** 2)
        for x in range(cx - w, cx + w + 1): put(sky, x, y, '#0f1c26')
        put(sky, cx + w, y, '#2c6a72')
    window(bx, 160 - hgt//2, '#3fe0c5'); window(bx+1, 160 - hgt//3, '#3fe0c5')
# the Ziggurat (left, further): stepped, with a lit shrine on top
for i in range(6):
    column(80 + i*5, 126 - i*5, 162 - (i+1)*7, 162, '#16112a', '#3a2c4a')
for x in range(100, 107):
    for y in range(115, 120): put(sky, x, y, '#16112a')
window(102, 117); window(103, 117); window(104, 117, '#ffe9a8')
for i in range(6): window(84 + i*5, 160 - (i+1)*7 + 3, '#5a3a12')
# the Beacon (right): a lighthouse on a rock
for y in range(96, 162):
    t = (y - 96) / 66; w = 4 + int(4 * t)
    for x in range(266 - w, 266 + w + 1):
        stripe = ((y - 96) // 8) % 2 == 0
        put(sky, x, y, '#1b1832' if stripe else '#2a1622')
    put(sky, 266 + w, y, '#3c3470')
for y in range(88, 96):
    for x in range(262, 271): put(sky, x, y, '#2f2b52')
for y in range(90, 95):
    for x in range(263, 270): put(sky, x, y, '#ffe9a8' if 264 <= x <= 268 else '#ffb84a')
for x in range(260, 273): put(sky, x, 87, '#3c3470')
# the Needle (far right): very thin and very tall
for y in range(46, 162):
    t = (y - 46) / 116; w = int(3.2 * t ** 1.6)
    for x in range(336 - w, 337 + w): put(sky, x, y, '#141126')
    put(sky, 337 + w, y, '#3c3470')
window(336, 46, '#9ff7e6'); window(336, 47, '#3fe0c5')
for y in (90, 112, 134): window(336, y)
# low mist along the horizon
for y in range(140, 170):
    for x in range(W):
        t = (1 - abs(y - 156) / 16) * 0.5 * (0.6 + 0.4 * math.sin(x / 23))
        if t > 0 and dith(x, y, t): put(sky, x, y, mix('#%02x%02x%02x' % sky.getpixel((x,y))[:3], '#5b5580', 0.35))
sky.save(f'{D}/sc-sky.png')
# the same sky once the Blood Moon has risen: nothing else is painted in the moon's square, so it is put back unlit and
# the moon painted again in red, with a faint red halo
blood = sky.copy()
blood.paste(unlit.crop((MX-44, MY-44, MX+44, MY+44)), (MX-44, MY-44))
paint_moon(blood, BLOOD, '#8a2432')
blood.save(f'{D}/sc-sky-blood.png')

# ---- twinkling stars: two sets that take turns ----
for name, seed in (('sc-twinkle-a', 21), ('sc-twinkle-b', 22)):
    tw = img(W, H); rr = random.Random(seed)
    for _ in range(26):
        x, y = rr.randrange(4, W-4), rr.randrange(4, 120)
        if math.hypot(x-MX, y-MY) < 30: continue
        put(tw, x, y, '#ffffff')
        for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)): put(tw, x+dx, y+dy, '#c2bedb')
        if rr.random() < 0.3:
            for dx, dy in ((2,0),(-2,0),(0,2),(0,-2)): put(tw, x+dx, y+dy, '#5b5580')
    tw.save(f'{D}/{name}.png')

# ---- clouds: a strip twice the width, drifting ----
cl = img(W*2, H); rr = random.Random(5)
for k in range(9):
    cx, cy = rr.randrange(0, W*2), rr.choice([30, 52, 70, 96, 112])
    length, th = rr.randrange(50, 110), rr.randrange(3, 7)
    for x in range(cx - length//2, cx + length//2):
        t = 1 - abs(x - cx) / (length/2)
        h = max(1, int(th * t ** 0.6 + math.sin(x/5 + k) * 1.2))
        for y in range(cy - h, cy + 1):
            X = x % (W*2)
            col = '#3c3470' if y == cy - h else ('#2a2550' if y < cy - 1 else '#1f1b42')
            if y == cy - h and (x - cx) > 0: col = '#5b5580'
            if dith(X, y, 0.55 + t*0.45): put(cl, X, y, col)
cl.save(f'{D}/sc-clouds.png')

# ---- foreground: the terrace at the top of the Crooked Spire ----
fg = img(W, H)
wall = Image.open(f'{SC}/wall.png').convert('RGBA'); floor = Image.open(f'{SC}/floor.png').convert('RGBA')
banner = Image.open(f'{SC}/banner.png').convert('RGBA')
PTOP = 160
for x0 in range(-20, W, wall.width):
    fg.alpha_composite(wall.crop((0, 8, wall.width, 8 + 20)), (x0, PTOP))
# merlons along the parapet, with gaps
for mx in range(-4, W, 26):
    for y in range(PTOP - 10, PTOP):
        for x in range(mx, mx + 15):
            if 0 <= x < W:
                c = '#272144' if y > PTOP - 9 else '#5b5580'
                if x == mx: c = '#7d76a6' if y > PTOP - 10 else c
                if x == mx + 14: c = '#18142e'
                put(fg, x, y, c)
for x in range(W): put(fg, x, PTOP, '#6f68a0'); put(fg, x, PTOP + 1, '#3a3466')
for x0 in range(-10, W, floor.width): fg.alpha_composite(floor, (x0, 180))
for bx in (18, 318):
    for y in range(PTOP - 26, PTOP - 22):
        for x in range(bx - 2, bx + 21): put(fg, x, y, '#3a2210')
    fg.alpha_composite(banner, (bx, PTOP - 22))
# warm pools of candlelight on the parapet and the floor
def pool(cx, cy, rx, ry, strength):
    for y in range(cy - ry, cy + ry):
        for x in range(cx - rx, cx + rx):
            if not (0 <= x < W and 0 <= y < H): continue
            p = fg.getpixel((x, y))
            if p[3] == 0: continue
            d = math.hypot((x - cx) / rx, (y - cy) / ry)
            if d < 1 and dith(x, y, (1 - d) ** 1.5 * strength):
                put(fg, x, y, mix('#%02x%02x%02x' % p[:3], '#ffb84a', 0.28))
for cx in (82, 274): pool(cx, 182, 46, 22, 0.55)
# candles: three per cluster, of different heights
CANDLE = ['#8a7a5c', '#c2b48f', '#e8dcc0', '#fff3d6']
candles = [(70, 12), (78, 18), (88, 9), (264, 10), (273, 17), (282, 12)]
for (x, h) in candles:
    base = 192
    for y in range(base - h, base):
        for dx in range(4): put(fg, x + dx, y, CANDLE[[1, 3, 2, 0][dx]])
    for dx in range(4): put(fg, x + dx, base - h, '#fff3d6')
    put(fg, x + 1, base - h - 1, '#1b1832')
    for dx in (-1, 0, 1, 2, 3, 4): put(fg, x + dx, base, '#8a7a5c')
fg.save(f'{D}/sc-fore.png')

# ---- candle flame: 4 frames, 6x10 each ----
fl = img(24, 10)
shapes = [
    ['..y...', '..oy..', '.ooy..', '.oyyo.', '.oyWo.', 'oyWWyo', 'oyWWyo', '.oyyo.', '..oo..', '..b...'],
    ['...y..', '..yo..', '..oyo.', '.oyyo.', '.oyWo.', 'oyWWyo', 'oyWWyo', '.oyyo.', '..oo..', '..b...'],
    ['......', '..y...', '.oyo..', '.oyyo.', 'ooyWo.', 'oyWWyo', 'oyWWyo', '.oyyo.', '..oo..', '..b...'],
    ['......', '...y..', '..oyo.', '.oyyo.', '.oWyoo', 'oyWWyo', 'oyWWyo', '.oyyo.', '..oo..', '..b...'],
]
FC = {'y': '#ffe9a8', 'o': '#ffb84a', 'W': '#ffffff', 'b': '#3f5fbf'}
for f, rows in enumerate(shapes):
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in FC: put(fl, f*6 + x, y, FC[ch])
fl.save(f'{D}/sc-flame.png')

# ---- the beacon's sweep ----
bm = img(120, 40)
for y in range(40):
    for x in range(120):
        d = abs(y - 20) / (2 + x * 0.16)
        if d < 1 and dith(x, y, (1 - d) * (1 - x / 120) * 0.8): put(bm, x, y, '#ffe9a8', 150)
bm.save(f'{D}/sc-beam.png')


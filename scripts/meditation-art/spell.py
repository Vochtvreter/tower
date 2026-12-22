"""The meditating Spellwright: base, breathing upper half, swaying hat tip and floating book (sw-*.png), and its ghost from lantern.ts's rows."""
import sys, math
D = sys.argv[1]
from paint import *
W, H = 128, 132
ROBE = ['#120c2a','#1a1240','#261a55','#3d2a80','#5338a8','#6a48cc','#8f70e6']
ROBE_DK = ['#0b0a14','#120c2a','#1a1240','#261a55','#3d2a80','#5338a8']
TEAL = ['#0f3a38','#1c5f5a','#2c8f85','#3fe0c5','#8ff5e2','#b8fff0']
COLLAR = ['#4b4778','#8a86a6','#aaa6c4','#cfc9dd','#ebe6f4']
PAGE = ['#8a7a5c','#c9b88f','#e8dcc0','#fff3d6','#ffffff']
WARMRIM = ('#ffb84a', 80)
O = 16  # everything sits 16px lower than the knight to leave room for the hat
def sh(pts): return [(x, y + O) for x, y in pts]
def bx(b): return (b[0], b[1] + O, b[2], b[3] + O)
c = Canvas(W, H)
ids = {}
def P(name, fn, ramp, **kw):
    ids[name] = c.n; c.part(fn, ramp, **kw)
# cushion (the same as his, in teal)
P('cushion', lambda d: d.ellipse(bx((10,98,118,114)), 1), ['#0b2a2e','#123e44','#1a5a60','#2c8f85','#3fc0b0','#8ff5e2'], soft=8, light=(0,-1), warm=WARMRIM)
P('cushion-band', lambda d: d.line(bx((14,103,114,103)), 1, 1), GOLD, flat=0.65, contour=False, spec=False)
for tx in (12, 114):
    P('tassel', lambda d, tx=tx: d.polygon(sh([(tx-2,104),(tx+2,104),(tx+3,112),(tx-3,112)]), 1), GOLD, soft=3)
# a stack of books beside her
P('book-a', lambda d: d.rectangle(bx((4,98,30,104)), 1), CLOTH, soft=3, warm=WARMRIM)
P('book-b', lambda d: d.rectangle(bx((7,92,28,98)), 1), BLUE, soft=3)
P('book-c', lambda d: d.rectangle(bx((5,86,27,92)), 1), ['#1c3a20','#2a5a30','#3a7a40','#5aa050','#8ad070'], soft=3)
P('pages', lambda d: (d.line(bx((8,95,26,95)),1,1), d.line(bx((8,101,28,101)),1,1), d.line(bx((7,89,25,89)),1,1)), PAGE, flat=0.7, contour=False, spec=False)
# robe pooled over the cushion, with folds
P('robe', lambda d: d.polygon(sh([(40,68),(88,68),(112,100),(100,110),(64,112),(28,110),(16,100)]), 1), ROBE, soft=14, warm=WARMRIM,
  tex=lambda x,y: -0.3 if (x in (34,35,52,53,76,77,94,95) and y > 84+O) else (0.12 if x in (36,54,78,96) and y > 84+O else 0))
P('hem', lambda d: d.line(sh([(18,101),(28,109),(64,111),(100,109),(110,101)]), 1, 2), GOLD, flat=0.55, contour=False, spec=False)
ids['upper'] = c.n
# upper body: breathes
P('sleeve-l', lambda d: d.polygon(sh([(44,46),(34,62),(28,86),(46,90),(52,62)]), 1), ROBE, soft=8)
P('sleeve-r', lambda d: d.polygon(sh([(84,46),(94,62),(100,86),(82,90),(76,62)]), 1), ROBE, soft=8, warm=WARMRIM)
P('torso', lambda d: d.polygon(sh([(48,42),(80,42),(88,84),(40,84)]), 1), ROBE, soft=12)
P('stripe', lambda d: d.rectangle(bx((62,48,66,84)), 1), TEAL, soft=3, light=(-1,0), contour=False)
P('sash', lambda d: d.rectangle(bx((44,68,84,72)), 1), GOLD, soft=3, light=(0,-1))
P('collar', lambda d: d.ellipse(bx((46,36,82,50)), 1), COLLAR, soft=6)
P('face', lambda d: d.ellipse(bx((52,22,76,44)), 1), ['#0b0a14','#0d0b18','#1b1832'], soft=6, contour=False, spec=False)
# the brim and the hat, tip leaning back
P('brim', lambda d: d.ellipse(bx((26,16,102,30)), 1), ROBE_DK, soft=5)
P('band', lambda d: d.polygon(sh([(44,12),(84,12),(86,20),(42,20)]), 1), TEAL, soft=3, light=(0,-1))
P('cone', lambda d: d.polygon(sh([(44,13),(84,13),(74,-6),(62,-14),(56,-6)]), 1), ROBE, soft=10)
# the closed eyes: soft lid arcs, a little teal light under them
for (x0) in (56, 68):
    for dx, dy in ((0,0),(1,1),(2,1),(3,0)): c.dot(x0+dx, 33+O+dy, '#2c8f85')
for rv in [(64,24+O)]: c.dot(*rv, '#b8fff0')
def split(keep):
    im = Image.new('RGBA', (W, H), (0,0,0,0))
    for y in range(H):
        for x in range(W):
            if c.px[y][x] and keep(c.owner[y][x]): im.putpixel((x,y), rgb(c.px[y][x])+(255,))
    return im
up = ids['upper']
split(lambda o: o >= up or o == -1).save(f'{D}/sw-upper.png')
split(lambda o: 0 <= o < up).save(f'{D}/sw-base.png')
# hat tip swaying (4 frames)
frames = Image.new('RGBA', (W*4, H), (0,0,0,0))
for f in range(4):
    p = Canvas(W, H); s = [0, 1, 2, 1][f]
    p.part(lambda d: d.polygon(sh([(60,-12),(66,-15),(78,-12+s),(92-s,-6+s*2),(96-s*2,0+s*2),(88,-2+s),(72,-6)]), 1), ROBE, soft=6, contour=False)
    p.part(lambda d: d.ellipse(bx((93-s*2,-2+s*2,98-s*2,3+s*2)), 1), TEAL, soft=2)
    frames.paste(p.save(f'{D}/sw-tip{f}.png'), (W*f, 0))
frames.save(f'{D}/sw-tip.png')
# the floating book: open, glyphs on its pages, 3 frames of a page lifting
bk = Image.new('RGBA', (44*3, 24), (0,0,0,0))
for f in range(3):
    b = Canvas(44, 24)
    b.part(lambda d: d.polygon([(2,6),(21,9),(21,22),(2,19)], 1), CLOTH, soft=3)
    b.part(lambda d: d.polygon([(42,6),(23,9),(23,22),(42,19)], 1), CLOTH, soft=3)
    b.part(lambda d: d.polygon([(4,5),(21,8),(21,20),(4,17)], 1), PAGE, soft=6, contour=False)
    b.part(lambda d: d.polygon([(40,5),(23,8),(23,20),(40,17)], 1), PAGE, soft=6, contour=False)
    for gy in (9, 12, 15):
        for gx in range(7, 19, 2):
            if (gx + gy + f) % 5: b.dot(gx, gy + (gx - 4) // 6, '#2c8f85')
        for gx in range(26, 38, 2):
            if (gx * 3 + gy) % 4: b.dot(gx, gy + (40 - gx) // 6, '#2c8f85')
    if f > 0:   # a page lifts and turns
        lift = [(22,8),(30,2 if f == 1 else 4),(36,1 if f == 1 else 6),(23,20)] if f == 1 else [(22,8),(16,2),(10,3),(21,20)]
        b.part(lambda d: d.polygon(lift, 1), PAGE, soft=4, contour=False)
    bk.paste(b.save(f'{D}/sw-book{f}.png'), (44*f, 0))
bk.save(f'{D}/sw-book.png')
# ghost: the standing spellwright as one pale shape
stand = open(sys.argv[2]).read().split('\n')
gh = Image.new('RGBA', (32, 32), (0,0,0,0))
for y,row in enumerate(stand[:32]):
    for x,ch in enumerate(row):
        if ch not in '. ' and x < 32: gh.putpixel((x,y), (159,247,230,255))
gh.save(f'{D}/sw-ghost.png')

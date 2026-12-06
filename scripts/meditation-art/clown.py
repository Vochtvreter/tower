import sys, math
D = sys.argv[1]
from paint import *
W, H = 128, 132
SUIT = ['#3a0c26','#5a1438','#7a1f56','#c23f86','#ff6fb5','#ff9ad0','#ffc8e6']
SUIT_DK = ['#1e0614','#3a0c26','#5a1438','#7a1f56','#c23f86','#ff6fb5']
FACE = ['#7a6e5e','#b9ad9c','#efe6d2','#fff8ea','#ffffff']
HAIR = ['#4a1e08','#7a3510','#b8501e','#ff8a3d','#ffb070','#ffd0a0']
NOSE = ['#5a0a14','#8a1424','#c8202e','#ff3a3a','#ff8a8a','#ffd0d0']
YEL = ['#5a3a08','#8a5a10','#c99a1c','#ffd23f','#ffe98a','#fff6c8']
NAVY = ['#06091e','#0b1030','#141d4a','#24347a','#3f5fbf','#84abf2']
WARMRIM = ('#ffb84a', 80)
O = 16  # sits as low as the spellwright, to leave room for the hat
def sh(pts): return [(x, y + O) for x, y in pts]
def bx(b): return (b[0], b[1] + O, b[2], b[3] + O)
c = Canvas(W, H)
ids = {}
def P(name, fn, ramp, **kw):
    ids[name] = c.n; c.part(fn, ramp, **kw)
# the cushion: a whoopee cushion, of course
P('cushion', lambda d: d.ellipse(bx((10,98,118,114)), 1), NOSE, soft=8, light=(0,-1), warm=WARMRIM)
P('cushion-band', lambda d: d.line(bx((14,103,114,103)), 1, 1), YEL, flat=0.65, contour=False, spec=False)
P('nozzle', lambda d: d.polygon(sh([(110,104),(122,100),(124,106),(114,110)]), 1), NOSE, soft=3)
# juggling pins and a horn beside the clown
P('pin-a', lambda d: (d.ellipse(bx((6,82,16,100)),1), d.rectangle(bx((9,74,13,84)),1), d.ellipse(bx((7,70,15,77)),1)), FACE, soft=4, warm=WARMRIM)
P('pin-a-band', lambda d: d.rectangle(bx((8,86,14,88)), 1), NOSE, flat=0.6, contour=False, spec=False)
P('pin-b', lambda d: (d.ellipse(bx((16,86,26,104)),1), d.rectangle(bx((19,78,23,88)),1), d.ellipse(bx((17,74,25,81)),1)), FACE, soft=4)
P('pin-b-band', lambda d: d.rectangle(bx((18,90,24,92)), 1), NAVY, flat=0.6, contour=False, spec=False)
P('bulb', lambda d: d.ellipse(bx((102,86,114,98)), 1), NOSE, soft=4, warm=WARMRIM)
P('horn', lambda d: d.polygon(sh([(110,90),(122,82),(126,84),(126,98),(122,100),(110,94)]), 1), YEL, soft=4, warm=WARMRIM)
# legs crossed, baggy trousers, big shoes poking out
P('leg-l', lambda d: d.line(sh([(50,86),(26,96)]), 1, 18), SUIT, soft=8, warm=WARMRIM)
P('leg-r', lambda d: d.line(sh([(78,86),(102,96)]), 1, 18), SUIT, soft=8, warm=WARMRIM)
P('shoe-l', lambda d: d.ellipse(bx((10,94,40,108)), 1), HAIR, soft=6, warm=WARMRIM)
P('shoe-r', lambda d: d.ellipse(bx((88,94,118,108)), 1), HAIR, soft=6, warm=WARMRIM)
# a ruffle of trouser over the lap, with polka dots
P('lap', lambda d: d.polygon(sh([(38,72),(90,72),(98,96),(64,102),(30,96)]), 1), SUIT, soft=12, warm=WARMRIM,
  tex=lambda x,y: 0.35 if ((x//6 + (y-O)//6) % 2 == 0 and x % 6 in (2,3) and (y-O) % 6 in (2,3)) else 0)
ids['upper'] = c.n
# upper body: breathes
P('sleeve-l', lambda d: d.line(sh([(42,50),(30,84)]), 1, 12), SUIT, soft=6)
P('sleeve-r', lambda d: d.line(sh([(86,50),(98,84)]), 1, 12), SUIT, soft=6, warm=WARMRIM)
P('cuff-l', lambda d: d.ellipse(bx((22,78,38,90)), 1), YEL, soft=4)
P('cuff-r', lambda d: d.ellipse(bx((90,78,106,90)), 1), YEL, soft=4, warm=WARMRIM)
P('glove-l', lambda d: d.ellipse(bx((22,84,36,96)), 1), FACE, soft=5)
P('glove-r', lambda d: d.ellipse(bx((92,84,106,96)), 1), FACE, soft=5, warm=WARMRIM)
P('torso', lambda d: d.rounded_rectangle(bx((42,44,86,82)), 10, 1), SUIT, soft=12,
  tex=lambda x,y: 0.4 if (x % 8 in (3,4) and (y-O) % 8 in (3,4) and ((x//8 + (y-O)//8) % 2 == 0)) else 0)
for by in (54, 64, 74):
    P('button', lambda d, by=by: d.ellipse(bx((61,by,67,by+6)), 1), YEL, soft=3)
P('ruff', lambda d: [d.ellipse(bx((40+i*6,38+(2 if i%2 else 0),52+i*6,50+(2 if i%2 else 0))), 1) for i in range(7)], FACE, soft=5)
# hair tufts either side, the face, the nose
P('hair-l', lambda d: [d.ellipse(bx((34+dx,14+dy,48+dx,28+dy)), 1) for dx, dy in ((0,0),(-6,6),(-2,12))], HAIR, soft=5)
P('hair-r', lambda d: [d.ellipse(bx((80+dx,14+dy,94+dx,28+dy)), 1) for dx, dy in ((0,0),(6,6),(2,12))], HAIR, soft=5, warm=WARMRIM)
P('face', lambda d: d.ellipse(bx((46,10,82,42)), 1), FACE, soft=10)
P('cheek-l', lambda d: d.ellipse(bx((50,26,56,31)), 1), ['#ff9aa4','#ffb4bc','#ffc8d0'], flat=0.4, contour=False, spec=False)
P('cheek-r', lambda d: d.ellipse(bx((72,26,78,31)), 1), ['#ff9aa4','#ffb4bc','#ffc8d0'], flat=0.4, contour=False, spec=False)
P('nose', lambda d: d.ellipse(bx((59,22,69,32)), 1), NOSE, soft=4)
P('mouth', lambda d: d.chord(bx((54,28,74,40)), 0, 180, 1), ['#5a0a14','#8a1424','#c8202e'], flat=0.5, contour=False, spec=False)
# the hat, a little cone, tipped
P('hat-brim', lambda d: d.ellipse(bx((50,6,78,14)), 1), NAVY, soft=4)
P('hat', lambda d: d.polygon(sh([(52,10),(76,10),(70,-6),(64,-12)]), 1), NAVY, soft=8,
  tex=lambda x,y: 0.4 if ((y-O) % 6 in (0,1)) else 0)
# the closed eyes: painted-on lids, smiling arcs, a diamond of greasepaint over each
for x0 in (53, 69):
    for dx, dy in ((0,1),(1,0),(2,0),(3,0),(4,1)): c.dot(x0+dx, 22+O+dy, '#141d4a')
    for dx, dy in ((2,-4),(1,-3),(3,-3),(2,-2)): c.dot(x0+dx, 22+O+dy, '#7a1f56')
c.dot(61, 24+O, '#ffffff')
for rv in [(42,60),(86,60),(28,92),(100,92)]: c.dot(rv[0], rv[1]+O, '#ffc8e6')
def split(keep):
    im = Image.new('RGBA', (W, H), (0,0,0,0))
    for y in range(H):
        for x in range(W):
            if c.px[y][x] and keep(c.owner[y][x]): im.putpixel((x,y), rgb(c.px[y][x])+(255,))
    return im
up = ids['upper']
split(lambda o: o >= up or o == -1).save(f'{D}/cl-upper.png')
split(lambda o: 0 <= o < up).save(f'{D}/cl-base.png')
# the pompom on the hat's tip, bobbing (4 frames)
frames = Image.new('RGBA', (W*4, H), (0,0,0,0))
for f in range(4):
    p = Canvas(W, H); s = [0, 1, 2, 1][f]
    p.part(lambda d: d.line(sh([(64,-12),(66+s,-14),(69+s*2,-13+s)]), 1, 2), NAVY, flat=0.6, contour=False, spec=False)
    p.part(lambda d: d.ellipse(bx((66+s*2,-16+s,74+s*2,-8+s)), 1), YEL, soft=4, contour=False)
    frames.paste(p.save(f'{D}/cl-pom{f}.png'), (W*f, 0))
frames.save(f'{D}/cl-pom.png')
# ghost: the standing clown as one pale shape
stand = open(sys.argv[2]).read().split('\n#\n')
gh = Image.new('RGBA', (32, 32), (0,0,0,0))
for part in stand:
    for y,row in enumerate(part.split('\n')[:32]):
        for x,ch in enumerate(row):
            if ch not in '. ' and x < 32: gh.putpixel((x,y), (255,200,230,255))
gh.save(f'{D}/cl-ghost.png')

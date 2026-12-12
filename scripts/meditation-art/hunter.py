"""The meditating Demon Hunter: base, breathing upper half and his scarf's end in the wind (dh-*.png), and its ghost from lantern.ts's rows."""
import sys
D = sys.argv[1]
from paint import *
W, H = 128, 132
COAT = ['#0d0b18','#1b1832','#2f2b52','#3e3a68','#4b4778','#6a659c','#8f8ac0']
COAT_DK = ['#0b0a14','#120f22','#1b1832','#2f2b52','#4b4778','#5d5890']
SCARF = ['#3a0c18','#5a1424','#8a2432','#b8323e','#d8434a','#ec6a5e']
WOOD = ['#2e1a10','#4a2a16','#6b3f1c','#8f5a2c','#a8743a']
HOLY = ['#8a5a1c','#c98a2b','#ffb84a','#ffd27a','#ffe9a8','#ffffff']
WARMRIM = ('#ffb84a', 80)
O = 14  # room above for the hat's crown
def sh(pts): return [(x, y + O) for x, y in pts]
def bx(b): return (b[0], b[1] + O, b[2], b[3] + O)
c = Canvas(W, H)
ids = {}
def P(name, fn, ramp, **kw):
    ids[name] = c.n; c.part(fn, ramp, **kw)
# cushion (the same as the others', in red)
P('cushion', lambda d: d.ellipse(bx((10,98,118,114)), 1), ['#2a0a14','#3e0e1c','#5a1424','#8a2432','#b8323e','#ec6a5e'], soft=8, light=(0,-1), warm=WARMRIM)
P('cushion-band', lambda d: d.line(bx((14,103,114,103)), 1, 1), GOLD, flat=0.65, contour=False, spec=False)
for tx in (12, 114):
    P('tassel', lambda d, tx=tx: d.polygon(sh([(tx-2,104),(tx+2,104),(tx+3,112),(tx-3,112)]), 1), GOLD, soft=3)
# the crossbow laid down beside him: stock, limbs and string
P('stock', lambda d: d.polygon(sh([(92,100),(124,94),(125,97),(93,103)]), 1), WOOD, soft=3, warm=WARMRIM)
P('limbs', lambda d: d.line(sh([(112,84),(116,96),(120,108)]), 1, 2), STEEL, soft=2)
P('string', lambda d: d.line(sh([(112,84),(104,97),(120,108)]), 1, 1), ['#c9b88f','#fff3d6'], flat=0.8, contour=False, spec=False)
# the long coat pooled round him, its skirts split
P('coat', lambda d: d.polygon(sh([(40,66),(88,66),(110,100),(100,110),(64,112),(28,110),(18,100)]), 1), COAT, soft=14, warm=WARMRIM,
  tex=lambda x,y: -0.3 if (x in (36,37,62,63,90,91) and y > 84+O) else (0.12 if x in (38,64,92) and y > 84+O else 0))
P('split', lambda d: d.line(sh([(64,86),(64,111)]), 1, 1), COAT_DK, flat=0.2, contour=False, spec=False)
ids['upper'] = c.n
# upper body: breathes
P('sleeve-l', lambda d: d.polygon(sh([(44,44),(34,60),(30,84),(48,88),(52,60)]), 1), COAT, soft=8)
P('sleeve-r', lambda d: d.polygon(sh([(84,44),(94,60),(98,84),(80,88),(76,60)]), 1), COAT, soft=8, warm=WARMRIM)
P('torso', lambda d: d.polygon(sh([(48,40),(80,40),(86,82),(42,82)]), 1), COAT, soft=12)
P('belt', lambda d: d.rectangle(bx((44,66,84,70)), 1), WOOD, soft=3, light=(0,-1))
P('scarf', lambda d: d.polygon(sh([(48,34),(80,34),(82,46),(68,52),(60,52),(46,46)]), 1), SCARF, soft=6)
# the Holy Cross held upright in both hands before him
P('hands', lambda d: d.ellipse(bx((54,70,74,80)), 1), COAT_DK, soft=4)
P('cross-post', lambda d: d.rectangle(bx((62,46,66,86)), 1), HOLY, soft=3, light=(-1,0))
P('cross-arm', lambda d: d.rectangle(bx((55,54,73,58)), 1), HOLY, soft=3, light=(0,-1))
P('face', lambda d: d.ellipse(bx((52,20,76,40)), 1), ['#0b0a14','#0d0b18','#1b1832'], soft=6, contour=False, spec=False)
# the wide-brimmed hat with its red band
P('brim', lambda d: d.ellipse(bx((22,14,106,26)), 1), COAT_DK, soft=5)
P('band', lambda d: d.polygon(sh([(44,10),(84,10),(86,17),(42,17)]), 1), SCARF, soft=3, light=(0,-1))
P('crown', lambda d: d.polygon(sh([(44,11),(84,11),(80,-6),(48,-6)]), 1), COAT, soft=10)
# the closed eyes, and the Cross's light on his face
for x0 in (56, 68):
    for dx, dy in ((0,0),(1,1),(2,1),(3,0)): c.dot(x0+dx, 30+O+dy, '#c98a2b')
c.dot(64, 52+O, '#ffffff')
def split(keep):
    im = Image.new('RGBA', (W, H), (0,0,0,0))
    for y in range(H):
        for x in range(W):
            if c.px[y][x] and keep(c.owner[y][x]): im.putpixel((x,y), rgb(c.px[y][x])+(255,))
    return im
up = ids['upper']
split(lambda o: o >= up or o == -1).save(f'{D}/dh-upper.png')
split(lambda o: 0 <= o < up).save(f'{D}/dh-base.png')
# the scarf's loose end in the wind (4 frames)
frames = Image.new('RGBA', (W*4, H), (0,0,0,0))
for f in range(4):
    p = Canvas(W, H); s = [0, 1, 2, 1][f]
    p.part(lambda d: d.polygon(sh([(46,40),(40,44),(32,46-s),(24,44-s*2),(20,48-s*2),(30,50-s),(42,48)]), 1), SCARF, soft=4, contour=False)
    frames.paste(p.save(f'{D}/dh-scarf{f}.png'), (W*f, 0))
frames.save(f'{D}/dh-scarf.png')
# ghost: the standing hunter as one pale shape
stand = open(sys.argv[2]).read().split('\n')
gh = Image.new('RGBA', (32, 32), (0,0,0,0))
for y,row in enumerate(stand[:32]):
    for x,ch in enumerate(row):
        if ch not in '. ' and x < 32: gh.putpixel((x,y), (255,138,122,255))
gh.save(f'{D}/dh-ghost.png')

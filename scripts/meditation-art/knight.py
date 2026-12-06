"""The meditating Knight: base, breathing upper half and swaying plume (kn-*.png), and its ghost from lantern.ts's rows."""
import sys, math
D = sys.argv[1]
from paint import *
W, H = 128, 116
WARMRIM = ('#ffb84a', 60)
def build(c, which):
    ids = {}
    def P(name, fn, ramp, **kw):
        before = c.n; c.part(fn, ramp, **kw); ids[name] = before
    if which in ('all',):
        # cushion
        P('cushion', lambda d: d.ellipse((10,98,118,114), 1), CLOTH, soft=8, light=(0,-1), warm=WARMRIM)
        P('cushion-band', lambda d: d.line((14,103,114,103), 1, 1), GOLD, flat=0.65, contour=False, spec=False)
        for tx in (12, 114):
            P('tassel', lambda d, tx=tx: d.polygon([(tx-2,104),(tx+2,104),(tx+3,112),(tx-3,112)], 1), GOLD, soft=3)
        # shield leaning on the left
        P('shield-rim', lambda d: d.polygon([(4,56),(36,51),(41,78),(23,111),(5,88)], 1), GOLD, soft=4, warm=WARMRIM)
        P('shield', lambda d: d.polygon([(7,58),(34,54),(38,78),(23,107),(8,87)], 1), BLUE, soft=10, contour=False)
        P('emblem', lambda d: (d.rectangle((17,68,25,84),1), d.rectangle((15,64,27,68),1), d.point([(16,63),(19,63),(22,63),(25,63)],1)), BONE, soft=3, contour=False)
        # sword planted on the right
        P('blade', lambda d: d.polygon([(109,44),(115,44),(115,104),(112,109),(109,104)], 1), BONE, soft=3, light=(-1,0))
        P('fuller', lambda d: d.line((112,46,112,100), 1, 1), STEEL, flat=0.35, contour=False, spec=False)
        P('grip', lambda d: d.rectangle((110,27,114,40), 1), LEATHER, soft=3, tex=lambda x,y: -0.35 if (y%3==0) else 0, light=(-1,0))
        P('guard', lambda d: (d.rectangle((101,40,123,43),1), d.rectangle((100,41,124,42),1)), GOLD, soft=3, light=(0,-1))
        P('pommel', lambda d: d.ellipse((108,20,116,28), 1), GOLD, soft=4)
        # legs, crossed
        P('thigh-r', lambda d: d.line((80,84,104,90), 1, 17), STEEL, soft=8, warm=WARMRIM)
        P('thigh-l', lambda d: d.line((48,84,24,90), 1, 17), STEEL, soft=8, warm=WARMRIM)
        P('shin-r', lambda d: d.line((104,95,62,102), 1, 12), STEEL_DK, soft=6, warm=WARMRIM, tex=lambda x,y: -0.2 if (x%6==0) else 0)
        P('shin-l', lambda d: d.line((24,95,66,102), 1, 12), STEEL, soft=6, warm=WARMRIM, tex=lambda x,y: -0.2 if (x%6==0) else 0)
        P('boot-r', lambda d: d.ellipse((54,97,70,106), 1), STEEL_DK, soft=5)
        P('boot-l', lambda d: d.ellipse((62,97,78,106), 1), STEEL_DK, soft=5)
        P('knee-l', lambda d: d.ellipse((14,81,32,98), 1), STEEL, soft=7, warm=WARMRIM)
        P('knee-r', lambda d: d.ellipse((96,81,114,98), 1), STEEL, soft=7, warm=WARMRIM)
        # tabard skirt over the lap
        P('skirt-trim', lambda d: d.polygon([(44,70),(84,70),(93,95),(64,100),(35,95)], 1), GOLD, soft=4, warm=WARMRIM)
        P('skirt', lambda d: d.polygon([(46,70),(82,70),(90,93),(64,97),(38,93)], 1), RED, soft=12, contour=False,
          tex=lambda x,y: -0.28 if (x in (52,53,64,65,76,77)) else (0.12 if x in (54,66,78) else 0))
        # forearms and hands resting on the knees
        P('forearm-l', lambda d: d.line((34,66,24,86), 1, 10), STEEL, soft=5)
        P('forearm-r', lambda d: d.line((94,66,104,86), 1, 10), STEEL, soft=5, warm=WARMRIM)
        P('hand-l', lambda d: d.ellipse((15,80,31,93), 1), STEEL_DK, soft=5, tex=lambda x,y: -0.3 if (x%3==0 and y>86) else 0)
        P('hand-r', lambda d: d.ellipse((97,80,113,93), 1), STEEL_DK, soft=5, tex=lambda x,y: -0.3 if (x%3==0 and y>86) else 0, warm=WARMRIM)
    if which in ('all',):
        ids['upper'] = c.n
        # upper body: breathes
        P('arm-l', lambda d: d.line((38,46,33,68), 1, 11), STEEL, soft=5)
        P('arm-r', lambda d: d.line((90,46,95,68), 1, 11), STEEL, soft=5, warm=WARMRIM)
        P('torso', lambda d: d.rounded_rectangle((40,38,88,75), 10, 1), STEEL, soft=14)
        P('tabard-trim', lambda d: d.polygon([(50,41),(78,41),(76,73),(52,73)], 1), GOLD, soft=3)
        P('tabard', lambda d: d.polygon([(52,42),(76,42),(74,73),(54,73)], 1), RED, soft=10, contour=False,
          tex=lambda x,y: -0.25 if x in (58,70) and y > 58 else 0)
        P('tower', lambda d: (d.rectangle((61,52,67,62),1), d.rectangle((59,49,69,52),1), d.point([(59,48),(62,48),(66,48),(69,48)],1), d.rectangle((63,58,65,62),0)), GOLD, soft=3, contour=False)
        P('belt', lambda d: d.rectangle((42,68,86,73), 1), LEATHER, soft=3, light=(0,-1))
        P('buckle', lambda d: d.rectangle((60,66,68,74), 1), GOLD, soft=3)
        P('buckle-hole', lambda d: d.rectangle((62,68,66,72), 1), LEATHER, flat=0.1, contour=False, spec=False)
        for side in (-1, 1):
            cx = 64 + side*30
            for i, (rx, ry, top) in enumerate([(16,10,32),(14,9,40),(12,7,48)]):
                P(f'pauldron{side}{i}', lambda d, cx=cx, rx=rx, ry=ry, top=top: d.ellipse((cx-rx, top, cx+rx, top+ry*2), 1), STEEL, soft=7,
                  warm=WARMRIM if side == 1 else None)
        P('gorget', lambda d: d.ellipse((48,31,80,45), 1), STEEL_DK, soft=6)
        # the great helm
        P('helm', lambda d: (d.rounded_rectangle((48,10,80,39), 7, 1), d.ellipse((48,4,80,24), 1)), STEEL, soft=12,
          tex=lambda x,y: 0.18 if x in (63,64) and y < 22 else 0)
        P('band', lambda d: d.rectangle((62,24,66,39), 1), STEEL, soft=3, light=(-1,0), bias=-0.15)
        P('visor', lambda d: d.rectangle((50,19,78,23), 1), ['#0b0a14','#0d0b18','#1b1832'], light=(0,1), soft=3, contour=False, spec=False)
        for (hx, hy) in [(x, y) for x in range(69, 78, 3) for y in range(27, 37, 3)]:
            c.dot(hx, hy, '#0d0b18')
        # eyes closed: the slit stays dark, only a faint lid line catches the moon
        for ex in (55, 56, 57, 71, 72, 73): c.dot(ex, 22, '#2f2b52')
        for rv in [(44,60),(84,60),(30,90),(98,90),(22,89),(106,89)]:
            c.dot(rv[0], rv[1], '#d8d4ee')
    return ids
c = Canvas(W, H)
ids = build(c, 'all')
up = ids['upper']
def split(keep):
    im = Image.new('RGBA', (W, H), (0,0,0,0))
    for y in range(H):
        for x in range(W):
            if c.px[y][x] and keep(c.owner[y][x], x, y): im.putpixel((x,y), rgb(c.px[y][x])+(255,))
    return im
upper = split(lambda o,x,y: o >= up or (o == -1))
base = split(lambda o,x,y: 0 <= o < up)
upper.save(f'{D}/kn-upper.png'); base.save(f'{D}/kn-base.png')
# plume: four frames swaying in the wind
frames = Image.new('RGBA', (W*4, H), (0,0,0,0))
for f in range(4):
    p = Canvas(W, H)
    sway = [0, 1, 2, 1][f]
    def curve(t):
        x0,y0 = 66,9; cx,cy = 46,0+sway; x1,y1 = 24-sway*2,30+sway
        return ((1-t)**2*x0 + 2*(1-t)*t*cx + t*t*x1, (1-t)**2*y0 + 2*(1-t)*t*cy + t*t*y1)
    def plume(d):
        for i in range(40):
            t = i/39; x,y = curve(t); r = 8.5 - 6*t*t
            d.ellipse((x-r, y-r*0.8, x+r, y+r*0.8), 1)
    p.part(plume, RED, soft=6, light=(0,-1), contour=False,
           tex=lambda x,y: -0.3 if ((x + 2*y + f) % 6 == 0) else (0.15 if (x+2*y+f)%6==3 else 0))
    p.part(lambda d: d.ellipse((60,3,72,12), 1), GOLD, soft=3)  # the plume's socket
    frames.paste(p.save(f'{D}/plume{f}.png'), (W*f, 0))
frames.save(f'{D}/kn-plume.png')
# ghost: the standing knight as one pale shape, for the imagined climbs
stand = open(sys.argv[2]).read().split('\n#\n')
gh = Image.new('RGBA', (32, 32), (0,0,0,0))
for part in stand:
    for y,row in enumerate(part.split('\n')[:32]):
        for x,ch in enumerate(row):
            if ch not in '. ' and x < 32: gh.putpixel((x,y), (194,190,219,255))
gh.save(f'{D}/kn-ghost.png')
prev = Image.new('RGBA', (W, H), (27,23,64,255))
prev.alpha_composite(base); prev.alpha_composite(Image.open(f'{D}/plume0.png')); prev.alpha_composite(upper)


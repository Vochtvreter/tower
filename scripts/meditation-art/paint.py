"""A small pixel painter: parts are masks (drawn with PIL, no smoothing), each
filled with a material ramp shaded by where it faces (moon up-left, candles
below), dithered with a 4x4 Bayer matrix, with dark contours where a part
lies over another."""
from PIL import Image, ImageDraw
import math
BAYER = [[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]]
def rgb(s): return tuple(int(s[i:i+2],16) for i in (1,3,5))
class Canvas:
    def __init__(s, w, h):
        s.w, s.h = w, h
        s.px = [[None]*w for _ in range(h)]   # colour
        s.owner = [[-1]*w for _ in range(h)]  # part id
        s.n = 0
    def mask(s, draw_fn):
        m = Image.new('1', (s.w, s.h), 0); d = ImageDraw.Draw(m); draw_fn(d)
        return [[m.getpixel((x,y)) for x in range(s.w)] for y in range(s.h)]
    def part(s, draw_fn, ramp, light=(-1,-1), soft=6, contour=True, warm=None, spec=True, tex=None, flat=None, bias=0.0):
        M = s.mask(draw_fn); pid = s.n; s.n += 1
        inside = lambda x,y: 0<=x<s.w and 0<=y<s.h and M[y][x]
        def run(x,y,dx,dy,lim):
            k = 1
            while k <= lim and inside(x+dx*k, y+dy*k): k += 1
            return k
        lx, ly = light
        for y in range(s.h):
            for x in range(s.w):
                if not M[y][x]: continue
                a = run(x,y,lx,ly,soft); b = run(x,y,-lx,-ly,soft)
                t = (b - a) / (a + b)            # +1 toward the light edge
                t = t*0.5 + 0.5 + bias
                if flat is not None: t = flat
                if tex: t += tex(x,y)
                n = len(ramp) - 1
                v = max(0, min(n, t*n))
                i = int(v); f = v - i
                if i < n and f > 0.5 + (BAYER[y%4][x%4] - 7.5) / 16 * 0.45: i += 1
                c = ramp[i]
                if spec and a == 1 and inside(x-lx*0, y+1) and run(x,y,0,-1,2) == 1 and run(x,y,-1,0,2) <= 2:
                    c = ramp[-1]
                if warm and b == 1 and y > warm[1]:
                    c = warm[0] if (x+y) % 3 else ramp[-2]
                old = s.owner[y][x]
                s.px[y][x] = c; s.owner[y][x] = pid
        if contour:
            # a dark line where this part ends over another part
            for y in range(s.h):
                for x in range(s.w):
                    if not M[y][x]: continue
                    for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
                        X,Y = x+dx,y+dy
                        if 0<=X<s.w and 0<=Y<s.h and not M[Y][X] and s.owner[Y][X] not in (-1, pid) and dy >= 0:
                            s.px[y][x] = contour if isinstance(contour,str) else '#120f22'; break
        return M
    def dot(s, x, y, c):
        if 0<=x<s.w and 0<=y<s.h: s.px[y][x] = c
    def save(s, path, scale=1):
        im = Image.new('RGBA', (s.w, s.h), (0,0,0,0))
        for y in range(s.h):
            for x in range(s.w):
                if s.px[y][x]: im.putpixel((x,y), rgb(s.px[y][x]) + (255,))
        if scale > 1: im = im.resize((s.w*scale, s.h*scale), Image.NEAREST)
        im.save(path); return im
STEEL = ['#120f22','#1f1b38','#2f2b52','#4b4778','#6a659c','#9a94c4','#d8d4ee']
STEEL_DK = ['#0b0a14','#151329','#1f1b38','#2f2b52','#4b4778','#6a659c']
RED = ['#3a0c18','#5a1424','#8a2432','#b8323e','#d8434a','#ec6a5e','#ff9a7a']
GOLD = ['#5a3a12','#8a5a1c','#c98a2b','#ffb84a','#ffd27a','#ffe9a8']
BLUE = ['#0e1534','#141e4a','#24347a','#3f5fbf','#5a86dd','#84abf2']
LEATHER = ['#1a0f0a','#2e1a10','#4a2a16','#6b3f1c','#8f5a2c']
CLOTH = ['#2a0a14','#4a1420','#7a2430','#a8323a','#c9414a','#e8705c']
BONE = ['#4b4778','#7b77aa','#a9a2cf','#d8d4ee','#ffffff']

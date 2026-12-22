"""The five demons of the pacts as pixel-art portraits, 64x64 art pixels, lit from the upper left like the game's
figures, each in its own colours round the colour the game gives it (DEMONS in src/game/data/pacts.ts): Vesh a
porcelain mask in a hood before bone organ pipes, Merrow a veiled bride crowned with thorns, Ossuar a drowned bell with
a skull for a clapper, Sahn-Ka an eye in the sun holding scales, Corvane a black sun with a corona of crow feathers.

Run: python3 scripts/pact-art/demons.py [out-folder] [--sheet]  (needs Pillow; out defaults to src/ui/pacts).
Writes <name>.png (the figure alone, for the vision's scene) and <name>-bg.png (on its niche, for the altar), one
pixel an art pixel; the page scales them up without smoothing. --sheet also writes sheet.png, all five at 4x."""
import math, os, sys
from kit import *

W = H = 64
HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
OUT = ARGS[0] if ARGS else os.path.join(HERE, '..', '..', 'src', 'ui', 'pacts')
SHEET = '--sheet' in sys.argv

INK = '#0a0710'          # outline, the deepest shadow
WARM = '#ffb84a'         # the torch's rim, as lanternKit's WARM

# ramps, darkest first
BONE = ['#1b1428', '#3a3150', '#6a6084', '#a69cbc', '#d8d0e6', '#f4f0fa']
LAV = ['#120c1e', '#241a38', '#3c2c58', '#5c4680', '#8a70ae', '#c8b0d8', '#efe2f6']
SKIN = ['#1c1a20', '#3a3a3e', '#68706a', '#a4ae9e', '#d4dccb', '#f4f6ea']
LEAF = ['#0c160c', '#16301a', '#244c26', '#3d7a34', '#7fbf5a', '#c4ec8a']
ROSE = ['#2a0610', '#5a0c1c', '#9a1a2a', '#d8343c', '#ff7a6a']
VERD = ['#071418', '#0d2a30', '#16474e', '#226e72', '#3a9c98', '#5ab0c8', '#a8e8e0']
BRONZE = ['#1c1008', '#3c2412', '#6a4220', '#9a6a34', '#c89a54', '#f0d08a']
SUN = ['#3a1a04', '#7a3a08', '#c06a10', '#f09a20', '#ffc84a', '#ffe9a8', '#fffbe8']
BLOOD = ['#12030a', '#2e0610', '#5e0c18', '#a01a22', '#e0302e', '#ff5a5a', '#ffb0a0']
SOOT = ['#050308', '#0e0a14', '#1a1422', '#2a2236', '#3e3450']


def backdrop(cv, col, kind='arch'):
    """A dark niche, lit faintly in the demon's colour from behind its head."""
    dark = ['#06040a', '#0c0814', '#140e20', mix('#140e20', col, 0.25), mix('#1c1428', col, 0.45)]
    for y in range(H):
        for x in range(W):
            d = math.hypot((x - 32) / 1.0, (y - 26) / 1.15) / 40
            cv.put(x, y, ramp(dark, 1 - d * 1.15, x, y))
    for i in range(30):                                     # embers / motes
        x, y = int(hsh(i, 1, 7) * W), int(hsh(i, 2, 7) * H)
        if hsh(i, 3, 7) < 0.5:
            cv.put(x, y, mix('#140e20', col, 0.55 + 0.4 * hsh(i, 4, 7)))


def finish(cv, px, rimcol=WARM):
    cv.outline(px, INK)


# ---------------------------------------------------------------- Vesh, the Hollow Choir
def vesh(cv):
    # organ pipes of bone fanning out behind
    pipes = set()
    for i, (x, top) in enumerate([(14, 14), (19, 8), (24, 4), (40, 4), (45, 8), (50, 14)]):
        p = rect(x - 2, top, x + 2, 44)
        pipes |= p
        cv.shade(p, BONE, lift=-0.15, centre=(x, 20))
        for (px_, py_) in p:                                 # flutes in each pipe
            if py_ == top + 4 or py_ == top + 5:
                cv.put(px_, py_, BONE[0] if abs(px_ - x) < 2 else BONE[1])
        cv.put(x - 2, top, BONE[4]); cv.put(x - 1, top, BONE[5])
    cv.outline(pipes, INK)
    # the robe, shoulders falling wide
    robe = poly([(32, 14), (44, 22), (52, 40), (60, 64), (4, 64), (12, 40), (20, 22)])
    cv.shade(robe, LAV[:6], lift=-0.22, centre=(26, 30))
    for k in range(5):                                       # folds
        x0 = 14 + k * 9
        for y in range(44, 64):
            x = x0 + (y - 44) * (k - 2) * 0.18
            if (int(x), y) in robe:
                cv.put(x, y, LAV[1])
                if (int(x) - 1, y) in robe and dith(int(x), y, 0.5):
                    cv.put(x - 1, y, LAV[4])
    # the hood
    hood = ellipse(32, 25, 13, 15) | poly([(19, 28), (45, 28), (48, 44), (16, 44)])
    cv.shade(hood, LAV[:6], lift=-0.08, centre=(28, 22))
    cv.rim(hood, LAV[5], side=(-1, 0))
    # the hollow: a void opening in the hood
    void = ellipse(32, 29, 8.5, 12.5)
    cv.fill(void, '#05030a')
    for (x, y) in void:                                      # inner shadow lip
        if (x - 1, y) not in void or (x, y - 1) not in void:
            cv.put(x, y, LAV[1])
    # a porcelain mask in the void, cracked, its eyes and singing mouth hollow and lit from within
    MASK = ['#2a2436', '#5a5470', '#9a94b0', '#d0cade', '#f4f0fa']
    mask = ellipse(32, 28, 6, 8) | poly([(26.5, 29), (37.5, 29), (34, 38), (30, 38)])
    cv.shade(mask, MASK, lift=0.05, centre=(31, 26))
    cv.outline(mask, INK)
    for ex in (29, 35):
        eye = poly([(ex - 2, 26), (ex + 2, 26), (ex + 1, 28), (ex - 1, 28)])
        cv.fill(eye, '#000000')
        cv.put(ex, 27, LAV[5])
    mouth = ellipse(32, 33.5, 1.6, 2.6)
    cv.fill(mouth, '#000000')
    cv.put(32, 34, LAV[5])
    for (x, y) in [(33, 20), (34, 21), (34, 22), (35, 23), (36, 24)]:
        cv.put(x, y, MASK[1])
    for (x, y) in [(27, 30), (27, 31), (28, 32)]:
        cv.put(x, y, MASK[1])
    # tears of light from the eye holes
    for (x, y0) in [(29, 29), (35, 29)]:
        for k in range(3):
            cv.put(x, y0 + k, LAV[5] if k < 2 else LAV[4])
    cv.glow(32, 28, 13, LAV[5], k=0.22)
    # the hymn: rings of sound rising out of the void
    for r, a in [(15, 0.9), (19, 0.6), (23, 0.35)]:
        for t in range(0, 360, 3):
            th = math.radians(t)
            if not (200 < t < 340):
                continue
            x, y = 32 + r * math.cos(th), 26 + r * 0.75 * math.sin(th)
            if (int(round(x)), int(round(y))) not in hood and dith(int(x), int(y), a):
                cv.put(x, y, LAV[5] if a > 0.5 else LAV[4])
    # a chain of small skulls round the neck: the choir
    for i, x in enumerate(range(19, 47, 5)):
        y = 45 + int(2.5 * math.sin((x - 32) / 9 * 1.4) ** 2 * 0) + abs(x - 32) // 6
        sk = rect(x - 2, y - 2, x + 2, y + 1) | rect(x - 1, y + 2, x + 1, y + 2)
        sk -= {(x - 2, y - 2), (x + 2, y - 2)}
        cv.fill(sk, BONE[4])
        cv.rim(sk, BONE[5])
        for (a, b) in sk:
            if b == y + 1 or a == x + 2:
                cv.put(a, b, BONE[3])
        cv.outline(sk, INK)
        cv.put(x - 1, y - 1, INK); cv.put(x + 1, y - 1, INK); cv.put(x - 1, y, LAV[2]); cv.put(x + 1, y, LAV[2])
        cv.put(x, y + 2, BONE[2])
    finish(cv, robe | hood)


# ---------------------------------------------------------------- Merrow, the Thorn Bride
def merrow(cv):
    # the veil behind, falling to the shoulders, pale and see-through
    veil = poly([(32, 6), (46, 14), (54, 40), (58, 64), (6, 64), (10, 40), (18, 14)])
    VEIL = ['#1c2420', '#33403a', '#55665a', '#8a9c8c', '#c4d4c0', '#eef6e8']
    for (x, y) in veil:
        fold = 0.12 * math.sin((x - 32) * 0.55 + y * 0.04)
        v = 0.42 - (x - 32) / 55 - (y - 30) / 160 + fold
        cv.put(x, y, ramp(VEIL, v, x, y))
    cv.rim(veil, VEIL[5])
    cv.outline(veil, INK)
    # the dress
    dress = poly([(22, 46), (42, 46), (54, 64), (10, 64)])
    cv.shade(dress, LEAF[:5], lift=-0.12)
    # neck and face
    neck = rect(30, 37, 34, 46) | rect(29, 44, 35, 47)
    cv.shade(neck, SKIN, lift=-0.18)
    for x in range(30, 35):
        cv.put(x, 39, SKIN[1]); cv.put(x, 40, SKIN[2] if x < 32 else SKIN[1])
    face = ellipse(32, 28, 8, 8) | poly([(24, 28), (40, 28), (36.5, 36), (32.5, 39), (31.5, 39), (27.5, 36)])
    cv.shade(face, SKIN, lift=0.1, centre=(30, 27))
    cv.rim(face, SKIN[5], side=(-1, 0))
    # closed eyes weeping blood
    for ex in (28, 36):
        cv.put(ex - 2, 27, SKIN[2]); cv.put(ex - 1, 26, SKIN[2]); cv.put(ex, 26, SKIN[2]); cv.put(ex + 1, 26, SKIN[2])
        cv.put(ex - 1, 29, SKIN[1]); cv.put(ex, 30, SKIN[0]); cv.put(ex + 1, 29, SKIN[1])
        cv.put(ex - 2, 28, SKIN[2]); cv.put(ex + 2, 28, SKIN[2])
    for (x, y0, n) in [(28, 31, 6), (36, 31, 4)]:
        for k in range(n):
            cv.put(x + (1 if k > 3 else 0), y0 + k, ROSE[3] if k < n - 1 else ROSE[2])
    cv.put(32, 32, SKIN[2]); cv.put(32, 33, SKIN[2]); cv.put(33, 33, SKIN[1])
    # lips dark red
    cv.put(31, 35, ROSE[2]); cv.put(32, 35, ROSE[3]); cv.put(33, 35, ROSE[2]); cv.put(32, 36, ROSE[1])
    # hair falling at the sides, dark green-black
    hair = (poly([(22, 20), (25, 18), (23.5, 40), (21, 50), (18, 40)]) | poly([(42, 20), (39, 18), (40.5, 40), (43, 50), (46, 40)]))
    hair |= {(x, y) for (x, y) in ellipse(32, 23, 9, 5) if y <= 23 - abs(x - 32) * 0.15}
    cv.shade(hair, ['#060a08', '#0e1a12', '#1a3020', '#2a4a30', '#3d6a40'], lift=0.0, centre=(30, 22))
    for x in range(26, 39):                                  # parting
        if abs(x - 32) < 1:
            cv.put(x, 20, '#060a08'); cv.put(x, 21, '#060a08')
    finish(cv, face | neck | hair)
    # vines with thorns twining over the shoulders and the dress
    vines = set()
    for s in (-1, 1):
        pts = [(32 + s * 3, 42), (32 + s * 9, 46), (32 + s * 14, 50), (32 + s * 12, 56), (32 + s * 18, 60), (32 + s * 22, 64)]
        vines |= curve(pts, 2)
    vines |= curve([(24, 48), (30, 52), (34, 50), (40, 55), (36, 60), (28, 62)], 2)
    cv.fill(vines, LEAF[2])
    cv.rim(vines, LEAF[4], side=(0, -1))
    for i, (x, y) in enumerate(sorted(vines)):
        if hsh(x, y, 3) < 0.12:
            cv.put(x, y - 1, LEAF[1]); cv.put(x + (1 if hsh(x, y, 4) < 0.5 else -1), y - 2, '#d8e8b8')
    # the crown of thorns over the brow, a rose in it
    crown = curve([(21, 22), (26, 18), (32, 17), (38, 18), (43, 22)], 2)
    cv.fill(crown, LEAF[1]); cv.rim(crown, LEAF[3], side=(0, -1))
    for x in range(22, 43, 3):
        y = min(y for (cx, y) in crown if cx == x) if any(cx == x for (cx, _) in crown) else 18
        cv.put(x, y - 1, LEAF[3]); cv.put(x, y - 2, '#d8e8b8')
    for (rx, ry, r) in [(32, 15, 3), (24, 19, 2), (40, 19, 2)]:
        rose = ellipse(rx, ry, r, r - 0.3)
        cv.shade(rose, ROSE, lift=0.1)
        cv.outline(rose, INK)
        cv.put(rx, ry, ROSE[1]); cv.put(rx - 1, ry - 1, ROSE[4])
    # a bouquet of roses held at the foot
    for (rx, ry) in [(26, 58), (32, 56), (38, 58), (29, 62), (35, 62)]:
        rose = ellipse(rx, ry, 3, 2.6)
        cv.shade(rose, ROSE, lift=0.05)
        cv.outline(rose, INK)
        cv.put(rx, ry, ROSE[1]); cv.put(rx + 1, ry - 1, ROSE[1]); cv.put(rx - 1, ry - 1, ROSE[4])
    cv.glow(32, 58, 9, ROSE[3], k=0.25)


# ---------------------------------------------------------------- Ossuar, the Drowned Bell
def ossuar(cv):
    # the chain it hangs from
    for y in range(0, 12):
        if y % 4 < 2:
            cv.put(31, y, BRONZE[2]); cv.put(32, y, BRONZE[3]); cv.put(33, y, BRONZE[1])
        else:
            cv.put(30, y, BRONZE[1]); cv.put(34, y, BRONZE[1]); cv.put(32, y, INK)
    # the bell: crown, shoulder, waist, flaring lip
    prof = [(0, 4), (2, 7), (5, 10), (10, 11), (18, 12.5), (26, 15), (32, 19), (36, 23), (38, 24)]
    top = 10
    left = [(32 - w, top + y) for (y, w) in prof]
    right = [(32 + w, top + y) for (y, w) in reversed(prof)]
    bell = poly(left + right)
    cv.shade(bell, VERD, lift=0.0, centre=(27, 26), span=1.2)
    # bronze shows where the verdigris wore off
    for (x, y) in bell:
        if hsh(x, y, 9) < 0.08 and (x, y - 1) in bell:
            cv.put(x, y, BRONZE[3] if x < 30 else BRONZE[2])
    # bands round the bell
    for yy in (16, 33, 44):
        for (x, y) in bell:
            if y == yy:
                cv.put(x, y, VERD[1]);
                if (x, y - 1) in bell:
                    cv.put(x, y - 1, VERD[4] if x < 32 else VERD[3])
    cv.rim(bell, VERD[6])
    # a rune cast in the bell
    for (x, y) in line(28, 21, 32, 28) | line(36, 21, 32, 28) | line(32, 28, 32, 31):
        cv.put(x, y, VERD[0])
    # barnacles
    for i in range(16):
        x, y = int(14 + hsh(i, 1, 2) * 36), int(30 + hsh(i, 2, 2) * 16)
        if (x, y) in bell and (x + 1, y) in bell:
            cv.put(x, y, '#d8d0c0'); cv.put(x + 1, y, '#8a8478'); cv.put(x, y + 1, '#5a564c')
    cv.outline(bell, INK)
    # the mouth: dark inside, a skull for a clapper with drowned eyes
    mouth = ellipse(32, 47, 22, 3.5)
    inside = {(x, y) for (x, y) in mouth if y >= 46}
    cv.fill(inside, '#03070a')
    skull = ellipse(32, 47, 6, 6) | rect(29, 50, 35, 54)
    cv.shade(skull, BONE, lift=0.05, centre=(31, 46))
    cv.outline(skull, INK)
    for ex in (29, 35):
        cv.fill(ellipse(ex, 48, 1.5, 1.6), '#020406')
        cv.put(ex, 48, '#a8ffff');
    cv.glow(29, 48, 5, '#5ae8e0', k=0.6); cv.glow(35, 48, 5, '#5ae8e0', k=0.6)
    cv.put(32, 50, INK)
    for x in range(30, 35):
        cv.put(x, 53, INK if x % 2 else BONE[3])
    # seaweed hanging from the lip
    for i, x0 in enumerate([12, 17, 23, 41, 47, 52]):
        n = 6 + int(hsh(i, 5, 1) * 9)
        for k in range(n):
            x = x0 + round(1.3 * math.sin(k * 0.8 + i))
            cv.put(x, 47 + k, LEAF[2] if k % 3 else LEAF[3])
            cv.put(x + 1, 47 + k, LEAF[1])
    # drips and bubbles
    for (x, y) in [(20, 58), (44, 60), (32, 60), (26, 63), (38, 63)]:
        cv.put(x, y, VERD[5]); cv.put(x, y - 1, VERD[3])
    for (x, y, r) in [(10, 30, 1.6), (54, 24, 1.4), (50, 12, 1.0), (14, 14, 1.2)]:
        for (px_, py_) in ring(x, y, r - 0.6, r + 0.4):
            cv.put(px_, py_, VERD[5])
        cv.put(x - 0.5, y - 0.6, '#ffffff')


# ---------------------------------------------------------------- Sahn-Ka, the Weighing Sun
def sahnka(cv):
    cx, cy = 32, 25
    # rays, long and short in turn, gently waved
    rays = set()
    for i in range(16):
        th = i / 16 * 2 * math.pi + 0.1
        L = 22 if i % 2 == 0 else 17
        w = 3.2 if i % 2 == 0 else 2.4
        tip = (cx + L * math.cos(th), cy + L * math.sin(th))
        a = (cx + 11 * math.cos(th + w / 11), cy + 11 * math.sin(th + w / 11))
        b = (cx + 11 * math.cos(th - w / 11), cy + 11 * math.sin(th - w / 11))
        rays |= poly([a, tip, b])
    for (x, y) in rays:
        d = math.hypot(x - cx, y - cy)
        cv.put(x, y, ramp(SUN[1:6], 1 - (d - 11) / 12 - (x - cx) / 70, x, y))
    cv.outline(rays, INK)
    disc = ellipse(cx, cy, 13, 13)
    cv.shade(disc, SUN, lift=0.12, centre=(cx - 1, cy - 1))
    ringp = ring(cx, cy, 11.2, 12.4)
    cv.fill(ringp, SUN[2])
    for (x, y) in ringp:
        if (x - cx) + (y - cy) < -4:
            cv.put(x, y, SUN[5])
    cv.outline(disc, INK)
    # the eye: lids, white, gold iris, a slit
    eye = {(x, y) for (x, y) in ellipse(cx, cy, 8.5, 4.2)}
    cv.fill(eye, '#fff7e0')
    for (x, y) in eye:
        if (x, y - 1) not in eye:
            cv.put(x, y, SUN[1])
        elif (x, y - 2) not in eye:
            cv.put(x, y, '#d8c8a0')
    iris = ellipse(cx, cy, 3.4, 3.4) & eye
    cv.shade(iris, ['#5a2a04', '#a05a08', '#e09a20', '#ffd060'], lift=0.0)
    for y in range(cy - 3, cy + 4):
        cv.put(cx, y, INK)
    cv.put(cx - 1, cy - 1, '#ffffff')
    lid = curve([(cx - 9, cy), (cx - 4, cy - 6), (cx + 4, cy - 6), (cx + 9, cy)], 1) | curve([(cx - 9, cy), (cx - 4, cy + 5), (cx + 4, cy + 5), (cx + 9, cy)], 1)
    cv.fill(lid, SUN[0])
    for k, x in enumerate(range(cx - 6, cx + 7, 3)):            # lashes
        cv.put(x, cy - 7, SUN[1])
    cv.glow(cx, cy, 30, SUN[4], k=0.25)
    # the balance hanging from the sun
    cv.fill(line(32, 38, 32, 43, 1), BRONZE[2])
    beam = line(12, 45, 52, 43, 2)
    cv.fill(beam, BRONZE[3]); cv.rim(beam, BRONZE[5], side=(0, -1)); cv.outline(beam, INK)
    for (bx, by, drop) in [(13, 45, 12), (51, 43, 7)]:       # one pan sinks lower: something is weighed
        for (x0, x1) in [(-5, 0), (5, 0)]:
            cv.fill(line(bx, by + 1, bx + x0, by + drop, 1), BRONZE[2])
        pan = poly([(bx - 7, by + drop), (bx + 7, by + drop), (bx + 4, by + drop + 3), (bx - 4, by + drop + 3)])
        cv.shade(pan, BRONZE, lift=0.05)
        cv.outline(pan, INK)
    # on the low pan, a heart; on the high, a feather
    heart = ellipse(11.5, 54, 1.7, 1.7) | ellipse(14.5, 54, 1.7, 1.7) | poly([(9.8, 54.5), (16.2, 54.5), (13, 58)])
    heart = {(x, y) for (x, y) in heart if y < 57}
    cv.shade(heart, ROSE, lift=0.1); cv.outline(heart, INK)
    feather = line(49, 49, 54, 45, 1)
    cv.fill(feather, '#f4f0fa'); cv.put(53, 46, '#a69cbc'); cv.put(50, 48, '#a69cbc')


# ---------------------------------------------------------------- Corvane, the Black Sun
def corvane(cv):
    cx, cy = 32, 29
    # a corona of crow feathers, ragged
    feathers = set()
    tips = []
    for i in range(22):
        th = i / 22 * 2 * math.pi + 0.15
        L = 24 + 5 * hsh(i, 1, 4) - (4 if i % 2 else 0)
        w = 0.17
        tip = (cx + L * math.cos(th), cy + L * 0.95 * math.sin(th))
        a = (cx + 14 * math.cos(th + w), cy + 14 * math.sin(th + w))
        m = (cx + (L - 5) * math.cos(th + w * 0.6), cy + (L - 5) * math.sin(th + w * 0.6))
        b = (cx + 14 * math.cos(th - w), cy + 14 * math.sin(th - w))
        f = poly([a, m, tip, b])
        feathers |= f
        tips.append(f)
    # the red fire behind the feathers
    for y in range(H):
        for x in range(W):
            d = math.hypot(x - cx, y - cy)
            if 13 < d < 30 and (x, y) not in feathers:
                a = max(0, 1 - abs(d - 17) / 11)
                if a > 0.22 or (a > 0.12 and dith(x, y, 0.5)):
                    cv.put(x, y, ramp(BLOOD[1:6], a, x, y))
    for f in tips:
        cv.shade(f, SOOT, lift=0.1, centre=(cx, cy), span=1.3)
        cv.rim(f, BLOOD[3], side=(1, 0))
        for (x, y) in f:                                     # the quill
            if hsh(x, y, 6) < 0.05:
                cv.put(x, y, SOOT[4])
    cv.outline(feathers, INK)
    # the black disc
    disc = ellipse(cx, cy, 14, 14)
    cv.fill(disc, '#040205')
    rimp = ring(cx, cy, 12.6, 14.2)
    for (x, y) in rimp:
        k = 0.5 + 0.5 * ((x - cx) * 0.3 - (y - cy) * 0.9) / 14
        cv.put(x, y, ramp(BLOOD[3:], k, x, y))
    cv.outline(disc, INK)
    # the maw: a jagged mouth across the black, lit from within
    maw = poly([(20, 33), (26, 30), (32, 31), (38, 30), (44, 33), (40, 39), (32, 41), (24, 39)])
    for (x, y) in maw:
        v = 1 - math.hypot((x - 32) / 12, (y - 35) / 6)
        cv.put(x, y, ramp(BLOOD[1:7], v * 1.2, x, y))
    teeth = set()
    for x in range(21, 44, 3):
        ytop = min((y for (mx, y) in maw if mx == x), default=31)
        teeth |= poly([(x - 1.2, ytop), (x + 1.2, ytop), (x, ytop + 3.5)])
    for x in range(23, 42, 3):
        ybot = max((y for (mx, y) in maw if mx == x), default=39)
        teeth |= poly([(x - 1.2, ybot + 1), (x + 1.2, ybot + 1), (x, ybot - 2.5)])
    cv.fill(teeth, '#e8dcd0')
    for (x, y) in teeth:
        if (x + 1, y) not in teeth:
            cv.put(x, y, '#9a8c80')
    cv.glow(32, 35, 10, BLOOD[5], k=0.45)
    # two eyes, slanted, burning
    for s in (-1, 1):
        e = poly([(32 + s * 3, 24), (32 + s * 10, 21), (32 + s * 9, 25)])
        cv.fill(e, BLOOD[5])
        cv.put(32 + s * 8, 23, '#ffffff'); cv.put(32 + s * 7, 23, BLOOD[6])
        cv.glow(32 + s * 7, 23, 6, BLOOD[5], k=0.5)
    # a crow's beak jutting from the brow, as a crest
    beak = poly([(29, 13), (35, 13), (32, 20)])
    cv.fill(beak, SOOT[2]); cv.rim(beak, BLOOD[4]); cv.outline(beak, INK)


DEMONS = [('vesh', vesh, '#c8b0d8'), ('merrow', merrow, '#7fbf5a'), ('ossuar', ossuar, '#5ab0c8'),
          ('sahnka', sahnka, '#ffc84a'), ('corvane', corvane, '#ff5a5a')]

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    from PIL import Image
    sheet = Image.new('RGBA', (W * 4 * 5 + 16 * 4, H * 4), (20, 14, 30, 255))
    for i, (name, paint, col) in enumerate(DEMONS):
        cv = Canvas(W, H)
        paint(cv)
        cv.save(os.path.join(OUT, f'{name}.png'), 1)
        bg = Canvas(W, H)
        backdrop(bg, col)
        bg.c.update(cv.c)
        bg.save(os.path.join(OUT, f'{name}-bg.png'), 1)
        sheet.paste(bg.save(os.path.join(OUT, f'{name}-bg.png'), 1).resize((W * 4, H * 4), Image.NEAREST), (i * (W * 4 + 16), 0))
    if SHEET:
        sheet.save(os.path.join(OUT, 'sheet.png'))

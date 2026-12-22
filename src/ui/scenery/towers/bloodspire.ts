/**
 * The Blood Spire's own scenery pieces (the owner's design page "The Blood Moon", rooms): the Crooked Spire's hall
 * as the red moon rebuilt it. The stone, the torches and the floor are the pale tower's own; what is new has grown
 * into it or broken out of it: a shattered window on the bleeding moon, cracks that glow, veins in the wall, bricks
 * fallen out, the banner in shreds, bones, candles and a rune circle on the floor.
 */

import { line, mix, pic, put, get, rect, rng } from '../paint';
import type { Pic } from '../paint';
import { bannerPiece, windowPiece } from '../pieces';
import type { SceneryTheme } from '../pieces';

/** The bleeding moon's five steps, darkest first. */
const MOON = ['#2a0a14', '#5a1020', '#8a2432', '#c22a3a', '#ff7a6a'];
const VEIN = '#3a0a16';
const VEIN_DEEP = '#1e0610';
const VEIN_NODE = '#8a1424';
const CRACK = '#ff3446';
const CRACK_HOT = '#ffd0c0';
const BAR = '#1a080c';
const SHARD = '#7a3a48';
const SHARD_HI = '#c08a94';

/**
 * The hall's pointed window, shattered: the pale window's stone surround, the red night and the bleeding moon
 * through it, one stump of its mullion, a bar bent outward and teeth of glass left in the frame.
 */
function brokenWindow(t: SceneryTheme): Pic {
  const p = windowPiece(t, false);
  const deep = t.dressed[0];
  const top = 3;
  const bottom = p.h - 5;
  // the opening, row by row: from the middle out to the reveal (the surround's dark inner edge)
  const span: Record<number, [number, number]> = {};
  for (let y = top; y <= bottom; y++) {
    let a = 11;
    let b = 12;
    while (a > 0 && get(p, a - 1, y, false) !== deep) a--;
    while (b < p.w - 1 && get(p, b + 1, y, false) !== deep) b++;
    // a jamb's joint paints over the reveal on its row: the opening there is the row above's
    if ((a <= 0 || b >= p.w - 1) && span[y - 1]) [a, b] = span[y - 1];
    else if (a <= 0 || b >= p.w - 1) continue;
    span[y] = [a, b];
    const f = (y - top) / (bottom - top);
    const sky = mix('#1a0408', '#6a1018', Math.floor(f * 6) / 5);
    for (let x = a; x <= b; x++) put(p, x, y, sky, false);
  }
  const inside = (x: number, y: number) => !!span[y] && x >= span[y][0] && x <= span[y][1];
  const dot = (x: number, y: number, c: string) => inside(x, y) && put(p, x, y, c, false);
  // the moon, large and low, bleeding from its rim
  const [md, ms, mb, ml, mh] = MOON;
  const disk = ['..lll..', '.lhhbb.', 'lhhbbbs', 'lhbbbss', 'lbbbsss', '.bbsss.', '..sss..'];
  const key: Record<string, string> = { l: ml, h: mh, b: mb, s: ms, d: md };
  disk.forEach((row, yy) => [...row].forEach((k, xx) => k !== '.' && dot(9 + xx, 15 + yy, key[k])));
  for (const [x, y, n] of [[10, 22, 4], [13, 22, 7], [15, 21, 3]]) for (let k = 0; k < n; k++) dot(x, y + k, k === n - 1 ? mb : ms);
  // its light on the night round it
  for (const [x, y] of [[8, 17], [8, 18], [16, 17], [12, 14], [11, 14], [16, 19]]) dot(x, y, mix('#6a1018', ml, 0.4));
  // the mullion's stump and a bar bent away
  for (let y = bottom - 7; y <= bottom; y++) {
    dot(11, y, BAR);
    dot(12, y, mix(BAR, '#000000', 0.3));
  }
  line(p, 16, bottom, 19, 26, (x, y) => (inside(x, y) ? BAR : null));
  // teeth of glass left in the frame: up from the sill, in from the jambs
  const r = rng(77);
  for (let x = (span[bottom]?.[0] ?? 4) ; x <= (span[bottom]?.[1] ?? 19); x += 2) {
    const len = 1 + Math.floor(r() * 5);
    for (let k = 0; k < len; k++) dot(x + (k > 2 ? 1 : 0), bottom - k, k === len - 1 ? SHARD_HI : SHARD);
  }
  for (let y = 14; y < bottom - 6; y += 5) {
    const s = span[y];
    if (!s) continue;
    const len = 1 + Math.floor(r() * 3);
    for (let k = 0; k < len; k++) {
      dot(s[0] + k, y + (k > 1 ? 1 : 0), k === len - 1 ? SHARD_HI : SHARD);
      if (r() < 0.6) dot(s[1] - k, y + 2, SHARD);
    }
  }
  return p;
}

/** The banner in shreds: strips of uneven length hanging from the hem, every other one in shadow. */
function tornBanner(t: SceneryTheme): Pic {
  const whole = bannerPiece(t);
  const p = pic(whole.w, whole.h);
  const r = rng(90);
  const strips: [number, number][] = [[0, 3], [4, 7], [8, 10], [11, 14], [15, 18]];
  strips.forEach(([a, b], i) => {
    const len = i === 2 ? 9 + Math.floor(r() * 6) : 14 + Math.floor(r() * 22);
    for (let y = 0; y < Math.min(len, whole.h); y++)
      for (let x = a; x <= b; x++) {
        // the strips hang apart under the hem
        if (y > 4 && x === b && i < strips.length - 1) continue;
        const c = get(whole, x, y, false);
        if (!c) continue;
        put(p, x, y, i % 2 && y > 2 ? mix(c, '#12060c', 0.38) : c, false);
      }
    // a frayed end
    const end = Math.min(len, whole.h) - 1;
    for (let x = a; x <= b; x++) if (get(p, x, end, false) && (x + i) % 2) put(p, x, end, null, false);
    put(p, a + 1, Math.min(end + 1, whole.h - 1), t.cloth.ramp[0], false);
  });
  return p;
}

/** A walk of points from a start, leaning one way: the line a crack or a vein takes through the wall. */
function walk(seed: number, x: number, y: number, n: number, dx: number, dy: number, step: number, jitter: number): [number, number][] {
  const r = rng(seed);
  const pts: [number, number][] = [[x, y]];
  for (let i = 0; i < n; i++) {
    x += dx * step + (r() - 0.5) * 2 * jitter;
    y += dy * step + (r() - 0.5) * 2 * jitter;
    pts.push([Math.round(x), Math.round(y)]);
  }
  return pts;
}

/**
 * A crack in the wall that the red light comes through, with the veins that grew from where it starts. `up` is one
 * that climbs from the floor.
 */
export function crackPiece(w: number, h: number, seed: number, up: boolean): Pic {
  const p = pic(w, h);
  const [sx, sy] = up ? [Math.round(w * 0.3), h - 1] : [3, 0];
  const dir = up ? -1 : 1;
  const veins = up
    ? [walk(seed + 10, sx, sy, 9, 0.8, -0.35, 2, 1.3), walk(seed + 11, sx, sy, 7, -0.5, -0.8, 2, 1.2)]
    : [walk(seed + 10, sx, sy, 13, 0.75, 0.4, 2, 1.5), walk(seed + 11, sx, sy, 11, -0.05, 0.95, 2, 1.5), walk(seed + 12, sx + 8, sy + 10, 7, 0.9, 0.1, 2, 1.2)];
  for (const pts of veins) {
    for (let i = 1; i < pts.length; i++) {
      line(p, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], VEIN);
      line(p, pts[i - 1][0], pts[i - 1][1] + 1, pts[i][0], pts[i][1] + 1, VEIN_DEEP);
    }
    for (let i = 3; i < pts.length; i += 4) put(p, pts[i][0], pts[i][1], VEIN_NODE, false);
  }
  // the crack itself, over its own glow on the stone
  const pts = walk(seed, sx, sy, up ? 8 : 12, 0.3, dir, 3, 1.8);
  const core: [number, number][] = [];
  for (let i = 1; i < pts.length; i++) line(p, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], (x, y) => (core.push([x, y]), null));
  for (const [x, y] of core) for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (x + ox >= 0 && x + ox < w && y + oy >= 0 && y + oy < h) put(p, x + ox, y + oy, '#ff203046', false);
  core.forEach(([x, y], i) => x >= 0 && x < w && y >= 0 && y < h && put(p, x, y, i % 5 === 2 ? CRACK_HOT : CRACK, false));
  // a short branch
  const from = pts[Math.floor(pts.length / 2)];
  const twig = walk(seed + 3, from[0], from[1], 3, -0.8, dir * 0.5, 2, 1);
  for (let i = 1; i < twig.length; i++) line(p, twig[i - 1][0], twig[i - 1][1], twig[i][0], twig[i][1], (x, y) => (x >= 0 && x < w && y >= 0 && y < h ? CRACK : null));
  return p;
}

/** A hole where bricks fell out of the wall: black, ragged, with the course under it catching a little light. */
function holePiece(t: SceneryTheme): Pic {
  const W = 20;
  const H = 10;
  const p = pic(W, H);
  const r = rng(57);
  for (let y = 0; y < H; y++) {
    const a = y === 0 || y === H - 1 ? 1 + Math.floor(r() * 3) : Math.floor(r() * 2);
    const b = W - 1 - (y === 0 || y === H - 1 ? 1 + Math.floor(r() * 3) : Math.floor(r() * 2));
    for (let x = a; x <= b; x++) put(p, x, y, y === 0 ? '#040309' : '#07060d', false);
  }
  for (let x = 2; x < W - 2; x++) if (get(p, x, H - 1, false)) put(p, x, H - 1, t.wall.stone[2], false);
  // rubble left on the lip
  put(p, 5, H - 2, t.wall.stone[3], false);
  put(p, 6, H - 2, t.wall.stone[2], false);
  put(p, 13, H - 2, t.wall.stone[3], false);
  return p;
}

/** A small heap of bones against the wall's foot. */
function bonesPiece(): Pic {
  const p = pic(14, 4);
  const [bone, shade] = ['#cfc9dd', '#8a86a6'];
  for (const [x, y] of [[0, 2], [3, 1], [6, 2], [10, 1]]) {
    rect(p, x, y, 3, 2, bone, false);
    put(p, x + 1, y + 1, shade, false);
  }
  // a skull on the heap
  rect(p, 11, 0, 3, 3, bone, false);
  put(p, 11, 1, '#0c0204', false);
  put(p, 13, 1, '#0c0204', false);
  put(p, 12, 3, shade, false);
  return p;
}

/** Candles burnt to different heights on the floor, lit. */
function candlesPiece(n: number): Pic {
  const p = pic(n * 4, 10);
  for (let i = 0; i < n; i++) {
    const x = i * 4 + (i % 2);
    const h = 3 + ((i * 5) % 4);
    rect(p, x, 10 - h, 2, h, '#d8c0b0', false);
    put(p, x + 1, 10 - h, '#a89080', false);
    put(p, x + 1, 9, '#a89080', false);
    put(p, x, 9 - h, '#ff6a3a', false);
    put(p, x, 8 - h, '#ffd0a0', false);
    put(p, x + 1, 9 - h, '#ff4a2a66', false);
  }
  return p;
}

/** The rune circle on the floor, seen from the side: two rings and the marks between them. */
function runePiece(): Pic {
  const W = 104;
  const H = 20;
  const p = pic(W, H);
  const [cx, cy, rx] = [W / 2, H / 2, W / 2 - 1];
  const ring = (r: number, c: string, step: number) => {
    for (let a = 0; a < Math.PI * 2; a += step) put(p, Math.round(cx + Math.cos(a) * r - 0.5), Math.round(cy + Math.sin(a) * r * 0.18 - 0.5), c, false);
  };
  ring(rx, '#e8283cc8', 0.01);
  ring(rx - 6, '#8a1424c8', 0.015);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    const x = Math.round(cx + Math.cos(a) * (rx - 3) - 0.5);
    const y = Math.round(cy + Math.sin(a) * (rx - 3) * 0.18 - 0.5);
    put(p, x, y, '#ff8a7a', false);
    put(p, x + 1, y, '#ff3446', false);
  }
  return p;
}

/** The Blood Spire's pieces, over the Crooked Spire's own. */
export function bloodSpirePics(t: SceneryTheme): Record<string, Pic> {
  return {
    'window-broken': brokenWindow(t),
    'banner-torn': tornBanner(t),
    'crack-a': crackPiece(40, 46, 101, false),
    'crack-b': crackPiece(34, 40, 102, false),
    'crack-up': crackPiece(30, 26, 103, true),
    hole: holePiece(t),
    bones: bonesPiece(),
    candles: candlesPiece(4),
    'candles-few': candlesPiece(3),
    rune: runePiece(),
  };
}

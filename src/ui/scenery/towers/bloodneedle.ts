/**
 * The Blood Needle's own scenery pieces (the owner's design page "The Blood Moon", rooms): the Starless Needle as
 * the red moon rebuilt it. The black glass, the floor and the crystal lights are the pale tower's own; the rift in
 * the wall has torn wide and the bleeding moon hangs in it, red cracks run through the glass, crystals have grown
 * up out of the floor, and the moon lies mirrored in it.
 */

import { get, mix, pic, put, rng } from '../paint';
import type { Pic } from '../paint';
import type { SceneryTheme } from '../pieces';
import { crackPiece } from './bloodspire';

/** The bleeding moon's five steps, darkest first. */
const MOON = ['#2a0a14', '#5a1020', '#8a2432', '#c22a3a', '#ff7a6a'];
const VIOLET = ['#2a1a50', '#4a3590', '#6a48cc', '#a65bff', '#e0c8ff'];

/** The bleeding moon, radius `r` at (cx, cy), over what is there: lit on its upper left, pocked, and running down from its underside. */
function moonOn(p: Pic, cx: number, cy: number, r: number, bleed: boolean) {
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y);
      if (d > r + 0.3) continue;
      const lit = (-x - y) / (r * 1.4);
      let c = d > r - 0.8 ? MOON[1] : lit > 0.45 ? MOON[4] : lit > -0.1 ? MOON[3] : lit > -0.55 ? MOON[2] : MOON[1];
      if ((x * 5 + y * 3 + 40) % 11 === 0 && d < r - 2) c = MOON[2];
      put(p, cx + x, cy + y, c, false);
    }
  if (!bleed) return;
  const rr = rng(r * 7 + cx);
  for (let x = -r + 3; x <= r - 3; x += 3) {
    const y0 = cy + Math.round(Math.sqrt(r * r - x * x));
    const len = 3 + Math.floor(rr() * r);
    for (let k = 0; k < len; k++) if (get(p, cx + x, y0 + k, false)) put(p, cx + x, y0 + k, k === len - 1 ? MOON[3] : MOON[2], false);
  }
}

/**
 * The rift torn wide: a ragged opening on the red night, widest in the middle, its edges still the Needle's violet
 * light, and the moon in it where `r` says how big.
 */
function rift(w: number, h: number, seed: number, r: number): Pic {
  const p = pic(w, h);
  const rr = rng(seed);
  const mid = (h - 1) / 2;
  for (let y = 0; y < h; y++) {
    const half = Math.max(0.5, (w / 2 - 2) * (1 - Math.abs(y - mid) / (mid + 1)) + rr() * 3 - 0.5);
    const a = Math.round(w / 2 - half);
    const b = Math.round(w / 2 + half);
    for (let x = a; x <= b; x++) put(p, x, y, mix('#140306', '#5a0e18', Math.floor((y / h) * 6) / 5), false);
    put(p, a, y, y % 3 ? VIOLET[3] : VIOLET[4], false);
    put(p, b, y, y % 3 ? VIOLET[2] : VIOLET[3], false);
  }
  if (r) moonOn(p, Math.floor(w / 2), Math.round(h * 0.46), r, true);
  else for (const [x, y] of [[w / 2 - 1, h * 0.3], [w / 2 + 1, h * 0.55], [w / 2, h * 0.7]]) if (get(p, Math.round(x), Math.round(y), false)) put(p, Math.round(x), Math.round(y), '#7a3a48', false);
  return p;
}

/** Crystals grown up out of the floor: a tall one leaning and smaller ones at its foot, lit at their tips. */
function growth(w: number, h: number, seed: number): Pic {
  const p = pic(w, h);
  const r = rng(seed);
  const spike = (x0: number, hh: number, lean: number) => {
    for (let i = 0; i < hh; i++) {
      const ww = Math.max(1, Math.floor((hh - i) / 3));
      const cx = x0 + Math.round(i * lean);
      for (let k = 0; k < ww; k++) put(p, cx - Math.floor(ww / 2) + k, h - 1 - i, i > hh - 3 ? VIOLET[4] : k === 0 ? VIOLET[3] : i % 2 ? VIOLET[2] : VIOLET[1], false);
    }
  };
  spike(Math.floor(w * 0.45), h - 1, 0.18);
  spike(Math.floor(w * 0.2), Math.floor(h * (0.4 + r() * 0.15)), -0.12);
  spike(Math.floor(w * 0.78), Math.floor(h * (0.3 + r() * 0.2)), 0.1);
  return p;
}

/** The moon mirrored in the glass floor: dim, flattened, broken by the floor's joints. */
function mirror(): Pic {
  const [W, H] = [30, 8];
  const p = pic(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const d = Math.hypot((x - 14.5) / 14, (y - 3.5) / 4);
      if (d > 1 || (x + y) % 5 === 0) continue;
      put(p, x, y, d < 0.5 ? '#c22a3a66' : d < 0.8 ? '#8a243255' : '#5a102044', false);
    }
  return p;
}

/** The Blood Needle's pieces, over the Starless Needle's own. */
export function bloodNeedlePics(_t: SceneryTheme): Record<string, Pic> {
  return {
    'rift-blood': rift(44, 70, 401, 12),
    'rift-red': rift(16, 44, 402, 0),
    'ncrack-a': crackPiece(40, 46, 411, false),
    'ncrack-b': crackPiece(34, 40, 412, false),
    'ncrack-up': crackPiece(30, 26, 413, true),
    growth: growth(14, 28, 421),
    'growth-small': growth(10, 14, 422),
    moonglass: mirror(),
  };
}

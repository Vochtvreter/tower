/** The Hanging Ziggurat's own scenery pieces. */

import { alpha, fromRows, get, mirror, mix, pic, put, rect, rng } from '../paint';
import type { Pic, Ramp } from '../paint';
import type { SceneryTheme } from '../pieces';

/**
 * The Hanging Ziggurat: a temple of the setting sun. Blocks too big for one
 * man to move, a frieze of stepped pyramids under the ceiling, windows and
 * doors that close in steps instead of arches, a gold sun on the wall,
 * braziers on tripods, gardens spilling down from the ledges, and the dusk
 * falling in through the windows in long shafts.
 */

const TURQ: Ramp = ['#0c3a34', '#16645a', '#25917f', '#3fe0c5', '#a8fff0'];
const CLAY: Ramp = ['#2a0e08', '#4a1a10', '#7a2e1c', '#9a4228', '#c0603a'];
const GOLD: Ramp = ['#5a3c12', '#8a5f22', '#c49a4a', '#e0b04a', '#fff0b0'];
const LEAF: Ramp = ['#0e2414', '#1c4424', '#2a6a30', '#4a9a40', '#8ac860'];
const BLOOM = ['#ff7aa8', '#ffd0e0', '#ffd166', '#ff9a5a'];

/** The dusk through an opening, `f` of the way down: the tower's sky bands, ending in the sunset. */
function duskAt(t: SceneryTheme, f: number): string {
  const b = t.sky.bands;
  return b[Math.min(b.length - 1, Math.max(0, Math.floor(f * b.length)))];
}

/** The frieze under the ceiling, a tile 40x10: stepped pyramids in turquoise on red clay, a gold sun over each, gold bands above and below. */
function frieze(): Pic {
  const W = 40;
  const p = pic(W, 10, CLAY[2]);
  rect(p, 0, 0, W, 1, GOLD[4]);
  rect(p, 0, 1, W, 1, GOLD[2]);
  rect(p, 0, 8, W, 1, GOLD[3]);
  rect(p, 0, 9, W, 1, GOLD[0]);
  for (const cx of [10, 30]) {
    // A pyramid of four steps, lit on its left.
    for (let step = 0; step < 4; step++) {
      const y = 7 - step;
      const half = 8 - step * 2;
      for (let x = cx - half; x < cx + half; x++) put(p, x, y, x < cx - half + 1 ? TURQ[4] : x < cx ? TURQ[3] : TURQ[2]);
      put(p, cx + half - 1, y, TURQ[1]);
    }
    put(p, cx - 1, 2, GOLD[4]);
    put(p, cx, 2, GOLD[3]);
  }
  // Between them, a stepped notch pointing down, in the clay's shadow.
  for (const cx of [0, 20])
    for (let step = 0; step < 3; step++) for (let x = cx - (5 - step * 2); x < cx + (5 - step * 2); x++) put(p, x, 2 + step, step === 0 ? CLAY[1] : CLAY[0]);
  return p;
}

/** The ceiling: two courses stepping out toward the room, their undersides lit gold, a row of teeth. 80x10. */
function ceiling(t: SceneryTheme): Pic {
  const W = 80;
  const [deep, shadow, base, light, hi] = t.dressed;
  const p = pic(W, 10, t.ceiling.ramp[1]);
  rect(p, 0, 0, W, 3, t.ceiling.ramp[0]);
  for (let x = 0; x < W; x++) {
    put(p, x, 3, x % 20 === 0 ? deep : shadow);
    put(p, x, 4, x % 20 === 0 ? deep : base);
    put(p, x, 5, x % 20 === 0 ? deep : light);
    put(p, x, 6, (x + 10) % 20 === 0 ? deep : base);
    put(p, x, 7, (x + 10) % 20 === 0 ? deep : light);
    put(p, x, 8, x % 4 < 2 ? hi : (x + 10) % 20 === 0 ? deep : shadow);
    put(p, x, 9, x % 4 < 2 ? light : '#130b07');
  }
  return p;
}

/** A window that closes in steps (a corbelled vault), 24x40: dusk inside, a far pyramid, and the sun going down where `sun`. */
function windowPiece(t: SceneryTheme, sun: boolean): Pic {
  const W = 24;
  const H = 40;
  const p = pic(W, H);
  const [deep, shadow, base, light, hi] = t.dressed;
  // The opening's half width, row by row: 7 below, closing in two broad steps to a flat lintel.
  const half = (y: number) => (y < 3 ? -1 : y < 6 ? 3 : y < 9 ? 5 : y < 35 ? 7 : -1);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = Math.abs(x + 0.5 - W / 2);
      const h = half(y);
      if (dx < h) {
        const f = (y - 3) / 32;
        put(p, x, y, duskAt(t, f), false);
        continue;
      }
      // The surround: big blocks, lit on the left; the steps' undersides dark, their tops lit.
      const step = dx < h + 1 ? (x < W / 2 ? deep : shadow) : x < W / 2 ? base : shadow;
      put(p, x, y, step, false);
      if (y > 0 && dx >= half(y) && dx < half(y - 1) + 0) put(p, x, y, deep, false);
      if (dx < half(y + 1) && dx >= h) put(p, x, y, deep, false);
    }
  // Joints in the jambs, and an edge of light down the outside.
  for (const y of [12, 22, 32]) for (const x of [0, 1, 2, 21, 22, 23]) put(p, x, y, deep, false);
  for (let y = 0; y < 36; y++) put(p, 0, y, light, false);
  rect(p, 0, 0, W, 1, hi, false);
  // The far land: dunes and a pyramid against the sky.
  for (let x = 5; x < 19; x++) {
    const dune = 30 + Math.round(Math.sin(x * 0.6) * 1.2);
    for (let y = dune; y < 35; y++) if (get(p, x, y, false) && half(y) > Math.abs(x + 0.5 - W / 2)) put(p, x, y, y === dune ? '#6a3a2c' : '#3a1e1c', false);
  }
  if (sun) {
    const [, s, b, l, h] = t.sky.moon;
    for (let y = 21; y < 30; y++)
      for (let x = 6; x < 18; x++) {
        const d = Math.hypot(x - 11.5, y - 29);
        if (d < 6 && get(p, x, y, false) && half(y) > Math.abs(x + 0.5 - W / 2)) put(p, x, y, d < 3 ? h : d < 4.5 ? l : d < 5.4 ? b : s, false);
      }
  } else {
    for (let s = 0; s < 4; s++) for (let x = 13 - s * 2 + 6; x < 13 + s * 2 + 6 - 4; x++) if (half(26 + s) > Math.abs(x + 0.5 - W / 2)) put(p, x - 4, 26 + s, s === 0 ? '#3a1e1c' : '#2a1428', false);
    for (const [x, y] of [[8, 8], [15, 12], [10, 15]]) put(p, x, y, t.sky.stars[0], false);
  }
  // The sill: a thick slab, lit on top.
  rect(p, 0, 35, W, 1, hi, false);
  rect(p, 0, 36, W, 2, light, false);
  rect(p, 0, 38, W, 1, base, false);
  rect(p, 0, 39, W, 1, deep, false);
  return p;
}

/** The dusk falling in through a window, 34x58: a see-through shaft slanting down to the floor, motes in it. */
function sunbeam(): Pic {
  const W = 34;
  const H = 58;
  const p = pic(W, H);
  const r = rng(91);
  for (let y = 0; y < H; y++) {
    const x0 = Math.round(y * 0.3);
    const w = 14 + Math.round(y * 0.06);
    const fade = y < 4 ? y / 4 : 1 - (y / H) * 0.45;
    for (let k = 0; k < w; k++) {
      const edge = k === 0 || k === w - 1 ? 0.45 : k < 3 || k > w - 4 ? 0.75 : 1;
      put(p, x0 + k, y, alpha('#ffb070', 0.2 * edge * fade), false);
    }
    if (r() < 0.12) put(p, x0 + 2 + Math.floor(r() * (w - 4)), y, alpha('#ffe0b0', 0.5), false);
  }
  return p;
}

/** A gold sun on the wall, 26x26: a disc with rings and a turquoise heart, rays long and short. */
function sundisk(): Pic {
  const N = 26;
  const p = pic(N, N);
  const c = (N - 1) / 2;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const len = i % 2 ? 10.5 : 12.5;
    for (let d = 7; d < len; d += 0.5) {
      const x = Math.round(c + Math.cos(a) * d);
      const y = Math.round(c + Math.sin(a) * d);
      const lit = -Math.cos(a) - Math.sin(a);
      put(p, x, y, lit > 0.6 ? GOLD[4] : lit > -0.4 ? GOLD[3] : GOLD[1], false);
    }
  }
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const dx = x - c;
      const dy = y - c;
      const d = Math.hypot(dx, dy);
      if (d > 7.2) continue;
      const lit = (-dx - dy) / (d || 1);
      let col = lit > 0.5 ? GOLD[4] : lit > -0.3 ? GOLD[3] : GOLD[2];
      if (d > 6.4) col = GOLD[0];
      else if (Math.abs(d - 4.6) < 0.5) col = GOLD[1];
      else if (d < 2.4) col = d < 1.2 ? TURQ[4] : lit > 0 ? TURQ[3] : TURQ[2];
      put(p, x, y, col, false);
    }
  return p;
}

/** A hanging garden, w x h: a stone trough on a ledge with vines spilling down, leaves and flowers. */
function garden(w: number, h: number, seed: number, t: SceneryTheme): Pic {
  const p = pic(w, h);
  const r = rng(seed);
  const [deep, shadow, base, light, hi] = t.dressed;
  const strands = Math.floor(w / 3);
  for (let i = 0; i < strands; i++) {
    let x = 1 + i * 3 + Math.floor(r() * 2);
    const len = Math.floor(h * (0.45 + r() * 0.55)) - 4;
    for (let k = 0; k < len; k++) {
      const y = 4 + k;
      if (k > 0 && r() < 0.25) x += r() < 0.5 ? -1 : 1;
      x = Math.max(0, Math.min(w - 1, x));
      put(p, x, y, k % 2 ? LEAF[1] : LEAF[2], false);
      if (r() < 0.55) put(p, x + (r() < 0.5 ? -1 : 1), y, r() < 0.5 ? LEAF[3] : LEAF[2], false);
      if (r() < 0.12) {
        const c = BLOOM[Math.floor(r() * BLOOM.length)];
        put(p, x, y, c, false);
        put(p, x + 1, y, mix(c, '#ffffff', 0.3), false);
      }
    }
    put(p, x, 4 + len, LEAF[4], false);
  }
  // The trough the garden grows from.
  rect(p, 0, 0, w, 1, hi, false);
  rect(p, 0, 1, w, 1, light, false);
  rect(p, 0, 2, w, 1, base, false);
  rect(p, 0, 3, w, 1, deep, false);
  put(p, w - 1, 1, shadow, false);
  for (let x = 1; x < w - 1; x += 2) put(p, x, 0, r() < 0.5 ? LEAF[3] : BLOOM[0], false);
  return p;
}

/** A brazier on a bronze tripod, 12x30: a bowl of coals (the flame sits on top), legs, claw feet. */
function brazier(t: SceneryTheme): Pic {
  const [d, s, b, l, h] = t.iron;
  return fromRows(
    [
      '.cCcyCcyCc..',
      'hlllllllbbs.',
      '.lbbbbbbbsd.',
      '..lbbbbbsd..',
      '...lbbbsd...',
      '....lbsd....',
      '....lbs.....',
      '....lbs.....',
      '...lbbbs....',
      '....lbs.....',
      '....lbs.....',
      '...lb.bs....',
      '...lb.bs....',
      '...l..bs....',
      '..lb...bs...',
      '..lb...bs...',
      '.hlllllbbs..',
      '..lb...bs...',
      '..l.....s...',
      '.lb.....bs..',
      '.lb.....bs..',
      '.l.......s..',
      '.l.......s..',
      'lb.......bs.',
      'lb.......bs.',
      'l.........s.',
      'l.........s.',
      'lb.......bs.',
      'hll.....bss.',
      'ddd.....ddd.',
    ],
    { h, l, b, s, d, c: '#c8401a', C: '#ff9a3a', y: '#ffd166' },
  );
}

/** A square column, 10x16: its shadowed side and its lit face, a band painted turquoise, glyphs cut in. */
function column(t: SceneryTheme, litRight: boolean): Pic {
  const [deep, shadow, base, light, hi] = t.dressed;
  const cols = [deep, shadow, shadow, shadow, light, base, base, base, light, deep];
  const p = pic(10, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 10; x++) put(p, x, y, cols[x]);
  for (let x = 1; x < 9; x++) put(p, x, 0, x > 3 ? hi : base);
  rect(p, 1, 15, 8, 1, deep);
  // A painted band.
  for (let x = 0; x < 10; x++) {
    put(p, x, 9, x < 4 ? TURQ[1] : TURQ[3]);
    put(p, x, 10, x < 4 ? TURQ[0] : TURQ[2]);
    put(p, x, 8, x < 4 ? GOLD[1] : GOLD[3]);
  }
  // A glyph on the lit face.
  for (const [x, y] of [[5, 3], [6, 3], [7, 3], [5, 4], [7, 4], [6, 5]]) put(p, x, y, shadow);
  for (const [x, y] of [[5, 5], [7, 5], [6, 6]]) put(p, x, y, hi);
  return litRight ? p : mirror(p);
}

/** The column's head and foot: steps out, gold on the top step. 10x6. */
function columnEnd(t: SceneryTheme, litRight: boolean, top: boolean): Pic {
  const [deep, shadow, base, light, hi] = t.dressed;
  const p = pic(10, 6);
  const rows = top ? [0, 0, 1, 1, 2, 2] : [2, 2, 1, 1, 0, 0];
  rows.forEach((inset, y) => {
    for (let x = inset; x < 10; x++) put(p, x, y, x === inset ? deep : x < 4 ? shadow : (top ? y % 2 === 0 : y % 2 === 0) ? light : base);
  });
  for (let x = 0; x < 10; x++) put(p, x, top ? 0 : 4, x < 4 ? GOLD[1] : GOLD[3]);
  put(p, 9, top ? 0 : 4, GOLD[4]);
  rect(p, 0, 5, 10, 1, top ? deep : shadow);
  void hi;
  return litRight ? p : mirror(p);
}

/** A doorway that closes in steps to a point (a corbelled arch), 24x42, or the great gate open on the dusk, 32x54. */
function door(t: SceneryTheme, gate: boolean): Pic {
  const W = gate ? 32 : 24;
  const H = gate ? 54 : 42;
  const p = pic(W, H);
  const [deep, shadow, base, light, hi] = t.dressed;
  const open = gate ? 10 : 7;
  const top = gate ? 4 : 3;
  // Closing in broad steps to a flat lintel: three steps, each two narrower than the one below.
  const stepH = gate ? 4 : 3;
  const half = (y: number) => {
    if (y < top) return -1;
    const k = Math.floor((y - top) / stepH);
    return Math.min(open, open - 2 * (3 - k));
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = Math.abs(x + 0.5 - W / 2);
      const h = half(y);
      if (dx < h && y < H - 2) {
        const f = (y - top) / (H - top);
        put(p, x, y, gate ? (f < 0.7 ? duskAt(t, f / 0.7) : f < 0.74 ? '#6a3a2c' : '#3a1e1c') : y > H - 7 ? mix('#0b0a14', t.floor.top[1], (y - (H - 7)) / 7) : '#0b0a14', false);
        continue;
      }
      put(p, x, y, dx < h + 1 ? (x < W / 2 ? deep : light) : x < W / 2 ? base : shadow, false);
      if (dx >= h && dx < half(y + 1)) put(p, x, y, hi, false);
    }
  for (let y = 0; y < H; y++) put(p, 0, y, light, false);
  rect(p, 0, 0, W, 1, hi, false);
  for (const y of [14, 26, 38]) for (const x of [0, 1, 2, W - 3, W - 2, W - 1]) put(p, x, y, deep, false);
  // A gold sun cut over the opening.
  const c = Math.floor(W / 2);
  for (const [x, y, k] of [[c - 1, 0, 4], [c, 0, 3], [c - 2, 1, 3], [c - 1, 1, 4], [c, 1, 3], [c + 1, 1, 1], [c - 1, 2, 3], [c, 2, 1]] as [number, number, number][]) put(p, x, y, GOLD[k], false);
  rect(p, 0, H - 2, W, 1, hi, false);
  rect(p, 0, H - 1, W, 1, shadow, false);
  return p;
}

/** A bridge's railing, a tile 15x19: a stone baluster and the rail across its top. */
function balustrade(t: SceneryTheme): Pic {
  const [deep, shadow, base, light, hi] = t.dressed;
  const p = pic(15, 19);
  rect(p, 0, 3, 15, 1, hi);
  rect(p, 0, 4, 15, 2, light);
  rect(p, 0, 6, 15, 1, deep);
  for (const x0 of [3, 10]) {
    for (let y = 7; y < 19; y++) {
      const w = y < 9 || y > 16 ? 3 : y > 11 && y < 15 ? 3 : 2;
      const x = x0 - (w === 3 ? 1 : 0);
      for (let k = 0; k < w; k++) put(p, x + k, y, k === 0 ? light : k === w - 1 ? shadow : base);
    }
  }
  return p;
}

/** A bridge's deck of stone slabs, 16x6. */
function slabs(t: SceneryTheme): Pic {
  const [d, s, b, l, h] = t.deck ?? t.dressed;
  const p = pic(16, 6, b);
  rect(p, 0, 0, 16, 1, h);
  rect(p, 0, 1, 16, 1, l);
  rect(p, 0, 5, 16, 1, d);
  rect(p, 0, 4, 16, 1, s);
  for (let y = 0; y < 5; y++) put(p, 9, y, d);
  put(p, 10, 1, h);
  return p;
}

export function zigguratPics(t: SceneryTheme): Record<string, Pic> {
  return {
    ceiling: ceiling(t),
    'pillar-l': column(t, true),
    'pillar-r': column(t, false),
    'cap-l': columnEnd(t, true, true),
    'cap-r': columnEnd(t, false, true),
    'base-l': columnEnd(t, true, false),
    'base-r': columnEnd(t, false, false),
    door: door(t, false),
    gate: door(t, true),
    rail: balustrade(t),
    deck: slabs(t),
    frieze: frieze(),
    window: windowPiece(t, false),
    'window-sun': windowPiece(t, true),
    sunbeam: sunbeam(),
    sundisk: sundisk(),
    garden: garden(14, 40, 93, t),
    'garden-short': garden(10, 28, 94, t),
    brazier: brazier(t),
  };
}

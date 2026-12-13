/**
 * The Blood Ziggurat's own scenery pieces (the owner's design page "The Blood Moon", rooms): the Hanging Ziggurat
 * as the red moon rebuilt it. The great blocks, the frieze and the braziers are the pale tower's own; the dusk in
 * its windows is a red night with the bleeding moon, the gold suns on the wall are eclipsed and weep, the hanging
 * gardens are dead, cracks glow in the walls and the floor, and a block torn from a plinth hangs in the air.
 */

import { get, pic, put, rect, rng } from '../paint';
import type { Pic } from '../paint';
import type { SceneryTheme } from '../pieces';
import { crackPiece } from './bloodspire';
import { zigguratPics } from './ziggurat';

/** The bleeding moon's five steps, darkest first. */
const MOON = ['#2a0a14', '#5a1020', '#8a2432', '#c22a3a', '#ff7a6a'];
/** The pale tower's leaves and blooms, as its painter colours them, and what they wither to. */
const DEAD: Record<string, string> = {
  '#0e2414': '#140c0a', '#1c4424': '#2a1a12', '#2a6a30': '#3a2618', '#4a9a40': '#5a3c22', '#8ac860': '#7a5a34',
  '#ff7aa8': '#5a1020', '#ffd0e0': '#8a2432', '#ffd166': '#5a1020', '#ff9a5a': '#3a0a12',
};

/** A window on the red night: the pale tower's own stepped window, its dusk, far land and sun turned to the blood moon's. */
function windowRed(t: SceneryTheme, moon: boolean): Pic {
  const p = moon ? zigguratPics(t)['window-sun'] : zigguratPics(t).window;
  const out: Pic = { w: p.w, h: p.h, px: [...p.px] };
  const stone = new Set<string>(t.dressed);
  const sun = t.sky.moon;
  for (let y = 3; y < 35; y++)
    for (let x = 0; x < p.w; x++) {
      const c = get(p, x, y, false);
      if (!c || stone.has(c)) continue;
      let to: string;
      if (sun.includes(c)) to = MOON[sun.indexOf(c)];
      else if (c === '#6a3a2c') to = '#4a0e18';
      else if (c === '#3a1e1c' || c === '#2a1428') to = '#0c0204';
      else if (t.sky.stars.includes(c)) to = '#7a3a48';
      else to = ['#120306', '#1d0509', '#28070d', '#330a11', '#4a0e18'][Math.min(4, Math.floor(((y - 3) / 32) * 5))];
      put(out, x, y, to, false);
    }
  // the moon bleeds down onto the far land
  if (moon) for (const [x, y, n] of [[10, 30, 3], [12, 30, 4], [14, 30, 2]]) for (let k = 0; k < n; k++) if (get(out, x, y + k, false) && !stone.has(get(out, x, y + k, false)!)) put(out, x, y + k, MOON[2], false);
  return out;
}

/**
 * The sun on the wall, eclipsed (26 wide, 46 tall): a black disc in a burning ring, every other ray broken off,
 * and what it weeps running down the wall under it.
 */
function eclipse(): Pic {
  const N = 26;
  const p = pic(N, 46);
  const c = (N - 1) / 2;
  for (let i = 0; i < 16; i += 2) {
    const a = (i / 16) * Math.PI * 2;
    for (let d = 8; d < 11; d += 0.5) put(p, Math.round(c + Math.cos(a) * d), Math.round(c + Math.sin(a) * d), d > 10 ? '#5a3c12' : '#986630', false);
  }
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const d = Math.hypot(x - c, y - c);
      if (d > 7.6) continue;
      put(p, x, y, d > 6.6 ? '#a01422' : d > 5.4 ? ((x + y) % 3 ? '#ff3446' : '#ff7a6a') : d > 4.6 ? '#5a1020' : '#0c0608', false);
    }
  const r = rng(81);
  for (let i = 0; i < 6; i++) {
    const x = 5 + i * 3;
    const len = 8 + Math.floor(r() * 16);
    const y0 = Math.round(c + Math.sqrt(Math.max(0, 7.6 * 7.6 - (x - c) * (x - c))));
    for (let k = 0; k < len; k++) put(p, x, y0 + k, '#7a2a20', false);
    put(p, x, y0 + len, '#c22a3a', false);
  }
  return p;
}

/** A hanging garden, dead: the pale tower's own, its leaves withered brown and its blooms gone dark. */
function dead(p: Pic): Pic {
  return { w: p.w, h: p.h, px: p.px.map((c) => (c && DEAD[c]) || c) };
}

/** The plinth a block was torn from: dressed stone, its top broken ragged. */
function plinth(t: SceneryTheme): Pic {
  const [W, H] = [18, 13];
  const p = pic(W, H);
  const [deep, shadow, base, light, hi] = t.dressed;
  for (let x = 0; x < W; x++) {
    const top = 1 + ((x * 7) % 3) - (x % 5 === 2 ? 1 : 0);
    for (let y = Math.max(0, top); y < H; y++) put(p, x, y, x === 0 ? light : x > W - 3 ? shadow : y === Math.max(0, top) ? hi : base, false);
  }
  rect(p, 0, H - 2, W, 1, shadow, false);
  rect(p, 0, H - 1, W, 1, deep, false);
  for (const [x, y] of [[5, 5], [6, 6], [6, 7], [11, 4], [12, 5]]) put(p, x, y, deep, false);
  return p;
}

/** A crack across the floor's slabs with the red light in it: lies flat, so it is long and low. */
function floorCrack(seed: number): Pic {
  const [W, H] = [64, 6];
  const p = pic(W, H);
  const r = rng(seed);
  let y = 2;
  for (let x = 0; x < W; x++) {
    if (r() < 0.35) y = Math.max(1, Math.min(H - 2, y + (r() < 0.5 ? -1 : 1)));
    const edge = Math.min(x, W - 1 - x);
    if (edge < 2 && x % 2) continue;
    put(p, x, y, x % 6 === 3 ? '#ff7a6a' : '#ff3446', false);
    put(p, x, y + 1, '#a0142299', false);
    if (edge > 6 && x % 9 === 4) put(p, x, y - 1, '#a01422', false);
  }
  return p;
}

/** The Blood Ziggurat's pieces, over the Hanging Ziggurat's own. */
export function bloodZigguratPics(t: SceneryTheme): Record<string, Pic> {
  const pale = zigguratPics(t);
  return {
    'window-red': windowRed(t, false),
    'window-blood': windowRed(t, true),
    eclipse: eclipse(),
    'garden-dead': dead(pale.garden),
    'garden-dead-short': dead(pale['garden-short']),
    'zcrack-a': crackPiece(40, 46, 151, false),
    'zcrack-b': crackPiece(34, 40, 152, false),
    'zcrack-up': crackPiece(30, 26, 153, true),
    plinth: plinth(t),
    'floor-crack': floorCrack(161),
  };
}

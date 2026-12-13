/**
 * The Blood Beacon's own scenery pieces (the owner's design page "The Blood Moon", rooms): the Drowned Beacon as
 * the red moon rebuilt it. The wet brick, the timber, the lanterns and the plank floor are the pale tower's own;
 * the portholes look out on a red sea under the bleeding moon, one of them is stove in with the wet running down
 * the wall under it, barnacles have crept over the brick, weed hangs from the beams and lies in heaps on the floor.
 */

import { get, mix, pic, put, rng } from '../paint';
import type { Pic } from '../paint';
import type { SceneryTheme } from '../pieces';
import { beaconPics } from './beacon';

/** The bleeding moon's five steps, darkest first. */
const MOON = ['#2a0a14', '#5a1020', '#8a2432', '#c22a3a', '#ff7a6a'];
const WEED = ['#150c1c', '#2d1a3a', '#5a3a6a'];

/** The red night and its sea through the glass, `fy` (0..1) of the way down it. */
function redSea(fy: number, fx: number): string {
  const hz = 0.56;
  if (fy < hz) return mix('#120306', '#4a0e18', Math.floor((fy / hz) * 5) / 4);
  if (fy < hz + 0.07) return '#8a2432';
  return Math.sin(fx * 18 + fy * 30) > 0.6 ? '#5a1420' : fy < 0.75 ? '#3a0a12' : '#1a0408';
}

/**
 * A porthole on the red sea, from the pale tower's own (its brass ring and rivets kept): the glass shows the red
 * night, with the bleeding moon and its path on the water (`moon`), or is stove in (`burst`): black inside, a few
 * shards of glass left in the ring.
 */
function porthole(t: SceneryTheme, kind: 'sea' | 'moon' | 'burst'): Pic {
  const p = beaconPics(t).porthole;
  const out: Pic = { w: p.w, h: p.h, px: [...p.px] };
  const N = p.w;
  const c = (N - 1) / 2;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const d = Math.hypot(x - c, y - c);
      if (d > 7.6) continue;
      put(out, x, y, kind === 'burst' ? (d > 6.6 && (x * 7 + y * 3) % 5 < 2 ? '#9fb4b8' : d > 5 ? '#12060a' : '#070204') : redSea((y - 3) / (N - 6), x / N), false);
    }
  if (kind === 'moon') {
    const [, ms, mb, ml, mh] = MOON;
    for (const [x, y, k] of [[13, 5, ml], [14, 5, ml], [12, 6, ml], [13, 6, mh], [14, 6, mb], [15, 6, mb], [12, 7, ml], [13, 7, mb], [14, 7, mb], [15, 7, ms], [13, 8, mb], [14, 8, ms]] as [number, number, string][]) put(out, x, y, k, false);
    // it bleeds into the sea, and its path lies on the water
    for (const [x, y] of [[13, 9], [13, 10], [14, 9]]) put(out, x, y, MOON[2], false);
    for (const [x, y] of [[13, 13], [14, 14], [13, 15], [15, 16], [12, 17], [14, 18]]) if (get(out, x, y, false)) put(out, x, y, MOON[3], false);
  } else if (kind === 'sea') {
    for (const [x, y] of [[7, 6], [13, 4], [15, 8]]) put(out, x, y, '#7a3a48', false);
  }
  if (kind !== 'burst')
    for (const [x, y] of [[6, 7], [7, 6], [6, 8], [8, 5], [9, 5]]) {
      const g = get(out, x, y, false);
      if (g) put(out, x, y, mix(g, '#ffd0c0', 0.25), false);
    }
  return out;
}

/** Barnacles over the brick: pale shells in loose clusters, each with its shadow, thinning toward the edges. */
function barnacles(seed: number): Pic {
  const [W, H] = [44, 20];
  const p = pic(W, H);
  const r = rng(seed);
  for (let i = 0; i < 46; i++) {
    // two throws for each: more in the middle
    const x = Math.floor(((r() + r()) / 2) * (W - 2));
    const y = Math.floor(((r() + r()) / 2) * (H - 1)) + 1;
    put(p, x, y, '#c8d0d6', false);
    put(p, x + 1, y, '#6e7c86', false);
    if (i % 3 === 0) put(p, x, y - 1, '#e4eaee', false);
  }
  return p;
}

/** The wet under a stove-in porthole: a dark run down the wall, widest at the top, with a glint in it. */
function stain(): Pic {
  const p = pic(12, 40);
  const r = rng(77);
  for (const [x0, len] of [[2, 22], [5, 39], [6, 30], [9, 16]]) {
    let x = x0;
    for (let y = 0; y < len; y++) {
      if (r() < 0.12) x += r() < 0.5 ? -1 : 1;
      put(p, x, y, y % 7 === 3 ? '#3a6a7088' : '#0a181c99', false);
    }
    put(p, x, len, '#3a6a70', false);
  }
  return p;
}

/** Weed hanging from the beams: three dark strands of uneven length, a paler edge down each. */
function weed(seed: number): Pic {
  const [W, H] = [12, 34];
  const p = pic(W, H);
  const r = rng(seed);
  for (const [x0, share] of [[2, 0.7], [6, 1], [9, 0.5]]) {
    let x = x0;
    const len = Math.floor((H - 2) * share);
    for (let y = 0; y < len; y++) {
      if (y % 4 === 3) x += r() < 0.5 ? -1 : 1;
      x = Math.max(1, Math.min(W - 3, x));
      put(p, x, y, WEED[1], false);
      put(p, x + 1, y, y % 5 === 2 ? WEED[2] : WEED[0], false);
    }
    put(p, x, len, WEED[2], false);
  }
  return p;
}

/** Wrack washed up on the planks: a low heap of weed, a shell or two in it. */
function wrack(): Pic {
  const [W, H] = [20, 6];
  const p = pic(W, H);
  for (let x = 0; x < W; x++) {
    const h = Math.round(1 + 3.6 * Math.sin((Math.PI * x) / (W - 1)) + (x % 3 === 0 ? 1 : 0));
    for (let k = 0; k < h; k++) put(p, x, H - 1 - k, k === h - 1 ? WEED[2] : (x + k) % 3 ? WEED[1] : WEED[0], false);
  }
  put(p, 6, H - 2, '#c8d0d6', false);
  put(p, 13, H - 3, '#e4eaee', false);
  return p;
}

/** The Blood Beacon's pieces, over the Drowned Beacon's own. */
export function bloodBeaconPics(t: SceneryTheme): Record<string, Pic> {
  return {
    'porthole-red': porthole(t, 'sea'),
    'porthole-blood': porthole(t, 'moon'),
    'porthole-burst': porthole(t, 'burst'),
    barnacles: barnacles(311),
    'barnacles-b': barnacles(312),
    stain: stain(),
    weed: weed(321),
    wrack: wrack(),
  };
}

/**
 * The blood towers on the Towers screen (the owner's design page "The Blood Moon", the map): what the moon did to
 * each tower's silhouette, painted once as one still picture a tower and laid over its pale shape. The Spire split
 * by glowing cracks, wound in flesh, watching with one eye, its roof torn off; the Fangs grown thorns and webbed
 * together; the Beacon's lamp an eye, tentacles round its foot; the Ziggurat split by seams of red light, a flame
 * on it and cages under it; the Needle broken through with red crystal under a red halo.
 */

import { CROOKED_SPIRE, floorExtent } from '../../game/data';
import type { TowerTheme } from '../../game/data';
import { get, line, pic, put, rect, rng } from './paint';
import type { Pic } from './paint';

/** Design pixels to a pixel of these pictures: a silhouette's cell is 24 by 28, six by seven of them. */
export const MOON_TOWER_SCALE = 4;
/** The margin round a silhouette's own box, for what sticks out of it. */
const M = 6;

const CRACK = '#ff3446';
const HOT = '#ffb0a0';
const GLOW = '#ff203046';

/** A walk of points from a start, leaning one way: the line a crack takes. */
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

/** A glowing crack along a walk, only where `inside` says the tower is. */
function crack(p: Pic, pts: [number, number][], inside: (x: number, y: number) => boolean) {
  const core: [number, number][] = [];
  for (let i = 1; i < pts.length; i++) line(p, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], (x, y) => (core.push([x, y]), null));
  for (const [x, y] of core) for (const [ox, oy] of [[-1, 0], [1, 0]]) if (inside(x + ox, y + oy) && !get(p, x + ox, y + oy, false)) put(p, x + ox, y + oy, GLOW, false);
  core.forEach(([x, y], i) => inside(x, y) && put(p, x, y, i % 5 === 2 ? HOT : CRACK, false));
}

/** An eye: a pale ball in a dark socket, a red iris looking a little aside. */
function eye(p: Pic, cx: number, cy: number, rx: number, ry: number) {
  for (let y = -ry - 1; y <= ry + 1; y++)
    for (let x = -rx - 1; x <= rx + 1; x++) {
      const d = Math.hypot(x / (rx + 0.6), y / (ry + 0.6));
      if (d > 1.25) continue;
      put(p, cx + x, cy + y, d > 1 ? '#2a0408' : '#ffd0c0', false);
    }
  const r = Math.max(1, ry - 1);
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.hypot(x, y) <= r + 0.3) put(p, cx + 1 + x, cy + y, x === 0 && y === 0 ? '#0c0204' : '#e8283c', false);
}

/** A strand rising from (x, y0) to y1, swaying as it goes: thick at its foot, pale suckers down one side. */
function strand(p: Pic, x0: number, y0: number, y1: number, dir: number, phase: number) {
  const n = y0 - y1;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = Math.round(x0 + dir * (Math.sin(u * 3.4 + phase) * 4 + u * 3));
    const w = u < 0.35 ? 4 : u < 0.75 ? 3 : 2;
    rect(p, x, y0 - i, w, 1, '#a01828', false);
    put(p, dir > 0 ? x : x + w - 1, y0 - i, '#ff5a5a', false);
    put(p, dir > 0 ? x + w - 1 : x, y0 - i, '#5a0c18', false);
    if (i % 4 === 1) put(p, dir > 0 ? x + w - 1 : x, y0 - i, '#ffc0b0', false);
  }
}

/** The Crooked Spire's floors as bands of the picture: each one's top, height and left and right edge. */
function spireBands(): { y: number; h: number; a: number; b: number }[] {
  const floors = [...CROOKED_SPIRE.floors].reverse();
  return floors.map((f, j) => {
    const [a, b] = floorExtent(f);
    return { y: M * 3 + (j === 0 ? 0 : 14 + (j - 1) * 7), h: j === 0 ? 13 : 7, a: M + (a - 1) * 6, b: M + b * 6 };
  });
}

function spire(): Pic {
  const bands = spireBands();
  const W = CROOKED_SPIRE.columns * 6 + M * 2;
  const top = bands[0];
  const foot = bands[bands.length - 1].y + 7;
  const p = pic(W, foot);
  const band = (y: number) => bands.find((b) => y >= b.y && y < b.y + b.h);
  const inside = (x: number, y: number) => {
    const b = band(y);
    return !!b && x >= b.a && x < b.b;
  };
  const mid = (y: number) => {
    const b = band(y) ?? top;
    return (b.a + b.b) / 2;
  };
  const cx = Math.round((top.a + top.b) / 2);
  // the cracks, from the foot up
  for (const [seed, off, n] of [[11, -3, 20], [12, 5, 13], [13, -8, 8]]) {
    const pts = walk(seed, Math.round(mid(foot - 1)) + off, foot - 1, n, 0.05, -1, 3, 1.6).map(([x, y]) => [Math.round(x + (mid(y) - mid(foot - 1)) * 0.8), y] as [number, number]);
    crack(p, pts, inside);
  }
  // flesh wound round it: the half of each strand in front of the tower
  for (const ph of [0, Math.PI]) {
    const N = 110;
    for (let i = 0; i < N; i++) {
      const u = i / N;
      if (Math.cos(u * 13 + ph) < 0) continue;
      const y = Math.round(foot - 2 - u * (foot - top.y - 16));
      const b = band(y);
      if (!b) continue;
      const half = (b.b - b.a) / 2;
      const x = Math.round((b.a + b.b) / 2 + Math.sin(u * 13 + ph) * (half + 1));
      rect(p, x - 1, y, 3, 2, '#6a1020', false);
      put(p, x - 1, y, '#c03040', false);
      if (i % 9 === 4) put(p, x + 1, y + 1, '#ff8a7a', false);
    }
  }
  eye(p, cx, top.y + 6, 4, 2);
  // the torn roof: a broken stump on the top floor and pieces of it hanging in the air above
  for (let r = 0; r < 5; r++) {
    const w = Math.round((top.b - top.a) / 2 + 3 - r * 1.2) * 2;
    for (let x = 0; x < w; x++) {
      // torn: the stump stands higher on one side, and its edge is ragged
      const height = 2 + Math.round(3 * (x / w)) - ((x * 7) % 5 === 0 ? 1 : 0);
      if (r >= height) continue;
      put(p, cx - w / 2 + x, top.y - 1 - r, r === height - 1 ? '#c03040' : r % 3 === 2 ? '#4a0810' : '#8a1018', false);
    }
  }
  for (const [x, y, w] of [[cx - 6, top.y - 9, 5], [cx + 1, top.y - 12, 4], [cx - 3, top.y - 15, 3], [cx + 4, top.y - 17, 2]]) {
    rect(p, x, y, w, 2, '#8a1018', false);
    put(p, x, y, '#c03040', false);
  }
  // it bleeds from two wounds
  for (const [x, y] of [[cx - 2, top.y + 30], [cx + 3, top.y + 48]]) {
    const xx = Math.round(x + (mid(y) - cx));
    if (!inside(xx, y)) continue;
    put(p, xx, y, '#ff4a4a', false);
    for (let d = 1; d < 4; d++) put(p, xx, y + d, d === 3 ? '#c0182866' : '#c01828', false);
  }
  return p;
}

function fangs(): Pic {
  const p = pic(48 + M * 2, 91 + M);
  const [ox, oy] = [M, M];
  // thorns from both spires, out and a little up, their tips red
  for (let y = 18; y < 82; y += 7) {
    const left = Math.floor(y / 7) % 2 === 0;
    for (const [sx, dir] of left ? [[ox - 1, -1], [ox + 30, -1]] : [[ox + 18, 1], [ox + 48, 1]]) {
      if (sx === ox + 30 && (y < 21 || (y > 42 && y < 49))) continue;
      for (let i = 0; i < 5; i++) {
        put(p, sx + dir * i, y - Math.floor((i + 1) / 2), i === 4 ? CRACK : '#5a1020', false);
        if (i < 3) put(p, sx + dir * i, y - Math.floor((i + 1) / 2) + 1, '#2a0810', false);
      }
    }
  }
  // the web between them: spokes from a hub, rings sagging between the spokes
  const hub: [number, number] = [ox + 24, oy + 42];
  const spokes: [number, number][] = [[ox + 18, oy + 16], [ox + 18, oy + 30], [ox + 18, oy + 50], [ox + 18, oy + 66], [ox + 24, oy + 76], [ox + 30, oy + 68], [ox + 30, oy + 52], [ox + 30, oy + 34], [ox + 30, oy + 22]];
  for (const rr of [0.3, 0.55, 0.8])
    for (let i = 0; i < spokes.length; i++) {
      const [a, b] = [spokes[i], spokes[(i + 1) % spokes.length]];
      const at = (s: [number, number]): [number, number] => [Math.round(hub[0] + (s[0] - hub[0]) * rr), Math.round(hub[1] + (s[1] - hub[1]) * rr + 1)];
      line(p, ...at(a), ...at(b), '#b89aa4');
    }
  for (const [x, y] of spokes) line(p, hub[0], hub[1], x, y, '#e8d0d4');
  // a cocoon hangs from the hub
  line(p, hub[0], hub[1], hub[0], hub[1] + 7, '#c8a0a8');
  rect(p, hub[0] - 2, hub[1] + 8, 5, 9, '#d8c0c4', false);
  rect(p, hub[0] - 1, hub[1] + 7, 3, 11, '#d8c0c4', false);
  put(p, hub[0], hub[1] + 12, '#e8283c', false);
  put(p, hub[0], hub[1] + 13, '#8a1018', false);
  rect(p, hub[0] + 2, hub[1] + 9, 1, 7, '#a88a90', false);
  // a red cap on each fang, and what drips from it
  for (const [x, y] of [[ox + 9, oy], [ox + 39, oy + 7]]) {
    for (let i = 0; i < 5; i++) rect(p, x - Math.floor(i / 2) - 1, y - 5 + i, 2 + 2 * Math.floor(i / 2), 1, i === 0 ? '#c03040' : '#8a1018', false);
    put(p, x + 1, y + 4, '#e8283c', false);
    put(p, x + 1, y + 5, '#c0182899', false);
  }
  return p;
}

function beacon(): Pic {
  const p = pic(48 + M * 2, 91 + M);
  const [ox, oy] = [M, M];
  // the lamp is an eye
  eye(p, ox + 24, oy + 14, 8, 4);
  // tentacles out of the sea, round the tower's foot and up its shaft
  strand(p, ox + 3, oy + 74, oy + 30, 1, 0);
  strand(p, ox + 42, oy + 74, oy + 40, -1, 1.5);
  strand(p, ox + 24, oy + 74, oy + 58, 1, 3);
  // a wreck's mast in the water beside it
  line(p, ox + 50, oy + 52, ox + 51, oy + 74, '#3a1410');
  line(p, ox + 47, oy + 57, ox + 53, oy + 56, '#3a1410');
  return p;
}

/** Whether a point of the Ziggurat's picture is on its stone: five tiers, each narrower than the one above. */
function onZiggurat(x: number, y: number): boolean {
  const tiers: [number, number, number, number][] = [[0, 54, 21, 35], [6, 48, 35, 49], [12, 42, 49, 63], [18, 36, 63, 77], [24, 30, 77, 84]];
  return tiers.some(([a, b, y0, y1]) => x - M >= a && x - M < b && y - M >= y0 && y - M < y1);
}

function ziggurat(): Pic {
  const p = pic(54 + M * 2, 98 + M);
  const [ox, oy] = [M, M];
  // two seams of red light split it in three
  crack(p, walk(31, ox + 17, oy + 21, 21, 0.14, 1, 3, 1.1), onZiggurat);
  crack(p, walk(32, ox + 38, oy + 21, 21, -0.13, 1, 3, 1.1), onZiggurat);
  // a red flame on it
  rect(p, ox + 21, oy + 18, 12, 3, '#4a1410', false);
  rect(p, ox + 21, oy + 18, 12, 1, '#7a2a20', false);
  for (let i = 0; i < 8; i++) {
    const w = i < 3 ? 6 : i < 5 ? 4 : 2;
    rect(p, ox + 27 - w / 2 + (i > 5 ? 1 : 0), oy + 17 - i, w, 1, i > 5 ? '#ff7a6a' : '#e8283c', false);
  }
  rect(p, ox + 26, oy + 13, 2, 4, HOT, false);
  // cages hang under its overhangs, and the snapped chain's end beside it
  for (const [x, len] of [[ox + 3, 9], [ox + 50, 15], [ox + 15, 6]]) {
    const y0 = oy + (x === ox + 15 ? 63 : 35);
    for (let k = 0; k < len; k++) put(p, x, y0 + k, k % 2 ? '#5a2a30' : '#7a3a40', false);
    rect(p, x - 2, y0 + len, 5, 7, '#1a0508', false);
    for (const k of [0, 2, 4]) rect(p, x - 2 + k, y0 + len, 1, 7, '#7a3a40', false);
    rect(p, x - 2, y0 + len, 5, 1, '#7a3a40', false);
    put(p, x, y0 + len + 4, '#d8c0b0', false);
  }
  line(p, ox + 9, oy + 13, ox + 7, oy + 19, '#7a3a40');
  return p;
}

function needle(): Pic {
  const p = pic(54 + M * 2, 105 + M);
  const [ox, oy] = [M, M];
  const half = (y: number) => (y < 28 ? 3 : 9);
  const on = (x: number, y: number) => y - oy >= 7 && y - oy < 105 && Math.abs(x - ox - 27 + 0.5) < half(y - oy);
  // its lit edge has gone red
  for (let y = 7; y < 105; y++) put(p, ox + 26 + half(y), oy + y, y % 9 === 4 ? HOT : CRACK, false);
  // broken through in four places, red crystal in every break
  for (const yb of [28, 46, 65, 85]) {
    for (let x = -half(yb + 1); x < half(yb + 1); x++) {
      const y = oy + yb + ((x * 7 + yb) % 3) - 1;
      put(p, ox + 27 + x, y - 1, GLOW, false);
      put(p, ox + 27 + x, y, (x + yb) % 4 === 0 ? HOT : '#ff6a5a', false);
      put(p, ox + 27 + x, y + 1, CRACK, false);
      put(p, ox + 27 + x, y + 2, GLOW, false);
    }
    // a crystal grown out of the break
    for (let i = 0; i < 5; i++) put(p, ox + 27 + half(yb + 1) + i, oy + yb - Math.floor(i / 2), i === 4 ? HOT : CRACK, false);
  }
  crack(p, walk(61, ox + 24, oy + 104, 5, 0, -1, 3, 1.2), on);
  crack(p, walk(62, ox + 30, oy + 82, 4, 0, -1, 3, 1), on);
  // a red halo round its tip, and shards circling under it
  for (let a = 0; a < Math.PI * 2; a += 0.04) {
    const [hx, hy] = [Math.round(ox + 27 + Math.cos(a) * 11), Math.round(oy + 9 + Math.sin(a) * 3)];
    if (Math.sin(a) > 0 || Math.abs(hx - ox - 27) > 3) put(p, hx, hy, Math.sin(a) > 0 ? '#ff6a5a' : '#a01422', false);
  }
  for (let i = 0; i < 7; i++) {
    const a = 0.5 + (i * Math.PI * 2) / 7;
    const [sx, sy] = [Math.round(ox + 27 + Math.cos(a) * 17), Math.round(oy + 22 + Math.sin(a) * 5)];
    const front = Math.sin(a) > 0;
    if (!front && Math.abs(sx - ox - 27) < 4) continue;
    rect(p, sx, sy, front ? 2 : 1, front ? 3 : 2, front ? '#4a1020' : '#2a0810', false);
    put(p, sx, sy, CRACK, false);
  }
  return p;
}

/**
 * Each blood tower's picture for the Towers screen and where it lies over the silhouette: its left and top from
 * the silhouette's own box, in design pixels (the Spire's top is its top floor's, under the roof).
 */
export const MOON_TOWERS: Record<TowerTheme, { paint: () => Pic; left: number; top: number }> = {
  spire: { paint: spire, left: -M * 4, top: -M * 3 * 4 },
  fangs: { paint: fangs, left: -M * 4, top: -M * 4 },
  beacon: { paint: beacon, left: -M * 4, top: -M * 4 },
  ziggurat: { paint: ziggurat, left: -M * 4, top: -M * 4 },
  needle: { paint: needle, left: -M * 4, top: -M * 4 },
};

const painted = new Map<TowerTheme, Pic>();

/** A blood tower's picture, painted the first time it is asked for. */
export function moonTowerPic(theme: TowerTheme): Pic {
  let p = painted.get(theme);
  if (!p) painted.set(theme, (p = MOON_TOWERS[theme].paint()));
  return p;
}

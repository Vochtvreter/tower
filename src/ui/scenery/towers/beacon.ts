/** The Drowned Beacon's own scenery pieces. */

import { fromRows, get, masonry, mirror, mix, pic, put, rect, rng } from '../paint';
import type { Pic, Ramp } from '../paint';
import type { SceneryTheme } from '../pieces';

/**
 * The Drowned Beacon: the inside of a lighthouse the sea has come into. Wet
 * brick under heavy timber, portholes on the sea, ship's lanterns hanging on
 * chains, a net with its floats, a life ring, barrels and rope, a plank floor
 * standing in water, riveted doors.
 */

const IRON = ['#1a1816', '#2e2a26', '#4a4640', '#6e6860', '#9a948a'] as Ramp;
const ROPE = ['#3a3020', '#6a5e48', '#9a8c6c', '#c8b890', '#e4d8b4'] as Ramp;

/** The sea through a round window, `fy` (0..1) of the way down the glass. */
function seaAt(t: SceneryTheme, fy: number, fx: number): string {
  const hz = 0.56;
  if (fy < hz) return t.sky.bands[Math.min(t.sky.bands.length - 1, Math.floor((fy / hz) * t.sky.bands.length))];
  if (fy < hz + 0.07) return '#3d6e6a';
  const [, ws, wb, wl] = t.ground.soil;
  const swell = Math.sin(fx * 18 + fy * 30) > 0.6;
  return swell ? wl : fy < 0.75 ? wb : ws;
}

/** A porthole, 22x22: a brass ring with rivets round thick glass, the sea and sky beyond. */
function porthole(t: SceneryTheme, moon: boolean): Pic {
  const N = 22;
  const p = pic(N, N);
  const c = (N - 1) / 2;
  const [bd, bs, bb, bl, bh] = t.iron;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const dx = x - c;
      const dy = y - c;
      const d = Math.hypot(dx, dy);
      if (d > 10.8) continue;
      const lit = (-dx - dy) / (d || 1);
      if (d > 7.6) {
        // The brass ring, lit on its upper left, with a dark groove round the glass.
        put(p, x, y, d > 10 ? bd : d < 8.4 ? bd : lit > 0.5 ? bh : lit > -0.2 ? bl : lit > -0.7 ? bb : bs);
        continue;
      }
      put(p, x, y, seaAt(t, (y - 3) / (N - 6), x / N));
    }
  // Rivets round the ring.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.round(c + Math.cos(a) * 9.3);
    const y = Math.round(c + Math.sin(a) * 9.3);
    put(p, x, y, bh);
    put(p, x + 1, y + 1, bd);
  }
  if (moon) {
    const [, ms, mb, ml, mh] = t.sky.moon;
    for (const [x, y, k] of [[13, 5, ml], [14, 5, ml], [12, 6, ml], [13, 6, mh], [14, 6, mb], [15, 6, mb], [12, 7, ml], [13, 7, mb], [14, 7, mb], [15, 7, ms], [13, 8, mb], [14, 8, ms]] as [number, number, string][]) put(p, x, y, k);
    // Its path on the water.
    for (const [x, y] of [[13, 13], [14, 14], [13, 15], [15, 16], [12, 17], [14, 18]]) if (get(p, x, y)) put(p, x, y, mix(ml, '#3d6e6a', 0.35));
  } else {
    for (const [x, y] of [[7, 6], [13, 4], [15, 8]]) put(p, x, y, t.sky.stars[0]);
  }
  // The thick glass catching the lamplight in an arc on its upper left.
  for (const [x, y] of [[6, 7], [7, 6], [6, 8], [8, 5], [9, 5]]) {
    const g = get(p, x, y);
    if (g) put(p, x, y, mix(g, '#fff3d6', 0.22));
  }
  return p;
}

/** A ship's lantern, 10x16: a ring to hang it by, a cap, glass round the flame in a cage of bars, a base. */
function lantern(t: SceneryTheme): Pic {
  const [bd, bs, bb, bl, bh] = t.iron;
  return fromRows(
    [
      '...hll....',
      '...l..s...',
      '....bs....',
      '..hlbbss..',
      '.hlbbbbbs.',
      '.dyYYYYyd.',
      '.byYwwYyd.',
      '.byYwWYyd.',
      '.dyYwwYyd.',
      '.byYYYYyd.',
      '.byyYYyyd.',
      '.dyyyyyyd.',
      '.lbbbbbbs.',
      '..lbbbbs..',
      '...dbbd...',
      '....dd....',
    ],
    { h: bh, l: bl, b: bb, s: bs, d: bd, y: '#c8902a', Y: '#ffd166', w: '#fff3d6', W: '#ffffff' },
  );
}

/** A link of chain, 3x4, repeated down from the ceiling. */
function chain(): Pic {
  return fromRows(['.l.', 'l.s', '.s.', '.d.'], { l: IRON[4], s: IRON[2], d: IRON[1] });
}

/** A net slung between two hooks, 40x16: mesh sagging in the middle, cork floats along its edge. */
function net(): Pic {
  const W = 40;
  const H = 16;
  const p = pic(W, H);
  const bottom = (x: number) => Math.round(2 + 11 * Math.sin((Math.PI * x) / (W - 1)) ** 0.8);
  for (let x = 1; x < W - 1; x++) {
    const b = bottom(x);
    const top = Math.round(Math.sin((Math.PI * x) / (W - 1)) * 2);
    put(p, x, top, ROPE[3], false);
    for (let y = top + 1; y <= b; y++) {
      if ((x + y) % 4 === 0) put(p, x, y, ROPE[2], false);
      else if ((x - y + 40) % 4 === 0) put(p, x, y, ROPE[1], false);
    }
    put(p, x, b, ROPE[2], false);
  }
  // Floats tied along the bottom edge.
  for (let x = 4; x < W - 3; x += 6) {
    const y = bottom(x);
    rect(p, x - 1, y, 3, 2, '#a85a26', false);
    put(p, x - 1, y, '#ffb070', false);
    put(p, x, y, '#d8803a', false);
    put(p, x + 1, y + 1, '#6a3414', false);
  }
  // Hooks at each end.
  for (const x of [0, W - 1]) {
    put(p, x, 0, IRON[4], false);
    put(p, x, 1, IRON[2], false);
  }
  return p;
}

/** A life ring hanging on a peg, 18x18: red and white quarters with rope tied round it. */
function ring(t: SceneryTheme): Pic {
  const N = 18;
  const p = pic(N, N);
  const c = (N - 1) / 2;
  const red = t.cloth.ramp;
  const white = t.cloth.stripes ?? (['#8a8476', '#c4beb0', '#e4dccc', '#f4efe1', '#ffffff'] as Ramp);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const dx = x - c;
      const dy = y - c + 0.5;
      const d = Math.hypot(dx, dy);
      if (d > 8.4 || d < 4.2) continue;
      const q = (Math.floor(((Math.atan2(dy, dx) + Math.PI) / (Math.PI / 2)) + 0.5) % 4) % 2;
      const ramp = q ? red : white;
      // Round in section: lit across its upper left half, dark toward the hole and the lower right.
      const lit = (-dx - dy) / (d || 1);
      const mid = Math.abs(d - 6.3);
      const k = mid > 1.6 ? 1 : lit > 0.4 ? 4 : lit > -0.2 ? 3 : lit > -0.7 ? 2 : 1;
      put(p, x, y, ramp[k]);
    }
  // Rope wrapped round it at the diagonals, and the peg.
  for (const [x, y] of [[3, 3], [13, 3], [3, 13], [13, 13]]) {
    put(p, x, y, ROPE[3]);
    put(p, x + 1, y + 1, ROPE[1]);
  }
  put(p, 8, 0, IRON[4]);
  put(p, 9, 0, IRON[2]);
  return p;
}

/** A barrel, 12x16: staves bulging, brass hoops, a dark lid. */
function barrel(t: SceneryTheme): Pic {
  const [d, s, b, l, h] = t.wood;
  const [, hs, hb, hl] = t.iron;
  const cols = [d, s, b, b, l, h, l, b, b, s, s, d];
  const p = pic(12, 16);
  for (let y = 0; y < 16; y++) {
    const inset = y < 2 || y > 13 ? 1 : 0;
    for (let x = inset; x < 12 - inset; x++) put(p, x, y, cols[x]);
    if (y % 5 === 3) for (let x = inset + 1; x < 11 - inset; x += 3) put(p, x, y, mix(cols[x], d, 0.5));
  }
  rect(p, 1, 0, 10, 1, s);
  rect(p, 2, 0, 8, 1, mix(b, d, 0.5));
  for (const y of [2, 7, 13]) for (let x = 0; x < 12; x++) if (get(p, x, y)) put(p, x, y, x < 4 ? hl : x < 8 ? hb : hs);
  return p;
}

/** A coil of rope on the floor, 14x6. */
function coil(): Pic {
  const p = pic(14, 6);
  for (let y = 0; y < 6; y++)
    for (let x = 0; x < 14; x++) {
      const d = Math.hypot((x - 6.5) / 7, (y - 3) / 3);
      if (d > 1) continue;
      const ring = Math.floor(d * 4);
      put(p, x, y, d < 0.25 ? ROPE[0] : (ring + x) % 2 ? ROPE[2] : y < 3 ? ROPE[3] : ROPE[1]);
    }
  put(p, 13, 4, ROPE[2]);
  return p;
}

/** A crate, 14x14: planks in a frame with a brace across. */
function crate(t: SceneryTheme): Pic {
  const [d, s, b, l, h] = t.wood;
  const p = pic(14, 14, b);
  for (const y of [4, 9]) rect(p, 0, y, 14, 1, s);
  for (let i = 0; i < 14; i++) {
    put(p, i, 0, h);
    put(p, i, 1, l);
    put(p, i, 12, s);
    put(p, i, 13, d);
    put(p, 0, i, l);
    put(p, 1, i, l);
    put(p, 12, i, s);
    put(p, 13, i, d);
  }
  for (let k = 2; k < 12; k++) {
    put(p, k, 13 - k, l);
    put(p, k + 1, 13 - k, s);
  }
  for (const [x, y] of [[1, 1], [12, 1], [1, 12], [12, 12]]) put(p, x, y, t.iron[3]);
  return p;
}

/** The ceiling: a heavy timber beam, its grain and iron straps, a lit underside. 80x9. */
function ceiling(t: SceneryTheme): Pic {
  const W = 80;
  const [d, s, b, l, h] = t.wood;
  const p = pic(W, 9, b);
  const r = rng(45);
  rect(p, 0, 0, W, 1, d);
  rect(p, 0, 1, W, 1, s);
  for (let i = 0; i < 9; i++) {
    const y = 2 + Math.floor(r() * 4);
    const x = Math.floor(r() * W);
    const len = 5 + Math.floor(r() * 10);
    for (let k = 0; k < len; k++) put(p, x + k, y, i % 3 ? s : mix(b, d, 0.3));
  }
  rect(p, 0, 6, W, 1, l);
  rect(p, 0, 7, W, 1, h);
  rect(p, 0, 8, W, 1, d);
  // Iron straps round the beam, bolted.
  for (const x of [10, 50]) {
    rect(p, x, 0, 3, 8, IRON[2]);
    for (let y = 0; y < 8; y++) put(p, x, y, IRON[3]);
    put(p, x + 1, 3, IRON[4]);
    put(p, x + 2, 4, IRON[0]);
  }
  return p;
}

/** A post of tarred timber, 10x16: grain down it, an iron band. */
function post(t: SceneryTheme, litRight: boolean): Pic {
  const [d, s, b, l, h] = t.wood;
  const cols = [d, s, s, b, b, b, l, h, l, s];
  const p = pic(10, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 10; x++) put(p, x, y, cols[x]);
  for (const [x, y0, len] of [[3, 1, 5], [5, 8, 6], [4, 4, 3], [7, 10, 4]]) for (let k = 0; k < len; k++) put(p, x, y0 + k, mix(cols[x], d, 0.35));
  for (let x = 0; x < 10; x++) {
    put(p, x, 12, x > 5 ? IRON[4] : IRON[2]);
    put(p, x, 13, IRON[1]);
  }
  put(p, 7, 12, IRON[0]);
  return litRight ? p : mirror(p);
}

/** The post's head (a bolster under the beam, braced) or its foot (a stone footing, wet, weed on it), 10x6. */
function postEnd(t: SceneryTheme, litRight: boolean, top: boolean): Pic {
  const p = pic(10, 6);
  if (top) {
    const [d, s, b, l, h] = t.wood;
    rect(p, 0, 0, 10, 3, b);
    rect(p, 0, 0, 10, 1, s);
    rect(p, 0, 2, 10, 1, l);
    put(p, 9, 2, h);
    for (let y = 3; y < 6; y++) for (let x = 0; x < 10; x++) put(p, x, y, x < 3 ? s : x > 6 ? l : b);
    rect(p, 0, 5, 10, 1, d);
  } else {
    const [d, s, b, l, h] = t.dressed;
    rect(p, 0, 0, 10, 6, b);
    rect(p, 0, 0, 10, 1, h);
    rect(p, 0, 1, 10, 1, l);
    rect(p, 8, 1, 2, 5, s);
    rect(p, 0, 5, 10, 1, d);
    for (const x of [1, 2, 6]) put(p, x, 4, '#2f6a4a');
    put(p, 2, 3, '#4a8a5a');
  }
  return litRight ? p : mirror(p);
}

/** The floor: wet planks with their nails, on a footing of sea-worn stone. 96x20. */
function floor(t: SceneryTheme): Pic {
  const W = 96;
  const [d, s, b, l, h] = t.wood;
  const p = pic(W, 20, t.floor.mortar);
  const r = rng(39);
  for (let x = 0; x < W; x++) put(p, x, 0, r() < 0.15 ? h : l);
  // Three rows of planks, their ends staggered, darkened by the water.
  for (let row = 0; row < 3; row++) {
    const y = 1 + row * 2;
    let x = row * 11;
    while (x < W + row * 11) {
      const len = 18 + Math.floor(r() * 4) * 6;
      const tint = r() * 0.25;
      for (let k = 0; k < len - 1; k++) {
        put(p, x + k, y, mix(row === 0 ? l : b, '#16292c', tint));
        put(p, x + k, y + 1, mix(row === 2 ? s : b, '#16292c', tint + 0.1));
      }
      put(p, x + len - 1, y, d);
      put(p, x + len - 1, y + 1, d);
      put(p, x + 1, y, IRON[3]);
      put(p, x + len - 3, y, IRON[3]);
      x += len;
    }
  }
  rect(p, 0, 7, W, 1, d);
  const face = masonry({ w: W, h: 12, course: 6, widths: [10, 12, 14], stone: t.floor.face, mortar: t.floor.mortar, tone: 0.1, chips: 0.2, cracks: 0.1, pits: 1.2, seed: 47, decor: t.decor });
  for (let y = 0; y < 12; y++) for (let x = 0; x < W; x++) put(p, x, 8 + y, get(face, x, y));
  return p;
}

/**
 * A riveted iron doorway, 24x42 (a bulkhead: square with rounded corners and
 * a raised sill), or the sea gate, 32x54, open on the water.
 */
function door(t: SceneryTheme, gate: boolean): Pic {
  const W = gate ? 32 : 24;
  const H = gate ? 54 : 42;
  const p = pic(W, H);
  const [bd, bs, bb, bl, bh] = IRON;
  const f = 3;
  const inside = (x: number, y: number, inset: number) => {
    const x0 = inset;
    const x1 = W - 1 - inset;
    const y0 = inset;
    if (x < x0 || x > x1 || y < y0) return false;
    const rad = gate ? 10 - inset * 0.5 : 4;
    // Rounded top corners.
    const cy = y0 + rad;
    if (y < cy && (x < x0 + rad || x > x1 - rad)) {
      const cx = x < x0 + rad ? x0 + rad : x1 - rad;
      if (Math.hypot(x - cx, y - cy) > rad + 0.3) return false;
    }
    return true;
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!inside(x, y, 0)) continue;
      if (inside(x, y, f) && y < H - 2) {
        if (gate) {
          const fy = (y - f) / (H - f - 2);
          put(p, x, y, seaAt(t, fy * 0.9 + 0.05, x / W), false);
        } else put(p, x, y, y > H - 7 ? mix('#0b0a14', '#16292c', (y - (H - 7)) / 6) : '#0b0a14', false);
        continue;
      }
      // The frame: lit on its upper left, its inner edge in shadow.
      const innerEdge = inside(x + 1, y, f) || inside(x, y + 1, f) || inside(x - 1, y, f);
      const left = x < W / 2;
      put(p, x, y, innerEdge ? bd : !inside(x - 1, y, 0) || !inside(x, y - 1, 0) ? bh : left ? bl : bb, false);
    }
  // Rivets down the frame.
  for (let y = 6; y < H - 3; y += 4) {
    put(p, 1, y, bh, false);
    put(p, W - 2, y, bs, false);
  }
  if (gate) {
    // A mooring post standing in the water outside.
    for (let y = 30; y < 44; y++) {
      put(p, 21, y, t.wood[3], false);
      put(p, 22, y, t.wood[1], false);
    }
    put(p, 21, 29, t.wood[4], false);
  } else {
    // The heavy door, swung open against the inside of the frame.
    for (let y = f + 2; y < H - 3; y++) {
      put(p, W - f - 1, y, bb, false);
      put(p, W - f - 2, y, bs, false);
    }
    put(p, W - f - 2, 20, bh, false);
  }
  // The raised sill.
  rect(p, 0, H - 2, W, 1, bh, false);
  rect(p, 0, H - 1, W, 1, bs, false);
  return p;
}

export function beaconPics(t: SceneryTheme): Record<string, Pic> {
  return {
    ceiling: ceiling(t),
    floor: floor(t),
    'pillar-l': post(t, true),
    'pillar-r': post(t, false),
    'cap-l': postEnd(t, true, true),
    'cap-r': postEnd(t, false, true),
    'base-l': postEnd(t, true, false),
    'base-r': postEnd(t, false, false),
    door: door(t, false),
    gate: door(t, true),
    porthole: porthole(t, false),
    'porthole-moon': porthole(t, true),
    lantern: lantern(t),
    chain: chain(),
    net: net(),
    ring: ring(t),
    barrel: barrel(t),
    coil: coil(),
    crate: crate(t),
  };
}


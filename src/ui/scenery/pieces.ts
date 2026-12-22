/**
 * The common scenery pieces (walls, floors, ceilings, pillars, windows, doors, lights,
 * ladders, the map's stonework, roofs, ground and moon), painted from a tower's
 * materials; also the Crooked Spire's own pieces.
 */

import { get, masonry, mirror, mix, pic, put, rect, rng, shadeStone } from './paint';
import type { Masonry, Pic, Ramp, StoneBox } from './paint';

/** The comparison only changes pictures when they are regenerated, never per frame. */
let stoneRefinement = true;
export function setStoneRefinement(enabled: boolean) {
  stoneRefinement = enabled;
}

/** Keep this first material pass local to the Crooked Spire's own stonework. */
const refineSpireStone = (t: SceneryTheme) => stoneRefinement && t.pics === spirePics;

/**
 * Shallow tooling, a second bevel and broad wear in the face of a dressed block.
 * The small independent seed leaves the original stone layout, cracks and pits
 * intact. Detail stays in the material's own five-step ramp rather than adding
 * speckle or bright marks behind the combatants.
 */
function finishSpireStone(p: Pic, b: StoneBox, seed: number) {
  const { x, y, w, h, ramp } = b;
  if (w < 7 || h < 5) return;
  const r = rng(seed + x * 37 + y * 101 + b.row * 11);
  const [, shadow, base, light, hi] = ramp;
  const upper = mix(base, light, 0.48);
  const lower = mix(base, shadow, 0.55);
  const worn = mix(base, light, 0.2);
  // Only replace the untouched face; authored pits, cracks and missing corners remain.
  for (let xx = x + 1; xx < x + w - 2; xx++) {
    if (get(p, xx, y + 1) === base) put(p, xx, y + 1, upper);
    if (get(p, xx, y + h - 2) === base) put(p, xx, y + h - 2, lower);
  }
  for (let yy = y + 2; yy < y + h - 2; yy++) {
    if (get(p, x + w - 2, yy) === base) put(p, x + w - 2, yy, lower);
  }
  // One calm patch of rubbed stone, with an occasional short chisel groove.
  const length = Math.min(w - 5, 3 + Math.floor(r() * 6));
  const left = x + 2 + Math.floor(r() * Math.max(1, w - length - 4));
  const row = y + 2 + Math.floor(r() * Math.max(1, h - 5));
  for (let i = 0; i < length; i++) {
    if (get(p, left + i, row) === base) put(p, left + i, row, worn);
    if (i > 0 && i < length - 1 && get(p, left + i, row + 1) === base) put(p, left + i, row + 1, worn);
  }
  if (r() < 0.28 && get(p, left + 1, row + 1) === worn) {
    put(p, left + 1, row + 1, shadow);
    put(p, left + 2, row + 1, mix(shadow, base, 0.55));
    if (get(p, left + 1, row) === worn) put(p, left + 1, row, light);
  }
  // The cut edge catches light in a short run instead of outlining the entire block.
  if (r() < 0.45) {
    const edge = x + 3 + Math.floor(r() * Math.max(1, w - 7));
    for (let i = 0; i < 2; i++) if (get(p, edge + i, y) === light) put(p, edge + i, y, mix(light, hi, 0.38));
  }
}

/**
 * The pieces a room and the tower map are built from, painted from a tower's
 * materials (`SceneryTheme` in themes.ts). Every piece keeps the shape it had
 * when it was drawn in CSS; what changed is how it is drawn: stones with lit
 * and shadowed edges, wood with grain, iron with a shine, cloth in folds.
 * The light comes from the upper left, as on the figures, except where a
 * piece stands beside the torches.
 */

/** What a tower's rooms and map are made of. */
export interface SceneryTheme {
  /** The room's back wall, and the same wall in deeper shadow (a corridor's low ceiling, the bridge's towers). */
  wall: Omit<Masonry, 'seed'>;
  wallDark?: Ramp;
  /** Floor slabs and the face of the floor under them. */
  floor: { top: Ramp; face: Ramp; mortar: string; lip: string; inlay?: string };
  /** The ceiling beam. */
  ceiling: { ramp: Ramp; mortar: string };
  /** Dressed stone: pillars, window and door surrounds. */
  dressed: Ramp;
  wood: Ramp;
  /** The banner's rod, if it is not wood. */
  rod?: Ramp;
  /** A bridge's deck, if it is not wood. */
  deck?: Ramp;
  iron: Ramp;
  cloth: { ramp: Ramp; trim: string; stripes?: Ramp };
  /** The night outside the windows and the gate: bands top to bottom, stars, and the moon. */
  sky: { bands: string[]; stars: string[]; moon: Ramp; horizon?: { at: number; colors: string[] } };
  /** The tower map: a room's back wall in each state, its frame, the solid masonry and the roof. */
  map: {
    lit: Ramp;
    dim: Ramp;
    beaten: Ramp;
    here: Ramp;
    solid: Ramp;
    frame: Ramp;
    mortar: (base: string) => string;
    /** Stone widths on the map, mortar included (small bricks unless a tower says otherwise). */
    widths?: number[];
    /** How the map's walls are laid, where it is not in even courses of 7 (rough stone, glass slabs). */
    lay?: Partial<Pick<Masonry, 'courses' | 'round' | 'course'>>;
  };
  /** What the tower stands in: grass on soil, the sea, sand or glass. */
  ground: { grass: Ramp; soil: Ramp; kind?: 'grass' | 'sea' };
  /** The moon over the tower map. */
  moon: { ramp: Ramp; kind: 'moon' | 'sun' | 'eclipse' };
  /** A tower's own touches on its stones: moss, weed, glyphs, glints. */
  decor?: Masonry['decor'];
  /**
   * The tower's own pieces: what dresses its rooms (sets.ts) and any common
   * piece it builds its own way (its floor, ceiling, pillars, doors, bridge).
   */
  pics: (t: SceneryTheme) => Record<string, Pic>;
}

/* ------------------------------------------------------------------ */
/* Walls, floors and ceilings (tiles)                                  */
/* ------------------------------------------------------------------ */

export function roomWall(t: SceneryTheme, seed = 11): Pic {
  return masonry({ ...t.wall, seed, decor: refineSpireStone(t) ? (p, b, r) => {
    t.decor?.(p, b, r);
    finishSpireStone(p, b, seed * 97);
  } : t.decor });
}

/** The wall again, a step darker: in the shade of a low ceiling or a tower's far side. */
export function roomWallDark(t: SceneryTheme): Pic {
  const ramp = t.wallDark ?? (t.wall.stone.map((c) => mix(c, '#05040c', 0.35)) as Ramp);
  return masonry({ ...t.wall, stone: ramp, mortar: mix(t.wall.mortar, '#05040c', 0.3), seed: 23,
    decor: refineSpireStone(t) ? (p, b) => finishSpireStone(p, b, 23 * 97) : undefined });
}

/**
 * The floor, 20 pixels deep (60 in the room): a worn lip lit by the torches,
 * slabs seen from above, their front edge, and the course of blocks under them.
 */
export function roomFloor(t: SceneryTheme): Pic {
  const W = 96;
  const p = pic(W, 20, t.floor.mortar);
  const r = rng(31);
  const [, , , tl, th] = t.floor.top;
  const refined = refineSpireStone(t);
  // The lip: the front edge of the slabs, catching the light.
  for (let x = 0; x < W; x++) {
    put(p, x, 0, r() < 0.12 ? tl : t.floor.lip);
    put(p, x, 1, r() < 0.1 ? th : tl);
  }
  // Slabs, seen from above: lit at the back, darker toward the front.
  let x = 0;
  while (x < W) {
    const w = Math.min(W - x, 14 + Math.floor(r() * 4) * 4);
    const ramp = t.floor.top.map((c) => mix(c, r() < 0.5 ? '#05040c' : '#fff4e0', r() * 0.06)) as Ramp;
    rect(p, x, 2, w - 1, 5, ramp[2]);
    rect(p, x, 2, w - 1, 1, ramp[3]);
    rect(p, x, 6, w - 1, 1, ramp[1]);
    put(p, x, 2, ramp[4]);
    // A scuff or two where feet have worn the stone.
    for (let i = 0; i < 2; i++) {
      const sx = x + 2 + Math.floor(r() * (w - 5));
      const sy = 3 + Math.floor(r() * 3);
      put(p, sx, sy, ramp[3]);
      put(p, sx + 1, sy, ramp[3]);
    }
    if (r() < 0.4) put(p, x + 1 + Math.floor(r() * (w - 3)), 4 + Math.floor(r() * 2), ramp[1]);
    // An inlaid line along the slab, where the tower has one.
    if (t.floor.inlay) for (let k = 2; k < w - 3; k++) put(p, x + k, 5, k % 2 ? t.floor.inlay : mix(t.floor.inlay, ramp[2], 0.4));
    if (refined) {
      // A worn tread across the slab, with a warmer exposed front corner.
      const soft = mix(ramp[2], ramp[3], 0.45);
      for (let k = 3; k < w - 4; k++) {
        if (get(p, x + k, 3) === ramp[2]) put(p, x + k, 3, soft);
        if (get(p, x + k, 5) === ramp[2]) put(p, x + k, 5, mix(ramp[2], ramp[1], 0.35));
      }
      put(p, x + 1, 6, mix(ramp[3], t.wood[3], 0.12));
      put(p, x + 2, 6, ramp[2]);
      put(p, x + w - 2, 5, ramp[0]);
      put(p, x + w - 3, 5, ramp[1]);
    }
    x += w;
  }
  // The slabs' front edge, then the face of the floor in a course of blocks.
  rect(p, 0, 7, W, 1, t.floor.face[0]);
  x = 6;
  const face = { mortar: t.floor.mortar, chips: 0.25, cracks: 0.15, pits: 1 };
  while (x < W + 6) {
    const w = 18 + Math.floor(r() * 3) * 6;
    const ramp = t.floor.face.map((c) => mix(c, '#05040c', r() * 0.12)) as Ramp;
    const block = { x, y: 8, w: w - 1, h: 11, ramp, row: 0 };
    shadeStone(p, block, r, face);
    if (refined) {
      finishSpireStone(p, block, 1301);
      // Keep damp seams low on the foundation, away from the readable fighting plane.
      const weather = rng(x * 13 + 1907);
      if (weather() < 0.32) {
        const start = x + 2 + Math.floor(weather() * Math.max(1, w - 7));
        const moss = mix(t.ground.grass[2], ramp[1], 0.55);
        put(p, start, 18, moss);
        put(p, start + 1, 18, moss);
        put(p, start + 1, 17, mix(moss, ramp[2], 0.4));
        put(p, start + 2, 18, mix(moss, ramp[0], 0.4));
      }
    }
    x += w;
  }
  // The lowest row sinks into the dark.
  for (let xx = 0; xx < W; xx++) put(p, xx, 19, t.floor.mortar);
  return p;
}

/** The ceiling: a course of heavy blocks, lit from below along its lower edge, over a line of shadow. */
export function roomCeiling(t: SceneryTheme): Pic {
  const W = 80;
  const p = pic(W, 7, t.ceiling.mortar);
  const r = rng(41);
  let x = 0;
  while (x < W) {
    const w = 16 + Math.floor(r() * 3) * 4;
    const [deep, shadow, base, light, hi] = t.ceiling.ramp.map((c) => mix(c, '#05040c', r() * 0.1));
    rect(p, x, 0, w - 1, 5, base);
    rect(p, x, 0, w - 1, 1, shadow);
    rect(p, x, 4, w - 1, 1, light);
    put(p, x, 4, hi);
    put(p, x + w - 2, 1, deep);
    put(p, x + w - 2, 2, shadow);
    x += w;
  }
  rect(p, 0, 5, W, 1, t.ceiling.ramp[3]);
  rect(p, 0, 6, W, 1, '#0b0a14');
  return p;
}

/* ------------------------------------------------------------------ */
/* Room pieces                                                          */
/* ------------------------------------------------------------------ */

/**
 * A pillar's shaft, 10 pixels wide (30 in the room), turned so its lit side
 * faces the torches: the left pillar is lit on its right.
 */
export function pillarShaft(t: SceneryTheme, litRight: boolean): Pic {
  const [deep, shadow, base, light, hi] = t.dressed;
  const cols = [deep, shadow, shadow, base, base, base, light, hi, light, shadow];
  const p = pic(10, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 10; x++) put(p, x, y, cols[x]);
  // A joint between drums: a dark line, lit just under it.
  rect(p, 1, 15, 9, 1, deep);
  for (let x = 1; x < 9; x++) put(p, x, 0, x > 5 ? light : base);
  // A worn spot on each drum.
  put(p, 4, 6, shadow);
  put(p, 4, 5, light);
  put(p, 7, 10, base);
  if (refineSpireStone(t)) {
    // Narrow cut flutes turn the shaft into dressed stone without changing its silhouette.
    for (let y = 2; y < 14; y++) {
      put(p, 3, y, mix(shadow, base, 0.45));
      put(p, 4, y, mix(base, light, 0.18));
      if (y < 12) put(p, 6, y, mix(base, light, 0.6));
    }
    rect(p, 2, 13, 6, 1, shadow);
    rect(p, 3, 14, 5, 1, base);
    put(p, 7, 2, mix(hi, t.wood[4], 0.1));
    put(p, 7, 3, mix(light, t.wood[3], 0.08));
    // A single chipped shoulder interrupts the repeated highlight.
    put(p, 7, 9, shadow);
    put(p, 6, 9, base);
    put(p, 7, 8, light);
  }
  return litRight ? p : mirror(p);
}

/** A pillar's capital (top) or base: mouldings that step out, 10x6. */
export function pillarEnd(t: SceneryTheme, litRight: boolean, top: boolean): Pic {
  const [deep, shadow, base, light, hi] = t.dressed;
  const p = pic(10, 6);
  const band = (y: number, from: number, c: string, lit: string) => {
    for (let x = from; x < 10; x++) put(p, x, y, x >= 6 ? lit : c);
    put(p, from, y, deep);
  };
  if (top) {
    band(0, 0, base, hi);
    band(1, 0, shadow, light);
    band(2, 1, deep, shadow);
    band(3, 1, base, light);
    band(4, 2, shadow, base);
    band(5, 1, deep, deep);
  } else {
    band(0, 1, light, hi);
    band(1, 2, shadow, base);
    band(2, 1, base, light);
    band(3, 0, base, hi);
    band(4, 0, shadow, base);
    band(5, 0, deep, shadow);
  }
  if (refineSpireStone(t)) {
    // A small recess between mouldings, and a warm catch on the exposed upper arris.
    put(p, 4, top ? 2 : 1, deep);
    put(p, 5, top ? 3 : 2, mix(base, light, 0.4));
    put(p, 7, top ? 0 : 3, mix(hi, t.wood[4], 0.12));
    put(p, 8, top ? 1 : 4, mix(light, hi, 0.3));
    put(p, 1, top ? 1 : 4, shadow);
  }
  return litRight ? p : mirror(p);
}

/** The Crooked Spire's own pieces: its pointed windows, its banner on a rod, its iron sconces. */
export function spirePics(t: SceneryTheme): Record<string, Pic> {
  return { window: windowPiece(t, false), 'window-moon': windowPiece(t, true), banner: bannerPiece(t), rod: rodPiece(t), sconce: sconcePiece(t) };
}

/** The night seen through an opening, `f` of the way down it: sky in bands, then the ground. */
export function nightAt(t: SceneryTheme, f: number, groundAt = 0.62): string {
  const sky = t.sky.bands;
  if (f < groundAt) return sky[Math.min(sky.length - 1, Math.floor((f / groundAt) * sky.length))];
  return f < groundAt + 0.04 ? t.ground.grass[2] : t.ground.soil[1];
}

/** Half the width of a pointed arch at row y of its head, for an opening `w` wide. */
function archHalf(y: number, w: number): number {
  // Two arcs meeting at the top: radius w, centred on the far side of the opening.
  const R = w * 0.9;
  const c = R - w / 2;
  const dy = Math.max(0, R * 0.98 - y);
  if (dy >= R) return 0;
  return Math.max(0, Math.sqrt(R * R - dy * dy) - c);
}

/**
 * A pointed window, 24x46 (72x138 in the room): a stone surround with a lit
 * sill, a deep reveal, the night outside in panes of leaded glass, a mullion
 * and a transom. `moon` puts the moon in the lower right pane.
 */
export function windowPiece(t: SceneryTheme, moon: boolean): Pic {
  const W = 24;
  const H = 46;
  const p = pic(W, H);
  const [deep, shadow, base, light, hi] = t.dressed;
  const head = 12;
  const outer = (y: number) => (y >= head ? W / 2 : archHalf(y, W) * (W / 2 / archHalf(head, W)));
  const inner = (y: number) => (y < 3 ? 0 : Math.max(0, outer(y - 3) - 3));
  const sky = t.sky.bands;
  const glassTop = 3;
  const glassBottom = H - 4;
  for (let y = 0; y < H - 3; y++) {
    const o = outer(y);
    const i = inner(y);
    for (let x = 0; x < W; x++) {
      const dx = Math.abs(x + 0.5 - W / 2);
      if (dx > o) continue;
      if (dx <= i && y >= glassTop) {
        // Glass: the sky in bands, a horizon if the tower has one.
        const f = (y - glassTop) / (glassBottom - glassTop);
        let c = sky[Math.min(sky.length - 1, Math.floor(f * sky.length))];
        const hz = t.sky.horizon;
        if (hz && f >= hz.at) c = hz.colors[Math.min(hz.colors.length - 1, Math.floor(((f - hz.at) / (1 - hz.at)) * hz.colors.length))];
        put(p, x, y, c);
        continue;
      }
      // The surround: lit on the left and along its outer edge, shadowed on the right.
      const left = x < W / 2;
      let c = left ? base : shadow;
      if (dx > o - 1) c = left ? light : base;
      if (dx > i && dx <= i + 1 && y >= glassTop) c = deep; // the reveal, in shadow
      put(p, x, y, c);
    }
  }
  // Joints in the surround: radial on the head, every 7 rows down the jambs.
  for (let y = 16; y < H - 4; y += 7) {
    for (const x of [0, 1, 2, W - 3, W - 2, W - 1]) put(p, x, y, deep);
    for (const x of [0, 1]) put(p, x, y + 1, hi);
    put(p, W - 3, y + 1, base);
  }
  for (const [x, y] of [
    [5, 5], [6, 4], [W - 6, 5], [W - 7, 4], [2, 10], [3, 10], [W - 3, 10], [W - 4, 10],
  ])
    put(p, x, y, deep);
  // The keystone at the apex, lit.
  put(p, 11, 1, hi);
  put(p, 12, 1, light);
  // Mullion and transom: dressed stone, lit on the left.
  const mid = W / 2;
  for (let y = glassTop + 1; y < glassBottom; y++) {
    if (get(p, mid - 1, y, false) === deep) continue;
    put(p, mid - 1, y, light);
    put(p, mid, y, shadow);
  }
  const tr = 25;
  for (let x = 0; x < W; x++) {
    const c = get(p, x, tr, false);
    if (c && sky.concat(t.sky.horizon?.colors ?? []).includes(c)) {
      put(p, x, tr, light);
      put(p, x, tr + 1, shadow);
    }
  }
  // Lead in the glass: one thin line across each pane, darker than the night behind it.
  const glass = new Set(sky.concat(t.sky.horizon?.colors ?? []));
  for (const y of [14, 34])
    for (let x = 0; x < W; x++) {
      const c = get(p, x, y, false);
      if (c && glass.has(c)) put(p, x, y, mix(c, '#05040c', 0.5));
    }
  // Stars in the panes, and the glass catching the room's light in one corner of each pane.
  t.sky.stars.forEach((c, i) => {
    const [x, y] = [[4, 9], [16, 14], [7, 31], [18, 22], [5, 19], [14, 36]][i % 6];
    if (glass.has(get(p, x, y, false) ?? '')) put(p, x, y, c);
  });
  // The glass catches the room's light along a diagonal in each pane.
  for (const [x0, y0] of [[4, 22], [14, 22], [4, 40], [14, 40]])
    for (let k = 0; k < 4; k++) {
      const c = get(p, x0 + k, y0 - k, false);
      if (c && glass.has(c)) put(p, x0 + k, y0 - k, mix(c, '#ffe9c8', 0.16));
    }
  if (moon) {
    const [md, ms, mb, ml, mh] = t.sky.moon;
    const mx = 15;
    const my = 28;
    const disk = ['.lll.', 'lhhbb', 'lhbbs', 'lbbbs', '.bss.'];
    const key: Record<string, string> = { l: ml, h: mh, b: mb, s: ms, d: md };
    disk.forEach((row, yy) => [...row].forEach((k, xx) => k !== '.' && put(p, mx + xx, my + yy, key[k])));
    // The moon's light on the glass around it.
    for (const [x, y] of [[mx - 1, my + 2], [mx + 5, my + 2], [mx + 2, my - 1], [mx + 2, my + 5], [mx - 1, my + 1], [mx + 5, my + 3]]) {
      const c = get(p, x, y, false);
      if (c && glass.has(c)) put(p, x, y, mix(c, ml, 0.35));
    }
  }
  // The sill: a lit top, its front in shadow, sticking out over the wall.
  rect(p, 0, H - 4, W, 1, hi, false);
  rect(p, 1, H - 4, 3, 1, mix(hi, '#ffffff', 0.25), false);
  rect(p, 0, H - 3, W, 1, light, false);
  rect(p, 0, H - 2, W, 1, base, false);
  rect(p, 0, H - 1, W, 1, deep, false);
  put(p, W - 1, H - 3, shadow, false);
  put(p, W - 1, H - 2, shadow, false);
  return p;
}

/**
 * A doorway, 24x42 (72x126 in the room): a round-headed arch of voussoirs
 * around a dark passage, with a worn threshold. The gate is the same, larger,
 * open on the night with its portcullis raised.
 */
export function doorPiece(t: SceneryTheme, gate: boolean): Pic {
  const W = gate ? 32 : 24;
  const H = gate ? 54 : 42;
  const p = pic(W, H);
  const [deep, shadow, base, light, hi] = t.dressed;
  const ring = gate ? 4 : 3;
  const R = W / 2;
  const cy = R; // centre of the arch's circle
  const outside = (x: number, y: number) => {
    const dx = x + 0.5 - W / 2;
    if (y >= cy) return Math.abs(dx) > R;
    const dy = cy - y - 0.5;
    return dx * dx + dy * dy > R * R;
  };
  const opening = (x: number, y: number) => {
    const dx = x + 0.5 - W / 2;
    const r = R - ring;
    if (y >= cy) return Math.abs(dx) <= r;
    const dy = cy - y - 0.5;
    return dx * dx + dy * dy <= r * r;
  };
  const r = rng(gate ? 57 : 53);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (outside(x, y)) continue;
      if (opening(x, y)) {
        if (gate) {
          // The night through the gate, and the ground outside.
          const f = y / H;
          const sky = t.sky.bands;
          put(p, x, y, f < 0.62 ? sky[Math.min(sky.length - 1, Math.floor((f / 0.62) * sky.length))] : f < 0.66 ? t.ground.grass[2] : t.ground.soil[1]);
        } else {
          // The passage: black, with the floor beyond just catching some light.
          put(p, x, y, y > H - 7 ? mix('#0b0a14', t.floor.top[1], (y - (H - 7)) / 8) : '#0b0a14');
        }
        continue;
      }
      const left = x + 0.5 < W / 2;
      put(p, x, y, left ? base : shadow);
    }
  // Voussoirs around the head, blocks down the jambs, each with a lit edge.
  const block = (x: number, y: number) => {
    if (outside(x, y) || opening(x, y)) return;
    put(p, x, y, deep);
  };
  for (let a = 0; a <= 180; a += 22.5) {
    const rad = (a * Math.PI) / 180;
    for (let d = R - ring; d <= R; d += 0.5) block(Math.floor(W / 2 + Math.cos(rad) * d - 0.5), Math.floor(cy - Math.sin(rad) * d));
  }
  for (let y = cy + 6; y < H; y += 8) for (let i = 0; i < ring; i++) {
    block(i, y);
    block(W - 1 - i, y);
  }
  // Lit outer edge on the left and top, and a bright lip on the inside of the right jamb where the torchlight falls.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const c = get(p, x, y, false);
      if (!c || c === deep || opening(x, y)) continue;
      const edgeOut = outside(x - 1, y) || outside(x, y - 1) || x === 0;
      const edgeIn = opening(x - 1, y) || opening(x, y + 1);
      if (edgeOut && x + 0.5 < W / 2 + 2) put(p, x, y, r() < 0.15 ? hi : light);
      else if (edgeIn) put(p, x, y, light);
      else if (opening(x + 1, y)) put(p, x, y, deep);
    }
  if (gate) {
    // The portcullis, raised: its last bars and spikes hang in the top of the opening.
    const [id, is, ib, il] = t.iron;
    for (let x = ring + 1; x < W - ring - 1; x++) {
      if (!opening(x, 9)) continue;
      put(p, x, 9, is);
      put(p, x, 10, id);
    }
    for (let x = ring + 2; x < W - ring - 1; x += 4) {
      for (let y = 4; y < 14; y++) if (opening(x, y)) put(p, x, y, y < 12 ? il : ib);
      if (opening(x + 1, 12)) put(p, x + 1, 12, id);
      put(p, x, 14, is);
    }
  }
  // The threshold: a step worn smooth in the middle.
  const th = gate ? 2 : 2;
  rect(p, 0, H - th, W, 1, hi, false);
  rect(p, 0, H - th + 1, W, 1, shadow, false);
  for (let x = Math.floor(W * 0.3); x < Math.ceil(W * 0.7); x++) put(p, x, H - th, light, false);
  return p;
}

/** A torch's iron sconce, 8x9 (24x27 in the room): a cup with a lit rim on a bracket bolted to the wall. */
export function sconcePiece(t: SceneryTheme): Pic {
  const [d, s, b, l, h] = t.iron;
  const rows = [
    'hhllllls',
    'dlbbbbsd',
    '.dsbbsd.',
    '..dlsd..',
    '...ls...',
    '...ls...',
    '.dlhbsd.',
    '.dlbbsd.',
    '..dssd..',
  ];
  const key: Record<string, string> = { d, s, b, l, h };
  const p = pic(8, 9);
  rows.forEach((row, y) => [...row].forEach((k, x) => k !== '.' && put(p, x, y, key[k])));
  return p;
}

/**
 * A banner, 19x40 (57x120 in the room): cloth hanging in folds from its rod,
 * with a hem at the top, seams down the sides and a swallowtail.
 */
export function bannerPiece(t: SceneryTheme): Pic {
  const W = 19;
  const H = 40;
  const p = pic(W, H);
  const [d, s, b, l, h] = t.cloth.ramp;
  // Folds: soft, uneven, catching the torchlight on their crests.
  const fold = [s, s, b, b, l, l, l, b, b, b, s, b, l, h, l, l, b, b, s];
  const stripes = t.cloth.stripes;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      // The swallowtail: the middle third is cut away at the bottom, its edges cut on the slant.
      const k = y - (H - 7);
      const notch = k >= 0 && Math.abs(x - 9) <= k * 0.9;
      if (notch) continue;
      let c = fold[x];
      if (stripes && Math.floor((x + 1) / 4) % 2 === 1) {
        const i = [d, s, b, l, h].indexOf(c);
        c = stripes[Math.max(0, i)];
      }
      put(p, x, y, c);
    }
  // The seams down each side, the hem over the rod at the top and its shadow.
  for (let y = 0; y < H; y++) {
    put(p, 0, y, d);
    put(p, W - 1, y, d);
  }
  rect(p, 0, 0, W, 2, s);
  rect(p, 1, 0, W - 2, 1, l);
  rect(p, 0, 2, W, 1, d);
  // Trim along the tails.
  for (let x = 0; x < W; x++) {
    const y = [...Array(H).keys()].reverse().find((yy) => get(p, x, yy, false) !== null);
    if (y !== undefined && y > H - 8) put(p, x, y, t.cloth.trim);
  }
  // The sides of the tails, cut on the slant.
  return p;
}

/** The rod a banner hangs from: 22x3 (66x9), turned wood or brass with a knob at each end. */
export function rodPiece(t: SceneryTheme): Pic {
  const [d, s, b, l, h] = t.rod ?? t.wood;
  const p = pic(22, 3);
  rect(p, 2, 1, 18, 1, b);
  rect(p, 2, 0, 18, 1, l);
  put(p, 4, 0, h);
  rect(p, 2, 2, 18, 1, d);
  for (const x of [0, 20]) {
    rect(p, x, 0, 2, 3, s);
    put(p, x, 0, l);
    put(p, x + 1, 2, d);
  }
  return p;
}

/** A ladder, a tile 10x6 (30x18): two rails, lit on the left, and a rung with its shadow under it. */
export function ladderTile(t: SceneryTheme): Pic {
  const [d, s, b, l, h] = t.wood;
  const p = pic(10, 6);
  for (let y = 0; y < 6; y++) {
    put(p, 0, y, l);
    put(p, 1, y, b);
    put(p, 8, y, b);
    put(p, 9, y, s);
  }
  put(p, 0, 3, h);
  put(p, 9, 4, d);
  rect(p, 2, 0, 6, 1, l);
  rect(p, 2, 1, 6, 1, s);
  put(p, 2, 0, h);
  // Pegs where the rung goes through the rails.
  put(p, 1, 0, d);
  put(p, 8, 0, d);
  return p;
}

/** The hatch in the ceiling the ladder goes up through: a dark hole in a wooden frame, 18x7. */
export function hatchPiece(t: SceneryTheme): Pic {
  const [d, s, b, l] = t.wood;
  const p = pic(18, 7, '#0b0a14');
  rect(p, 0, 0, 1, 7, b);
  rect(p, 17, 0, 1, 7, s);
  rect(p, 0, 6, 18, 1, l);
  put(p, 17, 6, b);
  rect(p, 1, 5, 16, 1, d);
  return p;
}

/** Planks for signs and bridge decks: a tile with grain running along it, 16x6. */
export function plankTile(t: SceneryTheme, ramp: Ramp = t.wood): Pic {
  const [d, s, b, l, h] = ramp;
  const p = pic(16, 6, b);
  const r = rng(71);
  rect(p, 0, 0, 16, 1, l);
  rect(p, 0, 5, 16, 1, d);
  for (let i = 0; i < 5; i++) {
    const y = 1 + Math.floor(r() * 4);
    const x = Math.floor(r() * 16);
    const len = 3 + Math.floor(r() * 5);
    for (let k = 0; k < len; k++) put(p, x + k, y, s);
  }
  put(p, 2, 1, h);
  put(p, 13, 2, d);
  return p;
}

/* ------------------------------------------------------------------ */
/* The tower map (2 design pixels to a pixel)                          */
/* ------------------------------------------------------------------ */

/** A room's back wall on the map, in small stones (26x14 in the map), in one of its states' colours. */
export function mapWall(t: SceneryTheme, ramp: Ramp, seed: number): Pic {
  return masonry({ w: 52, h: 14, course: 7, widths: t.map.widths ?? [12, 13, 14], stone: ramp, mortar: t.map.mortar(ramp[2]), tone: 0.05, chips: 0.1, cracks: 0, pits: 0.35, seed, decor: t.decor, ...t.map.lay });
}

/** The solid masonry that shapes a tower: bigger blocks of the outside wall. */
export function mapSolid(t: SceneryTheme): Pic {
  return masonry({ w: 50, h: 14, course: 7, widths: [16, 17, 18], stone: t.map.solid, mortar: t.map.mortar(t.map.solid[1]), tone: 0.06, chips: 0.2, cracks: 0.08, pits: 0.8, seed: 83, decor: t.decor, ...t.map.lay });
}

/** Battlements: a tooth 5 wide and a gap, 10x4 (20x8): capped, lit on the left. */
export function merlonTile(t: SceneryTheme): Pic {
  const [d, s, b, l, h] = t.map.frame;
  const p = pic(10, 4);
  rect(p, 0, 0, 5, 4, b);
  rect(p, 0, 0, 5, 1, h);
  rect(p, 0, 1, 1, 3, l);
  rect(p, 4, 1, 1, 3, s);
  put(p, 4, 0, l);
  put(p, 4, 3, d);
  return p;
}

/** Brackets under an overhang: dark blocks in courses, 16x14 (32x28). */
export function corbelTile(t: SceneryTheme): Pic {
  const ramp = t.map.frame.map((c) => mix(c, '#05040c', 0.4)) as Ramp;
  return masonry({ w: 16, h: 14, course: 7, widths: [8], stone: ramp, mortar: t.map.mortar(ramp[1]), tone: 0.04, chips: 0, cracks: 0, pits: 0, seed: 89 });
}

/** The ladder on the map: 5x4 (10x8). */
export function mapLadderTile(t: SceneryTheme): Pic {
  const [d, s, b, l, h] = t.wood;
  const p = pic(5, 4);
  for (let y = 0; y < 4; y++) {
    put(p, 0, y, h);
    put(p, 4, y, b);
  }
  rect(p, 1, 0, 3, 1, l);
  rect(p, 1, 1, 3, 1, mix(s, d, 0.5));
  void s;
  return p;
}

/**
 * Shingles for a roof, laid over the roof's own colours: a lit top edge on
 * each, a shadow under it and the joints between them, 8x4 (16x8). It is see
 * through, so one tile serves every roof.
 */
export function shingleTile(): Pic {
  const p = pic(8, 4);
  rect(p, 0, 0, 7, 1, '#ffffff38');
  put(p, 0, 0, '#ffffff5a');
  rect(p, 0, 3, 8, 1, '#0000004d');
  for (let y = 1; y < 4; y++) put(p, 7, y, '#00000040');
  put(p, 7, 0, '#00000020');
  put(p, 3, 2, '#ffffff14');
  return p;
}

/** The ground the tower stands on: a ragged edge of grass over dark soil and stones, 32x20 (64x40). */
export function groundTile(t: SceneryTheme): Pic {
  if (t.ground.kind === 'sea') return seaTile(t);
  const [gd, gs, gb, gl, gh] = t.ground.grass;
  const [sd, ss, sb, sl] = t.ground.soil;
  const p = pic(32, 20, sd);
  const r = rng(97);
  for (let x = 0; x < 32; x++) {
    put(p, x, 0, r() < 0.3 ? gh : gl);
    put(p, x, 1, gb);
    put(p, x, 2, r() < 0.5 ? gs : gd);
    if (r() < 0.35) put(p, x, 3, gd);
  }
  // Tufts standing up out of the line.
  for (let i = 0; i < 5; i++) {
    const x = Math.floor(r() * 32);
    put(p, x, 0, gh);
  }
  // Stones in the soil, a lit top on each.
  for (let i = 0; i < 9; i++) {
    const x = Math.floor(r() * 32);
    const y = 5 + Math.floor(r() * 13);
    const w = 2 + Math.floor(r() * 3);
    rect(p, x, y, w, 1, ss);
    rect(p, x, y - 1, w - 1, 1, r() < 0.4 ? sl : sb);
  }
  return p;
}

/**
 * The moon over the map, 32x32 (64x64): a shaded disk with its craters, the
 * setting sun over the desert, or the black disk of an eclipse in its ring.
 */
export function moonPiece(t: SceneryTheme): Pic {
  const N = 32;
  const p = pic(N, N);
  const [d, s, b, l, h] = t.moon.ramp;
  const c = (N - 1) / 2;
  const R = 15.6;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const dx = x - c;
      const dy = y - c;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > R) continue;
      if (t.moon.kind === 'eclipse') {
        put(p, x, y, dist > R - 1.2 ? l : dist > R - 2.4 ? s : d);
        if (dist > R - 1.2 && dx < 0 && dy < 0) put(p, x, y, h);
        continue;
      }
      // Lit from the upper left: a terminator curving round the lower right.
      const lit = (-dx * 0.6 - dy * 0.8) / R;
      let col = lit > 0.55 ? h : lit > -0.1 ? l : lit > -0.6 ? b : s;
      if (dist > R - 1.1 && lit < -0.2) col = s;
      if (t.moon.kind === 'sun') col = dist > R - 1.1 ? b : lit > 0.4 ? h : lit > -0.3 ? l : b;
      put(p, x, y, col);
    }
  if (t.moon.kind === 'moon') {
    // Maria and craters, each a dark floor with its lit rim on the lower right.
    const craters: [number, number, number][] = [[10, 12, 2.6], [20, 19, 3.4], [12, 22, 1.6], [22, 10, 1.4]];
    for (const [cx, cy, cr] of craters)
      for (let y = Math.floor(cy - cr - 1); y <= cy + cr + 1; y++)
        for (let x = Math.floor(cx - cr - 1); x <= cx + cr + 1; x++) {
          const e = Math.hypot(x - cx, y - cy);
          const base = get(p, x, y, false);
          if (!base) continue;
          if (e <= cr) put(p, x, y, base === h ? l : base === l ? b : base === b ? s : base, false);
          else if (e <= cr + 0.9 && x + y > cx + cy + 1) put(p, x, y, base === s ? b : base === b ? l : base, false);
        }
  }
  return p;
}

/** The sea the Beacon stands in: a line of foam, the crests of the swell and dark water with glints, 32x20. */
function seaTile(t: SceneryTheme): Pic {
  const [fd, fs, fb, fl, fh] = t.ground.grass;
  const [wd, ws, wb, wl] = t.ground.soil;
  const p = pic(32, 20, wd);
  const r = rng(99);
  for (let x = 0; x < 32; x++) {
    const crest = Math.sin((x / 32) * Math.PI * 4) > 0.3;
    put(p, x, 0, crest ? fh : fl);
    put(p, x, 1, crest ? fl : fb);
    put(p, x, 2, x % 3 ? fs : fb);
    put(p, x, 3, fd);
  }
  for (let y = 5; y < 20; y += 3)
    for (let i = 0; i < 3; i++) {
      const x = Math.floor(r() * 30);
      const w = 2 + Math.floor(r() * 4);
      rect(p, x, y, w, 1, y < 10 ? wl : wb);
      if (r() < 0.5) rect(p, x + 1, y + 1, w, 1, ws);
    }
  return p;
}

/**
 * Brickwork laid over a flat colour, 24x14 (48x28): see-through mortar
 * lines and each brick's lit and shadowed edges, so the far-off towers on the
 * Towers screen read as built of stone whatever their colour.
 */
export function brickOverlay(): Pic {
  const p = pic(24, 14);
  for (let row = 0; row < 2; row++) {
    const y = row * 7;
    for (let k = 0; k < 2; k++) {
      const x = k * 12 + (row ? 6 : 0);
      rect(p, x, y, 11, 1, '#ffffff26');
      for (let yy = 1; yy < 5; yy++) put(p, x, y + yy, '#ffffff12');
      rect(p, x + 1, y + 5, 10, 1, '#00000030');
      for (let yy = 1; yy < 6; yy++) put(p, x + 10, y + yy, '#00000024');
      for (let yy = 0; yy < 7; yy++) put(p, x + 11, y + yy, '#00000059');
      rect(p, x, y + 6, 12, 1, '#00000059');
    }
  }
  return p;
}

/**
 * A bridge's railing, a tile 15x19 (45x57): a post standing on the deck, lit
 * on the left, and the rope slung between the tops of the posts, twisted.
 */
export function railTile(t: SceneryTheme): Pic {
  const [d, s, b, l, h] = t.deck ?? t.wood;
  const p = pic(15, 19);
  for (let y = 1; y < 19; y++) {
    put(p, 0, y, l);
    put(p, 1, y, s);
  }
  rect(p, 0, 0, 2, 1, h);
  put(p, 1, 0, b);
  put(p, 0, 18, b);
  put(p, 1, 18, d);
  // The rope: a twist every other pixel, sagging between the posts.
  for (let x = 2; x < 15; x++) {
    const sag = x > 3 && x < 13 ? (x > 5 && x < 11 ? 2 : 1) : 0;
    put(p, x, 2 + sag, x % 2 ? l : b);
    put(p, x, 3 + sag, x % 2 ? s : d);
  }
  return p;
}

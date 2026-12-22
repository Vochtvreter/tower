/**
 * Every effect on the room's canvas: each skill's move (`moveFx`), what a first-tower
 * enemy's attack does to the climber (`foeFx`), auras, status, elite embers, motes and
 * floating numbers.
 */

import { ENEMIES, MAT_NAME, POTIONS, STONES, TOWER_MATS, TWINS, T_LOOT } from '../game/data';
import type { PotionId } from '../game/data';
import type { ActKind, ChestLoot, ClassId } from '../game/types';
import { clip, play } from './anim';
import { foeLook } from './looks';
import type { FxNode } from './fx';
import { at, bit, fx, GOO_BURST, HERO_X, HERO_Y, IMPACT, loop, POW, streak, wholeRoom } from './fxKit';
import type { FoeFxParams, Keys } from './fxKit';
import type { Grad } from './fx';
import { TOWER_FOE_FX } from './towers';

/**
 * Every effect drawn on the canvas, written from the CSS keyframes that drew
 * it before the room had a canvas (the comments keep their names).
 * Positions are design pixels: the climber's and enemies' effects in the
 * room's authored space (1.5x, see .authored), the numbers in the room's.
 */

/** Effect trees drawn every frame (auras, status, elites) are built once per shape and reused: building clips costs. */
const built = new Map<string, unknown>();
function once<T>(key: string, make: () => T): T {
  let v = built.get(key) as T | undefined;
  if (v === undefined) {
    v = make();
    built.set(key, v);
  }
  return v;
}
/** Where class effects are anchored in the authored space; `ey` is the enemy's middle above the floor. */
const AT = {
  enemy: (ey: number) => [592, 744 - ey] as const,
  ground: [592, 594] as const,
  feet: [272, 594] as const,
  guard: [350, 520] as const,
  book: [319, 531] as const,
  head: [330, 482] as const,
  /** The Demon Hunter's crossbow, where the bolt leaves it, and the Cross in his other hand. */
  bow: [337, 511] as const,
  cross: [229, 493] as const,
};

/**
 * How strongly the climber's effects show over the enemy they land on: a
 * little see-through, so the monster is never lost under its own hit.
 */
const ON_FOE = 0.78;
/** Effects that land on the enemy, around its middle (`ey` above the floor), a little see-through (ON_FOE). */
const onFoe = (ey: number, kids: FxNode[]): FxNode => at(...AT.enemy(ey), kids, { rest: { o: ON_FOE } });

/* ================================================================== */
/* The climber's moves                                                  */
/* ================================================================== */
export interface MoveFxParams {
  /** Height of the middle of the enemy above the bottom of the room (authored). */
  ey: number;
  /** Every other basic attack mirrors its effect. */
  alt: boolean;
  /** Siphon Verse is equipped and this move draws health back. */
  drain: boolean;
  /** Less motion asked for: the storm's flash stays off. */
  still: boolean;
  /**
   * The enemy's name plate and the slot its newest number pops in, as the
   * top and bottom of their span above and below its middle (authored, up is
   * negative): the storm's bolt passes behind them, leaving them clear.
   */
  gap?: [number, number];
}

function knightSlash(p: MoveFxParams): FxNode {
  // kSlashFx / kSlashFxB
  const m = p.alt ? -1 : 1;
  return onFoe(p.ey, [
    bit('slash', 112, {
      clip: fx(
        0.26,
        'ease-out',
        [[0, { o: 0, x: -46, y: -52 * m, sx: -0.6, sy: 0.6 * m, rot: 20 }], [0.25, { o: 1 }], [0.6, { o: 1, x: 6, y: 6 * m, sx: -1.1, sy: 1.1 * m, rot: 0 }], [1, { o: 0, x: 20, y: 24 * m, sx: -1.15, sy: 1.15 * m, rot: -10 }]],
        0.05,
        { scaleFirst: true },
      ),
    }),
  ]);
}

function spellBolt(p: MoveFxParams): FxNode {
  // wBoltFly with wArcUp / wArcDown, then wPop on the enemy
  return at(0, 0, [
    at(...AT.book, [at(0, 0, [bit('bolt', 72, { glow: ['#3fe0c5', 8] })], { clip: fx(0.17, 'ease-in-out', [[0, { y: 0 }], [0.5, { y: p.alt ? 20 : -24 }], [1, { y: 0 }]]) })], {
      clip: fx(0.17, 'linear', [[0, { x: 0, y: 0, o: 1 }], [0.92, { o: 1 }], [1, { x: 273, y: 213 - p.ey, o: 0 }]]),
    }),
    onFoe(p.ey, [bit('burst', 88, { clip: fx(0.28, 'ease-out', [[0, { o: 0, s: 0.3, rot: 0 }], [0.2, { o: 1 }], [1, { o: 0, s: 1.2, rot: 45 }]], 0.15) })]),
  ]);
}

/** A bolt from the hunter's crossbow to the enemy's middle, in `dur` seconds after `delay`: the bolt and a streak behind it. */
function quarrel(p: MoveFxParams, opts: { dur?: number; delay?: number; size?: number; glow?: [string, number]; lift?: number; drop?: number; tint?: string } = {}): FxNode {
  const dur = opts.dur ?? 0.12;
  const delay = opts.delay ?? 0;
  const size = opts.size ?? 54;
  const dx = AT.enemy(p.ey)[0] - AT.bow[0];
  const dy = AT.enemy(p.ey)[1] - AT.bow[1] + (opts.drop ?? 0);
  const rot = (Math.atan2(dy, dx) * 180) / Math.PI;
  return at(...AT.bow, [
    at(0, 0, [
      { box: [-size * 1.6, -3, size * 1.6, 6], paint: { fill: streak(opts.tint ?? '#fff3d6', '#ffffff', 0.2) }, rest: { o: 0.7 } },
      bit('quarrel', size, { glow: opts.glow }),
    ], { rest: { rot } }),
  ], {
    clip: fx(dur, 'linear', [[0, { x: 0, y: opts.lift ?? 0, o: 1 }], [0.9, { o: 1 }], [1, { x: dx, y: dy, o: 0 }]], delay),
  });
}

/** The hunter's plain shot: the bolt, and a small knock where it lands. */
function hunterShot(p: MoveFxParams): FxNode {
  return at(0, 0, [
    quarrel(p, { drop: p.alt ? -14 : 8 }),
    onFoe(p.ey, [{ box: [-34, -34, 68, 68], paint: { sprite: 'impact', ink: '#dbe4f0' }, clip: fx(0.24, 'ease-out', POW, 0.1) }]),
  ]);
}

/** Holy light breaking on the enemy: a cross of light and a gold ring. */
const holyBurst = (delay: number, size = 120): FxNode[] => [
  { box: [-size / 2, -size / 2, size, size], paint: { sprite: 'holy' }, glow: ['#ffe9a8', 10], clip: fx(0.45, 'ease-out', [[0, { o: 0, s: 0.3 }], [0.2, { o: 1, s: 1.1 }], [1, { o: 0, s: 1.35 }]], delay) },
  { box: [-size / 2, -size / 2, size, size], paint: { ring: 5, color: '#ffc94a' }, clip: fx(0.45, 'ease-out', [[0, { o: 0, rot: 45, s: 0.2 }], [0.15, { o: 0.9 }], [1, { o: 0, rot: 45, s: 1.3 }]], delay + 0.04) },
];

const ARC: Keys = [[0, { o: 0, sx: -0.7, sy: 0.7, rot: 70 }], [0.2, { o: 1 }], [0.55, { o: 1, sx: -1.15, sy: 1.15, rot: -10 }], [1, { o: 0, sx: -1.3, sy: 1.3, rot: -45 }]];
const GASH = (m: number): Keys => [[0, { o: 0, sx: -0.5, sy: 0.5 * m, rot: 30 }], [0.3, { o: 1 }], [0.7, { o: 1, sx: -1, sy: m, rot: 0 }], [1, { o: 0, sx: -1.05, sy: 1.05 * m, rot: -6 }]];

/** The effect of each of the climber's moves besides the plain attack, or null for a move that has none. A new move missing here does not compile. */
const MOVES: Record<Exclude<ActKind, 'attack'>, ((p: MoveFxParams) => FxNode) | null> = {
  // Raising the shield shows on the climber's rig, not as an effect.
  bulwark: null,
  /* ---- knight ---- */
  cleave: (p) =>
    onFoe(p.ey, [
      // kLine, then the arc and its afterimage (kArc)
      { box: [-140, -3, 280, 6], paint: { fill: streak('#fff3c4', '#ffffff') }, clip: fx(0.3, 'ease-out', [[0, { o: 0, rot: -8, sx: 0.1, sy: 1 }], [0.3, { o: 1, rot: -8, s: 1 }], [1, { o: 0, rot: -8, sx: 1.1, sy: 0.2 }]], 0.22) },
      at(0, 0, [bit('slash', 170, { tone: 'ghost', clip: fx(0.4, 'ease-out', ARC, 0.25, { scaleFirst: true }) })], { rest: { o: 0.6 } }),
      bit('slash', 170, { glow: ['#ffc94a', 6], clip: fx(0.4, 'ease-out', ARC, 0.18, { scaleFirst: true }) }),
    ]),
  bash: (p) =>
    onFoe(p.ey, [
      // kRing, kPow
      { box: [-55, -55, 110, 110], paint: { ring: 6, color: '#dbe4f0' }, clip: fx(0.42, 'ease-out', [[0, { o: 0, rot: 45, s: 0.2 }], [0.12, { o: 0.9 }], [1, { o: 0, rot: 45, s: 1.6 }]], 0.2) },
      { box: [-60, -60, 120, 120], paint: { sprite: 'impact', ink: '#9cc3f0' }, clip: fx(0.38, 'ease-out', POW, 0.2) },
    ]),
  block: () =>
    at(...AT.guard, [
      // kShatter, kPow
      bit('bulwark', 132, { glow: ['#9cc3f0', 12], clip: fx(0.4, 'ease-out', [[0, { o: 0.8, s: 1 }], [1, { o: 0, s: 1.5 }]]) }),
      { box: [-55, -55, 110, 110], paint: { sprite: 'impact', ink: '#eef3fa' }, clip: fx(0.34, 'ease-out', POW) },
    ]),
  rend: (p) =>
    onFoe(p.ey, [
      // three gashes (kGash, kGashB), then kDrops
      at(0, 0, [bit('gash', 112, { glow: ['#e5484d', 5], clip: fx(0.22, 'ease-out', GASH(1), 0.16, { scaleFirst: true }) })]),
      at(22, -16, [bit('gash', 112, { glow: ['#e5484d', 5], clip: fx(0.22, 'ease-out', GASH(1), 0.22, { scaleFirst: true }) })]),
      at(-22, 16, [bit('gash', 112, { glow: ['#e5484d', 5], clip: fx(0.22, 'ease-out', GASH(-1), 0.3, { scaleFirst: true }) })]),
      {
        box: [-3, 10, 6, 6],
        paint: { squares: [[0, 0, '#ff5d6c'], [-30, -6, '#e5484d'], [28, 4, '#ff5d6c'], [-12, 20, '#e5484d'], [16, 26, '#ff5d6c']] },
        clip: fx(0.6, 'ease-in', [[0, { o: 0, y: 0 }], [0.2, { o: 1 }], [1, { o: 0, y: 70 }]], 0.28),
      },
    ]),
  warcry: () =>
    at(...AT.head, [
      // kCryWave, kCryBreath
      ...[0, 0.12, 0.24].map((d) => ({
        box: [-24, -24, 48, 48] as [number, number, number, number],
        paint: { ring: 8, color: '#ffc94a', chevron: true },
        glow: ['#ffb84a', 6] as [string, number],
        clip: fx(0.6, 'ease-out', [[0, { o: 0, x: 0, rot: 45, s: 0.4 }], [0.2, { o: 1 }], [1, { o: 0, x: 240, rot: 45, s: 1.6 }]], d),
      })),
      { box: [0, -4, 220, 8], origin: [0, 0.5], paint: { fill: { angle: 90, stops: [[0, 'rgba(255, 233, 168, 0.9)'], [1, 'rgba(255, 184, 74, 0)']] } }, clip: fx(0.5, 'ease-out', [[0, { o: 0, sx: 0.1 }], [0.3, { o: 1 }], [1, { o: 0, sx: 1.2 }]], 0.1) },
    ]),
  secondwind: () =>
    at(...AT.feet, [
      // kHealRing, kGust / kGustB, kPlus
      { box: [-105, -105, 210, 210], paint: { sprite: 'rune', ink: '#8be05c' }, glow: ['#8be05c', 8], clip: fx(0.7, 'ease-out', [[0, { o: 0, sx: 0.2, sy: 0.06 }], [0.2, { o: 1 }], [1, { o: 0, sx: 1.1, sy: 0.33 }]]) },
      ...[0, 1, 2, 3].map((i) => {
        const from = i % 2 ? 90 : -90;
        return {
          box: [-60, -36 * (i + 1), 120, 8] as [number, number, number, number],
          paint: { fill: streak('#c9f7a8', '#ffffff', 0.35) },
          clip: fx(0.5, 'ease-out', [[0, { o: 0, x: from, sx: 0.4 }], [0.4, { o: 1 }], [1, { o: 0, x: -from * (70 / 90), sx: 1.3 }]], i * 0.1),
        };
      }),
      ...[[-70, -70, 0], [-14, -100, 0.12], [40, -70, 0.24]].map(([x, y, d]) => ({
        box: [x, y, 40, 40] as [number, number, number, number],
        paint: { sprite: 'secondwind' },
        clip: fx(0.7, 'ease-out', [[0, { o: 0, y: 24, s: 0.5 }], [0.2, { o: 1 }], [1, { o: 0, y: -110, s: 1 }]], d),
      })),
    ]),

  /* ---- demon hunter ---- */
  hallowed: (p) =>
    at(0, 0, [
      quarrel(p, { size: 64, glow: ['#ffe9a8', 8], tint: '#ffe9a8' }),
      onFoe(p.ey, holyBurst(0.1)),
    ]),
  pin: (p) =>
    at(0, 0, [
      // aimed low, at the legs: the bolt goes in and holds
      quarrel(p, { drop: 46 }),
      onFoe(p.ey, [
        at(0, 46, [bit('quarrel', 54, { rest: { rot: 24 }, clip: fx(0.9, 'ease-out', [[0, { o: 0 }], [0.05, { o: 1 }], [0.8, { o: 1 }], [1, { o: 0 }]], 0.12) })]),
        { box: [-30, 16, 60, 60], paint: { sprite: 'impact', ink: '#dbe4f0' }, clip: fx(0.3, 'ease-out', POW, 0.12) },
      ]),
    ]),
  flash: (p) =>
    at(0, 0, [
      // the Cross flares in his hand and the light rolls out over the enemy
      at(...AT.cross, [{ box: [-70, -70, 140, 140], paint: { sprite: 'holy' }, glow: ['#ffffff', 14], clip: fx(0.4, 'ease-out', [[0, { o: 0, s: 0.4 }], [0.25, { o: 1, s: 1.2 }], [1, { o: 0, s: 1.6 }]]) }]),
      ...(p.still ? [] : [{ box: wholeRoom(), paint: { fill: '#fffbe8' }, clip: fx(0.32, 'ease-out', [[0, { o: 0 }], [0.2, { o: 0.12 }], [1, { o: 0 }]], 0.12) }]),
      onFoe(p.ey, [
        { box: [-70, -70, 140, 140], paint: { sprite: 'flash' }, glow: ['#ffe9a8', 10], clip: fx(0.45, 'ease-out', POW, 0.18) },
        { box: [-60, -60, 120, 120], paint: { ring: 6, color: '#fffbe8' }, clip: fx(0.5, 'ease-out', [[0, { o: 0, s: 0.2 }], [0.15, { o: 0.9 }], [1, { o: 0, s: 1.7 }]], 0.2) },
      ]),
    ]),
  ground: () =>
    at(...AT.feet, [
      // a gold rune burns into the floor under him, and light rises from it
      at(0, 0, [{ box: [-115, -115, 230, 230], paint: { sprite: 'rune', ink: '#ffc94a' }, glow: ['#ffe9a8', 10], clip: fx(0.8, 'ease-out', [[0, { o: 0, s: 0.2, rot: -45 }], [0.25, { o: 1, s: 1.1, rot: 0 }], [0.7, { o: 1, s: 1, rot: 20 }], [1, { o: 0, s: 1.1, rot: 30 }]]) }], { rest: { sy: 0.3 } }),
      ...[-60, -20, 24, 62].map((x, i) => ({
        box: [x - 4, -150, 8, 150] as [number, number, number, number],
        origin: [0.5, 1] as [number, number],
        paint: { fill: { angle: 0, stops: [[0, 'rgba(255, 233, 168, 0)'], [0.5, 'rgba(255, 233, 168, 0.8)'], [1, 'rgba(255, 201, 74, 0)']] } as Grad },
        clip: fx(0.6, 'ease-out', [[0, { o: 0, sy: 0.1 }], [0.3, { o: 1, sy: 1 }], [1, { o: 0, sy: 1.2, y: -20 }]], 0.12 + i * 0.06),
      })),
      bit('holy', 44, { box: [-22, -190, 44, 44], glow: ['#ffe9a8', 8], clip: fx(0.7, 'ease-out', [[0, { o: 0, y: 40, s: 0.5 }], [0.3, { o: 1, y: 0, s: 1 }], [1, { o: 0, y: -40 }]], 0.2) }),
    ]),
  volley: (p) =>
    at(0, 0, [
      ...[0, 0.16, 0.32, 0.48, 0.64].map((d, i) => quarrel(p, { delay: d, drop: [-30, 14, -8, 30, -18][i] })),
      ...[0.1, 0.26, 0.42, 0.58, 0.74].map((d, i) =>
        onFoe(p.ey, [at([-16, 10, -4, 18, -10][i], [-30, 14, -8, 30, -18][i], [{ box: [-24, -24, 48, 48], paint: { sprite: 'impact', ink: '#dbe4f0' }, clip: fx(0.22, 'ease-out', POW, d) }])]),
      ),
    ]),
  heartseeker: (p) =>
    at(0, 0, [
      // a red glint as the string comes back, then the one bolt
      at(...AT.bow, [{ box: [-14, -14, 28, 28], paint: { sprite: 'impact', ink: '#ff3446' }, clip: fx(0.45, 'ease-in', [[0, { o: 0, s: 0.3 }], [0.9, { o: 1, s: 1 }], [1, { o: 0, s: 1.2 }]]) }]),
      quarrel(p, { delay: 0.45, dur: 0.1, size: 80, glow: ['#ff3446', 10], tint: '#ff8a7a' }),
      onFoe(p.ey, [
        { box: [-80, -80, 160, 160], paint: { sprite: 'impact', ink: '#ff3446' }, glow: ['#ff3446', 8], clip: fx(0.45, 'ease-out', POW, 0.55) },
        {
          box: [-3, -3, 6, 6],
          paint: { squares: [[0, 0, '#ff5d6c'], [-60, -30, '#e5484d'], [54, -48, '#ff5d6c'], [-40, 40, '#e5484d'], [66, 24, '#ff5d6c']] },
          clip: fx(0.5, 'ease-out', [[0, { o: 0, s: 0.3 }], [0.2, { o: 1 }], [1, { o: 0, s: 1.4 }]], 0.58),
        },
      ]),
    ]),
  beads: () =>
    at(...AT.feet, [
      // the beads circle him once, and the green light comes up
      ...[0, -0.12, -0.24, -0.36, -0.48].map((d) =>
        at(0, -84, [{ box: [-10, -10, 20, 20], paint: { sprite: 'bead' }, clip: fx(0.9, 'ease-out', [[0, { o: 0, s: 0.5 }], [0.2, { o: 1, s: 1 }], [0.8, { o: 1 }], [1, { o: 0 }]]) }], {
          clip: loop(0.6, 'linear', [[0, { x: -80, y: 0 }], [0.25, { x: 0, y: 24 }], [0.5, { x: 80, y: 0 }], [0.75, { x: 0, y: -24 }], [1, { x: -80, y: 0 }]], { delay: d, scaled: true }),
        }),
      ),
      ...[[-60, -70, 0.2], [-10, -110, 0.3], [40, -70, 0.4]].map(([x, y, d]) => ({
        box: [x, y, 36, 36] as [number, number, number, number],
        paint: { sprite: 'secondwind' },
        clip: fx(0.7, 'ease-out', [[0, { o: 0, y: 24, s: 0.5 }], [0.2, { o: 1 }], [1, { o: 0, y: -100, s: 1 }]], d),
      })),
    ]),

  /* ---- spellwright ---- */
  ember: () =>
    at(...AT.ground, [
      // wGlyph under a flattened ring, wPillar flames, wCinders
      at(0, 0, [{ box: [-115, -115, 230, 230], paint: { sprite: 'rune', ink: '#ff7a3c' }, glow: ['#ff7a3c', 6], clip: fx(0.8, 'ease-out', [[0, { o: 0, s: 0.2, rot: -90 }], [0.2, { o: 1, s: 1, rot: 0 }], [0.75, { o: 1, s: 1, rot: 60 }], [1, { o: 0, s: 1.15, rot: 90 }]]) }], { rest: { sy: 0.3 } }),
      ...[[-80, 68, 0.14], [-48, 96, 0.22], [12, 68, 0.3]].map(([x, s, d]) => ({
        box: [x, -s, s, s] as [number, number, number, number],
        origin: [0.5, 1] as [number, number],
        paint: { sprite: 'flame' },
        clip: fx(0.55, 'ease-out', [[0, { o: 0, sx: 1, sy: 0.1 }], [0.25, { o: 1, sx: 1.05, sy: 1.25 }], [0.6, { o: 1, sx: 0.95, sy: 1 }], [1, { o: 0, sx: 0.7, sy: 1.5 }]], d),
      })),
      {
        box: [0, -26, 6, 6],
        paint: { squares: [[0, 0, '#ffe9a8'], [-54, -30, '#ff7a3c'], [42, -62, '#ffc94a'], [-22, -92, '#ffe9a8'], [64, -12, '#ff7a3c'], [12, -132, '#ff7a3c']] },
        clip: fx(0.7, 'ease-out', [[0, { o: 0, y: 30 }], [0.3, { o: 1 }], [1, { o: 0, y: -70 }]], 0.22),
      },
    ], { rest: { o: ON_FOE } }),
  frost: (p) =>
    onFoe(p.ey, [
      // wShard from four sides, wCrystal, wFlakes
      ...[[-150, -190, -38, 0], [0, -230, 0, 0.05], [150, -190, 38, 0.1], [-220, -60, -75, 0.15]].map(([sx, sy, sr, d]) => ({
        box: [-22, -22, 44, 44] as [number, number, number, number],
        paint: { sprite: 'shard' },
        clip: fx(0.24, 'ease-in', [[0, { o: 0, x: sx, y: sy, rot: sr, s: 0.6 }], [0.2, { o: 1 }], [0.9, { o: 1 }], [1, { o: 0, x: 0, y: 0, rot: sr, s: 1.1 }]], d),
      })),
      bit('frost', 112, { glow: ['#7fd4ff', 6], clip: fx(0.6, 'ease-out', [[0, { o: 0, s: 0.2 }], [0.2, { o: 0.85, s: 1.15 }], [0.35, { s: 1 }], [0.7, { o: 0.75, s: 1 }], [1, { o: 0, s: 1.3 }]], 0.26) }),
      {
        box: [-3, -3, 6, 6],
        paint: { squares: [[0, 0, '#e6f7ff'], [-70, -40, '#7fd4ff'], [66, -54, '#e6f7ff'], [-58, 50, '#e6f7ff'], [74, 38, '#7fd4ff'], [0, -86, '#7fd4ff'], [6, 80, '#e6f7ff']] },
        clip: fx(0.45, 'ease-out', [[0, { o: 0, s: 0.3 }], [0.2, { o: 1 }], [1, { o: 0, s: 1.4 }]], 0.5),
      },
    ]),
  meteor: (p) =>
    onFoe(p.ey, [
      // wMeteorFall with its trail, wMeteorBoom, wEmbers
      at(
        0,
        0,
        [
          { box: [-9, -130, 18, 130], origin: [0.5, 1], rest: { rot: -35 }, paint: { fill: { angle: 0, stops: [[0, 'rgba(255, 233, 168, 0.9)'], [1, 'rgba(255, 122, 60, 0)']] } } },
          bit('flame', 88, { glow: ['#ff7a3c', 8], rest: { rot: -135 } }),
        ],
        { clip: fx(0.34, 'ease-in', [[0, { o: 0, x: -260, y: -380, s: 0.6 }], [0.15, { o: 1 }], [0.95, { o: 1, x: 0, y: 0, s: 1 }], [1, { o: 0, s: 1.2 }]]) },
      ),
      { box: [-70, -70, 140, 140], paint: { sprite: 'impact', ink: '#ff7a3c' }, rest: { o: 0 }, clip: fx(0.45, 'ease-out', [[0, { o: 0, s: 0.2, rot: 0 }], [0.25, { o: 1, s: 1.1, rot: 15 }], [1, { o: 0, s: 1.4, rot: 30 }]], 0.32) },
      {
        box: [-3, -3, 6, 6],
        paint: { squares: [[0, 0, '#ffe9a8'], [-70, -40, '#ff7a3c'], [60, -60, '#ffc94a'], [-40, 30, '#ff7a3c'], [80, 20, '#ffe9a8'], [10, -90, '#ff7a3c'], [-90, -4, '#ffc94a']] },
        clip: fx(0.6, 'ease-out', [[0, { o: 0, s: 0.3 }], [0.2, { o: 1 }], [1, { o: 0, s: 1.6, y: -32 }]], 0.34),
      },
    ]),
  tomb: (p) =>
    onFoe(p.ey, [
      // wSeal, wSlab, wTombShard
      { box: [-100, -100, 200, 200], paint: { sprite: 'rune', ink: '#f4efe1' }, tone: 'iceseal', glow: ['#7fd4ff', 6], clip: fx(0.6, 'ease-out', [[0, { o: 0, sx: 0.2, sy: 0.06, rot: 0 }], [0.3, { o: 1 }], [1, { o: 0, sx: 1.1, sy: 0.3, rot: 90 }]], 0, { scaleFirst: true }) },
      // the tomb: ice bursting up round it (pixel crystals, not a box)
      ...([[-84, 6, 66], [-36, -34, 96], [26, 14, 62]] as const).map(([x, y, size]) => ({
        box: [x, y, size, size] as [number, number, number, number],
        origin: [0.5, 1] as [number, number],
        paint: { sprite: 'icicle' },
        glow: ['#7fd4ff', 4] as [string, number],
        clip: fx(0.5, 'ease-out', [[0, { o: 0, sy: 0.2 }], [0.4, { o: 1, sy: 1.08 }], [0.7, { o: 0.9, sy: 1 }], [1, { o: 0, sy: 1 }]], 0.12),
      })),
      ...[[-110, -100], [110, -90], [-90, 80], [100, 70]].map(([sx, sy]) => ({
        box: [-18, -18, 36, 36] as [number, number, number, number],
        paint: { sprite: 'shard' },
        clip: fx(0.4, 'ease-out', [[0, { o: 1, x: 0, y: 0, s: 0.6 }], [1, { o: 0, x: sx, y: sy, s: 1.1, rot: 80 }]], 0.4),
      })),
    ]),
  ward: () =>
    at(...AT.feet, [
      // wWardRing under a flattened ring, wEllipse orbits carrying wLeaf pages
      at(0, 0, [{ box: [-110, -110, 220, 220], paint: { sprite: 'rune', ink: '#3fe0c5' }, glow: ['#3fe0c5', 10], clip: fx(0.6, 'ease-out', [[0, { o: 0, s: 0.2 }], [0.3, { o: 1, s: 1.25 }], [1, { o: 0, s: 1 }]]) }], { rest: { sy: 0.3 } }),
      ...[0, -0.2, -0.4].map((d) =>
        at(0, -84, [{ box: [-15, -15, 30, 30], paint: { sprite: 'page' }, clip: fx(0.8, 'ease-out', [[0, { o: 0, y: 40, s: 0.5 }], [0.2, { o: 1 }], [0.8, { o: 1 }], [1, { o: 0, y: -70, s: 1 }]]) }], {
          clip: loop(
            0.6,
            'linear',
            [[0, { x: -92, y: 0 }], [0.125, { x: -65, y: 20 }], [0.25, { x: 0, y: 28 }], [0.375, { x: 65, y: 20 }], [0.5, { x: 92, y: 0 }], [0.625, { x: 65, y: -20 }], [0.75, { x: 0, y: -28 }], [0.875, { x: -65, y: -20 }], [1, { x: -92, y: 0 }]],
            { delay: d, scaled: true },
          ),
        }),
      ),
    ]),
  storm: (p) =>
    onFoe(p.ey, [
      // wSky (one soft flash), wStrike, kPow
      ...(p.still ? [] : [{ box: wholeRoom(...AT.enemy(p.ey)), paint: { fill: '#e6f7ff' }, clip: fx(0.3, 'ease-out', [[0, { o: 0 }], [0.15, { o: 0.09 }], [1, { o: 0 }]], 0.1) }]),
      {
        box: [-68, -480, 120, 480],
        glow: ['#7fd4ff', 6],
        clip: fx(0.36, 'steps', [[0, { o: 1 }], [0.3, { o: 0.25 }], [0.45, { o: 1 }], [0.68, { o: 0.3 }], [0.82, { o: 0.9 }], [1, { o: 0 }]], 0.1),
        kids: boltTiles(p.gap).map((y) => ({ box: [0, y + 480, 120, 120] as [number, number, number, number], paint: { sprite: 'lightning' } })),
      },
      { box: [-55, -55, 110, 110], paint: { sprite: 'impact', ink: '#ffe9a8' }, clip: fx(0.36, 'ease-out', POW, 0.1) },
    ]),
};

/** Height of one piece of the storm's bolt (the lightning sprite), authored pixels. */
const BOLT_TILE = 120;
/** How far above the enemy's middle the bolt starts: the ceiling. */
const BOLT_TOP = -480;

/**
 * The tops of the lightning pieces of the storm's bolt, above the enemy's
 * middle: a column from the ceiling down to it, or, with a `gap` for the
 * plate and its number, the bolt from the ceiling down to the gap and the
 * strike from under the gap into the enemy, so it passes behind them.
 */
function boltTiles(gap?: [number, number]): number[] {
  if (!gap || gap[1] <= gap[0] || gap[1] >= 0 || gap[0] <= BOLT_TOP) return [0, 1, 2, 3].map((i) => BOLT_TOP + i * BOLT_TILE);
  const out: number[] = [];
  for (let y = gap[0] - BOLT_TILE; y + BOLT_TILE > BOLT_TOP; y -= BOLT_TILE) out.push(y);
  for (let y = gap[1]; y < 0; y += BOLT_TILE) out.push(y);
  return out;
}

/** Siphon Verse: red motes drawn out of the enemy and back to the caster (wDrain, wDrainArc). */
function siphon(p: MoveFxParams): FxNode {
  return at(
    ...AT.enemy(p.ey),
    [[-54, 0.12], [36, 0.19], [-20, 0.26]].map(([lift, d]) =>
      at(0, 0, [{ box: [-6, -6, 12, 12], paint: { fill: '#ff5d6c', outline: [2, '#7a2430'], shadow: [10, '#e5484d'] }, clip: fx(0.5, 'ease-out', [[0, { y: 0 }], [0.5, { y: lift }], [1, { y: 0 }]], d) }], {
        clip: fx(0.5, 'ease-in', [[0, { o: 0, x: 0, y: 0 }], [0.15, { o: 1 }], [0.9, { o: 1 }], [1, { o: 0, x: -320, y: p.ey - 222 }]], d),
      }),
    ),
  );
}

/** Each class's plain attack. */
const ATTACKS: Record<ClassId, (p: MoveFxParams) => FxNode> = { knight: knightSlash, spellwright: spellBolt, hunter: hunterShot };

/** The effect for one of the climber's moves, or null if it has none. */
export function moveFx(classId: string, kind: string, p: MoveFxParams): FxNode | null {
  const make = kind === 'attack' ? (ATTACKS as Partial<Record<string, (p: MoveFxParams) => FxNode>>)[classId] : (MOVES as Partial<Record<string, ((p: MoveFxParams) => FxNode) | null>>)[kind];
  const body = make ? make(p) : null;
  if (!body) return null;
  return p.drain ? at(0, 0, [body, siphon(p)]) : body;
}

/* ================================================================== */
/* What each enemy attack does to the climber                           */
/* ================================================================== */
const FOE_AT: [number, number] = [HERO_X, 744 - HERO_Y];

export type { FoeFxParams };

/** The first tower's enemy attacks. The Fangs' enemies borrow these (`attackLike` in looks.ts). */
const SPIRE_FOE_FX: Record<string, (p: FoeFxParams) => FxNode[]> = {
  slime: () => {
    // gooBurst, gooPuddle
    return [
      { box: [-5, -5, 10, 10], paint: { squares: [[0, 0, '#6fdc5c'], [-44, -30, '#6fdc5c'], [-20, -58, '#c9f7a8'], [30, -44, '#2f8f4a'], [52, -8, '#6fdc5c'], [-56, 16, '#2f8f4a'], [22, 30, '#c9f7a8'], [-14, 44, '#6fdc5c']] }, clip: fx(0.4, 'ease-out', GOO_BURST, 0.18) },
      { box: [-52, 62, 104, 10], paint: { fill: '#6fdc5c', outline: [3, '#2f8f4a'] }, clip: fx(0.6, 'ease-out', [[0, { o: 0, sx: 0.2 }], [0.2, { o: 0.9, sx: 1 }], [0.7, { o: 0.8 }], [1, { o: 0, sx: 1.15 }]], 0.2) },
    ];
  },
  bat: () => {
    // clawRake: three claw marks
    return [at(-46, -44, [-22, 0, 22].map((x, i) => ({ box: [x, 36, 92, 8] as [number, number, number, number], paint: { fill: streak('#ff5d6c', '#ffffff', 0.25) }, clip: fx(0.3, 'ease-out', [[0, { o: 0, rot: -58, sx: 0 }], [0.3, { o: 1, rot: -58, sx: 1 }], [1, { o: 0, rot: -58, sx: 1.1 }]], [0.14, 0.17, 0.2][i]) })))];
  },
  bones: () => {
    // foeImpact and splinters
    return [
      { box: [-65, -65, 130, 130], paint: { sprite: 'impact', ink: '#e9e4d4' }, clip: fx(0.34, 'ease-out', IMPACT, 0.14) },
      { box: [-4, -4, 8, 8], paint: { squares: [[0, 0, '#e9e4d4'], [-40, -34, '#e9e4d4'], [34, -42, '#b9a48c'], [-52, 10, '#b9a48c'], [44, 18, '#e9e4d4'], [-8, -62, '#e9e4d4']] }, clip: fx(0.4, 'ease-out', GOO_BURST, 0.16) },
    ];
  },
  wraith: (p) => {
    // wispFly from the lantern, then the scorch
    const dx = p.left + p.size * 0.11 - HERO_X - 20;
    const dy = HERO_Y - (p.feet + p.size * 0.28);
    return [
      { box: [-32, -32, 64, 64], glow: ['#9ff7e6', 10], clip: fx(0.22, 'ease-in', [[0, { o: 1, x: dx, y: dy, s: 0.6 }], [0.9, { o: 1 }], [1, { o: 0, x: 0, y: 0, s: 1.2 }]]), kids: [{ box: [0, 0, 64, 64], rest: { rot: 90 }, paint: { sprite: 'wisp', ink: '#ffe9a8' } }] },
      { box: [-60, -60, 120, 120], glow: ['#9ff7e6', 10], paint: { sprite: 'impact', ink: '#ffe9a8' }, clip: fx(0.32, 'ease-out', IMPACT, 0.2) },
    ];
  },
  warden: (p) => {
    if (p.seq % 2) {
      // slabUp: the floor heaves toward the climber, then a thud
      const stripes: Grad = { angle: 90, stops: [[0, '#5b5580'], [8 / 46, '#5b5580'], [8 / 46, '#8f89b3'], [18 / 46, '#8f89b3'], [18 / 46, '#7d76a6'], [1, '#7d76a6']] };
      return [
        ...[[196, -6, 78, 0.16], [132, 12, 60, 0.21], [68, 22, 50, 0.26], [4, 32, 40, 0.31]].map(([x, y, h, d]) => ({
          box: [x, y, 46, h] as [number, number, number, number],
          origin: [0.5, 1] as [number, number],
          paint: { fill: stripes, outline: [4, '#0b0a14'] as [number, string] },
          clip: fx(0.3, 'ease-out', [[0, { o: 1, sy: 0 }], [0.4, { o: 1, sy: 1 }], [0.7, { o: 1, sy: 0.9 }], [1, { o: 0, sy: 0 }]], d),
        })),
        { box: [-75, -75, 150, 150], paint: { sprite: 'impact', ink: '#c2bedb' }, clip: fx(0.36, 'ease-out', IMPACT, 0.34) },
      ];
    } else {
      // tollRing: the toll spreads out in rings from the bell
      const dx = p.left + p.size * 0.5 - HERO_X;
      const dy = HERO_Y - (p.feet + p.size * 0.78);
      return [
        at(dx, dy, [0.12, 0.24, 0.36].map((d) => ({ box: [-70, -70, 140, 140] as [number, number, number, number], paint: { ring: 8, color: '#ffc94a' }, clip: fx(0.6, 'ease-out', [[0, { o: 0, rot: 45, s: 0.2 }], [0.12, { o: 0.9 }], [1, { o: 0, rot: 45, s: 3.4 }]], d) }))),
        { box: [-60, -60, 120, 120], paint: { sprite: 'impact', ink: '#ffc94a' }, clip: fx(0.34, 'ease-out', IMPACT, 0.3) },
      ];
    }
  },
};

/** Every enemy's attack effect: the first tower's here, each later tower's in its own file under src/render/towers/. */
const FOE_FX: Record<string, (p: FoeFxParams) => FxNode[]> = { ...SPIRE_FOE_FX, ...TOWER_FOE_FX };

export function foeFx(p: FoeFxParams): FxNode | null {
  const make = FOE_FX[foeLook(p.type).attackLike ?? p.type];
  if (!make) return null;
  const kids = make(p);
  return at(...FOE_AT, kids, ENEMIES[p.type]?.venom ? { tone: 'venom' } : {});
}

/* ================================================================== */
/* Lasting effects on the climber                                       */
/* ================================================================== */
/** Bulwark: a wall of light in front of the knight (auraIn, then auraPulse), in the climber's box. */
export function bulwarkAura(still: boolean): FxNode {
  return once(`bulwark|${still}`, () => makeBulwarkAura(still));
}

function makeBulwarkAura(still: boolean): FxNode {
  return {
    box: [84, 4, 132, 132],
    paint: { sprite: 'bulwark' },
    glow: ['#9cc3f0', 12],
    rest: { o: 0.42 },
    clip: still
      ? undefined
      : [clip(0.25, [0.2, 0.8, 0.2, 1], [[0, { o: 0, s: 1.5 }], [1, { o: 0.42, s: 1 }]], { scaled: false }), loop(1.2, 'ease-in-out', [[0, { o: 0.42 }], [0.5, { o: 0.24 }], [1, { o: 0.42 }]], { delay: 0.25 })],
  };
}

/** Ward Page: a turning circle of script under the spellwright, and a veil of light (wardIn, wOrbit, wVeil). */
export function wardAura(still: boolean): FxNode {
  return once(`ward|${still}`, () => makeWardAura(still));
}

function makeWardAura(still: boolean): FxNode {
  return at(72, 144, [
    { box: [-105, -99, 210, 210], rest: { sy: 0.3 }, glow: ['#3fe0c5', 8], kids: [{ box: [0, 0, 210, 210], paint: { sprite: 'rune', ink: '#3fe0c5' }, clip: still ? undefined : loop(7, 'linear', [[0, { rot: 0 }], [1, { rot: 360 }]]) }] },
    // a pixel dome over the caster, breathing, not a box
    {
      box: [-80, -160, 160, 160],
      rest: { o: 0.5 },
      paint: { sprite: 'wardDome', ink: '#3fe0c5' },
      clip: still ? undefined : loop(1.6, 'ease-in-out', [[0, { o: 0.6 }], [0.5, { o: 0.35 }], [1, { o: 0.6 }]]),
    },
    // runes rising off the ring
    ...(still
      ? []
      : [-64, 8, 56].map((x, i) => ({
          box: [x - 12, -24, 24, 24] as [number, number, number, number],
          paint: { sprite: 'runeMote', ink: '#3fe0c5' },
          clip: loop(1.8, 'ease-out', [[0, { o: 0, y: 0 }], [0.2, { o: 0.8 }], [1, { o: 0, y: -110 }]], { delay: -i * 0.6 }),
        }))),
  ], { clip: still ? undefined : clip(0.4, [0.2, 0.8, 0.2, 1], [[0, { o: 0 }], [1, { o: 1 }]], { scaled: false }) });
}

/* ================================================================== */
/* Lasting effects on an enemy                                          */
/* ================================================================== */
export interface FoeStatus {
  stunned: boolean;
  frozen: boolean;
  slowed: boolean;
  burning: boolean;
  wounded: boolean;
  /** Winding up a charged blow (Anchor Throw, Stare): a red ring tightening round it. */
  charging?: boolean;
  /** Turned to stone (Petrify): drawn gray (`drawFoe`). */
  stone?: boolean;
}

/**
 * Ice, a wound, flames, stars and frost on an enemy (`.enemy-fx` and what is
 * in it). Drawn in its own space: the enemy's box scaled by 2/3, so this box
 * is 1.5 times the enemy's size (`w`).
 */
export function foeStatusFx(s: FoeStatus, type: string, w: number, still: boolean): FxNode[] {
  return once(`status|${s.stunned}${s.frozen}${s.slowed}${s.burning}${s.wounded}${!!s.charging}|${type}|${w}|${still}`, () => makeFoeStatusFx(s, type, w, still));
}

function makeFoeStatusFx(s: FoeStatus, type: string, w: number, still: boolean): FxNode[] {
  const out: FxNode[] = [];
  const feet = foeLook(type).feet ?? 1;
  const fire = foeLook(type).fire ?? feet;
  if (s.frozen) {
    // held in ice: crystals grow from the floor at its feet and cling to its sides (the figure itself turns to frost, figure.ts)
    const grow = (d: number) => clip(0.3, 'ease-out', [[0, { o: 0, sy: 0.2 }], [1, { o: 1, sy: 1 }]], { delay: d });
    const ice = (x: number, size: number, d: number, flip = false) => ({
      box: [x, w * 0.99 * feet - size, size, size] as [number, number, number, number],
      origin: [0.5, 1] as [number, number],
      paint: { sprite: 'icicle' },
      rest: flip ? { sx: -1 } : undefined,
      clip: flip ? undefined : grow(d),
    });
    out.push({
      box: [0, 0, w, w],
      clip: clip(0.3, 'ease-out', [[0, { o: 0 }], [1, { o: 1 }]]),
      kids: [
        ice(w * 0.1, w * 0.2, 0),
        ice(w * 0.34, w * 0.3, 0.05),
        ice(w * 0.66, w * 0.22, 0.1, true),
        // a few shards caught on its flanks
        { box: [w * 0.16, w * 0.5, w * 0.08, w * 0.08], paint: { sprite: 'shard' }, rest: { rot: -20 } },
        { box: [w * 0.78, w * 0.42, w * 0.07, w * 0.07], paint: { sprite: 'shard' }, rest: { rot: 25 } },
        { box: [w * 0.7, w * 0.72 * feet, w * 0.06, w * 0.06], paint: { sprite: 'shard' }, rest: { rot: 10 } },
      ],
    });
  }
  if (s.wounded) {
    // woundDrip: dripping red while the wound is open
    out.push({ box: [w * 0.5, w * 0.4, 6, 6], paint: { squares: [[0, 0, '#ff5d6c'], [-30, 8, '#e5484d'], [22, -10, '#ff5d6c'], [6, 26, '#e5484d']] }, clip: loop(1, 'ease-in', [[0, { o: 0, y: -6 }], [0.25, { o: 1 }], [1, { o: 0, y: 46 }]]) });
  }
  if (s.burning) {
    // burnLick: flames licking at it
    out.push(
      at(
        w * 0.5,
        w * 0.9 * fire,
        [[-44, 0, 32, 0], [-10, 18, 40, -0.2], [22, 0, 32, -0.35]].map(([x, b, size, d]) => ({
          box: [x, -b - size, size, size] as [number, number, number, number],
          origin: [0.5, 1] as [number, number],
          paint: { sprite: 'flame' },
          clip: loop(0.5, 'ease-in-out', [[0, { sx: 0.8, sy: 0.7, o: 0.7 }], [1, { sx: 1, sy: 1.15, o: 1 }]], { alternate: true, delay: d }),
        })),
      ),
    );
  }
  if (s.stunned && !s.frozen) {
    // stunOrbit: seeing stars
    const stars = foeLook(type).stars;
    const top = stars !== undefined ? w * stars : -4;
    out.push(
      at(
        w * 0.5,
        top,
        [0, -0.33, -0.66].map((d) => ({
          box: [-15, -15, 30, 30] as [number, number, number, number],
          paint: { sprite: 'star' },
          clip: still
            ? undefined
            : loop(1, 'linear', [[0, { x: -46, y: 0, s: 0.85 }], [0.125, { x: -33, y: 6, s: 0.95 }], [0.25, { x: 0, y: 9, s: 1.1 }], [0.375, { x: 33, y: 6, s: 0.95 }], [0.5, { x: 46, y: 0, s: 0.85 }], [0.625, { x: 33, y: -6, s: 0.7 }], [0.75, { x: 0, y: -9, s: 0.6 }], [0.875, { x: -33, y: -6, s: 0.7 }], [1, { x: -46, y: 0, s: 0.85 }]], { delay: d }),
        })),
      ),
    );
  }
  if (s.charging) {
    // a moon move winding up: a red ring tightening round it, again and again, and red sparks drawn in
    out.push({ box: [w * 0.1, w * 0.1, w * 0.8, w * 0.8], paint: { ring: 4, color: '#d6304a' }, clip: still ? undefined : loop(0.7, 'ease-in', [[0, { o: 0, s: 1.4, rot: 45 }], [0.3, { o: 0.9 }], [1, { o: 0, s: 0.5, rot: 45 }]]), rest: { o: 0.7, rot: 45 } });
    if (!still) out.push({ box: [w * 0.5, w * 0.5, 6, 6], paint: { squares: [[0, 0, '#ff8a96'], [-60, -30, '#d6304a'], [56, -40, '#ff8a96'], [-48, 44, '#d6304a'], [52, 36, '#ff8a96']] }, clip: loop(0.7, 'ease-in', [[0, { o: 0, s: 1.3 }], [0.3, { o: 1 }], [1, { o: 0, s: 0.2 }]]) });
  }
  if (s.slowed && !still) {
    // chillDrift: flakes drifting off
    out.push({ box: [w * 0.5, w * 0.3, 6, 6], paint: { squares: [[0, 0, '#e6f7ff'], [-52, 10, '#7fd4ff'], [46, -14, '#e6f7ff'], [-24, 54, '#e6f7ff'], [60, 44, '#7fd4ff'], [8, -40, '#7fd4ff']] }, clip: loop(1.4, 'linear', [[0, { o: 0, y: -12 }], [0.3, { o: 1 }], [1, { o: 0, y: 34 }]]) });
  }
  return out;
}

/** Elites shed embers (eliteEmbers), behind the figure, in the enemy's box of size `s`. */
export function eliteEmbers(s: number): FxNode {
  return once(`embers|${s}`, () => makeEliteEmbers(s));
}

function makeEliteEmbers(s: number): FxNode {
  return {
    box: [s * 0.5, s * 0.8 - 4, 4, 4],
    paint: { squares: [[0, 0, '#ff5d6c'], [-48, -15, '#ff5d6c'], [42, -33, '#ffb3ba'], [-25, -61, '#ffb3ba'], [22, -80, '#ff5d6c'], [54, 4, '#ff5d6c'], [-58, 25, '#ffb3ba']] },
    clip: loop(1.5, 'linear', [[0, { o: 0, y: 10 }], [0.25, { o: 1 }], [1, { o: 0, y: -32 }]]),
  };
}

/** ... and roar as they arrive (eliteRoar), in front of it. */
export function eliteRoar(s: number): FxNode {
  return once(`roar|${s}`, () => ({ box: [s * 0.5 - 44, s * 0.6 - 44, 88, 88], paint: { ring: 6, color: '#ff5d6c' }, clip: clip(0.6, 'ease-out', [[0, { o: 0, rot: 45, s: 0.3 }], [0.15, { o: 0.9 }], [1, { o: 0, rot: 45, s: 1.9 }]], { both: true, delay: 0.35, scaled: false }) }));
}

/* ================================================================== */
/* The room                                                             */
/* ================================================================== */
/**
 * Dust drifting in the torchlight (`.motes` in styles.css): nine specks
 * that drift together. On the canvas so the room's DOM has nothing animated
 * spread over it: a moving box-shadow that wide made the browser lift most of
 * the room into layers of their own every frame.
 */
export function motes(still: boolean): FxNode {
  return once(`motes|${still}`, () => ({
    box: [0, 0, 2, 2],
    rest: { o: 0.5 },
    paint: {
      squares: [
        [0, 0, 'rgba(255, 233, 168, 0.5)'],
        [130, 250, 'rgba(255, 233, 168, 0.35)'],
        [270, 180, 'rgba(255, 233, 168, 0.45)'],
        [380, 290, 'rgba(255, 233, 168, 0.3)'],
        [510, 210, 'rgba(255, 233, 168, 0.5)'],
        [640, 260, 'rgba(255, 233, 168, 0.3)'],
        [720, 160, 'rgba(255, 233, 168, 0.4)'],
        [220, 320, 'rgba(255, 233, 168, 0.3)'],
        [460, 340, 'rgba(255, 233, 168, 0.35)'],
      ],
    },
    clip: still ? undefined : clip(9, 'ease-in-out', [[0, { x: 0, y: 0, o: 0.5 }], [0.5, { o: 1 }], [1, { x: 18, y: -30, o: 0.4 }]], { loop: true, alternate: true, scaled: false }),
  }));
}

/* ================================================================== */
/* The treasure room's chest                                            */
/* ================================================================== */
/** How high over the chest's mouth what it gave hangs before it is counted, design pixels. */
const PRIZE_UP = 50;
/** Coins thrown from the mouth: how far to the side each lands, how high it flies, and when it leaves (seconds). */
const CHEST_COINS: [number, number, number][] = [[-44, 40, 0.02], [-22, 58, 0.08], [16, 62, 0.05], [38, 44, 0], [58, 30, 0.1]];

/**
 * What an opened chest does, in the room's own pixels with the chest's mouth at `x`, `y`: a flash in the mouth, a
 * few coins thrown out, and the prize itself popping up to hang over the chest with a glint until it is counted
 * (`chestGold`). At the game speed and as long as the loot itself (`T_LOOT`), which it does not lengthen. With
 * motion reduced the prize only shows.
 */
export function chestFx(x: number, y: number, still: boolean): FxNode {
  // The prize hangs until the loot pays, when its number takes its place (`chestGold`): `at` is seconds into the loot as a share of it.
  const dur = Math.max(0.6, T_LOOT);
  const at_ = (seconds: number) => Math.min(0.9, seconds / dur);
  const prize = at(0, 0, [bit('chestCoin', 30)], {
    clip: still
      ? fx(dur, 'linear', [[0, { y: -PRIZE_UP, o: 1 }], [0.96, { y: -PRIZE_UP, o: 1 }], [1, { y: -PRIZE_UP, o: 0 }]])
      : fx(dur, 'ease-out', [[0, { y: 0, s: 0.3, o: 0 }], [at_(0.08), { o: 1 }], [at_(0.26), { y: -PRIZE_UP - 8, s: 1.2, ease: 'ease-in-out' }], [at_(0.42), { y: -PRIZE_UP + 3, s: 0.96, ease: 'ease-in-out' }], [at_(0.57), { y: -PRIZE_UP, s: 1, o: 1 }], [0.96, { y: -PRIZE_UP, s: 1, o: 1 }], [1, { y: -PRIZE_UP - 4, s: 1, o: 0 }]]),
  });
  if (still) return at(x, y, [prize]);
  const flash: FxNode = { box: [-30, -14, 60, 20], origin: [0.5, 1], paint: { fill: { angle: 0, stops: [[0, 'rgba(255, 233, 168, 0.85)'], [1, 'rgba(255, 201, 74, 0)']] } }, clip: fx(0.4, 'ease-out', [[0, { o: 0, sy: 0.3 }], [0.25, { o: 1, sy: 1.6 }], [1, { o: 0, sy: 2.4 }]]) };
  const coins = CHEST_COINS.map(([dx, up, wait], i) =>
    at(0, 0, [bit('coin', 12)], {
      clip: fx(0.62, 'linear', [[0, { x: 0, y: 0, o: 0, s: 0.6, ease: 'ease-out' }], [0.1, { o: 1 }], [0.48, { x: dx * 0.62, y: -up, s: 1, rot: i % 2 ? 90 : -90, ease: 'ease-in' }], [0.85, { o: 1 }], [1, { x: dx, y: 8, s: 1, rot: i % 2 ? 200 : -200, o: 0 }]], wait),
    }),
  );
  const glint = (gx: number, gy: number, wait: number): FxNode => at(gx, gy - PRIZE_UP, [bit('star', 10)], { clip: fx(0.36, 'ease-in-out', [[0, { o: 0, s: 0.2, rot: 0 }], [0.5, { o: 1, s: 1, rot: 45 }], [1, { o: 0, s: 0.2, rot: 90 }]], wait) });
  return at(x, y, [flash, ...coins, prize, glint(-18, -10, 0.5), glint(17, 6, 0.72), glint(8, -16, 0.94)]);
}

/** The chest's gold, counted where the prize hung over the mouth at `x`, `y`: the number the kills' gold floats as. */
export function chestGold(x: number, y: number, gold: number): FxNode {
  const text = `+${gold}`;
  // the float's coin stands 20 before its text: centre the pair on the mouth
  return floatFx('gold', text, x - (floatWidth('gold', text) - 6) / 2 + 20, y - PRIZE_UP - 8);
}

/** How far apart the lines of what a chest held stand over its gold, design pixels. */
const LOOT_LINE = 17;

/**
 * What the chest held beside its gold (chests.md, C11), each on a line of its own over the gold's number, the
 * scarcest on top: its commons in words, what only chests hold with its picture, a stone, and a bonus in its own
 * colour. The floats the kills' gold rises as, so they last no longer and read the same.
 */
export function chestLoot(x: number, y: number, loot: ChestLoot): FxNode[] {
  const lines: { kind: string; text: string; sprite?: string }[] = [];
  for (const [m, n] of Object.entries(loot.mats)) {
    const kind = matKinds()[m];
    const text = `+${n} ${MAT_NAME[m] ?? m}`;
    if (kind === 'rare') lines.push({ kind: 'prize', text, sprite: 'star' });
    else if (kind === 'chest') lines.push({ kind: 'find', text, sprite: PALE_ICON[m] });
    else lines.unshift({ kind: 'loot', text });
  }
  if (loot.stone) lines.push({ kind: 'find', text: `+${STONES[loot.stone.kind].name}`, sprite: 'star' });
  if (loot.potion) lines.push({ kind: 'prize', text: `+${POTIONS[loot.potion as PotionId]?.name ?? 'Potion'}`, sprite: `potion${loot.potion[0].toUpperCase()}${loot.potion.slice(1)}` });
  if (loot.bonus === 'chisel') lines.push({ kind: 'prize', text: '+Moon Chisel', sprite: 'chisel' });
  if (loot.bonus === 'jackpot') lines.push({ kind: 'prize', text: 'Jackpot!' });
  return lines.map((line, i) => {
    const icon = line.sprite ? 20 : 0;
    const node = floatFx(line.kind, line.text, x - (floatWidth(line.kind, line.text) - 6) / 2 + icon / 2, y - PRIZE_UP - 8 - LOOT_LINE * (i + 1));
    if (line.sprite) node.kids = [{ box: [-20, -1, 16, 16], paint: { sprite: line.sprite } }];
    return node;
  });
}

let MAT_KINDS: Record<string, string> | null = null;
/** Every material's kind, a twin's too, and the picture of what only chests hold (a twin shows its pale one's: the canvas has no stain). */
function matKinds(): Record<string, string> {
  if (!MAT_KINDS) {
    MAT_KINDS = {};
    for (const mats of Object.values(TOWER_MATS)) for (const [kind, m] of Object.entries(mats)) MAT_KINDS[m] = kind;
  }
  return MAT_KINDS;
}
const CHEST_ICON: Record<string, string> = { wax: 'mat_seal', antivenom: 'mat_vial', whaleoil: 'mat_vial', myrrh: 'mat_seal', prism: 'mat_prism' };
const PALE_ICON: Record<string, string> = { ...CHEST_ICON, ...Object.fromEntries(Object.entries(CHEST_ICON).map(([pale, icon]) => [TWINS[pale], icon])) };

/* ================================================================== */
/* Numbers that float up from a hit (`.float` in styles.css)            */
/* ================================================================== */
const FLOAT_STYLE: Record<string, { size: number; color: string; shadow?: [number, number, string] }> = {
  dmg: { size: 15, color: '#ffb84a' },
  big: { size: 20, color: '#ffe9a8', shadow: [2, 2, '#0b0a14'] },
  hurt: { size: 17, color: '#ff5d6c' },
  block: { size: 11, color: '#9cc3f0' },
  heal: { size: 14, color: '#8be05c' },
  ward: { size: 12, color: '#9ff7e6' },
  crit: { size: 22, color: '#fff3c4', shadow: [2, 2, '#b3401f'] },
  gold: { size: 14, color: '#ffd166' },
  // What a chest held (`chestLoot`): commons, what only chests hold and stones, and a bonus.
  loot: { size: 12, color: '#d8d3f2' },
  find: { size: 13, color: '#ffe9a8' },
  prize: { size: 14, color: '#d9b8ff', shadow: [2, 2, '#3a1f6b'] },
  poison: { size: 12, color: '#a5ec7c' },
  burn: { size: 13, color: '#ff9a4a' },
  status: { size: 12, color: '#f4c4ff' },
};
const RISE = clip(1.25, [0.2, 0.8, 0.2, 1], [[0, { y: 8, s: 0.5, o: 0 }], [0.14, { y: 0, s: 1.18, o: 1 }], [0.28, { y: -4, s: 1 }], [0.75, { o: 1 }], [1, { y: -48, s: 0.95, o: 0 }]], { hold: true, scaled: false });
const CRIT_RISE = clip(1.3, [0.2, 0.8, 0.2, 1], [[0, { y: 8, s: 0.4, rot: -6, o: 0 }], [0.14, { y: 0, s: 1.35, rot: 3, o: 1 }], [0.3, { y: -6, s: 1, rot: 0 }], [0.78, { o: 1 }], [1, { y: -58, s: 0.95, o: 0 }]], { hold: true, scaled: false });

/** The soft backing behind a floating number, so it reads over flames and lanterns. */
const FLOAT_HALO = 'rgba(7, 6, 13, .55)';

/** Seconds into its rise at which a floating number stands at its fullest (the pop). */
export const FLOAT_POP = 0.14 * 1.25;

/** A floating number at `left`, `top` in the room; `align` 0.5 centres it on `left`, 1 ends it there. */
export function floatFx(kind: string, text: string, left: number, top: number, align = 0): FxNode {
  const st = FLOAT_STYLE[kind] ?? FLOAT_STYLE.dmg;
  // it pops about the point it is aligned on, so one ending at `left` never grows past it
  const node: FxNode = { box: [left, top, 0, 0], origin: [align, 0.5], clip: kind === 'crit' ? CRIT_RISE : RISE, paint: { text, font: `700 ${st.size}px Silkscreen, ui-monospace, monospace`, color: st.color, shadow: st.shadow ?? [2, 2, '#0b0a14'], align, halo: FLOAT_HALO } };
  // gold comes with its coin, before it, so it is never read as a heal
  if (kind === 'gold') node.kids = [{ box: [-20, -1, 16, 16], paint: { sprite: 'coin' } }];
  return node;
}

/** The most a floating number grows in its pop (`CRIT_RISE`, `RISE`): it must still fit the room at that size. */
export const FLOAT_PEAK = { crit: 1.35, other: 1.18 };

/** Silkscreen's advance as a share of its size: about 0.865 for letters and digits (1 for M and W), half for the narrow marks. */
const NARROW = new Set([...'.!·:, \'']);
/**
 * How wide a floating number or word of `kind` is, design pixels, its backing and (for gold) its coin included,
 * without measuring text (the floats are laid out where there is no canvas, as in tests). Errs a little wide.
 */
export function floatWidth(kind: string, text: string): number {
  let em = 0;
  for (const ch of text) em += NARROW.has(ch) ? 0.5 : 0.87;
  return em * floatSize(kind) + 6 + (kind === 'gold' ? 20 : 0);
}

/** The text size of a floating number of `kind`, design pixels. */
export function floatSize(kind: string): number {
  return (FLOAT_STYLE[kind] ?? FLOAT_STYLE.dmg).size;
}

/**
 * How far under its anchor a floating number of `kind` reaches at most over its life, design pixels: its backing's
 * bottom (the box is scaled about its middle) with the start's drop and the pop counted (round 4: a crit anchored
 * by its top at a fixed height popped down over the enemy's name plate). Measured once a kind from its clip.
 */
export function floatReach(kind: string): number {
  let r = reaches.get(kind);
  if (r === undefined) {
    const c = kind === 'crit' ? CRIT_RISE : RISE;
    const h = floatSize(kind);
    r = 0;
    for (let t = 0; t <= c.dur; t += 0.01) {
      const p = play(c, t, 1);
      if (p) r = Math.max(r, p.y + h / 2 + p.sy * (h / 2 + FLOAT_BELOW));
    }
    reaches.set(kind, (r = Math.ceil(r)));
  }
  return r;
}
/** Design pixels a number's backing and ink reach under its text box (the halo's 5 and the glyph's drop shadow). */
const FLOAT_BELOW = 6;
const reaches = new Map<string, number>();

/** How far a floating number of `kind` has risen `t` seconds after it started (design pixels, up is negative). */
export function floatRise(kind: string, t: number): number {
  return play(kind === 'crit' ? CRIT_RISE : RISE, t, 1)?.y ?? 0;
}

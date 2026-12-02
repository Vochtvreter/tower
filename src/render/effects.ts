import { clip } from './anim';
import type { Ease, Key } from './anim';
import type { FxNode, Grad } from './fx';

/**
 * Every effect drawn on the canvas, written from the CSS that used to draw
 * it (heroes.css, foes.css, styles.css; the comments name the keyframes).
 * Positions are design pixels: the climber's and enemies' effects in the
 * room's authored space (1.5x, see .authored), the numbers in the room's.
 */

type Keys = [number, Key][];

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
/** A one-shot at the game speed that shows its first frame while it waits and keeps its last (`both`). */
const fx = (dur: number, ease: Ease, keys: Keys, delay = 0, opts: { scaleFirst?: boolean } = {}) => clip(dur, ease, keys, { both: true, delay, scaleFirst: opts.scaleFirst });
/** A loop in wall time. */
const loop = (dur: number, ease: Ease, keys: Keys, opts: { delay?: number; alternate?: boolean; scaled?: boolean } = {}) =>
  clip(dur, ease, keys, { loop: true, scaled: opts.scaled ?? false, delay: opts.delay, alternate: opts.alternate });
/** A sprite centred on its anchor (ClassFx's Bit). */
const bit = (sprite: string, size: number, more: Partial<FxNode> = {}): FxNode => ({ box: [-size / 2, -size / 2, size, size], paint: { sprite }, ...more });
/** A zero-sized anchor holding other boxes. */
const at = (x: number, y: number, kids: FxNode[], more: Partial<FxNode> = {}): FxNode => ({ box: [x, y, 0, 0], kids, ...more });
/** A gradient across, clear at both ends: CSS linear-gradient(90deg, transparent, a p1, b 50%, a p2, transparent). */
const streak = (a: string, b: string, edge = 0.3): Grad => ({ angle: 90, stops: [[0, clear(a)], [edge, a], [0.5, b], [1 - edge, a], [1, clear(a)]] });
/** A colour with no alpha (a CSS `transparent` that fades from that colour, as CSS does). */
const clear = (hex: string) => `rgba(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)}, 0)`;

/** Where class effects are anchored in the authored space (`.at-*` in heroes.css); `ey` is the enemy's middle above the floor. */
const AT = {
  enemy: (ey: number) => [592, 744 - ey] as const,
  ground: [592, 594] as const,
  feet: [272, 594] as const,
  guard: [350, 520] as const,
  book: [319, 531] as const,
  head: [330, 482] as const,
};

/* ------------------------------------------------------------------ */
/* Shared keyframes                                                     */
/* ------------------------------------------------------------------ */
const POW: Keys = [[0, { o: 0, s: 0.2, rot: 0 }], [0.25, { o: 1, s: 1.15, rot: 20 }], [0.6, { o: 1, s: 1, rot: 28 }], [1, { o: 0, s: 1.3, rot: 40 }]];
const IMPACT: Keys = [[0, { o: 0, s: 0.2, rot: 0 }], [0.25, { o: 1, s: 1.15, rot: -20 }], [0.6, { o: 1, s: 1, rot: -28 }], [1, { o: 0, s: 1.3, rot: -40 }]];
const GOO_BURST: Keys = [[0, { o: 0, s: 0.2 }], [0.2, { o: 1 }], [1, { o: 0, s: 1.5, y: 21 }]];

/* ================================================================== */
/* The climber's moves (ClassFx)                                        */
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
}

function knightSlash(p: MoveFxParams): FxNode {
  // kSlashFx / kSlashFxB
  const m = p.alt ? -1 : 1;
  return at(...AT.enemy(p.ey), [
    bit('slash', 132, {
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
    at(...AT.enemy(p.ey), [bit('burst', 120, { clip: fx(0.28, 'ease-out', [[0, { o: 0, s: 0.3, rot: 0 }], [0.2, { o: 1 }], [1, { o: 0, s: 1.25, rot: 45 }]], 0.15) })]),
  ]);
}

const ARC: Keys = [[0, { o: 0, sx: -0.7, sy: 0.7, rot: 70 }], [0.2, { o: 1 }], [0.55, { o: 1, sx: -1.15, sy: 1.15, rot: -10 }], [1, { o: 0, sx: -1.3, sy: 1.3, rot: -45 }]];
const GASH = (m: number): Keys => [[0, { o: 0, sx: -0.5, sy: 0.5 * m, rot: 30 }], [0.3, { o: 1 }], [0.7, { o: 1, sx: -1, sy: m, rot: 0 }], [1, { o: 0, sx: -1.05, sy: 1.05 * m, rot: -6 }]];

const MOVES: Partial<Record<string, (p: MoveFxParams) => FxNode>> = {
  /* ---- knight ---- */
  cleave: (p) =>
    at(...AT.enemy(p.ey), [
      // kLine, then the arc and its afterimage (kArc)
      { box: [-200, -5, 400, 10], paint: { fill: streak('#fff3c4', '#ffffff') }, clip: fx(0.3, 'ease-out', [[0, { o: 0, rot: -8, sx: 0.1, sy: 1 }], [0.3, { o: 1, rot: -8, s: 1 }], [1, { o: 0, rot: -8, sx: 1.1, sy: 0.2 }]], 0.22) },
      bit('slash', 250, { tone: 'ghost', clip: fx(0.4, 'ease-out', ARC, 0.25, { scaleFirst: true }) }),
      bit('slash', 250, { glow: ['#ffc94a', 14], clip: fx(0.4, 'ease-out', ARC, 0.18, { scaleFirst: true }) }),
    ]),
  bash: (p) =>
    at(...AT.enemy(p.ey), [
      // kRing, kPow
      { box: [-70, -70, 140, 140], paint: { ring: 8, color: '#dbe4f0' }, clip: fx(0.42, 'ease-out', [[0, { o: 0, rot: 45, s: 0.2 }], [0.12, { o: 0.9 }], [1, { o: 0, rot: 45, s: 1.6 }]], 0.2) },
      { box: [-85, -85, 170, 170], paint: { sprite: 'impact', ink: '#9cc3f0' }, clip: fx(0.38, 'ease-out', POW, 0.2) },
    ]),
  block: () =>
    at(...AT.guard, [
      // kShatter, kPow
      bit('bulwark', 132, { glow: ['#9cc3f0', 12], clip: fx(0.4, 'ease-out', [[0, { o: 0.8, s: 1 }], [1, { o: 0, s: 1.5 }]]) }),
      { box: [-55, -55, 110, 110], paint: { sprite: 'impact', ink: '#eef3fa' }, clip: fx(0.34, 'ease-out', POW) },
    ]),
  rend: (p) =>
    at(...AT.enemy(p.ey), [
      // three gashes (kGash, kGashB), then kDrops
      at(0, 0, [bit('gash', 150, { glow: ['#e5484d', 8], clip: fx(0.22, 'ease-out', GASH(1), 0.16, { scaleFirst: true }) })]),
      at(26, -18, [bit('gash', 150, { glow: ['#e5484d', 8], clip: fx(0.22, 'ease-out', GASH(1), 0.22, { scaleFirst: true }) })]),
      at(-26, 18, [bit('gash', 150, { glow: ['#e5484d', 8], clip: fx(0.22, 'ease-out', GASH(-1), 0.3, { scaleFirst: true }) })]),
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

  /* ---- spellwright ---- */
  ember: () =>
    at(...AT.ground, [
      // wGlyph under a flattened ring, wPillar flames, wCinders
      at(0, 0, [{ box: [-115, -115, 230, 230], paint: { sprite: 'rune', ink: '#ff7a3c' }, glow: ['#ff7a3c', 10], clip: fx(0.8, 'ease-out', [[0, { o: 0, s: 0.2, rot: -90 }], [0.2, { o: 1, s: 1, rot: 0 }], [0.75, { o: 1, s: 1, rot: 60 }], [1, { o: 0, s: 1.15, rot: 90 }]]) }], { rest: { sy: 0.3 } }),
      ...[[-106, 104, 0.14], [-75, 150, 0.22], [2, 104, 0.3]].map(([x, s, d]) => ({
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
    ]),
  frost: (p) =>
    at(...AT.enemy(p.ey), [
      // wShard from four sides, wCrystal, wFlakes
      ...[[-150, -190, -38, 0], [0, -230, 0, 0.05], [150, -190, 38, 0.1], [-220, -60, -75, 0.15]].map(([sx, sy, sr, d]) => ({
        box: [-28, -28, 56, 56] as [number, number, number, number],
        paint: { sprite: 'shard' },
        clip: fx(0.24, 'ease-in', [[0, { o: 0, x: sx, y: sy, rot: sr, s: 0.6 }], [0.2, { o: 1 }], [0.9, { o: 1 }], [1, { o: 0, x: 0, y: 0, rot: sr, s: 1.1 }]], d),
      })),
      bit('frost', 150, { glow: ['#7fd4ff', 12], clip: fx(0.6, 'ease-out', [[0, { o: 0, s: 0.2 }], [0.2, { o: 0.95, s: 1.2 }], [0.35, { s: 1 }], [0.7, { o: 0.9, s: 1 }], [1, { o: 0, s: 1.45 }]], 0.26) }),
      {
        box: [-3, -3, 6, 6],
        paint: { squares: [[0, 0, '#e6f7ff'], [-70, -40, '#7fd4ff'], [66, -54, '#e6f7ff'], [-58, 50, '#e6f7ff'], [74, 38, '#7fd4ff'], [0, -86, '#7fd4ff'], [6, 80, '#e6f7ff']] },
        clip: fx(0.45, 'ease-out', [[0, { o: 0, s: 0.3 }], [0.2, { o: 1 }], [1, { o: 0, s: 1.4 }]], 0.5),
      },
    ]),
  meteor: (p) =>
    at(...AT.enemy(p.ey), [
      // wMeteorFall with its trail, wMeteorBoom, wEmbers
      at(
        0,
        0,
        [
          { box: [-12, -150, 24, 150], origin: [0.5, 1], rest: { rot: -35 }, paint: { fill: { angle: 0, stops: [[0, 'rgba(255, 233, 168, 0.95)'], [1, 'rgba(255, 122, 60, 0)']] } } },
          bit('flame', 120, { glow: ['#ff7a3c', 14], rest: { rot: -135 } }),
        ],
        { clip: fx(0.34, 'ease-in', [[0, { o: 0, x: -260, y: -380, s: 0.6 }], [0.15, { o: 1 }], [0.95, { o: 1, x: 0, y: 0, s: 1 }], [1, { o: 0, s: 1.2 }]]) },
      ),
      { box: [-105, -105, 210, 210], paint: { sprite: 'impact', ink: '#ff7a3c' }, rest: { o: 0 }, clip: fx(0.45, 'ease-out', [[0, { o: 0, s: 0.2, rot: 0 }], [0.25, { o: 1, s: 1.1, rot: 15 }], [1, { o: 0, s: 1.5, rot: 30 }]], 0.32) },
      {
        box: [-3, -3, 6, 6],
        paint: { squares: [[0, 0, '#ffe9a8'], [-70, -40, '#ff7a3c'], [60, -60, '#ffc94a'], [-40, 30, '#ff7a3c'], [80, 20, '#ffe9a8'], [10, -90, '#ff7a3c'], [-90, -4, '#ffc94a']] },
        clip: fx(0.6, 'ease-out', [[0, { o: 0, s: 0.3 }], [0.2, { o: 1 }], [1, { o: 0, s: 1.6, y: -32 }]], 0.34),
      },
    ]),
  tomb: (p) =>
    at(...AT.enemy(p.ey), [
      // wSeal, wSlab, wTombShard
      { box: [-100, -100, 200, 200], paint: { sprite: 'rune', ink: '#f4efe1' }, tone: 'iceseal', glow: ['#7fd4ff', 10], clip: fx(0.6, 'ease-out', [[0, { o: 0, sx: 0.2, sy: 0.06, rot: 0 }], [0.3, { o: 1 }], [1, { o: 0, sx: 1.1, sy: 0.3, rot: 90 }]], 0, { scaleFirst: true }) },
      { box: [-70, -90, 140, 170], paint: { fill: 'rgba(230, 247, 255, 0.55)', inset: [6, '#e6f7ff'], shadow: [24, '#7fd4ff'] }, clip: fx(0.5, 'ease-out', [[0, { o: 0, sx: 1.6, sy: 0.2 }], [0.4, { o: 1, sx: 1, sy: 1.05 }], [0.7, { o: 0.9, s: 1 }], [1, { o: 0, s: 1.05 }]], 0.12) },
      ...[[-110, -100], [110, -90], [-90, 80], [100, 70]].map(([sx, sy]) => ({
        box: [-24, -24, 48, 48] as [number, number, number, number],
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
    at(...AT.enemy(p.ey), [
      // wSky (one soft flash), wStrike, kPow
      ...(p.still ? [] : [{ box: [-592, p.ey - 744, 900, 744] as [number, number, number, number], paint: { fill: '#e6f7ff' }, clip: fx(0.3, 'ease-out', [[0, { o: 0 }], [0.15, { o: 0.09 }], [1, { o: 0 }]], 0.1) }]),
      {
        box: [-96, -500, 170, 510],
        glow: ['#7fd4ff', 10],
        clip: fx(0.36, 'steps', [[0, { o: 1 }], [0.3, { o: 0.25 }], [0.45, { o: 1 }], [0.68, { o: 0.3 }], [0.82, { o: 0.9 }], [1, { o: 0 }]], 0.1),
        kids: [0, 1, 2].map((i) => ({ box: [0, i * 170, 170, 170] as [number, number, number, number], paint: { sprite: 'lightning' } })),
      },
      { box: [-75, -75, 150, 150], paint: { sprite: 'impact', ink: '#ffe9a8' }, clip: fx(0.36, 'ease-out', POW, 0.1) },
    ]),
};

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

/** The effect for one of the climber's moves, or null if it has none. */
export function moveFx(classId: string, kind: string, p: MoveFxParams): FxNode | null {
  const body = kind === 'attack' ? (classId === 'knight' ? knightSlash(p) : spellBolt(p)) : MOVES[kind]?.(p) ?? null;
  if (!body) return null;
  return p.drain ? at(0, 0, [body, siphon(p)]) : body;
}

/* ================================================================== */
/* What each enemy attack does to the climber (FoeFx)                   */
/* ================================================================== */
/** Middle of the climber in the authored space, from the left and from the bottom (FoeFx's HERO_X, HERO_Y). */
const HERO_X = 272;
const HERO_Y = 222;
const FOE_AT: [number, number] = [HERO_X, 744 - HERO_Y];
/** Enemies that borrow another enemy's effect: bites look like claw marks, stone fists like a club. */
const LOOK: Record<string, string> = { spider: 'bat', serpent: 'bat', matriarch: 'bat', gargoyle: 'bones' };
const VENOMOUS = new Set(['spider', 'serpent', 'matriarch']);

export interface FoeFxParams {
  type: string;
  /** The attack's number: the warden alternates its fist and its bell. */
  seq: number;
  /** Where the enemy stands in the authored space: left edge, size, and height of its feet above the room's bottom. */
  left: number;
  size: number;
  feet: number;
}

export function foeFx(p: FoeFxParams): FxNode | null {
  const type = LOOK[p.type] ?? p.type;
  let kids: FxNode[];
  switch (type) {
    case 'slime':
      // gooBurst, gooPuddle
      kids = [
        { box: [-5, -5, 10, 10], paint: { squares: [[0, 0, '#6fdc5c'], [-44, -30, '#6fdc5c'], [-20, -58, '#c9f7a8'], [30, -44, '#2f8f4a'], [52, -8, '#6fdc5c'], [-56, 16, '#2f8f4a'], [22, 30, '#c9f7a8'], [-14, 44, '#6fdc5c']] }, clip: fx(0.4, 'ease-out', GOO_BURST, 0.18) },
        { box: [-52, 62, 104, 10], paint: { fill: '#6fdc5c', outline: [3, '#2f8f4a'] }, clip: fx(0.6, 'ease-out', [[0, { o: 0, sx: 0.2 }], [0.2, { o: 0.9, sx: 1 }], [0.7, { o: 0.8 }], [1, { o: 0, sx: 1.15 }]], 0.2) },
      ];
      break;
    case 'bat':
      // clawRake: three claw marks
      kids = [at(-46, -44, [-22, 0, 22].map((x, i) => ({ box: [x, 36, 92, 8] as [number, number, number, number], paint: { fill: streak('#ff5d6c', '#ffffff', 0.25) }, clip: fx(0.3, 'ease-out', [[0, { o: 0, rot: -58, sx: 0 }], [0.3, { o: 1, rot: -58, sx: 1 }], [1, { o: 0, rot: -58, sx: 1.1 }]], [0.14, 0.17, 0.2][i]) })))];
      break;
    case 'bones':
      // foeImpact and splinters
      kids = [
        { box: [-65, -65, 130, 130], paint: { sprite: 'impact', ink: '#e9e4d4' }, clip: fx(0.34, 'ease-out', IMPACT, 0.14) },
        { box: [-4, -4, 8, 8], paint: { squares: [[0, 0, '#e9e4d4'], [-40, -34, '#e9e4d4'], [34, -42, '#b9a48c'], [-52, 10, '#b9a48c'], [44, 18, '#e9e4d4'], [-8, -62, '#e9e4d4']] }, clip: fx(0.4, 'ease-out', GOO_BURST, 0.16) },
      ];
      break;
    case 'wraith': {
      // wispFly from the lantern, then the scorch
      const dx = p.left + p.size * 0.11 - HERO_X - 20;
      const dy = HERO_Y - (p.feet + p.size * 0.28);
      kids = [
        { box: [-32, -32, 64, 64], glow: ['#9ff7e6', 10], clip: fx(0.22, 'ease-in', [[0, { o: 1, x: dx, y: dy, s: 0.6 }], [0.9, { o: 1 }], [1, { o: 0, x: 0, y: 0, s: 1.2 }]]), kids: [{ box: [0, 0, 64, 64], rest: { rot: 90 }, paint: { sprite: 'wisp', ink: '#ffe9a8' } }] },
        { box: [-60, -60, 120, 120], glow: ['#9ff7e6', 10], paint: { sprite: 'impact', ink: '#ffe9a8' }, clip: fx(0.32, 'ease-out', IMPACT, 0.2) },
      ];
      break;
    }
    case 'warden':
      if (p.seq % 2) {
        // slabUp: the floor heaves toward the climber, then a thud
        const stripes: Grad = { angle: 90, stops: [[0, '#5b5580'], [8 / 46, '#5b5580'], [8 / 46, '#8f89b3'], [18 / 46, '#8f89b3'], [18 / 46, '#7d76a6'], [1, '#7d76a6']] };
        kids = [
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
        kids = [
          at(dx, dy, [0.12, 0.24, 0.36].map((d) => ({ box: [-70, -70, 140, 140] as [number, number, number, number], paint: { ring: 8, color: '#ffc94a' }, clip: fx(0.6, 'ease-out', [[0, { o: 0, rot: 45, s: 0.2 }], [0.12, { o: 0.9 }], [1, { o: 0, rot: 45, s: 3.4 }]], d) }))),
          { box: [-60, -60, 120, 120], paint: { sprite: 'impact', ink: '#ffc94a' }, clip: fx(0.34, 'ease-out', IMPACT, 0.3) },
        ];
      }
      break;
    default:
      return null;
  }
  return at(...FOE_AT, kids, VENOMOUS.has(p.type) ? { tone: 'venom' } : {});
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
    {
      box: [-84, -176, 168, 176],
      paint: { fill: { angle: 0, stops: [[0, 'rgba(63, 224, 197, 0.3)'], [1, 'rgba(63, 224, 197, 0)']] }, sides: [4, 'rgba(159, 247, 230, 0.3)'] },
      clip: still ? undefined : loop(1.6, 'ease-in-out', [[0, { o: 1 }], [0.5, { o: 0.55 }], [1, { o: 1 }]]),
    },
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
}

/**
 * Ice, a wound, flames, stars and frost on an enemy (`.enemy-fx` and what is
 * in it). Drawn in its own space: the enemy's box scaled by 2/3, so this box
 * is 1.5 times the enemy's size (`w`).
 */
export function foeStatusFx(s: FoeStatus, type: string, w: number, still: boolean): FxNode[] {
  return once(`status|${s.stunned}${s.frozen}${s.slowed}${s.burning}${s.wounded}|${type}|${w}|${still}`, () => makeFoeStatusFx(s, type, w, still));
}

function makeFoeStatusFx(s: FoeStatus, type: string, w: number, still: boolean): FxNode[] {
  const out: FxNode[] = [];
  if (s.frozen) {
    // iceIn: held inside a block of ice
    out.push({
      box: [w * 0.09, w * 0.08, w * 0.82, w * 0.92],
      paint: { fill: { angle: 160, stops: [[0, 'rgba(230, 247, 255, 0.5)'], [0.4, 'rgba(127, 212, 255, 0.25)'], [1, 'rgba(59, 143, 196, 0.35)']] }, inset: [4, 'rgba(230, 247, 255, 0.7)'], shade: [8, 'rgba(255, 255, 255, 0.25)'], shadow: [18, 'rgba(127, 212, 255, 0.55)'] },
      clip: clip(0.3, 'ease-out', [[0, { o: 0, s: 1.3 }], [1, { o: 1, s: 1 }]]),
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
        w * 0.9,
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
    const top = type === 'slime' ? w * 0.24 : type === 'bat' ? w * 0.06 : -4;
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
/* Numbers that float up from a hit (`.float` in styles.css)            */
/* ================================================================== */
const FLOAT_STYLE: Record<string, { size: number; color: string; shadow?: [number, number, string] }> = {
  dmg: { size: 20, color: '#ffb84a' },
  big: { size: 28, color: '#ffe9a8', shadow: [3, 3, '#0b0a14'] },
  hurt: { size: 20, color: '#ff5d6c' },
  block: { size: 11, color: '#9cc3f0' },
  heal: { size: 16, color: '#8be05c' },
  ward: { size: 12, color: '#9ff7e6' },
  crit: { size: 30, color: '#fff3c4', shadow: [3, 3, '#b3401f'] },
  gold: { size: 14, color: '#ffd166' },
  poison: { size: 12, color: '#a5ec7c' },
  burn: { size: 15, color: '#ff9a4a' },
  status: { size: 12, color: '#f4c4ff' },
};
const RISE = clip(1.25, [0.2, 0.8, 0.2, 1], [[0, { y: 8, s: 0.5, o: 0 }], [0.14, { y: 0, s: 1.18, o: 1 }], [0.28, { y: -4, s: 1 }], [0.75, { o: 1 }], [1, { y: -48, s: 0.95, o: 0 }]], { hold: true, scaled: false });
const CRIT_RISE = clip(1.3, [0.2, 0.8, 0.2, 1], [[0, { y: 8, s: 0.4, rot: -6, o: 0 }], [0.14, { y: 0, s: 1.35, rot: 3, o: 1 }], [0.3, { y: -6, s: 1, rot: 0 }], [0.78, { o: 1 }], [1, { y: -58, s: 0.95, o: 0 }]], { hold: true, scaled: false });

/** A floating number at `left`, `top` in the room. */
export function floatFx(kind: string, text: string, left: number, top: number): FxNode {
  const st = FLOAT_STYLE[kind] ?? FLOAT_STYLE.dmg;
  return { box: [left, top, 0, 0], clip: kind === 'crit' ? CRIT_RISE : RISE, paint: { text, font: `700 ${st.size}px Silkscreen, ui-monospace, monospace`, color: st.color, shadow: st.shadow ?? [2, 2, '#0b0a14'] } };
}

import { clip, still } from './anim';
import type { Clip, Ease, Key, Pivot } from './anim';
import type { ClassId } from '../game/types';
import { apply, drawBits, drawPart, EDGE_OFFSETS, run, since } from './figure';
import type { Bits, Slot, Tint } from './figure';

/**
 * The climbers, drawn on a canvas. Each started as the climber's CSS
 * animation (from before the room had a canvas), on the layers its DOM
 * parts had (named on the right):
 *
 *   wrap      walking off, climbing, arriving, falling     (.hero-wrap)
 *   root      the flinch                                   (.hero-sprite[data-hurt])
 *   all       a move, whole body                           (.hs-all, data-act)
 *   stance    the stance loop                              (.hs-idle)
 *   part      a part's stance loop                         (.part)
 *   act       a part's move                                (.part > svg)
 *
 * Translations are fractions of the 144px climber box (`px()` converts the
 * pixel values CSS used), angles degrees. The climber is drawn in the room's
 * authored space, 1.5x the room (see .authored in styles.css).
 */

/** The climber's box in the authored space: left, top and size (`.hero-wrap`). */
export const HERO_BOX = { x: 200, y: 744 - 150 - 144, size: 144 };
const px = (v: number) => v / HERO_BOX.size;
const EASE_OUT: Ease = [0.2, 0.8, 0.2, 1];

/** Which stance loop plays, strongest last, as the CSS rules overrode each other. */
export type Stance = 'idle' | 'moving' | 'cheer';
/** Where the climber is going: the class on `.hero-wrap`. */
export type Move = '' | 'walk-out' | 'climb-up' | 'arrive-a' | 'arrive-b' | 'fallen';

export interface HeroPart {
  art: string;
  pivot: Pivot;
  /** A drop-shadow the part always has, unless a move sets its own. */
  glow?: { color: string; radius: number };
  stance: Partial<Record<Stance | 'bulwark', Slot>>;
  /** While fallen (instead of any stance). */
  fallen?: Clip;
  acts?: Partial<Record<string, Clip>>;
  /** Drawn in front of the others during these moves, or while guarding (`z-index: 2`). */
  front?: { acts: string[]; bulwark: boolean };
}

export interface HeroRig {
  parts: HeroPart[];
  /** Pivot of the whole-body layers (.hs-all, .hs-idle). */
  pivot: Pivot;
  stance: Partial<Record<Stance | 'ironwill', Clip>>;
  acts: Partial<Record<string, Clip>>;
  hurt: Clip;
  hurtBits?: Bits;
  /** Little squares while walking (the spellwright's trail) and while Iron Will holds. */
  movingBits?: Bits;
  ironwillBits?: Bits;
  /** The walk and climb run for the phase's duration: their clips are 1s long and stretched to fit. */
  wrap: Record<Exclude<Move, ''>, Clip>;
}

const loop = (dur: number, keys: [number, Key][], opts: { scaled?: boolean; ease?: Ease; delay?: number; pivot?: Pivot } = {}) =>
  clip(dur, opts.ease ?? 'ease-in-out', keys, { loop: true, scaled: opts.scaled ?? false, delay: opts.delay, pivot: opts.pivot });
const move = (dur: number, ease: Ease, keys: [number, Key][], glowColor?: string, pivot?: Pivot) => clip(dur, ease, keys, { glowColor, pivot });
const once = (dur: number, ease: Ease, keys: [number, Key][]) => clip(dur, ease, keys, { hold: true, scaled: false });
/** The walk off and the climb: stretched to the phase (see HeroRig.wrap). */
const timed = (ease: Ease, keys: [number, Key][]) => clip(1, ease, keys, { hold: true });

const WALK_OUT = timed([0.4, 0, 0.8, 0.6], [[0, { x: 0, o: 1 }], [0.78, { o: 1 }], [1, { x: px(717), o: 0 }]]);
const CLIMB_UP = timed('ease-in-out', [[0, { x: 0 }], [0.42, { x: px(717) }], [1, { x: px(717), y: px(-600) }]]);
const FALL: Ease = [0.5, 0, 0.9, 0.6];

/* ================================================================== */
/* Knight: planted, heavy, everything goes through sword and shield    */
/* ================================================================== */
const tuck = (dur: number) => move(dur, 'ease-out', [[0, { x: 0 }], [0.38, { x: -0.05 }], [1, { x: 0 }]]);
const knight: HeroRig = {
  parts: [
    { art: 'knightBody', pivot: [0.5, 0.5], stance: {} },
    {
      art: 'knightShield',
      pivot: [0.219, 0.531],
      stance: {
        // kShieldIdle, kShieldCarry, kGuard, and in the cheer kShieldIdle again, faster
        idle: loop(2.6, [[0, { y: 0 }], [0.5, { y: 0.025 }], [1, { y: 0 }]], { delay: -0.5 }),
        moving: loop(0.46, [[0, { y: 0.03 }], [0.25, { y: -0.02 }], [0.5, { y: 0.03 }], [0.75, { y: -0.02 }], [1, { y: 0.03 }]], { scaled: true, ease: 'ease-out' }),
        bulwark: loop(1.1, [[0, { x: 0.3, y: -0.06, s: 1.3 }], [0.5, { x: 0.32, y: -0.07, s: 1.36 }], [1, { x: 0.3, y: -0.06, s: 1.3 }]]),
        cheer: loop(0.5, [[0, { y: 0 }], [0.5, { y: 0.025 }], [1, { y: 0 }]]),
      },
      // kShieldLost: dropped as he goes over
      fallen: once(0.8, 'ease-out', [[0, { x: 0 }], [1, { x: -0.06, y: 0.34, rot: 70 }]]),
      acts: {
        attack: tuck(0.36),
        'attack-b': tuck(0.36),
        cleave: tuck(0.54),
        rend: tuck(0.5),
        // kBashShield, kCryShield, kGlint, kBlockShield
        bash: move(0.5, 'ease-out', [[0, { s: 1 }], [0.18, { x: 0.2, y: -0.02, s: 1.15 }], [0.44, { x: 0.56, y: -0.08, s: 1.55, b: 1.8 }], [0.62, { x: 0.52, y: -0.06, s: 1.45 }], [1, { s: 1 }]]),
        warcry: move(0.8, 'ease-out', [[0, { x: 0 }], [0.3, { x: -0.08, y: 0.04, rot: -8 }], [0.75, { x: -0.08, y: 0.04, rot: -8 }], [1, { x: 0 }]]),
        bulwark: move(0.4, 'ease-out', [[0, { b: 2.6, s: 1.12 }], [1, { s: 1 }]]),
        block: move(0.36, 'ease-out', [[0, { x: 0.3, y: -0.06, s: 1.45, b: 2.8 }], [0.4, { x: 0.3, y: -0.06, s: 1.3, b: 1.4 }], [1, { s: 1 }]]),
      },
      front: { acts: ['bash', 'block'], bulwark: true },
    },
    {
      art: 'knightSword',
      pivot: [0.797, 0.531],
      stance: {
        // kSwordIdle, kSwordCarry, kSalute
        idle: loop(2.6, [[0, { rot: -3 }], [0.5, { rot: 5 }], [1, { rot: -3 }]]),
        moving: loop(0.46, [[0, { rot: -26 }], [0.25, { rot: -34 }], [0.5, { rot: -26 }], [0.75, { rot: -34 }], [1, { rot: -26 }]], { scaled: true, ease: 'ease-out' }),
        cheer: loop(0.5, [[0, { y: -0.14, rot: -10 }], [0.5, { y: -0.28, rot: -4 }], [1, { y: -0.14, rot: -10 }]]),
      },
      // kSwordLost: sent spinning
      fallen: once(0.8, 'ease-out', [[0, { x: 0 }], [0.45, { x: -0.1, y: -0.7, rot: -260 }], [1, { x: -0.46, y: -0.34, rot: -470 }]]),
      acts: {
        // kChop, kRise: chop down, then cut back up on the next hit
        attack: move(0.36, 'ease-out', [[0, { rot: -55 }], [0.16, { rot: -64 }], [0.42, { rot: 108 }], [0.62, { rot: 96 }], [1, { rot: 0 }]]),
        'attack-b': move(0.36, 'ease-out', [[0, { rot: 128 }], [0.16, { rot: 136 }], [0.42, { rot: -42 }], [0.62, { rot: -30 }], [1, { rot: 0 }]]),
        // kCleaveSword: a wide glowing sweep
        cleave: move(
          0.54,
          'ease-out',
          [[0, { rot: 0, s: 1 }], [0.24, { rot: -100, s: 1.2, b: 1.5, glow: 6 }], [0.5, { rot: 150, s: 1.4, b: 2, glow: 12 }], [0.72, { rot: 166, s: 1.25, b: 1.3, glow: 4 }], [1, { rot: 0, s: 1 }]],
          '#ffc94a',
        ),
        bash: move(0.5, 'ease-out', [[0, { rot: 0 }], [0.18, { rot: -72 }], [0.62, { rot: -72 }], [1, { rot: 0 }]]),
        // kRendSword: two fast cuts, down and back up
        rend: move(0.5, 'ease-out', [[0, { rot: 0 }], [0.14, { rot: -70 }], [0.34, { rot: 112, glow: 6 }], [0.52, { rot: -30, glow: 6 }], [0.7, { rot: 96 }], [1, { rot: 0 }]], '#ff5d6c'),
        warcry: move(0.8, 'ease-out', [[0, { rot: 0 }], [0.3, { y: -0.16, rot: -62 }], [0.75, { y: -0.16, rot: -62 }], [1, { rot: 0 }]]),
      },
    },
  ],
  pivot: [0.5, 1],
  stance: {
    // kBreath (faster while Iron Will holds), kMarch, kHop
    idle: loop(2.6, [[0, { s: 1 }], [0.5, { sx: 1.012, sy: 1.03 }], [1, { s: 1 }]]),
    ironwill: loop(1.3, [[0, { s: 1 }], [0.5, { sx: 1.012, sy: 1.03 }], [1, { s: 1 }]]),
    moving: loop(0.46, [[0, { y: 0, rot: -3 }], [0.25, { y: -0.06, rot: 0 }], [0.5, { y: 0, rot: 3 }], [0.75, { y: -0.06, rot: 0 }], [1, { y: 0, rot: -3 }]], { scaled: true, ease: 'ease-out' }),
    cheer: loop(0.5, [[0, { y: 0, sx: 1.03, sy: 0.97 }], [0.5, { y: -0.09, sx: 0.98, sy: 1.03 }], [1, { y: 0, sx: 1.03, sy: 0.97 }]]),
  },
  acts: {
    // kLunge, kCleaveBody, kBashBody, kRendBody, kCryBody, kBrace, kBlockBody, kSecondWind
    attack: move(0.36, EASE_OUT, [[0, { x: -0.03 }], [0.38, { x: 0.26, rot: 3 }], [1, { x: 0 }]]),
    'attack-b': move(0.36, EASE_OUT, [[0, { x: -0.03 }], [0.38, { x: 0.26, rot: 3 }], [1, { x: 0 }]]),
    cleave: move(0.54, 'ease-out', [[0, { x: 0 }], [0.24, { x: -0.1, rot: -6 }], [0.5, { x: 0.42, rot: 7 }], [0.72, { x: 0.38, rot: 4 }], [1, { x: 0 }]]),
    bash: move(0.5, 'ease-out', [[0, { s: 1 }], [0.18, { x: -0.09, sx: 1.05, sy: 0.93 }], [0.44, { x: 0.72, s: 1 }], [0.62, { x: 0.64, s: 1 }], [1, { s: 1 }]]),
    rend: move(0.5, 'ease-out', [[0, { s: 1 }], [0.18, { x: -0.06, sx: 1.04, sy: 0.94 }], [0.4, { x: 0.34, sx: 1.02, sy: 0.96, rot: 4 }], [0.7, { x: 0.3, s: 1, rot: -2 }], [1, { s: 1 }]]),
    warcry: move(0.8, 'ease-out', [
      [0, { s: 1 }],
      [0.2, { x: -0.04, sx: 1.04, sy: 0.94, rot: -4 }],
      [0.4, { x: 0.03, sx: 1.06, sy: 1.08, rot: 3, b: 1.3 }],
      [0.75, { x: 0.02, sx: 1.04, sy: 1.05, rot: 2 }],
      [1, { s: 1 }],
    ]),
    bulwark: move(0.4, 'ease-out', [[0, { s: 1 }], [0.3, { sx: 1.05, sy: 0.93 }], [1, { s: 1 }]]),
    block: move(0.36, 'ease-out', [[0, { x: 0 }], [0.25, { x: -0.08 }], [1, { x: 0 }]]),
    secondwind: move(0.9, 'ease-out', [[0, { s: 1 }], [0.2, { sx: 1.07, sy: 0.9 }], [0.5, { y: -0.1, sx: 0.96, sy: 1.09, b: 1.5, glow: 12 }], [1, { s: 1 }]], '#8be05c'),
  },
  // kHurt: a short, hard shudder, and kSparks off the steel
  hurt: move(0.3, 'ease-out', [[0, { b: 2.6, x: -0.05 }], [0.3, { x: 0.03 }], [0.6, { b: 1.2, x: -0.02 }], [1, { x: 0 }]]),
  hurtBits: {
    at: [0.22, 0.46],
    size: 6,
    squares: [[0, 0, '#ffffff'], [-18, -14, '#ffe9a8'], [14, -22, '#ffffff'], [-24, 12, '#ffe9a8'], [20, 16, '#ffffff']],
    clip: clip(0.3, 'ease-out', [[0, { o: 1, s: 0.4 }], [1, { o: 0, s: 2.1 }]], { hold: true }),
  },
  // kSteel: glints round him while Iron Will holds
  ironwillBits: {
    at: [0.5, 0.4],
    size: 6,
    squares: [[0, 0, '#eef3fa'], [-76, -34, '#eef3fa'], [70, -52, '#dbe4f0'], [-64, 44, '#dbe4f0'], [80, 30, '#eef3fa']],
    clip: loop(1.1, [[0, { o: 0, s: 0.7 }], [0.5, { o: 1, s: 1 }], [1, { o: 0, s: 0.7 }]]),
  },
  wrap: {
    'walk-out': WALK_OUT,
    'climb-up': CLIMB_UP,
    // kStrideA / B: strides in and plants his feet
    'arrive-a': once(0.5, EASE_OUT, [[0, { x: px(-180), o: 0 }], [0.55, { x: px(10), o: 1 }], [0.75, { x: px(6), y: px(-10) }], [1, { x: 0, o: 1 }]]),
    'arrive-b': once(0.5, EASE_OUT, [[0, { x: px(-180), o: 0 }], [0.55, { x: px(10), o: 1 }], [0.75, { x: px(6), y: px(-10) }], [1, { x: 0, o: 1 }]]),
    // fallDown: over backwards in a clatter
    fallen: once(0.8, FALL, [[0, { x: 0, b: 2.5 }], [0.3, { x: px(-10), y: px(-16), rot: -12, b: 1 }], [1, { x: px(-36), y: px(26), rot: -90, gray: 1, b: 0.6 }]]),
  },
};

/* ================================================================== */
/* Spellwright: never quite touches the floor; the book does the work  */
/* ================================================================== */
const SPARK_ACT: Pivot = [0.828, 0.266];
const SPARK_UP = (dur: number) => clip(dur, 'ease-out', [[0, { y: 0, s: 1.7, o: 1 }], [0.3, { y: -2.8, s: 0.6, o: 0 }], [0.7, { y: 0, s: 0, o: 0 }], [1, { y: 0, s: 1, o: 1 }]], { pivot: SPARK_ACT });
const FIRE = clip(0.34, 'ease-out', [[0, { x: 0, s: 1.9, o: 1 }], [0.25, { x: 0.45, s: 0.7, o: 0 }], [0.6, { x: 0, s: 0, o: 0 }], [1, { x: 0, s: 1, o: 1 }]], { pivot: SPARK_ACT });
const BLINK = once(0.5, 'ease-out', [[0, { sx: 0.06, sy: 1.8, o: 0, b: 4 }], [0.3, { sx: 0.06, sy: 1.8, o: 1, b: 4 }], [0.65, { sx: 1.14, sy: 0.9, b: 1.8 }], [1, { s: 1, o: 1, b: 1 }]]);
const flip = (y: number, rot: number, x: number) => move(0.34, 'ease-out', [[0, { s: 1, b: 2.4 }], [0.3, { x, y, rot, s: 1.22, b: 1.5 }], [1, { s: 1 }]]);
const spellwright: HeroRig = {
  parts: [
    { art: 'spellwrightBody', pivot: [0.5, 0.5], stance: {} },
    {
      art: 'spellwrightBook',
      pivot: [0.828, 0.5625],
      stance: {
        // wBookIdle, wBookLead, wBookFlap
        idle: loop(2.1, [[0, { x: 0.02, y: -0.02, rot: -5 }], [0.5, { x: 0.04, y: -0.09, rot: 6 }], [1, { x: 0.02, y: -0.02, rot: -5 }]]),
        moving: loop(0.9, [[0, { x: 0.08, y: -0.04, rot: 12 }], [0.5, { x: 0.1, y: -0.09, rot: 8 }], [1, { x: 0.08, y: -0.04, rot: 12 }]], { scaled: true }),
        cheer: loop(0.36, [[0, { y: -0.3, rot: -16, s: 1.15 }], [0.5, { y: -0.36, rot: 16, s: 1.15 }], [1, { y: -0.3, rot: -16, s: 1.15 }]]),
      },
      // wBookLost
      fallen: once(0.9, 'ease-in', [[0, { x: 0 }], [0.4, { x: 0.1, y: -0.5, rot: 120 }], [1, { x: -0.3, y: -0.64, rot: 300 }]]),
      acts: {
        // wFlip, wFlipB: the book snaps open and throws the spark
        attack: flip(-0.12, -16, 0.03),
        'attack-b': flip(0.05, 15, 0.04),
        // wEmberBook, wFrostBook, wMeteorBook, wTombBook, wWardBook, wStormBook
        ember: move(
          0.6,
          'ease-out',
          [[0, { s: 1 }], [0.2, { x: -0.06, y: -0.2, rot: -28, s: 1.1 }], [0.45, { x: 0.13, y: 0.11, rot: 30, s: 1.35, b: 1.5, glow: 10 }], [0.75, { x: 0.11, y: 0.09, rot: 26, s: 1.3, glow: 6 }], [1, { s: 1 }]],
          '#ff7a3c',
        ),
        frost: move(0.6, 'ease-out', [[0, { s: 1 }], [0.3, { x: -0.2, y: -0.46, rot: -42, s: 1.25, b: 1.4, glow: 10 }], [0.6, { x: 0.15, y: -0.03, rot: 22, s: 1.25, glow: 8 }], [1, { s: 1 }]], '#7fd4ff'),
        meteor: move(0.7, 'ease-out', [[0, { s: 1 }], [0.3, { x: -0.1, y: -0.6, rot: -30, s: 1.3, b: 1.8, glow: 12 }], [0.55, { x: 0.18, y: -0.06, rot: 34, s: 1.3, glow: 8 }], [1, { s: 1 }]], '#ff7a3c'),
        tomb: move(0.7, 'ease-out', [[0, { s: 1 }], [0.25, { x: 0.14, y: -0.08, s: 1.4, b: 1.8, glow: 12 }], [0.6, { x: 0.18, y: -0.06, s: 1.45, glow: 10 }], [1, { s: 1 }]], '#7fd4ff'),
        ward: move(0.7, 'ease-out', [[0, { s: 1 }], [0.2, { x: -0.08, y: -0.4, s: 1.3, b: 1.5, glow: 10 }], [0.8, { x: -0.08, y: -0.4, s: 1.3, b: 1.5, glow: 10 }], [1, { s: 1 }]], '#3fe0c5'),
        storm: move(0.5, 'ease-out', [[0, { s: 1 }], [0.25, { x: -0.04, y: -0.52, rot: -22, s: 1.3, b: 2, glow: 10 }], [0.7, { x: -0.04, y: -0.52, rot: -22, s: 1.3, b: 2, glow: 10 }], [1, { s: 1 }]], '#ffe9a8'),
      },
    },
    {
      art: 'spellwrightSpark',
      pivot: [0.828, 0.391],
      glow: { color: '#3fe0c5', radius: 5 },
      stance: {
        // wOrbit: circling the book, faster on the move, right round her in the cheer
        idle: loop(3.2, [[0, { rot: 0 }], [1, { rot: 360 }]], { ease: 'linear' }),
        moving: loop(0.8, [[0, { rot: 0 }], [1, { rot: 360 }]], { ease: 'linear', scaled: true }),
        cheer: loop(0.8, [[0, { rot: 0 }], [1, { rot: 360 }]], { ease: 'linear', pivot: [0.5, 0.5] }),
      },
      // wSparkOut
      fallen: once(0.5, 'ease-out', [[0, { s: 1, o: 1 }], [0.4, { s: 2.4, o: 1 }], [1, { s: 0, o: 0 }]]),
      acts: { attack: FIRE, 'attack-b': FIRE, meteor: SPARK_UP(0.7), storm: SPARK_UP(0.5) },
    },
  ],
  pivot: [0.5, 1],
  stance: {
    // wHover, wGlide, wRise
    idle: loop(2.8, [[0, { y: -0.03 }], [0.5, { y: -0.09 }], [1, { y: -0.03 }]]),
    moving: loop(0.9, [[0, { y: -0.08, rot: 7 }], [0.5, { y: -0.13, rot: 5 }], [1, { y: -0.08, rot: 7 }]], { scaled: true }),
    cheer: loop(1, [[0, { y: -0.14 }], [0.5, { y: -0.22 }], [1, { y: -0.14 }]]),
  },
  acts: {
    // wRecoil, wEmberBody, wFrostBody, wMeteorBody, wTombBody, wTwirl, wStormBody
    attack: move(0.34, 'ease-out', [[0, { x: 0 }], [0.3, { x: -0.06, rot: -4 }], [1, { x: 0 }]]),
    'attack-b': move(0.34, 'ease-out', [[0, { x: 0 }], [0.3, { x: -0.06, rot: -4 }], [1, { x: 0 }]]),
    ember: move(0.6, 'ease-out', [[0, { x: 0 }], [0.2, { x: -0.05, rot: -6 }], [0.45, { x: 0.09, rot: 8 }], [0.75, { x: 0.07, rot: 6 }], [1, { x: 0 }]]),
    frost: move(0.6, 'ease-out', [[0, { y: 0 }], [0.3, { y: -0.05, rot: -9 }], [0.6, { y: 0, rot: 6 }], [1, { y: 0 }]]),
    meteor: move(0.7, 'ease-out', [[0, { y: 0 }], [0.3, { y: -0.14, rot: -8, sx: 0.97, sy: 1.06 }], [0.55, { x: 0.06, y: -0.06, rot: 7 }], [1, { y: 0 }]]),
    tomb: move(0.7, 'ease-out', [[0, { x: 0 }], [0.25, { x: -0.07, rot: -7 }], [0.6, { x: -0.04, rot: -5 }], [1, { x: 0 }]]),
    ward: move(0.7, 'ease-in-out', [[0, { y: 0, sx: 1 }], [0.25, { y: -0.07, sx: -1 }], [0.5, { y: -0.11, sx: 1 }], [0.75, { y: -0.07, sx: -1 }], [1, { y: 0, sx: 1 }]]),
    storm: move(0.5, 'ease-out', [[0, { s: 1 }], [0.25, { y: -0.12, sx: 0.97, sy: 1.07 }], [0.7, { y: -0.09, s: 1 }], [1, { s: 1 }]]),
  },
  // wHurt: knocked back a long way, the colour knocked out of her, and wScraps of loose pages
  hurt: move(0.46, 'ease-out', [[0, { b: 3, gray: 1, x: 0 }], [0.25, { x: -0.14, rot: -11 }], [0.55, { b: 1, x: -0.1, rot: -7 }], [1, { x: 0 }]]),
  hurtBits: {
    at: [0.7, 0.4],
    size: [7, 9],
    squares: [[0, 0, '#fff3d6'], [-22, -10, '#fff3d6'], [16, -20, '#e9e4f5'], [-8, 14, '#fff3d6'], [26, 8, '#e9e4f5']],
    clip: clip(0.5, 'ease-out', [[0, { o: 1, y: -8, rot: 0, s: 0.6 }], [1, { o: 0, y: 46, rot: 50, s: 1.5 }]], { hold: true }),
  },
  // wTrail: sparks trailing behind her as she glides
  movingBits: {
    at: [0.04, 0.62],
    size: 6,
    squares: [[0, 0, '#9ff7e6'], [-20, -22, '#3fe0c5'], [-38, 12, '#9ff7e6'], [-58, -8, '#3fe0c5'], [-74, 20, '#9ff7e6']],
    clip: loop(0.5, [[0, { o: 1, x: 0 }], [1, { o: 0, x: -26 }]], { ease: 'linear', scaled: true }),
  },
  wrap: {
    'walk-out': WALK_OUT,
    'climb-up': CLIMB_UP,
    // wBlinkA / B: blinks in
    'arrive-a': BLINK,
    'arrive-b': BLINK,
    // wFall: her magic gives out
    fallen: once(0.9, FALL, [[0, { x: 0, b: 2.5 }], [0.3, { y: px(-22), rot: -6, b: 1.4 }], [1, { x: px(34), y: px(30), rot: 82, gray: 1, b: 0.6 }]]),
  },
};

/** Every class's climber. A new class missing here does not compile. */
export const HERO_RIGS: Record<ClassId, HeroRig> = { knight, spellwright };

/** The bulwark shield's guard, held still when the player asks for less motion. */
const GUARD_STILL = still({ x: 0.3, y: -0.06, s: 1.3 });

/**
 * What the climber is doing, kept up to date from the run every frame (see
 * FxLayer): when each move, flinch and change of place started.
 */
export interface HeroLook {
  rig: HeroRig;
  speed: number;
  move: Move;
  moveAt: number;
  /** Seconds the walk or climb takes at this speed (it stretches to the phase). */
  moveFor: number;
  act: string | null;
  actId: number;
  actAt: number | null;
  hurtSeq: number;
  hurtAt: number | null;
  stance: Stance;
  bulwark: boolean;
  ironwill: boolean;
  poisoned: boolean;
  /** When the current stance's loops began (they restart when the stance changes, as CSS animations do). */
  stanceAt: number;
}

export function newHeroLook(rig: HeroRig, now: number): HeroLook {
  return { rig, speed: 1, move: '', moveAt: now, moveFor: 1, act: null, actId: 0, actAt: null, hurtSeq: 0, hurtAt: null, stance: 'idle', bulwark: false, ironwill: false, poisoned: false, stanceAt: now };
}

const POISON = 'rgba(139, 224, 92, 0.9)';
const STEEL = '#dbe4f0';

function drawBody(g: CanvasRenderingContext2D, l: HeroLook, now: number, px: number, still: boolean, rootTint: Tint, edge: string | null) {
  const { rig, speed } = l;
  const size = HERO_BOX.size;
  const fallen = l.move === 'fallen';
  const tint: Tint = { ...rootTint };
  const stanceT = (now - l.stanceAt) / 1000;
  g.save();
  apply(g, run(l.act ? rig.acts[l.act] : undefined, since(l.actAt, now), speed), rig.pivot, size, tint);
  if (!fallen && !still) {
    const s = l.stance === 'idle' && l.ironwill ? rig.stance.ironwill ?? rig.stance.idle : rig.stance[l.stance] ?? rig.stance.idle;
    apply(g, run(s, stanceT, speed), rig.pivot, size, tint);
  }
  // parts in front during a move, or while guarding, draw last
  // (data-act stays on after a move ends, so the part stays in front until the next move)
  const front = (p: HeroPart) => !!p.front && ((l.act !== null && p.front.acts.includes(l.act)) || (p.front.bulwark && l.bulwark));
  const order = [...rig.parts.filter((p) => !front(p)), ...rig.parts.filter(front)];
  for (const part of order) {
    g.save();
    const t = { ...tint };
    let pose = null;
    if (fallen) pose = run(part.fallen, since(l.moveAt, now), 1);
    else if (l.stance === 'cheer' && part.stance.cheer) pose = still ? null : run(part.stance.cheer, stanceT, speed);
    else if (l.bulwark && part.stance.bulwark) pose = run(still ? GUARD_STILL : part.stance.bulwark, stanceT, speed);
    else if (!still) pose = run(part.stance[l.stance] ?? part.stance.idle, stanceT, speed);
    apply(g, pose, part.pivot, size, t);
    const actClip = l.act ? part.acts?.[l.act] : undefined;
    const act = run(actClip, since(l.actAt, now), speed);
    apply(g, act, part.pivot, size, t);
    // a part's own glow shows unless its move sets one of its own
    if (part.glow && !(act && actClip!.tracks.f.length > 0) && t.glow < part.glow.radius) {
      t.glow = part.glow.radius;
      t.glowColor = part.glow.color;
    }
    if (edge) drawPart(g, part.art, size, px, { o: t.o, b: 1, glow: 0, gray: 0 }, edge, null);
    else drawPart(g, part.art, size, px, t, 'plain', null);
    g.restore();
  }
  g.restore();
}

/**
 * Paint the climber. `g` maps one unit to one design pixel of the authored
 * space with its origin at the room's top-left; `px` is device pixels per
 * authored pixel.
 */
export function drawHero(g: CanvasRenderingContext2D, l: HeroLook, now: number, px: number, still: boolean) {
  const { rig, speed } = l;
  const size = HERO_BOX.size;
  const tint: Tint = { o: 1, b: 1, glow: 0, gray: 0 };
  g.save();
  g.translate(HERO_BOX.x, HERO_BOX.y);
  // wrap: the walk and climb stretch to the phase; the rest play as written
  if (l.move) {
    const c = rig.wrap[l.move];
    const timedMove = l.move === 'walk-out' || l.move === 'climb-up';
    apply(g, run(c, since(l.moveAt, now), timedMove ? 1 / l.moveFor : 1), [0.5, 0.5], size, tint);
  }
  // root: the flinch
  apply(g, run(rig.hurt, since(l.hurtAt, now), speed), [0.5, 0.5], size, tint);
  if (l.poisoned && !l.ironwill) {
    tint.glow = Math.max(tint.glow, 10);
    tint.glowColor = tint.glowColor ?? POISON;
  }
  if (l.ironwill) {
    for (const [dx, dy] of EDGE_OFFSETS) {
      g.save();
      g.translate(dx, dy);
      drawBody(g, l, now, px, still, tint, STEEL);
      g.restore();
    }
  }
  drawBody(g, l, now, px, still, tint, null);
  const hurtPose = rig.hurtBits ? run(rig.hurtBits.clip, since(l.hurtAt, now), speed) : null;
  if (rig.hurtBits && hurtPose) drawBits(g, rig.hurtBits, hurtPose, size, tint.o, 'plain');
  if (!still && l.stance === 'moving' && rig.movingBits) {
    const p = run(rig.movingBits.clip, (now - l.stanceAt) / 1000, speed);
    if (p) drawBits(g, rig.movingBits, p, size, tint.o, 'plain');
  }
  if (!still && l.ironwill && rig.ironwillBits) {
    const p = run(rig.ironwillBits.clip, (now - l.stanceAt) / 1000, speed);
    if (p) drawBits(g, rig.ironwillBits, p, size, tint.o, 'plain');
  }
  g.restore();
}

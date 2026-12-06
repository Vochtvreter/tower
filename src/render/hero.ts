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
  /**
   * The arm's motion during a move, about the shoulder (each clip carries that pivot). It is applied
   * before the part's own move, so a held sword is carried on the arm's arc and turns in the hand on top.
   */
  swing?: Partial<Record<string, Clip>>;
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

/*
 * How the climbers move. Every blow is wound up, lands hard and settles:
 *
 *   coil      a short pull back and down, the body squashed (COIL into the next key)
 *   strike    a fast drive into the hit, the body stretched along it (SNAP)
 *   impact    the frame of the hit, held a beat (hit-stop) while the effect lands
 *   recover   back to rest, overshooting a little and settling (SETTLE)
 *
 * Each move's impact falls when its effect in effects.ts lands; the comments
 * give the time in seconds at game speed 1. The parts lag the body a little
 * (their loops are offset), so the idle never moves in lockstep.
 */
/** Ease from rest into a coil. */
const COIL: Ease = [0.45, 0, 0.55, 1];
/** Accelerating into the hit. */
const SNAP: Ease = [0.6, 0, 0.9, 0.45];
/** Out of a held hit, decelerating into place. */
const SETTLE: Ease = [0.22, 0.75, 0.3, 1];

/* ================================================================== */
/* Knight: planted, heavy, everything goes through sword and shield    */
/* ================================================================== */
/** The shield is pulled in as the sword arm drives through, and swings back out after. */
const tuck = (dur: number, hit: number) =>
  move(dur, 'ease-out', [[0, { x: 0 }], [hit * 0.6, { x: 0.02, ease: SNAP }], [hit, { x: -0.06, rot: -4 }], [hit + 0.14, { x: -0.06, rot: -4, ease: SETTLE }], [1, { x: 0 }]]);
/** The knight's sword shoulder, in his box. */
const SHOULDER: Pivot = [0.656, 0.39];
const arm = (dur: number, keys: [number, Key][]) => move(dur, 'ease-out', keys, undefined, SHOULDER);
/**
 * The sword arm, swung from the shoulder; the sword is carried on it and turns in the hand on top
 * (its `acts`). At rest the forearm hangs forward and down; negative raises it.
 */
const SWING: Partial<Record<string, Clip>> = {
  // raised high, then brought down and forward through the hit, and on past it
  attack: arm(0.42, [[0, { rot: 0, ease: COIL }], [0.22, { rot: -108, ease: SNAP }], [0.36, { rot: -24 }], [0.5, { rot: 8, ease: SETTLE }], [0.82, { rot: 2 }], [1, { rot: 0 }]]),
  // low and back, then up and forward
  'attack-b': arm(0.42, [[0, { rot: 0, ease: COIL }], [0.22, { rot: 26, ease: SNAP }], [0.36, { rot: -72 }], [0.5, { rot: -76, ease: SETTLE }], [0.82, { rot: -4 }], [1, { rot: 0 }]]),
  cleave: arm(0.6, [[0, { rot: 0, ease: COIL }], [0.28, { rot: -122, ease: SNAP }], [0.45, { rot: -8 }], [0.6, { rot: 18, ease: SETTLE }], [0.86, { rot: -3 }], [1, { rot: 0 }]]),
  bash: arm(0.52, [[0, { rot: 0, ease: COIL }], [0.2, { rot: -30 }], [0.62, { rot: -28, ease: SETTLE }], [1, { rot: 0 }]]),
  rend: arm(0.52, [[0, { rot: 0, ease: COIL }], [0.16, { rot: -62, ease: SNAP }], [0.32, { rot: -16 }], [0.4, { rot: -16, ease: SNAP }], [0.52, { rot: -70 }], [0.6, { rot: -66, ease: SETTLE }], [0.85, { rot: 2 }], [1, { rot: 0 }]]),
  // thrust straight up, and shaken
  warcry: arm(0.8, [
    [0, { rot: 0, ease: COIL }],
    [0.22, { rot: 10 }],
    [0.36, { rot: -106 }],
    [0.44, { rot: -99 }],
    [0.52, { rot: -108 }],
    [0.6, { rot: -101 }],
    [0.75, { rot: -104 }],
    [1, { rot: 0 }],
  ]),
};
/** The basic strike, both ways: he rears back as the arm goes up, then steps in leaning over the cut. Impact at 0.15s. */
const LUNGE = move(0.42, 'ease-out', [
  [0, { x: 0, ease: COIL }],
  [0.22, { x: -0.06, y: 0.01, rot: -5, sx: 0.98, sy: 1.03, ease: SNAP }],
  [0.36, { x: 0.3, rot: 7, sx: 1.05, sy: 0.95 }],
  [0.5, { x: 0.29, rot: 7, sx: 1.03, sy: 0.97, ease: SETTLE }],
  [0.82, { x: -0.012, rot: -1 }],
  [1, { x: 0 }],
]);
const knight: HeroRig = {
  parts: [
    { art: 'knightBody', pivot: [0.5, 0.5], stance: {} },
    // the sword arm swings from the shoulder; the sword rides on it (`swing`)
    { art: 'knightArm', pivot: SHOULDER, stance: {}, swing: SWING },
    {
      art: 'knightShield',
      pivot: [0.219, 0.531],
      stance: {
        // rides the breath a beat behind it
        idle: loop(2.8, [[0, { y: 0, rot: 0 }], [0.5, { y: 0.022, rot: -1.5 }], [1, { y: 0, rot: 0 }]], { delay: -0.45 }),
        moving: loop(0.46, [[0, { y: 0.03, rot: 2 }], [0.25, { y: -0.02, rot: -1 }], [0.5, { y: 0.03, rot: 2 }], [0.75, { y: -0.02, rot: -1 }], [1, { y: 0.03, rot: 2 }]], { scaled: true, ease: 'ease-out' }),
        bulwark: loop(1.1, [[0, { x: 0.3, y: -0.06, s: 1.3 }], [0.5, { x: 0.32, y: -0.07, s: 1.36 }], [1, { x: 0.3, y: -0.06, s: 1.3 }]]),
        cheer: loop(0.5, [[0, { y: 0, rot: 0 }], [0.5, { y: 0.03, rot: -4 }], [1, { y: 0, rot: 0 }]]),
      },
      // dropped as he goes over, and it skids
      fallen: once(0.8, 'ease-out', [[0, { x: 0 }], [0.55, { x: -0.05, y: 0.34, rot: 76 }], [0.75, { x: -0.07, y: 0.31, rot: 66 }], [1, { x: -0.08, y: 0.34, rot: 70 }]]),
      acts: {
        attack: tuck(0.42, 0.36),
        'attack-b': tuck(0.42, 0.36),
        cleave: tuck(0.6, 0.45),
        rend: tuck(0.52, 0.34),
        // driven out ahead of him, squashed flat on the hit, then lowered. Impact at 0.22s.
        bash: move(0.52, 'ease-out', [
          [0, { s: 1, ease: COIL }],
          [0.2, { x: 0.1, y: 0.01, s: 1.12, ease: SNAP }],
          [0.42, { x: 0.6, y: -0.08, sx: 1.5, sy: 1.68, b: 2.2 }],
          [0.5, { x: 0.54, y: -0.07, sx: 1.56, sy: 1.42, b: 1.4 }],
          [0.64, { x: 0.52, y: -0.06, s: 1.46, ease: SETTLE }],
          [1, { s: 1 }],
        ]),
        warcry: move(0.8, 'ease-out', [[0, { x: 0, ease: COIL }], [0.22, { x: -0.04, y: 0.05, rot: -4 }], [0.36, { x: -0.09, y: 0.03, rot: -10 }], [0.75, { x: -0.09, y: 0.04, rot: -9 }], [1, { x: 0 }]]),
        bulwark: move(0.44, 'ease-out', [[0, { b: 2.6, s: 1.16 }], [0.35, { s: 0.96 }], [0.6, { s: 1.02 }], [1, { s: 1 }]]),
        block: move(0.4, 'ease-out', [[0, { x: 0.3, y: -0.06, s: 1.5, b: 2.8 }], [0.16, { x: 0.27, y: -0.05, sx: 1.38, sy: 1.26, b: 1.6 }], [0.4, { x: 0.3, y: -0.06, s: 1.32, b: 1.2, ease: SETTLE }], [1, { s: 1 }]]),
      },
      front: { acts: ['bash', 'block'], bulwark: true },
    },
    {
      art: 'knightSword',
      pivot: [0.797, 0.531],
      stance: {
        // the tip drifts on its own, a little behind the breath
        idle: loop(2.8, [[0, { rot: -3 }], [0.5, { rot: 4, y: -0.006 }], [1, { rot: -3 }]], { delay: -1.1 }),
        moving: loop(0.46, [[0, { rot: -26 }], [0.25, { rot: -36 }], [0.5, { rot: -26 }], [0.75, { rot: -36 }], [1, { rot: -26 }]], { scaled: true, ease: 'ease-out' }),
        cheer: loop(0.5, [[0, { y: -0.14, rot: -12 }], [0.5, { y: -0.3, rot: -2 }], [1, { y: -0.14, rot: -12 }]]),
      },
      // sent spinning, and it bounces once
      fallen: once(0.8, 'ease-out', [[0, { x: 0 }], [0.45, { x: -0.1, y: -0.7, rot: -260 }], [0.8, { x: -0.42, y: -0.3, rot: -455 }], [0.9, { x: -0.45, y: -0.37, rot: -462 }], [1, { x: -0.46, y: -0.34, rot: -470 }]]),
      acts: {
        // In the hand, on top of the arm's swing: cocked up and back over the helm on the wind-up, snapped
        // through the hit (the blade reads as the arm's angle plus this), carried past it.
        attack: move(0.42, 'ease-out', [
          [0, { rot: -6, ease: COIL }],
          [0.22, { rot: 36, ease: SNAP }],
          [0.3, { b: 1 }],
          [0.36, { rot: 124, b: 1.8 }],
          [0.5, { rot: 112, b: 1.2, ease: SETTLE }],
          [0.82, { rot: -4 }],
          [1, { rot: 0 }],
        ]),
        // the backhand: the blade starts low and forward and rises through the hit
        'attack-b': move(0.42, 'ease-out', [
          [0, { rot: 10, ease: COIL }],
          [0.22, { rot: 120, ease: SNAP }],
          [0.3, { b: 1 }],
          [0.36, { rot: 26, b: 1.8 }],
          [0.5, { rot: 40, b: 1.2, ease: SETTLE }],
          [0.82, { rot: 4 }],
          [1, { rot: 0 }],
        ]),
        // a wide glowing sweep: wound right back, carried round past the hit. Impact at 0.27s.
        cleave: move(
          0.6,
          'ease-out',
          [
            [0, { rot: 0, s: 1, ease: COIL }],
            [0.28, { rot: 30, s: 1.16, b: 1.4, glow: 6, ease: SNAP }],
            [0.45, { rot: 172, s: 1.46, b: 2.3, glow: 14 }],
            [0.6, { rot: 160, s: 1.32, b: 1.5, glow: 7, ease: SETTLE }],
            [0.86, { rot: -6, s: 1, glow: 2 }],
            [1, { rot: 0, s: 1 }],
          ],
          '#ffc94a',
        ),
        bash: move(0.52, 'ease-out', [[0, { rot: 0, ease: COIL }], [0.2, { rot: -48 }], [0.62, { rot: -44, ease: SETTLE }], [1, { rot: 0 }]]),
        // two fast cuts, down and back up, each held for a beat. Hits at 0.17s and 0.27s.
        rend: move(
          0.52,
          'ease-out',
          [
            [0, { rot: 0, ease: COIL }],
            [0.16, { rot: -20, ease: SNAP }],
            [0.32, { rot: 133, b: 1.6, glow: 7 }],
            [0.4, { rot: 125, b: 1.2, glow: 5, ease: SNAP }],
            [0.52, { rot: 26, b: 1.6, glow: 7 }],
            [0.6, { rot: 29, b: 1.2, glow: 4, ease: SETTLE }],
            [0.85, { rot: 6 }],
            [1, { rot: 0 }],
          ],
          '#ff5d6c',
        ),
        // held up, point to the sky
        warcry: move(0.8, 'ease-out', [[0, { rot: 0, ease: COIL }], [0.22, { rot: 0 }], [0.36, { rot: 40 }], [0.75, { rot: 40 }], [1, { rot: 0 }]]),
      },
      swing: SWING,
    },
  ],
  pivot: [0.5, 1],
  stance: {
    // breathing in lifts the chest; faster while Iron Will holds
    idle: loop(2.8, [[0, { s: 1 }], [0.45, { sx: 1.014, sy: 1.032 }], [0.6, { sx: 1.012, sy: 1.03 }], [1, { s: 1 }]]),
    ironwill: loop(1.3, [[0, { s: 1 }], [0.5, { sx: 1.016, sy: 1.036 }], [1, { s: 1 }]]),
    // a heavy march: each footfall lands with a little squash
    moving: loop(
      0.46,
      [[0, { y: 0, rot: -3, sx: 1.03, sy: 0.97 }], [0.25, { y: -0.06, rot: 0, sx: 0.99, sy: 1.02 }], [0.5, { y: 0, rot: 3, sx: 1.03, sy: 0.97 }], [0.75, { y: -0.06, rot: 0, sx: 0.99, sy: 1.02 }], [1, { y: 0, rot: -3, sx: 1.03, sy: 0.97 }]],
      { scaled: true, ease: 'ease-out' },
    ),
    cheer: loop(0.5, [[0, { y: 0, sx: 1.04, sy: 0.95 }], [0.5, { y: -0.1, sx: 0.98, sy: 1.04 }], [1, { y: 0, sx: 1.04, sy: 0.95 }]]),
  },
  acts: {
    attack: LUNGE,
    'attack-b': LUNGE,
    // a deep coil and a turning lunge that carries him well forward. Impact at 0.27s.
    cleave: move(0.6, 'ease-out', [
      [0, { x: 0, ease: COIL }],
      [0.28, { x: -0.12, y: 0.015, rot: -9, sx: 1.06, sy: 0.92, ease: SNAP }],
      [0.45, { x: 0.45, rot: 8, sx: 1.06, sy: 0.96 }],
      [0.6, { x: 0.43, rot: 6, sx: 1.03, sy: 0.98, ease: SETTLE }],
      [0.86, { x: -0.015, rot: -2 }],
      [1, { x: 0 }],
    ]),
    // he gathers himself behind the shield, charges, and the hit stops him dead. Impact at 0.22s.
    bash: move(0.52, 'ease-out', [
      [0, { s: 1, ease: COIL }],
      [0.2, { x: -0.1, y: 0.01, rot: -4, sx: 1.07, sy: 0.91, ease: SNAP }],
      [0.42, { x: 0.75, rot: 4, sx: 1.05, sy: 0.96 }],
      [0.5, { x: 0.69, rot: 1, sx: 0.97, sy: 1.03 }],
      [0.64, { x: 0.67, s: 1, ease: SETTLE }],
      [1, { s: 1 }],
    ]),
    // two cuts on two short hops
    rend: move(0.52, 'ease-out', [
      [0, { s: 1, ease: COIL }],
      [0.16, { x: -0.06, y: 0.01, sx: 1.05, sy: 0.93, ease: SNAP }],
      [0.32, { x: 0.3, rot: 4, sx: 1.03, sy: 0.97 }],
      [0.4, { x: 0.28, rot: 3, sx: 1.02, sy: 0.98, ease: SNAP }],
      [0.52, { x: 0.38, rot: -3, sx: 1.03, sy: 0.97 }],
      [0.6, { x: 0.36, rot: -2, s: 1, ease: SETTLE }],
      [1, { s: 1 }],
    ]),
    // he sinks, then rears up and roars, shaking with it
    warcry: move(0.8, 'ease-out', [
      [0, { s: 1, ease: COIL }],
      [0.22, { x: -0.04, y: 0.01, sx: 1.06, sy: 0.92, rot: -4 }],
      [0.36, { x: 0.03, sx: 1.05, sy: 1.1, rot: 3, b: 1.35 }],
      [0.44, { x: 0.045, sx: 1.05, sy: 1.09, rot: 3.6 }],
      [0.52, { x: 0.02, sx: 1.05, sy: 1.1, rot: 2.4 }],
      [0.6, { x: 0.04, sx: 1.05, sy: 1.09, rot: 3.2, b: 1.15 }],
      [0.75, { x: 0.02, sx: 1.04, sy: 1.06, rot: 2 }],
      [1, { s: 1 }],
    ]),
    bulwark: move(0.44, 'ease-out', [[0, { s: 1 }], [0.3, { y: 0.008, sx: 1.06, sy: 0.92 }], [0.6, { sx: 0.99, sy: 1.02 }], [1, { s: 1 }]]),
    // braced: the blow shoves him back a step, and he plants again
    block: move(0.4, 'ease-out', [[0, { x: 0 }], [0.16, { x: -0.09, sx: 1.04, sy: 0.95 }], [0.45, { x: -0.07, s: 1, ease: SETTLE }], [1, { x: 0 }]]),
    // down on one knee, then up with the green light
    secondwind: move(
      0.9,
      'ease-out',
      [[0, { s: 1, ease: COIL }], [0.2, { y: 0.02, sx: 1.08, sy: 0.88 }], [0.48, { y: -0.11, sx: 0.95, sy: 1.1, b: 1.6, glow: 14 }], [0.66, { y: -0.04, sx: 1.02, sy: 0.99, b: 1.2, glow: 8 }], [1, { s: 1 }]],
      '#8be05c',
    ),
  },
  // a short, hard shudder, the steel flashing, and sparks off it
  hurt: move(0.34, 'ease-out', [[0, { b: 2.8, x: -0.06, rot: -3, sx: 1.04, sy: 0.95 }], [0.22, { x: 0.03, rot: 1, s: 1 }], [0.46, { b: 1.2, x: -0.015 }], [0.7, { b: 1, x: 0.006 }], [1, { x: 0 }]]),
  hurtBits: {
    at: [0.22, 0.46],
    size: 6,
    squares: [[0, 0, '#ffffff'], [-18, -14, '#ffe9a8'], [14, -22, '#ffffff'], [-24, 12, '#ffe9a8'], [20, 16, '#ffffff']],
    clip: clip(0.3, 'ease-out', [[0, { o: 1, s: 0.4 }], [1, { o: 0, s: 2.1 }]], { hold: true }),
  },
  // glints round him while Iron Will holds
  ironwillBits: {
    at: [0.5, 0.4],
    size: 6,
    squares: [[0, 0, '#eef3fa'], [-76, -34, '#eef3fa'], [70, -52, '#dbe4f0'], [-64, 44, '#dbe4f0'], [80, 30, '#eef3fa']],
    clip: loop(1.1, [[0, { o: 0, s: 0.7 }], [0.5, { o: 1, s: 1 }], [1, { o: 0, s: 0.7 }]]),
  },
  wrap: {
    'walk-out': WALK_OUT,
    'climb-up': CLIMB_UP,
    // strides in and plants his feet: the last step lands with weight
    'arrive-a': once(0.55, EASE_OUT, [[0, { x: px(-180), o: 0 }], [0.5, { x: px(12), y: 0, sx: 1.06, sy: 0.92, o: 1 }], [0.72, { x: px(4), sx: 0.98, sy: 1.03 }], [1, { x: 0, o: 1 }]]),
    'arrive-b': once(0.55, EASE_OUT, [[0, { x: px(-180), o: 0 }], [0.5, { x: px(12), y: 0, sx: 1.06, sy: 0.92, o: 1 }], [0.72, { x: px(4), sx: 0.98, sy: 1.03 }], [1, { x: 0, o: 1 }]]),
    // over backwards in a clatter, with one bounce
    fallen: once(0.8, FALL, [
      [0, { x: 0, b: 2.5 }],
      [0.3, { x: px(-10), y: px(-16), rot: -12, b: 1 }],
      [0.78, { x: px(-34), y: px(26), rot: -90, gray: 1, b: 0.6 }],
      [0.88, { x: px(-35), y: px(20), rot: -86 }],
      [1, { x: px(-36), y: px(26), rot: -90, gray: 1, b: 0.6 }],
    ]),
  },
};

/* ================================================================== */
/* Spellwright: never quite touches the floor; the book does the work  */
/* ================================================================== */
const SPARK_ACT: Pivot = [0.828, 0.266];
const SPARK_UP = (dur: number) => clip(dur, 'ease-out', [[0, { y: 0, s: 1.7, o: 1 }], [0.3, { y: -2.8, s: 0.6, o: 0 }], [0.7, { y: 0, s: 0, o: 0 }], [1, { y: 0, s: 1, o: 1 }]], { pivot: SPARK_ACT });
const FIRE = clip(0.38, 'ease-out', [[0, { x: 0, s: 2, o: 1 }], [0.22, { x: 0.45, s: 0.7, o: 0 }], [0.55, { x: 0, s: 0, o: 0 }], [0.8, { x: 0, s: 1.25, o: 1 }], [1, { x: 0, s: 1, o: 1 }]], { pivot: SPARK_ACT });
const BLINK = once(0.5, 'ease-out', [[0, { sx: 0.06, sy: 1.8, o: 0, b: 4 }], [0.3, { sx: 0.06, sy: 1.8, o: 1, b: 4 }], [0.6, { sx: 1.16, sy: 0.88, b: 1.8 }], [0.8, { sx: 0.97, sy: 1.04, b: 1.2 }], [1, { s: 1, o: 1, b: 1 }]]);
/** The book snaps open at once (the bolt leaves with it), overshoots and settles back. */
const flip = (y: number, rot: number, x: number) =>
  move(0.38, 'ease-out', [[0, { x: x * 0.4, s: 1.1, b: 2.6 }], [0.26, { x, y, rot, s: 1.24, b: 1.5, ease: SETTLE }], [0.62, { x: -x * 0.3, y: -y * 0.2, rot: -rot * 0.25, s: 0.96 }], [1, { s: 1 }]]);
/** The body as the bolt leaves: thrown back by it, and settling. */
const RECOIL = move(0.38, 'ease-out', [[0, { x: 0.03, rot: 2, skew: -2 }], [0.25, { x: -0.07, rot: -5, skew: 2.5, sx: 0.98, sy: 1.02, ease: SETTLE }], [0.62, { x: 0.01, rot: 1, skew: -0.5 }], [1, { x: 0 }]]);
/** A cast thrown forward: the book drawn up and back, flung out on the release, settling with an overshoot. */
const cast = (dur: number, draw: Key, release: Key, color: string, at = [0.22, 0.46]) =>
  move(
    dur,
    'ease-out',
    [
      [0, { s: 1, ease: COIL }],
      [at[0], { ...draw, ease: SNAP }],
      [at[1], release],
      [at[1] + 0.2, { ...release, x: (release.x ?? 0) * 0.85, y: (release.y ?? 0) * 0.85, rot: (release.rot ?? 0) * 0.85, s: 1.25, b: 1.2, glow: 6, ease: SETTLE }],
      [0.9, { rot: -(release.rot ?? 0) * 0.1, s: 0.98 }],
      [1, { s: 1 }],
    ],
    color,
  );
const spellwright: HeroRig = {
  parts: [
    { art: 'spellwrightBody', pivot: [0.5, 0.5], stance: {} },
    {
      art: 'spellwrightBook',
      pivot: [0.828, 0.5625],
      stance: {
        // floats a little behind her hover, as if on a current
        idle: loop(2.8, [[0, { x: 0.02, y: -0.02, rot: -5 }], [0.5, { x: 0.04, y: -0.09, rot: 6 }], [1, { x: 0.02, y: -0.02, rot: -5 }]], { delay: -0.6 }),
        moving: loop(0.9, [[0, { x: 0.08, y: -0.04, rot: 12 }], [0.5, { x: 0.1, y: -0.09, rot: 8 }], [1, { x: 0.08, y: -0.04, rot: 12 }]], { scaled: true }),
        cheer: loop(0.36, [[0, { y: -0.3, rot: -16, s: 1.15 }], [0.5, { y: -0.36, rot: 16, s: 1.15 }], [1, { y: -0.3, rot: -16, s: 1.15 }]]),
      },
      // tumbles away, pages flapping
      fallen: once(0.9, 'ease-in', [[0, { x: 0 }], [0.4, { x: 0.1, y: -0.5, rot: 120 }], [0.8, { x: -0.24, y: -0.6, rot: 250, sx: 0.7 }], [1, { x: -0.3, y: -0.64, rot: 300 }]]),
      acts: {
        attack: flip(-0.12, -16, 0.03),
        'attack-b': flip(0.05, 15, 0.04),
        // drawn up and back, then thrust out low; the rune is already turning
        ember: cast(0.6, { x: -0.07, y: -0.22, rot: -30, s: 1.12, b: 1.2, glow: 4 }, { x: 0.14, y: 0.12, rot: 32, s: 1.38, b: 1.7, glow: 12 }, '#ff7a3c'),
        // lifted high, the shards called down from it. Lands at 0.26s.
        frost: cast(0.6, { x: -0.21, y: -0.48, rot: -44, s: 1.28, b: 1.5, glow: 10 }, { x: 0.16, y: -0.03, rot: 24, s: 1.28, b: 1.6, glow: 10 }, '#7fd4ff', [0.3, 0.44]),
        // raised right over her head, then brought down with the stone. Impact at 0.32s.
        meteor: cast(0.7, { x: -0.1, y: -0.64, rot: -32, s: 1.32, b: 1.9, glow: 12 }, { x: 0.19, y: -0.05, rot: 36, s: 1.32, b: 1.7, glow: 10 }, '#ff7a3c', [0.3, 0.46]),
        tomb: move(
          0.7,
          'ease-out',
          [[0, { s: 1, ease: COIL }], [0.14, { x: -0.03, y: 0.02, s: 0.92 }], [0.3, { x: 0.15, y: -0.08, s: 1.46, b: 1.9, glow: 12 }], [0.62, { x: 0.18, y: -0.06, s: 1.44, glow: 10, ease: SETTLE }], [0.86, { s: 0.97 }], [1, { s: 1 }]],
          '#7fd4ff',
        ),
        ward: move(
          0.7,
          'ease-out',
          [[0, { s: 1 }], [0.2, { x: -0.08, y: -0.42, s: 1.34, b: 1.6, glow: 10 }], [0.3, { x: -0.08, y: -0.4, s: 1.28, b: 1.5, glow: 10 }], [0.8, { x: -0.08, y: -0.4, s: 1.3, b: 1.5, glow: 10, ease: SETTLE }], [1, { s: 1 }]],
          '#3fe0c5',
        ),
        storm: move(
          0.5,
          'ease-out',
          [[0, { s: 1, ease: COIL }], [0.2, { x: -0.04, y: -0.56, rot: -24, s: 1.34, b: 2.2, glow: 12 }], [0.3, { x: -0.04, y: -0.5, rot: -20, s: 1.28, b: 1.8, glow: 10 }], [0.7, { x: -0.04, y: -0.52, rot: -22, s: 1.3, b: 2, glow: 10, ease: SETTLE }], [1, { s: 1 }]],
          '#ffe9a8',
        ),
      },
    },
    {
      art: 'spellwrightSpark',
      pivot: [0.828, 0.391],
      glow: { color: '#3fe0c5', radius: 5 },
      stance: {
        // circling the book, faster on the move, right round her in the cheer
        idle: loop(3.2, [[0, { rot: 0 }], [1, { rot: 360 }]], { ease: 'linear' }),
        moving: loop(0.8, [[0, { rot: 0 }], [1, { rot: 360 }]], { ease: 'linear', scaled: true }),
        cheer: loop(0.8, [[0, { rot: 0 }], [1, { rot: 360 }]], { ease: 'linear', pivot: [0.5, 0.5] }),
      },
      fallen: once(0.5, 'ease-out', [[0, { s: 1, o: 1 }], [0.4, { s: 2.4, o: 1 }], [1, { s: 0, o: 0 }]]),
      acts: { attack: FIRE, 'attack-b': FIRE, meteor: SPARK_UP(0.7), storm: SPARK_UP(0.5) },
    },
  ],
  pivot: [0.5, 1],
  stance: {
    // a slow hover, the robe swaying against it
    idle: loop(2.8, [[0, { y: -0.03, skew: 1.2 }], [0.5, { y: -0.09, skew: -1.2 }], [1, { y: -0.03, skew: 1.2 }]]),
    // gliding, leaning into it, the hem trailing
    moving: loop(0.9, [[0, { y: -0.08, rot: 7, skew: 3 }], [0.5, { y: -0.13, rot: 5, skew: 1.5 }], [1, { y: -0.08, rot: 7, skew: 3 }]], { scaled: true }),
    cheer: loop(1, [[0, { y: -0.14, skew: 1 }], [0.5, { y: -0.22, skew: -1 }], [1, { y: -0.14, skew: 1 }]]),
  },
  acts: {
    attack: RECOIL,
    'attack-b': RECOIL,
    // she leans back as the book draws up, and into it as it flings out
    ember: move(0.6, 'ease-out', [
      [0, { x: 0, ease: COIL }],
      [0.22, { x: -0.06, y: 0.01, rot: -7, skew: 3, sx: 0.98, sy: 1.03, ease: SNAP }],
      [0.46, { x: 0.1, rot: 9, skew: -4, sx: 1.03, sy: 0.97 }],
      [0.66, { x: 0.08, rot: 6, skew: -2, ease: SETTLE }],
      [1, { x: 0 }],
    ]),
    frost: move(0.6, 'ease-out', [
      [0, { y: 0, ease: COIL }],
      [0.3, { y: -0.06, rot: -10, skew: 3, sx: 0.97, sy: 1.05, ease: SNAP }],
      [0.44, { y: 0.01, rot: 7, skew: -3, sx: 1.03, sy: 0.97 }],
      [0.64, { y: 0, rot: 5, skew: -1, ease: SETTLE }],
      [1, { y: 0 }],
    ]),
    // she rises tall with the book, then drops with the stone
    meteor: move(0.7, 'ease-out', [
      [0, { y: 0, ease: COIL }],
      [0.3, { y: -0.16, rot: -8, skew: 2, sx: 0.95, sy: 1.08, ease: SNAP }],
      [0.46, { x: 0.07, y: -0.03, rot: 8, skew: -3, sx: 1.05, sy: 0.94 }],
      [0.64, { x: 0.05, y: -0.05, rot: 5, s: 1, ease: SETTLE }],
      [1, { y: 0 }],
    ]),
    tomb: move(0.7, 'ease-out', [[0, { x: 0, ease: COIL }], [0.14, { x: 0.02, sx: 1.03, sy: 0.96 }], [0.3, { x: -0.08, rot: -8, skew: 3 }], [0.62, { x: -0.05, rot: -5, skew: 2, ease: SETTLE }], [1, { x: 0 }]]),
    // a full turn on the spot
    ward: move(0.7, 'ease-in-out', [[0, { y: 0, sx: 1 }], [0.25, { y: -0.07, sx: -1 }], [0.5, { y: -0.12, sx: 1 }], [0.75, { y: -0.07, sx: -1 }], [1, { y: 0, sx: 1 }]]),
    // stretched up toward the sky as the bolt comes down
    storm: move(0.5, 'ease-out', [[0, { s: 1, ease: COIL }], [0.2, { y: -0.13, sx: 0.95, sy: 1.1 }], [0.3, { y: -0.1, sx: 1.02, sy: 0.99 }], [0.7, { y: -0.09, s: 1, ease: SETTLE }], [1, { s: 1 }]]),
  },
  // knocked back a long way, the colour knocked out of her, and scraps of loose pages
  hurt: move(0.48, 'ease-out', [[0, { b: 3, gray: 1, x: 0, sx: 0.96, sy: 1.04 }], [0.22, { x: -0.15, rot: -12, skew: 4 }], [0.5, { b: 1, x: -0.09, rot: -6, skew: 1.5 }], [0.78, { x: 0.01, rot: 1 }], [1, { x: 0 }]]),
  hurtBits: {
    at: [0.7, 0.4],
    size: [7, 9],
    squares: [[0, 0, '#fff3d6'], [-22, -10, '#fff3d6'], [16, -20, '#e9e4f5'], [-8, 14, '#fff3d6'], [26, 8, '#e9e4f5']],
    clip: clip(0.5, 'ease-out', [[0, { o: 1, y: -8, rot: 0, s: 0.6 }], [1, { o: 0, y: 46, rot: 50, s: 1.5 }]], { hold: true }),
  },
  // sparks trailing behind her as she glides
  movingBits: {
    at: [0.04, 0.62],
    size: 6,
    squares: [[0, 0, '#9ff7e6'], [-20, -22, '#3fe0c5'], [-38, 12, '#9ff7e6'], [-58, -8, '#3fe0c5'], [-74, 20, '#9ff7e6']],
    clip: loop(0.5, [[0, { o: 1, x: 0 }], [1, { o: 0, x: -26 }]], { ease: 'linear', scaled: true }),
  },
  wrap: {
    'walk-out': WALK_OUT,
    'climb-up': CLIMB_UP,
    // blinks in, and settles
    'arrive-a': BLINK,
    'arrive-b': BLINK,
    // her magic gives out: she hangs a moment, then drops
    fallen: once(0.9, FALL, [[0, { x: 0, b: 2.5 }], [0.3, { y: px(-24), rot: -6, b: 1.4 }], [0.4, { y: px(-22), rot: -4 }], [1, { x: px(34), y: px(30), rot: 82, gray: 1, b: 0.6 }]]),
  },
};

/* ================================================================== */
/* Clown: rubbery, bouncy, never quite in control of the props         */
/* ================================================================== */
/** The clown's throwing shoulder, in its box. */
const CLOWN_SHOULDER: Pivot = [0.625, 0.484];
const clownArm = (dur: number, keys: [number, Key][]) => move(dur, 'ease-out', keys, undefined, CLOWN_SHOULDER);
/** The throwing arm, swung from the shoulder; the mallet rides on it. Negative raises it. */
const CLOWN_SWING: Partial<Record<string, Clip>> = {
  // a big overhead bonk
  attack: clownArm(0.42, [[0, { rot: 0, ease: COIL }], [0.22, { rot: -120, ease: SNAP }], [0.36, { rot: 10 }], [0.5, { rot: 4, ease: SETTLE }], [1, { rot: 0 }]]),
  // a sideways golf swing, low to high
  'attack-b': clownArm(0.42, [[0, { rot: 0, ease: COIL }], [0.22, { rot: 40, ease: SNAP }], [0.36, { rot: -84 }], [0.5, { rot: -80, ease: SETTLE }], [1, { rot: 0 }]]),
  // wound right back behind the head, then flung forward and down: the pie leaves at 0.22s
  custard: clownArm(0.55, [[0, { rot: 0, ease: COIL }], [0.3, { rot: -150, ease: SNAP }], [0.42, { rot: -40 }], [0.56, { rot: -30, ease: SETTLE }], [1, { rot: 0 }]]),
  // an underarm toss, bowling the peel along the floor
  peel: clownArm(0.5, [[0, { rot: 0, ease: COIL }], [0.3, { rot: 60, ease: SNAP }], [0.46, { rot: -50 }], [0.6, { rot: -44, ease: SETTLE }], [1, { rot: 0 }]]),
  // pointed straight at the enemy, shaking with the squirt
  seltzer: clownArm(0.7, [[0, { rot: 0, ease: COIL }], [0.18, { rot: -70 }], [0.3, { rot: -64 }], [0.42, { rot: -72 }], [0.54, { rot: -65 }], [0.7, { rot: -70 }], [1, { rot: 0 }]]),
  // swept out wide with the bow
  bow: clownArm(0.9, [[0, { rot: 0 }], [0.3, { rot: -110 }], [0.6, { rot: 40 }], [0.8, { rot: 30 }], [1, { rot: 0 }]]),
  cushion: clownArm(0.5, [[0, { rot: 0, ease: COIL }], [0.25, { rot: -60 }], [0.45, { rot: 50 }], [0.7, { rot: 40, ease: SETTLE }], [1, { rot: 0 }]]),
  block: clownArm(0.5, [[0, { rot: 0 }], [0.2, { rot: -150 }], [0.6, { rot: -140 }], [1, { rot: 0 }]]),
  cannon: clownArm(0.9, [[0, { rot: 0 }], [0.15, { rot: -170 }], [0.5, { rot: -170 }], [0.7, { rot: -40 }], [1, { rot: 0 }]]),
};
/** The bonk: a hop forward on the wind-up, landing squashed on the hit. Impact at 0.15s. */
const BONK = move(0.42, 'ease-out', [
  [0, { x: 0, ease: COIL }],
  [0.22, { x: 0.02, y: -0.08, rot: -6, sx: 0.92, sy: 1.1, ease: SNAP }],
  [0.36, { x: 0.32, y: 0, rot: 8, sx: 1.16, sy: 0.86 }],
  [0.5, { x: 0.3, rot: 6, sx: 0.96, sy: 1.05, ease: SETTLE }],
  [0.82, { x: -0.01, rot: -1 }],
  [1, { x: 0 }],
]);
/** The mallet as it lands: squashed flat on the hit and springing back, as rubber does. */
const SQUEAK = (dur: number, hit: number, rot: number) =>
  move(dur, 'ease-out', [[0, { rot: 0 }], [hit * 0.6, { rot: rot * 0.3 }], [hit, { rot, sx: 1.35, sy: 0.65, b: 1.4 }], [hit + 0.1, { rot, sx: 0.85, sy: 1.2 }], [hit + 0.22, { rot: rot * 0.8, s: 1, ease: SETTLE }], [1, { rot: 0 }]]);
/** The hat: hops off the head with a fright and drops back on. */
const HAT_HOP = (dur: number, lift: number, at = 0.2) =>
  move(dur, 'ease-out', [[0, { y: 0 }], [at, { y: -lift, rot: -18 }], [at + 0.25, { y: -lift * 0.6, rot: 12 }], [Math.min(0.95, at + 0.5), { y: 0.01, rot: -4, sx: 1.1, sy: 0.9 }], [1, { y: 0, rot: 0 }]]);
/** Props that leave the hand during a move (the mallet, while a pie or a peel is in it). */
const PUT_AWAY = (dur: number) => move(dur, 'linear', [[0, { o: 1 }], [0.06, { o: 0 }], [0.86, { o: 0 }], [1, { o: 1 }]]);
const clown: HeroRig = {
  parts: [
    { art: 'clownBody', pivot: [0.5, 0.5], stance: {} },
    {
      art: 'clownHat',
      pivot: [0.484, 0.14],
      stance: {
        // bobbing a beat behind the bounce, as if on a spring
        idle: loop(1.6, [[0, { y: 0, rot: -3 }], [0.5, { y: -0.03, rot: 4 }], [1, { y: 0, rot: -3 }]], { delay: -0.3 }),
        moving: loop(0.5, [[0, { y: 0, rot: -8 }], [0.25, { y: -0.07, rot: 4 }], [0.5, { y: 0, rot: 8 }], [0.75, { y: -0.07, rot: -4 }], [1, { y: 0, rot: -8 }]], { scaled: true }),
        // doffed and waved
        cheer: loop(0.6, [[0, { x: 0.1, y: -0.22, rot: -24 }], [0.5, { x: 0.14, y: -0.3, rot: 16 }], [1, { x: 0.1, y: -0.22, rot: -24 }]]),
      },
      // knocked off, it rolls away on its brim
      fallen: once(0.9, 'ease-out', [[0, { x: 0 }], [0.35, { x: -0.2, y: -0.5, rot: -200 }], [0.7, { x: -0.5, y: 0.7, rot: -340 }], [0.85, { x: -0.56, y: 0.62, rot: -350 }], [1, { x: -0.6, y: 0.7, rot: -360 }]]),
      acts: {
        attack: HAT_HOP(0.42, 0.06, 0.36),
        'attack-b': HAT_HOP(0.42, 0.06, 0.36),
        custard: HAT_HOP(0.55, 0.08, 0.42),
        // lifted off and swept low with the bow, then popped back on
        bow: move(0.9, 'ease-in-out', [[0, { x: 0, y: 0 }], [0.3, { x: 0.18, y: -0.2, rot: -30 }], [0.6, { x: 0.36, y: 0.28, rot: 60 }], [0.82, { x: 0.3, y: 0.2, rot: 50 }], [1, { x: 0, y: 0, rot: 0 }]]),
        // flies straight up with the fright and lands a moment after the clown does
        block: HAT_HOP(0.5, 0.42, 0.25),
        cannon: move(0.9, 'ease-out', [[0, { y: 0 }], [0.15, { y: 0.02 }], [0.32, { y: -0.6, rot: -90 }], [0.6, { y: -0.3, rot: -260 }], [0.86, { y: 0.01, rot: -360, sx: 1.1, sy: 0.9 }], [1, { y: 0, rot: -360 }]]),
        clowncar: HAT_HOP(0.9, 0.35, 0.6),
      },
    },
    // the throwing arm swings from the shoulder; the mallet rides on it (`swing`)
    { art: 'clownArm', pivot: CLOWN_SHOULDER, stance: {}, swing: CLOWN_SWING },
    {
      art: 'clownMallet',
      pivot: [0.797, 0.64],
      stance: {
        idle: loop(1.6, [[0, { rot: -4 }], [0.5, { rot: 5 }], [1, { rot: -4 }]], { delay: -0.6 }),
        // shouldered for the walk
        moving: loop(0.5, [[0, { rot: -40 }], [0.25, { rot: -48 }], [0.5, { rot: -40 }], [0.75, { rot: -48 }], [1, { rot: -40 }]], { scaled: true }),
        cheer: loop(0.6, [[0, { y: -0.12, rot: -20 }], [0.5, { y: -0.26, rot: 20 }], [1, { y: -0.12, rot: -20 }]]),
      },
      // flung away, it bounces with a squeak
      fallen: once(0.9, 'ease-out', [[0, { x: 0 }], [0.4, { x: 0.2, y: -0.6, rot: 240 }], [0.7, { x: 0.36, y: 0.32, rot: 420, sx: 1.3, sy: 0.7 }], [0.82, { x: 0.38, y: 0.2, rot: 440 }], [1, { x: 0.4, y: 0.3, rot: 450 }]]),
      acts: {
        attack: SQUEAK(0.42, 0.36, 30),
        'attack-b': SQUEAK(0.42, 0.36, -20),
        custard: PUT_AWAY(0.55),
        peel: PUT_AWAY(0.5),
        seltzer: PUT_AWAY(0.7),
        cushion: PUT_AWAY(0.5),
        cannon: PUT_AWAY(0.9),
        bow: move(0.9, 'ease-in-out', [[0, { rot: 0 }], [0.5, { rot: 30 }], [1, { rot: 0 }]]),
      },
      swing: CLOWN_SWING,
      front: { acts: ['attack', 'attack-b'], bulwark: false },
    },
  ],
  pivot: [0.5, 1],
  stance: {
    // rocking on its heels, never still
    idle: loop(1.6, [[0, { s: 1, rot: 0 }], [0.25, { sx: 1.04, sy: 0.95, rot: -2 }], [0.5, { y: -0.02, sx: 0.97, sy: 1.05, rot: 0 }], [0.75, { sx: 1.04, sy: 0.95, rot: 2 }], [1, { s: 1, rot: 0 }]]),
    // a waddle on enormous shoes, a hop on every step
    moving: loop(
      0.5,
      [[0, { y: 0, rot: -8, sx: 1.06, sy: 0.94 }], [0.25, { y: -0.09, rot: 0, sx: 0.96, sy: 1.05 }], [0.5, { y: 0, rot: 8, sx: 1.06, sy: 0.94 }], [0.75, { y: -0.09, rot: 0, sx: 0.96, sy: 1.05 }], [1, { y: 0, rot: -8, sx: 1.06, sy: 0.94 }]],
      { scaled: true, ease: 'ease-out' },
    ),
    // jumping for joy, clicking its heels
    cheer: loop(0.6, [[0, { y: 0, sx: 1.1, sy: 0.88 }], [0.4, { y: -0.2, sx: 0.94, sy: 1.08, rot: -6 }], [0.6, { y: -0.2, sx: 0.94, sy: 1.08, rot: 6 }], [1, { y: 0, sx: 1.1, sy: 0.88 }]]),
  },
  acts: {
    attack: BONK,
    'attack-b': BONK,
    // leans right back for the wind-up, and over onto its toes as the pie goes. Release at 0.22s.
    custard: move(0.55, 'ease-out', [
      [0, { x: 0, ease: COIL }],
      [0.3, { x: -0.08, rot: -12, sx: 0.95, sy: 1.06, ease: SNAP }],
      [0.42, { x: 0.12, rot: 10, sx: 1.08, sy: 0.93 }],
      [0.6, { x: 0.09, rot: 6, ease: SETTLE }],
      [1, { x: 0 }],
    ]),
    // bends low for the toss, like a bowler
    peel: move(0.5, 'ease-out', [[0, { s: 1, ease: COIL }], [0.3, { x: -0.04, rot: 14, sx: 1.08, sy: 0.88 }], [0.46, { x: 0.08, rot: 18, sx: 1.06, sy: 0.9 }], [0.75, { x: 0.04, rot: 6, ease: SETTLE }], [1, { s: 1 }]]),
    // braced against the bottle's kick, shaking with it
    seltzer: move(0.7, 'ease-out', [[0, { x: 0 }], [0.18, { x: -0.04, rot: -4 }], [0.3, { x: -0.07, rot: -6, sx: 1.03, sy: 0.97 }], [0.42, { x: -0.05, rot: -3 }], [0.54, { x: -0.08, rot: -6 }], [0.7, { x: -0.06, rot: -4 }], [1, { x: 0 }]]),
    // a deep, slow bow from the waist, and up again
    bow: move(0.9, 'ease-in-out', [[0, { rot: 0 }], [0.3, { rot: 4, y: -0.02 }], [0.6, { rot: 34, y: 0.02, sx: 1.04, sy: 0.94 }], [0.82, { rot: 30 }], [1, { rot: 0 }]]),
    // squats and slaps the cushion down in front
    cushion: move(0.5, 'ease-out', [[0, { s: 1, ease: COIL }], [0.25, { y: -0.04, sx: 0.95, sy: 1.06 }], [0.45, { x: 0.08, rot: 12, sx: 1.12, sy: 0.84 }], [0.7, { x: 0.05, rot: 8, ease: SETTLE }], [1, { s: 1 }]]),
    // the jump of fright: straight up, legs out, and a wobbly landing
    block: move(0.5, 'ease-out', [[0, { s: 1 }], [0.12, { sx: 1.12, sy: 0.85 }], [0.35, { y: -0.42, sx: 0.88, sy: 1.16, rot: -8 }], [0.62, { y: 0, sx: 1.16, sy: 0.84 }], [0.8, { sx: 0.96, sy: 1.04, rot: 3 }], [1, { s: 1 }]]),
    // squashed into the cannon, fired across the room spinning, and walks back dizzy. Impact at 0.33s.
    cannon: move(0.9, 'ease-out', [
      [0, { s: 1, ease: COIL }],
      [0.15, { y: 0.02, sx: 1.2, sy: 0.7 }],
      [0.2, { x: 0.3, y: -0.3, sx: 0.8, sy: 1.25, rot: 90, ease: 'linear' }],
      [0.36, { x: 2.5, y: -0.22, s: 1, rot: 400 }],
      [0.42, { x: 2.3, y: 0, sx: 1.25, sy: 0.75, rot: 360 }],
      [0.6, { x: 1.4, y: -0.1, rot: 360 }],
      [0.78, { x: 0.4, y: 0, rot: 365 }],
      [1, { x: 0, rot: 360 }],
    ]),
    // tumbles out of the tiny car's door, stretched, and finds its feet
    clowncar: move(0.9, 'ease-out', [[0, { o: 0, s: 0.3 }], [0.45, { o: 0, x: -0.2, s: 0.3 }], [0.55, { o: 1, x: -0.1, y: -0.35, sx: 0.8, sy: 1.3, rot: 20 }], [0.75, { x: 0, y: 0, sx: 1.18, sy: 0.82 }], [0.88, { sx: 0.96, sy: 1.04 }], [1, { s: 1 }]]),
  },
  // rubber: squashed flat, then jiggling back into shape, and confetti flies
  hurt: move(0.48, 'ease-out', [[0, { b: 2.6, x: -0.08, sx: 1.25, sy: 0.75 }], [0.2, { x: -0.04, sx: 0.85, sy: 1.18 }], [0.4, { sx: 1.08, sy: 0.94 }], [0.6, { sx: 0.97, sy: 1.03, b: 1 }], [1, { s: 1, x: 0 }]]),
  hurtBits: {
    at: [0.5, 0.45],
    size: 6,
    squares: [[0, 0, '#ff6fb5'], [-20, -16, '#ffd23f'], [18, -22, '#3fe0c5'], [-26, 10, '#3f5fbf'], [22, 14, '#ff6fb5'], [4, -30, '#ffd23f']],
    clip: clip(0.5, 'ease-out', [[0, { o: 1, s: 0.4, rot: 0 }], [1, { o: 0, s: 2.2, rot: 40, y: 20 }]], { hold: true }),
  },
  wrap: {
    'walk-out': WALK_OUT,
    'climb-up': CLIMB_UP,
    // cartwheels in
    'arrive-a': once(0.6, EASE_OUT, [[0, { x: px(-180), rot: -360, o: 0 }], [0.2, { o: 1 }], [0.7, { x: px(10), rot: 0, sx: 1.12, sy: 0.88 }], [0.85, { x: px(2), sx: 0.96, sy: 1.04 }], [1, { x: 0, o: 1 }]]),
    // three hops in
    'arrive-b': once(0.6, EASE_OUT, [[0, { x: px(-180), o: 0 }], [0.18, { x: px(-120), y: px(-30), o: 1 }], [0.33, { x: px(-70), y: 0 }], [0.5, { x: px(-30), y: px(-24) }], [0.66, { x: 0, y: 0, sx: 1.1, sy: 0.9 }], [0.85, { sx: 0.97, sy: 1.03 }], [1, { x: 0, o: 1 }]]),
    // slips on its own peel: feet fly up, flat on its back, one bounce
    fallen: once(0.9, FALL, [
      [0, { x: 0, b: 2.5 }],
      [0.25, { x: px(6), y: px(-40), rot: -40, b: 1.2 }],
      [0.6, { x: px(-30), y: px(30), rot: -90, gray: 1, b: 0.6 }],
      [0.72, { x: px(-32), y: px(16), rot: -84 }],
      [0.84, { x: px(-34), y: px(30), rot: -92 }],
      [1, { x: px(-34), y: px(30), rot: -90, gray: 1, b: 0.6 }],
    ]),
  },
};

/** Every class's climber. A new class missing here does not compile. */
export const HERO_RIGS: Record<ClassId, HeroRig> = { knight, spellwright, clown };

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
    apply(g, run(l.act ? part.swing?.[l.act] : undefined, since(l.actAt, now), speed), part.pivot, size, t);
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

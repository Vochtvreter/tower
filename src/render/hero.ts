/**
 * The climbers' rigs (`HERO_RIGS`): stance loops, a clip for every move, walking and
 * falling, and drawing a climber.
 */

import { clip, still } from './anim';
import type { Clip, Ease, Key, Pivot } from './anim';
import type { ClassId, Piece } from '../game/types';
import { lookGlow, lookPart } from '../ui/lantern';
import { apply, drawBits, drawEdge, drawPart, edgeBase, run, since } from './figure';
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
  /** A drop-shadow the part always has, unless a move sets its own; without a colour, only in a look that has a glow of its own. */
  glow?: { color?: string; radius: number };
  stance: Partial<Record<Stance | 'bulwark', Slot>>;
  /** While fallen (instead of any stance). */
  fallen?: Clip;
  acts?: Partial<Record<string, Clip>>;
  /** Its own part in the flinch, on top of the whole body's: the clown's head goes round on his neck. */
  hurt?: Clip;
  /**
   * The arm's motion during a move, about the shoulder (each clip carries that pivot). It is applied
   * before the part's own move, so a held sword is carried on the arm's arc and turns in the hand on top.
   */
  swing?: Partial<Record<string, Clip>>;
  /** Drawn in front of the others during these moves, or while guarding (`z-index: 2`). */
  front?: { acts: string[]; bulwark: boolean };
  /** Moves (or 'fallen') the part does not follow the body or the arm through: the clown's hat hangs in the air as he drops out from under it. */
  loose?: string[];
}

/** Something the climber has only while it makes one move: the pie in the clown's hand, and the peel. */
export interface HeroProp {
  /** The move, named as in `acts`. */
  on: string;
  /** Its sprite (ART), its size as a share of the climber's box, and where its middle is before anything moves it. */
  art: string;
  size: number;
  at: Pivot;
  /** Its own motion about `at`; it shows only while the clip does. */
  clip: Clip;
  /** Carried on the arm, as a part's `swing`. */
  swing?: Clip;
}

export interface HeroRig {
  parts: HeroPart[];
  /** What it holds in front of it during one move. */
  props?: HeroProp[];
  /** Pivot of the whole-body layers (.hs-all, .hs-idle). */
  pivot: Pivot;
  stance: Partial<Record<Stance | 'ironwill', Clip>>;
  acts: Partial<Record<string, Clip>>;
  hurt: Clip;
  hurtBits?: Bits;
  /** Little squares while standing about (the toot of the clown's horn), while walking (the spellwright's trail) and while Iron Will holds. */
  idleBits?: Bits;
  movingBits?: Bits;
  ironwillBits?: Bits;
  /** The walk and climb run for the phase's duration: their clips are 1s long and stretched to fit. */
  wrap: Record<Exclude<Move, ''>, Clip>;
}

const loop = (dur: number, keys: [number, Key][], opts: { scaled?: boolean; ease?: Ease; delay?: number; pivot?: Pivot } = {}) =>
  clip(dur, opts.ease ?? 'ease-in-out', keys, { loop: true, scaled: opts.scaled ?? false, delay: opts.delay, pivot: opts.pivot });
const move = (dur: number, ease: Ease, keys: [number, Key][], glowColor?: string, pivot?: Pivot) => clip(dur, ease, keys, { glowColor, pivot });
const once = (dur: number, ease: Ease, keys: [number, Key][]) => clip(dur, ease, keys, { hold: true, scaled: false });
/** Coming into a room: at the game speed, since the fight starts as the climber arrives and must not be fought by a streak of light at 4x. */
const arrive = (dur: number, ease: Ease, keys: [number, Key][]) => clip(dur, ease, keys, { hold: true });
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
      fallen: once(0.8, 'ease-out', [[0, { x: 0 }], [0.55, { x: 0.22, y: 0.34, rot: 166 }], [0.75, { x: 0.23, y: 0.31, rot: 156 }], [1, { x: 0.2, y: 0.34, rot: 160 }]]),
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
      fallen: once(0.8, 'ease-out', [[0, { x: 0 }], [0.45, { x: -0.1, y: -0.7, rot: -260 }], [0.8, { x: -0.42, y: -0.3, rot: -345 }], [0.9, { x: -0.45, y: -0.37, rot: -352 }], [1, { x: -0.46, y: -0.34, rot: -360 }]]),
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
    'arrive-a': arrive(0.55, EASE_OUT, [[0, { x: px(-180), o: 0 }], [0.5, { x: px(12), y: 0, sx: 1.06, sy: 0.92, o: 1 }], [0.72, { x: px(4), sx: 0.98, sy: 1.03 }], [1, { x: 0, o: 1 }]]),
    'arrive-b': arrive(0.55, EASE_OUT, [[0, { x: px(-180), o: 0 }], [0.5, { x: px(12), y: 0, sx: 1.06, sy: 0.92, o: 1 }], [0.72, { x: px(4), sx: 0.98, sy: 1.03 }], [1, { x: 0, o: 1 }]]),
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
/** She blinks in: a bright sliver that is already her shape, widening into her (never a bare streak of light, which read as no climber at all). */
const BLINK = arrive(0.5, 'ease-out', [[0, { sx: 0.3, sy: 1.45, o: 0.6, b: 3.5 }], [0.15, { sx: 0.3, sy: 1.45, o: 1, b: 3.5 }], [0.5, { sx: 1.14, sy: 0.9, b: 1.8 }], [0.75, { sx: 0.97, sy: 1.04, b: 1.2 }], [1, { s: 1, o: 1, b: 1 }]]);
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
    // the grimoire hangs at her hip and goes where she goes
    { art: 'spellwrightTome', pivot: [0.5, 0.5], stance: {} },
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
      fallen: once(0.9, 'ease-in', [[0, { x: 0 }], [0.4, { x: 0.1, y: -0.5, rot: 120 }], [0.8, { x: -0.08, y: -0.6, rot: 250, sx: 0.7 }], [1, { x: -0.12, y: -0.64, rot: 300 }]]),
      acts: {
        attack: flip(-0.12, -16, 0.03),
        'attack-b': flip(0.05, 15, 0.04),
        // Her book is lifted no higher than about 0.3 of her box on any move: higher, it rose over her plate's health
        // number, as the canvas draws over the plate (Blood Moon round 1, Ada).
        // drawn up and back, then thrust out low; the rune is already turning
        ember: cast(0.6, { x: -0.07, y: -0.22, rot: -30, s: 1.12, b: 1.2, glow: 4 }, { x: 0.14, y: 0.12, rot: 32, s: 1.38, b: 1.7, glow: 12 }, '#ff7a3c'),
        // lifted, the shards called down from it. Lands at 0.26s.
        frost: cast(0.6, { x: -0.21, y: -0.3, rot: -44, s: 1.28, b: 1.5, glow: 10 }, { x: 0.16, y: -0.03, rot: 24, s: 1.28, b: 1.6, glow: 10 }, '#7fd4ff', [0.3, 0.44]),
        // raised, then brought down with the stone. Impact at 0.32s.
        meteor: cast(0.7, { x: -0.1, y: -0.3, rot: -32, s: 1.32, b: 1.9, glow: 12 }, { x: 0.19, y: -0.05, rot: 36, s: 1.32, b: 1.7, glow: 10 }, '#ff7a3c', [0.3, 0.46]),
        tomb: move(
          0.7,
          'ease-out',
          [[0, { s: 1, ease: COIL }], [0.14, { x: -0.03, y: 0.02, s: 0.92 }], [0.3, { x: 0.15, y: -0.08, s: 1.46, b: 1.9, glow: 12 }], [0.62, { x: 0.18, y: -0.06, s: 1.44, glow: 10, ease: SETTLE }], [0.86, { s: 0.97 }], [1, { s: 1 }]],
          '#7fd4ff',
        ),
        ward: move(
          0.7,
          'ease-out',
          [[0, { s: 1 }], [0.2, { x: -0.08, y: -0.3, s: 1.34, b: 1.6, glow: 10 }], [0.3, { x: -0.08, y: -0.28, s: 1.28, b: 1.5, glow: 10 }], [0.8, { x: -0.08, y: -0.28, s: 1.3, b: 1.5, glow: 10, ease: SETTLE }], [1, { s: 1 }]],
          '#3fe0c5',
        ),
        storm: move(
          0.5,
          'ease-out',
          [[0, { s: 1, ease: COIL }], [0.2, { x: -0.04, y: -0.3, rot: -24, s: 1.34, b: 2.2, glow: 12 }], [0.3, { x: -0.04, y: -0.27, rot: -20, s: 1.28, b: 1.8, glow: 10 }], [0.7, { x: -0.04, y: -0.28, rot: -22, s: 1.3, b: 2, glow: 10, ease: SETTLE }], [1, { s: 1 }]],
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
/* Demon Hunter: light on his feet, the crossbow kicks, the Cross burns */
/* ================================================================== */
/** The crossbow's kick as a bolt leaves (`up` raises the aim): snapped back, and settled. Bolt away at 0.03s. */
const kick = (up: number, dur = 0.36) =>
  move(dur, 'ease-out', [[0, { x: -0.06, rot: -10 + up, b: 1.8 }], [0.3, { x: 0.01, rot: up * 0.3, b: 1.1, ease: SETTLE }], [1, { x: 0, rot: 0, b: 1 }]]);
/** Five bolts in quick succession, each a kick. */
const VOLLEY_KICKS = move(0.8, 'ease-out', [
  [0, { x: -0.05, rot: -8, b: 1.8 }],
  [0.12, { x: 0, rot: -2 }],
  [0.2, { x: -0.05, rot: -10, b: 1.8 }],
  [0.32, { x: 0, rot: -2 }],
  [0.4, { x: -0.05, rot: -6, b: 1.8 }],
  [0.52, { x: 0, rot: 0 }],
  [0.6, { x: -0.05, rot: -12, b: 1.8 }],
  [0.72, { x: 0, rot: -2 }],
  [0.8, { x: -0.05, rot: -8, b: 1.8 }],
  [1, { x: 0, rot: 0, b: 1, ease: SETTLE }],
]);
/** The bow held steady while the string is drawn right back, then the one bolt and a hard kick. Bolt away at 0.5s. */
const HEARTSEEK = move(
  0.9,
  'ease-out',
  [[0, { x: 0, ease: COIL }], [0.5, { x: -0.08, rot: -2, b: 1.6, glow: 8, ease: SNAP }], [0.56, { x: -0.16, rot: -18, b: 2.4, glow: 12 }], [0.75, { x: -0.04, rot: -4, b: 1.2, glow: 4, ease: SETTLE }], [1, { x: 0, rot: 0 }]],
  '#ff3446',
);
/** The Cross, held up and burning white-gold. */
const crossUp = (dur: number, peak: Key, color = '#ffe9a8') =>
  move(dur, 'ease-out', [[0, { s: 1, ease: COIL }], [0.25, { ...peak, ease: SNAP }], [0.7, { ...peak, ease: SETTLE }], [1, { s: 1 }]], color);
const hunter: HeroRig = {
  parts: [
    { art: 'hunterBody', pivot: [0.5, 0.5], stance: {} },
    {
      art: 'hunterCross',
      pivot: [0.25, 0.42],
      glow: { color: '#ffe9a8', radius: 3 },
      stance: {
        // held up before him, swaying a little with his breath
        idle: loop(2.6, [[0, { y: 0, rot: -2 }], [0.5, { y: -0.02, rot: 3 }], [1, { y: 0, rot: -2 }]], { delay: -0.5 }),
        moving: loop(0.42, [[0, { y: 0.02, rot: 4 }], [0.5, { y: -0.02, rot: -3 }], [1, { y: 0.02, rot: 4 }]], { scaled: true }),
        cheer: loop(0.5, [[0, { y: -0.18, rot: -6, s: 1.1 }], [0.5, { y: -0.26, rot: 6, s: 1.15 }], [1, { y: -0.18, rot: -6, s: 1.1 }]]),
      },
      // knocked out of his hand, end over end
      fallen: once(0.8, 'ease-out', [[0, { x: 0 }], [0.45, { x: -0.14, y: -0.5, rot: -200 }], [0.85, { x: 0.41, y: 0.8, rot: -330 }], [1, { x: 0.435, y: 0.89, rot: -350 }]]),
      acts: {
        // the blessed bolt: the Cross flares as the bolt leaves
        hallowed: move(0.5, 'ease-out', [[0, { s: 1.2, b: 2.6, glow: 12 }], [0.4, { s: 1.05, b: 1.4, glow: 6, ease: SETTLE }], [1, { s: 1, b: 1 }]], '#ffe9a8'),
        // thrust out at the enemy in a blinding flash. Flash at 0.2s.
        flash: move(0.6, 'ease-out', [[0, { x: 0, ease: COIL }], [0.3, { x: 0.5, y: -0.06, s: 1.5, b: 3, glow: 16, ease: SNAP }], [0.6, { x: 0.45, s: 1.4, b: 1.8, glow: 10, ease: SETTLE }], [1, { x: 0, s: 1 }]], '#ffffff'),
        // raised high over his head as the ground is hallowed
        ground: crossUp(0.8, { x: 0.12, y: -0.36, s: 1.35, b: 2.2, glow: 14 }),
        // pressed to his chest in prayer
        beads: crossUp(0.9, { x: 0.18, y: 0.06, s: 1.15, b: 1.8, glow: 10 }, '#8be05c'),
      },
      front: { acts: ['flash', 'beads'], bulwark: false },
    },
    {
      art: 'hunterArm',
      pivot: [0.64, 0.39],
      stance: {},
      acts: { attack: kick(0), 'attack-b': kick(-6), hallowed: kick(0, 0.5), pin: kick(4, 0.5), volley: VOLLEY_KICKS, heartseeker: HEARTSEEK },
    },
    {
      art: 'hunterBow',
      pivot: [0.69, 0.42],
      stance: {
        idle: loop(2.6, [[0, { rot: 0 }], [0.5, { rot: -3, y: -0.006 }], [1, { rot: 0 }]], { delay: -1 }),
        moving: loop(0.42, [[0, { rot: -14 }], [0.5, { rot: -20 }], [1, { rot: -14 }]], { scaled: true }),
        cheer: loop(0.5, [[0, { y: -0.1, rot: -30 }], [0.5, { y: -0.2, rot: -40 }], [1, { y: -0.1, rot: -30 }]]),
      },
      // flung away, and it skids
      fallen: once(0.8, 'ease-out', [[0, { x: 0 }], [0.5, { x: 0.12, y: -0.4, rot: 160 }], [0.85, { x: 0, y: -0.46, rot: 260 }], [1, { x: -0.01, y: -0.51, rot: 270 }]]),
      acts: {
        attack: kick(0),
        'attack-b': kick(-6),
        hallowed: move(0.5, 'ease-out', [[0, { x: -0.06, rot: -10, b: 2.4, glow: 10 }], [0.3, { x: 0.01, b: 1.3, glow: 4, ease: SETTLE }], [1, { x: 0, rot: 0, b: 1 }]], '#ffe9a8'),
        // aimed low, at the legs, and loosed
        pin: move(0.5, 'ease-out', [[0, { rot: 0, ease: COIL }], [0.2, { rot: 14, ease: SNAP }], [0.28, { x: -0.06, rot: 6, b: 1.8 }], [0.6, { x: 0, rot: 4, ease: SETTLE }], [1, { rot: 0 }]]),
        volley: VOLLEY_KICKS,
        heartseeker: HEARTSEEK,
      },
    },
  ],
  pivot: [0.5, 1],
  stance: {
    // a light, ready breath, the coat stirring
    idle: loop(2.6, [[0, { s: 1, skew: 0.6 }], [0.5, { sx: 1.01, sy: 1.025, skew: -0.6 }], [1, { s: 1, skew: 0.6 }]]),
    // a quick, light stride
    moving: loop(0.42, [[0, { y: 0, rot: -2, skew: 2 }], [0.25, { y: -0.05, rot: 0, skew: 1 }], [0.5, { y: 0, rot: 2, skew: 2 }], [0.75, { y: -0.05, rot: 0, skew: 1 }], [1, { y: 0, rot: -2, skew: 2 }]], { scaled: true, ease: 'ease-out' }),
    cheer: loop(0.5, [[0, { y: 0, sx: 1.03, sy: 0.96 }], [0.5, { y: -0.12, sx: 0.98, sy: 1.04 }], [1, { y: 0, sx: 1.03, sy: 0.96 }]]),
  },
  acts: {
    // the shot rocks him back on his heels
    attack: move(0.36, 'ease-out', [[0, { x: -0.04, rot: -2, skew: 1.5 }], [0.3, { x: 0.005, rot: 0.5, ease: SETTLE }], [1, { x: 0 }]]),
    'attack-b': move(0.36, 'ease-out', [[0, { x: -0.04, rot: -3, skew: 1.5 }], [0.3, { x: 0.005, ease: SETTLE }], [1, { x: 0 }]]),
    hallowed: move(0.5, 'ease-out', [[0, { x: -0.06, rot: -3, skew: 2, b: 1.3 }], [0.35, { x: 0.01, b: 1, ease: SETTLE }], [1, { x: 0 }]]),
    // a step in, crouched to aim low
    pin: move(0.5, 'ease-out', [[0, { s: 1, ease: COIL }], [0.2, { x: 0.08, y: 0.02, sx: 1.04, sy: 0.93, ease: SNAP }], [0.3, { x: 0.04, sx: 1.03, sy: 0.95 }], [0.7, { x: 0.02, s: 1, ease: SETTLE }], [1, { x: 0 }]]),
    // leaning in behind the Cross
    flash: move(0.6, 'ease-out', [[0, { x: 0, ease: COIL }], [0.3, { x: 0.1, rot: 4, skew: -2, b: 1.4 }], [0.6, { x: 0.06, rot: 2, ease: SETTLE }], [1, { x: 0 }]], '#ffffff'),
    // he sinks to one knee, and the light rises round him
    ground: move(0.8, 'ease-out', [[0, { s: 1, ease: COIL }], [0.25, { y: 0.02, sx: 1.06, sy: 0.9 }], [0.7, { y: 0.02, sx: 1.05, sy: 0.92, b: 1.4, glow: 10, ease: SETTLE }], [1, { s: 1 }]], '#ffe9a8'),
    volley: move(0.8, 'ease-out', [[0, { x: -0.03, rot: -1, skew: 1 }], [0.2, { x: -0.05, rot: -2 }], [0.4, { x: -0.06, rot: -2 }], [0.6, { x: -0.07, rot: -3 }], [0.8, { x: -0.08, rot: -3 }], [1, { x: 0, rot: 0, ease: SETTLE }]]),
    // braced and still for the long draw, then thrown back by the shot
    heartseeker: move(0.9, 'ease-out', [[0, { s: 1, ease: COIL }], [0.5, { y: 0.01, sx: 1.04, sy: 0.95, ease: SNAP }], [0.56, { x: -0.12, rot: -5, skew: 3, b: 1.3 }], [0.8, { x: -0.03, rot: -1, ease: SETTLE }], [1, { x: 0 }]]),
    // head bowed in prayer, and the green light comes
    beads: move(0.9, 'ease-out', [[0, { s: 1, ease: COIL }], [0.25, { y: 0.015, sx: 1.04, sy: 0.94 }], [0.55, { y: -0.04, sx: 0.98, sy: 1.04, b: 1.5, glow: 12 }], [1, { s: 1 }]], '#8be05c'),
  },
  // jolted back, the coat snapping, and a few red drops
  hurt: move(0.36, 'ease-out', [[0, { b: 2.6, x: -0.08, rot: -5, skew: 3, sx: 0.97, sy: 1.03 }], [0.25, { x: 0.02, rot: 1, skew: -1 }], [0.55, { b: 1.1, x: -0.01 }], [1, { x: 0 }]]),
  hurtBits: {
    at: [0.5, 0.42],
    size: 6,
    squares: [[0, 0, '#ff3446'], [-18, -12, '#a01428'], [16, -20, '#ff3446'], [-22, 14, '#a01428'], [20, 12, '#ff6a5a']],
    clip: clip(0.32, 'ease-out', [[0, { o: 1, s: 0.4 }], [1, { o: 0, s: 2, y: 14 }]], { hold: true }),
  },
  wrap: {
    'walk-out': WALK_OUT,
    'climb-up': CLIMB_UP,
    // he darts in low and comes up ready
    'arrive-a': arrive(0.5, EASE_OUT, [[0, { x: px(-180), y: px(6), o: 0 }], [0.45, { x: px(10), y: px(4), sx: 1.05, sy: 0.92, o: 1 }], [0.7, { x: px(2), sx: 0.98, sy: 1.03 }], [1, { x: 0, y: 0, o: 1 }]]),
    'arrive-b': arrive(0.5, EASE_OUT, [[0, { x: px(-180), y: px(6), o: 0 }], [0.45, { x: px(10), y: px(4), sx: 1.05, sy: 0.92, o: 1 }], [0.7, { x: px(2), sx: 0.98, sy: 1.03 }], [1, { x: 0, y: 0, o: 1 }]]),
    // spun round by the blow, and down on his face
    fallen: once(0.8, FALL, [[0, { x: 0, b: 2.5 }], [0.3, { x: px(-12), y: px(-18), rot: 14, b: 1 }], [0.78, { x: px(-30), y: px(26), rot: 90, gray: 1, b: 0.6 }], [0.88, { x: px(-31), y: px(21), rot: 86 }], [1, { x: px(-32), y: px(26), rot: 90, gray: 1, b: 0.6 }]]),
  },
};

/* ================================================================== */
/* Clown: rubbery, bouncy, and never quite in control of his props      */
/* ================================================================== */
/** In his box: his front shoulder, the hand on the mallet's handle, the hand that holds the horn, the middle of the hat's brim, his neck, and his own middle, which he tumbles about. */
const CLOWN_SHOULDER: Pivot = [0.625, 0.53];
const CLOWN_HAND: Pivot = [0.83, 0.67];
const CLOWN_HORN: Pivot = [0.14, 0.45];
const CLOWN_BRIM: Pivot = [0.484, 0.14];
const CLOWN_NECK: Pivot = [0.484, 0.48];
const CLOWN_MIDDLE: Pivot = [0.5, 0.56];
const clownArm = (dur: number, keys: [number, Key][]) => move(dur, 'ease-out', keys, undefined, CLOWN_SHOULDER);
/** Leaning by `rot` degrees on shoes this long lifts him on to their tips (or their heels, leaning back): the key with that lift in it. */
const lean = (rot: number, k: Key = {}): Key => ({ ...k, rot, y: (k.y ?? 0) - 0.3 * (k.sx ?? 1) * Math.sin((Math.abs(rot) * Math.PI) / 180) });
/** His front arm, swung from the shoulder; the mallet, or whatever he holds instead, rides on it. Negative raises it. */
const CLOWN_SWING: Partial<Record<string, Clip>> = {
  // a big overhead bonk
  attack: clownArm(0.42, [[0, { rot: 0, ease: COIL }], [0.22, { rot: -96, ease: SNAP }], [0.36, { rot: -14 }], [0.5, { rot: -26, ease: SETTLE }], [0.84, { rot: 3 }], [1, { rot: 0 }]]),
  // a golf swing, low to high
  'attack-b': clownArm(0.42, [[0, { rot: 10, ease: COIL }], [0.22, { rot: 44, ease: SNAP }], [0.36, { rot: -18 }], [0.5, { rot: -52, ease: SETTLE }], [0.84, { rot: 4 }], [1, { rot: 0 }]]),
  // the pie is pulled out from behind him and held up by his ear, then flung: it leaves the hand at 0.2s
  custard: clownArm(0.55, [[0, { rot: 60, ease: COIL }], [0.26, { rot: -88, ease: SNAP }], [0.38, { rot: -12 }], [0.52, { rot: 28 }], [0.7, { rot: 20, ease: SETTLE }], [1, { rot: 0 }]]),
  // underarm, as at skittles
  peel: clownArm(0.5, [[0, { rot: 10, ease: COIL }], [0.18, { rot: 86, ease: SNAP }], [0.32, { rot: -8 }], [0.46, { rot: -66 }], [0.64, { rot: -58, ease: SETTLE }], [1, { rot: 0 }]]),
  // the mallet let hang while the flower does the work
  seltzer: clownArm(0.7, [[0, { rot: 0, ease: COIL }], [0.16, { rot: 34 }], [0.7, { rot: 30, ease: SETTLE }], [1, { rot: 0 }]]),
  // up to the brim of his hat, and swept over and out with it
  bow: clownArm(0.9, [[0, { rot: 0 }], [0.16, { rot: -108, ease: 'ease-in-out' }], [0.37, { rot: -34 }], [0.6, { rot: -28, ease: 'ease-in-out' }], [0.8, { rot: -108 }], [0.88, { rot: -108 }], [1, { rot: 0 }]]),
  // thrown up as he goes over, and flung wide as he lands it
  pratfall: clownArm(0.62, [[0, { rot: 0 }], [0.12, { rot: -70 }], [0.3, { rot: -140 }], [0.5, { rot: -110 }], [0.68, { rot: -44 }], [0.88, { rot: -48, ease: SETTLE }], [1, { rot: 0 }]]),
  cannon: clownArm(0.9, [[0, { rot: 0 }], [0.06, { rot: -40 }], [0.13, { rot: -110 }], [0.3, { rot: -120 }], [0.42, { rot: -40 }], [0.56, { rot: 0 }], [1, { rot: 0 }]]),
  cushion: clownArm(0.55, [[0, { rot: 0 }], [0.26, { rot: 8 }], [0.46, { rot: -20 }], [0.64, { rot: -16 }], [0.82, { rot: 10, ease: SETTLE }], [1, { rot: 0 }]]),
  clowncar: clownArm(0.9, [[0, { rot: 0 }], [0.4, { rot: -110 }], [0.58, { rot: -36 }], [0.66, { rot: -62 }], [0.74, { rot: -36 }], [0.84, { rot: -54, ease: SETTLE }], [1, { rot: 0 }]]),
};
/**
 * The mallet's head is rubber: squashed flat on the hit (turned to `rot` in the hand, from `cock`), and wobbling back.
 * `grip` is how much shorter than usual he holds it, so that a low swing clears the floor.
 */
const SQUEAK = (cock: number, rot: number, after: number, grip = 0) =>
  move(
    0.42,
    'ease-out',
    [
      [0, { rot: 0, ease: COIL }],
      [0.22, { rot: cock, y: grip, ease: SNAP }],
      [0.345, { rot, y: grip }],
      [0.36, { rot, y: grip, sx: 0.5, sy: 1.12, b: 1.5 }],
      [0.46, { rot: rot + (after - rot) * 0.4, y: grip, sx: 1.28, sy: 0.94 }],
      [0.56, { rot: after, y: grip, sx: 0.88, sy: 1.04, ease: SETTLE }],
      [0.86, { rot: -4, s: 1 }],
      [1, { rot: 0, s: 1 }],
    ],
    undefined,
    [CLOWN_HAND[0], CLOWN_HAND[1] - grip],
  );
/** The hat hops off his head at `at` and drops back on, a beat behind him. */
const HAT_HOP = (dur: number, lift: number, at: number, tilt = -14) =>
  move(dur, 'ease-out', [[0, { y: 0 }], [at * 0.8, { y: 0.015 }], [at + 0.1, { y: -lift, rot: tilt, ease: 'ease-in' }], [Math.min(0.94, at + 0.34), { y: 0.012, rot: -tilt * 0.3, sx: 1.08, sy: 0.88 }], [1, { y: 0, rot: 0 }]]);
/** The mallet is out of his hand until `back`, while something else is in it. */
const PUT_AWAY = (dur: number, back = 0.8) => move(dur, 'steps', [[0, { o: 0 }], [back, { o: 1 }], [1, { o: 1 }]]);
const clown: HeroRig = {
  parts: [
    { art: 'clownBody', pivot: [0.5, 0.5], stance: {} },
    {
      art: 'clownHead',
      pivot: CLOWN_NECK,
      stance: {
        // a big head on a thin neck: it goes over a little after the rest of him
        idle: loop(1.6, [[0, { rot: 2 }], [0.5, { rot: -2 }], [1, { rot: 2 }]], { delay: -0.55 }),
        moving: loop(0.5, [[0, { rot: 4 }], [0.5, { rot: -4 }], [1, { rot: 4 }]], { scaled: true, delay: -0.06 }),
        cheer: loop(0.6, [[0, { sx: 1.05, sy: 0.93 }], [0.4, { rot: 4 }], [0.6, { rot: -4 }], [1, { sx: 1.05, sy: 0.93 }]]),
      },
      // flat on his back he lifts it for a look at his feet, and thinks better of it
      fallen: clip(1.5, 'ease-in-out', [[0, { rot: 0 }], [0.29, { rot: -14 }], [0.36, { rot: 0 }], [0.46, { rot: 0 }], [0.56, { rot: 34 }], [0.76, { rot: 30, ease: 'ease-in' }], [0.84, { rot: -8 }], [0.9, { rot: 3 }], [1, { rot: 0 }]], { hold: true, scaled: false }),
      // once round, like a saloon door, and rattling after (in steps, never edge on: an outline is drawn for each width)
      hurt: move(0.48, 'steps', [[0, { sx: 1 }], [0.06, { sx: 0.5 }], [0.15, { sx: -0.5 }], [0.24, { sx: -1 }], [0.36, { sx: -0.5 }], [0.45, { sx: 0.5 }], [0.54, { sx: 1, ease: 'ease-out' }], [0.68, { sx: 1, rot: 7 }], [0.84, { sx: 1, rot: -3 }], [1, { sx: 1, rot: 0 }]]),
    },
    {
      art: 'clownHat',
      pivot: CLOWN_BRIM,
      stance: {
        // a beat behind his rocking, as if on a spring
        idle: loop(1.6, [[0, { y: 0, rot: -4 }], [0.25, { y: 0.012, rot: 0 }], [0.5, { y: -0.03, rot: 5 }], [0.75, { y: 0.012, rot: 0 }], [1, { y: 0, rot: -4 }]], { delay: -0.3 }),
        moving: loop(0.5, [[0, { y: 0, rot: -8 }], [0.25, { y: -0.05, rot: 4 }], [0.5, { y: 0, rot: 8 }], [0.75, { y: -0.05, rot: -4 }], [1, { y: 0, rot: -8 }]], { scaled: true, delay: -0.06 }),
        cheer: loop(0.6, [[0, { y: 0.01, sx: 1.06, sy: 0.92 }], [0.45, { y: -0.03 }], [0.7, { y: -0.12, rot: 10 }], [1, { y: 0.01, sx: 1.06, sy: 0.92 }]]),
      },
      // off his head, and away on its brim
      fallen: clip(1.5, 'ease-out', [[0, { x: 0 }], [0.08, { x: -0.02, y: -0.14, rot: -20 }], [0.2, { x: -0.2, y: -0.2, rot: -130, ease: 'ease-in' }], [0.4, { x: -0.42, y: 0.8, rot: -300 }], [0.47, { x: -0.5, y: 0.7, rot: -340, ease: 'ease-in' }], [0.54, { x: -0.58, y: 0.8, rot: -390, ease: [0.2, 0.6, 0.3, 1] }], [0.8, { x: -0.98, y: 0.8, rot: -735 }], [0.86, { x: -0.97, y: 0.82, rot: -712 }], [1, { x: -0.97, y: 0.83, rot: -720 }]], { hold: true, scaled: false, pivot: [0.5, 0.09] }),
      acts: {
        attack: HAT_HOP(0.42, 0.08, 0.36),
        'attack-b': HAT_HOP(0.42, 0.08, 0.36, 16),
        custard: HAT_HOP(0.55, 0.1, 0.4, 14),
        peel: HAT_HOP(0.5, 0.06, 0.34, 18),
        // doffed: by its brim, over in an arc and held out upside down, in case anybody throws something; and back on.
        // (its way is worked out from the glove's: he bends under it, and a hat bent with him was past knowing)
        bow: move(0.9, 'linear', [
          [0, { x: 0, y: 0, ease: 'ease-in-out' }],
          [0.16, { x: -0.093, y: -0.028, rot: -6 }],
          [0.2, { x: 0.02, y: -0.04, rot: 12 }],
          [0.24, { x: 0.26, y: 0.02, rot: 49 }],
          [0.28, { x: 0.62, y: 0.177, rot: 107 }],
          [0.32, { x: 0.803, y: 0.411, rot: 155, ease: 'ease-out' }],
          [0.37, { x: 0.833, y: 0.534, rot: 180 }],
          [0.51, { x: 0.812, y: 0.545, rot: 182, s: 1 }],
          // (a rose lands in it: `MOVES.bow`)
          [0.54, { x: 0.808, y: 0.585, rot: 186, sx: 1.06, sy: 0.94, ease: 'ease-out' }],
          [0.6, { x: 0.801, y: 0.549, rot: 184, s: 1 }],
          [0.65, { x: 0.782, y: 0.414, rot: 160 }],
          [0.69, { x: 0.593, y: 0.163, rot: 106 }],
          [0.73, { x: 0.22, y: 0, rot: 44 }],
          [0.77, { x: 0, y: -0.06, rot: 8, ease: 'ease-in' }],
          [0.84, { x: -0.04, y: -0.005, rot: -2, sx: 1.08, sy: 0.86, ease: 'ease-out' }],
          [1, { x: 0, y: 0, rot: 0, s: 1 }],
        ]),
        // it hangs in the air where his head was, thinks better of it, and is met coming down
        pratfall: move(0.62, 'ease-out', [[0, { y: 0 }], [0.14, { y: -0.06, rot: -8 }], [0.34, { y: -0.08, rot: 8, ease: 'ease-in' }], [0.6, { y: 0.1, rot: 0 }], [0.68, { y: 0.13, sx: 1.1, sy: 0.84 }], [0.8, { y: -0.05, rot: 6 }], [0.92, { y: 0.01, sx: 1.05, sy: 0.92 }], [1, { y: 0 }]]),
        // it waits for him to come back to it
        cannon: move(0.9, 'ease-out', [[0, { y: 0 }], [0.07, { y: 0.24 }], [0.13, { y: 0.24 }], [0.2, { y: -0.06, rot: -200 }], [0.34, { y: -0.08, rot: -330, ease: 'ease-in' }], [0.5, { y: 0.08, rot: -360 }], [0.6, { y: -0.03, rot: -366 }], [0.7, { y: 0.005, rot: -360 }], [1, { y: 0, rot: -360 }]]),
        clowncar: move(0.9, 'ease-out', [[0, { y: 0 }], [0.1, { y: -0.08, rot: 12, ease: 'ease-in' }], [0.34, { y: 0.1, rot: -6 }], [0.46, { y: -0.14, rot: 10 }], [0.62, { y: 0.1, sx: 1.1, sy: 0.86 }], [0.78, { y: -0.04 }], [0.9, { y: 0.01 }], [1, { y: 0 }]]),
      },
      // off for as long as his head is going round, and back down on it
      hurt: move(0.48, 'ease-out', [[0, { y: 0 }], [0.24, { y: -0.07, rot: -10, ease: 'ease-in' }], [0.54, { y: 0.012, rot: 3, sx: 1.08, sy: 0.86 }], [0.7, { y: -0.02, rot: 0 }], [1, { y: 0 }]]),
      loose: ['pratfall', 'bow', 'cannon', 'clowncar', 'fallen'],
    },
    {
      art: 'clownHorn',
      pivot: CLOWN_HORN,
      glow: { radius: 4 },
      stance: {
        // held up, and now and then given a squeeze
        idle: loop(4.8, [[0, { rot: -3 }], [0.16, { rot: 3 }], [0.33, { rot: -3 }], [0.5, { rot: 3 }], [0.6, { rot: -3 }], [0.64, { rot: -10, sx: 1.16, sy: 0.84 }], [0.68, { rot: -4, sx: 0.94, sy: 1.08 }], [0.72, { rot: -10, sx: 1.16, sy: 0.84 }], [0.77, { rot: -3, s: 1 }], [1, { rot: -3 }]]),
        moving: loop(0.5, [[0, { rot: -6 }], [0.5, { rot: 6 }], [1, { rot: -6 }]], { scaled: true, delay: -0.1 }),
        cheer: loop(0.3, [[0, { rot: -14, s: 1 }], [0.5, { rot: 6, sx: 1.18, sy: 0.84 }], [1, { rot: -14, s: 1 }]]),
      },
      // under him: it has the last word
      fallen: clip(1.5, 'ease-out', [[0, { x: 0 }], [0.28, { x: 0.02, rot: 8 }], [0.32, { x: 0.1, sx: 0.5, sy: 1.2 }], [0.4, { x: 0.08, s: 1.04 }], [0.86, { x: 0.08, s: 1 }], [0.9, { x: 0.1, sx: 0.6, sy: 1.1 }], [1, { x: 0.09, sx: 0.84 }]], { hold: true, scaled: false }),
      acts: {
        // he lands on it
        pratfall: move(0.62, 'ease-out', [[0, { x: 0 }], [0.2, { x: 0.06, rot: 10 }], [0.27, { x: 0.14, sx: 0.5, sy: 1.2 }], [0.36, { x: 0.1, s: 1.05 }], [0.6, { x: 0, s: 1 }], [0.72, { rot: -20, sx: 1.16, sy: 0.84 }], [0.86, { rot: -12, s: 1 }], [1, { rot: 0 }]]),
        // pumped: it is the flower's bulb as well
        seltzer: move(0.7, 'ease-out', [[0, { s: 1 }], [0.14, { sx: 1.2, sy: 0.78 }], [0.24, { s: 1 }], [0.32, { sx: 1.2, sy: 0.78 }], [0.42, { s: 1 }], [0.5, { sx: 1.2, sy: 0.78 }], [0.62, { s: 1 }], [1, { s: 1 }]]),
      },
    },
    // the front arm swings from the shoulder, and the mallet rides on it
    { art: 'clownArm', pivot: CLOWN_SHOULDER, stance: {}, swing: CLOWN_SWING },
    {
      art: 'clownMallet',
      pivot: CLOWN_HAND,
      glow: { radius: 4 },
      stance: {
        idle: loop(1.6, [[0, { rot: -4 }], [0.5, { rot: 5 }], [1, { rot: -4 }]], { delay: -0.6 }),
        // carried like a drum major's staff, up on every step
        moving: loop(0.5, [[0, { rot: 16, y: 0.02 }], [0.25, { rot: 9, y: -0.06 }], [0.5, { rot: 16, y: 0.02 }], [0.75, { rot: 9, y: -0.06 }], [1, { rot: 16, y: 0.02 }]], { scaled: true }),
        cheer: loop(0.6, [[0, { y: -0.06, rot: -16 }], [0.5, { y: -0.16, rot: 20 }], [1, { y: -0.06, rot: -16 }]]),
      },
      // it comes down on its head, stands there thinking about it, and goes over on to his feet
      fallen: clip(
        1.5,
        'linear',
        [
          [0, { x: 0 }],
          [0.08, { x: 0.1, y: -0.12, rot: 50 }],
          [0.18, { x: 0.22, y: -0.14, rot: 110, ease: 'ease-in' }],
          [0.34, { x: 0.34, y: 0.77, rot: 180, ease: 'steps' }],
          [0.35, { x: 0.34, y: 0.8, rot: 180, sx: 1.3, sy: 0.72, ease: 'ease-out' }],
          [0.4, { x: 0.34, y: 0.75, rot: 180, sx: 0.9, sy: 1.12 }],
          [0.45, { x: 0.34, y: 0.77, rot: 176, s: 1, ease: 'ease-in-out' }],
          [0.55, { x: 0.34, y: 0.77, rot: 187, ease: 'ease-in-out' }],
          [0.67, { x: 0.34, y: 0.77, rot: 172, ease: [0.5, 0, 0.9, 0.5] }],
          [0.84, { x: 0.32, y: 0.78, rot: 116, sx: 1.12, sy: 0.92 }],
          [0.9, { x: 0.32, y: 0.78, rot: 121, s: 1 }],
          [1, { x: 0.32, y: 0.78, rot: 113 }],
        ],
        { hold: true, scaled: false, pivot: [0.875, 0.11] },
      ),
      acts: {
        attack: SQUEAK(30, 82, 66, 0.12),
        'attack-b': SQUEAK(186, 122, 56, 0.28),
        custard: PUT_AWAY(0.55),
        peel: PUT_AWAY(0.5),
        bow: PUT_AWAY(0.9, 0.92),
        cannon: PUT_AWAY(0.9, 0.5),
        clowncar: PUT_AWAY(0.9, 0.86),
        seltzer: move(0.7, 'ease-out', [[0, { rot: 0, ease: COIL }], [0.16, { rot: 44 }], [0.7, { rot: 40, ease: SETTLE }], [1, { rot: 0 }]]),
        // it goes up as he goes down, end over end, and he is there to catch it
        pratfall: move(0.62, 'linear', [[0, { x: 0 }], [0.12, { x: 0.1, y: -0.08, rot: 80 }], [0.3, { x: 0.14, y: -0.12, rot: 200 }], [0.48, { x: 0.1, y: -0.1, rot: 310 }], [0.62, { x: 0.06, y: -0.12, rot: 356, ease: 'ease-out' }], [0.88, { x: 0.05, y: -0.15, rot: 352, ease: SETTLE }], [1, { x: 0, y: 0, rot: 360 }]], undefined, [0.84, 0.4]),
        cushion: move(0.55, 'ease-out', [[0, { rot: 0 }], [0.26, { rot: 26 }], [0.46, { rot: 80 }], [0.64, { rot: 60 }], [0.86, { rot: -6, ease: SETTLE }], [1, { rot: 0 }]]),
      },
      swing: CLOWN_SWING,
      loose: ['pratfall', 'fallen'],
    },
  ],
  props: [
    // the pie: out from behind him for the wind-up, and gone as he lets fly
    { on: 'custard', art: 'pie', size: 0.375, at: CLOWN_HAND, swing: CLOWN_SWING.custard, clip: clip(0.19, 'linear', [[0, { y: -0.1, s: 0.8, rot: -60 }], [0.3, { x: 0.06, y: -0.1, s: 1, rot: 10 }], [0.75, { x: 0.13, y: 0.06, rot: 112 }], [1, { x: 0.12, y: 0, rot: 80 }]]) },
    { on: 'peel', art: 'peelFx', size: 0.375, at: CLOWN_HAND, swing: CLOWN_SWING.peel, clip: clip(0.16, 'linear', [[0, { s: 0.6 }], [0.3, { s: 1, y: 0.05 }], [1, { y: 0.05 }]]) },
  ],
  pivot: [0.5, 1],
  stance: {
    // rocking on his heels, never still
    idle: loop(1.6, [[0, { s: 1, rot: 0 }], [0.25, { sx: 1.04, sy: 0.95, rot: -3 }], [0.5, { y: -0.015, sx: 0.97, sy: 1.045, rot: 0 }], [0.75, { sx: 1.04, sy: 0.95, rot: 3 }], [1, { s: 1, rot: 0 }]]),
    // a waddle on enormous shoes, a hop on every step
    moving: loop(
      0.5,
      [[0, lean(-9, { sx: 1.05, sy: 0.94 })], [0.25, { y: -0.08, rot: 0, sx: 0.96, sy: 1.05 }], [0.5, lean(9, { sx: 1.05, sy: 0.94 })], [0.75, { y: -0.08, rot: 0, sx: 0.96, sy: 1.05 }], [1, lean(-9, { sx: 1.05, sy: 0.94 })]],
      { scaled: true, ease: 'ease-out' },
    ),
    // jumping for joy
    cheer: loop(0.6, [[0, { y: 0, sx: 1.12, sy: 0.86 }], [0.4, { y: -0.14, sx: 0.94, sy: 1.07, rot: -7 }], [0.6, { y: -0.14, sx: 0.94, sy: 1.07, rot: 7 }], [1, { y: 0, sx: 1.12, sy: 0.86 }]]),
  },
  acts: {
    // up on his toes with the mallet, and down on the hit. Impact at 0.15s.
    attack: move(0.42, 'ease-out', [
      [0, { x: 0, ease: COIL }],
      [0.22, { x: 0.1, y: -0.07, rot: -8, sx: 0.96, sy: 1.05, ease: SNAP }],
      [0.36, lean(10, { x: 0.5, sx: 1.16, sy: 0.84 })],
      [0.5, lean(6, { x: 0.48, sx: 0.95, sy: 1.06, ease: SETTLE })],
      [0.84, { x: -0.02, rot: -2, sx: 1.03, sy: 0.97 }],
      [1, { x: 0 }],
    ]),
    // bent over it, and up on the follow-through
    'attack-b': move(0.42, 'ease-out', [
      [0, { x: 0, ease: COIL }],
      [0.22, lean(9, { x: 0.06, sx: 1.08, sy: 0.88, ease: SNAP })],
      [0.36, { x: 0.46, y: -0.03, rot: -4, sx: 0.98, sy: 1.02 }],
      [0.5, { x: 0.46, y: -0.08, rot: -11, sx: 0.95, sy: 1.06, ease: SETTLE }],
      [0.84, { x: -0.02, rot: 2, sx: 1.05, sy: 0.95 }],
      [1, { x: 0 }],
    ]),
    // right back on his heels, then nearly off his feet after it. Release at 0.2s.
    custard: move(0.55, 'ease-out', [
      [0, { x: 0, ease: COIL }],
      [0.26, lean(-18, { x: -0.06, sx: 0.96, sy: 1.05, ease: SNAP })],
      [0.38, lean(12, { x: 0.16, sx: 1.06, sy: 0.95 })],
      [0.52, lean(24, { x: 0.22, y: -0.03 })],
      [0.7, lean(11, { x: 0.18, sx: 1.06, sy: 0.92, ease: SETTLE })],
      [1, { x: 0 }],
    ]),
    // bent low, one long step. Release at 0.15s.
    peel: move(0.5, 'ease-out', [[0, { s: 1, ease: COIL }], [0.18, lean(10, { x: -0.05, sx: 1.08, sy: 0.86, ease: SNAP })], [0.32, lean(20, { x: 0.14, sx: 1.12, sy: 0.8 })], [0.5, lean(9, { x: 0.16, sx: 1.04, sy: 0.94, ease: SETTLE })], [1, { s: 1, x: 0 }]]),
    // leaning in, nose first, shaken by the squirt
    seltzer: move(0.7, 'ease-out', [
      [0, { x: 0, ease: COIL }],
      [0.12, lean(-6, { x: -0.03, sy: 0.95 })],
      [0.22, lean(14, { x: 0.1 })],
      [0.3, lean(11, { x: 0.08 })],
      [0.38, lean(15, { x: 0.11 })],
      [0.46, lean(12, { x: 0.08 })],
      [0.54, lean(15, { x: 0.11 })],
      [0.62, lean(11, { x: 0.08 })],
      [0.7, lean(12, { x: 0.09, ease: SETTLE })],
      [1, { x: 0 }],
    ]),
    // a deep bow from planted feet, held for the applause, and up again
    bow: move(0.9, 'ease-in-out', [[0, { rot: 0 }], [0.16, { rot: -6, sy: 1.04 }], [0.37, { rot: 12, skew: -26, sx: 1.02, sy: 0.82, y: -0.05 }], [0.6, { rot: 10, skew: -24, sx: 1.02, sy: 0.85, y: -0.04 }], [0.8, { rot: -4, sy: 1.03 }], [1, { rot: 0 }]]),
    // his feet shoot out from under him, he lands on his back with his legs in the air, bounces, and is up: ta-da
    pratfall: move(
      0.62,
      'ease-out',
      [
        [0, { x: 0, ease: 'linear' }],
        [0.09, { x: 0.02, y: -0.04, rot: -44, ease: 'linear' }],
        [0.2, { x: -0.06, y: 0.02, rot: -104, ease: 'ease-in' }],
        [0.27, { x: -0.08, y: 0.15, rot: -116, sx: 0.84, sy: 1.08 }],
        [0.37, { x: -0.06, y: 0.04, rot: -98 }],
        [0.47, { x: -0.04, y: 0.14, rot: -92, sx: 0.9, sy: 1.05, ease: 'ease-in' }],
        [0.6, { x: 0, y: -0.1, rot: -14, sx: 0.92, sy: 1.1 }],
        [0.7, { x: 0, y: 0.07, rot: 0, sx: 1.14, sy: 0.84 }],
        [0.82, { x: 0, y: -0.02, sx: 0.96, sy: 1.05 }],
        [1, { x: 0, y: 0, s: 1 }],
      ],
      undefined,
      CLOWN_MIDDLE,
    ),
    // down the barrel, out head first, splat, and home head over heels. Boom at 0.12s, impact at 0.25s.
    cannon: move(
      0.9,
      'ease-out',
      [
        [0, { s: 1, ease: COIL }],
        [0.07, { y: 0.2, sx: 1.12, sy: 0.55 }],
        [0.13, { y: 0.21, sx: 1.16, sy: 0.52, ease: 'linear' }],
        [0.15, { x: 0.3, y: -0.02, rot: 66, sx: 0.86, sy: 1.2, ease: 'linear' }],
        [0.27, { x: 1.12, y: -0.14, rot: 98, sx: 0.84, sy: 1.22 }],
        [0.29, { x: 1.32, y: -0.14, rot: 98, sx: 1.3, sy: 0.5 }],
        [0.34, { x: 1.28, y: -0.14, rot: 96, sx: 1.2, sy: 0.6, ease: 'linear' }],
        [0.42, { x: 0.7, y: -0.18, rot: -90, s: 1, ease: 'linear' }],
        [0.5, { x: 0, y: 0.08, rot: -360, sx: 1.18, sy: 0.8 }],
        [0.6, { rot: -369, y: -0.02, sx: 0.96, sy: 1.05 }],
        [0.72, { rot: -352, s: 1 }],
        [0.86, { rot: -364 }],
        [1, { x: 0, rot: -360 }],
      ],
      undefined,
      CLOWN_MIDDLE,
    ),
    // he knows what is coming, and still it has him off his feet. The monster lands on it at 0.16s.
    cushion: move(0.55, 'ease-out', [[0, { s: 1 }], [0.28, lean(-5, { x: -0.03, sx: 1.08, sy: 0.88 })], [0.46, { x: -0.04, y: -0.13, sx: 0.94, sy: 1.07, rot: -10, ease: 'ease-in' }], [0.68, { x: -0.03, y: 0, sx: 1.16, sy: 0.84 }], [0.84, lean(4, { sx: 0.97, sy: 1.04 })], [1, { s: 1 }]]),
    // gone in a puff; then up out of the car's roof, and down in front of it
    clowncar: move(0.9, 'ease-out', [[0, { o: 1, sx: 1, sy: 1 }], [0.04, { o: 1, sx: 1.4, sy: 0.3 }], [0.05, { o: 0, s: 0.4 }], [0.36, { o: 0, x: -0.06, s: 0.4 }], [0.37, { o: 1, x: -0.06, y: -0.1, sx: 0.7, sy: 0.6 }], [0.48, { o: 1, x: -0.02, y: -0.14, sx: 0.82, sy: 1.2, rot: 10 }], [0.6, { x: 0.04, y: 0, sx: 1.2, sy: 0.8 }], [0.74, lean(-7, { sx: 0.95, sy: 1.06 })], [0.86, lean(5)], [1, { s: 1 }]]),
  },
  // what comes out of the horn as he squeezes it (its idle loop, twice)
  idleBits: {
    at: [0.09, -0.02],
    size: [5, 5],
    squares: [[0, 0, '#ffe9a8'], [-12, 2, '#ffd23f'], [12, 1, '#ffd23f'], [-6, -12, '#ffe9a8'], [7, -11, '#ffd23f']],
    clip: loop(4.8, [[0, { o: 0 }], [0.625, { o: 0, x: 1, y: 5, s: 0.4 }], [0.635, { o: 1, x: 0, y: 0, s: 0.7 }], [0.665, { o: 1, x: -2, y: -8, s: 1.1 }], [0.69, { o: 0, x: -4, y: -15, s: 1.35 }], [0.705, { o: 0, x: 1, y: 5, s: 0.4 }], [0.715, { o: 1, x: 0, y: 0, s: 0.7 }], [0.75, { o: 1, x: -2, y: -9, s: 1.15 }], [0.785, { o: 0, x: -4, y: -16, s: 1.4 }], [1, { o: 0 }]], { ease: 'ease-out' }),
  },
  // rubber: squashed flat, then jiggling back into shape, and confetti flies
  hurt: move(0.48, 'ease-out', [[0, { b: 2.6, x: -0.08, sx: 1.25, sy: 0.75 }], [0.2, { x: -0.05, sx: 0.84, sy: 1.18 }], [0.4, { x: -0.02, sx: 1.08, sy: 0.93 }], [0.6, { sx: 0.97, sy: 1.03, b: 1 }], [1, { s: 1, x: 0 }]]),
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
    'arrive-a': arrive(0.6, 'linear', [[0, { x: px(-250), y: px(-6), rot: -380, o: 0 }], [0.12, { o: 1 }], [0.62, { x: px(6), y: px(-10), rot: -12, ease: 'ease-in' }], [0.7, { x: px(12), y: 0, rot: 0, sx: 1.16, sy: 0.84, ease: 'ease-out' }], [0.84, { x: px(3), sx: 0.95, sy: 1.05 }], [1, { x: 0, o: 1 }]]),
    // three hops in, each shorter than the last
    'arrive-b': arrive(0.6, 'ease-out', [
      [0, { x: px(-250), y: 0, o: 0 }],
      [0.12, { x: px(-200), y: px(-22), rot: -6, sx: 0.95, sy: 1.05, o: 1, ease: 'ease-in' }],
      [0.24, { x: px(-140), y: px(8), sx: 1.12, sy: 0.88 }],
      [0.36, { x: px(-96), y: px(-20), rot: 6, sx: 0.95, sy: 1.05, ease: 'ease-in' }],
      [0.48, { x: px(-52), y: px(8), sx: 1.12, sy: 0.88 }],
      [0.6, { x: px(-22), y: px(-14), rot: -5, sx: 0.96, sy: 1.04, ease: 'ease-in' }],
      [0.72, { x: 0, y: px(10), sx: 1.16, sy: 0.84 }],
      [0.86, { x: 0, y: px(-2), sx: 0.96, sy: 1.04 }],
      [1, { x: 0, y: 0, o: 1 }],
    ]),
    // slips on his own peel, down on his back with his legs in the air, one bounce; and then even they droop
    fallen: once(1.5, 'ease-out', [
      [0, { x: 0, b: 2.5, ease: 'linear' }],
      [0.07, { x: px(8), y: px(-14), rot: -26, b: 1.8, ease: 'linear' }],
      [0.17, { x: px(2), y: px(-22), rot: -76, b: 1.2, ease: 'ease-in' }],
      [0.29, { x: px(-14), y: px(22), rot: -112, sx: 0.84, sy: 1.08, b: 1 }],
      [0.36, { x: px(-18), y: px(4), rot: -102, ease: 'ease-in' }],
      [0.43, { x: px(-20), y: px(20), rot: -108, sx: 0.94, sy: 1.03 }],
      [0.82, { x: px(-20), y: px(18), rot: -106, gray: 0.6, b: 0.85, ease: 'ease-in' }],
      [0.93, { x: px(-20), y: px(20), rot: -86, gray: 1, b: 0.6 }],
      [1, { x: px(-20), y: px(20), rot: -89, gray: 1, b: 0.6 }],
    ]),
  },
};

/** Every class's climber. A new class missing here does not compile. */
export const HERO_RIGS: Record<ClassId, HeroRig> = { knight, spellwright, hunter, clown };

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
  /** Standing in a blood tower's moonlight: a red rim (blood-moon.md, B18). */
  moonlit: boolean;
  /** The rim's colour when moonlit: the moon's red, or its gear's moon tier's own (`moonRim` in gearArt.ts, Blood Moon round 2, R4). */
  moonRim?: string;
  /** When the current stance's loops began (they restart when the stance changes, as CSS animations do). */
  stanceAt: number;
  /** The look each piece of gear is at (`lookOf`): its parts are drawn in it. Null draws the parts as the class shows itself. */
  looks: Record<Piece, number> | null;
}

export function newHeroLook(rig: HeroRig, now: number): HeroLook {
  return { rig, speed: 1, move: '', moveAt: now, moveFor: 1, act: null, actId: 0, actAt: null, hurtSeq: 0, hurtAt: null, stance: 'idle', bulwark: false, ironwill: false, poisoned: false, moonlit: false, stanceAt: now, looks: null };
}

const POISON = 'rgba(139, 224, 92, 0.9)';
const STEEL = '#dbe4f0';
/** The moonlight's rim on the climber, softer than a moon-touched monster's outline. */
const MOON_RIM = 'rgba(214, 48, 70, 0.75)';

function drawBody(g: CanvasRenderingContext2D, l: HeroLook, now: number, px: number, still: boolean, rootTint: Tint, edge: string | null, room: DOMMatrix) {
  const { rig, speed } = l;
  const size = HERO_BOX.size;
  const fallen = l.move === 'fallen';
  const tint: Tint = { ...rootTint };
  const stanceT = (now - l.stanceAt) / 1000;
  const actT = since(l.actAt, now);
  const base = edgeBase(g);
  // where he stands before his move, or before he falls: a loose part stays there while the body goes
  const place = fallen ? room : g.getTransform();
  const sway = fallen || still ? null : run(l.stance === 'idle' && l.ironwill ? rig.stance.ironwill ?? rig.stance.idle : rig.stance[l.stance] ?? rig.stance.idle, stanceT, speed);
  g.save();
  apply(g, run(l.act ? rig.acts[l.act] : undefined, actT, speed), rig.pivot, size, tint);
  apply(g, sway, rig.pivot, size, tint);
  // parts in front during a move, or while guarding, draw last
  // (data-act stays on after a move ends, so the part stays in front until the next move)
  const front = (p: HeroPart) => !!p.front && ((l.act !== null && p.front.acts.includes(l.act)) || (p.front.bulwark && l.bulwark));
  const order = [...rig.parts.filter((p) => !front(p)), ...rig.parts.filter(front)];
  // what he holds only in this move goes in front of all of him (its outline is left out: it is gone in a moment)
  const props = l.act && !edge ? rig.props?.filter((p) => p.on === l.act) : undefined;
  const last = props?.length ? null : order[order.length - 1];
  for (const part of order) {
    let t = { ...tint };
    const loose = !!part.loose && (fallen ? part.loose.includes('fallen') : l.act !== null && part.loose.includes(l.act));
    let pose = null;
    if (fallen) pose = run(part.fallen, since(l.moveAt, now), 1);
    else if (l.stance === 'cheer' && part.stance.cheer) pose = still ? null : run(part.stance.cheer, stanceT, speed);
    else if (l.bulwark && part.stance.bulwark) pose = run(still ? GUARD_STILL : part.stance.bulwark, stanceT, speed);
    else if (!still) pose = run(part.stance[l.stance] ?? part.stance.idle, stanceT, speed);
    const swing = loose ? null : run(l.act ? part.swing?.[l.act] : undefined, actT, speed);
    const actClip = l.act ? part.acts?.[l.act] : undefined;
    const act = run(actClip, actT, speed);
    const hurt = part.hurt && !fallen && !still ? run(part.hurt, since(l.hurtAt, now), speed) : null;
    // nothing to put back after a part that nothing moves, nor after the last: the figure's own restore is next
    const moved = part !== last && (loose || pose || swing || act || hurt);
    if (moved) g.save();
    if (loose) {
      t = { ...rootTint };
      g.setTransform(place);
      apply(g, sway, rig.pivot, size, t);
    }
    apply(g, pose, part.pivot, size, t);
    apply(g, swing, part.pivot, size, t);
    apply(g, act, part.pivot, size, t);
    apply(g, hurt, part.pivot, size, t);
    const art = lookPart(part.art, l.looks);
    // a part's own glow shows unless its move sets one of its own
    if (part.glow && !(act && actClip!.tracks.f.length > 0) && t.glow < part.glow.radius) {
      const color = lookGlow(art) ?? part.glow.color;
      if (color) {
        t.glow = part.glow.radius;
        t.glowColor = color;
      }
    }
    if (edge) drawEdge(g, art, size, px, t.o, edge, 1, base);
    else drawPart(g, art, size, px, t, 'plain', null);
    if (moved) g.restore();
  }
  for (const p of props ?? []) {
    const pose = run(p.clip, actT, speed);
    if (!pose) continue;
    const t: Tint = { ...tint };
    g.save();
    apply(g, run(p.swing, actT, speed), p.at, size, t);
    apply(g, pose, p.at, size, t);
    g.translate((p.at[0] - p.size / 2) * size, (p.at[1] - p.size / 2) * size);
    drawPart(g, p.art, p.size * size, px, t, 'plain', null);
    g.restore();
  }
  g.restore();
}

/** Move `g` to the climber's box and through its walk, climb, arrival or fall, dimming `tint` as the move does. */
function placeHero(g: CanvasRenderingContext2D, l: HeroLook, now: number, tint: Tint) {
  g.translate(HERO_BOX.x, HERO_BOX.y);
  // wrap: the walk and climb stretch to the phase; the arrivals run at the game speed, the fall as written
  if (l.move) {
    const c = l.rig.wrap[l.move];
    const timedMove = l.move === 'walk-out' || l.move === 'climb-up';
    apply(g, run(c, since(l.moveAt, now), timedMove ? 1 / l.moveFor : l.speed), [0.5, 0.5], HERO_BOX.size, tint);
  }
}

/**
 * Move `g` to where the climber stands now (its box, carried by its walk,
 * climb or fall) and return how opaque it is there, so what is drawn around
 * it (the ward and Bulwark auras) leaves the room with it.
 */
export function heroPlace(g: CanvasRenderingContext2D, l: HeroLook, now: number): number {
  const tint: Tint = { o: 1, b: 1, glow: 0, gray: 0 };
  placeHero(g, l, now, tint);
  return tint.o;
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
  const room = g.getTransform().translate(HERO_BOX.x, HERO_BOX.y);
  placeHero(g, l, now, tint);
  // root: the flinch
  apply(g, run(rig.hurt, since(l.hurtAt, now), speed), [0.5, 0.5], size, tint);
  if (l.poisoned && !l.ironwill) {
    tint.glow = Math.max(tint.glow, 10);
    tint.glowColor = tint.glowColor ?? POISON;
  }
  if (l.ironwill) {
    drawBody(g, l, now, px, still, tint, STEEL, room);
  } else if (l.moonlit) {
    drawBody(g, l, now, px, still, tint, l.moonRim ?? MOON_RIM, room);
  }
  drawBody(g, l, now, px, still, tint, null, room);
  const hurtPose = rig.hurtBits ? run(rig.hurtBits.clip, since(l.hurtAt, now), speed) : null;
  if (rig.hurtBits && hurtPose) drawBits(g, rig.hurtBits, hurtPose, size, tint.o, 'plain');
  // (not in the middle of a move, or down: nobody is standing where they come from)
  if (!still && l.stance === 'idle' && l.move !== 'fallen' && rig.idleBits && !(l.act && run(rig.acts[l.act], since(l.actAt, now), speed))) {
    const p = run(rig.idleBits.clip, (now - l.stanceAt) / 1000, speed);
    if (p) drawBits(g, rig.idleBits, p, size, tint.o, 'plain');
  }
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

/** The Drowned Beacon's enemy rigs and attack effects. */

import { clip } from '../anim';
import type { Key, Pivot } from '../anim';
import type { FoeRig } from '../figure';
import type { FxNode, Grad } from '../fx';
import { at, bit, clear, fx, HERO_X, HERO_Y, IMPACT } from '../fxKit';
import type { FoeFxParams, Keys } from '../fxKit';
import { entrance, FLINCH, held, loop, move } from '../rigKit';

/*
 * Tower III, the Drowned Beacon. Translations are fractions of the enemy's
 * box, angles degrees (see foes.ts); the effects are design pixels around
 * the middle of the climber (see foeFx in effects.ts).
 */

/** Sea colours shared by the rigs and the effects (the figures' own are in ui/towers/beacon.ts). */
const FOAM = '#dff2ee';
const SPRAY = '#9fe6d2';
const SHELL = '#b3c7ba';
const KELP = '#4d7a33';
const STORM = '#8fe8ff';
const SPARK = '#ffe9a8';
const LAMP = '#ffd27a';

/**
 * Keys for a part that rides on another part's limb (the crab's pincer on
 * its claw): at each key the limb has turned `arm` degrees about `elbow`,
 * and the part a further `own` degrees about `hinge`, then moves by its own
 * `x` / `y`. A clip has one pivot, so this is written as one turn about the
 * elbow and the shift that puts the hinge back where the limb carried it.
 */
function onLimb(elbow: Pivot, hinge: Pivot, keys: [number, Key & { arm: number; own: number }][]): [number, Key][] {
  const turn = (deg: number, [x, y]: Pivot): Pivot => {
    const r = (deg * Math.PI) / 180;
    return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
  };
  const reach: Pivot = [hinge[0] - elbow[0], hinge[1] - elbow[1]];
  return keys.map(([t, { arm, own, ...k }]) => {
    const a = turn(arm, reach);
    const b = turn(arm + own, reach);
    return [t, { ...k, rot: arm + own, x: (k.x ?? 0) + a[0] - b[0], y: (k.y ?? 0) + a[1] - b[1] }];
  });
}

/* ================================================================== */
/* Brine Crab: shuffles and snips; scuttles in and snaps the big claw    */
/* ================================================================== */
const CRAB_ELBOW: Pivot = [0.42, 0.6];
const CRAB_HINGE: Pivot = [0.27, 0.22];
/** The big claw: raised for the snap, brought down on the climber. */
const CLAW_WINDUP: Key = { rot: 22 };
const CLAW_ATTACK: [number, Key][] = [[0, { rot: 22 }], [0.32, { rot: -24 }], [0.5, { rot: -20 }], [1, { rot: 0 }]];
const crab: FoeRig = {
  parts: [
    {
      art: 'crabLegs',
      pivot: [0.6, 0.7],
      // the legs shuffle under the shell; they tuck in as it dies
      idle: loop(0.9, [[0, { skew: -5 }], [1, { skew: 5 }]], true),
      windup: held(0.26, 'ease-out', [[0, { s: 1 }], [1, { sx: 1.06, sy: 0.88 }]]),
      die: held(0.5, 'ease-in', [[0, { s: 1 }], [1, { sx: 0.8, sy: 0.4 }]]),
    },
    {
      art: 'crabClawBack',
      pivot: [0.4, 0.66],
      idle: loop(1.6, [[0, { rot: 0 }], [1, { rot: 9 }]], true),
      attack: move(0.5, 'ease-out', [[0, { rot: 10 }], [0.32, { rot: -12 }], [1, { rot: 0 }]]),
      windup: held(0.26, 'ease-out', [[0, { rot: 0 }], [1, { rot: 10 }]]),
      die: held(0.5, 'ease-in', [[0, { rot: 0 }], [1, { y: 0.08, rot: -30 }]]),
    },
    { art: 'crabBody', pivot: [0.62, 0.6] },
    {
      art: 'crabClawFront',
      pivot: CRAB_ELBOW,
      attack: move(0.5, 'ease-out', CLAW_ATTACK),
      windup: held(0.26, 'ease-out', [[0, { rot: 0 }], [1, CLAW_WINDUP]]),
      die: held(0.5, 'ease-in', [[0, { rot: 0 }], [1, { y: 0.16, rot: -50 }]]),
    },
    {
      art: 'crabPincer',
      pivot: CRAB_ELBOW,
      // snips now and then, about its own hinge
      idle: clip(
        2.4,
        'ease-in-out',
        [[0, { rot: 0 }], [0.45, { rot: 0 }], [0.55, { rot: 18 }], [0.66, { rot: 0 }], [0.76, { rot: 13 }], [0.86, { rot: 0 }], [1, { rot: 0 }]],
        { loop: true, scaled: false, pivot: CRAB_HINGE },
      ),
      // gapes as the claw goes up, snaps shut as it comes down
      attack: move(0.5, 'ease-out', onLimb(CRAB_ELBOW, CRAB_HINGE, [[0, { arm: 22, own: 26 }], [0.32, { arm: -24, own: -4 }], [0.5, { arm: -20, own: 0 }], [1, { arm: 0, own: 0 }]])),
      windup: held(0.26, 'ease-out', onLimb(CRAB_ELBOW, CRAB_HINGE, [[0, { arm: 0, own: 0 }], [1, { arm: 22, own: 26 }]])),
      die: held(0.5, 'ease-in', onLimb(CRAB_ELBOW, CRAB_HINGE, [[0, { arm: 0, own: 0 }], [1, { arm: -50, own: 20, y: 0.16 }]])),
    },
  ],
  pivot: [0.5, 1],
  hurtPivot: [0.55, 0.6],
  // a slow heave of the shell
  idle: loop(1.8, [[0, { y: 0, sy: 1 }], [0.5, { y: -0.012, sy: 1.015 }], [1, { y: 0, sy: 1 }]]),
  // scuttles in sideways from the water
  enter: entrance(0.6, 'linear', [
    [0, { x: 1.4, o: 0 }],
    [0.2, { x: 1.05, y: -0.03, o: 1 }],
    [0.4, { x: 0.7, y: 0 }],
    [0.6, { x: 0.36, y: -0.03 }],
    [0.8, { x: 0.06, y: 0, ease: 'ease-out' }],
    [1, { x: 0, y: 0 }],
  ]),
  // scuttles forward in two hops and snaps
  attack: move(0.5, 'linear', [
    [0, { x: 0.05, sx: 1.04, sy: 0.96 }],
    [0.14, { x: -0.3, y: -0.03 }],
    [0.32, { x: -0.72, y: 0, sx: 1.06, sy: 0.94 }],
    [0.5, { x: -0.68, s: 1, ease: 'ease-in-out' }],
    [1, { x: 0 }],
  ]),
  // hunkers down, the big claw up and gaping
  windup: held(0.26, 'ease-out', [[0, { s: 1 }], [1, { x: 0.05, sx: 1.04, sy: 0.96 }]]),
  hurt: FLINCH,
  // chips knocked off the shell
  bits: {
    at: [0.6, 0.45],
    size: 4,
    squares: [
      [0, 0, SHELL],
      [11, -10, FOAM],
      [21, 4, SHELL],
      [6, -20, '#6f8f86'],
    ],
    clip: held(0.4, 'ease-out', [[0, { o: 1, x: -6, y: 4, s: 0.6 }], [1, { o: 0, x: 16, y: -6, s: 1.4 }]]),
  },
  // goes still, legs folding, and settles into the silt
  die: held(0.66, 'ease-in', [[0, { b: 3, s: 1, o: 1 }], [0.2, { b: 1.2, x: 0.03 }], [0.35, { x: -0.02 }], [0.75, { o: 1 }], [1, { b: 0.7, y: 0.06, sx: 1.12, sy: 0.5, o: 0 }]]),
};

/* ================================================================== */
/* Storm Jelly: bobs and pulses; drifts in and lashes with its sting     */
/* ================================================================== */
const jelly: FoeRig = {
  parts: [
    {
      art: 'jellyTentacles',
      pivot: [0.5, 0.47],
      // they sway after the bell; they lash forward with the sting
      idle: loop(1.6, [[0, { skew: -7 }], [1, { skew: 7 }]], true),
      attack: move(0.36, 'ease-out', [[0, { skew: 16, sy: 0.9 }], [0.3, { skew: -30, sx: 1.1, sy: 1.08 }], [0.55, { skew: -12 }], [1, { skew: 0, s: 1 }]]),
      windup: held(0.2, 'ease-out', [[0, { skew: 0 }], [1, { skew: 16, sy: 0.9 }]]),
      die: held(0.6, 'ease-in', [[0, { skew: 0, s: 1 }], [1, { skew: 20, sx: 0.8, sy: 0.6 }]]),
    },
    {
      art: 'jellyBell',
      pivot: [0.5, 0.47],
      // the bell pulses; it flares as the storm in it goes off
      idle: loop(1.2, [[0, { sx: 1.05, sy: 0.92 }], [0.4, { sx: 0.96, sy: 1.05 }], [1, { sx: 1.05, sy: 0.92 }]]),
      attack: move(0.36, 'ease-out', [[0, { sx: 0.9, sy: 1.1, b: 1.3 }], [0.3, { sx: 1.12, sy: 0.86, b: 2 }], [1, { s: 1, b: 1 }]]),
      windup: held(0.2, 'ease-out', [[0, { s: 1, b: 1 }], [1, { sx: 0.9, sy: 1.1, b: 1.3 }]]),
    },
    {
      art: 'jellySparks',
      pivot: [0.5, 0.45],
      glow: { color: STORM, radius: 3 },
      // the sparks crackle on and off; they all go up with the sting, and out when it dies
      idle: loop(
        1.1,
        [[0, { o: 1, s: 1 }], [0.12, { o: 0.2 }], [0.2, { o: 0.9, s: 1.04 }], [0.46, { o: 0 }], [0.56, { o: 1, s: 0.97 }], [0.7, { o: 0.4 }], [0.78, { o: 1, s: 1 }], [1, { o: 1 }]],
        false,
        'steps',
      ),
      attack: move(0.36, 'steps', [[0, { s: 1.1, b: 1.6, glow: 8 }], [0.2, { s: 1.2, b: 2.2, glow: 12 }], [0.4, { s: 1.05, b: 1.4, glow: 6 }], [0.6, { s: 1.15, b: 2, glow: 10 }], [1, { s: 1, b: 1, glow: 3 }]]),
      windup: held(0.2, 'steps', [[0, { s: 1 }], [0.5, { s: 1.06, b: 1.4, glow: 6 }], [1, { s: 1.1, b: 1.6, glow: 8 }]]),
      die: held(0.2, 'steps', [[0, { o: 1 }], [0.5, { o: 0.3 }], [1, { o: 0 }]]),
    },
  ],
  pivot: [0.5, 0.5],
  hurtPivot: [0.5, 0.4],
  // bobs on the swell
  idle: loop(2.2, [[0, { y: 0 }], [0.5, { y: -0.08 }], [1, { y: 0 }]]),
  // rises up out of the dark water, pulsing
  enter: entrance(0.7, 'ease-out', [[0, { y: 0.7, sx: 0.8, sy: 1.2, o: 0 }], [0.3, { o: 1 }], [0.6, { y: -0.06, sx: 1.08, sy: 0.92 }], [0.8, { y: 0.02, sx: 0.97, sy: 1.04 }], [1, { y: 0, s: 1 }]]),
  // drifts in and lashes
  attack: move(0.36, 'ease-out', [[0, { x: 0.1, y: -0.06 }], [0.3, { x: -0.88, y: 0.06 }], [0.5, { x: -0.8, y: 0.03 }], [1, { x: 0, y: 0 }]]),
  // draws back, the bell clenched
  windup: held(0.2, 'ease-out', [[0, { x: 0 }], [1, { x: 0.1, y: -0.06 }]]),
  // a soft body: it squashes and wobbles
  hurt: move(0.4, 'ease-out', [[0, { b: 2.6, x: 0.06, sx: 0.84, sy: 1.16 }], [0.3, { x: 0.08, sx: 1.14, sy: 0.88 }], [0.6, { b: 1.1, x: 0.03, sx: 0.95, sy: 1.05 }], [1, { x: 0, s: 1 }]]),
  // the light goes out of it and it sinks away
  die: held(0.7, 'ease-in', [[0, { b: 3, y: 0, s: 1, o: 1 }], [0.25, { b: 1.2, y: -0.05 }], [0.6, { o: 0.8, gray: 0.6 }], [1, { b: 0.6, y: 0.5, sx: 1.1, sy: 0.7, o: 0, gray: 1 }]]),
};

/* ================================================================== */
/* Drowned Sailor: sways and drips; heaves the anchor over and down     */
/* ================================================================== */
const drowned: FoeRig = {
  parts: [
    { art: 'drownedBody', pivot: [0.55, 1] },
    {
      art: 'drownedDrip',
      pivot: [0.5, 0.5],
      // water running off the hat brim and the coat
      idle: loop(
        1.4,
        [[0, { y: 0, o: 0 }], [0.15, { y: 0, o: 1 }], [0.7, { y: 0.09, o: 1 }], [1, { y: 0.14, o: 0 }]],
        false,
        'ease-in',
      ),
      die: held(0.2, 'linear', [[0, { o: 1 }], [1, { o: 0 }]]),
    },
    {
      art: 'drownedAnchor',
      pivot: [0.42, 0.48],
      // it drags; heaved up over the shoulder, then brought down hard
      idle: loop(2.6, [[0, { rot: -2 }], [0.5, { rot: 3 }], [1, { rot: -2 }]]),
      attack: move(0.56, 'ease-out', [[0, { rot: -150, s: 1.05 }], [0.3, { rot: 24, s: 1.12 }], [0.48, { rot: 18, s: 1.08 }], [1, { rot: 0, s: 1 }]]),
      windup: held(0.34, 'ease-in-out', [[0, { rot: 0, s: 1 }], [0.5, { rot: -60 }], [1, { rot: -150, s: 1.05 }]]),
      die: held(0.7, 'ease-in', [[0, { rot: 0 }], [1, { x: -0.06, y: 0.1, rot: 50 }]]),
    },
  ],
  pivot: [0.5, 1],
  hurtPivot: [0.5, 0.6],
  // sways on its feet like a hanged man in the tide
  idle: loop(2.6, [[0, { rot: -2, sx: 1 }], [0.5, { rot: 2, sx: 1.02 }], [1, { rot: -2, sx: 1 }]]),
  // hauls itself up out of the sea
  enter: entrance(0.8, 'ease-out', [[0, { y: 0.5, sy: 0.7, rot: 8, o: 0 }], [0.3, { o: 1 }], [0.7, { y: -0.03, sy: 1.04, rot: -3 }], [1, { y: 0, s: 1, rot: 0 }]]),
  // lurches forward under the swing
  attack: move(0.56, 'ease-out', [[0, { x: 0.05, rot: 5 }], [0.3, { x: -0.46, rot: -9, sx: 1.05, sy: 0.95 }], [0.48, { x: -0.42, rot: -6 }], [1, { x: 0 }]]),
  // rocks back with the anchor overhead
  windup: held(0.34, 'ease-in-out', [[0, { x: 0 }], [1, { x: 0.05, rot: 5 }]]),
  hurt: FLINCH,
  // water squeezed out of the sodden coat
  bits: {
    at: [0.55, 0.4],
    size: 4,
    squares: [
      [0, 0, FOAM],
      [10, -12, SPRAY],
      [22, 2, FOAM],
      [4, -22, KELP],
      [28, -14, SPRAY],
    ],
    clip: held(0.44, 'ease-out', [[0, { o: 1, x: -6, y: 2, s: 0.6 }], [0.5, { o: 1, x: 10, y: -4 }], [1, { o: 0, x: 18, y: 14, s: 1.2 }]]),
  },
  // topples forward and goes down into the water
  die: held(0.8, 'ease-in', [[0, { b: 3, s: 1, o: 1 }], [0.2, { b: 1.1, rot: 4 }], [0.55, { rot: -14, y: 0 }], [0.8, { o: 0.9 }], [1, { b: 0.7, rot: -20, y: 0.3, sx: 1.1, sy: 0.6, o: 0 }]]),
};

/* ================================================================== */
/* The Lamp Keeper: holds the beacon high; flings its light, then the sea */
/* ================================================================== */
/** His lamp arm and the lamp move as one about his shoulder; the lamp also flares and gutters. */
const KEEPER_SHOULDER: Pivot = [0.42, 0.46];
type Pair = [arm: [number, Key][], lamp: [number, Key][]];
/** The same motion for the arm and the lamp, with filters (b, glow, gray, o) for the lamp alone. */
function lampKeys(keys: [number, Key][]): Pair {
  const arm = keys.map(([t, { b, glow, gray, o, ...k }]): [number, Key] => [t, k]);
  return [arm, keys];
}
const SWING = lampKeys([[0, { rot: 18, b: 1.4, glow: 12 }], [0.3, { rot: -42, b: 2.4, glow: 22 }], [0.5, { rot: -38, b: 1.8, glow: 16 }], [1, { rot: 0, b: 1, glow: 8 }]]);
const RAISE = lampKeys([[0, { rot: 0, b: 1, glow: 8 }], [1, { rot: 18, b: 1.4, glow: 12 }]]);
/** For the slam he holds the lamp back and out of the way. */
const BRACE = lampKeys([[0, { rot: 10, b: 1, glow: 8 }], [0.3, { rot: 14 }], [1, { rot: 0, b: 1, glow: 8 }]]);
const BRACE_UP = lampKeys([[0, { rot: 0 }], [1, { rot: 10 }]]);
const SINK = lampKeys([
  [0, { rot: 0, b: 1, glow: 8, o: 1 }],
  [0.12, { b: 0.6, glow: 2 }],
  [0.2, { b: 1.5, glow: 10 }],
  [0.3, { b: 0.5, glow: 0 }],
  [0.36, { b: 1.2, glow: 6 }],
  [0.46, { rot: -20, b: 0.4, glow: 0, gray: 0.8 }],
  [1, { rot: -95, b: 0.4, gray: 1 }],
]);
const keeper: FoeRig = {
  parts: [
    {
      art: 'keeperArmBack',
      pivot: [0.73, 0.4],
      // swings slowly; heaved overhead and slammed down on the floor
      idle: loop(3.2, [[0, { rot: -3 }], [0.5, { rot: 4 }], [1, { rot: -3 }]]),
      attackB: move(0.62, 'ease-out', [[0, { rot: -150 }], [0.3, { rot: 22 }], [0.46, { rot: 16 }], [1, { rot: 0 }]]),
      windupB: held(0.34, 'ease-in-out', [[0, { rot: 0 }], [1, { rot: -150 }]]),
      die: held(1.4, 'ease-in', [[0, { rot: 0 }], [0.5, { rot: 0 }], [1, { y: 0.1, rot: 30 }]]),
    },
    { art: 'keeperBody', pivot: [0.6, 0.6] },
    {
      art: 'keeperHead',
      pivot: [0.48, 0.38],
      // nods with his breathing; ducks into the swing; hangs as he goes down
      idle: loop(3.2, [[0, { rot: -2, y: 0 }], [0.5, { rot: 2, y: 0.008 }], [1, { rot: -2, y: 0 }]]),
      attack: move(0.6, 'ease-out', [[0, { rot: 6 }], [0.3, { rot: -8, x: -0.02 }], [1, { rot: 0, x: 0 }]]),
      attackB: move(0.62, 'ease-out', [[0, { rot: 8, y: -0.01 }], [0.3, { rot: -10, y: 0.02 }], [1, { rot: 0, y: 0 }]]),
      windup: held(0.3, 'ease-out', [[0, { rot: 0 }], [1, { rot: 6 }]]),
      windupB: held(0.34, 'ease-out', [[0, { rot: 0 }], [1, { rot: 8, y: -0.01 }]]),
      die: held(1.4, 'ease-in', [[0, { rot: 0 }], [0.4, { rot: 0 }], [1, { rot: -24, y: 0.04 }]]),
    },
    {
      art: 'keeperArmFront',
      pivot: KEEPER_SHOULDER,
      idle: loop(3.2, [[0, { rot: 3 }], [0.5, { rot: -3 }], [1, { rot: 3 }]]),
      attack: move(0.6, 'ease-out', SWING[0]),
      attackB: move(0.62, 'ease-out', BRACE[0]),
      windup: held(0.3, 'ease-out', RAISE[0]),
      windupB: held(0.34, 'ease-out', BRACE_UP[0]),
      die: held(1.4, 'linear', SINK[0]),
    },
    {
      art: 'keeperLamp',
      pivot: KEEPER_SHOULDER,
      glow: { color: LAMP, radius: 8 },
      // the flame flickers; it flares as he flings its light, and gutters out as he goes down
      idle: clip(
        3.2,
        'ease-in-out',
        [[0, { rot: 3, glow: 9 }], [0.2, { glow: 12 }], [0.27, { glow: 8 }], [0.5, { rot: -3, glow: 11 }], [0.62, { glow: 8 }], [0.7, { glow: 12 }], [1, { rot: 3, glow: 9 }]],
        { loop: true, scaled: false, glowColor: LAMP },
      ),
      attack: clip(0.6, 'ease-out', SWING[1], { glowColor: LAMP }),
      attackB: clip(0.62, 'ease-out', BRACE[1], { glowColor: LAMP }),
      windup: clip(0.3, 'ease-out', RAISE[1], { hold: true, glowColor: LAMP }),
      windupB: clip(0.34, 'ease-out', BRACE_UP[1], { hold: true, glowColor: LAMP }),
      die: clip(1.4, 'linear', SINK[1], { hold: true, glowColor: LAMP }),
    },
  ],
  pivot: [0.5, 1],
  hurtPivot: [0.5, 0.55],
  // slow, heavy breathing
  idle: loop(3.2, [[0, { s: 1 }], [0.5, { sx: 1.015, sy: 1.02 }], [1, { s: 1 }]]),
  // rises out of the flooded floor, lamp first
  enter: entrance(1, 'ease-out', [[0, { y: 0.75, o: 0 }], [0.25, { o: 1 }], [0.75, { y: -0.03 }], [0.9, { y: 0.01 }], [1, { y: 0 }]]),
  // leans into the swing of the lamp
  attack: move(0.6, 'ease-out', [[0, { x: 0.02, rot: 2 }], [0.3, { x: -0.1, rot: -4 }], [0.5, { x: -0.08, rot: -3 }], [1, { x: 0 }]]),
  // rears up and crashes down on the floor
  attackB: move(0.62, 'linear', [
    [0, { y: -0.05, rot: 3, sy: 1.04, ease: 'ease-in' }],
    [0.3, { x: -0.14, y: 0.02, rot: -4, sx: 1.08, sy: 0.9, ease: 'ease-out' }],
    [0.46, { x: -0.12, y: 0, sx: 1.03, sy: 0.96 }],
    [1, { x: 0, s: 1 }],
  ]),
  // lamp lifted high; or drawn up to his full height
  windup: held(0.3, 'ease-out', [[0, { x: 0 }], [1, { x: 0.02, rot: 2 }]]),
  windupB: held(0.34, 'ease-out', [[0, { s: 1 }], [1, { y: -0.05, rot: 3, sy: 1.04 }]]),
  // a hit shudders through all that weight
  hurt: move(0.32, 'ease-out', [[0, { b: 2.2, x: 0.02 }], [0.4, { x: -0.01 }], [1, { x: 0 }]]),
  // the lamp gutters out, and he sinks back into the sea
  die: held(1.4, 'linear', [
    [0, { b: 3, y: 0, s: 1, o: 1 }],
    [0.1, { b: 1, x: 0.02 }],
    [0.2, { x: -0.02 }],
    [0.3, { x: 0.01 }],
    [0.42, { x: 0, y: 0, ease: 'ease-in' }],
    [0.85, { o: 0.9 }],
    [1, { b: 0.6, y: 0.4, sx: 1.06, sy: 0.7, o: 0 }],
  ]),
};

/** How the beacon tower's monsters move (see foes.ts and rigKit.ts). */
export const BEACON_RIGS: Record<string, FoeRig> = { crab, jelly, drowned, keeper };

/* ================================================================== */
/* What their attacks do to the climber                                 */
/* ================================================================== */
type Box = [number, number, number, number];

/** Water thrown up and falling back (GOO_BURST that drops). */
const SPLASH: Keys = [[0, { o: 0, s: 0.3, y: 0 }], [0.2, { o: 1 }], [0.55, { s: 1.2, y: -6 }], [1, { o: 0, s: 1.45, y: 26 }]];

/** The crab's pincer: two jaws close on the climber, and shell and water fly. */
function crabSnap(): FxNode[] {
  const jaw = (side: 1 | -1): FxNode =>
    at(0, 0, [bit('slash', 112, { tone: FOAM, rest: { rot: 90 * side } })], {
      clip: fx(0.3, 'ease-in', [[0, { o: 0, x: 14, y: -72 * side }], [0.25, { o: 1 }], [0.55, { o: 1, x: 0, y: -18 * side, ease: 'ease-out' }], [0.7, { y: -24 * side }], [1, { o: 0, y: -24 * side }]], 0.12),
    });
  return [
    jaw(1),
    jaw(-1),
    { box: [-56, -56, 112, 112], paint: { sprite: 'impact', ink: SPRAY }, clip: fx(0.3, 'ease-out', IMPACT, 0.27) },
    { box: [-4, -4, 8, 8], paint: { squares: [[0, 0, SHELL], [-38, -26, FOAM], [30, -40, SHELL], [-48, 12, SPRAY], [42, 14, FOAM], [-10, -54, '#6f8f86']] }, clip: fx(0.4, 'ease-out', SPLASH, 0.27) },
  ];
}

/** The jelly's sting: forks of lightning flicker on the climber, with sparks. */
function jellyZap(): FxNode[] {
  const fork = (x: number, y: number, rot: number, size: number, d: number): FxNode =>
    at(x, y, [{ box: [-size / 2, -size / 2, size, size], rest: { rot }, paint: { sprite: 'lightning' } }], {
      glow: [STORM, 6],
      clip: fx(0.32, 'steps', [[0, { o: 0 }], [0.12, { o: 1 }], [0.3, { o: 0.2 }], [0.42, { o: 1, x: 3 }], [0.62, { o: 0 }], [0.74, { o: 0.8, x: -2 }], [0.86, { o: 0 }], [1, { o: 0 }]], d),
    });
  return [
    fork(-20, -24, 20, 96, 0.14),
    fork(26, 10, -35, 80, 0.17),
    fork(-8, 34, 70, 64, 0.2),
    { box: [-44, -44, 88, 88], glow: [STORM, 8], paint: { sprite: 'burst' }, clip: fx(0.26, 'ease-out', [[0, { o: 0, s: 0.3 }], [0.25, { o: 1, s: 1 }], [1, { o: 0, s: 1.4 }]], 0.15) },
    { box: [-3, -3, 6, 6], glow: [STORM, 4], paint: { squares: [[0, 0, '#effcff'], [-30, -36, SPARK], [34, -22, STORM], [-40, 18, STORM], [26, 34, SPARK], [6, -48, '#effcff']] }, clip: fx(0.36, 'steps', [[0, { o: 0, s: 0.5 }], [0.2, { o: 1, s: 1 }], [0.5, { o: 0.4, s: 1.3 }], [0.7, { o: 1, s: 1.5 }], [1, { o: 0, s: 1.7 }]], 0.16) },
  ];
}

/** The anchor coming down: a heavy thud, sea water thrown everywhere, and a puddle at the climber's feet. */
function anchorSlam(): FxNode[] {
  return [
    { box: [-78, -78, 156, 156], paint: { sprite: 'impact', ink: FOAM }, clip: fx(0.36, 'ease-out', IMPACT, 0.18) },
    { box: [-5, -5, 10, 10], paint: { squares: [[0, 0, FOAM], [-46, -34, SPRAY], [-22, -62, FOAM], [32, -48, SPRAY], [56, -10, FOAM], [-60, 10, '#5fa8a8'], [24, 28, SPRAY], [-16, 40, FOAM]] }, clip: fx(0.46, 'ease-out', SPLASH, 0.2) },
    { box: [-60, 64, 120, 8], paint: { fill: '#5fa8a8', outline: [3, '#2c5452'] }, clip: fx(0.6, 'ease-out', [[0, { o: 0, sx: 0.2 }], [0.2, { o: 0.85, sx: 1 }], [0.7, { o: 0.7 }], [1, { o: 0, sx: 1.2 }]], 0.22) },
  ];
}

/** Yellow lamplight, bright at the core and clear at the edges, across a beam. */
const BEAM: Grad = { angle: 180, stops: [[0, clear(LAMP)], [0.25, 'rgba(255, 210, 122, 0.55)'], [0.5, 'rgba(255, 243, 214, 0.95)'], [0.75, 'rgba(255, 210, 122, 0.55)'], [1, clear(LAMP)]] };

/** The keeper flings the lamp's light: a widening beam from the lamp onto the climber, and a flash where it lands. */
function lampBeam(p: FoeFxParams): FxNode[] {
  // where the lamp is at the end of the swing: just in front of him, a little above his middle
  const dx = p.left + p.size * 0.06 - HERO_X;
  const dy = HERO_Y - (p.feet + p.size * 0.6);
  const len = Math.hypot(dx, dy);
  const rot = (Math.atan2(dy, dx) * 180) / Math.PI;
  // the beam is stepped wider toward the climber, like the lamp's own pixels
  const steps = [0, 1, 2, 3].map((i): FxNode => {
    const w = 22 + i * 24;
    const x0 = (len * i) / 4;
    return {
      box: [-x0 - len / 4 - 6, -w / 2, len / 4 + 6, w] as Box,
      origin: [1, 0.5],
      paint: { fill: BEAM },
      clip: fx(0.36, 'ease-out', [[0, { o: 0 }], [0.2, { o: 0.95 }], [0.6, { o: 0.8 }], [1, { o: 0 }]], 0.15 + i * 0.03),
    };
  });
  return [
    at(dx, dy, steps, { rest: { rot }, glow: ['#ffb84a', 8] }),
    at(dx, dy, [{ box: [-30, -30, 60, 60], paint: { sprite: 'impact', ink: SPARK }, clip: fx(0.3, 'ease-out', IMPACT, 0.12) }]),
    { box: [-72, -72, 144, 144], glow: ['#ffb84a', 10], paint: { sprite: 'impact', ink: SPARK }, clip: fx(0.36, 'ease-out', IMPACT, 0.24) },
    { box: [-60, -60, 120, 120], paint: { ring: 6, color: LAMP }, clip: fx(0.4, 'ease-out', [[0, { o: 0, rot: 45, s: 0.3 }], [0.15, { o: 0.9 }], [1, { o: 0, rot: 45, s: 1.8 }]], 0.24) },
  ];
}

/** Sea water, foam on top and dark below, for the keeper's wave. */
const WAVE: Grad = { angle: 180, stops: [[0, FOAM], [0.1, FOAM], [0.1, '#8fd0c8'], [0.26, '#8fd0c8'], [0.26, '#4f9a9e'], [0.6, '#2f6e80'], [1, '#1f4660']] };

/** The keeper's slam: the sea rises in a wave from his side, crashes over the climber and leaves foam everywhere. */
function tidalSlam(): FxNode[] {
  // columns of water rising one after another toward the climber, the last one tallest; their feet all on the floor
  const rise: [number, number, number, number][] = [
    [210, 70, 0.14, 0],
    [146, 112, 0.18, -4],
    [82, 158, 0.22, -10],
    [18, 204, 0.26, -26],
  ];
  return [
    ...rise.map(([x, h, d, lean]): FxNode => ({
      box: [x - 36, 72 - h, 72, h] as Box,
      origin: [0.5, 1],
      paint: { fill: WAVE, outline: [3, '#14232b'] },
      clip: fx(0.4, 'ease-out', [[0, { o: 1, sy: 0 }], [0.4, { o: 1, sy: 1, rot: 0 }], [0.7, { o: 1, sy: 0.9, rot: lean }], [1, { o: 0, sy: 0.3, rot: lean * 1.6 }]], d),
    })),
    // the crest breaks over the climber
    { box: [-84, -84, 168, 168], paint: { sprite: 'impact', ink: FOAM }, clip: fx(0.36, 'ease-out', IMPACT, 0.36) },
    { box: [-5, -5, 10, 10], paint: { squares: [[0, -40, FOAM], [-44, -60, FOAM], [-70, -20, SPRAY], [36, -66, FOAM], [62, -30, SPRAY], [-26, 10, FOAM], [20, -8, SPRAY], [-56, 30, FOAM], [48, 22, FOAM]] }, clip: fx(0.5, 'ease-in', [[0, { o: 0, y: -10, s: 0.6 }], [0.15, { o: 1 }], [1, { o: 0, y: 60, s: 1.2 }]], 0.36) },
    { box: [-90, 64, 180, 8], paint: { fill: '#4f9a9e', outline: [3, '#14232b'] }, clip: fx(0.6, 'ease-out', [[0, { o: 0, sx: 0.2 }], [0.2, { o: 0.85, sx: 1 }], [0.7, { o: 0.7 }], [1, { o: 0, sx: 1.25 }]], 0.4) },
  ];
}

/** What each of the beacon tower's monsters does to the climber when it attacks (see foeFx in effects.ts). */
export const BEACON_FOE_FX: Record<string, (p: FoeFxParams) => FxNode[]> = {
  crab: crabSnap,
  jelly: jellyZap,
  drowned: anchorSlam,
  // odd attacks are the lamp's light, even ones the sea (as the warden's fist and bell)
  keeper: (p) => (p.seq % 2 ? lampBeam(p) : tidalSlam()),
};

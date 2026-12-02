import { clip, NONE, still } from './anim';
import type { Clip, Key } from './anim';
import type { FoeRig } from './figure';

/**
 * Every enemy, drawn on the scene canvas. Each rig started as the enemy's
 * CSS animation (the game drew enemies from DOM parts and keyframes before
 * it had a canvas), written as clips (see anim.ts) on the same layers (see
 * figure.ts). The comments keep the names of the keyframes each clip came
 * from.
 *
 * Translations are fractions of the enemy's box, angles degrees. Clips run at
 * the game speed unless `scaled: false` (idle loops and entrances).
 */

type Keys = [number, Key][];
/** An idle loop: wall time, forever. */
const loop = (dur: number, keys: Keys, alternate = false, ease: Clip['ease'] = 'ease-in-out') => clip(dur, ease, keys, { loop: true, alternate, scaled: false });
/** An entrance: wall time, once. */
const entrance = (dur: number, ease: Clip['ease'], keys: Keys) => clip(dur, ease, keys, { scaled: false });
/** A move at the game speed, once. */
const move = (dur: number, ease: Clip['ease'], keys: Keys) => clip(dur, ease, keys);
/** A move at the game speed that keeps its last frame (wind-ups, deaths). */
const held = (dur: number, ease: Clip['ease'], keys: Keys) => clip(dur, ease, keys, { hold: true });

/** The flinch every enemy has unless it has its own (foeFlinch). */
const FLINCH = move(0.34, 'ease-out', [
  [0, { b: 2.8, x: 0.06 }],
  [0.35, { x: -0.03 }],
  [0.65, { b: 1.2, x: 0.02 }],
  [1, { x: 0 }],
]);

/* ================================================================== */
/* Gloom Slime: a jiggling blob that coils up and jumps on you          */
/* ================================================================== */
const slime: FoeRig = {
  parts: [
    { art: 'slimeBody', pivot: [0.5, 0.5] },
    {
      art: 'slimeFace',
      pivot: [0.48, 0.52],
      // slimeLook: looks around now and then, and blinks
      idle: loop(4.6, [
        [0, { x: 0, sy: 1 }],
        [0.38, { x: 0, sy: 1 }],
        [0.44, { x: -0.05, sy: 1 }],
        [0.6, { x: -0.05, sy: 1 }],
        [0.66, { x: 0.03, sy: 1 }],
        [0.78, { x: 0.03, sy: 1 }],
        [0.8, { x: 0.03, sy: 0.12 }],
        [0.83, { x: 0, sy: 1 }],
        [1, { x: 0, sy: 1 }],
      ]),
      // slimeGlare, slimeSquint, slimeFaceSink
      attack: move(0.44, 'ease-out', [
        [0, { x: -0.06, y: 0.06 }],
        [0.45, { x: -0.08, y: 0.1 }],
        [1, { x: 0, y: 0 }],
      ]),
      windup: held(0.26, 'ease-out', [
        [0, { x: 0, y: 0 }],
        [1, { x: -0.06, y: 0.06 }],
      ]),
      die: held(0.4, 'ease-in', [
        [0, { y: 0, sy: 1, o: 1 }],
        [1, { y: 0.16, sy: 0.4, o: 0 }],
      ]),
    },
  ],
  pivot: [0.5, 1],
  hurtPivot: [0.5, 1],
  // slimeJiggle
  idle: loop(1.3, [
    [0, { sx: 1.05, sy: 0.94 }],
    [0.5, { sx: 0.96, sy: 1.05 }],
    [1, { sx: 1.05, sy: 0.94 }],
  ]),
  // slimeDrop: drops from the ceiling and splats
  enter: entrance(0.55, 'linear', [
    [0, { y: -3.3, sx: 0.8, sy: 1.3, ease: 'ease-in' }],
    [0.52, { y: 0, sx: 0.82, sy: 1.25, ease: 'ease-out' }],
    [0.68, { sx: 1.38, sy: 0.58 }],
    [0.84, { sx: 0.94, sy: 1.08 }],
    [1, { s: 1 }],
  ]),
  // slimePounce: one long hop onto the climber
  attack: move(0.44, 'ease-out', [
    [0, { sx: 1.24, sy: 0.66 }],
    [0.22, { x: -0.58, y: -0.58, sx: 0.84, sy: 1.22 }],
    [0.45, { x: -1.2, sx: 1.34, sy: 0.6 }],
    [0.62, { x: -1.06, y: -0.1, sx: 0.95, sy: 1.08 }],
    [1, { s: 1 }],
  ]),
  // slimeCoil: coils down flat, eyes on the target
  windup: held(0.26, 'ease-out', [
    [0, { s: 1 }],
    [1, { sx: 1.24, sy: 0.66 }],
  ]),
  // slimeWobble: wobbles like jelly
  hurt: move(0.44, 'ease-out', [
    [0, { b: 2.6, x: 0.05, sx: 0.82, sy: 1.2 }],
    [0.3, { x: 0.07, sx: 1.2, sy: 0.84 }],
    [0.55, { b: 1.1, x: 0.03, sx: 0.92, sy: 1.08 }],
    [0.78, { sx: 1.05, sy: 0.96 }],
    [1, { s: 1 }],
  ]),
  // foeBits: and sheds drops
  bits: {
    at: [0.6, 0.46],
    size: 5,
    squares: [
      [0, 0, '#6fdc5c'],
      [12, -13, '#c9f7a8'],
      [23, 3, '#6fdc5c'],
      [5, -25, '#2f8f4a'],
      [31, -15, '#6fdc5c'],
    ],
    clip: held(0.42, 'ease-out', [
      [0, { o: 1, x: -7, y: 4, s: 0.5 }],
      [1, { o: 0, x: 17, y: -5, s: 1.5 }],
    ]),
  },
  // slimeMelt: melts into a puddle
  die: held(0.62, 'ease-in', [
    [0, { b: 3, s: 1, o: 1 }],
    [0.25, { b: 1.3, sx: 1.12, sy: 0.84 }],
    [0.8, { o: 0.9 }],
    [1, { b: 1, sx: 1.75, sy: 0.05, o: 0 }],
  ]),
};

/* ================================================================== */
/* Belfry Bat: always beating its wings; dives and bites                */
/* ================================================================== */
const bat: FoeRig = {
  parts: [
    {
      art: 'batWingL',
      pivot: [0.33, 0.39],
      // batFlapL, batWingsUpL, and folded while it falls
      idle: loop(0.26, [[0, { rot: 24, sx: 1 }], [1, { rot: -30, sx: 0.8 }]], true),
      windup: held(0.22, 'ease-out', [[0, { rot: 0 }], [1, { rot: 26 }]]),
      die: still({ rot: -58, sx: 0.7 }),
    },
    {
      art: 'batWingR',
      pivot: [0.67, 0.39],
      idle: loop(0.26, [[0, { rot: -24, sx: 1 }], [1, { rot: 30, sx: 0.8 }]], true),
      windup: held(0.22, 'ease-out', [[0, { rot: 0 }], [1, { rot: -26 }]]),
      die: still({ rot: 58, sx: 0.7 }),
    },
    { art: 'batBody', pivot: [0.5, 0.5] },
  ],
  pivot: [0.5, 0.5],
  hurtPivot: [0.5, 0.5],
  // batBob
  idle: loop(1.1, [[0, { y: 0 }], [0.5, { y: -0.11 }], [1, { y: 0 }]]),
  // batSwoopIn: swoops in from the rafters
  enter: entrance(0.55, 'ease-out', [
    [0, { x: 1.5, y: -1.7, s: 0.55, rot: -20, o: 0 }],
    [0.25, { o: 1 }],
    [0.65, { x: -0.14, y: 0.16, s: 1.05, rot: -8 }],
    [1, { s: 1, o: 1 }],
  ]),
  // batDive: a diving bite and back up
  attack: move(0.4, 'ease-in-out', [
    [0, { x: 0.12, y: -0.18, rot: 14 }],
    [0.38, { x: -1.08, y: 0.44, rot: -26 }],
    [0.54, { x: -0.98, y: 0.36, rot: -10 }],
    [1, { x: 0 }],
  ]),
  // batRear: rears back with wings high
  windup: held(0.22, 'ease-out', [[0, { x: 0 }], [1, { x: 0.12, y: -0.18, rot: 14 }]]),
  // batTumble: knocked into a tumble
  hurt: move(0.44, 'ease-out', [
    [0, { b: 2.8, x: 0.04, rot: 0 }],
    [0.3, { x: 0.16, y: -0.12, rot: 42 }],
    [0.62, { b: 1.1, x: 0.11, y: 0.05, rot: -14 }],
    [1, { x: 0 }],
  ]),
  // batFall: spins down to the floor with its wings folded
  die: held(0.64, 'ease-in', [
    [0, { b: 3, s: 1, o: 1 }],
    [0.2, { b: 1.2, x: 0.06, y: -0.1, rot: 60, s: 1 }],
    [0.82, { o: 1 }],
    [1, { b: 0.7, x: 0.22, y: 0.66, rot: 560, s: 0.7, o: 0 }],
  ]),
};

/* ================================================================== */
/* Bone Guard: loose-jointed; a chattering skull and an overhead club   */
/* ================================================================== */
const bones: FoeRig = {
  parts: [
    {
      art: 'bonesBody',
      pivot: [0.5, 1],
      // bonesCrunch, bonesHeap
      hurt: move(0.36, 'ease-out', [[0, { s: 1 }], [0.3, { sx: 1.04, sy: 0.92 }], [1, { s: 1 }]]),
      die: held(0.4, 'ease-in', [[0, { s: 1 }], [1, { sx: 1.25, sy: 0.16 }]]),
    },
    {
      art: 'bonesWeapon',
      pivot: [0.359, 0.391],
      // bonesTap, bonesSmash, bonesRaise, bonesJolt, bonesDrop
      idle: loop(1.7, [[0, { rot: 2 }], [0.5, { rot: -6 }], [1, { rot: 2 }]]),
      attack: move(0.42, 'ease-out', [[0, { rot: 58 }], [0.36, { rot: -118 }], [0.56, { rot: -104 }], [1, { rot: 0 }]]),
      windup: held(0.24, 'ease-out', [[0, { rot: 0 }], [1, { rot: 58 }]]),
      hurt: move(0.36, 'ease-out', [[0, { rot: 0 }], [0.3, { rot: 16 }], [1, { rot: 0 }]]),
      die: held(0.5, 'ease-in', [[0, { rot: 0 }], [1, { x: -0.06, y: 0.22, rot: -96 }]]),
    },
    {
      art: 'bonesSkull',
      pivot: [0.484, 0.31],
      // skullLand as the guard rises, then bonesChatter
      idle: [
        entrance(0.65, 'linear', [
          [0, { y: -3.3, rot: -40, o: 0, ease: 'ease-in' }],
          [0.5, { y: -3.3, rot: -40, o: 0, ease: 'ease-in' }],
          [0.51, { o: 1 }],
          [0.84, { y: 0, rot: 0, o: 1 }],
          [0.92, { y: -0.09, rot: 6 }],
          [1, { y: 0, rot: -3, o: 1 }],
        ]),
        clip(
          2.6,
          'ease-in-out',
          [
            [0, { y: 0, rot: -3 }],
            [0.35, { y: -0.04, rot: 3 }],
            [0.68, { y: -0.01, rot: -2 }],
            [0.72, { y: -0.04, rot: -2 }],
            [0.76, { y: 0, rot: -2 }],
            [0.8, { y: -0.04, rot: -2 }],
            [0.84, { y: 0, rot: -2 }],
            [0.88, { y: -0.04, rot: -2 }],
            [0.92, { y: 0, rot: -2 }],
            [1, { y: 0, rot: -3 }],
          ],
          { loop: true, scaled: false, delay: 0.65 },
        ),
      ],
      // bonesWhip, bonesTilt, skullPop, skullOff
      attack: move(0.42, 'ease-out', [[0, { rot: 8 }], [0.36, { x: 0.05, y: -0.07, rot: 14 }], [0.6, { x: -0.03, y: 0.02, rot: -10 }], [1, { rot: 0 }]]),
      windup: held(0.24, 'ease-out', [[0, { rot: 0 }], [1, { rot: 8 }]]),
      hurt: move(0.44, 'ease-out', [[0, { y: 0 }], [0.32, { y: -0.3, rot: 24 }], [0.68, { y: 0, rot: -4 }], [0.82, { y: -0.07, rot: 3 }], [1, { y: 0 }]]),
      die: held(0.66, 'linear', [
        [0, { x: 0, ease: 'ease-out' }],
        [0.35, { x: 0.34, y: -0.46, rot: 160, ease: 'ease-in' }],
        [0.7, { x: 0.62, y: 0.6, rot: 330, ease: 'ease-out' }],
        [0.85, { x: 0.72, y: 0.46, rot: 400, ease: 'ease-in' }],
        [1, { x: 0.82, y: 0.6, rot: 450 }],
      ]),
    },
  ],
  pivot: [0.5, 1],
  hurtPivot: [0.5, 0.5],
  // bonesSway
  idle: loop(1.7, [[0, { rot: -1.6 }], [0.5, { rot: 1.6 }], [1, { rot: -1.6 }]]),
  // bonesRise: pulls itself up out of the floor
  enter: entrance(0.6, 'ease-out', [[0, { sx: 1.15, sy: 0 }], [0.55, { sx: 0.94, sy: 1.1 }], [0.75, { sx: 1.03, sy: 0.97 }], [1, { s: 1 }]]),
  // bonesStep: steps in and brings the club down
  attack: move(0.42, 'ease-out', [[0, { x: 0.04, rot: 6 }], [0.36, { x: -0.72, rot: -11 }], [0.56, { x: -0.68, rot: -7 }], [1, { x: 0 }]]),
  // bonesLean: club back over the shoulder
  windup: held(0.24, 'ease-out', [[0, { x: 0 }], [1, { x: 0.04, rot: 6 }]]),
  // bonesRattle: rattles
  hurt: move(0.36, 'steps', [
    [0, { b: 2.8, x: 0.06 }],
    [0.16, { b: 2, x: -0.03 }],
    [0.32, { b: 1.3, x: 0.05 }],
    [0.48, { b: 1, x: -0.02 }],
    [0.64, { x: 0.03 }],
    [0.8, { x: -0.01 }],
    [1, { x: 0 }],
  ]),
  // bonesGone: falls apart
  die: held(0.66, 'ease-in', [[0, { b: 3, s: 1, o: 1 }], [0.2, { b: 1 }], [0.78, { o: 1 }], [1, { s: 1, o: 0 }]]),
};

/* ================================================================== */
/* Lantern Wraith: half there; burns you from a distance               */
/* ================================================================== */
const LANTERN_GLOW = { color: '#ffe9a8', radius: 6 };
const wraith: FoeRig = {
  parts: [
    {
      art: 'wraithBody',
      pivot: [0.5, 0.5],
      // wraithFlicker
      idle: loop(3.4, [[0, { o: 1 }], [0.62, { o: 0.7 }], [0.66, { o: 1 }], [0.7, { o: 0.55 }], [0.74, { o: 1 }], [1, { o: 1 }]], false, 'steps'),
    },
    {
      art: 'wraithLantern',
      pivot: [0.109, 0.547],
      glow: LANTERN_GLOW,
      // lanternSwing, lanternSpit, lanternFlare, lanternFall
      idle: loop(1.8, [[0, { rot: -16 }], [0.5, { rot: 16 }], [1, { rot: -16 }]]),
      attack: move(0.38, 'ease-out', [
        [0, { x: -0.04, y: -0.24, s: 1.55, b: 1.7, glow: 16 }],
        [0.3, { x: -0.26, y: -0.08, s: 1.8, b: 2.4, glow: 22 }],
        [1, { s: 1, b: 1, glow: 6 }],
      ]),
      windup: held(0.26, 'ease-out', [[0, { s: 1, b: 1, glow: 6 }], [1, { x: -0.04, y: -0.24, s: 1.55, b: 1.7, glow: 16 }]]),
      die: held(0.6, 'ease-in', [[0, { y: 0, b: 1 }], [1, { y: 1.2, rot: 120, b: 0.4, gray: 1 }]]),
    },
  ],
  pivot: [0.5, 0.5],
  hurtPivot: [0.5, 0.5],
  // wraithDrift
  idle: loop(2.6, [[0, { y: 0, skew: -3 }], [0.5, { y: -0.11, skew: 3 }], [1, { y: 0, skew: -3 }]]),
  // wraithAppear: flickers into being
  enter: entrance(0.65, 'steps', [
    [0, { o: 0, s: 1.25 }],
    [0.18, { o: 0.5, s: 1.2 }],
    [0.3, { o: 0.1, s: 1.15 }],
    [0.46, { o: 0.7, s: 1.1 }],
    [0.6, { o: 0.25, s: 1.05 }],
    [0.76, { o: 0.9, s: 1 }],
    [1, { o: 1, s: 1 }],
  ]),
  // wraithThrust: thrusts the lantern out and it spits fire
  attack: move(0.38, 'ease-out', [[0, { x: 0.06, skew: 5 }], [0.3, { x: -0.14, skew: -8 }], [1, { x: 0 }]]),
  // wraithLean: lifts the lantern and it flares
  windup: held(0.26, 'ease-out', [[0, { x: 0 }], [1, { x: 0.06, skew: 5 }]]),
  // wraithWaver: the hit passes half through it
  hurt: move(0.44, 'steps', [
    [0, { b: 2.6, o: 0.9, x: 0.08, skew: 14 }],
    [0.2, { b: 1.4, o: 0.25, x: 0.1, skew: -10 }],
    [0.4, { o: 0.85, x: 0.06, skew: 8 }],
    [0.6, { o: 0.35, x: 0.03, skew: -5 }],
    [0.8, { o: 0.9, x: 0 }],
    [1, { o: 1, x: 0 }],
  ]),
  // wraithFade: thins out upward
  die: held(0.64, 'ease-in', [[0, { b: 2.6, s: 1, o: 1 }], [0.3, { b: 1.2, o: 0.8 }], [1, { b: 1, y: -0.34, sx: 0.5, sy: 1.6, o: 0 }]]),
};

/* ================================================================== */
/* The Bell Warden: slow and enormous; slams, then tolls                */
/* ================================================================== */
const warden: FoeRig = {
  parts: [
    {
      art: 'wardenArmR',
      pivot: [0.844, 0.5],
      // wardenArmR, wardenArmsDownR, wardenArmsUpR, wardenArmOffR
      idle: loop(3, [[0, { rot: -3 }], [0.5, { rot: 4 }], [1, { rot: -3 }]]),
      attackB: move(0.62, 'ease-out', [[0, { rot: -122 }], [0.4, { rot: -112 }], [1, { rot: 0 }]]),
      windupB: held(0.3, 'ease-out', [[0, { rot: 0 }], [1, { rot: -122 }]]),
      die: held(1.3, 'ease-in', [[0, { rot: 0 }], [0.45, { rot: 0 }], [1, { x: 0.12, y: 0.34, rot: 70 }]]),
    },
    { art: 'wardenBody', pivot: [0.5, 0.5] },
    {
      art: 'wardenRunes',
      pivot: [0.5, 0.5],
      glow: { color: '#ff5d6c' },
      // runePulse; dark once it falls
      idle: loop(1.5, [[0, { o: 0.5, glow: 0 }], [0.5, { o: 1, glow: 6 }], [1, { o: 0.5, glow: 0 }]]),
      die: still({ o: 0 }),
    },
    {
      art: 'wardenArmL',
      pivot: [0.156, 0.5],
      // wardenArmL, wardenFist, wardenArmsDownL, wardenFistUp, wardenArmsUpL, wardenArmOffL
      idle: loop(3, [[0, { rot: 3 }], [0.5, { rot: -4 }], [1, { rot: 3 }]]),
      attack: move(0.52, 'ease-out', [[0, { rot: 152, s: 1.2 }], [0.34, { rot: 38, s: 1.7 }], [0.56, { rot: 44, s: 1.6 }], [1, { rot: 0, s: 1 }]]),
      attackB: move(0.62, 'ease-out', [[0, { rot: 122 }], [0.4, { rot: 112 }], [1, { rot: 0 }]]),
      windup: held(0.3, 'ease-out', [[0, { rot: 0, s: 1 }], [1, { rot: 152, s: 1.2 }]]),
      windupB: held(0.3, 'ease-out', [[0, { rot: 0 }], [1, { rot: 122 }]]),
      die: held(1.3, 'ease-in', [[0, { rot: 0 }], [0.45, { rot: 0 }], [1, { x: -0.12, y: 0.34, rot: -70 }]]),
    },
    {
      art: 'wardenBell',
      pivot: [0.5, 0.42],
      glow: { color: '#ffc94a' },
      // bellSway, bellToll, bellBack, bellClang, bellFall
      idle: loop(3, [[0, { rot: -4 }], [0.5, { rot: 4 }], [1, { rot: -4 }]]),
      attackB: move(0.62, 'ease-in-out', [
        [0, { rot: 24, s: 1.1, b: 1.3 }],
        [0.22, { rot: -32, s: 1.2, b: 1.9, glow: 12 }],
        [0.42, { rot: 26, s: 1.2, b: 1.6, glow: 10 }],
        [0.6, { rot: -18, s: 1.12 }],
        [0.78, { rot: 9, s: 1.05 }],
        [1, { rot: 0, s: 1, b: 1 }],
      ]),
      windupB: held(0.3, 'ease-out', [[0, { rot: 0, s: 1, b: 1 }], [1, { rot: 24, s: 1.1, b: 1.3 }]]),
      hurt: move(0.4, 'ease-out', [[0, { rot: 0 }], [0.2, { rot: 11 }], [0.45, { rot: -8 }], [0.7, { rot: 4 }], [1, { rot: 0 }]]),
      die: held(1.3, 'linear', [
        [0, { x: 0 }],
        [0.3, { x: 0 }],
        [0.36, { x: -0.04, y: -0.08, rot: -20, ease: 'ease-in' }],
        [0.62, { x: -0.46, y: 0.66, rot: -150, ease: 'ease-out' }],
        [0.76, { x: -0.62, y: 0.5, rot: -210, ease: 'ease-in' }],
        [1, { x: -0.8, y: 0.66, rot: -270 }],
      ]),
    },
  ],
  pivot: [0.5, 1],
  hurtPivot: [0.5, 0.5],
  // wardenBreath
  idle: loop(3, [[0, { s: 1 }], [0.5, { sx: 1.015, sy: 1.025 }], [1, { s: 1 }]]),
  // wardenLand: drops out of the belfry and lands hard
  enter: entrance(0.75, 'linear', [
    [0, { y: -2.5, s: 1, ease: 'ease-in' }],
    [0.48, { y: 0, s: 1, ease: 'ease-out' }],
    [0.6, { sx: 1.14, sy: 0.84 }],
    [0.78, { sx: 0.97, sy: 1.04 }],
    [1, { s: 1 }],
  ]),
  // wardenSlam: a fist brought down from overhead
  attack: move(0.52, 'ease-out', [[0, { x: 0.02, rot: 3 }], [0.34, { x: -0.3, rot: -8, sx: 1.05, sy: 0.94 }], [0.56, { x: -0.27, rot: -6 }], [1, { x: 0 }]]),
  // wardenHeave: rings the bell it wears for a head
  attackB: move(0.62, 'ease-out', [[0, { y: 0 }], [0.2, { y: -0.05, sx: 0.98, sy: 1.04 }], [0.4, { y: 0, sx: 1.04, sy: 0.96 }], [1, { s: 1 }]]),
  // wardenLoom: fist overhead; for the toll it stands still and throws its head back
  windup: held(0.3, 'ease-out', [[0, { x: 0 }], [1, { x: 0.02, rot: 3 }]]),
  windupB: NONE,
  // wardenShudder: barely moves, but the bell rings
  hurt: move(0.3, 'ease-out', [[0, { b: 2.2, x: 0.02 }], [0.4, { x: -0.01 }], [1, { x: 0 }]]),
  // wardenCrumble: shakes, the bell falls off, and the rest comes down after it
  die: held(1.3, 'linear', [
    [0, { b: 3, x: 0, s: 1, o: 1 }],
    [0.08, { b: 1, x: 0.03 }],
    [0.16, { x: -0.03 }],
    [0.24, { b: 2, x: 0.03 }],
    [0.32, { b: 1, x: -0.02 }],
    [0.4, { x: 0.02 }],
    [0.48, { b: 1.8, x: 0, ease: 'ease-in' }],
    [0.85, { b: 0.8, o: 1 }],
    [1, { b: 0.6, sx: 1.2, sy: 0.12, o: 0 }],
  ]),
};

/* ================================================================== */
/* Fang Spider: skitters on the spot; drops on a thread, lunges to bite  */
/* ================================================================== */
const spider: FoeRig = {
  parts: [
    {
      art: 'spiderLegs',
      pivot: [0.5, 0.56],
      // spiderLegs, spiderGather
      idle: loop(0.3, [[0, { s: 1 }], [1, { sx: 1.07, sy: 0.93 }]], true),
      windup: held(0.2, 'ease-out', [[0, { s: 1 }], [1, { sx: 0.86, sy: 1.08 }]]),
    },
    { art: 'spiderBody', pivot: [0.5, 0.5] },
  ],
  pivot: [0.5, 1],
  enterPivot: [0.5, 0.6],
  hurtPivot: [0.5, 0.5],
  // spiderBob
  idle: loop(0.9, [[0, { y: 0 }], [0.5, { y: -0.04 }], [1, { y: 0 }]]),
  // spiderDrop: drops on a thread
  enter: entrance(0.6, 'ease-out', [[0, { y: -3.4 }], [0.6, { y: 0.08 }], [0.8, { y: -0.05 }], [1, { y: 0 }]]),
  // spiderLunge: a quick skittering lunge and a bite
  attack: move(0.36, 'ease-out', [[0, { x: 0.1, sx: 1.1, sy: 0.86 }], [0.35, { x: -1.12, y: -0.08, sx: 0.94, sy: 1.06 }], [0.52, { x: -1.04, sx: 1.1, sy: 0.9 }], [1, { s: 1 }]]),
  // spiderCrouch: crouches back with its legs gathered
  windup: held(0.2, 'ease-out', [[0, { s: 1 }], [1, { x: 0.1, sx: 1.1, sy: 0.86 }]]),
  hurt: FLINCH,
  // spiderCurl: flips over and curls up
  die: held(0.6, 'ease-in', [[0, { b: 3, s: 1, o: 1 }], [0.35, { b: 1.2, y: -0.22, rot: 120, s: 1 }], [0.75, { o: 1 }], [1, { y: 0.06, rot: 180, s: 0.55, o: 0 }]]),
};

/* ================================================================== */
/* Spire Serpent: sways and weaves; the head whips out to strike        */
/* ================================================================== */
const serpent: FoeRig = {
  parts: [
    { art: 'serpentCoil', pivot: [0.5, 0.5] },
    {
      art: 'serpentHead',
      pivot: [0.39, 0.53],
      // serpentWeave, serpentStrike, serpentRear, serpentDroop
      idle: loop(1.2, [[0, { x: 0 }], [0.5, { x: -0.04, y: -0.03, rot: -5 }], [1, { x: 0 }]]),
      attack: move(0.38, 'ease-out', [[0, { x: 0.12, y: -0.1, rot: 12 }], [0.3, { x: -0.95, y: 0.26, rot: -14 }], [0.46, { x: -0.86, y: 0.22, rot: -6 }], [1, { x: 0 }]]),
      windup: held(0.24, 'ease-out', [[0, { x: 0 }], [1, { x: 0.12, y: -0.1, rot: 12 }]]),
      die: held(0.4, 'ease-in', [[0, { x: 0 }], [1, { x: -0.06, y: 0.34, rot: -40 }]]),
    },
  ],
  pivot: [0.5, 1],
  hurtPivot: [0.5, 0.5],
  // serpentSway
  idle: loop(1.8, [[0, { skew: 0 }], [0.5, { skew: -4 }], [1, { skew: 0 }]]),
  // serpentSlither: slithers in along the floor
  enter: entrance(0.6, 'ease-out', [[0, { x: 1.6, sx: 1.3, sy: 0.7, o: 0 }], [0.3, { o: 1 }], [0.7, { x: -0.06, sx: 0.96, sy: 1.05 }], [1, { s: 1 }]]),
  // serpentSnap: the head whips out and back
  attack: move(0.38, 'ease-out', [[0, { x: 0.06, sx: 1.08, sy: 0.9 }], [0.3, { x: -0.34, sx: 0.92, sy: 1.06 }], [1, { s: 1 }]]),
  // serpentTense: rears its head back
  windup: held(0.24, 'ease-out', [[0, { s: 1 }], [1, { x: 0.06, sx: 1.08, sy: 0.9 }]]),
  hurt: FLINCH,
  // serpentSlack: goes slack and sinks
  die: held(0.62, 'ease-in', [[0, { b: 3, s: 1, o: 1 }], [0.3, { b: 1.2 }], [0.7, { o: 1 }], [1, { sx: 1.25, sy: 0.3, o: 0 }]]),
};

/* ================================================================== */
/* Stone Gargoyle: barely breathes; hops and slams with both fists      */
/* ================================================================== */
const gargoyle: FoeRig = {
  parts: [
    {
      art: 'gargoyleWingL',
      pivot: [0.23, 0.42],
      // gargoyleWingL, gargoyleSpreadL, and broken off as it crumbles
      idle: loop(1.6, [[0, { rot: 6 }], [1, { rot: -10 }]], true),
      windup: held(0.3, 'ease-out', [[0, { rot: 0 }], [1, { rot: 22 }]]),
      die: still({ x: -0.22, y: 0.3, rot: -50 }),
    },
    {
      art: 'gargoyleWingR',
      pivot: [0.77, 0.42],
      idle: loop(1.6, [[0, { rot: -6 }], [1, { rot: 10 }]], true),
      windup: held(0.3, 'ease-out', [[0, { rot: 0 }], [1, { rot: -22 }]]),
      die: still({ x: 0.22, y: 0.3, rot: 50 }),
    },
    { art: 'gargoyleBody', pivot: [0.5, 0.5] },
  ],
  pivot: [0.5, 1],
  hurtPivot: [0.5, 0.5],
  // gargoyleBreath
  idle: loop(2.2, [[0, { s: 1 }], [0.5, { sx: 1.02, sy: 0.98 }], [1, { s: 1 }]]),
  // gargoyleLand: drops like a statue off its ledge
  enter: entrance(0.5, 'linear', [[0, { y: -3.2, ease: 'ease-in' }], [0.62, { y: 0, sx: 1.16, sy: 0.82 }], [0.8, { sx: 0.97, sy: 1.04 }], [1, { s: 1 }]]),
  // gargoyleSlam: a heavy hop and a two-fisted slam
  attack: move(0.5, 'ease-in-out', [
    [0, { sx: 1.12, sy: 0.86 }],
    [0.3, { x: -0.6, y: -0.48, sx: 0.96, sy: 1.06, rot: -8 }],
    [0.5, { x: -1.08, sx: 1.18, sy: 0.8 }],
    [0.66, { x: -1, sx: 0.98, sy: 1.03 }],
    [1, { s: 1 }],
  ]),
  // gargoyleCrouch: sinks into a crouch, wings spread
  windup: held(0.3, 'ease-out', [[0, { s: 1 }], [1, { sx: 1.12, sy: 0.86 }]]),
  hurt: FLINCH,
  // gargoyleCrumble: cracks, shudders and crumbles to rubble
  die: held(0.66, 'ease-in', [
    [0, { b: 3, s: 1, o: 1 }],
    [0.15, { b: 1, gray: 1, x: 0.03 }],
    [0.3, { x: -0.03 }],
    [0.45, { x: 0.02 }],
    [0.75, { o: 1 }],
    [1, { gray: 1, sx: 1.2, sy: 0.25, o: 0 }],
  ]),
};

/* ================================================================== */
/* The Fang Matriarch: looms and breathes; bites, then stabs downward   */
/* ================================================================== */
const matriarch: FoeRig = {
  parts: [
    {
      art: 'matriarchLegs',
      pivot: [0.5, 0.5],
      // matLegs
      idle: loop(0.5, [[0, { s: 1 }], [1, { sx: 1.04, sy: 0.97 }]], true),
    },
    { art: 'matriarchBody', pivot: [0.5, 0.5] },
    {
      art: 'matriarchCrown',
      pivot: [0.5, 0.12],
      // matCrown, matCrownFall
      idle: loop(2.4, [[0, { y: 0 }], [0.5, { y: -0.03 }], [1, { y: 0 }]]),
      die: held(0.6, 'ease-in', [[0, { x: 0 }], [1, { x: -0.4, y: 3, rot: -200 }]]),
    },
  ],
  pivot: [0.5, 1],
  hurtPivot: [0.5, 0.5],
  // matBreath
  idle: loop(2.4, [[0, { s: 1 }], [0.5, { sx: 1.03, sy: 0.97 }], [1, { s: 1 }]]),
  // matDescend: lowers herself from the roof
  enter: entrance(0.9, 'ease-out', [[0, { y: -1.5 }], [0.7, { y: 0.04 }], [0.85, { y: -0.02 }], [1, { y: 0 }]]),
  // matBite: a lunging bite
  attack: move(0.5, 'ease-in-out', [[0, { x: 0.06, y: -0.04, rot: 5 }], [0.34, { x: -0.62, y: 0.04, rot: -7, sx: 1.05, sy: 0.97 }], [0.5, { x: -0.56, y: 0.02, rot: -3 }], [1, { x: 0 }]]),
  // matStab: rears up and stabs down with her front legs
  attackB: move(0.56, 'ease-in-out', [[0, { y: -0.1, rot: -9 }], [0.4, { x: -0.4, y: -0.22, rot: -14 }], [0.56, { x: -0.58, y: 0, rot: 6, sx: 1.08, sy: 0.92 }], [1, { x: 0 }]]),
  // matCoil, matRear: coils for the bite, or rears for the stab
  windup: held(0.3, 'ease-out', [[0, { x: 0 }], [1, { x: 0.06, y: -0.04, rot: 5 }]]),
  windupB: held(0.3, 'ease-out', [[0, { x: 0 }], [1, { y: -0.1, rot: -9 }]]),
  hurt: FLINCH,
  // matCollapse: shudders, the crown falls, and she folds
  die: held(0.66, 'ease-in', [[0, { b: 3, s: 1, o: 1 }], [0.2, { b: 1.2, x: 0.03, rot: 4 }], [0.4, { x: -0.03, rot: -4 }], [0.8, { o: 1 }], [1, { y: 0.04, sx: 1.2, sy: 0.3, o: 0 }]]),
};

export const FOE_RIGS: Record<string, FoeRig> = { slime, bat, bones, wraith, warden, spider, serpent, gargoyle, matriarch };

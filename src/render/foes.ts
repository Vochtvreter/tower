import { clip } from './anim';
import type { FoeRig } from './figure';

/**
 * Enemies drawn on a canvas instead of from CSS. Each rig is the same motion
 * as the enemy's block in foes.css, written as clips (see anim.ts). An enemy
 * listed here is drawn by FoeCanvas; every other enemy still uses FoeSprite's
 * DOM parts and foes.css.
 */

/** Gloom Slime: a jiggling blob that coils up and jumps on you. */
const slime: FoeRig = {
  parts: [
    { art: 'slimeBody', pivot: [0.5, 0.5] },
    {
      art: 'slimeFace',
      pivot: [0.48, 0.52],
      // looks around now and then, and blinks
      idle: clip(
        4.6,
        'ease-in-out',
        [
          [0, { x: 0, sy: 1 }],
          [0.38, { x: 0, sy: 1 }],
          [0.44, { x: -0.05, sy: 1 }],
          [0.6, { x: -0.05, sy: 1 }],
          [0.66, { x: 0.03, sy: 1 }],
          [0.78, { x: 0.03, sy: 1 }],
          [0.8, { x: 0.03, sy: 0.12 }],
          [0.83, { x: 0, sy: 1 }],
          [1, { x: 0, sy: 1 }],
        ],
        { loop: true, scaled: false },
      ),
      // glares as it jumps, squints as it coils, sinks as it melts
      attack: clip(0.44, 'ease-out', [
        [0, { x: -0.06, y: 0.06 }],
        [0.45, { x: -0.08, y: 0.1 }],
        [1, { x: 0, y: 0 }],
      ]),
      windup: clip(
        0.26,
        'ease-out',
        [
          [0, { x: 0, y: 0 }],
          [1, { x: -0.06, y: 0.06 }],
        ],
        { hold: true },
      ),
      die: clip(
        0.4,
        'ease-in',
        [
          [0, { y: 0, sy: 1, o: 1 }],
          [1, { y: 0.16, sy: 0.4, o: 0 }],
        ],
        { hold: true },
      ),
    },
  ],
  pivot: [0.5, 1],
  hurtPivot: [0.5, 1],
  // the jump reaches 1.2 boxes to the left; the drop starts above the room's ceiling, which hides it
  reach: { left: 1.5, right: 0.5, top: 3.4, bottom: 0.1 },
  idle: clip(
    1.3,
    'ease-in-out',
    [
      [0, { sx: 1.05, sy: 0.94 }],
      [0.5, { sx: 0.96, sy: 1.05 }],
      [1, { sx: 1.05, sy: 0.94 }],
    ],
    { loop: true, scaled: false },
  ),
  // drops from the ceiling and splats
  enter: clip(
    0.55,
    'linear',
    [
      [0, { y: -3.3, sx: 0.8, sy: 1.3, ease: 'ease-in' }],
      [0.52, { y: 0, sx: 0.82, sy: 1.25, ease: 'ease-out' }],
      [0.68, { sx: 1.38, sy: 0.58 }],
      [0.84, { sx: 0.94, sy: 1.08 }],
      [1, { s: 1 }],
    ],
    { scaled: false },
  ),
  // one long hop onto the climber
  attack: clip(0.44, 'ease-out', [
    [0, { sx: 1.24, sy: 0.66 }],
    [0.22, { x: -0.58, y: -0.58, sx: 0.84, sy: 1.22 }],
    [0.45, { x: -1.2, sx: 1.34, sy: 0.6 }],
    [0.62, { x: -1.06, y: -0.1, sx: 0.95, sy: 1.08 }],
    [1, { s: 1 }],
  ]),
  // coils down flat, eyes on the target
  windup: clip(
    0.26,
    'ease-out',
    [
      [0, { s: 1 }],
      [1, { sx: 1.24, sy: 0.66 }],
    ],
    { hold: true },
  ),
  // wobbles like jelly
  hurt: clip(0.44, 'ease-out', [
    [0, { b: 2.6, x: 0.05, sx: 0.82, sy: 1.2 }],
    [0.3, { x: 0.07, sx: 1.2, sy: 0.84 }],
    [0.55, { b: 1.1, x: 0.03, sx: 0.92, sy: 1.08 }],
    [0.78, { sx: 1.05, sy: 0.96 }],
    [1, { s: 1 }],
  ]),
  // and sheds drops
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
    clip: clip(
      0.42,
      'ease-out',
      [
        [0, { o: 1, x: -7, y: 4, s: 0.5 }],
        [1, { o: 0, x: 17, y: -5, s: 1.5 }],
      ],
      { hold: true },
    ),
  },
  // melts into a puddle
  die: clip(
    0.62,
    'ease-in',
    [
      [0, { b: 3, s: 1, o: 1 }],
      [0.25, { b: 1.3, sx: 1.12, sy: 0.84 }],
      [0.8, { o: 0.9 }],
      [1, { b: 1, sx: 1.75, sy: 0.05, o: 0 }],
    ],
    { hold: true },
  ),
};

export const FOE_RIGS: Partial<Record<string, FoeRig>> = { slime };

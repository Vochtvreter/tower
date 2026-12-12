/** The Hanging Ziggurat's enemy rigs and attack effects. */

import { clip, still } from '../anim';
import type { FoeRig } from '../figure';
import type { FxNode } from '../fx';
import { at, bit, fx, GOO_BURST, HERO_X, HERO_Y, IMPACT, streak } from '../fxKit';
import type { FoeFxParams } from '../fxKit';
import { entrance, FLINCH, held, loop, move } from '../rigKit';

/**
 * How the Hanging Ziggurat's monsters move (see foes.ts and rigKit.ts), and
 * what their attacks do to the climber. Translations are fractions of the
 * enemy's box, angles degrees; in the effects, design pixels around the
 * middle of the climber.
 */

const SUN = '#ffd45a';
const SUN_HOT = '#fff3d6';
const GOLD = '#c99a3a';
const IRON = '#7d7480';
const IRON_DARK = '#4d4550';
const SAND = '#c9a878';

/* ================================================================== */
/* Gilded Scarab: skitters; the shell splits, the wing buzzes, it rams   */
/* ================================================================== */
/** The wing under the shell, buzzing: a loop at the game speed. */
const BUZZ = clip(0.06, 'linear', [[0, { rot: -6, sx: 1.25 }], [1, { rot: -18, sx: 1.3 }]], { loop: true, alternate: true });

const scarab: FoeRig = {
  parts: [
    {
      art: 'scarabLegs',
      pivot: [0.5, 0.68],
      // skitters on the spot, and draws its legs up when it dies
      idle: loop(0.2, [[0, { skew: -6 }], [1, { skew: 6 }]], true),
      windup: held(0.24, 'ease-out', [[0, { s: 1 }], [1, { sx: 1.08, sy: 0.9 }]]),
      die: still({ sx: 0.8, sy: 0.55 }),
    },
    {
      art: 'scarabWing',
      pivot: [0.42, 0.45],
      // folded under the shell until the shell opens, then a blur of buzzing out behind it
      windup: BUZZ,
      attack: move(0.36, 'linear', [
        [0, { rot: -6, sx: 1.25 }],
        [0.08, { rot: -18, sx: 1.3 }],
        [0.16, { rot: -6, sx: 1.25 }],
        [0.24, { rot: -18, sx: 1.3 }],
        [0.32, { rot: -6, sx: 1.25 }],
        [0.4, { rot: -16, sx: 1.3 }],
        [0.55, { rot: -4, sx: 1.1 }],
        [0.7, { rot: 0, sx: 1 }],
        [1, { rot: 0, sx: 1 }],
      ]),
    },
    {
      art: 'scarabFeelers',
      pivot: [0.27, 0.45],
      // twitch now and then
      idle: loop(
        1.7,
        [
          [0, { rot: 0 }],
          [0.08, { rot: -14 }],
          [0.14, { rot: 6 }],
          [0.2, { rot: 0 }],
          [0.58, { rot: 0 }],
          [0.63, { rot: 12 }],
          [0.68, { rot: -4 }],
          [0.74, { rot: 0 }],
          [1, { rot: 0 }],
        ],
        false,
        'linear',
      ),
      windup: held(0.24, 'ease-out', [[0, { rot: 0 }], [1, { rot: 18 }]]),
    },
    { art: 'scarabBody', pivot: [0.5, 0.5] },
    {
      art: 'scarabShell',
      pivot: [0.36, 0.42],
      // splits open for the charge and snaps shut after it
      windup: held(0.24, 'ease-out', [[0, { rot: 0 }], [1, { rot: -24 }]]),
      attack: move(0.36, 'ease-out', [[0, { rot: -24 }], [0.5, { rot: -20 }], [0.7, { rot: 2 }], [1, { rot: 0 }]]),
      hurt: move(0.3, 'ease-out', [[0, { rot: 0, b: 1.6 }], [0.3, { rot: -6 }], [1, { rot: 0, b: 1 }]]),
      die: held(0.62, 'ease-out', [[0, { rot: 0 }], [0.4, { rot: -40, y: -0.1 }], [1, { rot: -70, y: -0.04 }]]),
    },
    {
      art: 'scarabHead',
      pivot: [0.3, 0.6],
      // lowers the horn, then hooks it up through the climber
      idle: loop(0.9, [[0, { rot: 0 }], [0.5, { rot: -3 }], [1, { rot: 0 }]]),
      windup: held(0.24, 'ease-out', [[0, { rot: 0 }], [1, { rot: -14 }]]),
      attack: move(0.36, 'ease-out', [[0, { rot: -14 }], [0.32, { rot: -16 }], [0.46, { rot: 18 }], [0.7, { rot: 6 }], [1, { rot: 0 }]]),
    },
  ],
  pivot: [0.5, 1],
  enterPivot: [0.5, 0.6],
  hurtPivot: [0.5, 0.6],
  idle: loop(0.4, [[0, { y: 0 }], [0.5, { y: -0.015 }], [1, { y: 0 }]]),
  // scuttles in along the floor
  enter: entrance(0.5, 'ease-out', [[0, { x: 1.5, o: 0 }], [0.3, { o: 1 }], [0.75, { x: -0.06 }], [1, { x: 0 }]]),
  // rams: a quick rush with the horn low
  attack: move(0.36, 'ease-out', [[0, { x: 0.08, sx: 1.06, sy: 0.94 }], [0.32, { x: -1.08, sx: 0.96, sy: 1.04 }], [0.48, { x: -0.98, rot: -4 }], [1, { x: 0 }]]),
  // draws back on its hind legs
  windup: held(0.24, 'ease-out', [[0, { x: 0 }], [1, { x: 0.08, sx: 1.06, sy: 0.94 }]]),
  hurt: FLINCH,
  // a hit rings off the shell in gold flecks
  bits: {
    at: [0.62, 0.32],
    size: 3,
    squares: [
      [0, 0, '#ffd45a'],
      [9, -10, '#c99a3a'],
      [18, 2, '#ffd45a'],
      [4, -18, '#fff3d6'],
      [22, -12, '#c99a3a'],
    ],
    clip: held(0.36, 'ease-out', [[0, { o: 1, x: -6, y: 4, s: 0.6 }], [1, { o: 0, x: 14, y: -10, s: 1.4 }]]),
  },
  // flips onto its back and stills
  die: held(0.62, 'ease-in', [[0, { b: 3, s: 1, o: 1 }], [0.3, { b: 1.2, y: -0.3, rot: 100 }], [0.6, { y: 0.02, rot: 180, o: 1 }], [1, { y: 0.06, rot: 180, sy: 0.7, o: 0 }]]),
};

/* ================================================================== */
/* Chained Mummy: sways stiffly; whirls the weight on its chain          */
/* ================================================================== */
const mummy: FoeRig = {
  parts: [
    {
      art: 'mummyWraps',
      pivot: [0.6, 0.15],
      // loose ends drifting in a dry wind
      idle: loop(1.9, [[0, { skew: -7, x: 0 }], [0.5, { skew: 6, x: 0.01 }], [1, { skew: -7, x: 0 }]]),
      attack: move(0.52, 'ease-out', [[0, { skew: 10 }], [0.35, { skew: 22, x: 0.04 }], [1, { skew: 0, x: 0 }]]),
      die: held(0.8, 'ease-in', [[0, { o: 1 }], [1, { y: 0.4, skew: 20, o: 0 }]]),
    },
    { art: 'mummyBody', pivot: [0.5, 1] },
    {
      art: 'mummyHead',
      pivot: [0.5, 0.29],
      // lolls a beat behind the sway; juts forward as it lashes, and drops off as it falls apart
      idle: loop(2.6, [[0, { rot: 4 }], [0.5, { rot: -3 }], [1, { rot: 4 }]]),
      attack: move(0.52, 'ease-out', [[0, { rot: 6 }], [0.3, { x: -0.04, rot: -10 }], [1, { x: 0, rot: 0 }]]),
      windup: held(0.36, 'ease-out', [[0, { rot: 0 }], [1, { rot: 6 }]]),
      die: held(0.8, 'linear', [
        [0, { x: 0, y: 0, rot: 0 }],
        [0.3, { x: 0, y: 0, rot: 0, ease: 'ease-in' }],
        [0.75, { x: -0.2, y: 0.6, rot: -70, ease: 'ease-out' }],
        [0.88, { x: -0.24, y: 0.54, rot: -84, ease: 'ease-in' }],
        [1, { x: -0.27, y: 0.62, rot: -90 }],
      ]),
    },
    {
      art: 'mummyChain',
      pivot: [0.39, 0.36],
      // the weight swings like a pendulum; wound back, then lashed forward and round
      idle: loop(2.6, [[0, { rot: -7 }], [0.5, { rot: 7 }], [1, { rot: -7 }]]),
      windup: held(0.36, 'ease-out', [[0, { rot: 0 }], [1, { rot: -75 }]]),
      attack: move(0.52, 'linear', [
        [0, { rot: -75, ease: 'ease-in' }],
        [0.28, { rot: 105, sx: 1.1, sy: 1.35, ease: 'ease-out' }],
        [0.45, { rot: 92, sx: 1.05, sy: 1.25 }],
        [0.75, { rot: -14, s: 1 }],
        [1, { rot: 0 }],
      ]),
      die: held(0.8, 'ease-in', [[0, { rot: 0 }], [1, { y: 0.1, rot: 28 }]]),
    },
  ],
  pivot: [0.5, 1],
  enterPivot: [0.55, 1],
  hurtPivot: [0.5, 0.6],
  // a stiff sway on locked knees
  idle: loop(2.6, [[0, { rot: -2 }], [0.5, { rot: 2 }], [1, { rot: -2 }]]),
  // sits up out of its sarcophagus, stiff as a board
  enter: entrance(0.85, 'linear', [[0, { rot: 82, o: 0, ease: 'ease-in-out' }], [0.12, { o: 1 }], [0.78, { rot: -4, ease: 'ease-out' }], [1, { rot: 0, o: 1 }]]),
  // leans into the lash
  attack: move(0.52, 'ease-out', [[0, { x: 0.04, rot: 4 }], [0.3, { x: -0.3, rot: -7 }], [0.5, { x: -0.26, rot: -5 }], [1, { x: 0, rot: 0 }]]),
  // rocks back with the chain wound behind it
  windup: held(0.36, 'ease-out', [[0, { x: 0 }], [1, { x: 0.04, rot: 4 }]]),
  hurt: move(0.36, 'ease-out', [[0, { b: 2.6, x: 0.04, rot: 3 }], [0.4, { x: -0.01, rot: -1 }], [1, { x: 0, rot: 0 }]]),
  // the wraps go slack and it settles into a heap of dust and linen
  die: held(0.8, 'ease-in', [
    [0, { b: 3, s: 1, o: 1 }],
    [0.15, { b: 1.2, x: 0.02 }],
    [0.3, { x: -0.02 }],
    [0.45, { x: 0, rot: 4 }],
    [0.8, { o: 1, gray: 0.5 }],
    [1, { sx: 1.35, sy: 0.12, o: 0, gray: 0.8 }],
  ]),
};

/* ================================================================== */
/* Sun Priest: hovers; the disk burns; raises the staff and hurls sunfire */
/* ================================================================== */
const priest: FoeRig = {
  parts: [
    {
      art: 'priestDisk',
      pivot: [0.55, 0.17],
      glow: { color: SUN, radius: 5 },
      // the disk breathes light, flares for the cast, and goes dark
      idle: loop(1.8, [[0, { b: 1, glow: 3 }], [0.5, { b: 1.25, glow: 8 }], [1, { b: 1, glow: 3 }]]),
      windup: held(0.3, 'ease-out', [[0, { s: 1, b: 1, glow: 4 }], [1, { s: 1.2, b: 1.6, glow: 12 }]]),
      attack: move(0.44, 'ease-out', [[0, { s: 1.2, b: 1.6, glow: 12 }], [0.25, { s: 1.35, b: 2.3, glow: 16 }], [1, { s: 1, b: 1, glow: 4 }]]),
      die: held(0.7, 'ease-in', [[0, { b: 2, glow: 10 }], [0.4, { b: 1, glow: 2 }], [1, { b: 0.6, gray: 1 }]]),
    },
    { art: 'priestBody', pivot: [0.5, 0.5] },
    {
      art: 'priestStaff',
      pivot: [0.25, 0.52],
      // bobs with the hover; raised high, then thrust at the climber
      idle: loop(2.2, [[0, { y: 0, rot: -2 }], [0.5, { y: -0.025, rot: 2 }], [1, { y: 0, rot: -2 }]]),
      windup: held(0.3, 'ease-out', [[0, { y: 0, rot: 0, b: 1 }], [1, { y: -0.12, rot: 16, b: 1.3 }]]),
      attack: move(0.44, 'ease-out', [[0, { y: -0.12, rot: 16, b: 1.3 }], [0.22, { x: -0.06, y: -0.05, rot: -28, b: 1.8 }], [0.45, { x: -0.04, rot: -22, b: 1.2 }], [1, { x: 0, y: 0, rot: 0, b: 1 }]]),
      die: held(0.7, 'ease-in', [[0, { x: 0 }], [1, { x: -0.1, y: 0.25, rot: -60, o: 0 }]]),
    },
  ],
  pivot: [0.5, 0.9],
  hurtPivot: [0.5, 0.5],
  // hovers a hand above the floor
  idle: loop(2.2, [[0, { y: 0 }], [0.5, { y: -0.05 }], [1, { y: 0 }]]),
  // appears in a flash of sunlight
  enter: entrance(0.7, 'ease-out', [[0, { o: 0, y: -0.25, b: 3 }], [0.5, { o: 1, y: 0.02, b: 1.6 }], [1, { y: 0, b: 1 }]]),
  // throws its weight behind the cast
  attack: move(0.44, 'ease-out', [[0, { x: 0.04, rot: 3 }], [0.22, { x: -0.08, rot: -5 }], [1, { x: 0, rot: 0 }]]),
  // draws itself up, leaning back
  windup: held(0.3, 'ease-out', [[0, { x: 0, y: 0 }], [1, { x: 0.04, y: -0.03, rot: 3 }]]),
  hurt: FLINCH,
  // burns away upward like a heat haze
  die: held(0.7, 'ease-in', [[0, { b: 3, s: 1, o: 1 }], [0.3, { b: 1.6, sx: 0.95, sy: 1.05 }], [1, { b: 2, y: -0.22, sx: 0.5, sy: 1.35, o: 0 }]]),
};

/* ================================================================== */
/* The Hanged King: swings on his chains; lashes, then calls down the sun */
/* ================================================================== */
const king: FoeRig = {
  parts: [
    {
      art: 'kingHalo',
      pivot: [0.531, 0.281],
      glow: { color: SUN, radius: 5 },
      // the sun crown turns one ray to the next (so the loop is seamless) and breathes light; it flares for the beam
      idle: loop(
        6,
        [
          [0, { rot: 0, b: 1, glow: 3 }],
          [0.25, { rot: 7.5, b: 1.2, glow: 8 }],
          [0.5, { rot: 15, b: 1, glow: 3 }],
          [0.75, { rot: 22.5, b: 1.2, glow: 8 }],
          [1, { rot: 30, b: 1, glow: 3 }],
        ],
        false,
        'linear',
      ),
      windupB: held(0.4, 'ease-out', [[0, { s: 1, b: 1, glow: 4 }], [1, { s: 1.12, b: 1.8, glow: 14 }]]),
      attackB: move(0.62, 'ease-out', [[0, { s: 1.12, b: 1.8, glow: 14 }], [0.22, { s: 1.28, b: 2.6, glow: 22 }], [0.5, { s: 1.15, b: 1.8, glow: 12 }], [1, { s: 1, b: 1, glow: 4 }]]),
      // gutters, then drops after him
      die: held(1.4, 'linear', [
        [0, { y: 0, b: 2.4, glow: 12 }],
        [0.3, { y: 0, b: 1, glow: 2, ease: 'ease-in' }],
        [0.75, { y: 0.62, rot: 30, gray: 0.8, o: 1 }],
        [1, { y: 0.66, rot: 34, gray: 1, o: 0 }],
      ]),
    },
    {
      art: 'kingChains',
      pivot: [0.5, 0],
      // jangle on a lash; snap and whip up out of sight when he dies
      attack: move(0.55, 'ease-out', [[0, { sy: 1 }], [0.25, { sy: 1.03, skew: -4 }], [0.5, { skew: 2 }], [1, { sy: 1, skew: 0 }]]),
      die: held(1.4, 'linear', [[0, { y: 0, o: 1, b: 2 }], [0.22, { y: 0.02, b: 1, ease: 'ease-out' }], [0.3, { y: -0.08, o: 1 }], [0.5, { y: -0.6, o: 0 }], [1, { y: -0.6, o: 0 }]]),
    },
    {
      art: 'kingArmR',
      pivot: [0.698, 0.448],
      // dangles; raised to the sky to call the beam
      idle: loop(3.6, [[0, { rot: -4 }], [0.5, { rot: 5 }], [1, { rot: -4 }]]),
      windupB: held(0.4, 'ease-out', [[0, { rot: 0 }], [1, { rot: -140 }]]),
      attackB: move(0.62, 'ease-out', [[0, { rot: -140 }], [0.45, { rot: -132 }], [1, { rot: 0 }]]),
      die: held(1.4, 'ease-in', [[0, { rot: 0 }], [0.3, { rot: 0 }], [1, { x: 0.06, y: 0.3, rot: 40 }]]),
    },
    { art: 'kingBody', pivot: [0.5, 0.5] },
    {
      art: 'kingArmL',
      pivot: [0.365, 0.448],
      // dangles its broken chain; wound back and lashed out, or raised with the other
      idle: loop(3.6, [[0, { rot: 4 }], [0.5, { rot: -5 }], [1, { rot: 4 }]]),
      windup: held(0.36, 'ease-out', [[0, { rot: 0 }], [1, { rot: -55 }]]),
      attack: move(0.55, 'linear', [
        [0, { rot: -55, ease: 'ease-in' }],
        [0.26, { rot: 110, sx: 1.1, sy: 1.3, ease: 'ease-out' }],
        [0.46, { rot: 96, sx: 1.05, sy: 1.2 }],
        [0.8, { rot: -8, s: 1 }],
        [1, { rot: 0 }],
      ]),
      windupB: held(0.4, 'ease-out', [[0, { rot: 0 }], [1, { rot: 140 }]]),
      attackB: move(0.62, 'ease-out', [[0, { rot: 140 }], [0.45, { rot: 132 }], [1, { rot: 0 }]]),
      die: held(1.4, 'ease-in', [[0, { rot: 0 }], [0.3, { rot: 0 }], [1, { x: -0.06, y: 0.3, rot: -40 }]]),
    },
  ],
  // he hangs: idle swings and attacks turn about the chains' anchor overhead
  pivot: [0.5, 0],
  hurtPivot: [0.5, 0],
  idle: loop(3.6, [[0, { rot: -1.5 }], [0.5, { rot: 1.5 }], [1, { rot: -1.5 }]]),
  // lowered from the dark on his chains
  enter: entrance(1, 'linear', [[0, { y: -1.3, ease: 'ease-out' }], [0.7, { y: 0.04, ease: 'ease-in-out' }], [0.86, { y: -0.015 }], [1, { y: 0 }]]),
  // swings toward the climber as the chain lashes out
  attack: move(0.55, 'ease-out', [[0, { x: 0.03, rot: 4 }], [0.26, { x: -0.12, rot: -6 }], [0.5, { x: -0.1, rot: -4 }], [1, { x: 0, rot: 0 }]]),
  // rises in his chains, arms to the sun
  attackB: move(0.62, 'ease-out', [[0, { y: -0.04 }], [0.22, { y: -0.07, b: 1.25 }], [1, { y: 0, b: 1 }]]),
  windup: held(0.36, 'ease-out', [[0, { x: 0 }], [1, { x: 0.03, rot: 4 }]]),
  windupB: held(0.4, 'ease-out', [[0, { y: 0 }], [1, { y: -0.04 }]]),
  // rocks on the chains
  hurt: move(0.5, 'ease-out', [[0, { b: 2.4, x: 0.02, rot: 4 }], [0.3, { rot: -3 }], [0.6, { b: 1, rot: 1.5 }], [1, { x: 0, rot: 0 }]]),
  // the chains snap: he drops, shudders, and crumbles into wraps and gold (squashed toward the floor, not the anchor)
  die: clip(
    1.4,
    'linear',
    [
      [0, { b: 3, x: 0, y: 0, s: 1, o: 1 }],
      [0.08, { b: 1, x: 0.02 }],
      [0.16, { x: -0.02 }],
      [0.24, { x: 0.01 }],
      [0.3, { x: 0, y: 0, ease: 'ease-in' }],
      [0.46, { y: 0.08, sx: 1.08, sy: 0.9, ease: 'ease-out' }],
      [0.56, { y: 0.06, sx: 0.98, sy: 1.02, ease: 'ease-in' }],
      [0.85, { o: 1, gray: 0.4 }],
      [1, { y: 0.08, sx: 1.35, sy: 0.1, o: 0, gray: 0.7 }],
    ],
    { hold: true, pivot: [0.5, 1] },
  ),
};

export const ZIGGURAT_RIGS: Record<string, FoeRig> = { scarab, mummy, priest, king };

/* ================================================================== */
/* What each attack does to the climber                                 */
/* ================================================================== */
type Box = [number, number, number, number];

/** A length of chain: `links` links leftward from the anchor, light and dark in turn. */
function chainLinks(links: number, size: number): FxNode {
  const step = size * 0.85;
  return {
    box: [-size, -size * 0.35, size, size * 0.7],
    paint: { squares: Array.from({ length: links }, (_, i) => [-i * step, i % 2 ? size * 0.1 : 0, i % 2 ? IRON_DARK : IRON] as [number, number, string]) },
  };
}

/**
 * A chain swung from (x, y), sweeping from angle `from` to `to` (degrees; 0
 * points left at the climber, negative swings down) with a fading
 * afterimage, and a weight or a broken end at the tip.
 */
function chainSweep(x: number, y: number, links: number, size: number, from: number, to: number, delay: number, tip: FxNode): FxNode[] {
  const reach = -links * size * 0.85;
  const swing = (o: number, d: number) => fx(0.3, 'ease-in', [[0, { o: 0, rot: from }], [0.15, { o }], [0.7, { o, rot: to }], [1, { o: 0, rot: to - 10 }]], d);
  const arm = (o: number, d: number): FxNode => at(x, y, [chainLinks(links, size), at(reach, 0, [tip])], { clip: swing(o, d) });
  return [arm(0.3, delay + 0.05), arm(1, delay)];
}

/** Gold flecks thrown off a hit. */
const FLECKS: [number, number, string][] = [[0, 0, SUN], [-40, -30, GOLD], [-18, -56, SUN_HOT], [32, -42, GOLD], [50, -6, SUN], [-52, 18, GOLD], [24, 32, SUN_HOT], [-10, 44, SUN]];

export const ZIGGURAT_FOE_FX: Record<string, (p: FoeFxParams) => FxNode[]> = {
  // a gouge of the horn hooked upward, and gold flecks off the shell
  scarab: () => [
    { box: [-70, -7, 140, 14], paint: { fill: streak(SUN, '#ffffff', 0.25) }, clip: fx(0.28, 'ease-out', [[0, { o: 0, rot: -32, sx: 0 }], [0.3, { o: 1, rot: -32, sx: 1 }], [1, { o: 0, rot: -32, sx: 1.1 }]], 0.15) },
    { box: [-46, -46, 92, 92], paint: { sprite: 'impact', ink: SUN }, clip: fx(0.3, 'ease-out', IMPACT, 0.14) },
    { box: [-3, -3, 6, 6], paint: { squares: FLECKS }, clip: fx(0.4, 'ease-out', GOO_BURST, 0.16) },
  ],

  // the chain whips down across the climber and the weight lands in a puff of sand; it swings from chest height, under
  // the climber's plate (playtest round 3, Ada: the weight over the health number, "9..478")
  mummy: () => [
    ...chainSweep(150, -50, 12, 16, 8, -22, 0.1, { box: [-16, -14, 26, 26], paint: { fill: '#8a6424', outline: [3, '#33241f'], shade: [5, GOLD] } }),
    { box: [-60, -60, 120, 120], paint: { sprite: 'impact', ink: SAND }, clip: fx(0.34, 'ease-out', IMPACT, 0.26) },
    { box: [-4, -4, 8, 8], paint: { squares: [[0, 0, SAND], [-42, -26, '#a3825c'], [30, -40, SAND], [-50, 14, '#86664a'], [44, 20, '#a3825c'], [-6, -58, SAND]] }, clip: fx(0.42, 'ease-out', GOO_BURST, 0.26) },
  ],

  // a ball of sunfire from the staff's sun (as the wraith's wisp), and a gold burst where it lands
  priest: (p) => {
    const dx = p.left + p.size * 0.22 - HERO_X - 20;
    const dy = HERO_Y - (p.feet + p.size * 0.92);
    return [
      {
        box: [-30, -30, 60, 60],
        glow: [SUN, 12],
        clip: fx(0.24, 'ease-in', [[0, { o: 1, x: dx, y: dy, s: 0.5 }], [0.9, { o: 1 }], [1, { o: 0, x: 0, y: 0, s: 1.2 }]], 0.06),
        kids: [
          { box: [0, 0, 60, 60], rest: { rot: 90 }, paint: { sprite: 'wisp', ink: SUN } },
          bit('star', 24, { box: [18, 18, 24, 24], clip: fx(0.24, 'linear', [[0, { rot: 0 }], [1, { rot: 180 }]], 0.06) }),
        ],
      },
      at(0, 0, [0.3, 0.38].map((d) => ({ box: [-50, -50, 100, 100] as Box, paint: { ring: 6, color: SUN }, clip: fx(0.4, 'ease-out', [[0, { o: 0, rot: 45, s: 0.2 }], [0.15, { o: 1 }], [1, { o: 0, rot: 45, s: 1.8 }]], d) }))),
      { box: [-64, -64, 128, 128], glow: [SUN, 10], paint: { sprite: 'impact', ink: SUN }, clip: fx(0.34, 'ease-out', IMPACT, 0.3) },
      { box: [-3, -3, 6, 6], paint: { squares: FLECKS }, clip: fx(0.42, 'ease-out', GOO_BURST, 0.32) },
    ];
  },

  // odd: the chain lashes across; even: the halo flares and a column of sunlight comes down
  king: (p) => {
    if (p.seq % 2) {
      return [
        ...chainSweep(190, -110, 16, 20, 58, -30, 0.14, { box: [-10, -8, 16, 16], paint: { squares: [[0, 0, IRON], [-10, 6, IRON_DARK]] } }),
        { box: [-80, -80, 160, 160], paint: { sprite: 'impact', ink: '#e9e4d4' }, clip: fx(0.36, 'ease-out', IMPACT, 0.3) },
        { box: [-4, -4, 8, 8], paint: { squares: [[0, 0, IRON], [-46, -30, '#e9e4d4'], [36, -44, IRON_DARK], [-56, 12, IRON], [48, 22, '#e9e4d4'], [-8, -64, SUN]] }, clip: fx(0.42, 'ease-out', GOO_BURST, 0.3) },
      ];
    }
    const beam = (w: number, hot: string, o: number, d: number): FxNode => ({
      box: [-w / 2, -560, w, 640],
      origin: [0.5, 1],
      paint: { fill: streak(SUN, hot, 0.3) },
      clip: fx(0.55, 'ease-out', [[0, { o: 0, sx: 0.1 }], [0.18, { o, sx: 1 }], [0.6, { o: o * 0.9, sx: 0.85 }], [1, { o: 0, sx: 0.2 }]], d),
    });
    return [
      beam(130, SUN_HOT, 0.5, 0.16),
      beam(56, '#ffffff', 1, 0.2),
      // where it strikes the floor: flat rings of light spreading out
      at(0, 70, [0.2, 0.3].map((d) => ({ box: [-70, -70, 140, 140] as Box, paint: { ring: 7, color: SUN }, clip: fx(0.5, 'ease-out', [[0, { o: 0, rot: 45, sx: 0.3, sy: 0.08 }], [0.15, { o: 1 }], [1, { o: 0, rot: 45, sx: 2, sy: 0.5 }]], d, { scaleFirst: true }) }))),
      { box: [-70, -70, 140, 140], glow: [SUN, 12], paint: { sprite: 'impact', ink: SUN }, clip: fx(0.36, 'ease-out', IMPACT, 0.24) },
      { box: [-4, -4, 8, 8], paint: { squares: FLECKS.map(([x, y, c]) => [x, y - 20, c] as [number, number, string]) }, clip: fx(0.5, 'ease-out', [[0, { o: 0, s: 0.3, y: -40 }], [0.2, { o: 1 }], [1, { o: 0, s: 1.4, y: 30 }]], 0.26) },
    ];
  },
};

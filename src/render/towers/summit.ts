/**
 * How the Unsealed, the final boss, moves and strikes: the Eclipse's rig in
 * its own art, with the five broken seals turning slowly about it. And the
 * Unsealed Reborn's own rig: a horned sun with four hands of shadow.
 */

import type { FoeRig } from '../figure';
import type { FxNode } from '../fx';
import type { FoeFxParams } from '../fxKit';
import { NONE } from '../anim';
import { entrance, held, loop, move } from '../rigKit';
import { NEEDLE_FOE_FX, NEEDLE_RIGS } from './needle';

const BLOOD = '#d8343f';
const eclipse = NEEDLE_RIGS.eclipse;

const unsealed: FoeRig = {
  ...eclipse,
  parts: [
    ...eclipse.parts.map((part) => ({
      ...part,
      art: part.art.replace('eclipse', 'unsealed'),
      glow: part.glow && { ...part.glow, color: BLOOD },
    })),
    {
      art: 'unsealedSeals',
      pivot: [0.5, 0.427],
      glow: { color: '#fff0e0', radius: 3 },
      // the seals drift round it, a little faster and slower as it breathes
      idle: loop(
        40,
        [
          [0, { rot: 0 }],
          [1, { rot: 360 }],
        ],
        false,
        'linear',
      ),
      die: eclipse.parts[0].die,
    },
  ],
};

/* ================================================================== */
/* The Unsealed Reborn: horns, a slit eye, a grin, a crown of seals   */
/* and four hands; it strikes with all of them                         */
/* ================================================================== */

/** The middle of its body on its 64 grid (`CX`, `CY` in src/ui/towers/summit.ts), as a pivot. */
const HEART: [number, number] = [35 / 64, 30 / 64];

/** A hand of shadow: it flexes where it hangs, rears and rakes along the floor on the second attack, and sinks as it dies. */
function hand(art: string, pivot: [number, number], reach: number, lead: number, sway: number): FoeRig['parts'][number] {
  return {
    art,
    pivot,
    idle: loop(2.6 + lead, [
      [0, { rot: -sway, y: 0 }],
      [0.5, { rot: sway, y: -0.012 }],
      [1, { rot: -sway, y: 0 }],
    ]),
    attack: NONE,
    attackB: move(0.66, 'ease-in-out', [
      [0, { x: 0.04, y: -0.07, rot: 14 }],
      [0.25 + lead, { x: -reach, y: 0.01, rot: -11, s: 1.12 }],
      [0.42 + lead, { x: -reach * 0.94, sx: 0.86, sy: 1.1, rot: -7 }],
      [1, { x: 0, y: 0, rot: 0, s: 1 }],
    ]),
    windupB: held(0.36, 'ease-out', [
      [0, { rot: 0 }],
      [1, { x: 0.04, y: -0.07, rot: 14 }],
    ]),
    die: held(1.6, 'ease-in', [
      [0, { y: 0, sy: 1 }],
      [0.35, { y: -0.03, sy: 1.05 }],
      [1, { y: 0.24, sy: 0.15, o: 0 }],
    ]),
  };
}

const reborn: FoeRig = {
  parts: [
    {
      art: 'rebornCorona',
      pivot: HEART,
      glow: { color: BLOOD, radius: 6 },
      // the blaze heaves, slower and wider than the old one's
      idle: loop(3.2, [
        [0, { s: 1, rot: -4 }],
        [0.5, { s: 1.07, rot: 4 }],
        [1, { s: 1, rot: -4 }],
      ]),
      attack: move(0.6, 'ease-out', [
        [0, { s: 1.14, b: 1.3, glow: 10 }],
        [0.25, { s: 1.34, b: 1.6, glow: 14 }],
        [1, { s: 1, b: 1, glow: 6 }],
      ]),
      windup: held(0.36, 'ease-out', [
        [0, { s: 1, b: 1, glow: 6 }],
        [1, { s: 1.14, b: 1.3, glow: 10 }],
      ]),
      attackB: move(0.66, 'ease-in-out', [
        [0, { s: 0.9, b: 0.7 }],
        [0.5, { s: 0.93, b: 0.8 }],
        [1, { s: 1, b: 1 }],
      ]),
      windupB: held(0.36, 'ease-out', [
        [0, { s: 1, b: 1 }],
        [1, { s: 0.9, b: 0.7 }],
      ]),
      // swells twice, then falls in on itself
      die: held(1.6, 'ease-in', [
        [0, { s: 1, b: 1.2 }],
        [0.2, { s: 1.18, b: 1.7 }],
        [0.35, { s: 1.05, b: 1.3 }],
        [0.55, { s: 1.3, b: 2.2 }],
        [1, { s: 0.04, b: 2.6, rot: 120, o: 0 }],
      ]),
    },
    hand('rebornClawBack', [0.808, 0.325], 0.34, 0.06, 4),
    hand('rebornHandBack', [0.667, 0.7], 0.38, 0, 3),
    {
      art: 'rebornHorns',
      pivot: [HEART[0], 0.3],
      // lowers its horns to strike, tosses them when struck
      attack: move(0.6, 'ease-out', [
        [0, { rot: 4, y: -0.01 }],
        [0.25, { rot: -9, y: 0.015 }],
        [1, { rot: 0, y: 0 }],
      ]),
      windup: held(0.36, 'ease-out', [
        [0, { rot: 0 }],
        [1, { rot: 4, y: -0.01 }],
      ]),
      die: held(1.6, 'ease-in', [
        [0, { rot: 0 }],
        [0.4, { rot: -6, y: 0.01 }],
        [1, { rot: 14, y: 0.3, o: 0 }],
      ]),
    },
    {
      art: 'rebornCore',
      pivot: HEART,
      die: held(1.6, 'linear', [
        [0, { x: 0, b: 1 }],
        [0.1, { x: 0.012, b: 1.6 }],
        [0.2, { x: -0.012, b: 3 }],
        [0.3, { x: 0.012, b: 1.6 }],
        [0.4, { x: -0.012, b: 4 }],
        [0.55, { x: 0, b: 2.4, ease: 'ease-in' }],
        [1, { b: 5, s: 0.85, o: 0 }],
      ]),
    },
    {
      art: 'rebornEye',
      pivot: HEART,
      glow: { color: '#3fe0c5', radius: 5 },
      // the slit looks the climber over, and blinks sideways, like nothing that was ever alive
      idle: loop(7, [
        [0, { x: 0, sx: 1 }],
        [0.3, { x: 0, sx: 1 }],
        [0.36, { x: -0.022, sx: 1 }],
        [0.62, { x: -0.022, sx: 1 }],
        [0.64, { x: -0.022, sx: 0.12 }],
        [0.68, { x: 0, sx: 1 }],
        [0.86, { x: 0.012, sx: 1 }],
        [1, { x: 0, sx: 1 }],
      ]),
      attack: move(0.6, 'ease-out', [
        [0, { s: 1.15, b: 1.4, glow: 10 }],
        [0.25, { s: 1.28, b: 1.8, glow: 14 }],
        [1, { s: 1, b: 1, glow: 5 }],
      ]),
      windup: held(0.36, 'ease-out', [
        [0, { s: 1, b: 1, glow: 5 }],
        [1, { s: 1.15, b: 1.4, glow: 10 }],
      ]),
      attackB: move(0.66, 'ease-in-out', [
        [0, { x: -0.022, sx: 0.5, b: 1.5, glow: 10 }],
        [0.5, { x: -0.022, sx: 0.42, b: 2, glow: 14 }],
        [1, { x: 0, sx: 1, b: 1, glow: 5 }],
      ]),
      windupB: held(0.36, 'ease-out', [
        [0, { x: 0, sx: 1, b: 1, glow: 5 }],
        [1, { x: -0.022, sx: 0.5, b: 1.5, glow: 10 }],
      ]),
      die: held(1.6, 'ease-in', [
        [0, { sx: 1, b: 2 }],
        [0.45, { sx: 1.3, b: 3, glow: 16 }],
        [1, { sx: 0, o: 0 }],
      ]),
    },
    hand('rebornClawFront', [0.331, 0.325], 0.02, 0.1, 4),
    hand('rebornHandFront', [0.472, 0.7], 0.05, 0.04, 3),
    {
      art: 'rebornSeals',
      pivot: HEART,
      glow: { color: '#fff0e0', radius: 3 },
      // the crown flickers, one tower's light after another's
      idle: loop(2.2, [
        [0, { b: 1 }],
        [0.5, { b: 1.5 }],
        [1, { b: 1 }],
      ]),
      die: held(1.6, 'ease-in', [
        [0, { b: 1.5 }],
        [0.5, { b: 3, y: -0.02 }],
        [1, { y: -0.25, o: 0 }],
      ]),
    },
  ],
  pivot: [HEART[0], 1],
  hurtPivot: HEART,
  // hangs in the air, heavier than the old one
  idle: loop(4, [
    [0, { y: 0 }],
    [0.5, { y: -0.02 }],
    [1, { y: 0 }],
  ]),
  // comes down, not up: it falls out of the moon and catches itself
  enter: entrance(1.3, 'ease-out', [
    [0, { y: -0.7, o: 0, s: 0.6, b: 3.5 }],
    [0.55, { o: 1, y: 0.03, s: 1.06, b: 1.8 }],
    [0.75, { y: -0.015, s: 0.99, b: 1.2 }],
    [1, { y: 0, s: 1, b: 1 }],
  ]),
  attack: move(0.6, 'ease-out', [
    [0, { x: 0.025, y: -0.025 }],
    [0.25, { x: -0.1, s: 1.04 }],
    [1, { x: 0, y: 0, s: 1 }],
  ]),
  attackB: move(0.66, 'ease-in-out', [
    [0, { x: 0.02, y: 0.015, rot: 3 }],
    [0.35, { x: -0.12, y: 0.025, rot: -4 }],
    [1, { x: 0, y: 0, rot: 0 }],
  ]),
  windup: held(0.36, 'ease-out', [
    [0, { x: 0 }],
    [1, { x: 0.025, y: -0.025 }],
  ]),
  windupB: held(0.36, 'ease-out', [
    [0, { x: 0 }],
    [1, { x: 0.02, y: 0.015, rot: 3 }],
  ]),
  hurt: move(0.3, 'ease-out', [
    [0, { b: 2.2, x: 0.015 }],
    [0.4, { x: -0.008 }],
    [1, { x: 0 }],
  ]),
  die: held(1.6, 'linear', [
    [0, { b: 2, x: 0, o: 1 }],
    [0.1, { b: 1, x: 0.02 }],
    [0.2, { x: -0.02 }],
    [0.3, { x: 0.02 }],
    [0.4, { x: -0.012 }],
    [0.55, { x: 0, ease: 'ease-in' }],
    [0.88, { o: 1 }],
    [1, { s: 0.94, o: 0 }],
  ]),
};

export const SUMMIT_RIGS: Record<string, FoeRig> = { unsealed, reborn };

/** It strikes as the Eclipse does: lances of corona, then hands of shadow. */
export const SUMMIT_FOE_FX: Record<string, (p: FoeFxParams) => FxNode[]> = { unsealed: NEEDLE_FOE_FX.eclipse, reborn: NEEDLE_FOE_FX.eclipse };

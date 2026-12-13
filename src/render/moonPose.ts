/**
 * The pose a moon-touched monster strikes as it makes its moon move (docs/specs/blood-moon.md, B8; the owner's design
 * page's `attackM`): a move of the whole figure, played over its own parts' idle, so every rig has one without new art.
 * A monster's pose is picked by its type, so a new monster missing from the table does not compile.
 */

import type { EnemyType } from '../game/data';
import { clip } from './anim';
import type { Clip } from './anim';

/** The kinds of pose: gathering itself and swelling, rearing up to cast, snapping at the climber, setting itself like stone, rising from the floor. */
export type MoonPose = 'swell' | 'rear' | 'snap' | 'brace' | 'rise';

/** Each pose, in fractions of the figure's box (the climber stands to the left: a negative `x` goes at it). Run at the game's speed. */
const POSES: Record<MoonPose, Clip> = {
  // It gathers itself low, then swells as what it calls or bursts comes out of it.
  swell: clip(0.7, 'ease-out', [[0, {}], [0.25, { sx: 1.14, sy: 0.84, y: 0.05 }], [0.5, { sx: 0.94, sy: 1.16, y: -0.05, b: 1.5 }], [0.75, { sx: 1.04, sy: 0.97, b: 1 }], [1, {}]], { scaled: true }),
  // It rears up and back, lit, holds the cast and comes down.
  rear: clip(0.8, 'ease-out', [[0, {}], [0.2, { y: -0.08, rot: 7, s: 1.06, b: 1.6 }], [0.6, { y: -0.09, rot: 8, s: 1.07, b: 1.3 }], [0.8, { y: 0.01, rot: -3, s: 1, b: 1 }], [1, {}]], { scaled: true }),
  // It draws back and snaps out at the climber.
  snap: clip(0.55, 'ease-in', [[0, {}], [0.3, { x: 0.07, rot: 6, sx: 0.94 }], [0.5, { x: -0.09, rot: -9, sx: 1.1, ease: 'ease-out' }], [0.7, { x: -0.05, rot: -5 }], [1, {}]], { scaled: true }),
  // It drops and sets itself, wide and heavy, and stays so a moment.
  brace: clip(0.8, 'ease-out', [[0, {}], [0.15, { y: -0.04 }], [0.3, { y: 0.05, sx: 1.1, sy: 0.9 }], [0.4, { y: 0.03, sx: 1.07, sy: 0.93 }], [0.8, { y: 0.03, sx: 1.07, sy: 0.93 }], [1, {}]], { scaled: true }),
  // It comes up off the floor in jerks: bones knitting.
  rise: clip(0.6, 'steps', [[0, { sy: 0.35, y: 0.3, rot: -8 }], [0.25, { sy: 0.6, y: 0.18, rot: 6 }], [0.5, { sy: 0.85, y: 0.07, rot: -4 }], [0.75, { sy: 1.08, y: -0.03, rot: 2 }], [1, {}]], { scaled: true }),
};

const MOON_POSE: Record<EnemyType, MoonPose> = {
  slime: 'swell',
  bat: 'snap',
  bones: 'rise',
  wraith: 'rear',
  warden: 'swell',
  spider: 'snap',
  serpent: 'snap',
  gargoyle: 'brace',
  matriarch: 'swell',
  crab: 'brace',
  jelly: 'swell',
  drowned: 'rear',
  keeper: 'rear',
  scarab: 'snap',
  mummy: 'rear',
  priest: 'rear',
  king: 'rear',
  glass: 'snap',
  eye: 'rear',
  herald: 'rear',
  eclipse: 'rear',
};

/** The pose `type` strikes for its moon move; a charged blow landing (`landed`) is thrown at the climber. Nothing for a type the table does not know (an old save's). */
export function moonPose(type: string, landed = false): Clip | undefined {
  const pose = (MOON_POSE as Partial<Record<string, MoonPose>>)[type];
  return pose && POSES[landed ? 'snap' : pose];
}

/** Every pose's name, for tests. */
export const MOON_POSES = Object.keys(POSES) as MoonPose[];

/**
 * How each enemy stands in the room (`FOE_LOOKS`) and what each move does to it
 * (`MOVE_LOOKS`), as records read by the canvas, the room and the stylesheet.
 */

import type { EnemyType } from '../game/data';
import type { ActKind } from '../game/types';

/**
 * How things look in the room, as data. The canvas, the room's DOM and its
 * styles all read these, so an enemy that flies or a move that draws through Siphon Verse
 * is said once, here, and never as a branch on a name.
 */

/** How an enemy stands in the room. Anything left out is the usual. */
export interface FoeLook {
  /** Design pixels its figure flies above the floor (its shadow stays on the floor). */
  lift?: number;
  /** Where its name plate sits over it: a share of its height plus pixels (usually 100% + 10px). */
  plate?: [number, number];
  /** Height of the stun stars, as a share of its width from its top (usually 4px above it). */
  stars?: number;
  /** Another enemy whose attack effect it borrows: bites look like claw marks, stone fists like a club. */
  attackLike?: EnemyType;
  /** Where its body's leading edge is, as a share of its box from the left (usually `FOE_FRONT`): its lunges stop with that edge at the climber's front. */
  front?: number;
}

/** The usual leading edge of an enemy's body in its box: the art leaves a margin round the figure. */
export const FOE_FRONT = 0.12;

export const FOE_LOOKS: Partial<Record<EnemyType, FoeLook>> = {
  slime: { plate: [0.72, 10], stars: 0.24 },
  bat: { lift: 54, plate: [0.96, 6], stars: 0.06 },
  spider: { attackLike: 'bat' },
  serpent: { attackLike: 'bat' },
  matriarch: { attackLike: 'bat' },
  gargoyle: { attackLike: 'bones' },
};

const NO_LOOK: FoeLook = {};

/** The look of an enemy type (any string: a save may name one this code does not know). */
export function foeLook(type: string): FoeLook {
  return (FOE_LOOKS as Partial<Record<string, FoeLook>>)[type] ?? NO_LOOK;
}

/** What one of the climber's moves does to the room besides its own effect. */
export interface MoveLook {
  /** Its effect draws health back from the enemy when the climber has Siphon Verse. */
  drains?: boolean;
}

/** Every move's look. A new move missing here does not compile. */
export const MOVE_LOOKS: Record<ActKind, MoveLook> = {
  attack: { drains: true },
  cleave: {},
  bash: {},
  bulwark: {},
  block: {},
  secondwind: {},
  ember: { drains: true },
  ward: {},
  frost: { drains: true },
  storm: { drains: true },
  rend: {},
  warcry: {},
  meteor: { drains: true },
  tomb: { drains: true },
};

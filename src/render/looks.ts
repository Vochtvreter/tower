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
  /** Where the ice and the flames on it stand, as a share of its height from the top, when its art ends above its box's foot (a flyer's). */
  feet?: number;
  /** Where the flames on it stand, when its body is held up off its feet (the same share; its `feet` if left out). */
  fire?: number;
  /** Its box in design pixels, when it is not the usual for its kind (`enemySizeOf`): a whole multiple of its art's grid. */
  size?: number;
  /**
   * A boss's: how far its art reaches to either side of its middle where name plates stand, design pixels. It is drawn over the
   * plates, so in a pack those next to it make way (`packPlate` in floats.ts); `left` for one that stands behind another.
   */
  shoulders?: { right: number; left?: number };
  /** Another enemy whose attack effect it borrows: bites look like claw marks, stone fists like a club. */
  attackLike?: EnemyType;
}

export const FOE_LOOKS: Partial<Record<EnemyType, FoeLook>> = {
  slime: { plate: [0.8, 10], stars: 0.32 },
  bat: { lift: 54, plate: [0.96, 6], stars: 0.2, feet: 0.7 },
  spider: { attackLike: 'bat' },
  serpent: { attackLike: 'bat' },
  matriarch: { attackLike: 'bat', fire: 0.62, shoulders: { right: 126 } },
  gargoyle: { attackLike: 'bones' },
  warden: { shoulders: { right: 86 } },
  king: { shoulders: { right: 86 } },
  // its corona reaches past its box, further as it rears up to call the moon: the plate stands over all of it
  eclipse: { plate: [1, 46], fire: 0.83, shoulders: { right: 102, left: 100 } },
};

/**
 * The final bosses' looks: they are kept out of the enemy table, so they are named by the figure they wear. The
 * Unsealed Reborn is a third bigger than a boss (its 64 grid at a boss's five pixels). Its horns reach the top of
 * the room, so what is being done to it is written on its plate over the room, as the Unsealed's is (`BossPlate`).
 */
const FINAL_LOOKS: Record<string, FoeLook> = {
  unsealed: { fire: 0.83 },
  reborn: { size: 320, plate: [0.84, 0], stars: 0.12 },
};

const NO_LOOK: FoeLook = {};

/** The look of an enemy type (any string: a save may name one this code does not know). */
export function foeLook(type: string): FoeLook {
  return (FOE_LOOKS as Partial<Record<string, FoeLook>>)[type] ?? FINAL_LOOKS[type] ?? NO_LOOK;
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
  hallowed: { drains: true },
  pin: { drains: true },
  flash: {},
  ground: {},
  volley: { drains: true },
  heartseeker: { drains: true },
  beads: {},
};

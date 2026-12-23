/**
 * How each enemy stands in the room (`FOE_LOOKS`), where its face is
 * (`FOE_FACES`) and what each move does to it (`MOVE_LOOKS`), as records read
 * by the canvas, the room and the stylesheet.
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
  /** How far over it goes when it slips on a peel, degrees (usually `SLIP`, on to its back): what crawls, flies or wobbles lands on its head. */
  slip?: number;
}

/** How far over an enemy goes when it slips, degrees: on to its back, away from the climber. */
export const SLIP = 98;

export const FOE_LOOKS: Partial<Record<EnemyType, FoeLook>> = {
  slime: { plate: [0.8, 10], stars: 0.32, slip: 165 },
  bat: { lift: 54, plate: [0.96, 6], stars: 0.2, feet: 0.7, slip: 172 },
  spider: { attackLike: 'bat', slip: 180 },
  serpent: { attackLike: 'bat', slip: 150 },
  matriarch: { attackLike: 'bat', fire: 0.62, slip: 180, shoulders: { right: 126 } },
  gargoyle: { attackLike: 'bones' },
  crab: { slip: 180 },
  scarab: { slip: 180 },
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

/** Where a monster's face is: custard lands there, and stays. */
export interface FoeFace {
  /** The part of its rig the face is on (`FOE_PARTS`): the custard goes where that part goes. */
  part: string;
  /** Its middle, as shares of the figure's box. */
  at: [number, number];
}

/** Every monster's face. A new monster missing here does not compile; a test checks each is on a part that is there. */
export const FOE_FACES: Record<EnemyType, FoeFace> = {
  slime: { part: 'Face', at: [0.48, 0.55] },
  bat: { part: 'Body', at: [0.5, 0.42] },
  bones: { part: 'Skull', at: [0.5, 0.21] },
  wraith: { part: 'Body', at: [0.5, 0.28] },
  warden: { part: 'Bell', at: [0.49, 0.25] },
  spider: { part: 'Body', at: [0.5, 0.57] },
  serpent: { part: 'Head', at: [0.19, 0.21] },
  gargoyle: { part: 'Body', at: [0.51, 0.31] },
  matriarch: { part: 'Body', at: [0.49, 0.28] },
  crab: { part: 'Body', at: [0.55, 0.36] },
  jelly: { part: 'Bell', at: [0.48, 0.3] },
  drowned: { part: 'Body', at: [0.41, 0.37] },
  keeper: { part: 'Head', at: [0.48, 0.24] },
  scarab: { part: 'Head', at: [0.2, 0.57] },
  mummy: { part: 'Head', at: [0.48, 0.2] },
  priest: { part: 'Body', at: [0.51, 0.4] },
  king: { part: 'Body', at: [0.51, 0.27] },
  glass: { part: 'Core', at: [0.5, 0.55] },
  eye: { part: 'Iris', at: [0.42, 0.45] },
  herald: { part: 'Head', at: [0.47, 0.22] },
  eclipse: { part: 'Eye', at: [0.46, 0.43] },
};
/** The final bosses' faces, by the figure they wear. */
const FINAL_FACES: Record<string, FoeFace> = {
  unsealed: { part: 'Eye', at: [0.46, 0.43] },
  reborn: { part: 'Eye', at: [0.55, 0.48] },
};
/** For a type this code does not know: near the top of its first part. */
const SOME_FACE: FoeFace = { part: 'Body', at: [0.5, 0.3] };

/** Where the face of an enemy type is (any string: a save may name one this code does not know). */
export function foeFace(type: string): FoeFace {
  return (FOE_FACES as Partial<Record<string, FoeFace>>)[type] ?? FINAL_FACES[type] ?? SOME_FACE;
}

/** What one of the climber's moves does to the room besides its own effect. */
export interface MoveLook {
  /** It is the climber getting out of a blow's way: the blow is drawn going by him, not landing. */
  dodges?: boolean;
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
  custard: {},
  peel: {},
  seltzer: {},
  pratfall: { dodges: true },
  bow: {},
  clowncar: {},
  cannon: {},
  cushion: {},
};

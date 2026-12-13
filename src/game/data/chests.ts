/**
 * The treasure chests' numbers (docs/specs/chests.md): the loot table a room's chest is rolled on, as a monster's
 * drops are, what its rare bonus can be, and what the alchemist's own upgrades take of the materials only chests
 * hold (`TOWER_MATS[tower].chest`). The rules are in `chest.ts` one level up.
 */

import type { ScalarDial } from './dials';

/** What a row of the table gives: gold, the tower's commons, its chest-only material, a stone of power (a blood tower), or the bonus. */
export type ChestGives = 'gold' | 'commons' | 'only' | 'stone' | 'bonus';
/** What the bonus is: the tower's rare, a finished potion of a recipe the climber knows, a chest of gold several times over, or (under the moon) a Moon Chisel. */
export type ChestBonus = 'rare' | 'potion' | 'jackpot' | 'chisel';

/**
 * A chest's gold: the floor's reward this many times over (as it always was). Every other size below is a ratio of
 * a drop or a price the game already has, so a rescale of those carries the chests with it.
 */
export let CHEST_GOLD = 6;
/**
 * The commons a chest holds, of one of its tower's commons: what this many ordinary kills on its floor drop
 * (`DROP_COMMON`, the floor's weight, luck and a potion of plenty counted), a count past a whole number being a
 * chance of one more. Low in a tower that is often none. Sized with `DROP_COMMON` (4 to 4.6) so that set one's
 * hours stay about where they were: every short climb opens the low chests, and one common in each was a third
 * more commons in the Needle.
 */
export let CHEST_COMMON_KILLS = 8;
/** The chance a chest holds its tower's chest-only material (luck counted), and the chest that always does after this many without. */
export let CHEST_ONLY = 0.5;
export let CHEST_ONLY_DRY = 2;
/**
 * The chance a chest in a blood tower holds a stone, as this many ordinary kills' chances of one (`STONE_DROP`):
 * one chest in twenty. Not every chest (the owner, 2026-12-13: stones should not drop all the time, they are part
 * of the grind). The stone is found as a kill's is (`dropStone`), so whatever decides a stone's tier decides it here.
 */
export let CHEST_STONE_KILLS = 4;
/** The chance a chest holds a bonus too. */
export let CHEST_BONUS = 0.05;
/** A jackpot is the chest's gold this many times over again. */
export let CHEST_JACKPOT = 5;

/** The loot table, in the order it is rolled: each row's chance (a dial; the stone's in kills' chances) and where it applies. A chest in any tower is rolled on all of it. */
export const CHEST_TABLE: { gives: ChestGives; chance: () => number; moon?: boolean }[] = [
  { gives: 'gold', chance: () => 1 },
  { gives: 'commons', chance: () => 1 },
  { gives: 'only', chance: () => CHEST_ONLY },
  { gives: 'stone', chance: () => CHEST_STONE_KILLS, moon: true },
  { gives: 'bonus', chance: () => CHEST_BONUS },
];

/** The bonus's own table: each kind's weight, and whether only a blood tower's chest holds it. One that cannot be given (no recipe known, no Pentagram) is left out of the draw. */
export const CHEST_BONUSES: { gives: ChestBonus; weight: number; moon?: boolean }[] = [
  { gives: 'jackpot', weight: 3 },
  { gives: 'rare', weight: 3 },
  { gives: 'potion', weight: 2 },
  { gives: 'chisel', weight: 2, moon: true },
];

/**
 * The alchemist's upgrades (alchemy.md, A16 left them for later): bellows, each level making the still
 * `BELLOWS_STEP` faster, the kth paid with `BELLOWS_CHEST` of the kth pale tower's chest material and
 * `BELLOWS_GOLD` of that tower's band of gear in gold; and more stills (`STILLS`), brewing at the same time.
 */
export let BELLOWS_STEP = 0.15;
export let BELLOWS_CHEST = 3;
export let BELLOWS_GOLD = 0.04;
/** The stills beyond the first: the pale tower whose chest material each takes, how many, and its gold as a share of that tower's band. */
export const STILLS: { tower: string; n: number; gold: number }[] = [
  { tower: 'beacon', n: 6, gold: 0.1 },
  { tower: 'needle', n: 6, gold: 0.1 },
];

export const CHEST_DIALS: Record<string, ScalarDial> = {
  CHEST_GOLD: { family: 'chest', get: () => CHEST_GOLD, set: (v) => (CHEST_GOLD = v) },
  CHEST_COMMON_KILLS: { family: 'chest', get: () => CHEST_COMMON_KILLS, set: (v) => (CHEST_COMMON_KILLS = v) },
  CHEST_ONLY: { family: 'chest', get: () => CHEST_ONLY, set: (v) => (CHEST_ONLY = v) },
  CHEST_ONLY_DRY: { family: 'chest', get: () => CHEST_ONLY_DRY, set: (v) => (CHEST_ONLY_DRY = v) },
  CHEST_STONE_KILLS: { family: 'chest', get: () => CHEST_STONE_KILLS, set: (v) => (CHEST_STONE_KILLS = v) },
  CHEST_BONUS: { family: 'chest', get: () => CHEST_BONUS, set: (v) => (CHEST_BONUS = v) },
  CHEST_JACKPOT: { family: 'chest', get: () => CHEST_JACKPOT, set: (v) => (CHEST_JACKPOT = v) },
  BELLOWS_STEP: { family: 'chest', get: () => BELLOWS_STEP, set: (v) => (BELLOWS_STEP = v) },
  BELLOWS_CHEST: { family: 'chest', get: () => BELLOWS_CHEST, set: (v) => (BELLOWS_CHEST = v) },
  BELLOWS_GOLD: { family: 'chest', get: () => BELLOWS_GOLD, set: (v) => (BELLOWS_GOLD = v) },
};

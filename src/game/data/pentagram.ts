/**
 * The Pentagram's numbers (docs/specs/blood-moon.md, B16; the owner's design page "The Blood Moon"): its ten
 * places and twenty lines, the stones of power that are set in it and what each gives, and what dust buys.
 * The rules that use them are in `pentagram.ts` one level up.
 */

import type { ScalarDial } from './dials';

/** The five large stones, one for each point of the star, and the five small ones, for its crossings. */
export type BigStone = 'hour' | 'pyre' | 'blood' | 'soul' | 'grave';
export type SmallStone = 'heart' | 'iron' | 'wrath' | 'quick' | 'keen';
export type StoneKind = BigStone | SmallStone;
export const BIG_STONES: BigStone[] = ['hour', 'pyre', 'blood', 'soul', 'grave'];
export const SMALL_STONES: SmallStone[] = ['heart', 'iron', 'wrath', 'quick', 'keen'];

export interface StoneDef {
  name: string;
  /** A large stone sits on its own point of the circle; a small one on any crossing. */
  big: boolean;
  /** What it gives at tier I with every line lit, in words for the player (`{v}` is the figure). */
  text: string;
  /** What a tier adds, with every line lit: a share (0.06 is 6%), or crit in points for the Keen shard. */
  step: number;
  /** The most it can give, however high its tier and however much a pact strengthens it (0 for none). */
  cap: number;
  /** Its colour on the page, for its name only: the board never shows the shards' colours. */
  color: string;
}

export const STONES: Record<StoneKind, StoneDef> = {
  hour: { name: 'Hourstone', big: true, text: "Enemies' fury builds {v} slower", step: 0.06, cap: 0.6, color: '#ffd21f' },
  pyre: { name: 'Pyrestone', big: true, text: 'A falling enemy bursts for {v} of its health onto the other enemies in the room', step: 0.04, cap: 0, color: '#ff7a1a' },
  blood: { name: 'Bloodstone', big: true, text: "{v} of every blow you take bleeds out over 4 seconds instead; what is still owed is forgiven when the room is cleared or Last Vigil holds", step: 0.08, cap: 0.6, color: '#ff1f3d' },
  soul: { name: 'Soulstone', big: true, text: 'Every elite or boss slain makes your blows {v} harder and the blows you take as much softer, until the climb ends', step: 0.005, cap: 0, color: '#a43cff' },
  grave: { name: 'Gravestone', big: true, text: 'An enemy under {v} of its health falls; a boss under half that', step: 0.02, cap: 0, color: '#9ab0a0' },
  heart: { name: 'Heart Shard', big: false, text: '{v} health', step: 0.02, cap: 0, color: '#e5484d' },
  iron: { name: 'Iron Shard', big: false, text: '{v} armor', step: 0.02, cap: 0, color: '#6c9bf0' },
  wrath: { name: 'Wrath Shard', big: false, text: '{v} power', step: 0.02, cap: 0, color: '#ffb84a' },
  quick: { name: 'Quick Shard', big: false, text: '{v} speed', step: 0.02, cap: 0, color: '#8be05c' },
  keen: { name: 'Keen Shard', big: false, text: '{v} crit chance', step: 1, cap: 0, color: '#b46cff' },
};

/**
 * The board: five points on the circle (0 top, then clockwise), each taking one kind of large stone, and five
 * crossings where the star's lines cut each other (5 to 9), each taking any small stone. `x`, `y` are on a
 * circle of radius 1 about the middle.
 */
export const PLACES: { x: number; y: number; kind: BigStone | null }[] = [
  { x: 0, y: -1, kind: 'hour' },
  { x: 0.951, y: -0.309, kind: 'pyre' },
  { x: 0.588, y: 0.809, kind: 'blood' },
  { x: -0.588, y: 0.809, kind: 'soul' },
  { x: -0.951, y: -0.309, kind: 'grave' },
  { x: 0.225, y: -0.309, kind: null },
  { x: 0.363, y: 0.118, kind: null },
  { x: 0, y: 0.382, kind: null },
  { x: -0.363, y: 0.118, kind: null },
  { x: -0.225, y: -0.309, kind: null },
];

/** The twenty lines: the ring between the points, and the star's five lines cut into three by its crossings. Every place meets four. */
export const LINES: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 0],
  [0, 5], [5, 6], [6, 2],
  [1, 6], [6, 7], [7, 3],
  [2, 7], [7, 8], [8, 4],
  [3, 8], [8, 9], [9, 0],
  [4, 9], [9, 5], [5, 1],
];

/** How many colours a shard can be; a prismatic shard (`PRISM`) matches every one. */
export const COLOURS = 5;
export const PRISM = COLOURS;
/** The highest tier of stone: one for each blood tower (the Blood Spire's are tier I). */
export const STONE_TIERS = 5;

/**
 * A stone's power grows with its tier to this power (1 for in step with it): at 1, tier IV was a third more than
 * tier III and V a quarter more than IV, and players called the later tiers hollow (Blood Moon final report, open
 * call 3). At 1.2 each tier is a clearer step: II 2.3 times a tier I, III 3.7, IV 5.3, V 6.9 (1.3 cut set two by a
 * fifth on the bot).
 */
export let STONE_TIER_POWER = 1.2;
/** A stone burns at this share of its power alone, and each lit line that meets it adds `STONE_LINE`. */
export let STONE_BASE = 0.4;
export let STONE_LINE = 0.15;
/** The chance that a new shard is prismatic. */
export let PRISM_CHANCE = 0.04;
/** The chance an ordinary kill in a blood tower drops a stone; an elite's is `STONE_ELITE` times it, a boss's is `STONE_BOSS`.
 * One in 80 (the owner's call, 2026-12-13: at one in 20 a climber found 16 to 290 stones an hour and a tier V board took two to four hours; stones are part of the grind).
 * One in 250 since the owner's second call that day ("Slowly yes": a climber new to the moon had all ten places set in
 * one and a half to three hours, in the first blood tower; now the board fills over the first towers). */
export let STONE_DROP = 0.004;
export let STONE_ELITE = 4;
/** The chance a blood tower's boss drops a stone (the owner's call, 2026-12-13: a boss always dropped one, and a climber who beats the Blood Spire's sixty times an hour filled the board in minutes). */
export let STONE_BOSS = 0.25;
/**
 * A blood tower drops stones of every tier, most of them of its own (I in the Blood Spire to V in the Blood
 * Needle; the owner's call, 2026-12-13: an easy tower is farmed fast for a small chance of a high stone, a hard one
 * slowly for a good chance). Each tier above the tower's own is `STONE_TIER_UP` times as likely as the one under
 * it, each tier below `STONE_TIER_DOWN` times as likely as the one over it.
 */
export let STONE_TIER_UP = 0.25;
export let STONE_TIER_DOWN = 0.5;
/** The share of the stones found that are large. */
export let STONE_BIG = 0.4;
/** How many stones the pouch holds beside those set: a stone found with it full is ground to dust on the spot. */
export let POUCH_CAP = 60;
/** Dust for grinding a tier I stone; each tier doubles it. */
export let GRIND_DUST = 2;
/** What dust buys, in grinds of the stone it is done to: recutting one shard, grafting a stone into a place, transmuting a large stone's kind. */
export let RECUT_COST = 2;
export let GRAFT_COST = 3;
export let TRANSMUTE_COST = 3;
/** How long a Bloodstone's bleed runs, in seconds. */
export let BLEED_SECONDS = 4;

export const PENTA_DIALS: Record<string, ScalarDial> = {
  STONE_TIER_POWER: { family: 'moon', get: () => STONE_TIER_POWER, set: (v) => (STONE_TIER_POWER = v) },
  STONE_BASE: { family: 'moon', get: () => STONE_BASE, set: (v) => (STONE_BASE = v) },
  STONE_LINE: { family: 'moon', get: () => STONE_LINE, set: (v) => (STONE_LINE = v) },
  PRISM_CHANCE: { family: 'moon', get: () => PRISM_CHANCE, set: (v) => (PRISM_CHANCE = v) },
  STONE_DROP: { family: 'moon', get: () => STONE_DROP, set: (v) => (STONE_DROP = v) },
  STONE_TIER_UP: { family: 'moon', get: () => STONE_TIER_UP, set: (v) => (STONE_TIER_UP = v) },
  STONE_TIER_DOWN: { family: 'moon', get: () => STONE_TIER_DOWN, set: (v) => (STONE_TIER_DOWN = v) },
  STONE_BOSS: { family: 'moon', get: () => STONE_BOSS, set: (v) => (STONE_BOSS = v) },
  STONE_ELITE: { family: 'moon', get: () => STONE_ELITE, set: (v) => (STONE_ELITE = v) },
  STONE_BIG: { family: 'moon', get: () => STONE_BIG, set: (v) => (STONE_BIG = v) },
  POUCH_CAP: { family: 'moon', get: () => POUCH_CAP, set: (v) => (POUCH_CAP = v) },
  GRIND_DUST: { family: 'moon', get: () => GRIND_DUST, set: (v) => (GRIND_DUST = v) },
  RECUT_COST: { family: 'moon', get: () => RECUT_COST, set: (v) => (RECUT_COST = v) },
  GRAFT_COST: { family: 'moon', get: () => GRAFT_COST, set: (v) => (GRAFT_COST = v) },
  TRANSMUTE_COST: { family: 'moon', get: () => TRANSMUTE_COST, set: (v) => (TRANSMUTE_COST = v) },
  BLEED_SECONDS: { family: 'moon', get: () => BLEED_SECONDS, set: (v) => (BLEED_SECONDS = v) },
};

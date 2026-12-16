/**
 * The alchemist's numbers (docs/specs/alchemy.md): what condensing experience and gold into knowledge costs, the
 * potions brewed from knowledge and a first-set tower's materials, how long one lasts, how many are kept, how
 * brewing masters a recipe, and how a warp in the past multiplies its drops. The rules are in `alchemy.ts` one
 * level up.
 */

import type { ScalarDial } from './dials';

/**
 * What a potion strengthens: a stat by a share of it, skill damage (`spellPower`), or what the climb brings: the
 * chance of a common drop (`drops`), the gold of kills and floors (`gold`), the experience gained (`xp`), the
 * chance a kill under the Blood Moon drops a stone of power (`stones`).
 */
/** What a potion, or an addition to one, strengthens. `crit` (a share of a hit's chance, 0.05 = five points) and `haste` (skills come sooner) come only from additions. */
export type PotionGives = 'health' | 'armor' | 'power' | 'speed' | 'skills' | 'drops' | 'gold' | 'xp' | 'stones' | 'crit' | 'haste';

/** What the recipe book calls a drink (the owner's words): only its name, each works the same way. */
export type PotionKind = 'potion' | 'tincture' | 'elixir';

/** A recipe: its name, what it strengthens and by how much at its first mastery, and its reagents from the first set. */
export interface PotionDef {
  name: string;
  /** Short, for chips and buttons. */
  short: string;
  kind: PotionKind;
  gives: PotionGives;
  /** The share it adds to what it gives, before mastery. */
  share: number;
  /** A second thing it strengthens by the same share (the Seeker's Philter: every drop, the stones with them). */
  also?: PotionGives;
  /** The first-set tower its reagents drop in (a hint in the book). */
  tower: string;
  /** Its reagents and how many of each a brew takes (times `REAGENT_MULT`). Researching all of them discovers it. */
  mats: Record<string, number>;
  /** Its colour on the page and in the panel. */
  color: string;
}

/**
 * The recipe book: one drink a first-set tower from one of its commons, and three from two commons of one tower,
 * each a twentieth or so of what the bot's climb up that tower brings (`MAT_YIELD`). The reagents are the pale
 * towers' on purpose (the owner's call): under the Blood Moon the climber goes back to the first set to gather them.
 * None is known at first: researching batches of materials discovers every recipe made of them (`research`).
 */
export const POTIONS = {
  vigor: { name: 'Draught of Vigor', short: 'Vigor', kind: 'potion', gives: 'health', share: 0.12, tower: 'crooked', mats: { hide: 7 }, color: '#e0584f' },
  fury: { name: 'Fang Tonic', short: 'Fury', kind: 'potion', gives: 'power', share: 0.1, tower: 'fangs', mats: { fang: 9 }, color: '#f0a040' },
  shell: { name: 'Pearlshell Tincture', short: 'Shell', kind: 'tincture', gives: 'armor', share: 0.15, tower: 'beacon', mats: { shell: 4 }, color: '#6fb6e0' },
  sun: { name: 'Sunfire Elixir', short: 'Haste', kind: 'elixir', gives: 'speed', share: 0.06, tower: 'ziggurat', mats: { sunstone: 6 }, color: '#f2d45c' },
  void: { name: 'Starless Philter', short: 'Arcana', kind: 'potion', gives: 'skills', share: 0.15, tower: 'needle', mats: { voidsilk: 9 }, color: '#b07ef0' },
  // Three that strengthen what a climb brings, not the climber (the owner's ask, 2026-12-13), each from two commons.
  // They do not make a pile: a knowledge costs about a third of the experience and gold a potion's half hour brings,
  // so the insight tincture turns gold into experience and the gilt elixir experience into gold, a little ahead of
  // even, more with mastery. Plenty is commons only (rares stay rare).
  plenty: { name: 'Gatherer’s Elixir', short: 'Plenty', kind: 'elixir', gives: 'drops', share: 0.3, tower: 'crooked', mats: { wick: 3, gel: 3 }, color: '#7fd06a' },
  sage: { name: 'Tincture of Insight', short: 'Insight', kind: 'tincture', gives: 'xp', share: 0.3, tower: 'beacon', mats: { pearl: 2, stormgel: 2 }, color: '#4fd6c4' },
  gilt: { name: 'Scarab Gilt Elixir', short: 'Gilt', kind: 'elixir', gives: 'gold', share: 0.3, tower: 'ziggurat', mats: { scarab: 5, linen: 5 }, color: '#c99a2e' },
  // From what only the Needle's chests hold (chests.md, C8): drops come more often, the stones of power with them
  // (the owner's call, 2026-12-16: it is a drink for drops, stones included, so it works before the moon too, and
  // says nothing of stones until there are any). Commons as the Gatherer's Elixir, and kills under the Blood Moon
  // drop stones more often (not chests or bosses, which always hold one).
  seeker: { name: 'Seeker’s Philter', short: 'Seeker', kind: 'potion', gives: 'stones', also: 'drops', share: 0.5, tower: 'needle', mats: { prism: 2, glass: 6 }, color: '#e06a8c' },
} as const satisfies Record<string, PotionDef>;

export type PotionId = keyof typeof POTIONS;
export const POTION_IDS = Object.keys(POTIONS) as PotionId[];

/**
 * Condensing one knowledge costs the experience of this many ordinary kills at the climber's frontier (its deepest
 * floor in the newest tower it has entered), so its price follows what the climber earns, in every set, and farming
 * an old tower does not make it cheaper. Keeping one potion up takes about a third of the experience a climb brings
 * (15% to 50% by tower, measured with the bot): a choice beside levels and training in the first set, and
 * where the pile goes once they are bought.
 */
export let KNOW_KILLS = 30;
/** And the gold of this many ordinary kills there (the pile of gold goes the same way). */
export let KNOW_GOLD_KILLS = 30;
/** Game seconds of climbing a potion lasts (it runs only while the climber climbs, live or away, never at the gate). */
export let POTION_SECONDS = 1800;
/** Potions of one recipe kept on the shelf at most: twelve hours of one kept up, about an away window. */
export let POTION_SHELF = 24;
/**
 * Game seconds the alchemist takes over one brew: an hour (the owner's call, 2026-12-13; faster brewing and
 * brewing several at once are for upgrades to come). Twice a potion's working time, so the still alone keeps
 * no recipe up for good: the shelf is what was brewed while the climber was not drinking. It runs live, at
 * the gate and away.
 */
export let BREW_SECONDS = 3600;
/** Brews waiting at the still at most, those brewing among them (a day's work). */
export let BREW_QUEUE = 24;
/** A multiple on the alchemist's speed (upgrades to come raise it). */
export let BREW_SPEED = 1;
/** Brews made at the same time, the first ones waiting (upgrades to come raise it). */
export let BREW_STILLS = 1;
/**
 * Game seconds condensing one knowledge takes (the owner's call, 2026-12-13: 20 minutes). Paid when set, made one
 * at a time, live, at the gate and away, like the still's brews.
 */
export let CONDENSE_SECONDS = 1200;
/**
 * Research (the owner's call, 2026-12-13): the alchemist knows no recipe at first. Batches of materials put into
 * research, `RESEARCH_BATCH` of one material each and `RESEARCH_SLOTS` at most, are studied for `RESEARCH_SECONDS`
 * a batch, and every recipe made only of the materials studied together is then known. Spent whether or not it finds
 * anything: what to put in is the player's guess, and the book's hints (each unknown recipe's kind and tower) help.
 */
export let RESEARCH_BATCH = 10;
export let RESEARCH_SLOTS = 3;
export let RESEARCH_SECONDS = 1800;
/** Condensed knowledge kept at most (what is condensing counted). */
export let KNOW_SHELF = 60;
/** A multiple on every recipe's reagent count. */
export let REAGENT_MULT = 1;
/**
 * Mastery: a recipe's next mastery comes after twice the brews of the last (`MASTERY_FIRST`, then 3x, 7x, 15x
 * it...), each adding `MASTERY_STEP` of the potion's first strength, up to `MASTERY_MAX`. Small steps that keep
 * coming, slower and slower, in both sets.
 */
export let MASTERY_FIRST = 4;
export let MASTERY_STEP = 0.1;
export let MASTERY_MAX = 10;

/**
 * Additions (the owner's call, 2026-12-16: chest finds keep a use once the alchemist's upgrades are bought): what a
 * first-set tower's chests alone hold can be researched, and is then added to any brew for `ADD_COST` of it more.
 * The bottle carries a second, small effect while it works. Sized well under a potion: a potion's own share is 6
 * to 15%.
 */
export let ADD_COST = 1;
/** Sealing Wax: the bottle lasts this share longer. */
export let ADD_LASTS = 0.5;
export let ADD_HEALTH = 0.05;
export let ADD_CRIT = 0.05;
export let ADD_HASTE = 0.05;
export let ADD_GOLD = 0.1;
/** What an addition does: `lasts` lengthens the bottle, anything else is a share of that power while the bottle works. */
export interface AdditionDef {
  gives: PotionGives | 'lasts';
  size: () => number;
}
/** The additions, by the chest material that makes them (the first set's five: `TOWER_MATS[tower].chest`). */
export const ADDITIONS: Record<string, AdditionDef> = {
  wax: { gives: 'lasts', size: () => ADD_LASTS },
  antivenom: { gives: 'health', size: () => ADD_HEALTH },
  whaleoil: { gives: 'crit', size: () => ADD_CRIT },
  myrrh: { gives: 'haste', size: () => ADD_HASTE },
  prism: { gives: 'gold', size: () => ADD_GOLD },
};
export const ADDITION_IDS = Object.keys(ADDITIONS);
/** Researches kept in the alchemist's journal. */
export const JOURNAL_KEPT = 24;

/** This module's single-number tuning constants, for `SCALAR_DIALS` (only the module that declares one can set it). */
export const ALCHEMY_DIALS: Record<string, ScalarDial> = {
  KNOW_KILLS: { family: 'alchemy', get: () => KNOW_KILLS, set: (v) => (KNOW_KILLS = v) },
  KNOW_GOLD_KILLS: { family: 'alchemy', get: () => KNOW_GOLD_KILLS, set: (v) => (KNOW_GOLD_KILLS = v) },
  POTION_SECONDS: { family: 'alchemy', get: () => POTION_SECONDS, set: (v) => (POTION_SECONDS = v) },
  POTION_SHELF: { family: 'alchemy', get: () => POTION_SHELF, set: (v) => (POTION_SHELF = v) },
  CONDENSE_SECONDS: { family: 'alchemy', get: () => CONDENSE_SECONDS, set: (v) => (CONDENSE_SECONDS = v) },
  RESEARCH_BATCH: { family: 'alchemy', get: () => RESEARCH_BATCH, set: (v) => (RESEARCH_BATCH = v) },
  RESEARCH_SLOTS: { family: 'alchemy', get: () => RESEARCH_SLOTS, set: (v) => (RESEARCH_SLOTS = v) },
  RESEARCH_SECONDS: { family: 'alchemy', get: () => RESEARCH_SECONDS, set: (v) => (RESEARCH_SECONDS = v) },
  KNOW_SHELF: { family: 'alchemy', get: () => KNOW_SHELF, set: (v) => (KNOW_SHELF = v) },
  REAGENT_MULT: { family: 'alchemy', get: () => REAGENT_MULT, set: (v) => (REAGENT_MULT = v) },
  MASTERY_FIRST: { family: 'alchemy', get: () => MASTERY_FIRST, set: (v) => (MASTERY_FIRST = v) },
  MASTERY_STEP: { family: 'alchemy', get: () => MASTERY_STEP, set: (v) => (MASTERY_STEP = v) },
  MASTERY_MAX: { family: 'alchemy', get: () => MASTERY_MAX, set: (v) => (MASTERY_MAX = v) },
  BREW_SECONDS: { family: 'alchemy', get: () => BREW_SECONDS, set: (v) => (BREW_SECONDS = v) },
  BREW_QUEUE: { family: 'alchemy', get: () => BREW_QUEUE, set: (v) => (BREW_QUEUE = v) },
  BREW_SPEED: { family: 'alchemy', get: () => BREW_SPEED, set: (v) => (BREW_SPEED = v) },
  BREW_STILLS: { family: 'alchemy', get: () => BREW_STILLS, set: (v) => (BREW_STILLS = v) },
  ADD_COST: { family: 'alchemy', get: () => ADD_COST, set: (v) => (ADD_COST = v) },
  ADD_LASTS: { family: 'alchemy', get: () => ADD_LASTS, set: (v) => (ADD_LASTS = v) },
  ADD_HEALTH: { family: 'alchemy', get: () => ADD_HEALTH, set: (v) => (ADD_HEALTH = v) },
  ADD_CRIT: { family: 'alchemy', get: () => ADD_CRIT, set: (v) => (ADD_CRIT = v) },
  ADD_HASTE: { family: 'alchemy', get: () => ADD_HASTE, set: (v) => (ADD_HASTE = v) },
  ADD_GOLD: { family: 'alchemy', get: () => ADD_GOLD, set: (v) => (ADD_GOLD = v) },
};

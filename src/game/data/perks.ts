/**
 * The Hunt (docs/specs/perks.md): the tainted monsters' chances and strength,
 * the trophy each kind drops (`TROPHIES`), the tree of perks bought with
 * them (`PERKS`) and what a rank costs. The rules that use them are in
 * `perks.ts` one level up; nothing here is settled, every number is a first guess.
 */

import type { ScalarDial } from './dials';
import type { EnemyType } from './enemies';

/**
 * Chance that a monster met on a hunt comes up tainted: this much on the
 * tower's first floor, and `TAINT_GROWTH` more on each floor above, so they
 * gather near the top. An elite is tainted twice as often. GUESS (P29 sizes them).
 */
export let TAINT_CHANCE = 0.08;
export let TAINT_GROWTH = 0.02;
/** Share of a hunt's boss fights in which the warden is tainted. GUESS. */
export let TAINT_BOSS = 0.5;
/** A tainted monster fights, and pays, as one this many depths deeper. GUESS. */
export let TAINT_DEPTH = 8;
/** The guarantee: after this many of a kind met on hunts with none tainted, the next one is. GUESS. */
export let TAINT_EVERY = 15;

/** Rank 1 of a perk takes this many of each trophy it names, and each rank after `PERK_GROWTH` times the last (rounded up). GUESS. */
export let PERK_COUNT = 4;
export let PERK_GROWTH = 1.35;
/**
 * Gold for rank 1 of a perk; it grows like the trophies. At 5,000 the whole tree took 0.87M while a climber
 * held 14M to 34M after the Needle, so it never bound (round 3, B3). At 15,000 (2.6M) `scripts/hunt.cjs`'s
 * climbers ended the grind with 6.4M to 7.2M unspent once the later gold had grown (2026-12-13); at 45,000
 * (7.8M) they end with 1.2M to 3.2M, and the boss falls within about two hours of when it did (one seed each).
 * Those figures are in the gold of before the retune (docs/specs/retune.md, T4): the hunt's gold is worth 0.0334 of
 * what it was, so 45,000 became 1,500 and the tree takes about 260,000. 1,300 since the merchant (2026-12-18): the
 * bot trades every Ascended rank through him in the hunt and his gold competes with the perks'; at 1,500 the Knight's
 * hunt ran 19.5% long and the Spellwright's 16.9% (band 15%), at 1,300 all three hold (ISSUES.md).
 */
export let PERK_GOLD = 1300;
/** A keystone takes this many seal shards, and this many of its other trophy. GUESS. */
export let PERK_SEALS = 8;
export let PERK_KEY_COUNT = 50;
/** Each later keystone (by the phase it answers) costs this much more of both its trophies than the first, as a share of the first's: the ladder's rungs get further apart. */
export let PERK_KEY_RISE = 0.35;

/** The name of each monster kind's trophy; a warden's is the seal shard of its tower's point. Keyed by `EnemyType`, so a new monster without one does not compile. */
export const TROPHIES: Record<EnemyType, string> = {
  slime: 'Gloom Heart', bat: 'Black Wing', bones: 'Graven Skull', wraith: 'Guttered Flame', warden: 'Bell Seal',
  spider: 'Venom Sac', serpent: 'Shed Coil', gargoyle: 'Weeping Stone', matriarch: 'Brood Seal',
  crab: 'Black Claw', jelly: 'Stormglass', drowned: 'Rotted Compass', keeper: 'Tide Seal',
  scarab: 'Gilt Carapace', mummy: 'Broken Chain', priest: 'Ashen Mask', king: 'Sun Seal',
  glass: 'Black Splinter', eye: 'Lidless Eye', herald: "Herald's Tongue", eclipse: 'Star Seal',
};

/**
 * How many times the plain count a perk takes of each trophy (`perkPrice`), so that each tower's share of the tree
 * takes a more even share of the hunting for a climber fresh from the Needle. At one for every monster the first
 * towers' shares took 25 to 150 minutes and the Ziggurat's up to 11 hours (playtest round 4, T5: 1,541 Graven
 * Skulls in a night against a cost of 4). Sized with `scripts/hunt.cjs` against the grind rule (perks.md P20: about
 * 25 hours, a phase about every 5): at the first guess (the Spire's 3 to 3.5, the Fangs' 2 to 3) the phases came
 * 4 to 6 hours apart but the first, and the grind took 25 hours on one seed and up to 30 on others; at these,
 * 22 to 25 hours on three seeds a class, the first phase at 3.3 to 4.2.
 * Keyed by `EnemyType`, so a new monster without one does not compile. Dials `trophy.<monster>`.
 */
export const TROPHY_WEIGHT: Record<EnemyType, number> = {
  slime: 1.1, bat: 2.25, bones: 2, wraith: 2, warden: 1.75,
  spider: 1.1, serpent: 1.5, gargoyle: 2, matriarch: 1.5,
  crab: 1.5, jelly: 1, drowned: 1.15, keeper: 1,
  scarab: 1, mummy: 0.5, priest: 0.3, king: 1,
  glass: 1, eye: 1, herald: 1, eclipse: 1,
};

export type PerkBranch = 'root' | 'strike' | 'endure' | 'rite';
/** A keystone answers one of the final boss's phases; a capstone tops a branch and needs every perk it names. Both have one rank. */
export type PerkKind = 'rank' | 'keystone' | 'capstone';

export interface PerkDef {
  name: string;
  branch: PerkBranch;
  kind: PerkKind;
  /** Its top rank. */
  max: number;
  /** What one rank is worth, in the unit its words use (a share, or seconds). A dial: `perk.<id>`. */
  step: number;
  /** The two trophies a rank takes, by the monster that drops them. A keystone's first is its seal shard. */
  takes: [EnemyType, EnemyType];
  /** The perks it stands on: one of them with a rank opens it (a capstone needs them all). */
  needs: PerkId[];
  /** For a keystone: the final boss's phase it answers, from 1. */
  phase?: number;
}

const PERK_DEFS = {
  eye: { name: "Hunter's Eye", branch: 'root', kind: 'rank', max: 1, step: 0.02, takes: ['bones', 'bat'], needs: [] },

  bane: { name: 'Bane', branch: 'strike', kind: 'rank', max: 5, step: 0.02, takes: ['bat', 'spider'], needs: ['eye'] },
  sundering: { name: 'Sundering', branch: 'strike', kind: 'rank', max: 5, step: 0.03, takes: ['crab', 'scarab'], needs: ['bane'] },
  hexbreaker: { name: 'Hexbreaker', branch: 'strike', kind: 'rank', max: 3, step: 0.03, takes: ['priest', 'herald'], needs: ['bane'] },
  rending: { name: 'Rending Light', branch: 'strike', kind: 'keystone', max: 1, step: 2, takes: ['keeper', 'jelly'], needs: ['sundering'], phase: 3 },
  killing: { name: 'Killing Blow', branch: 'strike', kind: 'capstone', max: 1, step: 3, takes: ['eye', 'wraith'], needs: ['rending', 'hexbreaker'] },

  warding: { name: 'Warding', branch: 'endure', kind: 'rank', max: 5, step: 0.02, takes: ['bones', 'gargoyle'], needs: ['eye'] },
  unshaken: { name: 'Unshaken', branch: 'endure', kind: 'keystone', max: 1, step: 1, takes: ['warden', 'bones'], needs: ['warding'], phase: 1 },
  thick: { name: 'Thick Blood', branch: 'endure', kind: 'rank', max: 5, step: 0.06, takes: ['spider', 'serpent'], needs: ['warding'] },
  clean: { name: 'Clean Blood', branch: 'endure', kind: 'keystone', max: 1, step: 0.25, takes: ['matriarch', 'serpent'], needs: ['thick'], phase: 2 },
  vigil: { name: 'Last Vigil', branch: 'endure', kind: 'capstone', max: 1, step: 2, takes: ['drowned', 'mummy'], needs: ['unshaken', 'clean'] },

  patience: { name: 'Patience', branch: 'rite', kind: 'rank', max: 5, step: 0.04, takes: ['slime', 'mummy'], needs: ['eye'] },
  steady: { name: 'Steady Heart', branch: 'rite', kind: 'rank', max: 3, step: 0.15, takes: ['scarab', 'priest'], needs: ['patience'] },
  breath: { name: 'Iron Breath', branch: 'rite', kind: 'rank', max: 5, step: 0.05, takes: ['drowned', 'glass'], needs: ['patience'] },
  unweighed: { name: 'Unweighed', branch: 'rite', kind: 'keystone', max: 1, step: 1, takes: ['king', 'priest'], needs: ['steady'], phase: 4 },
  stillness: { name: 'Stillness', branch: 'rite', kind: 'keystone', max: 1, step: 0.2, takes: ['eclipse', 'glass'], needs: ['breath'], phase: 5 },
} satisfies Record<string, Omit<PerkDef, 'needs'> & { needs: string[] }>;

/** Every perk's id. Tables that need an entry for every perk are keyed by it. */
export type PerkId = keyof typeof PERK_DEFS;
/** The tree: every perk, root first, each branch from its foot to its top. */
export const PERKS: Record<PerkId, PerkDef> = PERK_DEFS as Record<PerkId, PerkDef>;
export const PERK_IDS = Object.keys(PERKS) as PerkId[];
/** The branches in the order the page lists them, with their names. */
export const PERK_BRANCHES: Record<PerkBranch, string> = { root: 'The Hunt', strike: 'Strike', endure: 'Endure', rite: 'Rite' };

/** This module's single-number tuning constants, for `SCALAR_DIALS` (only the module that declares one can set it). */
export const PERK_DIALS: Record<string, ScalarDial> = {
  TAINT_CHANCE: { family: 'perk', get: () => TAINT_CHANCE, set: (v) => (TAINT_CHANCE = v) },
  TAINT_GROWTH: { family: 'perk', get: () => TAINT_GROWTH, set: (v) => (TAINT_GROWTH = v) },
  TAINT_BOSS: { family: 'perk', get: () => TAINT_BOSS, set: (v) => (TAINT_BOSS = v) },
  TAINT_DEPTH: { family: 'perk', get: () => TAINT_DEPTH, set: (v) => (TAINT_DEPTH = v) },
  TAINT_EVERY: { family: 'perk', get: () => TAINT_EVERY, set: (v) => (TAINT_EVERY = v) },
  PERK_COUNT: { family: 'perk', get: () => PERK_COUNT, set: (v) => (PERK_COUNT = v) },
  PERK_GROWTH: { family: 'perk', get: () => PERK_GROWTH, set: (v) => (PERK_GROWTH = v) },
  PERK_GOLD: { family: 'perk', get: () => PERK_GOLD, set: (v) => (PERK_GOLD = v) },
  PERK_SEALS: { family: 'perk', get: () => PERK_SEALS, set: (v) => (PERK_SEALS = v) },
  PERK_KEY_RISE: { family: 'perk', get: () => PERK_KEY_RISE, set: (v) => (PERK_KEY_RISE = v) },
  PERK_KEY_COUNT: { family: 'perk', get: () => PERK_KEY_COUNT, set: (v) => (PERK_KEY_COUNT = v) },
};

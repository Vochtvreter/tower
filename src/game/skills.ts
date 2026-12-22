/**
 * Skills: the numbers every skill works with, a climber's ranks in its five
 * skills, the alterations it has learned, and the skill points training
 * gives. Buying any of them is in `sim.ts`.
 */

import { CLASSES, CLASS_SKILLS, SKILLS, SKILL_MAX_RANK, trainCost } from './data';
import type { SkillId } from './data';
import type { Character, ClassId } from './types';

/* ------------------------------------------------------------------ */
/* Skill numbers                                                       */
/* ------------------------------------------------------------------ */

/**
 * The numbers each skill works with. Everything that fights, describes or
 * rates a skill reads them from here, so retuning a skill is one line. A
 * number with a `...Rank` twin is what the skill has at rank 1, and the twin
 * is added for every rank past it (`ranked`).
 */
const SKILL_NUMBERS = {
  cleave: 2.2,
  cleaveRank: 0.2,
  bash: 1.4,
  bashStun: 1.25,
  bashStunRank: 0.25,
  /** Iron Will's armor bonus, which holds below `ironwillBelow` of health. */
  ironwill: 0.5,
  ironwillRank: 0.06,
  ironwillBelow: 0.5,
  /** Against an Iron Will knight's armor, no hit counts as bigger than this many usual hits. */
  ironwillMaxHit: 1.3,
  ironwillMaxHitRank: -0.06,
  /** Share of poison an Iron Will knight shrugs off. */
  ironwillVenom: 0.5,
  secondwind: 0.35,
  secondwindRank: 0.05,
  /** Second Wind fires below this share of health. */
  secondwindBelow: 0.35,
  /**
   * Share of Second Wind's cooldown that each full health's worth of hits takes off it.
   * Its slow clock alone suits long fights against slow hitters; this lets it keep pace
   * with fast, hard ones (Spire Serpents) too.
   */
  secondwindRecharge: 1.5,
  /** Blows a raised Bulwark holds (the fraction of one carries over to the next raise). */
  bulwarkBlows: 1,
  /** Rend: Cleave leaves the wound open, and the enemy takes this much more damage for `rendTime` seconds. */
  rendOpen: 0.35,
  rendTime: 4,
  /** War Cry: each bash also cows the enemy, which hits this much softer for `warcryTime` seconds. */
  warcry: 0.4,
  warcryTime: 8,
  executeBelow: 0.5,
  execute: 0.7,
  riposteChance: 0.25,
  riposteSoften: 0.5,
  riposte: 1.8,
  laststand: 0.35,
  unbroken: 0.02,
  /** Unbroken mends below this share of health. */
  unbrokenBelow: 0.5,
  ember: 2.2,
  /** The Spellwright's four damage ranks were about +2% of her damage each and forecast as none (playtest round 3, B4): 1.75 times what they were. */
  emberRank: 0.35,
  ward: 0.14,
  wardRank: 0.05,
  /** Share of poison Ward Page turns aside. */
  wardVenom: 0.5,
  frost: 1.5,
  frostRank: 0.17,
  frostSlow: 0.5,
  /** Seconds Frost Script's slow lasts. */
  frostTime: 4,
  siphon: 0.05,
  storm: 1.75,
  stormRank: 0.27,
  meteor: 5.6,
  meteorRank: 0.7,
  /** Wildfire: an ember's hit burns on for this share of it, over three seconds. */
  wildfire: 0.6,
  /** Glacial Tomb: Frost Script freezes the enemy for this long instead of slowing it. */
  tombStun: 2.75,
  mirror: 4,
  mirrorWard: 0.2,
  lifebind: 0.3,
  lifebindHeal: 0.25,
  /** Quickened Ink: after a star falls, the other spells come back this much sooner for `quickenTime` seconds. */
  quicken: 0.25,
  quickenTime: 6,

  /** Hallowed Bolt: every third shot is blessed for this much power, and this much more again against the unholy (`unholy` in combat.ts). */
  hallowed: 1.9,
  hallowedRank: 0.3,
  hallowedHoly: 0.15,
  /** Last Rites: a blessed bolt fells an enemy below this share of its health (a boss or the final boss takes `ritesBoss` times the bolt instead). */
  ritesBelow: 0.15,
  ritesBoss: 2,
  /** Pinning Bolt: a bolt for this much power that slows the enemy for `pinTime` seconds. */
  pin: 1.2,
  pinTime: 3,
  pinTimeRank: 0.4,
  /** Flash of the Cross: the bolt stuns the enemy for this long instead of slowing it. */
  flashStun: 1.6,
  /** Hallowed Ground: for `groundTime` seconds the climber takes this share less from every blow. */
  ground: 0.3,
  groundRank: 0.04,
  groundTime: 4.5,
  /** Tumble: on hallowed ground, this share of blows miss. */
  tumble: 0.35,
  /** Volley: this many bolts, each for `volley` power. */
  volleyBolts: 5,
  volley: 0.62,
  volleyRank: 0.09,
  /** Heartseeker: one bolt for the whole volley times this, a sure crit against elites and bosses. */
  heartseeker: 1.2,
  /** Prayer Beads: below `beadsBelow` of health, heal this share of it. */
  beads: 0.22,
  beadsRank: 0.04,
  beadsBelow: 0.4,
  /** Blood Tithe: heal this share of the damage dealt, `titheHoly` against the unholy. */
  tithe: 0.025,
  titheHoly: 0.03,

  /** Custard Pie: a pie for this much power. With custard in its eyes the enemy's next blow misses (never two in a row), and the cream sears as an Ember Glyph does. */
  custard: 2.1,
  custardRank: 0.2,
  /** Encore: a second pie, `encoreDelay` seconds after the first, for this share of it. */
  encore: 0.6,
  encoreDelay: 0.5,
  /** Banana Peel: the enemy slips for this much power and lies stunned for `peelStun` seconds, taking `peelDown` more from everything while it is down. */
  peel: 1.2,
  peelStun: 1.25,
  peelStunRank: 0.2,
  peelDown: 0.3,
  /** Seltzer Spray: the soaked enemy is slowed (as Frost Script slows) for this many seconds from when it gets up. */
  seltzerTime: 2.5,
  /** Pratfall: this share of the blows that custard does not turn, evenly spread, sails over the climber as he falls over his own shoes, and the next gag that strikes is a sure crit. */
  pratfall: 0.12,
  pratfallRank: 0.02,
  /** Rubber Bones: heavy blows land no harder than any other, and poison runs out this much faster. */
  rubberVenom: 1,
  /** Take a Bow: below `bowBelow` of health, heal this share of it, and the enemy's fury starts over while it claps. */
  bow: 0.3,
  bowRank: 0.04,
  bowBelow: 0.45,
  /** Applause: every enemy that falls heals the climber for this share of health, an elite or a boss for `applauseBig`. */
  applause: 0.035,
  applauseBig: 0.1,
  /** Clown Car: once a floor, the blow that would fell the climber leaves him with this share of health and every enemy there stunned for `clowncarStun` seconds. */
  clowncar: 0.3,
  clowncarStun: 2,
  /** Human Cannonball: one big hit. */
  cannon: 5,
  cannonRank: 0.65,
  /** Whoopee Cushion: he lands on it, the next blow lands on it too, at this share, and startles the enemy for `cushionStun` seconds. */
  cushion: 0.5,
  cushionStun: 1,
  /**
   * Under the Blood Moon, where monsters come in packs (docs/specs/blood-moon.md, B9): the share of a move's hit that
   * also lands on the pack behind the one in front. Cleave sweeps them all, Ember Glyph's ring burns them all, Meteor
   * Verse splashes onto them all and Storm Canto chains to the nearest. The rest of the moves hit the one in front.
   */
  cleaveReach: 0.6,
  emberReach: 0.5,
  meteorReach: 0.5,
  stormReach: 0.6,
  /** Hallowed Bolt pierces: this share of the blessed bolt also strikes every one of the pack behind (the design page had 60%: with every blood monster unholy, he cleared set two in two thirds of the others' time). */
  hallowedReach: 0.3,
  /** Human Cannonball bowls over the pack behind: this share of the hit on every one of them. */
  cannonReach: 0.5,
};

/**
 * The skill numbers. One object for the whole game: the tuning suite
 * (`tuning.ts`) changes them in place, so nothing may write to it otherwise.
 */
export function skillNumbers() {
  return SKILL_NUMBERS;
}

/** Which skill's rank each ranked number follows. */
const RANKED = {
  cleave: 'cleave',
  bashStun: 'bash',
  ironwill: 'ironwill',
  ironwillMaxHit: 'ironwill',
  secondwind: 'secondwind',
  ember: 'ember',
  ward: 'ward',
  frost: 'frost',
  storm: 'storm',
  meteor: 'meteor',
  hallowed: 'hallowed',
  pinTime: 'pin',
  ground: 'ground',
  volley: 'volley',
  beads: 'beads',
  custard: 'custard',
  peelStun: 'peel',
  pratfall: 'pratfall',
  bow: 'bow',
  cannon: 'cannon',
} as const satisfies Partial<Record<keyof typeof SKILL_NUMBERS, SkillId>>;
export type RankedNumber = keyof typeof RANKED;

/** A climber's rank in one of its five skills: 1 to `SKILL_MAX_RANK`. */
export function rankOf(ranks: Record<string, number> | undefined, skillId: string): number {
  const r = ranks?.[skillId];
  return typeof r === 'number' && r >= 1 ? Math.min(SKILL_MAX_RANK, Math.floor(r)) : 1;
}

/** A ranked skill number at a climber's ranks (`stats.ranks` or `c.skillRanks`): its rank 1 value plus its `...Rank` twin for every rank past the first. */
export function ranked(ranks: Record<string, number> | undefined, name: RankedNumber, rank = rankOf(ranks, RANKED[name])): number {
  const n = SKILL_NUMBERS as Record<string, number>;
  return n[name] + n[`${name}Rank`] * (rank - 1);
}

/**
 * What Ward Page's ranks past the first add to every ward the climber has, as
 * a share of their health: its own, Mirror Page's at the door and the most
 * Lifebind builds. On its own ward alone a rank was never worth a skill point:
 * with either alteration a ward is nearly always up, and the page only casts
 * with none.
 */
export function wardGrowth(ranks: Record<string, number> | undefined): number {
  return ranked(ranks, 'ward') - SKILL_NUMBERS.ward;
}

/** Whether a climber uses a skill: one of its five, or an alteration it has learned. Takes a `SkillId`, so a misspelt skill does not compile. */
export function uses(c: Pick<Character, 'skills'>, id: SkillId): boolean {
  return c.skills.includes(id);
}

/**
 * The default of a switch that must name every case. A case left out makes
 * the value reaching here something other than `never`, which does not
 * compile; at run time (a save naming a skill this code does not know) the
 * fallback is used.
 */
export function unhandled<T>(_value: never, fallback: T): T {
  return fallback;
}

/* ------------------------------------------------------------------ */
/* Ranks, alterations and skill points                                 */
/* ------------------------------------------------------------------ */

/**
 * A list of skills made fit to use: the class's five, always, and after them
 * the alterations of the class that the list names, each once.
 */
export function tidySkills(classId: ClassId, skills: readonly string[]): string[] {
  const five: string[] = CLASS_SKILLS[classId];
  const learned = Object.values(SKILLS).filter((s) => s.classId === classId && s.alters && skills.includes(s.id)).map((s) => s.id);
  return [...five, ...learned];
}

/** Skill points spent: one for every rank past the first, and what each learned alteration cost. */
export function skillPointsSpent(c: Pick<Character, 'classId' | 'skills' | 'skillRanks'>): number {
  const ranks = CLASS_SKILLS[c.classId].reduce((n, id) => n + rankOf(c.skillRanks, id) - 1, 0);
  const learned = c.skills.reduce((n, id) => n + (SKILLS[id]?.alters ? (SKILLS[id].cost ?? 0) : 0), 0);
  return ranks + learned;
}

/** Skill points free to spend. */
export function skillPoints(c: Pick<Character, 'classId' | 'skills' | 'skillRanks' | 'trained'>): number {
  return Math.max(0, (c.trained ?? 0) - skillPointsSpent(c));
}

/** Skill points everything a class has would take: every rank of its five and every alteration. */
export function skillPointsInAll(classId: ClassId): number {
  const learned = Object.values(SKILLS).reduce((n, s) => n + (s.classId === classId && s.alters ? (s.cost ?? 0) : 0), 0);
  return CLASS_SKILLS[classId].length * (SKILL_MAX_RANK - 1) + learned;
}

/** Why a climber cannot train for another skill point, in words for the player, or null if it can. */
export function trainProblem(c: Character, gold: number): string | null {
  if ((c.trained ?? 0) >= skillPointsInAll(c.classId)) return `There is nothing left to spend a ${CLASSES[c.classId].skillWord} point on.`;
  const cost = trainCost(c.trained ?? 0, c.level);
  if (c.xp < cost.xp) return `${Math.ceil(cost.xp - c.xp).toLocaleString('en-US')} more XP to train.`;
  if (gold < cost.gold) return `${Math.ceil(cost.gold - gold).toLocaleString('en-US')} more gold to train.`;
  return null;
}

/** Why one of the five skills cannot be ranked up, or null if it can. */
export function skillRankProblem(c: Character, skillId: string): string | null {
  const skill = SKILLS[skillId];
  if (!skill || skill.classId !== c.classId || skill.alters) return 'That is not one of your skills.';
  if (rankOf(c.skillRanks, skillId) >= SKILL_MAX_RANK) return `Rank ${SKILL_MAX_RANK} is the highest.`;
  if (skillPoints(c) < 1) return `A rank takes a ${CLASSES[c.classId].skillWord} point. Train for one.`;
  return null;
}

/** Why an alteration cannot be learned, or null if it can. */
export function learnProblem(c: Character, skillId: string): string | null {
  const skill = SKILLS[skillId];
  if (!skill || skill.classId !== c.classId || !skill.alters) return 'That is not an alteration of your skills.';
  if (c.skills.includes(skillId)) return 'Already learned.';
  const cost = skill.cost ?? 0;
  const have = skillPoints(c);
  if (have < cost) return `Takes ${cost} ${CLASSES[c.classId].skillWord} points. You have ${have}.`;
  return null;
}

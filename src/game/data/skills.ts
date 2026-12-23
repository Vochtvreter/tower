/**
 * The skills: every `SkillDef` (each class's five and their alterations), the
 * id types keyed tables use, and what ranks and training cost. What a skill
 * does in numbers is `skillNumbers` in `skills.ts` one level up.
 */

import type { ClassId } from '../types';
import type { ScalarDial } from './dials';
import { xpWorth } from './classes';

export interface SkillDef {
  id: string;
  classId: ClassId;
  name: string;
  kind: 'nth' | 'cooldown' | 'passive';
  /** Seconds between uses at rank 1, before speed and gear. */
  cooldown?: number;
  /** Seconds each rank past the first takes off the cooldown. */
  cooldownRank?: number;
  nth?: number;
  /** An alteration: the skill of the class it changes. A skill without this is one of the class's five, in use from level 1. */
  alters?: string;
  /** Skill points an alteration costs to learn. */
  cost?: number;
  /** An alteration that changes how its skill's move looks: once learned, the move is reported under the alteration's id. */
  move?: true;
  /** A passive that shows itself when it works, as a move under its own id beside its skill's (Pratfall's fall, the Clown Car pulling up). */
  shows?: true;
}

/*
 * A class has five skills, all in use from the first climb, and each can be
 * ranked up with skill points (`SKILL_MAX_RANK`). The other skills are
 * alterations: each changes how one of the five works, and is learned once,
 * for a few skill points. Nothing is ever chosen between or reset.
 */
const SKILL_DEFS = {
  cleave: { id: 'cleave', classId: 'knight', name: 'Cleave', kind: 'nth', nth: 4 },
  rend: { id: 'rend', classId: 'knight', name: 'Rend', kind: 'passive', alters: 'cleave', cost: 2, move: true },
  executioner: { id: 'executioner', classId: 'knight', name: 'Executioner', kind: 'passive', alters: 'cleave', cost: 3 },
  bash: { id: 'bash', classId: 'knight', name: 'Shield Bash', kind: 'cooldown', cooldown: 8.5, cooldownRank: 0.6 },
  warcry: { id: 'warcry', classId: 'knight', name: 'War Cry', kind: 'passive', alters: 'bash', cost: 2, move: true },
  ironwill: { id: 'ironwill', classId: 'knight', name: 'Iron Will', kind: 'passive' },
  riposte: { id: 'riposte', classId: 'knight', name: 'Riposte', kind: 'passive', alters: 'ironwill', cost: 2 },
  secondwind: { id: 'secondwind', classId: 'knight', name: 'Second Wind', kind: 'cooldown', cooldown: 120, cooldownRank: 10 },
  unbroken: { id: 'unbroken', classId: 'knight', name: 'Unbroken', kind: 'passive', alters: 'secondwind', cost: 2 },
  bulwark: { id: 'bulwark', classId: 'knight', name: 'Bulwark', kind: 'cooldown', cooldown: 10.5, cooldownRank: 0.7 },
  laststand: { id: 'laststand', classId: 'knight', name: 'Last Stand', kind: 'passive', alters: 'bulwark', cost: 3 },

  ember: { id: 'ember', classId: 'spellwright', name: 'Ember Glyph', kind: 'cooldown', cooldown: 6.3, cooldownRank: 0.3 },
  wildfire: { id: 'wildfire', classId: 'spellwright', name: 'Wildfire', kind: 'passive', alters: 'ember', cost: 2 },
  ward: { id: 'ward', classId: 'spellwright', name: 'Ward Page', kind: 'cooldown', cooldown: 14.5, cooldownRank: 0.5 },
  mirror: { id: 'mirror', classId: 'spellwright', name: 'Mirror Page', kind: 'passive', alters: 'ward', cost: 3 },
  lifebind: { id: 'lifebind', classId: 'spellwright', name: 'Lifebind', kind: 'passive', alters: 'ward', cost: 2 },
  frost: { id: 'frost', classId: 'spellwright', name: 'Frost Script', kind: 'cooldown', cooldown: 9.4, cooldownRank: 0.4 },
  tomb: { id: 'tomb', classId: 'spellwright', name: 'Glacial Tomb', kind: 'passive', alters: 'frost', cost: 3, move: true },
  storm: { id: 'storm', classId: 'spellwright', name: 'Storm Canto', kind: 'nth', nth: 5 },
  siphon: { id: 'siphon', classId: 'spellwright', name: 'Siphon Verse', kind: 'passive', alters: 'storm', cost: 2 },
  meteor: { id: 'meteor', classId: 'spellwright', name: 'Meteor Verse', kind: 'cooldown', cooldown: 12.5, cooldownRank: 0.5 },
  quicken: { id: 'quicken', classId: 'spellwright', name: 'Quickened Ink', kind: 'passive', alters: 'meteor', cost: 3 },

  // The Demon Hunter (docs/specs/demon-hunter.md): a crossbow in the front hand and a Holy Cross in the other.
  hallowed: { id: 'hallowed', classId: 'hunter', name: 'Hallowed Bolt', kind: 'nth', nth: 3 },
  lastrites: { id: 'lastrites', classId: 'hunter', name: 'Last Rites', kind: 'passive', alters: 'hallowed', cost: 3 },
  pin: { id: 'pin', classId: 'hunter', name: 'Pinning Bolt', kind: 'cooldown', cooldown: 8, cooldownRank: 0.4 },
  flash: { id: 'flash', classId: 'hunter', name: 'Flash of the Cross', kind: 'passive', alters: 'pin', cost: 3, move: true },
  ground: { id: 'ground', classId: 'hunter', name: 'Hallowed Ground', kind: 'cooldown', cooldown: 13, cooldownRank: 0.5 },
  tumble: { id: 'tumble', classId: 'hunter', name: 'Tumble', kind: 'passive', alters: 'ground', cost: 2 },
  volley: { id: 'volley', classId: 'hunter', name: 'Volley', kind: 'cooldown', cooldown: 11, cooldownRank: 0.5 },
  heartseeker: { id: 'heartseeker', classId: 'hunter', name: 'Heartseeker', kind: 'passive', alters: 'volley', cost: 3, move: true },
  beads: { id: 'beads', classId: 'hunter', name: 'Prayer Beads', kind: 'cooldown', cooldown: 24, cooldownRank: 2 },
  tithe: { id: 'tithe', classId: 'hunter', name: 'Blood Tithe', kind: 'passive', alters: 'beads', cost: 2 },

  // The Clown (docs/specs/clown.md), the secret climber: five gags, and he lives by the blows that miss him.
  custard: { id: 'custard', classId: 'clown', name: 'Custard Pie', kind: 'cooldown', cooldown: 9, cooldownRank: 0.4 },
  encore: { id: 'encore', classId: 'clown', name: 'Encore', kind: 'passive', alters: 'custard', cost: 3 },
  peel: { id: 'peel', classId: 'clown', name: 'Banana Peel', kind: 'cooldown', cooldown: 9.5, cooldownRank: 0.4 },
  seltzer: { id: 'seltzer', classId: 'clown', name: 'Seltzer Spray', kind: 'passive', alters: 'peel', cost: 2, move: true },
  pratfall: { id: 'pratfall', classId: 'clown', name: 'Pratfall', kind: 'passive', shows: true },
  rubber: { id: 'rubber', classId: 'clown', name: 'Rubber Bones', kind: 'passive', alters: 'pratfall', cost: 2 },
  bow: { id: 'bow', classId: 'clown', name: 'Take a Bow', kind: 'cooldown', cooldown: 22, cooldownRank: 1.5 },
  applause: { id: 'applause', classId: 'clown', name: 'Applause', kind: 'passive', alters: 'bow', cost: 2 },
  clowncar: { id: 'clowncar', classId: 'clown', name: 'Clown Car', kind: 'passive', alters: 'bow', cost: 3, shows: true },
  cannon: { id: 'cannon', classId: 'clown', name: 'Human Cannonball', kind: 'cooldown', cooldown: 13, cooldownRank: 0.5 },
  cushion: { id: 'cushion', classId: 'clown', name: 'Whoopee Cushion', kind: 'passive', alters: 'cannon', cost: 2, shows: true },
} satisfies Record<string, SkillDef>;

/** Every skill's id. Tables that need an entry for every skill are keyed by it, so a new skill missing from one does not compile. */
export type SkillId = keyof typeof SKILL_DEFS;
type SkillOfKind<K extends SkillDef['kind']> = { [Id in SkillId]: (typeof SKILL_DEFS)[Id]['kind'] extends K ? Id : never }[SkillId];
/** Skills that fire on a cooldown (each needs a case in `fireSkills`). */
export type CooldownSkillId = SkillOfKind<'cooldown'>;
/** Skills that fire every so many hits. */
export type NthSkillId = SkillOfKind<'nth'>;
/** Alterations whose skill's move is shown under their own id once they are learned. */
export type AlteredMoveId = { [Id in SkillId]: (typeof SKILL_DEFS)[Id] extends { move: true } ? Id : never }[SkillId];
/** Passives that show themselves as a move of their own when they work. */
export type ShownPassiveId = { [Id in SkillId]: (typeof SKILL_DEFS)[Id] extends { shows: true } ? Id : never }[SkillId];

/** Skills by id. Looked up with any string (a save may hold anything), so it is typed loosely. */
export const SKILLS: Record<string, SkillDef> = SKILL_DEFS;

/** A class's five skills, in the order they are shown. */
export const CLASS_SKILLS: Record<ClassId, SkillId[]> = {
  knight: ['cleave', 'bash', 'ironwill', 'secondwind', 'bulwark'],
  spellwright: ['ember', 'ward', 'frost', 'storm', 'meteor'],
  hunter: ['hallowed', 'pin', 'ground', 'volley', 'beads'],
  clown: ['custard', 'peel', 'pratfall', 'bow', 'cannon'],
};

/** The alterations of one of a class's five skills, in the order they are written above. */
export function alterationsOf(skillId: string): SkillDef[] {
  return Object.values(SKILLS).filter((s) => s.alters === skillId);
}

/** Every skill a class has: each of its five followed by that skill's alterations. */
export function classSkills(classId: ClassId): SkillDef[] {
  return CLASS_SKILLS[classId].flatMap((id) => [SKILLS[id], ...alterationsOf(id)]);
}

/**
 * The moves a class's climber can make, as `ActKind`s and rig clips: the
 * plain attack (and its second form, `attack-b`), every skill that fires,
 * the alterations that change a skill's move, the passives that show
 * themselves, and the block a raised Bulwark makes. Each needs a pose; each
 * but the second attack form and the raising of the shield needs an effect.
 */
export function classMoves(classId: ClassId): string[] {
  const moves = ['attack', 'attack-b'];
  for (const skill of classSkills(classId)) {
    if (skill.kind === 'passive' && !skill.move && !skill.shows) continue;
    moves.push(skill.id);
    if (skill.id === 'bulwark') moves.push('block');
  }
  return moves;
}

/** The highest rank a skill takes. Every skill starts at rank 1. */
export let SKILL_MAX_RANK = 6;

/**
 * Skill points are bought by training, with experience and gold: the same
 * experience a level costs, so each is a choice. The price grows with every
 * training done, about as fast as a level's, so a climber trains some
 * fifteen times in the five towers against some forty points of ranks and
 * alterations to spend them on.
 */
export let TRAIN_XP_BASE = 360;
export let TRAIN_XP_POWER = 3.1;
/** The gold a training costs, as a share of its experience. */
export let TRAIN_GOLD_SHARE = 0.15;

/**
 * The first trainings, up to this many, rise in even steps from the first's price to the curve's at this
 * one: on the curve alone the second cost 8.6 times the first (360 to 3,087), then 3.5, 2.4 and 2.0 times
 * (playtest round 3, B10). At three they were 360, 1,508, 6,318, then the curve's 26,466: steps of 4.2 three
 * times, then 2.0 (playtest round 4, T10). At four: 360, 1,253, 4,362, 15,185, then the curve's 52,858, each
 * step 3.5 times the last. Five (steps of 3.0) played the same on 48 seeds, but one of the pacing test's
 * seeds then took 464 minutes in the Beacon. 0 turns it off.
 */
export let TRAIN_EASE = 4;

/**
 * What a training's gold is worth, by how many trainings came before it: gold was shrunk (docs/specs/retune.md,
 * T4) and a training's gold with it, by what gold is worth in the tower where the bot buys that training (0.40 in
 * the Spire down to 0.008 in the Blood Needle), fitted to the pacing pins (the Beacon's and the Ziggurat's first
 * trainings are dearer: gold carried through a tower's door is worth more than it was). By count, not by level:
 * priced by level it was dearer just after a tower's door, where gold is tight, and two classes ran a tenth slow
 * in the Beacon and the Ziggurat. From the 25th on the price is about level (36 to 39 thousand): what gold is
 * worth falls through the Blood Moon as fast as the curve rises. Held rising there, a training cost twice the
 * gold it used to and every class bought 2 to 9 under the moon where it had bought 11 to 13.
 */
const TRAIN_GOLD_WORTH = [
  0.8, 0.6, 0.45, 0.4, 0.15, 0.13, 0.15, 0.25, 0.177, 0.1302,
  0.09886, 0.08, 0.06367, 0.053, 0.05, 0.042, 0.0374, 0.036, 0.0334, 0.0334,
  0.0334, 0.0334, 0.0334, 0.0334, 0.03092, 0.02752, 0.0246, 0.02209, 0.01991, 0.01802,
  0.01636, 0.0149, 0.01361, 0.01247, 0.01145, 0.01055, 0.009738, 0.00901, 0.008355, 0.007763,
];

/**
 * What the next training costs after `done` of them, for a climber of `level`: the curve's experience at what
 * experience is worth at that level (`xpWorth`), and its gold by its count (`TRAIN_GOLD_WORTH`).
 */
export function trainCost(done: number, level: number): { xp: number; gold: number } {
  const curve = (n: number) => TRAIN_XP_BASE * Math.pow(n + 1, TRAIN_XP_POWER);
  const n = Math.max(0, done);
  const xp = Math.round(n < TRAIN_EASE ? TRAIN_XP_BASE * Math.pow(curve(TRAIN_EASE) / TRAIN_XP_BASE, n / TRAIN_EASE) : curve(n));
  return { xp: Math.max(1, Math.round(xp * xpWorth(level))), gold: Math.max(10, Math.round((xp * TRAIN_GOLD_SHARE * TRAIN_GOLD_WORTH[Math.min(n, TRAIN_GOLD_WORTH.length - 1)]) / 10) * 10) };
}

/** This module's single-number tuning constants, for `SCALAR_DIALS` (only the module that declares one can set it). */
export const SKILL_DIALS: Record<string, ScalarDial> = {
  SKILL_MAX_RANK: { family: 'skills', get: () => SKILL_MAX_RANK, set: (v) => (SKILL_MAX_RANK = v) },
  TRAIN_XP_BASE: { family: 'skills', get: () => TRAIN_XP_BASE, set: (v) => (TRAIN_XP_BASE = v) },
  TRAIN_XP_POWER: { family: 'skills', get: () => TRAIN_XP_POWER, set: (v) => (TRAIN_XP_POWER = v) },
  TRAIN_GOLD_SHARE: { family: 'skills', get: () => TRAIN_GOLD_SHARE, set: (v) => (TRAIN_GOLD_SHARE = v) },
  TRAIN_EASE: { family: 'skills', get: () => TRAIN_EASE, set: (v) => (TRAIN_EASE = v) },
};

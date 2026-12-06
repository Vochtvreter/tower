/**
 * Skills and the skill tree: the numbers every skill works with, and which
 * skills a climber may use. Changing the tree for gold is in `sim.ts`.
 */

import { SKILLS, SKILL_ROWS, rowOf, rowsOpen, skillLevel, treeResetCost } from './data';
import type { SkillId } from './data';
import type { Character, ClassId } from './types';

/* ------------------------------------------------------------------ */
/* Skills and the skill tree                                           */
/* ------------------------------------------------------------------ */

/**
 * The numbers each skill works with. Everything that fights, describes or
 * rates a skill reads them from here, so retuning a skill is one line.
 */
export function skillNumbers() {
  return {
    cleave: 2.6,
    bash: 1.4,
    bashStun: 1.5,
    ironwill: 0.6,
    /** Iron Will's armor bonus holds below this share of health. */
    ironwillBelow: 0.5,
    /** Against an Iron Will knight's armor, no hit counts as bigger than this many usual hits. */
    ironwillMaxHit: 1.25,
    /** Share of poison an Iron Will knight shrugs off. */
    ironwillVenom: 0.5,
    secondwind: 0.35,
    /** Second Wind fires below this share of health. */
    secondwindBelow: 0.35,
    /**
     * Share of Second Wind's cooldown that each full health's worth of hits takes off it.
     * Its slow clock alone suits long fights against slow hitters; this lets it keep pace
     * with fast, hard ones (Spire Serpents) too.
     */
    secondwindRecharge: 1.5,
    rendCut: 1.5,
    rendOpen: 0.35,
    rendTime: 4,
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
    ward: 0.16,
    /** Share of poison Ward Page turns aside. */
    wardVenom: 0.5,
    frost: 1.6,
    frostSlow: 0.5,
    /** Seconds Frost Script's slow lasts. */
    frostTime: 4,
    siphon: 0.05,
    storm: 1.9,
    meteor: 6,
    wildfireCrit: 12,
    wildfire: 0.6,
    tomb: 2.2,
    tombStun: 2.75,
    mirror: 4,
    mirrorWard: 0.2,
    lifebind: 0.3,
    lifebindHeal: 0.25,
    quicken: 0.25,
    /** Custard Pie's damage; the enemy's next attack misses. */
    custard: 1.8,
    /** Seconds the custard stays on: the Beacon's sea cannot mend a creamed enemy. */
    cream: 3.5,
    /** Banana Peel: the slip's stun, its damage, and how much more a slipped enemy takes while it is down. */
    peelStun: 1.75,
    peel: 1.2,
    peelDown: 0.3,
    /** Seltzer Spray: its damage and how long its slow (as strong as Frost Script's) lasts. */
    seltzer: 1.3,
    seltzerTime: 6,
    /** Rubber Bones: heavy blows land no harder than ordinary ones, every blow this much softer, and poison runs out this much faster. */
    rubber: 0.05,
    rubberVenom: 1,
    /** Pratfall: chance to fall over out of a blow's way; the next hit is then a sure crit. */
    pratfall: 0.15,
    /** Take a Bow fires below this share of health, heals this share of it, and the enemy stops to clap (its fury starts over). */
    bowBelow: 0.4,
    bow: 0.25,
    /** Applause: health back for every enemy that falls (more for an elite or a boss). */
    applause: 0.07,
    applauseBig: 0.3,
    /** Clown Car: once per floor, a blow that would fell the clown leaves them at this share of health, the enemy stunned. */
    clowncar: 0.35,
    clowncarStun: 2,
    /** Whoopee Cushion: the next blow lands at this share, and the startled enemy is stunned. */
    cushion: 0.5,
    cushionStun: 0.75,
    cannon: 5.5,
    /** Encore: Custard Pie is thrown again this many seconds later, at this share of its damage. */
    encoreDelay: 0.5,
    encore: 0.6,
  };
}

/** Whether a climber uses a skill. Takes a `SkillId`, so a misspelt skill does not compile. */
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

/** Whether a character can use a skill: its row of the tree is open at their level. */
export function skillKnown(c: Character, skillId: string): boolean {
  const skill = SKILLS[skillId];
  if (!skill || skill.classId !== c.classId) return false;
  return c.level >= skillLevel(skillId);
}

/**
 * A list of skills made fit to use: only skills of the class whose row is
 * open, at most one per row (the first listed wins), the class's own skill
 * always in, in tree order.
 */
export function tidySkills(classId: ClassId, level: number, skills: readonly string[]): string[] {
  const rows = SKILL_ROWS[classId];
  const picked: (string | undefined)[] = rows.map((r) => (r.skills.length === 1 ? r.skills[0] : undefined));
  for (const id of skills) {
    const row = SKILLS[id]?.classId === classId ? rowOf(id) : -1;
    if (row >= 0 && level >= rows[row].level && !picked[row]) picked[row] = id;
  }
  return picked.filter((id): id is string => !!id);
}

/** The skill chosen in a row, if any. */
export function chosenIn(c: { classId: ClassId; skills: readonly string[] }, row: number): string | undefined {
  return SKILL_ROWS[c.classId][row].skills.find((id) => c.skills.includes(id));
}

/** Rows that are open but have nothing chosen in them yet. */
export function unchosenRows(c: Character): number[] {
  const rows: number[] = [];
  for (let i = 0; i < rowsOpen(c.classId, c.level); i++) if (!chosenIn(c, i)) rows.push(i);
  return rows;
}

/** Why a skill cannot be chosen, in words for the player, or null if it can (or already is). */
export function chooseProblem(c: Character, skillId: string): string | null {
  const skill = SKILLS[skillId];
  if (!skill || skill.classId !== c.classId) return 'That is not in your tree.';
  if (!skillKnown(c, skillId)) return `Opens at level ${skillLevel(skillId)}.`;
  const chosen = chosenIn(c, rowOf(skillId));
  if (chosen && chosen !== skillId) return `You chose ${SKILLS[chosen].name} in this row. Reset the tree to choose again.`;
  return null;
}

/** Gold the next tree reset costs. */
export function resetCost(c: Character): number {
  return treeResetCost(c.level, c.treeResets);
}

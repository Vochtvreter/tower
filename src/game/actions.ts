/**
 * The player's changes to the climber: buying levels, placing stat points,
 * training for skill points, ranking skills up, learning alterations and
 * applying a whole build. Each returns what stopped it, if anything.
 */

import { CLASS_IDS, CLASSES, FINAL_BOSS, POINTS_PER_LEVEL, SUMMIT, xpToNext, trainCost } from './data';
import type { Build, ClassId, Game, PointId, Save } from './types';
import { POINT_IDS } from './types';
import { learnProblem, rankOf, skillRankProblem, tidySkills, trainProblem } from './skills';
import { hero, levelProblem, unspentPoints } from './character';
import { pushLog, statsAt } from './run';
import { clearedBy, isFound } from './save';

/**
 * Buy the next level with banked experience: the class's growth in every
 * stat and a point to place. Works at the gate and in a climb (the health it
 * adds is there at once). Says what stopped it, or null when it is done.
 */
export function levelUp(g: Game): string | null {
  const c = hero(g);
  const problem = levelProblem(c);
  if (problem) return problem;
  const run = g.run;
  const before = run ? statsAt(g).maxHp : 0;
  c.xp -= xpToNext(c.level);
  c.level++;
  if (run) {
    // The health a level adds is there at once, unless the climber has already fallen.
    if (run.phase === 'gate') run.hp = statsAt(g).maxHp;
    else if (run.phase !== 'dead') run.hp += statsAt(g).maxHp - before;
    run.leveledAt = run.time;
    // The level alone: the points waiting are the chores' to say, and a line written once went stale (round 4).
    pushLog(run, `Level ${c.level}!`, 'good');
  }
  return null;
}

function clampHp(g: Game) {
  if (!g.run) return;
  const max = statsAt(g).maxHp;
  g.run.hp = g.run.phase === 'gate' ? max : Math.min(g.run.hp, max);
}

/**
 * Why a class cannot be played yet, or null. The Demon Hunter joins once any
 * climber has beaten the final boss (the account record, `clearedBy`), which
 * is when the Blood Moon rises; he then starts at the first tower like any
 * climber (nothing is reset or carried over: progress is each climber's own).
 * A secret class joins once it is found; its words are never shown, since
 * nothing shows the class before then (`classesShown`).
 * The bot and tests may still `chooseClass` any class.
 */
export function classProblem(save: Save, classId: ClassId): string | null {
  if (CLASSES[classId].joins === 'found' && !isFound(save, classId)) return 'Not found yet.';
  if (CLASSES[classId].joins === 'moon' && clearedBy(save, SUMMIT.id).length === 0) return `Joins when the Blood Moon rises: beat ${FINAL_BOSS.name} with any climber.`;
  return null;
}

/**
 * The classes the player may know of, in order: every one but a secret class not found yet. Whatever lists, counts or
 * names the classes to the player goes through this, never `CLASS_IDS`.
 */
export function classesShown(save: Save): ClassId[] {
  return CLASS_IDS.filter((id) => CLASSES[id].joins !== 'found' || isFound(save, id));
}

/** The player has found a secret class: it is theirs from now on, for good. The one writer of `save.found`. */
export function findClass(save: Save, classId: ClassId) {
  if (CLASSES[classId].joins !== 'found' || isFound(save, classId)) return;
  save.found = [...(Array.isArray(save.found) ? save.found : []), classId];
}

/** A class that joins later and is open now, whose card the player has not seen yet: the Settings button wears a mark for it. */
export function newClassWaiting(save: Save): ClassId | null {
  const seen = Array.isArray(save.classesSeen) ? save.classesSeen : [];
  return CLASS_IDS.find((id) => CLASSES[id].joins && !classProblem(save, id) && !seen.includes(id) && save.classId !== id) ?? null;
}

/** The class select has been shown: every class open now counts as seen. */
export function seeClasses(save: Save) {
  const open = CLASS_IDS.filter((id) => CLASSES[id].joins && !classProblem(save, id));
  const seen = Array.isArray(save.classesSeen) ? save.classesSeen : [];
  if (open.every((id) => seen.includes(id))) return;
  save.classesSeen = [...new Set([...seen, ...open])];
}

export function chooseClass(g: Game, classId: ClassId) {
  g.save.classId = classId;
  g.run = null;
}

export function allocate(g: Game, stat: PointId, delta: 1 | -1): boolean {
  const c = hero(g);
  if (delta > 0 && unspentPoints(c) <= 0) return false;
  if (delta < 0 && c.points[stat] <= 0) return false;
  c.points[stat] += delta;
  clampHp(g);
  return true;
}

/**
 * Train for a skill point, with experience and gold (`trainCost`). The same
 * experience a level costs, so each is a choice. Says what stopped it, or
 * null when it is done.
 */
export function train(g: Game): string | null {
  const c = hero(g);
  const problem = trainProblem(c, hero(g).gold);
  if (problem) return problem;
  const cost = trainCost(c.trained ?? 0, c.level);
  c.xp -= cost.xp;
  hero(g).gold -= cost.gold;
  c.trained = (c.trained ?? 0) + 1;
  return null;
}

/** Raise one of the five skills a rank, for a skill point. Works at the gate and in a climb. Says what stopped it, or null when it is done. */
export function rankUp(g: Game, skillId: string): string | null {
  const c = hero(g);
  const problem = skillRankProblem(c, skillId);
  if (problem) return problem;
  c.skillRanks = { ...c.skillRanks, [skillId]: rankOf(c.skillRanks, skillId) + 1 };
  return null;
}

/** Learn an alteration, for its skill points. It is in use from then on. Says what stopped it, or null when it is done. */
export function learn(g: Game, skillId: string): string | null {
  const c = hero(g);
  const problem = learnProblem(c, skillId);
  if (problem) return problem;
  c.skills = tidySkills(c.classId, [...c.skills, skillId]);
  clampHp(g);
  return null;
}

/** Why a build cannot be put on, in words for the player, or null if it can. */
export function buildProblem(g: Game, build: Build): string | null {
  const c = hero(g);
  const spent = POINT_IDS.reduce((n, s) => n + build.points[s], 0);
  if (POINT_IDS.some((s) => !Number.isInteger(build.points[s]) || build.points[s] < 0)) return 'Stat points must be whole numbers.';
  if (spent > (c.level - 1) * POINTS_PER_LEVEL) return 'That spends more stat points than you have.';
  return null;
}

/** Put a whole build on at once: the stat points. */
export function applyBuild(g: Game, build: Build): boolean {
  if (buildProblem(g, build)) return false;
  const c = hero(g);
  c.points = { ...build.points };
  clampHp(g);
  return true;
}

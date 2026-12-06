/** The climber: who is playing, and the XP and points of a level. */

import { CLASSES, CLASS_IDS, POINTS_PER_LEVEL, xpToNext } from './data';
import type { Character, ClassId, Game } from './types';
import { STAT_IDS } from './types';
import { tidySkills } from './skills';

export function hero(g: Game): Character {
  return g.save.chars[g.save.classId ?? CLASS_IDS[0]];
}

/** All the XP it took to reach a level and progress. */
export function xpEarned(level: number, xp: number): number {
  let total = xp;
  for (let l = 1; l < level; l++) total += xpToNext(l);
  return total;
}

export function unspentPoints(c: Character): number {
  const spent = STAT_IDS.reduce((n, s) => n + c.points[s], 0);
  return (c.level - 1) * POINTS_PER_LEVEL - spent;
}

/** A new climber: level 1, with its three pieces at rank 0 in their first forms and no materials. */
export function newCharacter(classId: ClassId): Character {
  const cls = CLASSES[classId];
  return {
    classId,
    name: cls.heroName,
    level: 1,
    xp: 0,
    points: { health: 0, armor: 0, power: 0, speed: 0 },
    skills: tidySkills(classId, 1, []),
    form: { ...cls.gear },
    ranks: {},
    sig: { weapon: 0, offhand: 0, armor: 0 },
    reforged: { weapon: 0, offhand: 0, armor: 0 },
    mats: {},
    dry: {},
    treeResets: 0,
  };
}

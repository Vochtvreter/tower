/** The climber: who is playing, and the XP and points of a level. */

import { CLASSES, CLASS_IDS, LEVEL_CAP, POINTS_PER_LEVEL, xpToNext } from './data';
import type { Character, ClassId, Game } from './types';
import { STAT_IDS } from './types';
import { tidySkills } from './skills';

export function hero(g: Game): Character {
  return g.save.chars[g.save.classId ?? CLASS_IDS[0]];
}

/** All the XP a climber at this level with this much banked has earned (what its levels cost, and what is left). */
export function xpEarned(level: number, xp: number): number {
  let total = xp;
  for (let l = 1; l < level; l++) total += xpToNext(l);
  return total;
}

/** Why the climber cannot buy its next level, or null when it can: the cap, or the experience still missing. */
export function levelProblem(c: Character): string | null {
  if (c.level >= LEVEL_CAP) return `Level ${LEVEL_CAP} is the highest in these towers.`;
  const short = xpToNext(c.level) - c.xp;
  return short > 0 ? `${Math.ceil(short).toLocaleString('en-US')} more XP to level ${c.level + 1}.` : null;
}

/** How many levels the banked experience would buy, one after another. */
export function levelsReady(c: Character): number {
  let n = 0;
  for (let xp = c.xp, l = c.level; l < LEVEL_CAP && xp >= xpToNext(l); l++, n++) xp -= xpToNext(l);
  return n;
}

export function unspentPoints(c: Character): number {
  const spent = STAT_IDS.reduce((n, s) => n + c.points[s], 0);
  return (c.level - 1) * POINTS_PER_LEVEL - spent;
}

/** A new climber: level 1, its five skills at rank 1, its three pieces at rank 0 in their first forms, and no materials. */
export function newCharacter(classId: ClassId): Character {
  const cls = CLASSES[classId];
  return {
    classId,
    name: cls.heroName,
    level: 1,
    xp: 0,
    points: { health: 0, armor: 0, power: 0, speed: 0 },
    skills: tidySkills(classId, []),
    skillRanks: {},
    trained: 0,
    form: { ...cls.gear },
    ranks: {},
    sig: { weapon: 0, offhand: 0, armor: 0 },
    reforged: { weapon: 0, offhand: 0, armor: 0 },
    mats: {},
    dry: {},
  };
}

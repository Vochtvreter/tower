/** The climber: who is playing, and the XP and points of a level. */

import { CLASSES, CLASS_IDS, STAGES, SUMMIT, TOWER_ORDER, LEVEL_CAP, MOON_LEVEL_CAP, LUCK_KNEE, LUCK_MAX, POINTS_PER_LEVEL, WARP_START, WISDOM_KNEE, WISDOM_MAX, xpToNext } from './data';
import type { BoonId, Character, ClassId, Deeds, Game, Rift, Save } from './types';
import { POINT_IDS } from './types';
import { tidySkills } from './skills';

export function hero(g: Game): Character {
  return charOf(g.save);
}

/**
 * The climber a save is playing. Gold, towers and all other progress are
 * each climber's own (docs/specs/character-progress.md), so whatever is read
 * for "the player" is read from here.
 */
export function charOf(save: Save): Character {
  return save.chars[save.classId ?? CLASS_IDS[0]];
}

/** All the XP a climber at this level with this much banked has earned (what its levels cost, and what is left). */
export function xpEarned(level: number, xp: number): number {
  let total = xp;
  for (let l = 1; l < level; l++) total += xpToNext(l);
  return total;
}

/** Whether the Blood Moon has risen for this climber: it has beaten the final boss. `bloodMoon(g)` in run.ts asks this; nothing else does. */
export function moonRisen(c: Pick<Character, 'towers'>): boolean {
  return c.towers?.[SUMMIT.id]?.cleared === true;
}

/** The highest level the climber can reach now: `LEVEL_CAP`, or `MOON_LEVEL_CAP` once the Blood Moon has risen. */
export function levelCap(c: Pick<Character, 'towers'>): number {
  return moonRisen(c) ? Math.max(LEVEL_CAP, MOON_LEVEL_CAP) : LEVEL_CAP;
}

/** Why the climber cannot buy its next level, or null when it can: the cap, or the experience still missing. */
export function levelProblem(c: Character): string | null {
  if (c.level >= levelCap(c)) return `Level ${levelCap(c)} is the highest ${moonRisen(c) ? 'under the Blood Moon' : 'in these towers'}.`;
  const short = xpToNext(c.level) - c.xp;
  return short > 0 ? `${Math.ceil(short).toLocaleString('en-US')} more XP to level ${c.level + 1}.` : null;
}

/** How many levels the banked experience would buy, one after another. */
export function levelsReady(c: Character): number {
  let n = 0;
  for (let xp = c.xp, l = c.level; l < levelCap(c) && xp >= xpToNext(l); l++, n++) xp -= xpToNext(l);
  return n;
}

/** A climber's deeds, begun when first asked for (`Deeds`): the counters the end screen shows. */
export function deedsOf(c: Character): Deeds {
  return (c.deeds ??= { since: c.climbed ?? 0, climbs: 0, falls: 0, kills: 0, bosses: 0, gold: 0, chests: 0, hit: 0, fellTo: {}, at: {} });
}

/** Every stat point the climber's levels have given, placed or not. */
export function pointsOwned(c: Pick<Character, 'level'>): number {
  return (c.level - 1) * POINTS_PER_LEVEL;
}

export function unspentPoints(c: Character): number {
  const spent = POINT_IDS.reduce((n, s) => n + c.points[s], 0);
  return pointsOwned(c) - spent;
}

/** A boon's most and knee (the dials). */
export function boonCurve(id: BoonId): { max: number; knee: number } {
  return id === 'wisdom' ? { max: WISDOM_MAX, knee: WISDOM_KNEE } : { max: LUCK_MAX, knee: LUCK_KNEE };
}

/**
 * What `points` in wisdom or luck add (0.1 is 10% more), for a climber who
 * has `owned` points in all: less for each point, and nothing past the knee
 * (docs/wisdom-luck.md).
 */
export function boonAt(id: BoonId, points: number, owned: number): number {
  const { max, knee } = boonCurve(id);
  const full = knee * owned;
  if (!(points > 0) || !(full > 0)) return 0;
  const share = Math.min(1, points / full);
  return max * (1 - (1 - share) ** 2);
}

/** What the climber's wisdom or luck adds now. */
export function boonOf(c: Pick<Character, 'level' | 'points'>, id: BoonId): number {
  return boonAt(id, c.points[id], pointsOwned(c));
}

/** A new climber: level 1, its five skills at rank 1, its three pieces at rank 0 in their first forms, no materials, no gold, and no tower entered. */
export function newCharacter(classId: ClassId): Character {
  const cls = CLASSES[classId];
  return {
    classId,
    name: cls.heroName,
    level: 1,
    xp: 0,
    points: { health: 0, armor: 0, power: 0, speed: 0, wisdom: 0, luck: 0 },
    skills: tidySkills(classId, []),
    skillRanks: {},
    trained: 0,
    ranks: {},
    tiers: { weapon: 0, offhand: 0, armor: 0 },
    mats: {},
    dry: {},
    perks: {},
    trophies: {},
    rift: newRift(riftSeed(0, classId)),
    gold: 0,
    towerId: TOWER_ORDER[0],
    towers: Object.fromEntries(STAGES.map((id) => [id, { best: 0, cleared: false, lastDeath: null }])),
  };
}

/** A climber's rift as it starts: an empty gauge, `WARP_START` warps ready and no cravings yet (`topUpCravings` in rift.ts names them). */
export function newRift(seed: number): Rift {
  return { gauge: 0, warps: WARP_START, seed: seed >>> 0, cravings: [], resting: [], running: null };
}

/** A climber's rift seed, from the save's seed and the class, so each climber's cravings are its own. */
export function riftSeed(saveSeed: number, classId: ClassId): number {
  return (saveSeed ^ Math.imul(CLASS_IDS.indexOf(classId) + 7, 0x9e3779b9)) >>> 0;
}

/**
 * The Codex's facts, worked out from the game's own tables so they follow them with no upkeep: who lives in a
 * tower and from which floor, a monster's usual numbers on a floor, what it is like in words, what it drops and
 * how often, and which of them a climber has met. Plain functions of the data and a climber; nothing here draws.
 */

import { DROP_BOTTOM, DROP_COMMON, DROP_TOP, ENEMIES, FLOOR_HP_BASE, FLOOR_HP_GROWTH, FLOOR_POWER_BASE, FLOOR_POWER_GROWTH, MOON_MOVES, TOWERS, TOWER_MATS, TOWER_ORDER, TOWER_TUNE, USUAL_HIT, VENOM_TIME, blockShare, blowAt, lifeAt, weightOf, enemySteps, floorDepth, hitSize, monsterName } from './game/data';
import type { MoonMove } from './game/data';
import { boonOf, dropsOf, heroStats, moonRisen, rareEvery } from './game/sim';
import type { Character } from './game/types';

/** A monster of a tower: its kind, the first floor (1-based) it roams, and whether it is the tower's boss. */
export interface Dweller {
  type: string;
  from: number;
  boss: boolean;
}

/** Who lives in a tower, in the order a climber meets them, the boss last. */
export function dwellers(towerId: string): Dweller[] {
  const tower = TOWERS[towerId];
  const out: Dweller[] = [];
  for (const pool of tower.pools) for (const type of pool.types) if (!out.some((d) => d.type === type)) out.push({ type, from: pool.from, boss: false });
  out.push({ type: tower.boss, from: tower.floors.length, boss: true });
  return out;
}

/** What a monster is called in a tower: the blood towers' have names of their own. */
export function nameIn(towerId: string, type: string): string {
  return monsterName(type, ENEMIES[type].name, !!TOWERS[towerId].moon);
}

/** What kind of drop a tower's material is there: its rare, its boss's, what only its chests hold, or a common. */
export type DropKind = 'common' | 'rare' | 'boss' | 'chest';
export function kindIn(towerId: string, mat: string): DropKind {
  return (['rare', 'boss', 'chest'] as const).find((k) => TOWER_MATS[towerId][k] === mat) ?? 'common';
}

/** The towers the Codex lists for a climber: the first set, and the blood towers once its moon has risen. */
export function codexTowers(c: Pick<Character, 'towers'>): string[] {
  return TOWER_ORDER.filter((id) => !TOWERS[id].moon || moonRisen(c));
}

/** Whether the climber has reached a tower at all. */
export function seen(c: Pick<Character, 'towers' | 'towerId'>, towerId: string): boolean {
  return (c.towers[towerId]?.best ?? 0) > 0 || c.towerId === towerId;
}

/** Whether the climber has climbed to where a monster roams: the Codex fills an entry in then. */
export function met(c: Pick<Character, 'towers'>, towerId: string, d: Dweller): boolean {
  const p = c.towers[towerId];
  if (!p) return false;
  return p.cleared || p.best >= d.from;
}

/** How many of a tower's monsters a climber has met. */
export function metCount(c: Pick<Character, 'towers'>, towerId: string): number {
  return dwellers(towerId).filter((d) => met(c, towerId, d)).length;
}

/** The floor a monster's numbers open on: the highest the climber has reached there, within the floors it roams. */
export function floorFor(c: Pick<Character, 'towers'>, towerId: string, type: string): number {
  const tower = TOWERS[towerId];
  const d = dwellers(towerId).find((x) => x.type === type);
  if (!d) return 1;
  if (d.boss) return tower.floors.length;
  return Math.max(d.from, Math.min(tower.floors.length - 1, c.towers[towerId]?.best ?? 1));
}

/** A monster's usual numbers on a floor (1-based) of a tower: each one met rolls a little over or under them. */
export interface Figures {
  hp: number;
  hit: number;
  interval: number;
  armor: number;
  /** The share of its hit the climber's armor blocks, and of the climber's hit its armor blocks. */
  blocked: number;
  blocks: number;
}

export function figuresAt(c: Character, towerId: string, floor: number, type: string): Figures {
  const tower = TOWERS[towerId];
  const def = ENEMIES[type];
  const tune = TOWER_TUNE[towerId];
  const steps = enemySteps(tower, floor);
  const base = FLOOR_POWER_BASE * Math.pow(FLOOR_POWER_GROWTH, steps);
  const hit = base * def.power * (tune?.power ?? 1);
  const armor = Math.round(def.armor[0] + def.armor[1] * steps);
  const stats = heroStats(c, tower.rule);
  // As the fights count them: health on the fights' damage scale and the blow on their health scale, floor by floor.
  const floors = tower.floors.length;
  return {
    hp: Math.round(FLOOR_HP_BASE * Math.pow(FLOOR_HP_GROWTH, steps) * def.hp * (tune?.hp ?? 1) * (tune ? lifeAt(tune, floor, floors) : 1)),
    hit: hit * (tune ? blowAt(tune, floor, floors) : 1),
    interval: def.interval,
    armor,
    // As combat weighs it: a hit of the usual size for its depth counts as `hitSize`, a bigger one as more.
    blocked: blockShare(weightOf(stats), (hitSize(floorDepth(tower, floor)) * hit) / (base * USUAL_HIT)),
    blocks: blockShare(armor, stats.power),
  };
}

/** What a monster is like, read off its numbers: tags for its entry, and what they mean for the climber. */
export interface Trait {
  tag: string;
  tone: 'bad' | 'plain' | 'teal';
  text: string;
}

export function traitsOf(type: string): Trait[] {
  const def = ENEMIES[type];
  const out: Trait[] = [];
  if (def.boss) out.push({ tag: 'Boss', tone: 'bad', text: 'Waits on the top floor. It always drops its own material.' });
  if (def.power >= 1.3 && !def.boss) out.push({ tag: 'Heavy hitter', tone: 'bad', text: 'Big blows: armor stops little of a hit this size, so health carries you through it.' });
  if (def.interval <= 1.25) out.push({ tag: 'Quick', tone: 'bad', text: 'Small, fast bites: armor shrugs most of each one off.' });
  else if (def.interval >= 2.1 && !def.boss) out.push({ tag: 'Slow', tone: 'plain', text: 'Long waits between its blows.' });
  if (def.armor[0] > 0 || def.armor[1] > 0) out.push({ tag: 'Armored', tone: 'plain', text: 'Its armor turns small hits: power, crits and big skills get through.' });
  if (def.hp >= 1.4 && !def.boss) out.push({ tag: 'Tough', tone: 'plain', text: 'More health than most here, so the fight runs long and it hits harder as it does.' });
  if (def.venom) out.push({ tag: 'Venom', tone: 'teal', text: `Its bite leaves a poison that keeps hurting for ${VENOM_TIME} seconds.` });
  if (!out.length) out.push({ tag: 'Ordinary', tone: 'plain', text: 'Nothing special: the measure the others here are set against.' });
  return out;
}

/** A monster's moon move in a blood tower; none in the pale ones. */
export function moonMoveOf(towerId: string, type: string): MoonMove | null {
  return TOWERS[towerId]?.moon ? ((MOON_MOVES as Partial<Record<string, MoonMove>>)[type] ?? null) : null;
}

/** What a monster drops in a tower, and how often on a floor: a chance a kill, or `sure` for a boss. */
export interface DropLine {
  mat: string;
  kind: Exclude<DropKind, 'chest'>;
  /** Kills for one, on average (1 for a boss). */
  every: number;
  /** A rare: the kill it surely comes by, and the kills since the last. */
  pity?: number;
  dry?: number;
  held: number;
}

export function dropLines(c: Character, towerId: string, floor: number, type: string): DropLine[] {
  const [common, rare] = dropsOf(towerId, type);
  const def = ENEMIES[type];
  const floors = TOWERS[towerId].floors.length;
  const out: DropLine[] = [];
  if (!common) return out;
  if (def.boss) return [{ mat: common, kind: 'boss', every: 1, held: c.mats[common] ?? 0 }];
  // As `dropMaterials` has it: more often the higher the floor, and with luck.
  const w = (DROP_BOTTOM + ((DROP_TOP - DROP_BOTTOM) * (floor - 1)) / Math.max(1, floors - 1)) * (1 + boonOf(c, 'luck'));
  out.push({ mat: common, kind: 'common', every: DROP_COMMON / w, held: c.mats[common] ?? 0 });
  if (rare) out.push({ mat: rare, kind: 'rare', every: rareEvery(type) / w, pity: rareEvery(type), dry: Math.floor(c.dry[type] ?? 0), held: c.mats[rare] ?? 0 });
  return out;
}

/** A number of kills in words: "every kill", "about 1 kill in 4". */
export function everyText(every: number): string {
  return every <= 1.05 ? 'every kill' : `about 1 kill in ${Math.round(every)}`;
}

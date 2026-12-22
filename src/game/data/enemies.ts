/**
 * The monsters and how they grow with depth: every `EnemyDef`, the base
 * health, power, XP and gold of a depth (`depthSteps`, `enemySteps`,
 * `rewardSteps`), elites, the size of their hits and what a kill pays.
 */

import { HIT_SIZE } from './classes';
import { TOWER_TUNE, floorDepth, type TowerDef } from './towers';
import type { ScalarDial } from './dials';

/** An enemy's name for many. */
export function pluralName(def: Pick<EnemyDef, 'name' | 'plural'>): string {
  return def.plural ?? `${def.name}s`;
}

/** A thing's name after "a" or "an": "a Bell Glyph", "an Egg-sac Silk", "an Hourstone". */
export function an(name: string): string {
  return `${/^([AEIOU]|Hour)/.test(name) ? 'an' : 'a'} ${name}`;
}

export interface EnemyDef {
  id: string;
  name: string;
  /** The name for many, where adding an "s" is wrong ("Chained Mummies": round 4). */
  plural?: string;
  hp: number;
  power: number;
  interval: number;
  /** [flat, per depth] */
  armor: [number, number];
  xp: number;
  boss?: boolean;
  /** Hits leave a poison that keeps hurting for a few seconds. */
  venom?: boolean;
}

const ENEMY_DEFS = {
  slime: { id: 'slime', name: 'Gloom Slime', hp: 1.0, power: 1.0, interval: 1.7, armor: [0, 0], xp: 1 },
  bat: { id: 'bat', name: 'Belfry Bat', hp: 0.6, power: 0.7, interval: 1.0, armor: [0, 0], xp: 0.8 },
  bones: { id: 'bones', name: 'Bone Guard', hp: 1.25, power: 1.25, interval: 1.9, armor: [12, 3], xp: 1.4 },
  wraith: { id: 'wraith', name: 'Lantern Wraith', hp: 0.85, power: 1.5, interval: 1.6, armor: [0, 0], xp: 1.5 },
  warden: { id: 'warden', name: 'The Bell Warden', hp: 4.5, power: 1.5, interval: 2.2, armor: [60, 0], xp: 14, boss: true },

  spider: { id: 'spider', name: 'Fang Spider', hp: 0.8, power: 0.8, interval: 1.2, armor: [0, 0], xp: 1.1, venom: true },
  serpent: { id: 'serpent', name: 'Spire Serpent', hp: 1.0, power: 1.15, interval: 1.6, armor: [0, 0], xp: 1.4, venom: true },
  gargoyle: { id: 'gargoyle', name: 'Stone Gargoyle', hp: 1.5, power: 1.1, interval: 2.1, armor: [36, 2.4], xp: 1.6 },
  matriarch: { id: 'matriarch', name: 'The Fang Matriarch', hp: 3.4, power: 1.15, interval: 2.0, armor: [60, 0], xp: 14, boss: true, venom: true },

  crab: { id: 'crab', name: 'Brine Crab', hp: 1.3, power: 0.9, interval: 1.9, armor: [60, 10], xp: 1.4 },
  jelly: { id: 'jelly', name: 'Storm Jelly', plural: 'Storm Jellies', hp: 0.7, power: 0.6, interval: 0.9, armor: [0, 0], xp: 1.1, venom: true },
  drowned: { id: 'drowned', name: 'Drowned Sailor', hp: 1.5, power: 1.2, interval: 2.3, armor: [0, 0], xp: 1.6 },
  keeper: { id: 'keeper', name: 'The Lamp Keeper', hp: 2.3, power: 0.85, interval: 2.2, armor: [60, 0], xp: 14, boss: true },

  scarab: { id: 'scarab', name: 'Gilded Scarab', hp: 0.9, power: 0.75, interval: 1.1, armor: [40, 10], xp: 1.3 },
  mummy: { id: 'mummy', name: 'Chained Mummy', plural: 'Chained Mummies', hp: 1.8, power: 1.2, interval: 2.2, armor: [10, 3], xp: 1.7 },
  priest: { id: 'priest', name: 'Sun Priest', hp: 0.75, power: 1.45, interval: 1.8, armor: [0, 0], xp: 1.6 },
  king: { id: 'king', name: 'The Hanged King', hp: 2.6, power: 1.3, interval: 2.1, armor: [60, 0], xp: 14, boss: true },

  glass: { id: 'glass', name: 'Glass Shard', hp: 1.45, power: 1.0, interval: 1.6, armor: [80, 14], xp: 1.6 },
  eye: { id: 'eye', name: 'Void Eye', hp: 0.8, power: 1.3, interval: 1.65, armor: [0, 0], xp: 1.7 },
  herald: { id: 'herald', name: 'Star Herald', hp: 1.5, power: 1.15, interval: 1.3, armor: [20, 3], xp: 1.7 },
  eclipse: { id: 'eclipse', name: 'The Eclipse', hp: 3.0, power: 0.9, interval: 2.1, armor: [60, 0], xp: 14, boss: true },
} satisfies Record<string, EnemyDef>;

/** Every enemy's type. Tables that need an entry for every enemy are keyed by it. */
export type EnemyType = keyof typeof ENEMY_DEFS;
/** The enemies that are bosses. */
export type BossType = { [T in EnemyType]: (typeof ENEMY_DEFS)[T] extends { boss: true } ? T : never }[EnemyType];

/** Enemies by type, looked up with any string. */
export const ENEMIES: Record<string, EnemyDef> = ENEMY_DEFS;

/** Poison: share of the hit's power dealt per second, and how long it lasts. */
export let VENOM_SHARE = 0.05;
export let VENOM_TIME = 4;

export let FLOOR_HP_BASE = 120;
export let FLOOR_HP_GROWTH = 1.34;
export let FLOOR_POWER_BASE = 24;
export let FLOOR_POWER_GROWTH = 1.255;
export let FLOOR_XP_BASE = 6;
/** A kill's experience grows by this a step of depth: the square root of the 1.36 it was (`xpWorth` in `classes.ts`). */
export let FLOOR_XP_GROWTH = 1.166;
export let FLOOR_GOLD_BASE = 3;
/** A kill's gold (and a floor's and a chest's) grows by this a step of depth: the square root of the 1.3 it was (docs/specs/retune.md). */
export let FLOOR_GOLD_GROWTH = 1.14;
/**
 * The floor reward (`climbReward`, a climb's bonus gold) was sized in the gold of before the retune, when a kill's
 * gold grew 1.3 times a step: it is divided by this for every step of reward of the floor reached (`floorReward`
 * in run.ts), 1.3 over `FLOOR_GOLD_GROWTH`, so it stays the share of a climb's gold it was. Left whole, it paid
 * several times a late climb's kills.
 */
export let FLOOR_REWARD_STEP = 1.14;

/**
 * Enemy strength grows by a fixed factor per level of depth up to the knee,
 * then more gently, so the top of a tower is a slope rather than a wall.
 */
export let DEPTH_KNEE = 7;
export let DEPTH_SOFTEN = 0.86;
/**
 * The last floors of every tower ease further: the last `TOP_EASE_FLOORS`
 * floors each grow by `TOP_EASE` of what the depth curve would give them.
 * Gear stops improving near a tower's top and only levels are left, which buy
 * a smaller share of a climber's strength the higher they get, so the same
 * growth per floor took ever more levels (the Twin Fangs' last two floors took
 * 41% of its climb). It is counted within each tower and does not carry into
 * the next one: easing by depth instead halved enemy growth for every deeper
 * tower and let towers III to V go by in under an hour each.
 */
export let TOP_EASE_FLOORS = 2;
export let TOP_EASE = 0.58;

/**
 * Past the top of the second tower enemies grow more gently again, and so do
 * the rewards: gear tiers and levels cannot keep up with the early rate, and
 * levels would run into the hundreds.
 */
export let LATE_KNEE = 20;
/**
 * Past the second tower the usual hit also counts for more against armor, by
 * this much per depth, as gear tiers and points keep piling armor on: without
 * it armor would stop nearly every hit by the last tower, and Iron Will, which
 * caps hits at the usual size, would make the knight all but untouchable.
 * Armor keeps the same grip in every tower instead.
 */
export let HIT_GROWTH = 1.07;

/** How big the usual enemy hit at a depth counts against armor. */
export function hitSize(depth: number): number {
  return HIT_SIZE * Math.pow(HIT_GROWTH, Math.max(0, depth - LATE_KNEE));
}
export let LATE_SOFTEN = 0.33;
export let REWARD_SOFTEN = 0.22;

/** How many growth steps a depth is worth for enemy health and power. */
export function depthSteps(depth: number): number {
  const d = depth - 1;
  const knee = DEPTH_KNEE - 1;
  const late = LATE_KNEE - 1;
  if (d <= knee) return d;
  if (d <= late) return knee + (d - knee) * DEPTH_SOFTEN;
  return knee + (late - knee) * DEPTH_SOFTEN + (d - late) * LATE_SOFTEN;
}

/** The floors a tower's `open` eases: all of it off the first, half off the second, a quarter off the third. */
const OPEN_FLOORS = 3;

/**
 * Growth steps for enemies on a floor (1-based) of a tower: its depth's, plus
 * the tower's own `rise` for every floor above the first, less its `open`
 * on the first floor, half of it on the second and a quarter on the third,
 * eased over the tower's last floors.
 */
export function enemySteps(tower: TowerDef, floor: number): number {
  const tune = TOWER_TUNE[tower.id];
  let steps = depthSteps(floorDepth(tower, floor)) + (tune?.rise ?? 0) * (floor - 1) - (tune?.open ?? 0) * (floor <= OPEN_FLOORS ? 0.5 ** (floor - 1) : 0);
  // Each of the last floors grows by TOP_EASE of what it otherwise would. Past LATE_KNEE the late knee
  // eases everything instead, and the later towers were tuned without this.
  for (let f = Math.max(2, tower.floors.length - TOP_EASE_FLOORS + 1); f <= floor && floorDepth(tower, f) <= LATE_KNEE; f++) {
    steps -= (1 - TOP_EASE) * (depthSteps(floorDepth(tower, f)) - depthSteps(floorDepth(tower, f - 1)));
  }
  return steps;
}

/**
 * An elite's health as a multiple of an ordinary enemy's of its type. For the
 * same reason as the second knee, a fixed multiple would cost a deep climber
 * many more levels than a shallow one, so from depth `ELITE_HP_FADE_FROM` to
 * `LATE_KNEE` elites get a little lighter with every level of depth (Fang
 * Root, depth 19: 1.78). Past it an elite is `ELITE_HP_LATE` of an ordinary
 * enemy.
 */
export let ELITE_HP = 2.2;
export let ELITE_HP_FADE_FROM = 12;
export let ELITE_HP_FADE = 0.06;
export let ELITE_HP_MIN = 1.5;
export let ELITE_POWER = 1.25;
/**
 * An elite's health past `LATE_KNEE`, as a multiple of an ordinary enemy's.
 * At the full `ELITE_HP` one elite was worth many floors of the gentle late
 * growth, so a climber stood at one floor for half a tower; at this the
 * floors of a late tower each take their share.
 */
export let ELITE_HP_LATE = 1.5;

export function eliteHp(depth: number): number {
  if (depth > LATE_KNEE) return ELITE_HP_LATE;
  return Math.max(ELITE_HP_MIN, ELITE_HP - ELITE_HP_FADE * Math.max(0, depth - ELITE_HP_FADE_FROM));
}
/** How many growth steps a depth is worth for the experience and gold enemies give. */
export function rewardSteps(depth: number): number {
  const d = depth - 1;
  const late = LATE_KNEE - 1;
  return d <= late ? d : late + (d - late) * REWARD_SOFTEN;
}

/** XP an elite gives, as a multiple of an ordinary enemy's. */
export let ELITE_XP = 3;
/** Gold an elite and a boss give, as multiples of an ordinary enemy's. */
export let ELITE_GOLD = 4;
export let BOSS_GOLD = 15;
/** Each kill's gold is rolled between `GOLD_ROLL_MIN` and `GOLD_ROLL_MIN + GOLD_ROLL_SPAN` times its base. */
export let GOLD_ROLL_MIN = 0.8;
export let GOLD_ROLL_SPAN = 0.4;

/** This module's single-number tuning constants, for `SCALAR_DIALS` (only the module that declares one can set it). */
export const ENEMY_DIALS: Record<string, ScalarDial> = {
  FLOOR_XP_BASE: { family: 'levels', get: () => FLOOR_XP_BASE, set: (v) => (FLOOR_XP_BASE = v) },
  FLOOR_XP_GROWTH: { family: 'levels', get: () => FLOOR_XP_GROWTH, set: (v) => (FLOOR_XP_GROWTH = v) },
  FLOOR_REWARD_STEP: { family: 'gold', get: () => FLOOR_REWARD_STEP, set: (v) => (FLOOR_REWARD_STEP = v) },
  REWARD_SOFTEN: { family: 'levels', get: () => REWARD_SOFTEN, set: (v) => (REWARD_SOFTEN = v) },
  ELITE_XP: { family: 'levels', get: () => ELITE_XP, set: (v) => (ELITE_XP = v) },

  HIT_GROWTH: { family: 'stats', get: () => HIT_GROWTH, set: (v) => (HIT_GROWTH = v) },

  FLOOR_HP_BASE: { family: 'enemy', get: () => FLOOR_HP_BASE, set: (v) => (FLOOR_HP_BASE = v) },
  FLOOR_HP_GROWTH: { family: 'enemy', get: () => FLOOR_HP_GROWTH, set: (v) => (FLOOR_HP_GROWTH = v) },
  FLOOR_POWER_BASE: { family: 'enemy', get: () => FLOOR_POWER_BASE, set: (v) => (FLOOR_POWER_BASE = v) },
  FLOOR_POWER_GROWTH: { family: 'enemy', get: () => FLOOR_POWER_GROWTH, set: (v) => (FLOOR_POWER_GROWTH = v) },
  DEPTH_KNEE: { family: 'enemy', get: () => DEPTH_KNEE, set: (v) => (DEPTH_KNEE = v) },
  DEPTH_SOFTEN: { family: 'enemy', get: () => DEPTH_SOFTEN, set: (v) => (DEPTH_SOFTEN = v) },
  TOP_EASE_FLOORS: { family: 'enemy', get: () => TOP_EASE_FLOORS, set: (v) => (TOP_EASE_FLOORS = v) },
  TOP_EASE: { family: 'enemy', get: () => TOP_EASE, set: (v) => (TOP_EASE = v) },
  LATE_KNEE: { family: 'enemy', get: () => LATE_KNEE, set: (v) => (LATE_KNEE = v) },
  LATE_SOFTEN: { family: 'enemy', get: () => LATE_SOFTEN, set: (v) => (LATE_SOFTEN = v) },
  ELITE_HP: { family: 'enemy', get: () => ELITE_HP, set: (v) => (ELITE_HP = v) },
  ELITE_HP_FADE_FROM: { family: 'enemy', get: () => ELITE_HP_FADE_FROM, set: (v) => (ELITE_HP_FADE_FROM = v) },
  ELITE_HP_FADE: { family: 'enemy', get: () => ELITE_HP_FADE, set: (v) => (ELITE_HP_FADE = v) },
  ELITE_HP_MIN: { family: 'enemy', get: () => ELITE_HP_MIN, set: (v) => (ELITE_HP_MIN = v) },
  ELITE_POWER: { family: 'enemy', get: () => ELITE_POWER, set: (v) => (ELITE_POWER = v) },
  ELITE_HP_LATE: { family: 'enemy', get: () => ELITE_HP_LATE, set: (v) => (ELITE_HP_LATE = v) },
  VENOM_SHARE: { family: 'enemy', get: () => VENOM_SHARE, set: (v) => (VENOM_SHARE = v) },
  VENOM_TIME: { family: 'enemy', get: () => VENOM_TIME, set: (v) => (VENOM_TIME = v) },

  FLOOR_GOLD_BASE: { family: 'gold', get: () => FLOOR_GOLD_BASE, set: (v) => (FLOOR_GOLD_BASE = v) },
  FLOOR_GOLD_GROWTH: { family: 'gold', get: () => FLOOR_GOLD_GROWTH, set: (v) => (FLOOR_GOLD_GROWTH = v) },
  ELITE_GOLD: { family: 'gold', get: () => ELITE_GOLD, set: (v) => (ELITE_GOLD = v) },
  BOSS_GOLD: { family: 'gold', get: () => BOSS_GOLD, set: (v) => (BOSS_GOLD = v) },
  GOLD_ROLL_MIN: { family: 'gold', get: () => GOLD_ROLL_MIN, set: (v) => (GOLD_ROLL_MIN = v) },
  GOLD_ROLL_SPAN: { family: 'gold', get: () => GOLD_ROLL_SPAN, set: (v) => (GOLD_ROLL_SPAN = v) },
};

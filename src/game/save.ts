/** Saves: a new one, bringing an old one up to date, and the climb history kept in it. */

import { CLASSES, CLASS_IDS, ITEM_KINDS, POINTS_PER_LEVEL, QUALITY_MAX, TOWERS, TOWER_ORDER, xpToNext } from './data';
import type {
  Character,
  ClassId,
  ClimbRecord,
  Game,
  Item,
  Quality,
  Rarity,
  Save,
  TowerProgress,
  StatId,
} from './types';
import { RARITIES, SLOTS, STAT_IDS } from './types';
import { tidySkills } from './skills';
import { newCharacter, unspentPoints } from './character';
import { itemSlot, outranks } from './items';

/** The save format this code writes. Raise it (and `Save['version']`) with every migration. */
export const SAVE_VERSION = 8;

export function newSave(seed = 12345): Save {
  const save: Save = {
    version: SAVE_VERSION,
    classId: null,
    chars: {} as Record<ClassId, Character>,
    gold: 0,
    collection: [],
    nextItemId: 1,
    runCount: 0,
    towerId: TOWER_ORDER[0],
    towers: {},
    speed: 1,
    seed: seed >>> 0,
    autoClimb: true,
    pity: 0,
    climbs: [],
  };
  for (const id of TOWER_ORDER) save.towers[id] = { best: 0, cleared: false, lastDeath: null };
  for (const id of CLASS_IDS) save.chars[id] = newCharacter(id);
  return save;
}

/** XP from one level to the next before version 5, when levels came about 2.5 times as often. */
function oldXpToNext(level: number): number {
  return Math.round(30 * Math.pow(level, 1.62));
}

/**
 * Version 5 made levels slower and their points fewer and bigger. A climber
 * keeps every XP they earned and is levelled again on the new curve; their
 * points shrink to the new budget (`shrinkPoints`). Skills whose row the new
 * level has not opened are put down when the skills are tidied.
 */
function slowLevels(c: Character) {
  let xp = c.xp;
  for (let l = 1; l < c.level; l++) xp += oldXpToNext(l);
  const oldBudget = (c.level - 1) * 4;
  c.level = 1;
  while (xp >= xpToNext(c.level)) xp -= xpToNext(c.level++);
  c.xp = xp;
  shrinkPoints(c, oldBudget);
}

/**
 * Fit a climber's points into this level's budget when points have grown
 * fewer and bigger (versions 5 and 6), in the same proportions so the build
 * keeps its shape.
 */
function shrinkPoints(c: Character, oldBudget: number) {
  const budget = (c.level - 1) * POINTS_PER_LEVEL;
  const spent = STAT_IDS.reduce((n, s) => n + (c.points[s] ?? 0), 0);
  const share = oldBudget > 0 ? budget / oldBudget : 0;
  const keep = Math.min(budget, Math.round(spent * share));
  const exact = STAT_IDS.map((s) => (c.points[s] ?? 0) * share);
  const points = exact.map(Math.floor);
  // Largest remainders first, so rounding does not quietly drop a stat.
  const order = STAT_IDS.map((_, i) => i).sort((a, b) => exact[b] - points[b] - (exact[a] - points[a]));
  for (let i = 0, left = keep - points.reduce((a, b) => a + b, 0); left > 0; i++, left--) points[order[i % order.length]]++;
  STAT_IDS.forEach((s, i) => (c.points[s] = points[i]));
}

/** A plain object (not null, not an array), keeping what the caller already knew of its type. */
function isObject<T>(x: T): x is Exclude<T, null | undefined> & object {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/** A whole number of at least `min`, or `min` for anything else. */
function count(x: unknown, min: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? Math.max(min, Math.floor(x)) : min;
}

/** Put right the numbers of a saved climber that a broken save could hold, before the migration steps read them. */
function repairCharacter(c: Partial<Character>, classId: ClassId): Character {
  c.classId = classId;
  if (typeof c.name !== 'string') c.name = CLASSES[classId].heroName;
  c.level = count(c.level, 1);
  c.xp = count(c.xp, 0);
  const points = (isObject(c.points) ? c.points : {}) as Partial<Record<StatId, unknown>>;
  c.points = { health: count(points.health, 0), armor: count(points.armor, 0), power: count(points.power, 0), speed: count(points.speed, 0) };
  if (!isObject(c.equipment)) c.equipment = {};
  return c as Character;
}

/** Bring an older save up to the current shape. Returns null if it cannot be used. */
export function migrateSave(raw: unknown): Save | null {
  const save = raw as Omit<Save, 'version'> & { version: number; backpack?: unknown };
  if (!save || typeof save !== 'object') return null;
  if (typeof save.version !== 'number' || save.version < 1 || save.version > SAVE_VERSION || !Number.isInteger(save.version)) return null;
  if (!isObject(save.chars) || !isObject(save.towers)) return null;
  // Keep the climbers of the classes this code knows, each under its own class.
  const chars: Partial<Record<ClassId, Character>> = {};
  for (const id of CLASS_IDS) {
    const c = (save.chars as Record<string, unknown>)[id];
    if (isObject(c)) chars[id] = repairCharacter(c as Partial<Character>, id);
  }
  save.chars = chars as Record<ClassId, Character>;
  /**
   * Items lost their upgrades and rolled bonus stats in version 4. An item
   * from before keeps its kind, rarity and tier; before version 3 it had a
   * level instead of a tier, and a high level becomes tier II.
   */
  const fix = (raw: unknown): Item | null => {
    const old = raw as Partial<Item> & { level?: number; quality?: Partial<Quality> };
    if (!old || typeof old !== 'object' || typeof old.id !== 'number' || !old.base || !ITEM_KINDS[old.base]) return null;
    const tier = typeof old.tier === 'number' ? old.tier : (old.level ?? 1) >= 14 ? 2 : 1;
    const item: Item = { id: old.id, base: old.base, rarity: RARITIES.includes(old.rarity as Rarity) ? (old.rarity as Rarity) : 'common', tier };
    const q = old.quality;
    if (q && typeof q.bonus === 'number' && q.stat && ITEM_KINDS[old.base].stats[q.stat] !== undefined) item.quality = { stat: q.stat, bonus: Math.min(QUALITY_MAX, Math.max(0, q.bonus)) };
    return item;
  };
  // Everything owned goes into the collection, keeping the biggest of each kind.
  const all: Item[] = [];
  const add = (raw: unknown) => {
    const item = fix(raw);
    if (item) all.push(item);
  };
  const carried = save.version < 4 ? save.backpack : save.collection;
  if (Array.isArray(carried)) carried.forEach(add);
  for (const c of Object.values(save.chars)) for (const slot of SLOTS) add(c.equipment?.[slot]);
  const collection: Item[] = [];
  for (const item of all) {
    const at = collection.findIndex((i) => i.base === item.base);
    if (at < 0) collection.push(item);
    else if (outranks(item, collection[at])) collection[at] = item;
  }
  save.collection = collection;
  delete save.backpack;
  for (const c of Object.values(save.chars)) {
    // Versions 5 and 6 made levels slower and points fewer and bigger.
    if (save.version < 5) slowLevels(c);
    else if (save.version < 6) shrinkPoints(c, (c.level - 1) * 3);
    // More points than the level gives (a broken save) shrink to fit, keeping the build's shape.
    if (unspentPoints(c) < 0) shrinkPoints(c, STAT_IDS.reduce((n, stat) => n + c.points[stat], 0));
    // The skill tree used to be minor upgrades bought with XP and skills unlocked with skill
    // points, on top of skill slots. Now it is rows of skills: keep what was in use where it fits.
    const old = c as Partial<Character> & { tree?: unknown; treeXp?: unknown };
    delete old.tree;
    delete old.treeXp;
    c.skills = tidySkills(c.classId, c.level, Array.isArray(c.skills) ? c.skills : []);
    if (typeof c.treeResets !== 'number') c.treeResets = 0;
    // A worn item is a copy of the collection's item of its kind.
    const equipment: Character['equipment'] = {};
    for (const slot of SLOTS) {
      const worn = c.equipment?.[slot] as Item | undefined;
      const item = worn && ITEM_KINDS[worn.base] ? collection.find((i) => i.base === worn.base) : undefined;
      if (item && itemSlot(item) === slot) equipment[slot] = item;
    }
    c.equipment = equipment;
  }
  // Version 8 closed the gate shop: its stock and the orders for it are gone.
  const old = save as Partial<Save> & { shop?: unknown; orders?: unknown };
  delete old.shop;
  delete old.orders;
  if (typeof save.autoClimb !== 'boolean') save.autoClimb = true;
  if (typeof save.pity !== 'number') save.pity = 0;
  if (!Number.isFinite(save.gold) || save.gold < 0) save.gold = 0;
  // A class added since the save was made starts with a new climber.
  for (const id of CLASS_IDS) save.chars[id] ??= newCharacter(id);
  if (typeof save.nextItemId !== 'number') save.nextItemId = 1;
  save.nextItemId = Math.max(save.nextItemId, ...collection.map((i) => i.id + 1));
  for (const id of TOWER_ORDER) {
    const t = save.towers[id] as Partial<TowerProgress> | undefined;
    save.towers[id] = isObject(t) ? { best: count(t.best, 0), cleared: t.cleared === true, lastDeath: isObject(t.lastDeath) ? t.lastDeath : null } : { best: 0, cleared: false, lastDeath: null };
  }
  if (!TOWERS[save.towerId]) save.towerId = TOWER_ORDER[0];
  if (save.classId !== null && !CLASSES[save.classId]) save.classId = null;
  if (![1, 2, 4].includes(save.speed)) save.speed = 1;
  // Version 7 started keeping the last climbs for the progress chart; earlier climbs were never written down.
  save.climbs = Array.isArray(save.climbs) ? save.climbs.filter(isClimbRecord) : [];
  save.version = SAVE_VERSION;
  return save as Save;
}

export function newGame(seed?: number): Game {
  return { save: newSave(seed), run: null };
}

/* ------------------------------------------------------------------ */
/* Climb history (the progress chart)                                  */
/* ------------------------------------------------------------------ */

/** How many climbs `save.climbs` keeps for each class in each tower. */
export const CLIMBS_KEPT = 200;

function isClimbRecord(r: unknown): r is ClimbRecord {
  if (!isObject(r)) return false;
  const c = r as Partial<ClimbRecord>;
  return (
    typeof c.n === 'number' &&
    typeof c.towerId === 'string' &&
    !!TOWERS[c.towerId] &&
    CLASS_IDS.includes(c.classId as ClassId) &&
    typeof c.level === 'number' &&
    typeof c.depth === 'number' &&
    Number.isFinite(c.depth) &&
    typeof c.floor === 'number' &&
    typeof c.time === 'number' &&
    typeof c.gold === 'number' &&
    typeof c.xp === 'number'
  );
}

/** Note a climb that just ended, dropping the oldest of its class and tower past `CLIMBS_KEPT`. */
export function recordClimb(save: Save, record: ClimbRecord) {
  save.climbs.push(record);
  const same = save.climbs.filter((r) => r.classId === record.classId && r.towerId === record.towerId);
  if (same.length > CLIMBS_KEPT) {
    const drop = new Set(same.slice(0, same.length - CLIMBS_KEPT));
    save.climbs = save.climbs.filter((r) => !drop.has(r));
  }
}

/** The climbs a class made in a tower, oldest first. */
export function climbsOf(save: Save, classId: ClassId, towerId: string): ClimbRecord[] {
  return save.climbs.filter((r) => r.classId === classId && r.towerId === towerId);
}

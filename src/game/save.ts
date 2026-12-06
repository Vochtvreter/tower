/** Saves: a new one, bringing an old one up to date, and the climb history kept in it. */

import { BAND_RANKS, CLASSES, CLASS_IDS, CLASS_SKILLS, FORMS, GEAR_LINES, LEVEL_CAP, MAT_NAME, SKILL_MAX_RANK, POINTS_PER_LEVEL, SIG_STEPS, TOWERS, TOWER_ORDER, xpToNext } from './data';
import type {
  Character,
  ClassId,
  ClimbRecord,
  Game,
  Piece,
  Save,
  TowerProgress,
  StatId,
} from './types';
import { PIECES, STAT_IDS } from './types';
import { skillPointsSpent, tidySkills } from './skills';
import { newCharacter, unspentPoints } from './character';
import { maxRank, maxSig } from './gear';

/** The save format this code writes. Raise it (and `Save['version']`) with every migration. */
export const SAVE_VERSION = 11;

export function newSave(seed = 12345): Save {
  const save: Save = {
    version: SAVE_VERSION,
    classId: null,
    chars: {} as Record<ClassId, Character>,
    gold: 0,
    runCount: 0,
    towerId: TOWER_ORDER[0],
    towers: {},
    speed: 1,
    seed: seed >>> 0,
    autoClimb: true,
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

/** XP from one level to the next in versions 5 to 9, when a climber passed level 100 in the five towers. */
function midXpToNext(level: number): number {
  return level === 1 ? 100 : Math.round(260 * Math.pow(level, 1.7));
}

/**
 * Version 5 made levels slower and their points fewer and bigger. A climber
 * keeps every XP they earned and is levelled again on that version's curve;
 * their points shrink to the new budget (`shrinkPoints`). Skills whose row the new
 * level has not opened are put down when the skills are tidied.
 */
function slowLevels(c: Character) {
  let xp = c.xp;
  for (let l = 1; l < c.level; l++) xp += oldXpToNext(l);
  const oldBudget = (c.level - 1) * 4;
  c.level = 1;
  while (xp >= midXpToNext(c.level)) xp -= midXpToNext(c.level++);
  c.xp = xp;
  shrinkPoints(c, oldBudget);
}

/**
 * Version 10 made levels few (about thirty in the five towers, bought with
 * experience, each with growth in every stat). A climber keeps every XP they
 * earned: it buys the levels it can on the new curve and the rest stays
 * banked. Their points shrink to the new budget in the same proportions.
 */
function fewLevels(c: Character) {
  let xp = c.xp;
  for (let l = 1; l < c.level; l++) xp += midXpToNext(l);
  const oldBudget = (c.level - 1) * POINTS_PER_LEVEL;
  c.level = 1;
  while (c.level < LEVEL_CAP && xp >= xpToNext(c.level)) xp -= xpToNext(c.level++);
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
  // Gear: a form each piece can take, and whole counts within what can be bought.
  const cls = CLASSES[classId];
  const form = (isObject(c.form) ? c.form : {}) as Partial<Record<Piece, unknown>>;
  const fits = (piece: Piece, id: unknown): id is string => typeof id === 'string' && FORMS[id]?.classId === classId && FORMS[id].piece === piece;
  c.form = Object.fromEntries(PIECES.map((p) => [p, fits(p, form[p]) ? form[p] : cls.gear[p]])) as Record<Piece, string>;
  const ranks = (isObject(c.ranks) ? c.ranks : {}) as Record<string, unknown>;
  c.ranks = Object.fromEntries(GEAR_LINES[classId].map((l) => [l.id, Math.min(maxRank(), count(ranks[l.id], 0))]).filter(([, r]) => (r as number) > 0));
  const perPiece = (raw: unknown, most: number) => {
    const o = (isObject(raw) ? raw : {}) as Partial<Record<Piece, unknown>>;
    return Object.fromEntries(PIECES.map((p) => [p, Math.min(most, count(o[p], 0))])) as Record<Piece, number>;
  };
  c.sig = perPiece(c.sig, maxSig());
  c.reforged = perPiece(c.reforged, TOWER_ORDER.length);
  const counts = (raw: unknown, known: (id: string) => boolean) => Object.fromEntries(Object.entries(isObject(raw) ? raw : {}).filter(([id, n]) => known(id) && count(n, 0) > 0).map(([id, n]) => [id, count(n, 0)]));
  c.mats = counts(c.mats, (id) => !!MAT_NAME[id]);
  c.dry = counts(c.dry, () => true);
  // Skill ranks: only the class's five, from 2 up to the highest (rank 1 is not written down).
  const skillRanks = (isObject(c.skillRanks) ? c.skillRanks : {}) as Record<string, unknown>;
  c.skillRanks = Object.fromEntries(CLASS_SKILLS[classId].map((id) => [id, Math.min(SKILL_MAX_RANK, count(skillRanks[id], 1))]).filter(([, r]) => (r as number) > 1));
  c.trained = count(c.trained, 0);
  return c as Character;
}

/**
 * Version 9 replaced found items with gear raised by materials. A climber
 * from before keeps its level, points and skills. Its pieces take the forms
 * of what it wore where there is one, and get what its towers would have
 * bought: every rank, signature step and reforge of each cleared tower's
 * band, and a share of the next tower's ranks for the floors beaten there.
 */
function gearFromItems(c: Character, old: { equipment?: unknown }, towers: Save['towers']) {
  const worn = (isObject(old.equipment) ? old.equipment : {}) as Record<string, { base?: unknown } | undefined>;
  for (const piece of PIECES) {
    const base = worn[piece]?.base;
    if (typeof base === 'string' && FORMS[base]?.classId === c.classId && FORMS[base].piece === piece) c.form[piece] = base;
  }
  if (c.level <= 1) return;
  const cleared = TOWER_ORDER.filter((id) => towers[id]?.cleared === true).length;
  const next = TOWER_ORDER[cleared];
  const part = next ? Math.floor((BAND_RANKS * count((towers[next] as Partial<TowerProgress> | undefined)?.best, 0)) / TOWERS[next].floors.length) : 0;
  const rank = Math.min(BAND_RANKS * TOWER_ORDER.length, BAND_RANKS * cleared + Math.min(BAND_RANKS - 1, part));
  if (rank > 0) for (const line of GEAR_LINES[c.classId]) c.ranks[line.id] = rank;
  for (const piece of PIECES) {
    c.sig[piece] = SIG_STEPS * cleared;
    c.reforged[piece] = cleared;
  }
}

/** Bring an older save up to the current shape. Returns null if it cannot be used. */
export function migrateSave(raw: unknown): Save | null {
  const save = raw as Omit<Save, 'version'> & { version: number };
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
  // Found items went in version 9 (and the backpack before that): gear is raised with materials now.
  const old9 = save as { backpack?: unknown; collection?: unknown; nextItemId?: unknown; pity?: unknown };
  delete old9.backpack;
  delete old9.collection;
  delete old9.nextItemId;
  delete old9.pity;
  for (const c of Object.values(save.chars)) {
    // Versions 5 and 6 made levels slower and points fewer and bigger.
    if (save.version < 5) slowLevels(c);
    else if (save.version < 6) shrinkPoints(c, (c.level - 1) * 3);
    if (save.version < 10) fewLevels(c);
    // More points than the level gives (a broken save) shrink to fit, keeping the build's shape.
    if (unspentPoints(c) < 0) shrinkPoints(c, STAT_IDS.reduce((n, stat) => n + c.points[stat], 0));
    // The skill tree is gone (version 11): a class's five skills are in use from the first climb,
    // and the others are alterations learned with skill points. A climber from before keeps every
    // alteration it was using, as if trained for; skills that were its tree's are in use anyway.
    const old = c as Partial<Character> & { tree?: unknown; treeXp?: unknown; treeResets?: unknown };
    delete old.tree;
    delete old.treeXp;
    delete old.treeResets;
    c.skills = tidySkills(c.classId, Array.isArray(c.skills) ? c.skills : []);
    // Never fewer trainings than the points that are spent (an older or a broken save).
    c.trained = Math.max(c.trained, skillPointsSpent(c));
    const before = c as { equipment?: unknown };
    if (save.version < 9) gearFromItems(c, before, save.towers);
    delete before.equipment;
  }
  // Version 8 closed the gate shop: its stock and the orders for it are gone.
  const old = save as Partial<Save> & { shop?: unknown; orders?: unknown };
  delete old.shop;
  delete old.orders;
  if (typeof save.autoClimb !== 'boolean') save.autoClimb = true;
  if (!Number.isFinite(save.gold) || save.gold < 0) save.gold = 0;
  // A class added since the save was made starts with a new climber.
  for (const id of CLASS_IDS) save.chars[id] ??= newCharacter(id);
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

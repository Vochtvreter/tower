/** Saves: a new one, reading a stored one (putting right what a broken one holds), and the climb history kept in it. */

import { CLASSES, CLASS_IDS, CLASS_SKILLS, CRAVINGS, FINAL_PHASES, GEAR_LINES, LEVEL_CAP, MAT_NAME, PERKS, PERK_IDS, SKILL_MAX_RANK, STAGES, SUMMIT, TOWERS, TOWER_ORDER, TROPHIES, WARP_GAIN, WARP_MAX, WARP_START } from './data';
import type {
  Character,
  ClassId,
  ClimbRecord,
  Craving,
  Game,
  Piece,
  Save,
  TowerProgress,
  PointId,
} from './types';
import { PIECES, POINT_IDS } from './types';
import { skillPointsSpent, tidySkills } from './skills';
import { newCharacter, newRift, riftSeed, unspentPoints } from './character';
import { maxRank } from './gear';

/**
 * The save format this code writes. Raise it (and `Save['version']`) with every migration.
 * 13: reforges became tiers. 14: wisdom and luck points (a climber without them has none).
 * 15: the rift (speed is earned with warps; `RIFT_SINCE`).
 * 16: the rift craves only what is spare and rests after a craving (`SPARE_SINCE`).
 * 17: the later towers' bands have more ranks (`LONG_BANDS_SINCE`).
 * 18: the Hunt (perks and trophies on the climber) and the summit's record (attempts on the final boss).
 */
export const SAVE_VERSION = 18;
/** The save version that brought the rift: an older save comes back at 1x with a warp ready for every climber who has played, and the player is told once. */
export const RIFT_SINCE = 15;
/** The version from which the rift craves only what the gear can spare, and its places rest. */
export const SPARE_SINCE = 16;
/** The version that gave the later towers' bands more ranks: an older save's lines keep their place in their band (`longBandRank`). */
export const LONG_BANDS_SINCE = 17;
/** Ranks a band before that version, and in each tower's band from it: written out here, so a later change to `BAND_RANKS` leaves this migration as it was. */
const OLD_BAND = 5;
const LONG_BANDS = [5, 5, 6, 8, 10];

/**
 * A line's rank from before `LONG_BANDS_SINCE` as its rank now: the same
 * share of the way through its band, rounded up, so nothing bought is lost
 * and a band's top stays its top. Ranks past the last band stay as many past it.
 */
export function longBandRank(old: number): number {
  let top = 0;
  for (let k = 1; k <= LONG_BANDS.length; k++) {
    const into = old - OLD_BAND * (k - 1);
    if (into <= OLD_BAND) return top + Math.ceil((Math.max(0, into) * LONG_BANDS[k - 1]) / OLD_BAND);
    top += LONG_BANDS[k - 1];
  }
  return top + old - OLD_BAND * LONG_BANDS.length;
}

/**
 * The oldest save this code reads. Version 12 (one piece of each kind, raised
 * with materials, skills trained with skill points, levels bought) changed the
 * game so much that older progress starts over; those saves are kept as a backup.
 */
export const OLDEST_SAVE = 12;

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
  for (const id of STAGES) save.towers[id] = { best: 0, cleared: false, lastDeath: null };
  for (const id of CLASS_IDS) {
    save.chars[id] = newCharacter(id);
    save.chars[id].rift.seed = riftSeed(save.seed, id);
  }
  return save;
}

/** A plain object (not null, not an array), keeping what the caller already knew of its type. */
function isObject<T>(x: T): x is Exclude<T, null | undefined> & object {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/** A whole number of at least `min`, or `min` for anything else. */
function count(x: unknown, min: number): number {
  return typeof x === 'number' && Number.isFinite(x) ? Math.max(min, Math.floor(x)) : min;
}

/** Put right the numbers of a saved climber that a broken save could hold. */
function repairCharacter(c: Partial<Character>, classId: ClassId): Character {
  c.classId = classId;
  if (typeof c.name !== 'string') c.name = CLASSES[classId].heroName;
  c.level = count(c.level, 1);
  c.xp = count(c.xp, 0);
  const points = (isObject(c.points) ? c.points : {}) as Partial<Record<PointId, unknown>>;
  c.points = Object.fromEntries(POINT_IDS.map((p) => [p, count(points[p], 0)])) as Record<PointId, number>;
  // Gear: whole counts within what can be bought.
  const ranks = (isObject(c.ranks) ? c.ranks : {}) as Record<string, unknown>;
  c.ranks = Object.fromEntries(GEAR_LINES[classId].map((l) => [l.id, Math.min(maxRank(), count(ranks[l.id], 0))]).filter(([, r]) => (r as number) > 0));
  const perPiece = (raw: unknown, most: number) => {
    const o = (isObject(raw) ? raw : {}) as Partial<Record<Piece, unknown>>;
    return Object.fromEntries(PIECES.map((p) => [p, Math.min(most, count(o[p], 0))])) as Record<Piece, number>;
  };
  // Version 13 made reforges into tiers, one a tower as before: a piece keeps its count as its tier.
  const old = c as Partial<Character> & { reforged?: unknown };
  c.tiers = perPiece(old.tiers ?? old.reforged, TOWER_ORDER.length);
  delete old.reforged;
  const counts = (raw: unknown, known: (id: string) => boolean) => Object.fromEntries(Object.entries(isObject(raw) ? raw : {}).filter(([id, n]) => known(id) && count(n, 0) > 0).map(([id, n]) => [id, count(n, 0)]));
  c.mats = counts(c.mats, (id) => !!MAT_NAME[id]);
  c.dry = counts(c.dry, () => true);
  // The Hunt: trophies of kinds this game knows, and each perk's rank within its top.
  c.trophies = counts(c.trophies, (id) => id in TROPHIES);
  const perks = (isObject(c.perks) ? c.perks : {}) as Record<string, unknown>;
  c.perks = Object.fromEntries(PERK_IDS.map((id) => [id, Math.min(PERKS[id].max, count(perks[id], 0))]).filter(([, r]) => (r as number) > 0));
  // Skill ranks: only the class's five, from 2 up to the highest (rank 1 is not written down).
  const skillRanks = (isObject(c.skillRanks) ? c.skillRanks : {}) as Record<string, unknown>;
  c.skillRanks = Object.fromEntries(CLASS_SKILLS[classId].map((id) => [id, Math.min(SKILL_MAX_RANK, count(skillRanks[id], 1))]).filter(([, r]) => (r as number) > 1));
  c.trained = count(c.trained, 0);
  // Material locks were taken out again: a save that has them drops them.
  delete (c as { matLocks?: unknown }).matLocks;
  c.rift = repairRift(c.rift, classId);
  return c as Character;
}

/** A craving as saved, or null when it names nothing this game knows. */
function repairCraving(k: unknown): Craving | null {
  if (!isObject(k)) return null;
  const o = k as Partial<Craving>;
  if (typeof o.id !== 'string' || !MAT_NAME[o.id]) return null;
  return { id: o.id, want: count(o.want, 1), fill: Math.min(100, count(o.fill, 1)) };
}

/** The rift as saved, put right: whole warps within the most, a gauge in 0 to 100, cravings for things that exist, each once, and no more places resting than there are. */
function repairRift(raw: unknown, classId: ClassId): Character['rift'] {
  if (!isObject(raw)) return newRift(riftSeed(0, classId));
  const r = raw as Partial<Character['rift']>;
  const cravings: Craving[] = [];
  for (const k of Array.isArray(r.cravings) ? r.cravings : []) {
    const ok = repairCraving(k);
    if (ok && !cravings.some((x) => x.id === ok.id) && cravings.length < CRAVINGS) cravings.push(ok);
  }
  const resting = (Array.isArray(r.resting) ? r.resting : []).filter((s) => typeof s === 'number' && Number.isFinite(s) && s > 0).slice(0, CRAVINGS - cravings.length);
  const running = typeof r.running === 'number' && Number.isFinite(r.running) && r.running > 0 ? Math.min(WARP_GAIN, r.running) : null;
  const gauge = typeof r.gauge === 'number' && Number.isFinite(r.gauge) ? Math.min(100, Math.max(0, r.gauge)) : 0;
  return { gauge, warps: Math.min(WARP_MAX, count(r.warps, 0)), seed: typeof r.seed === 'number' && Number.isFinite(r.seed) ? r.seed >>> 0 : riftSeed(0, classId), cravings, resting, running };
}

/**
 * Read a save of this version, putting right what a broken one could hold.
 * Returns null if it cannot be used, and for a save from before
 * `OLDEST_SAVE` (`isRetired` says which), whose game is gone.
 */
export function migrateSave(raw: unknown): Save | null {
  const save = raw as Omit<Save, 'version'> & { version: number };
  if (!save || typeof save !== 'object') return null;
  if (typeof save.version !== 'number' || save.version < OLDEST_SAVE || save.version > SAVE_VERSION || !Number.isInteger(save.version)) return null;
  if (!isObject(save.chars) || !isObject(save.towers)) return null;
  // Keep the climbers of the classes this code knows, each under its own class.
  const chars: Partial<Record<ClassId, Character>> = {};
  const beforeRift = save.version < RIFT_SINCE;
  for (const id of CLASS_IDS) {
    const c = (save.chars as Record<string, unknown>)[id];
    if (!isObject(c)) continue;
    // The later towers' bands grew: a rank is read as the old count before it is put right.
    if (save.version < LONG_BANDS_SINCE && isObject((c as Partial<Character>).ranks)) {
      const ranks = (c as Partial<Character>).ranks as Record<string, unknown>;
      for (const [line, rank] of Object.entries(ranks)) ranks[line] = longBandRank(count(rank, 0));
    }
    chars[id] = repairCharacter(c as Partial<Character>, id);
    // The rift arrives: every climber gets a rift of their own, and one who has played a warp ready (R16).
    if (beforeRift) {
      const played = chars[id].level > 1 || chars[id].xp > 0 || Object.keys(chars[id].mats).length > 0;
      chars[id].rift = newRift(riftSeed(typeof save.seed === 'number' ? save.seed : 0, id));
      chars[id].rift.warps = played ? Math.max(1, WARP_START) : WARP_START;
    }
    // The rift craves only what is spare now: what it craved before is forgotten, and it names new cravings when next looked at.
    if (save.version < SPARE_SINCE) chars[id].rift.cravings = [];
  }
  save.chars = chars as Record<ClassId, Character>;
  for (const c of Object.values(save.chars)) {
    c.level = Math.min(LEVEL_CAP, c.level);
    // More points than the level gives (a broken save) go back to be placed again.
    if (unspentPoints(c) < 0) for (const p of POINT_IDS) c.points[p] = 0;
    c.skills = tidySkills(c.classId, Array.isArray(c.skills) ? c.skills : []);
    // Never fewer trainings than the points that are spent.
    c.trained = Math.max(c.trained, skillPointsSpent(c));
  }
  if (typeof save.autoClimb !== 'boolean') save.autoClimb = true;
  if (!Number.isFinite(save.gold) || save.gold < 0) save.gold = 0;
  // A class added since the save was made starts with a new climber.
  for (const id of CLASS_IDS) save.chars[id] ??= newCharacter(id);
  for (const id of STAGES) {
    const t = save.towers[id] as Partial<TowerProgress> | undefined;
    save.towers[id] = isObject(t) ? { best: count(t.best, 0), cleared: t.cleared === true, lastDeath: isObject(t.lastDeath) ? t.lastDeath : null } : { best: 0, cleared: false, lastDeath: null };
    // The summit keeps the attempts on the final boss and the best of them.
    if (id === SUMMIT.id && isObject(t) && count(t.attempts, 0) > 0) {
      const share = typeof t.share === 'number' && Number.isFinite(t.share) ? Math.min(1, Math.max(0, t.share)) : 0;
      Object.assign(save.towers[id], { attempts: count(t.attempts, 0), share, phase: Math.min(FINAL_PHASES.length, count(t.phase, 1)) });
    }
  }
  // The hunt is chosen tower by tower, and only in towers that are cleared.
  const hunt = Object.fromEntries(TOWER_ORDER.filter((id) => isObject(save.hunt) && save.hunt[id] === true && save.towers[id].cleared).map((id) => [id, true]));
  if (Object.keys(hunt).length) save.hunt = hunt;
  else delete save.hunt;
  // Nobody stands at the summit: an attempt starts from a tower and ends back at it.
  if (!TOWER_ORDER.includes(save.towerId)) save.towerId = TOWER_ORDER[0];
  if (save.classId !== null && !CLASSES[save.classId]) save.classId = null;
  // Speed is earned since the rift: 2x and 4x only while the climber's warp runs.
  const c = save.classId ? save.chars[save.classId] : null;
  if (![1, 2, 4].includes(save.speed) || beforeRift || !c || c.rift.running === null) save.speed = 1;
  save.climbs = Array.isArray(save.climbs) ? save.climbs.filter(isClimbRecord) : [];
  save.version = SAVE_VERSION;
  return save as Save;
}

/** Whether a save's text is from before `OLDEST_SAVE`: a game that is gone, kept only as a backup. */
export function isRetired(raw: unknown): boolean {
  const version = (raw as { version?: unknown } | null)?.version;
  return typeof version === 'number' && version >= 1 && version < OLDEST_SAVE;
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

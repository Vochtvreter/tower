/** Saves: a new one, reading a stored one (putting right what a broken one holds), and the climb history kept in it. */

import { CLASSES, CLASS_IDS, CLASS_SKILLS, CRAVINGS, FINAL_PHASES, GEAR_LINES, LEVEL_CAP, MERCHANT_AWAY_MINUTES, MOON_LEVEL_CAP, MAT_NAME, PERKS, PERK_IDS, SKILL_MAX_RANK, STAGES, SUMMIT, isSummit, TIER_CHEST, TOWERS, TOWER_MATS, TOWER_ORDER, canResumeRoom, TROPHIES, PLAN_FREE_STEPS, PLAN_GOLD, PLAN_MAX_STEPS, PLAN_XP, WARP_GAIN, WARP_MAX, WARP_START, xpWorth } from './data';
import type {
  Character,
  ClassId,
  ClimbRecord,
  Craving,
  Deeds,
  Game,
  Merchant,
  MerchantOffer,
  Piece,
  Plan,
  Save,
  TowerProgress,
  TradeSide,
  PointId,
  Underway,
} from './types';
import { OFFER_KINDS, PIECES, POINT_IDS } from './types';
import { skillPointsSpent, tidySkills } from './skills';
import { newCharacter, newRift, riftSeed, unspentPoints, levelCap, moonRisen } from './character';
import { bandStart, maxRank, towerGives } from './gear';
import { GOLD, trophyOf } from './rift';
import { givePenta, repairPenta } from './pentagram';
import { repairAlchemy } from './alchemy';

/**
 * The save format this code writes. Raise it (and `Save['version']`) with every migration.
 * 13: reforges became tiers. 14: wisdom and luck points (a climber without them has none).
 * 15: the rift (speed is earned with warps; `RIFT_SINCE`).
 * 16: the rift craves only what is spare and rests after a craving (`SPARE_SINCE`).
 * 17: the later towers' bands have more ranks (`LONG_BANDS_SINCE`).
 * 18: the Hunt (perks and trophies on the climber) and the summit's record (attempts on the final boss).
 * 19: progress is each climber's own (gold, towers, where it stands, its hunts and its firsts), and the save keeps who cleared what (`OWN_SINCE`).
 * 20: the Pentagram starts empty (`EMPTY_BOARD_SINCE`).
 * 21: climbs loop by themselves, and the save's `autoClimb` switch is gone.
 * 22: chests hold more than gold, and a piece's tier takes what only its tower's chests hold (`CHEST_SINCE`).
 * 23: experience is counted smaller (`SMALL_XP_SINCE`). 24: so is gold (`SMALL_GOLD_SINCE`).
 * 25: it may hold a climber who had to be found (`found`), whom a page from before him would drop: such a page leaves it alone now. Nothing to migrate.
 */
export const SAVE_VERSION = 25;
/**
 * The version from which a piece's tier takes a few of what only its tower's chests hold (docs/specs/chests.md,
 * C6). An older save's climber is given what the tiers of every tower it has cleared still take, so no piece that
 * could be raised before waits on a chest now.
 */
export const CHEST_SINCE = 22;
/** Experience was shrunk at this version (docs/specs/retune.md): what an older save holds is turned into the new experience at its climber's level (`xpWorth`), so it buys the same share of the next level. */
export const SMALL_XP_SINCE = 23;
/** Gold was shrunk at this version (docs/specs/retune.md, T4): what an older save holds is turned into the new gold at its climber's frontier (`goldShrink`). */
export const SMALL_GOLD_SINCE = 24;
/**
 * What a piece of the old gold is worth in each tower, in `TOWER_ORDER` (measured: the gold the bot's journeys
 * earned in each tower as it was and as it is now), and during the Hunt. The gear bands' gold (`BAND_GOLD`) was
 * shrunk by the same figures, so a purse keeps the same share of its tower's band.
 */
export const GOLD_SHRINK = [0.401, 0.16, 0.0769, 0.053, 0.0374, 0.0279, 0.0214, 0.016, 0.0112, 0.00813];
export const GOLD_SHRINK_HUNT = 0.0334;
/** What the old gold of a climber is worth: by the newest tower it has entered or opened, or the Hunt's between the sets. */
export function goldShrink(c: Pick<Character, 'towers'>): number {
  let at = 0;
  TOWER_ORDER.forEach((id, i) => {
    if ((c.towers[id]?.best ?? 0) > 0 || (i > 0 && c.towers[TOWER_ORDER[i - 1]]?.cleared && TOWERS[id].requires === TOWER_ORDER[i - 1])) at = i;
  });
  const needle = SUMMIT.requires ?? '';
  if (at === TOWER_ORDER.indexOf(needle) && c.towers[needle]?.cleared) return GOLD_SHRINK_HUNT;
  return GOLD_SHRINK[Math.min(at, GOLD_SHRINK.length - 1)];
}
/**
 * The version from which gold, towers and the rest of the progress are each
 * climber's own (docs/specs/character-progress.md). An older save held them
 * once for all its climbers: `shareOut` gives each what its own things show
 * it earned, and the rest to the climber being played.
 */
export const OWN_SINCE = 19;
/** The save version that brought the rift: an older save comes back at 1x with a warp ready for every climber who has played, and the player is told once. */
export const RIFT_SINCE = 15;
/** The version from which the Pentagram starts empty: an older save's board, given full, starts over. */
export const EMPTY_BOARD_SINCE = 20;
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
 * Raise it past 25 only with `found` carried over from the retired save: who the
 * player has found is theirs for good (docs/specs/clown.md, C3).
 */
export const OLDEST_SAVE = 12;

export function newSave(seed = 12345): Save {
  const save: Save = {
    version: SAVE_VERSION,
    classId: null,
    chars: {} as Record<ClassId, Character>,
    cleared: {},
    runCount: 0,
    speed: 1,
    seed: seed >>> 0,
    climbs: [],
  };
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

/** Whether a saved value is a finite number, nothing or more. */
function isAmount(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x) && x >= 0;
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
  c.dry = Object.fromEntries(Object.entries(isObject(c.dry) ? c.dry : {}).filter(([, n]) => typeof n === 'number' && Number.isFinite(n) && n > 0));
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
  if (typeof o.id !== 'string' || (!MAT_NAME[o.id] && o.id !== GOLD && !trophyOf(o.id))) return null;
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

/** A climber's progress in every stage as saved, put right: whole floors, and the summit's attempts on the final boss and the best of them. */
function repairTowers(raw: unknown): Record<string, TowerProgress> {
  const towers = (isObject(raw) ? raw : {}) as Record<string, Partial<TowerProgress> | undefined>;
  const out: Record<string, TowerProgress> = {};
  for (const id of STAGES) {
    const t = towers[id];
    out[id] = isObject(t) ? { best: count(t.best, 0), cleared: t.cleared === true, lastDeath: isObject(t.lastDeath) ? { ...t.lastDeath } : null } : { best: 0, cleared: false, lastDeath: null };
    if (isSummit(id) && isObject(t) && count(t.attempts, 0) > 0) {
      const share = typeof t.share === 'number' && Number.isFinite(t.share) ? Math.min(1, Math.max(0, t.share)) : 0;
      Object.assign(out[id], { attempts: count(t.attempts, 0), share, phase: Math.min(FINAL_PHASES.length, count(t.phase, 1)) });
    }
  }
  return out;
}

/** Put right what a climber holds of its own progress: its gold, its towers, where it stands, its hunts and its firsts. */
function repairProgress(c: Character) {
  c.gold = typeof c.gold === 'number' && Number.isFinite(c.gold) && c.gold > 0 ? c.gold : 0;
  c.towers = repairTowers(c.towers);
  // The level cap rises with the Blood Moon: a climber past the cap it has now comes back to it.
  if (c.level > levelCap(c)) {
    c.level = levelCap(c);
    if (unspentPoints(c) < 0) for (const p of POINT_IDS) c.points[p] = 0;
  }
  if (c.onward !== true) delete c.onward;
  // Nobody stands at the summit: an attempt starts from a tower and ends back at it.
  // Nor at a tower that is not open to it.
  const need = TOWER_ORDER.includes(c.towerId) ? TOWERS[c.towerId].requires : '';
  if (need === '' || (need && !c.towers[need]?.cleared)) c.towerId = TOWER_ORDER[0];
  // The hunt is chosen tower by tower, and only in towers the climber has cleared.
  const hunt = Object.fromEntries(TOWER_ORDER.filter((id) => isObject(c.hunt) && c.hunt[id] === true && c.towers[id].cleared).map((id) => [id, true]));
  if (Object.keys(hunt).length) c.hunt = hunt;
  else delete c.hunt;
  const firsts = Array.isArray(c.firsts) ? [...new Set(c.firsts.filter((f) => typeof f === 'string'))] : [];
  // A climber that has beaten the final boss has seen the moon rise: a save without the first (made before it was
  // kept, or by a script) must not play the rising again at the next win (playtest Blood Moon round 1).
  if (moonRisen(c) && !firsts.includes('final')) firsts.push('final');
  if (firsts.length) c.firsts = firsts;
  else delete c.firsts;
  if (typeof c.newClear !== 'string' || !c.towers[c.newClear]?.cleared) delete c.newClear;
  repairAlchemy(c);
  repairDeeds(c);
  repairPlan(c);
  repairMerchant(c);
  if (c.climbed !== undefined && !isAmount(c.climbed)) delete c.climbed;
  if (c.moonFrom !== undefined && !isAmount(c.moonFrom)) delete c.moonFrom;
  // Nor does the clear under the summit wait to be seen once the summit has fallen: it said the summit waits.
  if (moonRisen(c) && c.newClear === SUMMIT.requires) delete c.newClear;
}

/** A farming plan as saved, put right: steps of towers or things that no longer exist go, counts stay sane. */
function repairPlan(c: Character) {
  const p = c.plan as Plan | undefined;
  if (p === undefined) return;
  if (!isObject(p)) {
    delete c.plan;
    return;
  }
  const slots = Math.min(PLAN_MAX_STEPS, Math.max(PLAN_FREE_STEPS, Math.round(Number(p.slots)) || PLAN_FREE_STEPS));
  const steps = (Array.isArray(p.steps) ? p.steps : [])
    .filter((s) => isObject(s) && typeof s.what === 'string' && typeof s.tower === 'string' && Number(s.n) >= 1 && (s.what === PLAN_GOLD || s.what === PLAN_XP || towerGives(s.tower).includes(s.what)) && towerGives(s.tower).length > 0)
    .slice(0, slots)
    .map((s) => ({ id: Math.max(1, Math.round(Number(s.id)) || 1), what: s.what, n: Math.round(Number(s.n)), got: Math.max(0, Math.min(Math.round(Number(s.n)), Number(s.got) || 0)), tower: s.tower }));
  c.plan = { steps, slots, on: p.on !== false, next: Math.max(Math.round(Number(p.next)) || 1, ...steps.map((s) => s.id + 1)), ...(Number(p.finished) > 0 ? { finished: Math.round(Number(p.finished)) } : {}) };
}

/** The merchant as saved, put right: offers of things there are, prices and times that are numbers. One whose stall or prices cannot be read goes, and he comes anew (`tickMerchant`). */
function repairMerchant(c: Character) {
  const m = c.merchant as Partial<Merchant> | undefined;
  if (m === undefined) return;
  if (!isObject(m) || !isObject(m.glut) || !Array.isArray(m.offers) || !isAmount(m.seed)) {
    delete c.merchant;
    return;
  }
  const isSides = (raw: unknown, least: number): raw is TradeSide[] =>
    Array.isArray(raw) && raw.length >= least && raw.every((s) => isObject(s) && typeof s.mat === 'string' && (s.mat === GOLD || !!MAT_NAME[s.mat]) && isAmount(s.n));
  // He buys for gold and sells for gold: that side is worked out from the price as it stands, so it is saved empty until the offer is sold out.
  const isOffer = (o: MerchantOffer) =>
    isObject(o) && isAmount(o.id) && OFFER_KINDS.includes(o.kind) && typeof o.mat === 'string' && !!MAT_NAME[o.mat] && isAmount(o.mood) && isAmount(o.left) && isSides(o.give, o.kind === 'sells' ? 0 : 1) && isSides(o.get, o.kind === 'buys' ? 0 : 1);
  c.merchant = {
    seed: m.seed! >>> 0,
    away: isAmount(m.away) ? Math.min(MERCHANT_AWAY_MINUTES * 60, m.away!) : 0,
    offers: m.offers.filter(isOffer),
    glut: Object.fromEntries(Object.entries(m.glut).filter(([mat, x]) => !!MAT_NAME[mat] && isAmount(x) && x > 0)),
    visits: count(m.visits, 0),
  };
}

/** A climber's deeds as saved, put right: every counter a number, and a first clear only of a stage it has cleared. */
function repairDeeds(c: Character) {
  if (c.deeds === undefined) return;
  if (!isObject(c.deeds)) {
    delete c.deeds;
    return;
  }
  const raw = c.deeds as unknown as Record<string, unknown>;
  const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
  const fellTo = Object.fromEntries(Object.entries(isObject(raw.fellTo) ? raw.fellTo : {}).filter(([, n]) => count(n) > 0)) as Record<string, number>;
  const at: Deeds['at'] = {};
  for (const [stage, v] of Object.entries(isObject(raw.at) ? raw.at : {})) {
    if (c.towers[stage]?.cleared && Array.isArray(v) && v.length === 2) at[stage] = [count(v[0]), count(v[1])];
  }
  c.deeds = { since: count(raw.since), climbs: count(raw.climbs), falls: count(raw.falls), kills: count(raw.kills), bosses: count(raw.bosses), gold: count(raw.gold), chests: count(raw.chests), hit: count(raw.hit), fellTo, at };
}

/** A climber from before `CHEST_SINCE`: for each tower it has cleared, the chest material the tiers its pieces have not taken there still cost. */
function giveChestMats(c: Character) {
  TOWER_ORDER.forEach((t, i) => {
    if (!c.towers[t]?.cleared) return;
    const owed = PIECES.filter((p) => (c.tiers[p] ?? 0) <= i).length * Math.max(0, Math.round(TIER_CHEST));
    const mat = TOWER_MATS[t].chest;
    if (owed > (c.mats[mat] ?? 0)) c.mats[mat] = owed;
  });
}

/** How far a climber's own things show it came, as places in `TOWER_ORDER` (-1 for none): the last tower it cleared and the last it entered. */
function earned(c: Character, mine: ClimbRecord[]): { top: number; far: number } {
  let top = -1;
  let far = -1;
  TOWER_ORDER.forEach((t, i) => {
    const mats = TOWER_MATS[t];
    // Entered: it carries something that drops there, climbed there, or bought a rank of the tower's band (which opens with the tower).
    if (Object.values(mats).some((m) => (c.mats[m] ?? 0) > 0) || mine.some((r) => r.towerId === t) || Object.values(c.ranks).some((r) => r > bandStart(i + 1))) far = i;
    // Cleared: it carries the boss's drop, a climb of its own cleared it, or a piece wears the tier that drop buys.
    if ((c.mats[mats.boss] ?? 0) > 0 || mine.some((r) => r.towerId === t && r.outcome === 'cleared') || PIECES.some((p) => c.tiers[p] > i)) top = i;
  });
  // A tower is entered only once the one before it is cleared.
  return { top: Math.max(top, far - 1), far: Math.max(far, top) };
}

/**
 * Share out what a save from before `OWN_SINCE` held once for all its
 * climbers (the owner's call, 2026-12-10: each keeps what it earned itself).
 * The old save does not say who cleared what, but a climber's own things
 * nearly do (`earned`): its materials, gear and climbs. Each climber gets
 * the towers those show, never more than the save held. What nobody's things
 * account for goes to the climber being played, with the gold, the summit's
 * record, the hunts and the firsts, so nothing the player could see is lost.
 */
function shareOut(chars: Record<ClassId, Character>, climbs: ClimbRecord[], playing: ClassId | null, old: { gold?: unknown; towerId?: unknown; towers?: unknown; hunt?: unknown; firsts?: unknown }) {
  const held = repairTowers(old.towers);
  // With no class chosen, the climber furthest along stands in for the one being played.
  const main = playing && chars[playing] ? chars[playing] : CLASS_IDS.map((id) => chars[id]).reduce((a, b) => (b.level > a.level ? b : a));
  for (const id of CLASS_IDS) {
    const c = chars[id];
    const mine = climbs.filter((r) => r.classId === id);
    const { top, far } = earned(c, mine);
    c.gold = 0;
    c.towers = repairTowers(null);
    TOWER_ORDER.forEach((t, i) => {
      if (i > far || held[t].best === 0) return;
      const cleared = i <= top && held[t].cleared;
      const reached = Math.max(1, ...mine.filter((r) => r.towerId === t).map((r) => count(r.floor, 1)));
      // A tower it went on past, it knew as well as the save did; the one it stopped in, as far as its own climbs show.
      c.towers[t] = { best: cleared || i < far ? held[t].best : Math.min(held[t].best, reached), cleared, lastDeath: null };
    });
    // It stands at the tower of its last climb, if that tower is still open to it.
    const last = mine.length ? TOWER_ORDER.indexOf(mine[mine.length - 1].towerId) : 0;
    c.towerId = TOWER_ORDER[last > 0 && c.towers[TOWER_ORDER[last - 1]].cleared ? last : 0];
    delete c.hunt;
    delete c.firsts;
  }
  for (const t of STAGES) {
    const mine = main.towers[t];
    const others = CLASS_IDS.map((id) => chars[id]).filter((c) => c !== main);
    if (held[t].cleared && !others.some((c) => c.towers[t].cleared)) mine.cleared = true;
    if (mine.cleared || !others.some((c) => c.towers[t].best >= held[t].best)) mine.best = Math.max(mine.best, held[t].best);
    mine.lastDeath = held[t].lastDeath;
  }
  main.towers[SUMMIT.id] = held[SUMMIT.id];
  main.gold = old.gold as number;
  main.towerId = old.towerId as string;
  if (isObject(old.hunt)) main.hunt = { ...(old.hunt as Record<string, boolean>) };
  if (Array.isArray(old.firsts)) main.firsts = [...old.firsts];
}

/* ------------------------------------------------------------------ */
/* The account record                                                  */
/* ------------------------------------------------------------------ */

/**
 * The classes whose climber has cleared a stage (a tower, or the summit for
 * the final boss): the one thing the game counts across climbers. Unlocks
 * that need several climbers ask here, so the rule has one owner.
 */
export function clearedBy(save: Save, stage: string): readonly ClassId[] {
  return save.cleared[stage] ?? [];
}

/** Note that a class's climber has cleared a stage. Nothing is ever taken out of the record. */
export function noteCleared(save: Save, stage: string, classId: ClassId) {
  const by = save.cleared[stage] ?? [];
  if (!by.includes(classId)) save.cleared = { ...save.cleared, [stage]: [...by, classId] };
}

/** The record as saved, put right, with every clear the climbers themselves hold. */
function repairCleared(raw: unknown, chars: Record<ClassId, Character>): Save['cleared'] {
  const old = (isObject(raw) ? raw : {}) as Record<string, unknown>;
  const out: Save['cleared'] = {};
  for (const stage of STAGES) {
    const was = Array.isArray(old[stage]) ? (old[stage] as unknown[]) : [];
    const by = CLASS_IDS.filter((id) => was.includes(id) || chars[id].towers[stage].cleared);
    // In the order they were noted, then any the record had missed.
    const kept = was.filter((id): id is ClassId => by.includes(id as ClassId));
    const all = [...new Set([...kept, ...by])];
    if (all.length) out[stage] = all;
  }
  return out;
}

/** Whether the player has found a secret class (`findClass`). */
export function isFound(save: Pick<Save, 'found'>, classId: ClassId): boolean {
  return Array.isArray(save.found) && save.found.includes(classId);
}

/**
 * The secret classes found, as saved, put right: with any whose climber has been played, so that a damaged save never
 * locks the player out of a climber of theirs. Undefined for none.
 */
function repairFound(save: Pick<Save, 'classId' | 'chars' | 'climbs' | 'found'>): ClassId[] | undefined {
  const played = (id: ClassId) => save.classId === id || save.chars[id].level > 1 || save.chars[id].xp > 0 || save.climbs.some((r) => r.classId === id);
  const found = CLASS_IDS.filter((id) => CLASSES[id].joins === 'found' && (isFound(save, id) || played(id)));
  return found.length ? found : undefined;
}

/**
 * Read a save of this version, putting right what a broken one could hold.
 * Returns null if it cannot be used, and for a save from before
 * `OLDEST_SAVE` (`isRetired` says which), whose game is gone.
 */
export function migrateSave(raw: unknown): Save | null {
  /** What a save from before `OWN_SINCE` held once for all its climbers. */
  type Shared = { gold?: unknown; towerId?: unknown; towers?: unknown; hunt?: unknown; firsts?: unknown };
  const save = raw as Omit<Save, 'version'> & { version: number } & Shared;
  if (!save || typeof save !== 'object') return null;
  if (typeof save.version !== 'number' || save.version < OLDEST_SAVE || save.version > SAVE_VERSION || !Number.isInteger(save.version)) return null;
  const shared = save.version < OWN_SINCE;
  if (!isObject(save.chars) || (shared && !isObject(save.towers))) return null;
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
    c.level = Math.min(Math.max(LEVEL_CAP, MOON_LEVEL_CAP), c.level);
    // More points than the level gives (a broken save) go back to be placed again.
    if (unspentPoints(c) < 0) for (const p of POINT_IDS) c.points[p] = 0;
    c.skills = tidySkills(c.classId, Array.isArray(c.skills) ? c.skills : []);
    // Never fewer trainings than the points that are spent.
    c.trained = Math.max(c.trained, skillPointsSpent(c));
  }
  // Climbs loop by themselves since version 21: the switch for it is gone from the save.
  delete (save as { autoClimb?: boolean }).autoClimb;
  const underway = repairUnderway(save.underway);
  if (underway) save.underway = underway;
  else delete save.underway;
  // A class added since the save was made starts with a new climber.
  for (const id of CLASS_IDS) save.chars[id] ??= newCharacter(id);
  save.climbs = Array.isArray(save.climbs) ? save.climbs.filter(isClimbRecord) : [];
  save.runCount = count(save.runCount, 0);
  // Experience is counted smaller since `SMALL_XP_SINCE`: the bank, the climbs remembered and the climb underway are turned into it.
  if (save.version < SMALL_XP_SINCE) {
    for (const c of Object.values(save.chars)) c.xp = Math.round(c.xp * xpWorth(c.level));
    for (const r of save.climbs) r.xp = Math.round(r.xp * xpWorth(r.level));
    if (save.underway) save.underway.xp = Math.round(save.underway.xp * xpWorth(save.underway.level));
  }
  // Gold is counted smaller since `SMALL_GOLD_SINCE`: the purse by the climber's frontier, a climb's by its tower.
  const smallGold = save.version < SMALL_GOLD_SINCE;
  if (smallGold) {
    const inTower = (id: string) => GOLD_SHRINK[Math.max(0, Math.min(TOWER_ORDER.indexOf(id), GOLD_SHRINK.length - 1))];
    for (const r of save.climbs) r.gold = Math.round(r.gold * inTower(r.towerId));
    if (save.underway) save.underway.gold = Math.round(save.underway.gold * inTower(save.underway.towerId));
  }
  if (shared) {
    shareOut(save.chars, save.climbs, save.classId, save);
    for (const key of ['gold', 'towerId', 'towers', 'hunt', 'firsts'] as const) delete save[key];
  }
  for (const c of Object.values(save.chars)) {
    repairProgress(c);
    // The purse, once the climber's towers are its own (`shareOut`, `repairProgress`); the rift asks for gold anew.
    if (smallGold) {
      c.gold = Math.round(c.gold * goldShrink(c));
      c.rift.cravings = c.rift.cravings.filter((k) => k.id !== 'gold');
    }
    // The Pentagram: mended, and given to a climber already under the Blood Moon (a save from before it was built).
    // A board from before boards started empty was given full: it is taken back, with its pouch, dust and pacts (the owner's call).
    if (save.version < EMPTY_BOARD_SINCE) delete c.penta;
    if (save.version < CHEST_SINCE) giveChestMats(c);
    repairPenta(c);
    givePenta(c, save.seed);
  }
  save.cleared = repairCleared(save.cleared, save.chars);
  if (save.classId !== null && !CLASSES[save.classId]) save.classId = null;
  const found = repairFound(save);
  if (found) save.found = found;
  else delete save.found;
  // Speed is earned since the rift: 2x and 4x only while the climber's warp runs.
  const c = save.classId ? save.chars[save.classId] : null;
  if (![1, 2, 4].includes(save.speed) || beforeRift || !c || c.rift.running === null) save.speed = 1;
  save.version = SAVE_VERSION;
  return save as Save;
}

/** The note of a climb underway as the game closed, if it is whole: plain counts in a tower this code knows. */
function repairUnderway(raw: unknown): Underway | undefined {
  if (!isObject(raw)) return undefined;
  const u = raw as Partial<Underway>;
  const nums = [u.n, u.depth, u.beatenBefore, u.level, u.time, u.kills, u.xp, u.gold];
  if (!canResumeRoom(u.towerId, u.floor, u.room) || !nums.every((x) => typeof x === 'number' && Number.isFinite(x) && x >= 0)) return undefined;
  if (u.outcome !== 'fell' && u.outcome !== 'retreated' && u.outcome !== 'cleared') return undefined;
  const counts = (o: unknown) => Object.fromEntries(Object.entries(isObject(o) ? (o as Record<string, unknown>) : {}).map(([k, v]): [string, number] => [k, count(v, 0)]).filter(([, v]) => v > 0));
  const hit = isObject(u.lastHit) && typeof u.lastHit.enemy === 'string' ? { enemy: u.lastHit.enemy, enemyType: String(u.lastHit.enemyType ?? ''), damage: count(u.lastHit.damage, 0), blocked: count(u.lastHit.blocked, 0) } : null;
  return { ...(u as Underway), mats: counts(u.mats), trophies: counts(u.trophies), lastHit: hit };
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

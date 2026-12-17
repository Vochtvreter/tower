/**
 * Gear: what the three pieces give at their ranks and tiers, their looks,
 * what ranks and tiers cost, what monsters drop, and buying.
 */

import {
  ASCEND_BAND,
  ASCEND_RANKS,
  ASCEND_STEP,
  BAND_GOLD,
  BAND_RANKS,
  BAND_RISE,
  BAND_SHARE,
  BAND_SIZE,
  BAND_SIZE_SOFT,
  CAP_RARES,
  DROPS,
  DROP_BOTTOM,
  DROP_COMMON,
  DROP_TOP,
  ELITE_COMMONS,
  ELITE_RARE,
  CLASSES,
  GEAR_LINES,
  MAT_NAME,
  MAT_YIELD,
  FIRST_RANKS,
  RARE_EVERY,
  TIER_BONUS,
  TIER_BOSS, TIER_CHEST,
  TIER_SCALE,
  TIER_SCALE_SOFT,
  TOWERS,
  TOWER_MATS,
  TWINS,
  MOON_TIERS,
  TOWER_ORDER,
  TOWER_SETS,
  UP_PAY,
  UP_PAY_RANKS,
  TRADE_AWAY_MINUTES,
  TRADE_FEE,
  TRADE_VISIT,
  trainCost,
  tuningChanges,
} from './data';
import type { EnemyType, LineDef, MatKind } from './data';
import type { BonusStat, Character, ClassId, EffectId, Effects, Game, GearStats, Piece, Run } from './types';
import { BONUS_STATS, PIECES } from './types';
import { rand } from './random';
import { boonOf, hero } from './character';
import { potionPowers } from './alchemy';
import { keep } from './away';

/** Bands of ranks: one per tower. */
const BANDS = TOWER_ORDER.length;
/** Stats that multiply everything else: they grow on the gentler scale. */
const SOFT = new Set<BonusStat>(['speed', 'crit']);

export function noEffects(): Effects {
  return { spellPower: 0, haste: 0, wardBoost: 0 };
}

function roundStat(stat: BonusStat, value: number): number {
  if (stat === 'speed') return Math.round(value * 100) / 100;
  // Power and armor start small enough on gear that a whole number would hide an upgrade, and a rank of crit is under a whole percent in the long bands.
  if (stat === 'regen' || stat === 'power' || stat === 'armor' || stat === 'crit') return Math.round(value * 10) / 10;
  return Math.round(value);
}

/* ------------------------------------------------------------------ */
/* Ranks                                                               */
/* ------------------------------------------------------------------ */

/** How many ranks a line has in band `k` (from 1). */
export function bandRanks(k: number): number {
  return BAND_RANKS[Math.min(BANDS, Math.max(1, k)) - 1];
}

/**
 * Whether band `k` is the last of a set of towers (the Needle's, the Blood Needle's; `TOWER_SETS`). A stretch of
 * `ASCEND_RANKS` ranks comes after it, paid in its materials.
 */
function endsSet(k: number): boolean {
  return TOWER_SETS.some((s) => s.towers.at(-1) === TOWER_ORDER[k - 1]);
}

/** The ranks past band `k` before the next band starts: the stretch after the last band of a set, else none. */
function stretchAfter(k: number): number {
  return endsSet(k) ? ASCEND_RANKS : 0;
}

/** Each band's last rank, the stretch after it left out (`top`), and the last rank before it (`start`), worked out once per tuning. */
let ladder: { at: number; top: number[]; start: number[]; end: number[] } = { at: -1, top: [], start: [], end: [] };
function ladderOf(): { top: number[]; start: number[]; end: number[] } {
  if (ladder.at === tuningChanges() && ladder.top.length === BANDS + 1) return ladder;
  const top = [0];
  const start = [0];
  const end = [0];
  for (let k = 1; k <= BANDS; k++) {
    start.push(k === 1 ? 0 : end[k - 1]);
    top.push(start[k] + bandRanks(k));
    end.push(top[k] + stretchAfter(k));
  }
  ladder = { at: tuningChanges(), top, start, end };
  return ladder;
}

/** The last rank of band `k` (from 1), the stretch after it left out: 0 for the band before the first. */
export function bandTop(k: number): number {
  return ladderOf().top[Math.max(0, Math.min(BANDS, k))];
}

/** The last rank before band `k` (from 1): the top of the band before it, or of the stretch after it. */
export function bandStart(k: number): number {
  return k <= 1 ? 0 : k > BANDS ? bandEnd(BANDS) : ladderOf().start[k];
}

/** The last rank paid in band `k`'s materials: its top, or the end of the stretch after it. */
function bandEnd(k: number): number {
  return ladderOf().end[Math.max(0, Math.min(BANDS, k))];
}

/** The highest rank a line can reach: every band, then the ranks past the last. */
export function maxRank(): number {
  return bandEnd(BANDS);
}

/**
 * The share of band `k`'s ranks (from 1) a climber owns, over every line. The
 * balance report reads it for the band after a tower as the bot leaves it:
 * a tier must not let the next band be bought before its tower is climbed.
 */
export function bandOwned(c: Pick<Character, 'classId' | 'ranks'>, k: number): number {
  const lines = GEAR_LINES[c.classId];
  const have = lines.reduce((n, l) => n + Math.max(0, Math.min(bandRanks(k), (c.ranks[l.id] ?? 0) - bandStart(k))), 0);
  return have / (lines.length * bandRanks(k));
}

/** The band a rank belongs to, from 1: the tower whose materials pay for it. The ranks past the last band of a set belong to it. */
export function bandOf(rank: number): number {
  const { end } = ladderOf();
  for (let k = 1; k < BANDS; k++) if (rank <= end[k]) return k;
  return BANDS;
}

/** Whether a rank is past the last band of a set, in the stretch of small ranks after it. */
export function pastBand(rank: number): boolean {
  return rank > bandTop(bandOf(rank));
}

/**
 * The stretch of ranks a rank is in: its band's, or past the last band of a
 * set its `ASCEND_BAND` ranks. `from` is the last rank before it and `to` its
 * last rank, the capstone.
 */
export function stretchOf(rank: number): { from: number; to: number } {
  const k = bandOf(Math.max(1, rank));
  const top = bandTop(k);
  if (rank > top) {
    const from = top + Math.floor((rank - top - 1) / ASCEND_BAND) * ASCEND_BAND;
    return { from, to: from + ASCEND_BAND };
  }
  return { from: bandStart(k), to: top };
}

/**
 * How big a line is at a rank, as a multiple of its first-band size: nothing
 * at rank 0, the band's top at its last rank, and `ASCEND_STEP` more for each
 * rank past the last band of a set. The first band rises in even steps from nothing,
 * each rank a fifth of its top (rank 1 was 43% of the top for a quarter of
 * the price, and rank 2 read as a rip-off: playtest round 2); every later
 * band grows by the same factor each rank from where the one before ended.
 */
export function scaleAt(classId: ClassId, rank: number, soft: boolean): number {
  if (rank <= 0) return 0;
  const k = bandOf(rank);
  const top = bandTop(k);
  if (rank > top) return scaleAt(classId, top, soft) * Math.pow(1 + ASCEND_STEP, rank - top);
  const tiers = soft ? TIER_SCALE_SOFT : TIER_SCALE;
  // Per-class band sizes apply to the big stats only: speed, crit and the skill lines keep one rising curve.
  const size = (b: number) => (soft ? BAND_SIZE_SOFT : BAND_SIZE[classId][b - 1]);
  const end = (b: number) => size(b) * tiers[b - 1];
  const into = (rank - bandStart(k)) / bandRanks(k);
  if (k === 1) return end(1) * into;
  const from = end(k - 1) * Math.pow(1 + ASCEND_STEP, stretchAfter(k - 1));
  return from * Math.pow(end(k) / from, into);
}

export function lineOf(classId: ClassId, lineId: string): LineDef | undefined {
  return GEAR_LINES[classId].find((l) => l.id === lineId);
}

/* ------------------------------------------------------------------ */
/* Tiers                                                               */
/* ------------------------------------------------------------------ */

/** The tier a piece is at: 0 for plain, one more for each tower's boss drops paid, up to one a tower. */
export function tierOf(c: Pick<Character, 'tiers'>, piece: Piece): number {
  return c.tiers[piece] ?? 0;
}

/** How much bigger a piece's lines are for its tiers. */
export function tierMult(c: Pick<Character, 'tiers'>, piece: Piece): number {
  return Math.pow(1 + TIER_BONUS, tierOf(c, piece));
}

/** The highest rank a piece's lines can reach at a tier: the top of the tier's band (a plain piece's is the first tower's), every rank at the last tier. */
export function rankCap(tier: number): number {
  return tier >= BANDS ? maxRank() : bandTop(tier + 1);
}

/** The highest rank a piece's lines can reach at the tier it is at. */
export function pieceCap(c: Pick<Character, 'tiers'>, piece: Piece): number {
  return rankCap(tierOf(c, piece));
}

/** What raising a piece to tier `tier` (from 1) costs: `TIER_BOSS` of that tower's boss drop. */
export function tierCost(tier: number): { mat: string; n: number } {
  return { mat: TOWER_MATS[TOWER_ORDER[Math.min(BANDS, tier) - 1]].boss, n: TIER_BOSS };
}

/** And what it takes of that tower's chest material beside the boss's drop (`TIER_CHEST`; a later tower's will do). */
export function tierChest(tier: number): { mat: string; n: number } {
  return { mat: TOWER_MATS[TOWER_ORDER[Math.min(BANDS, tier) - 1]].chest, n: Math.max(0, Math.round(TIER_CHEST)) };
}

/** Whether what the climber holds pays for a tier: its boss's drop and its chest material. */
export function tierPayable(c: Pick<Character, 'mats'>, tier: number): boolean {
  return canPay(c, tier, 'boss', 'later') >= tierCost(tier).n && canPay(c, tier, 'chest', 'later') >= tierChest(tier).n;
}

/** What a line gives at a rank, with the piece's tiers: its stat, or what it does for skills. */
export function lineAt(c: Pick<Character, 'classId' | 'tiers'>, line: LineDef, rank: number): { stats: GearStats; fx?: { id: EffectId; value: number } } {
  const mult = tierMult(c, line.piece);
  const stats: GearStats = {};
  for (const stat of BONUS_STATS) {
    const own = line.stats?.[stat];
    if (own !== undefined) stats[stat] = roundStat(stat, own * scaleAt(c.classId, rank, SOFT.has(stat)) * mult);
  }
  return { stats, ...(line.fx ? { fx: { id: line.fx.id, value: line.fx.value * scaleAt(c.classId, rank, true) * mult } } : {}) };
}

/* ------------------------------------------------------------------ */
/* Looks                                                               */
/* ------------------------------------------------------------------ */

/** How many tiers a piece has after its plain one: one a tower. */
export function tiersOf(): number {
  return BANDS;
}

/** How many looks a piece has after its plain one (its art: the last tier wears the last look). */
export function looksOf(classId: ClassId, piece: Piece): number {
  return CLASSES[classId].pieces[piece].looks.length;
}

/** The look a tier shows: its own, and the piece's last look past it. */
export function tierLook(classId: ClassId, piece: Piece, tier: number): number {
  return Math.max(0, Math.min(looksOf(classId, piece), tier));
}

/**
 * How far past Ascended a tier is: 1 for the Blood Moon's first tier (Moonlit) to 5 (Moonsworn), 0 before. Those
 * tiers wear the last look with the moon's touch, growing a step a tier (Blood Moon round 1: they looked like Ascended).
 */
export function moonTierOf(classId: ClassId, piece: Piece, tier: number): number {
  return Math.max(0, tier - looksOf(classId, piece) - 1);
}

/** The furthest past Ascended any of a climber's pieces is (`moonTierOf`). */
export function moonTiers(c: Pick<Character, 'classId' | 'tiers'>): number {
  return Math.max(...PIECES.map((p) => moonTierOf(c.classId, p, tierOf(c, p))));
}

/** The look a piece is at: its tier's (0 for plain). */
export function lookOf(c: Pick<Character, 'classId' | 'tiers'>, piece: Piece): number {
  return tierLook(c.classId, piece, tierOf(c, piece));
}

/**
 * What a piece shows, as one number for the art (`lookPart`, `climberLook`): its look, and past Ascended the last
 * look plus its moon tier (`moonTierOf`), so Moonlit is one past the last look and Moonsworn five. Every place that
 * draws the climber reads this, so the room, the portraits, the scenes and the Upgrades window agree.
 */
export function wornOf(c: Pick<Character, 'classId' | 'tiers'>, piece: Piece): number {
  return lookOf(c, piece) + moonTierOf(c.classId, piece, tierOf(c, piece));
}

/**
 * A tier's name: "Plain", then the piece's own words for its looks, then "Ascended" for the tier past the last
 * look, then the Blood Moon's tiers by their towers (`MOON_TIERS`).
 */
export function lookName(classId: ClassId, piece: Piece, tier: number): string {
  if (tier <= 0) return 'Plain';
  const looks = CLASSES[classId].pieces[piece].looks;
  if (tier <= looks.length) return looks[tier - 1];
  return tier === looks.length + 1 ? 'Ascended' : MOON_TIERS[Math.min(MOON_TIERS.length, tier - looks.length - 1) - 1];
}

/* ------------------------------------------------------------------ */
/* What the gear adds up to                                            */
/* ------------------------------------------------------------------ */

export interface GearTotals {
  stats: Record<BonusStat, number>;
  fx: Effects;
}

/** Everything the gear gives: its lines at their ranks, with the pieces' tiers. */
export function gearTotals(c: Character): GearTotals {
  const stats: Record<BonusStat, number> = { health: 0, armor: 0, power: 0, speed: 0, crit: 0, regen: 0 };
  const fx = noEffects();
  for (const line of GEAR_LINES[c.classId]) {
    const at = lineAt(c, line, c.ranks[line.id] ?? 0);
    for (const stat of BONUS_STATS) stats[stat] += at.stats[stat] ?? 0;
    if (at.fx) fx[at.fx.id] += at.fx.value;
  }
  return { stats, fx };
}

/* ------------------------------------------------------------------ */
/* Prices and paying                                                   */
/* ------------------------------------------------------------------ */

/** Whether a rank is a capstone: a line's last rank in a band (and every `ASCEND_BAND`th past the last band), which also takes the band's rare. */
export function isCapstone(rank: number): boolean {
  return rank > 0 && rank === stretchOf(rank).to;
}

/**
 * What share of its plain price a rank of the first band costs: its first ranks come cheap (`FIRST_RANKS`),
 * and the rest of the band pays for them, so the band costs what it would without.
 */
function firstBandShare(rise: number, ranks: number, into: number): number {
  const cheap = Math.min(FIRST_RANKS.length, ranks - 1);
  if (into <= cheap) return FIRST_RANKS[into - 1];
  let paid = 0;
  let rest = 0;
  for (let i = 1; i <= ranks; i++) {
    const plain = Math.pow(rise, i - 1);
    if (i <= cheap) paid += plain * (1 - FIRST_RANKS[i - 1]);
    else rest += plain;
  }
  return 1 + paid / rest;
}

/** The material, rares and gold a line's rank costs (ranks count from 1). `rare` is the band's rare and `rares` how many the rank takes (none but at a capstone). */
export function rankCost(classId: ClassId, line: LineDef, rank: number): RankCost {
  if (costs.at !== tuningChanges()) costs = { at: tuningChanges(), kept: new Map() };
  const key = `${classId}|${line.id}|${rank}`;
  let cost = costs.kept.get(key);
  if (!cost) costs.kept.set(key, (cost = Object.freeze(priceRank(classId, line, rank))));
  return cost;
}

type RankCost = { mat: string; n: number; gold: number; rare: string; rares: number };
/** Every rank's price asked for since the tuning last changed: the rift and meditation ask for the same ranks many times. */
let costs: { at: number; kept: Map<string, RankCost> } = { at: -1, kept: new Map() };

function priceRank(classId: ClassId, line: LineDef, rank: number): RankCost {
  const k = bandOf(rank);
  const mat = TOWER_MATS[TOWER_ORDER[k - 1]][line.role];
  // Lines that are paid in the same material share what the class gathers of it.
  // The band's prices rise evenly from its first rank to its last (`BAND_RISE`) and add up to the band's price.
  // The ranks past the last band are priced as a band of `ASCEND_BAND` that keeps rising.
  const past = pastBand(rank);
  const ranks = past ? ASCEND_BAND : bandRanks(k);
  const into = past ? ASCEND_BAND + rank - bandTop(k) : rank - bandStart(k);
  const rise = Math.pow(BAND_RISE, 1 / Math.max(1, ranks - 1));
  const sum = rise === 1 ? ranks : (Math.pow(rise, ranks) - 1) / (rise - 1);
  const step = Math.pow(rise, into - 1) * (k > 1 || past ? 1 : firstBandShare(rise, ranks, into));
  // Each line takes its price weight's share (`LineDef.price`) of the band's gold and of each material it is paid in.
  const lines = GEAR_LINES[classId];
  const weight = line.price;
  const sharers = lines.filter((l) => TOWER_MATS[TOWER_ORDER[k - 1]][l.role] === mat).reduce((a, l) => a + l.price, 0);
  const base = (BAND_SHARE * (MAT_YIELD[classId][mat] ?? 0) * weight) / (sum * sharers);
  const gold = (BAND_GOLD[classId][k - 1] * weight) / (lines.reduce((a, l) => a + l.price, 0) * sum);
  const rare = TOWER_MATS[TOWER_ORDER[k - 1]].rare;
  return { mat, n: Math.max(1, Math.round(base * step)), gold: Math.round(gold * step), rare, rares: isCapstone(rank) ? CAP_RARES : 0 };
}

/**
 * What the whole band of a material's own tower costs a class in it: every
 * rank of every line paid in it for a common, a capstone's rares for each
 * line for a rare, every piece's tier for a boss drop.
 */
export function bandCost(classId: ClassId, mat: string): number {
  const info = matInfo(mat);
  if (!info) return 0;
  if (info.kind === 'boss') return PIECES.length * TIER_BOSS;
  if (info.kind === 'chest') return PIECES.length * tierChest(1).n;
  if (info.kind === 'rare') return GEAR_LINES[classId].length * CAP_RARES;
  const k = TOWER_ORDER.indexOf(info.towerId) + 1;
  let n = 0;
  for (const line of GEAR_LINES[classId]) {
    for (let rank = bandStart(k) + 1; rank <= bandTop(k); rank++) {
      const cost = rankCost(classId, line, rank);
      if (cost.mat === mat) n += cost.n;
    }
  }
  return n;
}

/**
 * What the climber's gear still takes of each material in the material's
 * own band: the ranks not yet bought there, their capstones' rares, and the
 * tiers not yet raised. The ranks past the last band are left out (they
 * have no end worth waiting for), and so is what another tower's material
 * could stand in for. What is held beyond this is spare (`spareOf` in
 * rift.ts).
 */
export function gearNeeds(c: Character): Record<string, number> {
  const out: Record<string, number> = {};
  const add = (mat: string, n: number) => {
    if (n > 0) out[mat] = (out[mat] ?? 0) + n;
  };
  for (const line of GEAR_LINES[c.classId]) {
    for (let rank = (c.ranks[line.id] ?? 0) + 1; rank <= bandTop(BANDS); rank++) {
      if (pastBand(rank)) continue;
      const cost = rankCost(c.classId, line, rank);
      add(cost.mat, cost.n);
      add(cost.rare, cost.rares);
    }
  }
  for (const piece of PIECES) for (let tier = tierOf(c, piece) + 1; tier <= BANDS; tier++) {
    add(tierCost(tier).mat, tierCost(tier).n);
    add(tierChest(tier).mat, tierChest(tier).n);
  }
  return out;
}

/**
 * The gold every rank its lines can still be raised to in the bands open costs (up to each piece's tier, or
 * the next tier's top when its boss drop is held, never past the last band), whether or not the materials for
 * them are held: what the open ranks will take in the end. The gold tips say it beside `goldNeeds`.
 */
export function openRanksGold(c: Character): number {
  let sum = 0;
  const open = Math.min(bandTop(bandsOpen(c)), bandTop(BANDS));
  for (const line of GEAR_LINES[c.classId]) {
    const tier = tierOf(c, line.piece);
    const next = tier < BANDS && tierPayable(c, tier + 1) ? tier + 1 : tier;
    const cap = Math.min(open, rankCap(next));
    for (let rank = rankAfter(c, c.ranks[line.id] ?? 0); rank <= cap; rank = rankAfter(c, rank)) sum += rankCost(c.classId, line, rank).gold;
  }
  return sum;
}

/**
 * The gold the gear and training have a use for now: the next training, and for each line the ranks that what
 * the climber holds pays for now (its materials and rares, taken line by line as buying would take them, within
 * `openRanksGold`'s caps), and one rank more, the next it will buy when materials come. Gold held beyond this
 * (and beyond the Hunt's, `perkGoldLeft`) is spare (`spareOf` in rift.ts). Reserving every open rank, as it
 * once did, left no gold spare at any door: the ranks wait on materials, not gold (round 3, B3).
 */
export function goldNeeds(c: Character): number {
  let sum = trainCost(c.trained, c.level).gold;
  // Once every band is open, the ranks past the last band count too: they are where late gold goes.
  const open = bandEnd(bandsOpen(c));
  const wallet = { mats: { ...c.mats } };
  for (const line of GEAR_LINES[c.classId]) {
    const tier = tierOf(c, line.piece);
    const next = tier < BANDS && tierPayable(c, tier + 1) ? tier + 1 : tier;
    const cap = Math.min(open, rankCap(next));
    for (let rank = rankAfter(c, c.ranks[line.id] ?? 0); rank <= cap; rank = rankAfter(c, rank)) {
      const cost = rankCost(c.classId, line, rank);
      const band = bandOf(rank);
      sum += cost.gold;
      if (canPay(wallet, band, line.role) < cost.n || (cost.rares > 0 && canPay(wallet, band, 'rare') < cost.rares)) break;
      payMats(wallet, band, line.role, cost.n);
      if (cost.rares > 0) payMats(wallet, band, 'rare', cost.rares);
    }
  }
  return sum;
}

/** How many towers are open to a climber: a band's ranks can only be bought once its tower is. */
export function bandsOpen(c: Pick<Character, 'towers'>): number {
  return TOWER_ORDER.filter((id) => {
    const need = TOWERS[id].requires;
    return !need || !!c.towers[need]?.cleared;
  }).length;
}

/**
 * Whether the balance bot takes an earlier tower's material for a rank when the merchant offers it (at `UP_PAY` to
 * one): a line's first `UP_PAY_RANKS` ranks in a band, and every rank past the last band. The merchant offers any
 * rank; the bot keeps to these so that farming the tower before does not buy it the next band (round 3, B1).
 */
export function upPays(rank: number): boolean {
  return pastBand(rank) || rank - bandStart(bandOf(rank)) <= UP_PAY_RANKS;
}

/**
 * Whose materials pay: `own`, the price's own material and nothing else (how a rank is bought); `later`, later
 * towers' too, one for one (how a tier is raised: a later boss's drop or chest find will do); `all`, earlier
 * towers' as well at `UP_PAY` to one (what the merchant takes in a trade, `offerFor`).
 */
export type Pay = 'own' | 'later' | 'all';

/**
 * The materials that can pay for something of band `k`, in the order they are taken, each with how many of it
 * count as one: the band's own, then (`later`, `all`) later towers' one for one, then (`all`; commons and rares,
 * never boss drops or chest finds) earlier towers' at `UP_PAY` to one.
 */
export function paidWith(k: number, kind: MatKind, pay: Pay = 'own'): [mat: string, rate: number][] {
  const out: [string, number][] = [];
  for (const t of pay === 'own' ? [TOWER_ORDER[k - 1]] : TOWER_ORDER.slice(k - 1)) out.push([TOWER_MATS[t][kind], 1]);
  if (pay === 'all' && UP_PAY > 0 && kind !== 'boss' && kind !== 'chest') for (const t of TOWER_ORDER.slice(0, k - 1).reverse()) out.push([TOWER_MATS[t][kind], UP_PAY]);
  const seen = new Set<string>();
  return out.filter(([m]) => (seen.has(m) ? false : (seen.add(m), true)));
}

/** How many units of band `k`'s material of a kind the climber can pay, its own alone or with what stands in for it (`Pay`). */
export function canPay(c: Pick<Character, 'mats'>, k: number, kind: MatKind, pay: Pay = 'own'): number {
  return paidWith(k, kind, pay).reduce((n, [m, rate]) => n + Math.floor((c.mats[m] ?? 0) / rate), 0);
}

/**
 * What paying `n` of band `k`'s material of a kind takes from what the climber carries, material by material: the
 * band's own first, then what stands in for it (`paidWith`), each with how many of it go. The one rule for what a
 * price takes: `payMats` spends by it and the merchant's offer shows it (`offerFor`).
 */
export function payPlan(c: Pick<Character, 'mats'>, k: number, kind: MatKind, n: number, pay: Pay = 'own'): [mat: string, taken: number][] {
  const out: [string, number][] = [];
  let left = n;
  for (const [m, rate] of paidWith(k, kind, pay)) {
    const take = Math.min(left, Math.floor((c.mats[m] ?? 0) / rate));
    if (take <= 0) continue;
    out.push([m, take * rate]);
    left -= take;
  }
  return out;
}

/** Take `n` of band `k`'s material of a kind from what the climber carries, the band's own first, then what stands in for it (`payPlan`). */
export function payMats(c: Pick<Character, 'mats'>, k: number, kind: MatKind, n: number, pay: Pay = 'own'): void {
  for (const [m, taken] of payPlan(c, k, kind, n, pay)) c.mats[m] -= taken;
}

/**
 * The rank a line at `rank` buys next: the one after it, or, when that is in the Ascended ranks after a set's
 * last band and the next set's first band is open, that band's first rank. The Blood Moon's bands follow the
 * Ascended stretch (`stretchAfter`), whose prices keep rising; a climber under the moon steps from wherever it
 * stands in the stretch straight into the Blood Spire's band rather than finishing the stretch first, which
 * would take hundreds of the Needle's materials a rank (docs/specs/blood-moon.md, B11).
 */
export function rankAfter(c: Pick<Character, 'towers'>, rank: number): number {
  const r = rank + 1;
  const k = bandOf(r);
  if (k < BANDS && pastBand(r) && bandsOpen(c) > k) return bandStart(k + 1) + 1;
  return r;
}

/** The next rank of a line and what it costs, or null at the top. */
export function nextRank(c: Character, lineId: string): { rank: number; band: number; mat: string; n: number; gold: number; rare: string; rares: number } | null {
  const line = lineOf(c.classId, lineId);
  if (!line) return null;
  const rank = rankAfter(c, c.ranks[lineId] ?? 0);
  if (rank > maxRank()) return null;
  return { rank, band: bandOf(rank), ...rankCost(c.classId, line, rank) };
}

/** Why a line's next rank cannot be bought right now, in words for the player, or null if it can. */
export function rankProblem(g: Game, lineId: string): string | null {
  const c = hero(g);
  const line = lineOf(c.classId, lineId);
  if (!line) return 'That is not one of your lines.';
  const next = nextRank(c, lineId);
  if (!next) return `${line.name} is as high as it goes.`;
  if (next.band > bandsOpen(hero(g))) return `These ranks open with ${TOWERS[TOWER_ORDER[next.band - 1]].name}.`;
  if (next.rank > pieceCap(c, line.piece)) {
    const tier = tierOf(c, line.piece) + 1;
    const cost = tierCost(tier);
    return `${line.name} is at the top of its tier: raise the ${CLASSES[c.classId].pieces[line.piece].short} to ${lookName(c.classId, line.piece, tier)} first (${cost.n} ${MAT_NAME[cost.mat]}).`;
  }
  if (canPay(c, next.band, line.role) < next.n) return `Needs ${next.n} ${MAT_NAME[next.mat]}.`;
  if (hero(g).gold < next.gold) return `Needs ${next.gold.toLocaleString('en-US')} gold.`;
  if (next.rares > 0 && canPay(c, next.band, 'rare') < next.rares)
    return `Needs ${next.rares === 1 ? 'a' : next.rares} ${MAT_NAME[next.rare]}: rank ${next.rank} is the last of ${line.name}'s band.`;
  return null;
}

/** Buy the next rank of a line with materials and gold. */
export function buyRank(g: Game, lineId: string): boolean {
  if (rankProblem(g, lineId)) return false;
  const c = hero(g);
  const line = lineOf(c.classId, lineId)!;
  const next = nextRank(c, lineId)!;
  if (next.rares > 0) payMats(c, next.band, 'rare', next.rares);
  payMats(c, next.band, line.role, next.n);
  hero(g).gold -= next.gold;
  c.ranks[lineId] = next.rank;
  return true;
}

/**
 * The merchant (the owner's design, 2026-12-17). A rank takes its own tower's material and nothing else; what other
 * towers' materials stand in for is a trade with him, which the player agrees to each time (`tradeRank`; the Gear
 * page asks first, and nothing else in the game ever trades). He makes `TRADE_VISIT` trades a visit and then is away
 * `TRADE_AWAY_MINUTES` of game time, as he is when turned away (`sendAway`), so old towers' materials buy a new
 * band only at the pace of his visits. His time runs with the game's, at the gate and away too (`tickTrader`), and
 * does not pile up: back after any absence, he has one visit's trades.
 */
export interface Offer {
  line: string;
  rank: number;
  /** What the merchant takes: other towers' materials, each with how many. */
  gives: [mat: string, n: number][];
  /** What they stand in for: the rank's own material (and its rare), each with how many are short. */
  gets: [mat: string, n: number][];
  /** His fee in gold, and the rank's own gold price, which is paid with it. */
  fee: number;
  gold: number;
}

/** Where the climber's merchant stands: the trades left this visit, and the seconds until he is back (0: he is here). */
export function traderOf(c: Pick<Character, 'trader'>): { left: number; away: number } {
  return c.trader ?? { left: Math.max(1, Math.round(TRADE_VISIT)), away: 0 };
}

/** Whether the merchant is here to trade. */
export function traderHere(c: Pick<Character, 'trader'>): boolean {
  return traderOf(c).away <= 0;
}

/** The merchant's time: `dt` game seconds on, he comes back with a visit's trades. */
export function tickTrader(c: Character, dt: number): void {
  const t = c.trader;
  if (!t || t.away <= 0) return;
  t.away -= dt;
  if (t.away <= 0) c.trader = { left: Math.max(1, Math.round(TRADE_VISIT)), away: 0 };
}

/** The merchant leaves for `TRADE_AWAY_MINUTES`: his trades are made, or the player turned him away. */
export function sendAway(g: Game): void {
  hero(g).trader = { left: 0, away: TRADE_AWAY_MINUTES * 60 };
}

/**
 * The trade that would buy a line's next rank: what other towers' materials go for the material the climber is
 * short of, and the fee. Null when the rank needs no trade (its own material pays, or something else holds it back:
 * its band, its tier) or when even every other tower's material cannot pay it. Whether he is here and the gold is
 * there is `tradeProblem`'s to say.
 */
export function offerFor(c: Character, lineId: string): Offer | null {
  const line = lineOf(c.classId, lineId);
  const next = line && nextRank(c, lineId);
  if (!line || !next || next.band > bandsOpen(c) || next.rank > pieceCap(c, line.piece)) return null;
  const parts: [MatKind, string, number][] = [[line.role, next.mat, next.n]];
  if (next.rares > 0) parts.push(['rare', next.rare, next.rares]);
  if (parts.every(([kind, , n]) => canPay(c, next.band, kind) >= n)) return null;
  if (parts.some(([kind, , n]) => canPay(c, next.band, kind, 'all') < n)) return null;
  const gives: [string, number][] = [];
  const gets: [string, number][] = [];
  for (const [kind, mat, n] of parts) {
    const plan = payPlan(c, next.band, kind, n, 'all');
    const own = plan.find(([m]) => m === mat)?.[1] ?? 0;
    if (own < n) gets.push([mat, n - own]);
    for (const [m, taken] of plan) if (m !== mat) gives.push([m, taken]);
  }
  return { line: lineId, rank: next.rank, gives, gets, fee: Math.ceil(next.gold * TRADE_FEE), gold: next.gold };
}

/** Why the merchant's trade for a line's next rank cannot be made now, or null if it can. */
export function tradeProblem(g: Game, lineId: string): string | null {
  const c = hero(g);
  const offer = offerFor(c, lineId);
  if (!offer) return 'The merchant has no trade for this.';
  const t = traderOf(c);
  if (t.away > 0) return `The merchant is away: back in ${Math.max(1, Math.ceil(t.away / 60))} min.`;
  if (c.gold < offer.gold + offer.fee) return `Needs ${(offer.gold + offer.fee).toLocaleString('en-US')} gold: ${offer.gold.toLocaleString('en-US')} for the rank and the merchant's ${offer.fee.toLocaleString('en-US')}.`;
  return null;
}

/** Make the merchant's trade for a line's next rank and buy the rank with it. His last trade of a visit sends him away. */
export function tradeRank(g: Game, lineId: string): boolean {
  if (tradeProblem(g, lineId)) return false;
  const c = hero(g);
  const line = lineOf(c.classId, lineId)!;
  const next = nextRank(c, lineId)!;
  const offer = offerFor(c, lineId)!;
  if (next.rares > 0) payMats(c, next.band, 'rare', next.rares, 'all');
  payMats(c, next.band, line.role, next.n, 'all');
  c.gold -= offer.gold + offer.fee;
  c.ranks[lineId] = next.rank;
  const left = traderOf(c).left - 1;
  if (left <= 0) sendAway(g);
  else c.trader = { left, away: 0 };
  return true;
}

/**
 * Why a piece cannot be raised to its next tier, or null if it can. Tier k
 * costs `TIER_BOSS` of the kth tower's boss drop (a later tower's will do),
 * so it opens once that tower is cleared and its boss has been beaten often
 * enough.
 */
export function tierProblem(g: Game, piece: Piece): string | null {
  const c = hero(g);
  const tier = tierOf(c, piece) + 1;
  if (tier > BANDS) return `It is ${lookName(c.classId, piece, tier - 1)}: as high as it goes.`;
  const cost = tierCost(tier);
  const tower = TOWERS[TOWER_ORDER[tier - 1]];
  if (canPay(c, tier, 'boss', 'later') < cost.n) return `Needs ${cost.n === 1 ? 'a' : cost.n} ${MAT_NAME[cost.mat]}, dropped by the boss of ${tower.name}.`;
  const chest = tierChest(tier);
  if (canPay(c, tier, 'chest', 'later') < chest.n) return `Needs ${chest.n} ${MAT_NAME[chest.mat]}, found in the chests of ${tower.name}.`;
  return null;
}

/** Whether a tower is open to a climber: the first, or one whose tower before it the climber has cleared (`towerOpen` in run.ts says the same of a game). */
function openTo(c: Character, towerId: string): boolean {
  const need = TOWERS[towerId]?.requires;
  return !need || !!c.towers[need]?.cleared;
}

/**
 * The tower whose boss a piece's next tier waits on: the climber cannot pay for it, and the tower is open to them,
 * so going there and beating its boss is the way on. Null when it can be paid, it is as high as it goes, or its
 * tower is not open yet.
 */
export function tierWaitsOn(c: Character, piece: Piece): string | null {
  const tier = tierOf(c, piece) + 1;
  if (tier > BANDS || tierPayable(c, tier)) return null;
  const id = TOWER_ORDER[tier - 1];
  return openTo(c, id) ? id : null;
}

/** The tower whose rare a line's next rank (a capstone) waits on, when the climber cannot pay for it and the tower is open to them; else null. */
export function rareWaitsOn(c: Character, lineId: string): string | null {
  const next = nextRank(c, lineId);
  if (!next || next.rares <= 0 || canPay(c, next.band, 'rare') >= next.rares) return null;
  const id = TOWER_ORDER[next.band - 1];
  return openTo(c, id) ? id : null;
}

/**
 * How the climber's pieces stand against a tower's boss drop: how many have been raised with it (or past it), and
 * how many still wait on it beyond the drops held. What the first clear's card says.
 */
export function bossWaits(c: Character, towerId: string): { raised: number; waiting: number; pieces: number } {
  const k = TOWER_ORDER.indexOf(towerId) + 1;
  if (k < 1 || k > BANDS) return { raised: 0, waiting: 0, pieces: PIECES.length };
  const raised = PIECES.filter((p) => tierOf(c, p) >= k).length;
  const covered = Math.floor(canPay(c, k, 'boss', 'later') / tierCost(k).n);
  return { raised, waiting: Math.max(0, PIECES.length - raised - covered), pieces: PIECES.length };
}

/** Raise a piece to its next tier with boss drops: a new look, its lines bigger, and the next band of ranks open. */
export function tierUp(g: Game, piece: Piece): boolean {
  if (tierProblem(g, piece)) return false;
  const c = hero(g);
  const tier = tierOf(c, piece) + 1;
  payMats(c, tier, 'boss', tierCost(tier).n, 'later');
  payMats(c, tier, 'chest', tierChest(tier).n, 'later');
  c.tiers = { ...c.tiers, [piece]: tier };
  return true;
}

/** The tower a material comes from and what kind it is there (a material can serve two roles; the first is given). */
export function matInfo(mat: string): { towerId: string; kind: MatKind } | undefined {
  for (const towerId of TOWER_ORDER) {
    const kind = (Object.keys(TOWER_MATS[towerId]) as MatKind[]).find((k) => TOWER_MATS[towerId][k] === mat);
    if (kind) return { towerId, kind };
  }
  return undefined;
}

/** A rare or a boss drop: the ones worth a fanfare. */
export function isPrize(mat: string): boolean {
  const kind = matInfo(mat)?.kind;
  return kind === 'rare' || kind === 'boss';
}

/** How many rares and boss drops a tally of materials holds. */
export function prizes(mats: Record<string, number>): number {
  let n = 0;
  for (const m in mats) if (isPrize(m)) n += mats[m];
  return n;
}

/* ------------------------------------------------------------------ */
/* Drops                                                               */
/* ------------------------------------------------------------------ */

/** How many kills of a monster bring its rare, on average and at the most (`RARE_EVERY`). */
export function rareEvery(type: string): number {
  return RARE_EVERY[type as EnemyType] ?? Infinity;
}

/** The kills drawn one at a time for time away's rares (`rareDraws`); more are paid by their expectation. */
const RARE_DRAWS_MAX = 100_000;

/**
 * A monster's rare over `kills` kills the game did not play (time away,
 * `payAbsence`), at `chance` a kill (as `dropMaterials` works it out, luck
 * counted), with the pity counter (`c.dry`) running on as in a live climb.
 * Adds the rares to the climber's materials and returns how many.
 */
export function rareDraws(g: Game, type: string, kills: number, chance: number, towerId = ''): number {
  const c = hero(g);
  const rare = dropsOf(towerId, type)[1];
  const every = rareEvery(type);
  if (!rare || !(kills > 0) || !Number.isFinite(every)) return 0;
  const drawn = Math.min(kills, RARE_DRAWS_MAX);
  let dry = c.dry[type] ?? 0;
  let n = 0;
  for (let i = 0; i < drawn; i++) {
    dry++;
    if (rand(g) < chance || dry >= every) {
      n++;
      dry = 0;
    }
  }
  // Past what is drawn, at the rate the drawn kills brought.
  if (kills > drawn) n += Math.round((n * (kills - drawn)) / drawn);
  c.dry[type] = dry;
  if (n > 0) c.mats[rare] = (c.mats[rare] ?? 0) + n;
  return n;
}

/**
 * What a monster carries in a tower (`DROPS`): its common and its rare, or in a tower of the Blood Moon their
 * twins (`TWINS`; docs/specs/blood-moon.md, B10).
 */
export function dropsOf(towerId: string, type: string): [common?: string, rare?: string] {
  const [common, rare] = DROPS[type as EnemyType] ?? [];
  if (!TOWERS[towerId]?.moon) return [common, rare];
  return [common && TWINS[common], rare && TWINS[rare]];
}

/**
 * The monsters that drop a material in its own tower (its pools and its boss), as `dropsOf` has them: a blood
 * material's are the pale monsters whose drop it twins (Blood Moon round 1: "Dropped by in The Blood Spire").
 */
export function droppersOf(mat: string): string[] {
  const towerId = matInfo(mat)?.towerId;
  const tower = towerId ? TOWERS[towerId] : undefined;
  if (!tower) return [];
  const types = new Set([...tower.pools.flatMap((p) => p.types), tower.boss]);
  return [...types].filter((type) => dropsOf(tower.id, type).includes(mat));
}

/**
 * What a kill drops, added to the climber's materials and the climb's tally.
 * A boss always drops its own material; an elite drops `ELITE_COMMONS`
 * commons; anything else its common on 1 kill in `DROP_COMMON`. A monster
 * with a rare drops it on 1 kill in `rareEvery` (an elite `ELITE_RARE` times
 * as often), and always by the `rareEvery`th kill without one. Chances grow
 * with the floor and with luck (`boonOf`). Returns what dropped.
 */
/**
 * How much more often things drop on the climb's floor than `DROP_COMMON` and the rares' rates say: from
 * `DROP_BOTTOM` on a tower's first floor to `DROP_TOP` at its top, and more with luck (not the boss's drop, nor a
 * rare's pity). A chest's commons are counted with it too (`chest.ts`).
 */
export function dropWeight(c: Character, run: Pick<Run, 'towerId' | 'floor'>): number {
  const floors = TOWERS[run.towerId].floors.length;
  return (DROP_BOTTOM + ((DROP_TOP - DROP_BOTTOM) * run.floor) / Math.max(1, floors - 1)) * (1 + boonOf(c, 'luck'));
}

export function dropMaterials(g: Game, run: Run, type: string, elite: boolean, boss: boolean, part = 1): Record<string, number> {
  const c = hero(g);
  const out: Record<string, number> = {};
  const [common, rare] = dropsOf(run.towerId, type);
  if (!common) return out;
  const add = (m: string, k: number) => {
    // Away past the full window, some of what drops is not kept (docs/specs/idle.md).
    const n = keep(g, k);
    if (!n) return;
    out[m] = (out[m] ?? 0) + n;
    c.mats[m] = (c.mats[m] ?? 0) + n;
    run.mats[m] = (run.mats[m] ?? 0) + n;
  };
  if (boss) {
    add(common, 1);
    return out;
  }
  // A pack member (`part` under 1) drops as often as its part of a lone monster.
  const w = dropWeight(c, run) * part;
  // A hunt brings trophies in place of common materials (perks.md, P11); rares and boss drops still drop.
  if (run.hunt) void 0;
  else if (elite && ELITE_COMMONS > 1) add(common, ELITE_COMMONS);
  // A potion of plenty makes commons come more often (alchemy.md, A18); a chance past one is a second drop.
  else {
    const p = (w / DROP_COMMON) * (1 + potionPowers(c).drops);
    const n = Math.floor(p) + (rand(g) < p % 1 ? 1 : 0);
    if (n > 0) add(common, n);
  }
  if (rare) {
    c.dry[type] = (c.dry[type] ?? 0) + part;
    const every = rareEvery(type);
    const chance = elite ? Math.min(1, (ELITE_RARE * w) / every) : w / every;
    const odds = ((run.odds ??= {})[type] ??= [0, 0]);
    odds[0] += part;
    odds[1] += chance;
    if (rand(g) < chance || c.dry[type] >= every) {
      add(rare, 1);
      c.dry[type] = 0;
    }
  }
  return out;
}

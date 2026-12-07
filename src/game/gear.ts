/**
 * Gear: what the three pieces give at their ranks, their looks, what ranks
 * and reforges cost, what monsters drop, and buying.
 */

import {
  ASCEND_RANKS,
  ASCEND_STEP,
  BAND_GOLD,
  BAND_RANKS,
  BAND_SHARE,
  BAND_SIZE,
  BAND_SIZE_SOFT,
  BAND_START,
  CAP_RARES,
  DROPS,
  DROP_BOTTOM,
  DROP_COMMON,
  DROP_TOP,
  ELITE_COMMONS,
  ELITE_RARE,
  CLASSES,
  GEAR_LINES,
  LOOK_RANKS,
  MAT_NAME,
  MAT_YIELD,
  RANK_GROWTH,
  RARE_EVERY,
  REFORGE,
  TIER_SCALE,
  TIER_SCALE_SOFT,
  TOWERS,
  TOWER_MATS,
  TOWER_ORDER,
  UP_PAY,
} from './data';
import type { EnemyType, LineDef, MatKind } from './data';
import type { BonusStat, Character, ClassId, EffectId, Effects, Game, GearStats, Piece, Run, Save } from './types';
import { BONUS_STATS, PIECES } from './types';
import { rand } from './random';
import { hero } from './character';
import { unhandled } from './skills';

/** Bands of ranks: one per tower. */
const BANDS = TOWER_ORDER.length;
/** Stats that multiply everything else: they grow on the gentler scale. */
const SOFT = new Set<BonusStat>(['speed', 'crit']);

export function noEffects(): Effects {
  return { cleaveFaster: 0, critDamage: 0, armorDamage: 0, reflect: 0, avoid: 0, fury: 0, spellPower: 0, haste: 0, leech: 0, roomWard: 0, mend: 0 };
}

function roundStat(stat: BonusStat, value: number): number {
  if (stat === 'speed') return Math.round(value * 100) / 100;
  // Power and armor start small enough on gear that a whole number would hide an upgrade.
  if (stat === 'regen' || stat === 'power' || stat === 'armor') return Math.round(value * 10) / 10;
  return Math.round(value);
}

/* ------------------------------------------------------------------ */
/* Ranks                                                               */
/* ------------------------------------------------------------------ */

/** The highest rank a line can reach: every band, then the ranks past the last. */
export function maxRank(): number {
  return BAND_RANKS * BANDS + ASCEND_RANKS;
}

/** The band a rank belongs to, from 1: the tower whose materials pay for it. Ranks past the last band belong to the last. */
export function bandOf(rank: number): number {
  return Math.min(BANDS, Math.max(1, Math.ceil(rank / BAND_RANKS)));
}

/**
 * How big a line is at a rank, as a multiple of its first-band size: nothing
 * at rank 0, the band's top at its last rank, growing evenly (by the same
 * factor each rank) in between, and `ASCEND_STEP` more for each rank past
 * the last band.
 */
export function scaleAt(classId: ClassId, rank: number, soft: boolean): number {
  if (rank <= 0) return 0;
  const top = BAND_RANKS * BANDS;
  if (rank > top) return scaleAt(classId, top, soft) * Math.pow(1 + ASCEND_STEP, rank - top);
  const tiers = soft ? TIER_SCALE_SOFT : TIER_SCALE;
  // Per-class band sizes apply to the big stats only: speed, crit and the skill lines keep one rising curve.
  const size = (k: number) => (soft ? BAND_SIZE_SOFT : BAND_SIZE[classId][k - 1]);
  const end = (k: number) => (k === 0 ? BAND_START * size(1) : size(k) * tiers[k - 1]);
  const k = bandOf(rank);
  const into = (rank - BAND_RANKS * (k - 1)) / BAND_RANKS;
  return end(k - 1) * Math.pow(end(k) / end(k - 1), into);
}

export function lineOf(classId: ClassId, lineId: string): LineDef | undefined {
  return GEAR_LINES[classId].find((l) => l.id === lineId);
}

/** How much bigger a piece's lines are for its reforges. */
export function reforgeMult(c: Pick<Character, 'reforged'>, piece: Piece): number {
  return Math.pow(1 + REFORGE, c.reforged[piece] ?? 0);
}

/** What a line gives at a rank, with the piece's reforges: its stat, or what it does for skills. */
export function lineAt(c: Pick<Character, 'classId' | 'reforged'>, line: LineDef, rank: number): { stats: GearStats; fx?: { id: EffectId; value: number } } {
  const mult = reforgeMult(c, line.piece);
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

/** Ranks bought across a piece's lines. */
export function pieceRanks(c: Pick<Character, 'classId' | 'ranks'>, piece: Piece): number {
  return GEAR_LINES[c.classId].filter((l) => l.piece === piece).reduce((n, l) => n + (c.ranks[l.id] ?? 0), 0);
}

/** How many looks a piece has after its plain one. */
export function looksOf(classId: ClassId, piece: Piece): number {
  return CLASSES[classId].pieces[piece].looks.length;
}

/** The look a piece is at: 0 for plain, then one more every `LOOK_RANKS` ranks across its lines, up to its last. */
export function lookOf(c: Pick<Character, 'classId' | 'ranks'>, piece: Piece): number {
  return Math.min(looksOf(c.classId, piece), Math.floor(pieceRanks(c, piece) / LOOK_RANKS));
}

/** A look's name: "Plain", then the piece's own words. */
export function lookName(classId: ClassId, piece: Piece, look: number): string {
  return look <= 0 ? 'Plain' : CLASSES[classId].pieces[piece].looks[look - 1];
}

/** The look a line's next rank would take its piece into, or 0 if that rank does not cross into one. */
export function lookAhead(c: Pick<Character, 'classId' | 'ranks'>, line: LineDef): number {
  const now = lookOf(c, line.piece);
  const after = Math.min(looksOf(c.classId, line.piece), Math.floor((pieceRanks(c, line.piece) + 1) / LOOK_RANKS));
  return after > now ? after : 0;
}

/** An effect in words, with its number. */
export function effectText(id: EffectId, value: number): string {
  const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;
  switch (id) {
    case 'cleaveFaster':
      return `Cleave comes round ${Math.round(value * 100) / 100} ${Math.round(value * 100) === 100 ? 'hit' : 'hits'} sooner`;
    case 'critDamage':
      return `Crits deal ${Math.round((2 + value) * 100) / 100}x damage instead of 2x`;
    case 'armorDamage':
      return `Adds ${pct(value)} of your armor to your power`;
    case 'reflect':
      return `Deals ${pct(value)} of the damage your armor blocks back to the attacker`;
    case 'avoid':
      return `${pct(value)} chance that a hit does nothing at all`;
    case 'fury':
      return `Up to ${pct(value)} more power as your health runs out`;
    case 'spellPower':
      return `Skills that fire on a timer deal ${pct(value)} more damage`;
    case 'haste':
      return `Skill cooldowns are ${pct(value)} shorter`;
    case 'leech':
      return `Heals you for ${pct(value)} of the damage you deal`;
    case 'mend':
      return `Restores ${Math.round(value * 10000) / 100}% of your health every second`;
    case 'roomWard':
      return `Enter every fight behind a ward worth ${pct(value)} of your health`;
    default:
      return unhandled(id, '');
  }
}

/* ------------------------------------------------------------------ */
/* What the gear adds up to                                            */
/* ------------------------------------------------------------------ */

export interface GearTotals {
  stats: Record<BonusStat, number>;
  fx: Effects;
}

/** Everything the gear gives: its lines at their ranks, with the pieces' reforges. */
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

/** Whether a rank is a capstone: a line's last rank in a band (and every `BAND_RANKS`th past the last band), which also takes the band's rare. */
export function isCapstone(rank: number): boolean {
  return rank > 0 && rank % BAND_RANKS === 0;
}

/** The material, rares and gold a line's rank costs (ranks count from 1). `rare` is the band's rare and `rares` how many the rank takes (none but at a capstone). */
export function rankCost(classId: ClassId, line: LineDef, rank: number): { mat: string; n: number; gold: number; rare: string; rares: number } {
  const k = bandOf(rank);
  const mat = TOWER_MATS[TOWER_ORDER[k - 1]][line.role];
  // Lines that are paid in the same material share what the class gathers of it.
  const sharing = GEAR_LINES[classId].filter((l) => TOWER_MATS[TOWER_ORDER[k - 1]][l.role] === mat).length;
  const sum = (Math.pow(RANK_GROWTH, BAND_RANKS) - 1) / (RANK_GROWTH - 1);
  const step = Math.pow(RANK_GROWTH, rank - BAND_RANKS * (k - 1) - 1);
  const base = (BAND_SHARE * (MAT_YIELD[classId][mat] ?? 0)) / (sum * sharing);
  const gold = BAND_GOLD[classId][k - 1] / (GEAR_LINES[classId].length * sum);
  const rare = TOWER_MATS[TOWER_ORDER[k - 1]].rare;
  return { mat, n: Math.max(1, Math.round(base * step)), gold: Math.round(gold * step), rare, rares: isCapstone(rank) ? CAP_RARES : 0 };
}

/** How many towers are open: a band's ranks can only be bought once its tower is. */
export function bandsOpen(save: Save): number {
  return TOWER_ORDER.filter((id) => {
    const need = TOWERS[id].requires;
    return !need || !!save.towers[need]?.cleared;
  }).length;
}

/**
 * The materials that can pay for something of band `k`, in the order they are
 * taken, each with how many of it count as one: the band's own, then later
 * towers' one for one, then (commons and rares, not boss drops) earlier
 * towers' at `UP_PAY` to one.
 */
export function paidWith(k: number, kind: MatKind): [mat: string, rate: number][] {
  const out: [string, number][] = [];
  for (const t of TOWER_ORDER.slice(k - 1)) out.push([TOWER_MATS[t][kind], 1]);
  if (UP_PAY > 0 && kind !== 'boss') for (const t of TOWER_ORDER.slice(0, k - 1).reverse()) out.push([TOWER_MATS[t][kind], UP_PAY]);
  const seen = new Set<string>();
  return out.filter(([m]) => (seen.has(m) ? false : (seen.add(m), true)));
}

/** How many units of band `k`'s material of a kind the climber can pay, counting what other towers' materials stand in for. */
export function canPay(c: Pick<Character, 'mats'>, k: number, kind: MatKind): number {
  return paidWith(k, kind).reduce((n, [m, rate]) => n + Math.floor((c.mats[m] ?? 0) / rate), 0);
}

function pay(c: Character, k: number, kind: MatKind, n: number) {
  let left = n;
  for (const [m, rate] of paidWith(k, kind)) {
    const take = Math.min(left, Math.floor((c.mats[m] ?? 0) / rate));
    if (take <= 0) continue;
    c.mats[m] -= take * rate;
    left -= take;
  }
}

/** The next rank of a line and what it costs, or null at the top. */
export function nextRank(c: Character, lineId: string): { rank: number; band: number; mat: string; n: number; gold: number; rare: string; rares: number } | null {
  const line = lineOf(c.classId, lineId);
  if (!line) return null;
  const rank = (c.ranks[lineId] ?? 0) + 1;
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
  if (next.band > bandsOpen(g.save)) return `These ranks open with ${TOWERS[TOWER_ORDER[next.band - 1]].name}.`;
  if (canPay(c, next.band, line.role) < next.n) return `Needs ${next.n} ${MAT_NAME[next.mat]}.`;
  if (g.save.gold < next.gold) return `Needs ${next.gold.toLocaleString('en-US')} gold.`;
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
  if (next.rares > 0) pay(c, next.band, 'rare', next.rares);
  pay(c, next.band, line.role, next.n);
  g.save.gold -= next.gold;
  c.ranks[lineId] = next.rank;
  return true;
}

/** Why a piece cannot be reforged again, or null if it can. A reforge costs one boss drop of its tower (or a later one), one per tower. */
export function reforgeProblem(g: Game, piece: Piece): string | null {
  const c = hero(g);
  const band = (c.reforged[piece] ?? 0) + 1;
  if (band > BANDS) return 'It has been reforged as often as it can be.';
  if (band > bandsOpen(g.save)) return `The next reforge opens with ${TOWERS[TOWER_ORDER[band - 1]].name}.`;
  if (canPay(c, band, 'boss') < 1) return `Needs a ${MAT_NAME[TOWER_MATS[TOWER_ORDER[band - 1]].boss]}.`;
  return null;
}

export function reforge(g: Game, piece: Piece): boolean {
  if (reforgeProblem(g, piece)) return false;
  const c = hero(g);
  pay(c, (c.reforged[piece] ?? 0) + 1, 'boss', 1);
  c.reforged[piece] = (c.reforged[piece] ?? 0) + 1;
  return true;
}

/** How many upgrades the climber can pay for right now: ranks and reforges. */
export function upgradesReady(g: Game): number {
  const c = hero(g);
  return GEAR_LINES[c.classId].filter((l) => !rankProblem(g, l.id)).length + PIECES.filter((p) => !reforgeProblem(g, p)).length;
}

/** How many upgrades one piece can pay for right now. */
export function pieceUpgradesReady(g: Game, piece: Piece): number {
  const c = hero(g);
  return GEAR_LINES[c.classId].filter((l) => l.piece === piece && !rankProblem(g, l.id)).length + (reforgeProblem(g, piece) ? 0 : 1);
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

/**
 * What a kill drops, added to the climber's materials and the climb's tally.
 * A boss always drops its own material; an elite drops `ELITE_COMMONS`
 * commons; anything else its common on 1 kill in `DROP_COMMON`. A monster
 * with a rare drops it on 1 kill in `rareEvery` (an elite `ELITE_RARE` times
 * as often), and always by the `rareEvery`th kill without one. Chances grow
 * with the floor. Returns what dropped.
 */
export function dropMaterials(g: Game, run: Run, type: string, elite: boolean, boss: boolean): Record<string, number> {
  const c = hero(g);
  const out: Record<string, number> = {};
  const [common, rare] = DROPS[type as EnemyType] ?? [];
  if (!common) return out;
  const add = (m: string, n: number) => {
    out[m] = (out[m] ?? 0) + n;
    c.mats[m] = (c.mats[m] ?? 0) + n;
    run.mats[m] = (run.mats[m] ?? 0) + n;
  };
  if (boss) {
    add(common, 1);
    return out;
  }
  const floors = TOWERS[run.towerId].floors.length;
  const w = DROP_BOTTOM + ((DROP_TOP - DROP_BOTTOM) * run.floor) / Math.max(1, floors - 1);
  if (elite && ELITE_COMMONS > 1) add(common, ELITE_COMMONS);
  else if (rand(g) < w / DROP_COMMON) add(common, 1);
  if (rare) {
    c.dry[type] = (c.dry[type] ?? 0) + 1;
    const every = rareEvery(type);
    const chance = elite ? Math.min(1, (ELITE_RARE * w) / every) : w / every;
    if (rand(g) < chance || c.dry[type] >= every) {
      add(rare, 1);
      c.dry[type] = 0;
    }
  }
  return out;
}

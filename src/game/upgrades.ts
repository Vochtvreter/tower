/**
 * Upgrades as data, for meditation: what the climber could buy next (a level,
 * a gear rank, a piece's next tier, a skill rank or an alteration, each with the
 * training it needs, or a rank of a perk of the Hunt), what it costs, how long until it can be paid, and
 * imagining it bought on a copy of the save. Nothing here buys anything.
 */

import { CLASSES, CLASS_SKILLS, GEAR_LINES, MAT_NAME, PACTS, PERKS, PERK_IDS, STONES, POINTS_PER_LEVEL, SKILLS, SKILL_MAX_RANK, TOWER_MATS, TOWER_ORDER, TROPHIES, alterationsOf, trainCost, xpToNext } from './data';
import type { EnemyType, MatKind, PactId, PerkId } from './data';
import type { Character, Piece, PointId, Save } from './types';
import type { LineDef } from './data';
import { PIECES, POINT_IDS } from './types';
import type { Game } from './types';
import { rankOf, skillPoints, skillPointsInAll, tidySkills } from './skills';
import { bandOf, bandTop, bandsOpen, buyRank, tierUp, rankAfter, canPay, lineOf, lookName, maxRank, nextRank, paidWith, payMats, pieceCap, rankCap, rankCost, tierChest, tierCost, tierOf, tiersOf, upPays } from './gear';
import { buyPerk, perkOpen, perkPrice, perkRank } from './perks';
import { hero, levelCap } from './character';
import { applyBuild, learn, levelUp, rankUp, train } from './actions';
import { bind, bindCost, graft, graftCost, pactOf, pactText, stepUps, stoneById } from './pentagram';

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];

/**
 * Something the climber could buy. A skill rank or an alteration includes
 * the training for the skill points it needs, if the points are not in hand.
 */
export type Upgrade =
  /** A level; `point` is where its new point goes, when the weighing chose (meditation tries each). */
  | { kind: 'level'; point?: PointId }
  | { kind: 'rank'; line: string }
  /**
   * Every rank of a piece's lines that what the climber holds pays for now (`lines`: how many of each), as one
   * upgrade: one rank is a few points and never passes `SMALL`, so the gear was "no significant impact" row by
   * row (playtest round 3, B2). It is weighed alone against the climber now, like every row.
   */
  | { kind: 'ranks'; piece: Piece; lines: Record<string, number> }
  /**
   * A piece's next tier, and with it `ranks` ranks of each of its lines past the old tier's top when every line
   * stands there: the band a tier opens is what it is for, so it is weighed with what the climber can pay of it.
   */
  | { kind: 'tier'; piece: Piece; ranks?: number }
  | { kind: 'skill'; skill: string }
  | { kind: 'alter'; skill: string }
  /** The next rank of a perk of the Hunt, bought with trophies and gold. */
  | { kind: 'perk'; perk: PerkId }
  /** Binding a pact a demon has offered, for soul power (`bindCost`). */
  | { kind: 'pact'; pact: PactId }
  /** Grafting a stone of the pouch onto the place of its own kind it betters (`stepUps`), for dust. */
  | { kind: 'graft'; place: number; id: number };

/** The kinds of upgrade the player may ask meditation to weigh, and the points (the stat split). */
export type WeighKind = 'points' | 'level' | 'gear' | 'skills' | 'tier' | 'perks' | 'penta';
export const WEIGH_KINDS: WeighKind[] = ['points', 'level', 'gear', 'skills', 'tier', 'perks', 'penta'];

/** What the player asked meditation to weigh: the kinds, and (from "More choices") which lines and skills, and what to keep unspent. */
export interface WeighChoices {
  /** A kind left out is not weighed. Perks only count against the tainted, so they are asked for by name (`WEIGH_HUNT`). */
  weigh: Partial<Record<WeighKind, boolean>>;
  /** Gear lines that may be weighed; all of them when left out. */
  lines?: string[];
  /** Skills (of the five, and alterations) that may be weighed; all of them when left out. */
  skills?: string[];
  /** Gold to keep: only what is held past this counts towards a price. */
  keepGold?: number;
  /** Keep the rares: a capstone rank waits for rares still to drop. */
  keepRares?: boolean;
}

/** The Pentagram's pacts and grafts are in it: they are only there once the Blood Moon gives a board, and then few. */
export const WEIGH_ALL: WeighChoices = { weigh: { points: true, level: true, gear: true, skills: true, tier: true, penta: true } };
/** Everything, and the Hunt's perks: for climbs that meet the tainted (a hunt, the final boss). */
export const WEIGH_HUNT: WeighChoices = { weigh: { ...WEIGH_ALL.weigh, perks: true } };

/** A key that names an upgrade, the same for the same upgrade. */
export function upgradeKey(up: Upgrade): string {
  switch (up.kind) {
    case 'level':
      return up.point ? `level:${up.point}` : 'level';
    case 'rank':
      return `rank:${up.line}`;
    case 'ranks':
      return `ranks:${up.piece}`;
    case 'tier':
      return `tier:${up.piece}`;
    case 'skill':
      return `skill:${up.skill}`;
    case 'alter':
      return `alter:${up.skill}`;
    case 'perk':
      return `perk:${up.perk}`;
    case 'pact':
      return `pact:${up.pact}`;
    case 'graft':
      return `graft:${up.place}:${up.id}`;
  }
}

/** Which of the player's Weigh tiles an upgrade falls under. */
export function weighKindOf(up: Upgrade): WeighKind {
  if (up.kind === 'rank' || up.kind === 'ranks') return 'gear';
  if (up.kind === 'skill' || up.kind === 'alter') return 'skills';
  if (up.kind === 'perk') return 'perks';
  if (up.kind === 'pact' || up.kind === 'graft') return 'penta';
  return up.kind;
}

/** Skill points an upgrade needs, and how many of them must still be trained for. */
function pointsNeeded(c: Character, up: Upgrade): { needs: number; trains: number } {
  const needs = up.kind === 'skill' ? 1 : up.kind === 'alter' ? (SKILLS[up.skill]?.cost ?? 0) : 0;
  return { needs, trains: Math.max(0, needs - skillPoints(c)) };
}

/**
 * Everything the climber could buy next that the choices allow and that can
 * be had at all (its tower is open, it is not at its top): what is too
 * dear is still listed, with a wait (`waitFor`).
 */
export function upgradesOf(save: Save, choices: WeighChoices = WEIGH_ALL): Upgrade[] {
  const c = save.chars[save.classId!];
  const out: Upgrade[] = [];
  const open = bandsOpen(c);
  const w = choices.weigh;
  const lineOk = (id: string) => !choices.lines || choices.lines.includes(id);
  const skillOk = (id: string) => !choices.skills || choices.skills.includes(id);
  if (w.level && c.level < levelCap(c)) out.push({ kind: 'level' });
  if (w.gear)
    for (const line of GEAR_LINES[c.classId]) {
      const next = nextRank(c, line.id);
      if (next && next.band <= open && next.rank <= pieceCap(c, line.piece) && lineOk(line.id)) out.push({ kind: 'rank', line: line.id });
    }
  // A piece's ranks the climber can pay now, together, when they are more than one (and not all one line's next).
  if (w.gear)
    for (const piece of PIECES) {
      const lines = payableRanks(c, piece, holdings(save, choices), lineOk);
      const n = Object.values(lines).reduce((a, b) => a + b, 0);
      if (n > 1) out.push({ kind: 'ranks', piece, lines });
    }
  if (w.tier)
    for (const piece of PIECES) {
      const tier = tierOf(c, piece) + 1;
      if (tier > tiersOf() || tier > open) continue;
      const ranks = tierRanks(c, piece, holdings(save, choices));
      out.push(ranks > 0 ? { kind: 'tier', piece, ranks } : { kind: 'tier', piece });
    }
  if (w.skills) {
    const trainable = skillPointsInAll(c.classId) - (c.trained ?? 0);
    const reachable = (up: Upgrade) => pointsNeeded(c, up).trains <= trainable;
    for (const id of CLASS_SKILLS[c.classId]) {
      const up: Upgrade = { kind: 'skill', skill: id };
      if (rankOf(c.skillRanks, id) < SKILL_MAX_RANK && skillOk(id) && reachable(up)) out.push(up);
      for (const alt of alterationsOf(id)) {
        const a: Upgrade = { kind: 'alter', skill: alt.id };
        if (!c.skills.includes(alt.id) && skillOk(alt.id) && reachable(a)) out.push(a);
      }
    }
  }
  // A perk whose foot is held and that is not at its top; what it takes is its price, waited for like any other.
  if (w.perks) for (const id of PERK_IDS) if (perkOpen(c, id) && perkRank(c, id) < PERKS[id].max) out.push({ kind: 'perk', perk: id });
  // The Pentagram: every pact offered and not bound (only once a demon has answered), and the grafts that are surely
  // a step up (a stone of the place's own kind and a higher tier: the lines stay lit), never a kind change.
  const p = c.penta;
  if (w.penta && p) {
    for (const pact of p.pacts ?? []) if (p.bound !== pact.id) out.push({ kind: 'pact', pact: pact.id });
    for (const g of stepUps(p)) out.push({ kind: 'graft', place: g.place, id: g.id });
  }
  return out;
}

/**
 * How many ranks of each of a piece's lines past its tier's top to weigh with its next tier: none unless every
 * line stands at the top (the tier is then all that holds them back) and the band beyond is open; else as many
 * as what the climber holds pays for after the tier, and at least one.
 */
function tierRanks(c: Character, piece: Piece, have: Holdings): number {
  const all = GEAR_LINES[c.classId].filter((l) => l.piece === piece);
  const lines = tierLines(c, piece);
  const cap = pieceCap(c, piece);
  const tier = tierOf(c, piece) + 1;
  if (!lines.length || all.some((l) => (c.ranks[l.id] ?? 0) < cap) || bandOf(cap + 1) > bandsOpen(c)) return 0;
  const top = rankCap(tier);
  const wallet = { mats: { ...have.mats }, gold: have.gold };
  const t = tierCost(tier);
  payMats(wallet, tier, 'boss', Math.min(t.n, canPay(wallet, tier, 'boss')));
  payMats(wallet, tier, 'chest', Math.min(tierChest(tier).n, canPay(wallet, tier, 'chest')));
  let k = 0;
  // Each rank in turn as buying steps (`rankAfter`: under the moon the Ascended ranks are passed in one step).
  for (let rank = rankAfter(c, cap); rank <= top; rank = rankAfter(c, rank)) {
    for (const l of lines) {
      const r = rankCost(c.classId, l, rank);
      const band = bandOf(rank);
      const up = upPays(rank);
      if (wallet.gold < r.gold || canPay(wallet, band, l.role, up) < r.n || (r.rares > 0 && canPay(wallet, band, 'rare', up) < r.rares)) return Math.max(1, k);
      wallet.gold -= r.gold;
      payMats(wallet, band, l.role, r.n, up);
      if (r.rares > 0) payMats(wallet, band, 'rare', r.rares, up);
    }
    k++;
  }
  return Math.max(1, k);
}

/** A piece's lines whose ranks a tier upgrade weighs: all of them (past a cap a rank still adds crit or skill damage). */
function tierLines(c: Character, piece: Piece): LineDef[] {
  return GEAR_LINES[c.classId].filter((l) => l.piece === piece);
}

/** The rank a line stands at after `n` more ranks bought from `from`, each as buying steps (`rankAfter`). */
function ranksOn(c: Pick<Character, 'towers'>, from: number, n: number): number {
  let rank = from;
  for (let i = 0; i < n; i++) rank = rankAfter(c, rank);
  return rank;
}

/**
 * How many ranks of each of a piece's lines what the climber holds pays for now, bought a rank of each line in
 * turn as far as the piece's tier and the open bands allow: the `ranks` upgrade. Lines with none are left out.
 */
function payableRanks(c: Character, piece: Piece, have: Holdings, lineOk: (id: string) => boolean): Record<string, number> {
  const lines = GEAR_LINES[c.classId].filter((l) => l.piece === piece && lineOk(l.id));
  const open = bandsOpen(c);
  const cap = Math.min(pieceCap(c, piece), open >= tiersOf() ? maxRank() : bandTop(open));
  const wallet = { mats: { ...have.mats }, gold: have.gold };
  const out: Record<string, number> = {};
  const now: Character = { ...c, ranks: { ...c.ranks } };
  let moved = true;
  while (moved) {
    moved = false;
    for (const l of lines) {
      const rank = rankAfter(c, now.ranks[l.id] ?? 0);
      if (rank > cap) continue;
      const r = rankCost(c.classId, l, rank);
      const band = bandOf(rank);
      const up = upPays(rank);
      if (wallet.gold < r.gold || canPay(wallet, band, l.role, up) < r.n || (r.rares > 0 && canPay(wallet, band, 'rare', up) < r.rares)) continue;
      wallet.gold -= r.gold;
      payMats(wallet, band, l.role, r.n, up);
      if (r.rares > 0) payMats(wallet, band, 'rare', r.rares, up);
      out[l.id] = (out[l.id] ?? 0) + 1;
      now.ranks[l.id] = rank;
      moved = true;
    }
  }
  return out;
}

/** A price in materials: `n` of band `band`'s material of a kind (other towers' stand in, `paidWith`; earlier towers' only when `up` is not false: `upPays`). */
export interface MatPrice {
  kind: MatKind;
  band: number;
  mat: string;
  n: number;
  up?: boolean;
}

/** What an upgrade costs: experience, gold, materials, and how many trainings that includes. */
export interface Cost {
  xp: number;
  gold: number;
  mats: MatPrice[];
  trains: number;
  /** Trophies of the Hunt a perk takes, by the monster kind that drops them. */
  trophies?: [type: EnemyType, n: number][];
  /** The Pentagram's: dust a graft takes, soul power a bind. */
  dust?: number;
  soul?: number;
}

export function costOf(up: Upgrade, c: Character): Cost {
  const cost: Cost = { xp: 0, gold: 0, mats: [], trains: 0 };
  switch (up.kind) {
    case 'level':
      cost.xp = xpToNext(c.level);
      break;
    case 'rank': {
      const line = lineOf(c.classId, up.line);
      const next = nextRank(c, up.line);
      // A retained answer may include an upgrade that is already complete.
      if (!line || !next) break;
      cost.gold = next.gold;
      cost.mats.push({ kind: line.role, band: next.band, mat: next.mat, n: next.n, up: next.up });
      if (next.rares > 0) cost.mats.push({ kind: 'rare', band: next.band, mat: next.rare, n: next.rares, up: next.up });
      break;
    }
    case 'ranks':
    case 'tier': {
      if (up.kind === 'tier') {
        const tier = tierOf(c, up.piece) + 1;
        const t = tierCost(tier);
        cost.mats.push({ kind: 'boss', band: tier, mat: t.mat, n: t.n });
        const chest = tierChest(tier);
        if (chest.n > 0) cost.mats.push({ kind: 'chest', band: tier, mat: chest.mat, n: chest.n });
      }
      // The ranks weighed with it, each line's from where it stands.
      const add = (m: MatPrice) => {
        // Merged, a price takes an earlier tower's material only if each of its ranks does (`upPays`).
        const same = cost.mats.find((x) => x.kind === m.kind && x.band === m.band && x.mat === m.mat);
        if (same) {
          same.n += m.n;
          same.up = same.up !== false && m.up !== false;
        } else cost.mats.push(m);
      };
      for (const l of up.kind === 'ranks' ? GEAR_LINES[c.classId].filter((x) => x.piece === up.piece) : tierLines(c, up.piece))
        for (let i = 1, rank = rankAfter(c, c.ranks[l.id] ?? 0); i <= (up.kind === 'ranks' ? (up.lines[l.id] ?? 0) : (up.ranks ?? 0)); i++, rank = rankAfter(c, rank)) {
          const r = rankCost(c.classId, l, rank);
          cost.gold += r.gold;
          add({ kind: l.role, band: bandOf(rank), mat: r.mat, n: r.n, up: upPays(rank) });
          if (r.rares > 0) add({ kind: 'rare', band: bandOf(rank), mat: r.rare, n: r.rares, up: upPays(rank) });
        }
      break;
    }
    case 'skill':
    case 'alter': {
      const { trains } = pointsNeeded(c, up);
      cost.trains = trains;
      for (let i = 0; i < trains; i++) {
        const t = trainCost((c.trained ?? 0) + i, c.level);
        cost.xp += t.xp;
        cost.gold += t.gold;
      }
      break;
    }
    case 'perk': {
      const price = perkPrice(up.perk, perkRank(c, up.perk) + 1);
      cost.gold = price.gold;
      cost.trophies = price.trophies;
      break;
    }
    case 'pact':
      if (c.penta) cost.soul = bindCost(c.penta, up.pact);
      break;
    case 'graft': {
      const s = c.penta && stoneById(c.penta, up.id);
      if (s) cost.dust = graftCost(s);
      break;
    }
  }
  return cost;
}

/** What the climber holds to pay with, as the waits read it. */
export type Holdings = Pick<Character, 'mats'> & { xp: number; gold: number; trophies?: Record<string, number>; dust?: number; soul?: number };

/** What the climber has to pay with: experience, gold (less what is kept) and materials (less the rares, if kept). */
export function holdings(save: Save, choices: WeighChoices = WEIGH_ALL): Holdings {
  const c = save.chars[save.classId!];
  const mats = { ...c.mats };
  if (choices.keepRares) for (const t of TOWER_ORDER) delete mats[TOWER_MATS[t].rare];
  return { xp: c.xp, gold: Math.max(0, c.gold - (choices.keepGold ?? 0)), mats, trophies: { ...c.trophies }, dust: c.penta?.dust ?? 0, soul: c.penta?.soul ?? 0 };
}

/** What a climb earns a minute: experience, gold and each material (a forecast's figures). */
export interface Income {
  xpPerMinute: number;
  goldPerMinute: number;
  matsPerMinute: Record<string, number>;
  /** Trophies a minute, by monster kind: only a hunt brings any. */
  trophiesPerMinute?: Record<string, number>;
}

/** What is still missing to pay for a cost, by resource; empty when it can be paid now. */
export function shortOf(cost: Cost, have: Holdings): { xp: number; gold: number; mats: MatPrice[]; trophies: [type: EnemyType, n: number][]; dust: number; soul: number } {
  return {
    dust: Math.max(0, (cost.dust ?? 0) - (have.dust ?? 0)),
    soul: Math.max(0, (cost.soul ?? 0) - (have.soul ?? 0)),
    xp: Math.max(0, cost.xp - have.xp),
    gold: Math.max(0, cost.gold - have.gold),
    mats: cost.mats.map((m) => ({ ...m, n: Math.max(0, m.n - canPay(have, m.band, m.kind, m.up)) })).filter((m) => m.n > 0),
    trophies: (cost.trophies ?? []).map(([type, n]): [EnemyType, number] => [type, Math.max(0, n - (have.trophies?.[type] ?? 0))]).filter(([, n]) => n > 0),
  };
}

/** What a climb brings a minute of a material, counting the other towers' that pay for it (`paidWith`). */
const matRate = (m: MatPrice, income: Income) => paidWith(m.band, m.kind, m.up).reduce((r, [mat, per]) => r + (income.matsPerMinute[mat] ?? 0) / per, 0);

/** Everything a cost is short of, each with what a climb brings of it a minute and its name. */
function shortRates(cost: Cost, have: Holdings, income: Income): { missing: number; rate: number; need: string }[] {
  const short = shortOf(cost, have);
  return [
    { missing: short.xp, rate: income.xpPerMinute, need: 'Needs experience' },
    { missing: short.gold, rate: income.goldPerMinute, need: 'Needs gold' },
    ...short.mats.map((m) => ({ missing: m.n, rate: matRate(m, income), need: `Needs ${m.n === 1 ? (m.kind === 'boss' ? 'a' : '1') : m.n} ${MAT_NAME[m.mat]}` })),
    ...short.trophies.map(([type, n]) => ({ missing: n, rate: income.trophiesPerMinute?.[type] ?? 0, need: `Needs ${n} ${TROPHIES[type]}` })),
    // A climb's forecast does not count dust or soul power: what is short of them is out of reach here.
    { missing: short.dust, rate: 0, need: `Needs ${short.dust} dust` },
    { missing: short.soul, rate: 0, need: `Needs ${short.soul} soul power` },
  ].filter((x) => x.missing > 0);
}

/**
 * Minutes of climbing until an upgrade can be paid, at a climb's income: 0
 * when it can be paid now, null when something it needs does not come from
 * this climb (a material that does not drop here, a boss drop when the climb
 * does not clear, a trophy when it is no hunt).
 */
export function waitFor(cost: Cost, have: Holdings, income: Income): number | null {
  let wait = 0;
  for (const x of shortRates(cost, have, income)) {
    if (!(x.rate > 0)) return null;
    wait = Math.max(wait, x.missing / x.rate);
  }
  return wait;
}

/** What an upgrade still needs that a climb here does not bring, in a few words ("Needs a Beacon Lens"), or null. */
export function outOfReach(cost: Cost, have: Holdings, income: Income): string | null {
  return shortRates(cost, have, income).find((x) => !(x.rate > 0))?.need ?? null;
}

/**
 * Minutes until an upgrade can be paid when what it takes comes from more
 * than one kind of climb (a perk's trophies from hunts in two towers, its
 * gold from wherever pays best): each thing short is gathered where it comes
 * fastest, one place after another, so the waits of the places add up. Null
 * when something comes from none of them.
 */
export function waitAcross(cost: Cost, have: Holdings, incomes: Income[]): number | null {
  const at = incomes.map(() => 0);
  const lists = incomes.map((income) => shortRates(cost, have, income));
  const n = lists[0]?.length ?? 0;
  if (!incomes.length) return shortRates(cost, have, { xpPerMinute: 0, goldPerMinute: 0, matsPerMinute: {} }).length ? null : 0;
  for (let i = 0; i < n; i++) {
    let best = -1;
    for (let k = 0; k < lists.length; k++) if (lists[k][i].rate > 0 && (best < 0 || lists[k][i].rate > lists[best][i].rate)) best = k;
    if (best < 0) return null;
    at[best] = Math.max(at[best], lists[best][i].missing / lists[best][i].rate);
  }
  return at.reduce((a, b) => a + b, 0);
}

/** What an upgrade needs that none of these climbs brings, in a few words, or null (`waitAcross`). */
export function outOfReachAcross(cost: Cost, have: Holdings, incomes: Income[]): string | null {
  const lists = incomes.map((income) => shortRates(cost, have, income));
  const first = lists[0] ?? shortRates(cost, have, { xpPerMinute: 0, goldPerMinute: 0, matsPerMinute: {} });
  return first.find((_, i) => !lists.some((l) => l[i].rate > 0))?.need ?? null;
}

/**
 * Imagine an upgrade bought, on this save (a copy: it is changed): what the
 * climb reads changes (the level, a rank, a tier, a skill's rank, an
 * alteration and the training it took) and the price is not paid. A level's
 * new point is placed by `pointsAfter`.
 */
export function imagine(save: Save, up: Upgrade): void {
  const c = save.chars[save.classId!];
  switch (up.kind) {
    case 'level':
      c.level = Math.min(levelCap(c), c.level + 1);
      break;
    case 'rank':
      c.ranks = { ...c.ranks, [up.line]: rankAfter(c, c.ranks[up.line] ?? 0) };
      break;
    case 'ranks':
      c.ranks = { ...c.ranks, ...Object.fromEntries(Object.entries(up.lines).map(([id, n]) => [id, ranksOn(c, c.ranks[id] ?? 0, n)])) };
      break;
    case 'tier':
      if (up.ranks) {
        // The lines its price counts: those not at their cap, asked before the tier changes anything.
        const lines = tierLines(c, up.piece);
        c.tiers = { ...c.tiers, [up.piece]: tierOf(c, up.piece) + 1 };
        c.ranks = { ...c.ranks, ...Object.fromEntries(lines.map((l) => [l.id, Math.min(pieceCap(c, up.piece), ranksOn(c, c.ranks[l.id] ?? 0, up.ranks!))])) };
      } else c.tiers = { ...c.tiers, [up.piece]: tierOf(c, up.piece) + 1 };
      break;
    case 'skill': {
      c.trained = (c.trained ?? 0) + pointsNeeded(c, up).trains;
      c.skillRanks = { ...c.skillRanks, [up.skill]: rankOf(c.skillRanks, up.skill) + 1 };
      break;
    }
    case 'alter': {
      c.trained = (c.trained ?? 0) + pointsNeeded(c, up).trains;
      c.skills = tidySkills(c.classId, [...c.skills, up.skill]);
      break;
    }
    case 'perk':
      c.perks = { ...c.perks, [up.perk]: perkRank(c, up.perk) + 1 };
      break;
    case 'pact':
    case 'graft': {
      // The board is copied before it is changed: a save copied shallowly shares it.
      if (!c.penta) break;
      const p = structuredClone(c.penta);
      c.penta = p;
      if (up.kind === 'pact') {
        const price = bindCost(p, up.pact);
        p.soul = (p.soul ?? 0) + price;
        if (!bind(p, up.pact)) p.soul -= price;
      } else {
        const s = stoneById(p, up.id);
        const price = s ? graftCost(s) : 0;
        p.dust += price;
        if (!graft(p, up.place, up.id)) p.dust -= price;
      }
      break;
    }
  }
}

/**
 * Imagine an upgrade bought and paid for, on this save (a copy: it is
 * changed): `imagine`, and its price (`costOf`) taken from what the climber
 * holds, as buying it would. Meditation's path pays each step so the next
 * one waits for what it spent. What is short is taken down to none: a path
 * pays a step only once it has waited for it.
 */
export function buyImagined(save: Save, up: Upgrade): void {
  const c = save.chars[save.classId!];
  const cost = costOf(up, c);
  imagine(save, up);
  c.xp = Math.max(0, c.xp - cost.xp);
  c.gold = Math.max(0, c.gold - cost.gold);
  for (const m of cost.mats) payMats(c, m.band, m.kind, Math.min(m.n, canPay(c, m.band, m.kind, m.up)), m.up);
  if (cost.trophies?.length) {
    const trophies = { ...c.trophies };
    for (const [type, n] of cost.trophies) {
      trophies[type] = Math.max(0, (trophies[type] ?? 0) - n);
      if (!trophies[type]) delete trophies[type];
    }
    c.trophies = trophies;
  }
  if (c.penta && (cost.dust || cost.soul)) {
    c.penta.dust = Math.max(0, c.penta.dust - (cost.dust ?? 0));
    c.penta.soul = Math.max(0, (c.penta.soul ?? 0) - (cost.soul ?? 0));
  }
}

/** Why an upgrade cannot be bought now, in words, or null: what the climber holds must pay its whole price (`costOf`), trainings included. */
export function purchaseProblem(g: Game, up: Upgrade): string | null {
  const c = hero(g);
  if (boughtAlready(up, c)) return 'Bought already.';
  const short = shortOf(costOf(up, c), holdings(g.save));
  if (short.xp > 0) return 'Needs more experience.';
  if (short.gold > 0) return 'Needs more gold.';
  if (short.mats.length) return `Needs ${short.mats[0].n} more ${MAT_NAME[short.mats[0].mat]}.`;
  if (short.trophies.length) return `Needs ${short.trophies[0][1]} more ${TROPHIES[short.trophies[0][0]]}.`;
  if (short.dust > 0) return `Needs ${short.dust} more dust.`;
  if (short.soul > 0) return `Needs ${short.soul} more soul power.`;
  return null;
}

/** A row that can no longer be bought because the climber has it: a level past the cap, an alteration learned, a pact bound. */
function boughtAlready(up: Upgrade, c: Character): boolean {
  if (up.kind === 'rank') return !nextRank(c, up.line);
  if (up.kind === 'level') return c.level >= levelCap(c);
  if (up.kind === 'alter') return c.skills.includes(up.skill);
  if (up.kind === 'pact') return c.penta?.bound === up.pact;
  return false;
}

/**
 * Buy an upgrade for real, as the player asks from meditation's answer (the owner's call, 2026-12-16: a press
 * there buys; nothing is ever bought without one). It goes through the player's own actions (`levelUp`, `buyRank`,
 * `tierUp`, `train`, `rankUp`, `learn`, `buyPerk`, `bind`, `graft`), so it is what `buyImagined` imagines (a test
 * holds them equal), and a level's point is placed where the upgrade says (`pointsAfter`). All of it or none: when
 * any part is refused the climber is put back as they were. Says what stopped it, or null when it is bought.
 */
export function purchase(g: Game, up: Upgrade): string | null {
  const problem = purchaseProblem(g, up);
  if (problem) return problem;
  const classId = g.save.classId!;
  const before = structuredClone(g.save.chars[classId]);
  const c = hero(g);
  const ok = ((): boolean => {
    switch (up.kind) {
      case 'level': {
        const points = pointsAfter(up, c.points);
        if (levelUp(g)) return false;
        // The point goes where the row says; with points still waiting to be placed it stays the player's to place.
        applyBuild(g, { points });
        return true;
      }
      case 'rank':
        return buyRank(g, up.line);
      case 'ranks':
        return Object.entries(up.lines).every(([id, n]) => Array.from({ length: n }).every(() => buyRank(g, id)));
      case 'tier': {
        const lines = tierLines(c, up.piece);
        if (!tierUp(g, up.piece)) return false;
        // The ranks weighed with it, each line as far as the piece's new cap lets it go, as `imagine` counts them.
        for (const l of lines) for (let i = 0; i < (up.ranks ?? 0); i++) if (!buyRank(g, l.id)) break;
        return true;
      }
      case 'skill':
      case 'alter': {
        for (let i = pointsNeeded(c, up).trains; i > 0; i--) if (train(g)) return false;
        return (up.kind === 'skill' ? rankUp(g, up.skill) : learn(g, up.skill)) === null;
      }
      case 'perk':
        return buyPerk(g, up.perk);
      case 'pact':
        return !!c.penta && bind(c.penta, up.pact);
      case 'graft':
        return !!c.penta && graft(c.penta, up.place, up.id);
    }
  })();
  if (!ok) {
    g.save.chars[classId] = before;
    return 'It could not be bought.';
  }
  return null;
}

/** What `minutes` of climbing at a climb's income adds to what the climber holds, on this save (a copy: it is changed). */
export function earn(save: Save, income: Income, minutes: number): void {
  if (!(minutes > 0)) return;
  const c = save.chars[save.classId!];
  c.xp += income.xpPerMinute * minutes;
  c.gold += income.goldPerMinute * minutes;
  const mats = { ...c.mats };
  for (const [m, rate] of Object.entries(income.matsPerMinute)) mats[m] = (mats[m] ?? 0) + rate * minutes;
  c.mats = mats;
  const brought = Object.entries(income.trophiesPerMinute ?? {});
  if (brought.length) {
    const trophies = { ...c.trophies };
    for (const [t, rate] of brought) trophies[t] = (trophies[t] ?? 0) + rate * minutes;
    c.trophies = trophies;
  }
}

/**
 * The points to climb with once an upgrade is bought: a level gives
 * `POINTS_PER_LEVEL` more, in its `point` when it names one, else placed in
 * the stats `points` already favours (by their shares, the most-held first),
 * so the level is weighed with its point in use; anything else leaves the
 * points as they are.
 */
export function pointsAfter(up: Upgrade | null, points: Record<PointId, number>): Record<PointId, number> {
  if (up?.kind !== 'level') return points;
  const out = { ...points };
  if (up.point) {
    out[up.point] += POINTS_PER_LEVEL;
    return out;
  }
  const order = [...POINT_IDS].sort((a, b) => points[b] - points[a]);
  for (let i = 0; i < POINTS_PER_LEVEL; i++) out[order[i % order.length]]++;
  return out;
}

/**
 * The rank a line reaches with `n` more ranks, in words: "39", or "37 → 50" when buying passes the Ascended ranks
 * under the moon (`rankAfter`; playtest Blood Moon round 3: "Seals 39" bought 37 → 50).
 */
function rankSpan(c: Character, from: number, n: number): string {
  const to = ranksOn(c, from, n);
  return to === from + n ? `${to}` : `${from} → ${to}`;
}

/** An upgrade in words: what it is called once bought ("Edge 7", "Level 15", "Rend") and how many trainings it takes first. */
export function upgradeName(up: Upgrade, c: Character): { name: string; trains: number } {
  const trains = pointsNeeded(c, up).trains;
  switch (up.kind) {
    case 'level':
      return { name: `Level ${c.level + 1}`, trains };
    case 'rank':
      return { name: `${lineOf(c.classId, up.line)?.name ?? up.line} ${rankSpan(c, c.ranks[up.line] ?? 0, 1)}`, trains };
    case 'ranks':
      return { name: `${CLASSES[c.classId].pieces[up.piece].name}: ${Object.entries(up.lines).map(([id, n]) => `${lineOf(c.classId, id)?.name ?? id} ${rankSpan(c, c.ranks[id] ?? 0, n)}`).join(', ')}`, trains };
    case 'tier':
      return { name: `${tierName(c, up.piece, tierOf(c, up.piece) + 1)}${up.ranks ? ` + ${up.ranks} rank${up.ranks === 1 ? '' : 's'} a line` : ''}`, trains };
    case 'skill':
      return { name: `${SKILLS[up.skill]?.name ?? up.skill} ${rankOf(c.skillRanks, up.skill) + 1}`, trains };
    case 'alter': {
      // An alteration says whose skill it changes: "Unbroken (Second Wind)" (playtest round 1, ux T9).
      const base = SKILLS[SKILLS[up.skill]?.alters ?? '']?.name;
      return { name: `${SKILLS[up.skill]?.name ?? up.skill}${base ? ` (${base})` : ''}`, trains };
    }
    case 'perk':
      return { name: PERKS[up.perk].max > 1 ? `${PERKS[up.perk].name} ${perkRank(c, up.perk) + 1}` : PERKS[up.perk].name, trains };
    case 'pact': {
      const pact = c.penta && pactOf(c.penta, up.pact);
      return { name: `Bind ${PACTS[up.pact].name}${pact ? ` · ${pactText(pact)}` : ''}`, trains };
    }
    case 'graft': {
      const s = c.penta && stoneById(c.penta, up.id);
      return { name: s ? `Graft ${STONES[s.kind].name} ${ROMAN[s.tier] ?? s.tier}` : 'Graft', trains };
    }
  }
}

/**
 * Where an upgrade is bought in the Upgrades window (meditation's Show opens it there): the page, and the skill,
 * piece or perk it is on. An alteration is on its skill's page: it opened on the first skill once, which cost a
 * player three skill points (ux T9, room-bugs T6).
 */
export function upgradeHome(
  up: Upgrade,
  classId: Character['classId'],
): { page: 'char' | 'skills' | 'gear' | 'hunt' | 'pentagram'; skill?: string; piece?: Piece; perk?: PerkId; tab?: 'stones' | 'pacts'; place?: number; stone?: number } {
  switch (up.kind) {
    case 'pact':
      return { page: 'pentagram', tab: 'pacts' };
    case 'graft':
      return { page: 'pentagram', tab: 'stones', place: up.place, stone: up.id };
    case 'level':
      return { page: 'char' };
    case 'perk':
      return { page: 'hunt', perk: up.perk };
    case 'skill':
      return { page: 'skills', skill: up.skill };
    case 'alter':
      return { page: 'skills', skill: SKILLS[up.skill]?.alters ?? up.skill };
    case 'tier':
    case 'ranks':
      return { page: 'gear', piece: up.piece };
    case 'rank':
      return { page: 'gear', piece: lineOf(classId, up.line)?.piece ?? 'weapon' };
  }
}

/** Whether the climber has bought an upgrade since `then` (a copy of the climber when it was weighed). */
export function boughtSince(up: Upgrade, then: Character, now: Character): boolean {
  switch (up.kind) {
    case 'level':
      return now.level > then.level;
    case 'rank':
      return (now.ranks[up.line] ?? 0) > (then.ranks[up.line] ?? 0);
    case 'ranks':
      return Object.entries(up.lines).every(([id, n]) => (now.ranks[id] ?? 0) >= ranksOn(then, then.ranks[id] ?? 0, n));
    case 'tier':
      return tierOf(now, up.piece) > tierOf(then, up.piece);
    case 'skill':
      return rankOf(now.skillRanks, up.skill) > rankOf(then.skillRanks, up.skill);
    case 'alter':
      return now.skills.includes(up.skill) && !then.skills.includes(up.skill);
    case 'perk':
      return perkRank(now, up.perk) > perkRank(then, up.perk);
    case 'pact':
      return now.penta?.bound === up.pact && then.penta?.bound !== up.pact;
    case 'graft':
      return now.penta?.board[up.place] === up.id && then.penta?.board[up.place] !== up.id;
  }
}

/**
 * What the climber has bought since `then` (a copy of the climber when an
 * answer was found), named as it stands now ("Level 15", "Edge 7", "Rend"),
 * and whether the points have moved: the kept answer says it was made before
 * these.
 */
export function changedSince(then: Character, now: Character): { bought: string[]; points: boolean } {
  const bought: string[] = [];
  if (now.level > then.level) bought.push(`Level ${now.level}`);
  for (const l of GEAR_LINES[now.classId]) if ((now.ranks[l.id] ?? 0) > (then.ranks[l.id] ?? 0)) bought.push(`${l.name} ${now.ranks[l.id]}`);
  for (const p of PIECES) if (tierOf(now, p) > tierOf(then, p)) bought.push(tierName(now, p, tierOf(now, p)));
  for (const id of CLASS_SKILLS[now.classId]) {
    const r = rankOf(now.skillRanks, id);
    if (r > rankOf(then.skillRanks, id)) bought.push(`${SKILLS[id]?.name ?? id} ${r}`);
  }
  for (const id of now.skills) if (!then.skills.includes(id)) bought.push(SKILLS[id]?.name ?? id);
  for (const id of PERK_IDS) if (perkRank(now, id) > perkRank(then, id)) bought.push(PERKS[id].max > 1 ? `${PERKS[id].name} ${perkRank(now, id)}` : PERKS[id].name);
  return { bought, points: POINT_IDS.some((s) => (now.points[s] ?? 0) !== (then.points[s] ?? 0)) };
}

/** A piece at a tier, as the list says it: "Engraved sword". */
function tierName(c: Pick<Character, 'classId'>, piece: Piece, tier: number): string {
  return `${lookName(c.classId, piece, tier)} ${CLASSES[c.classId].pieces[piece].short.replace(/^the /, '')}`;
}

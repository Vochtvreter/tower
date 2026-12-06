// The Upgrades rework (the "Upgrades Menu" design and docs/material-rework.md),
// played on the real engine: fixed gear per class whose stats come from upgrade
// lines bought with materials and gold, no item finds. Run by
// scripts/rework-sim.cjs.
// Nothing in src/ changes: the gear is four made-up item kinds put into
// ITEM_KINDS, rewritten after every purchase, so combat reads them as it reads
// any item. Materials drop on real kills (run.dying) from a separate seeded
// generator, so the game's own dice are not disturbed.
import { autoplay, buildWorth, manage, overrideBotOrder } from '../src/game/bot';
import { canUse, itemRank } from '../src/game/items';
import { CLASS_IDS, ENEMIES, ITEM_KINDS, SKILL_ROWS, POINT_VALUE, RARITY_MULT, TIER_SCALE, TIER_SCALE_SOFT, TOWERS, TOWER_ORDER, floorDepth, hitSize, xpToNext } from '../src/game/data';
import { allocate, beginClimb, chooseClass, enterTower, hero, heroStats, newGame, step, towerOpen, unspentPoints } from '../src/game/sim';
import { simulate } from '../src/game/forecast';
import { applyTuning } from '../src/game/tuning';
import type { Tuning } from '../src/game/tuning';
import { meditateNow } from '../src/game/optimize';
import { playJourney } from '../src/game/progression';
import type { ClassId, Game, Item, Save, Slot, StatId } from '../src/game/types';

/* ------------------------------------------------------------------ */
/* The design                                                          */
/* ------------------------------------------------------------------ */

export type Role = 'offense' | 'defense' | 'swift' | 'arcane';
type Piece = 'weapon' | 'offhand' | 'armor';
type Stat = 'health' | 'armor' | 'power' | 'speed' | 'crit' | 'regen';
type FxId = string;

/** What each tower's materials are for. Every tower has one material per role; the Spire splits flow into two. */
export const MATS: Record<string, Record<Role | 'rare' | 'boss', string>> = {
  crooked: { offense: 'iron', defense: 'hide', swift: 'gel', arcane: 'wick', rare: 'lantern', boss: 'glyph' },
  fangs: { offense: 'fang', defense: 'granite', swift: 'sinew', arcane: 'sinew', rare: 'heartstone', boss: 'broodsilk' },
  beacon: { offense: 'pearl', defense: 'shell', swift: 'stormgel', arcane: 'stormgel', rare: 'locket', boss: 'lens' },
  ziggurat: { offense: 'scarab', defense: 'linen', swift: 'sunstone', arcane: 'sunstone', rare: 'sundisc', boss: 'crown' },
  needle: { offense: 'glass', defense: 'stariron', swift: 'voidsilk', arcane: 'voidsilk', rare: 'fallenstar', boss: 'ember' },
};
/** The drop table: a monster's common, and its rare if it has one. */
export const DROPS: Record<string, string[]> = {
  slime: ['gel'], bat: ['hide'], bones: ['iron'], wraith: ['wick', 'lantern'], warden: ['glyph'],
  spider: ['fang'], serpent: ['sinew'], gargoyle: ['granite', 'heartstone'], matriarch: ['broodsilk'],
  jelly: ['stormgel'], crab: ['shell'], drowned: ['pearl', 'locket'], keeper: ['lens'],
  scarab: ['scarab'], mummy: ['linen'], priest: ['sunstone', 'sundisc'], king: ['crown'],
  glass: ['glass'], eye: ['voidsilk'], herald: ['stariron', 'fallenstar'], eclipse: ['ember'],
};
/**
 * Each common's yield on the way up through its own tower in the rework, for
 * each class (measured with rework-sim.cjs --calibrate: deeper floors drop
 * more, so these are not docs/drop-economy.md's figures). Costs are sized
 * from these, per class: the classes kill at very different rates (the
 * Spellwright about seven times the Knight in the Ziggurat), so one price for
 * both leaves one of them buying a tower ahead.
 */
export const YIELD: Record<string, Record<string, number>> = {
  knight: {
    iron: 118, hide: 120, gel: 59, wick: 57, fang: 117, sinew: 110, granite: 85, pearl: 42,
    shell: 72, stormgel: 44, scarab: 35, linen: 43, sunstone: 30, glass: 100, voidsilk: 75, stariron: 46,
  },
  spellwright: {
    iron: 166, hide: 163, gel: 85, wick: 88, fang: 149, sinew: 153, granite: 109, pearl: 55,
    shell: 110, stormgel: 69, scarab: 327, linen: 287, sunstone: 163, glass: 218, voidsilk: 149, stariron: 110,
  },
};

interface Line { id: string; piece: Piece; role: Role; stats?: Partial<Record<Stat, number>>; fx?: [FxId, number] }
/** Speed and the skill lines are worth this much more than the item kinds they come from, so the flow materials buy something that counts. */
const SWIFT = 1.75, ARCANE = 1.75;
export const LINES: Record<string, Line[]> = {
  knight: [
    { id: 'edge', piece: 'weapon', role: 'offense', stats: { power: 9.9 } },
    { id: 'balance', piece: 'weapon', role: 'swift', stats: { speed: 0.11 * SWIFT } },
    { id: 'point', piece: 'weapon', role: 'offense', stats: { crit: 5 } },
    { id: 'facing', piece: 'offhand', role: 'defense', stats: { armor: 24 } },
    { id: 'sigil', piece: 'offhand', role: 'arcane', fx: ['haste', 0.025 * ARCANE] },
    { id: 'padding', piece: 'armor', role: 'defense', stats: { health: 80 } },
    { id: 'mending', piece: 'armor', role: 'defense', stats: { regen: 1.4 } },
  ],
  spellwright: [
    { id: 'ink', piece: 'weapon', role: 'offense', stats: { power: 15 } },
    { id: 'binding', piece: 'weapon', role: 'swift', stats: { speed: 0.14 * SWIFT } },
    { id: 'margins', piece: 'weapon', role: 'offense', stats: { crit: 6 } },
    { id: 'wards', piece: 'offhand', role: 'arcane', fx: ['roomWard', 0.03 * ARCANE] },
    { id: 'seals', piece: 'offhand', role: 'arcane', fx: ['spellPower', 0.06 * ARCANE] },
    { id: 'lining', piece: 'armor', role: 'defense', stats: { health: 64 } },
    { id: 'weave', piece: 'armor', role: 'defense', stats: { armor: 14 } },
  ],
};
/**
 * Each piece's forms: the effect and stat cost of one of today's item kinds for
 * its slot, chosen freely at the gate (the build choice today's kinds give).
 * A form's effect is half strength at first and grows by signature steps,
 * `sigSteps` per tower, each bought with one of that tower's rares, to its
 * kind's full effect once all are bought. (Growing past it made the mace,
 * damage from armor, carry the Knight through the Ziggurat in half the time.)
 */
export const FORMS: Record<string, Record<Piece, string[]>> = {
  knight: { weapon: ['sword', 'axe', 'mace'], offhand: ['shield', 'buckler', 'horn'], armor: ['mail', 'harness', 'pilgrim'] },
  spellwright: { weapon: ['grimoire', 'folio', 'psalter'], offhand: ['codex', 'orb', 'aegis'], armor: ['robe', 'mantle', 'moss'] },
};
const ORIGINAL = Object.fromEntries(Object.entries(ITEM_KINDS).map(([k, v]) => [k, v]));
/** A form's effect, as a share of its item kind's: `form[0]` at first, `form[1]` with every signature step bought. */
const formStrength = (sig: number, d: Design) => d.form[0] + ((d.form[1] - d.form[0]) * sig) / (d.sigSteps * BANDS);
const PIECES: Piece[] = ['weapon', 'offhand', 'armor'];
/** The worn pieces are tier V uniques, so no find outranks them; their stats are divided by what that multiplies. */
const WORN = { hard: TIER_SCALE[4] * RARITY_MULT.unique, soft: TIER_SCALE_SOFT[4] * RARITY_MULT.unique };
const BANDS = TOWER_ORDER.length;
const SOFT = new Set<Stat>(['speed', 'crit']);

export interface Design {
  /** Gear at the top of band k is K times a tier-k common item (today's bot wears about 1.5 to 1.7x). */
  K: number;
  /** A band's ranks of a material's lines cost this share of the material's yield on the way up. */
  alpha: number;
  /** Ranks in a band: fewer means fewer, bigger upgrades. */
  ranks: number;
  /** Each rank costs this much more than the last within a band. */
  growth: number;
  /** Gold all of a band's ranks cost, per tower. */
  gold: number[];
  /** Commons on 1 in `common` kills, rares on 1 in `rare`; elites give `elite` commons and 5x the rare chance. */
  common: number;
  rare: number;
  elite: number;
  /** The kill of a monster that always drops its rare, counted since its last one (0: no guarantee). */
  pity: number;
  /** Each reforge multiplies the piece's lines by 1 + this. */
  reforge: number;
  /**
   * After a first clear: 'push' moves on at once (as today's bot does),
   * 'complete' farms until the band is bought, at most `farmCap` minutes.
   * 'goal' pushes like 'push', but after `stuck` minutes with no new floor it
   * sets an experience goal: `farmFor` minutes in the tower and with the split
   * that brought the most XP a minute so far (the newest tower or the one below,
   * the bot's split or all power and speed), as a player meditating for XP would.
   */
  mode: 'push' | 'complete' | 'goal';
  stuck: number;
  farmFor: number;
  farmCap: number;
  /** Later towers' materials of a role may pay for earlier bands' ranks. */
  downPay: boolean;
  /** Earlier towers' materials of a role pay for later bands at this many to one (0: not at all). */
  upPay: number;
  /** Drop chances grow with the floor: 0.4x on the first, 1.6x at the top (1x on average over a climb). */
  floorWeight: boolean;
  /** Gear at the start of band 1, as a share of K. */
  e0: number;
  /** K for each band, if they differ. */
  Kb?: number[];
  /** K for each band per class, if the classes differ (over Kb). */
  KbClass?: Record<string, number[]>;
  /** A band's ranks can only be bought once its tower is open. */
  gate: boolean;
  /** Experience from kills, as a share of the game's own (below 1: slower levels). */
  xpScale: number;
  /** On top of `xpScale`, per class (a class that kills slower can learn more from each kill). */
  xpClass?: Record<string, number>;
  /** The highest level in this set of towers (0: none). Experience past it is not kept. */
  levelCap: number;
  /**
   * A new level curve, as [game level, new level] points: the game's own XP
   * still decides the game level, and the climber's level (and so its stat
   * points) is read off this curve between the points. Empty: the game's.
   */
  levels: [number, number][];
  /** Every stat point is worth this many times the game's own. */
  pointScale: number;
  /** The yields costs are sized from, per class; defaults to YIELD. */
  yields?: Record<string, Record<string, number>>;
  /** Signature steps per tower for each piece, each bought with one of that tower's rares. */
  sigSteps: number;
  /** A form's effect with no signature steps and with all of them, as a share of its item kind's. */
  form: [number, number];
  /** Ranks past the last band (bought with the last tower's materials), each adding this share to its line. */
  ascend: number;
  ascendRanks: number;
  /** Changes to monsters' numbers (health, power, swing interval as multiples), by enemy id. */
  enemies?: Record<string, { hp?: number; power?: number; interval?: number; armor?: number }>;
  /** Armor piercing per class: the share of every monster's armor the class's hits ignore. */
  pierce?: Record<string, number>;
  /** Each stat point's worth times this, per stat (an experiment, e.g. { speed: 0.5 }). */
  pointMult?: Record<string, number>;
  /** Game dials laid over the game's numbers for this design (`applyTuning` in src/game/tuning.ts): ids or patterns to values. */
  tuning?: Tuning;
  /**
   * Spread points by meditating, as a player would: the game's own point
   * search (`meditateNow`) for the tower about to be climbed, on arriving and
   * again every `meditateEvery` levels; points gained in between go to the
   * split's heaviest stat. Off: the bot's fixed order (`ORDER` in bot.ts).
   */
  meditate?: boolean;
  meditateEvery?: number;
  /** How deeply to meditate (MEDITATION_SCALE: 0.5 brief, 1 deep). */
  meditateScale?: number;
  /**
   * What the meditating player meditates for: 'depth' always (the deepest
   * climbs), 'split' (the deepest while pushing, the most experience a minute
   * while farming), or 'wall' (as split, and also experience while pushing
   * when no split it tried clears the tower).
   */
  meditateGoal?: 'depth' | 'split' | 'wall';
  /**
   * The bot's point orders for this design, per class and tower, laid over the
   * game's (`ORDER` in bot.ts) while the design plays. The rework keeps its own:
   * fixed gear raised with materials wants other leans than found gear, and the
   * game's bot stays tuned for the game (`npm run balance`).
   */
  order?: Partial<Record<ClassId, Record<string, StatId[]>>>;
}

/**
 * The rework's point orders (2026-12-06, TEMPO_POWER 0.25 and the skill dials):
 * chosen tower by tower with `tune.cjs leans`, then checked on whole journeys
 * on fresh seeds, since levels gained in one tower carry into the next (the
 * Spellwright's power lean wins her Ziggurat alone but loses the journey).
 * Today's game keeps the bot's own `ORDER`, which `npm run balance` prefers.
 */
export const REWORK_ORDER: NonNullable<Design['order']> = {
  knight: {
    crooked: ['armor', 'power', 'speed', 'armor', 'power', 'speed', 'armor', 'armor'],
    fangs: ['health', 'armor', 'power', 'speed'],
    beacon: ['health', 'armor', 'power', 'speed'],
    ziggurat: ['armor', 'health', 'speed', 'armor', 'health', 'speed', 'armor', 'armor'],
    needle: ['health', 'armor', 'power', 'speed'],
  },
  spellwright: {
    crooked: ['power', 'health', 'speed', 'power', 'health', 'armor'],
    fangs: ['power', 'health', 'speed', 'power', 'health', 'speed', 'power', 'power'],
    beacon: ['health', 'armor', 'power', 'speed'],
    ziggurat: ['speed', 'power', 'health', 'speed', 'power', 'speed'],
    needle: ['health', 'armor', 'power', 'speed'],
  },
};
export const DEFAULT: Design = {
  K: 1.4, KbClass: { knight: [1.95, 1.58, 1.28, 0.9, 0.85], spellwright: [1.88, 1.64, 1.33, 1.7, 1.1] }, alpha: 0.9, ranks: 5, growth: 1.16, gold: [25e3, 130e3, 260e3, 575e3, 3.6e6],
  common: 4, rare: 90, elite: 3, pity: 90, reforge: 0.15, mode: 'push', stuck: 20, farmFor: 20, farmCap: 120, downPay: true,
  upPay: 3, floorWeight: true, e0: 0.6, xpScale: 1, levelCap: 0, levels: [], pointScale: 1, gate: true, sigSteps: 2, form: [0.3, 1.0], ascend: 0.04, ascendRanks: 15,
  order: REWORK_ORDER,
};

/** How big gear is at a rank (0 to 50), as a multiple of a tier I common item. */
function scaleAt(rank: number, d: Design, soft: boolean, classId: string): number {
  if (rank <= 0) return 0;
  const R = d.ranks;
  if (rank > R * BANDS) return scaleAt(R * BANDS, d, soft, classId) * Math.pow(1 + d.ascend, rank - R * BANDS);
  const T = soft ? TIER_SCALE_SOFT : TIER_SCALE;
  // Per-band sizes apply to the big stats only; speed, crit and skill power keep one rising curve (a smaller band must never lower them).
  const K = (k: number) => (soft ? d.K : (d.KbClass?.[classId]?.[k - 1] ?? d.Kb?.[k - 1] ?? d.K));
  const end = (k: number) => (k === 0 ? d.e0 * K(1) : K(k) * T[k - 1]);
  const k = Math.min(BANDS, Math.ceil(rank / R));
  const into = (rank - R * (k - 1)) / R;
  return end(k - 1) * Math.pow(end(k) / end(k - 1), into);
}

/** Material and gold for a line's rank (1 to 50). */
export function rankCost(classId: string, line: Line, rank: number, d: Design): { mat: string; n: number; gold: number } {
  const R = d.ranks;
  const k = Math.min(BANDS, Math.ceil(rank / R));
  const tower = TOWER_ORDER[k - 1];
  const mat = MATS[tower][line.role];
  const sharing = LINES[classId].filter((l) => MATS[tower][l.role] === mat).length;
  const sum = (Math.pow(d.growth, R) - 1) / (d.growth - 1);
  const j = rank - R * (k - 1);
  const base = (d.alpha * (d.yields ?? YIELD)[classId][mat]) / (sum * sharing);
  const goldBase = d.gold[k - 1] / (LINES[classId].length * sum);
  return { mat, n: Math.max(1, Math.round(base * Math.pow(d.growth, j - 1))), gold: Math.round(goldBase * Math.pow(d.growth, j - 1)) };
}

/* ------------------------------------------------------------------ */
/* The state, kept in the save so copies of the game carry it          */
/* ------------------------------------------------------------------ */

export interface Upgrades {
  ranks: Record<string, number>;
  sig: Record<Piece, number>;
  form: Record<Piece, string>;
  reforged: Record<Piece, number>;
  mats: Record<string, number>;
  gained: Record<string, number>;
  spent: Record<string, number>;
  /** Kills of each monster since its last rare. */
  dry: Record<string, number>;
  /** Kills on each floor of the tower being climbed (index 0 is floor 1). */
  kills: number[];
  /** The last meditation's answer: for which tower, at which level. */
  /** The last meditation: for which tower, level and goal asked (`want`), and the goal it settled on. */
  med?: { tower: string; level: number; points: Record<Stat4, number>; want?: 'depth' | 'xp'; goal?: 'depth' | 'xp' };
  /** Meditations run so far. */
  meditations?: number;
  /** Falls by the enemy that struck ("floor:type", floor from 1), reset each tower. */
  deaths: Record<string, number>;
  /** The game's own level and XP into it, kept here while the climber shows the new curve's level. */
  gameLevel: number;
  gameXp: number;
  bought: number;
  gold: number;
  rng: number;
}
type RwSave = Save & { rw: Upgrades };
const rw = (g: Game) => (g.save as RwSave).rw;

const SLOT_OF: Record<Piece | 'trinket', Slot> = { weapon: 'weapon', offhand: 'offhand', armor: 'armor', trinket: 'trinket' };
const KIND = (p: string) => `rw_${p}`;

function rng(u: Upgrades): number {
  // mulberry32
  let t = (u.rng = (u.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Write the climber's gear into the made-up kinds, from ranks, signatures and reforges. */
export function applyGear(g: Game, d: Design): boolean {
  const c = hero(g);
  const u = rw(g);
  const stats: Record<Piece | 'trinket', Partial<Record<Stat, number>>> = { weapon: {}, offhand: {}, armor: {}, trinket: {} };
  const fx: Partial<Record<FxId, number>> = {};
  for (const line of LINES[c.classId]) {
    const r = u.ranks[line.id] ?? 0;
    const mult = Math.pow(1 + d.reforge, u.reforged[line.piece]);
    for (const [s, v] of Object.entries(line.stats ?? {}) as [Stat, number][]) stats[line.piece][s] = (stats[line.piece][s] ?? 0) + (v * scaleAt(r, d, SOFT.has(s), c.classId) * mult) / WORN[SOFT.has(s) ? 'soft' : 'hard'];
    if (line.fx) fx[line.fx[0]] = (fx[line.fx[0]] ?? 0) + line.fx[1] * scaleAt(r, d, true, c.classId) * mult;
  }
  for (const p of PIECES) {
    const e = ORIGINAL[u.form[p]].effect;
    if (e) fx[e.id] = (fx[e.id] ?? 0) + e.value * formStrength(u.sig[p], d);
  }
  // One effect per kind: hand the effects out over the four pieces.
  const effects = (Object.entries(fx) as [FxId, number][]).filter(([, v]) => v > 0);
  const holders: (Piece | 'trinket')[] = ['weapon', 'offhand', 'armor', 'trinket'];
  holders.forEach((p, i) => {
    const e = effects[i];
    ITEM_KINDS[KIND(p)] = {
      id: KIND(p), slot: SLOT_OF[p], classId: '__rw' as ClassId, name: p, stats: stats[p],
      ...(e ? { effect: { id: e[0], value: e[1], text: '' } } : {}),
      cost: p === 'trinket' ? { stat: 'health', share: 0 } : ORIGINAL[u.form[p as Piece]].cost,
    } as (typeof ITEM_KINDS)[string];
  });
  pinGear(g);
  return effects.length <= holders.length;
}

/** Wear the made-up pieces and hold nothing else: there are no finds in the rework. */
function pinGear(g: Game) {
  const c = hero(g);
  const items: Item[] = (['weapon', 'offhand', 'armor', 'trinket'] as const).map((p, i) => ({ id: -1 - i, base: KIND(p), rarity: 'unique', tier: 5, quality: { stat: 'none', bonus: 1 } }) as unknown as Item);
  g.save.collection = items;
  c.equipment = Object.fromEntries(items.map((i) => [ITEM_KINDS[i.base].slot, i])) as Character['equipment'];
}
type Character = ReturnType<typeof hero>;

function pinned(g: Game): boolean {
  const e = hero(g).equipment;
  return g.save.collection.length === 4 && e.weapon?.id === -1 && e.offhand?.id === -2 && e.armor?.id === -3 && e.trinket?.id === -4;
}

/** Materials for a kill. */
function drop(g: Game, type: string, elite: boolean, boss: boolean, d: Design) {
  const u = rw(g);
  const floors = TOWERS[g.run!.towerId].floors.length;
  const w = d.floorWeight ? 0.4 + (1.2 * g.run!.floor) / Math.max(1, floors - 1) : 1;
  u.kills[g.run!.floor] = (u.kills[g.run!.floor] ?? 0) + 1;
  const [common, rare] = DROPS[type] ?? [];
  if (!common) return;
  const add = (m: string, n: number) => {
    u.mats[m] = (u.mats[m] ?? 0) + n;
    u.gained[m] = (u.gained[m] ?? 0) + n;
  };
  if (boss) return add(common, 1);
  if (elite && d.elite > 1) add(common, d.elite);
  else if (rng(u) < w / d.common) add(common, 1);
  if (rare) {
    u.dry[type] = (u.dry[type] ?? 0) + 1;
    const chance = elite && d.elite > 1 ? Math.min(1, (5 * w) / d.rare) : w / d.rare;
    if (rng(u) < chance || (d.pity > 0 && u.dry[type] >= d.pity)) {
      add(rare, 1);
      u.dry[type] = 0;
    }
  }
}

/* ------------------------------------------------------------------ */
/* Buying                                                              */
/* ------------------------------------------------------------------ */

/** Pay `n` of a role's material for band k: that band's own first, then later towers' if allowed. */
function pay(u: Upgrades, k: number, role: Role | 'rare' | 'boss', n: number, gold: number, d: Design, dryRun: boolean): boolean {
  if (u.gold < gold) return false;
  // Own band's material first, then later towers' one for one, then earlier towers' at upPay to one.
  const sources: [string, number][] = [];
  for (const t of TOWER_ORDER.slice(k - 1, d.downPay ? undefined : k)) sources.push([MATS[t][role], 1]);
  if (d.upPay > 0 && role !== 'rare' && role !== 'boss') for (const t of TOWER_ORDER.slice(0, k - 1).reverse()) sources.push([MATS[t][role], d.upPay]);
  const seen = new Set<string>();
  const list = sources.filter(([m]) => (seen.has(m) ? false : (seen.add(m), true)));
  let have = 0;
  for (const [m, rate] of list) have += Math.floor((u.mats[m] ?? 0) / rate);
  if (have < n) return false;
  if (dryRun) return true;
  let left = n;
  for (const [m, rate] of list) {
    const take = Math.min(left, Math.floor((u.mats[m] ?? 0) / rate));
    if (take <= 0) continue;
    u.mats[m] -= take * rate;
    u.spent[m] = (u.spent[m] ?? 0) + take * rate;
    left -= take;
  }
  u.gold -= gold;
  return true;
}

/** What a sensible player does with materials at the gate: raise the lowest lines first, then signatures and reforges. Returns purchases made. */
export function shop(g: Game, d: Design): number {
  const c = hero(g);
  const u = rw(g);
  u.gold = g.save.gold;
  let bought = 0;
  // The bands of the towers open so far (all of them if not gated).
  const open = d.gate ? TOWER_ORDER.filter((t) => towerOpen(g, t)).length : BANDS;
  for (let again = true; again; ) {
    again = false;
    const lines = [...LINES[c.classId]].sort((a, b) => (u.ranks[a.id] ?? 0) - (u.ranks[b.id] ?? 0));
    for (const line of lines) {
      const r = (u.ranks[line.id] ?? 0) + 1;
      if (r > d.ranks * BANDS + d.ascendRanks || Math.min(BANDS, Math.ceil(r / d.ranks)) > open) continue;
      const cost = rankCost(c.classId, line, r, d);
      if (pay(u, Math.min(BANDS, Math.ceil(r / d.ranks)), line.role, cost.n, cost.gold, d, false)) {
        u.ranks[line.id] = r;
        bought++;
        again = true;
        break;
      }
    }
  }
  for (const p of PIECES) {
    while (u.sig[p] < open * d.sigSteps && pay(u, Math.ceil((u.sig[p] + 1) / d.sigSteps), 'rare', 1, 0, d, false)) {
      u.sig[p]++;
      bought++;
    }
    while (u.reforged[p] < open && pay(u, u.reforged[p] + 1, 'boss', 1, 0, d, false)) {
      u.reforged[p]++;
      bought++;
    }
  }
  g.save.gold = u.gold;
  u.bought += bought;
  if (bought) applyGear(g, d);
  return bought;
}

/** Choose each piece's form by the bot's rule of thumb (buildWorth), among combinations the four pieces can carry. */
export function chooseForms(g: Game, d: Design) {
  const c = hero(g);
  const u = rw(g);
  const tower = TOWERS[g.run?.towerId ?? g.save.towerId];
  const heft = hitSize(floorDepth(tower, 7));
  const venom = tower.rule === 'stacking';
  const F = FORMS[c.classId];
  let best = { ...u.form }, worth = -1;
  for (const w of F.weapon) for (const o of F.offhand) for (const a of F.armor) {
    u.form = { weapon: w, offhand: o, armor: a };
    if (!applyGear(g, d)) continue;
    const v = buildWorth(hero(g), venom, heft, tower.rule);
    if (v > worth * 1.001) {
      worth = v;
      best = { ...u.form };
    }
  }
  u.form = best;
  applyGear(g, d);
}

/** True when everything band k offers is bought. */
function bandDone(g: Game, k: number, d: Design): boolean {
  const u = rw(g);
  const c = hero(g);
  return LINES[c.classId].every((l) => (u.ranks[l.id] ?? 0) >= d.ranks * k);
}

/* ------------------------------------------------------------------ */
/* Playing                                                             */
/* ------------------------------------------------------------------ */

export interface Leg {
  towerId: string;
  cleared: boolean;
  /** Experience earned on the way up (to the first clear). */
  xp: number;
  minutes: number;
  farmMinutes: number;
  runs: number;
  levelStart: number;
  level: number;
  /** The level on the game's own curve (the same as `level` without a custom curve). */
  gameLevel: number;
  /** Longest stretch with nothing new (level, purchase, floor), and with no new floor, in minutes. */
  quiet: number;
  dry: number;
  /** Share of the climb spent on each floor before the next. */
  steps: number[];
  gold: { earned: number; spent: number; held: number };
  ranks: Record<string, number>;
  sig: Record<Piece, number>;
  form: Record<Piece, string>;
  reforged: Record<Piece, number>;
  gained: Record<string, number>;
  spent: Record<string, number>;
  bought: number;
  bandDone: boolean;
  /** Minutes into the climb at which gear got better. */
  gear: number[];
  /** Kills on each floor on the way up. */
  kills: number[];
  /** Falls on the way up by the enemy that struck ("floor:type"). */
  deaths: Record<string, number>;
  /** Minutes into the climb of each level-up. */
  levelUps: number[];
  /** Of `minutes`, how many went to experience goals ('goal' mode). */
  farming: number;
  stats: Record<Stat, number>;
}

function longestGap(moments: number[], end: number): number {
  let last = 0, gap = 0;
  for (const m of [...moments].sort((a, b) => a - b).concat(end)) {
    gap = Math.max(gap, m - last);
    last = Math.max(last, m);
  }
  return gap;
}

const DT = 0.05;

/** Climb a tower until its first clear (or `maxSeconds`), shopping at every gate. */
function climb(g: Game, towerId: string, d: Design, maxSeconds: number, until: () => boolean, track: boolean, buy = true, share?: Share) {
  if (!g.run || g.run.towerId !== towerId) enterTower(g, towerId);
  applyGear(g, d);
  const progress = g.save.towers[towerId];
  const runs0 = g.save.runCount;
  let t = 0;
  let seen: unknown = null;
  const news: number[] = [];
  const levelUps: number[] = [];
  /** Moments (minutes into the climb) when gear got better: a purchase or a new form. */
  const gear: number[] = [];
  const reached: Record<number, number> = {};
  let level = hero(g).level;
  let spent = 0;
  const better = (at: number) => {
    news.push(at / 60);
    gear.push(at / 60);
  };
  while (t < maxSeconds && !until()) {
    if (g.run!.phase === 'gate') {
      const before = g.save.gold;
      manage(g);
      if (share) spreadShare(g, share);
      else if (d.meditate) meditatePoints(g, towerId, d, !track);
      const forms = JSON.stringify(rw(g).form);
      if (buy && shop(g, d) > 0) better(t);
      chooseForms(g, d);
      if (JSON.stringify(rw(g).form) !== forms) better(t);
      spent += before - g.save.gold;
      beginClimb(g);
    }
    const wasDead = g.run!.phase === 'dead';
    stepLevels(g, d);
    t += DT;
    if (!wasDead && g.run!.phase === 'dead' && track) {
      const key = `${g.run!.floor + 1}:${g.run!.enemy?.type ?? 'none'}`;
      rw(g).deaths[key] = (rw(g).deaths[key] ?? 0) + 1;
    }
    if (!pinned(g)) pinGear(g);
    const dying = g.run!.dying;
    if (dying && dying !== seen) {
      seen = dying;
      drop(g, dying.type, dying.elite, dying.boss, d);
    }
    if (track) {
      if (reached[progress.best] === undefined) reached[progress.best] = t / 60;
      if (hero(g).level > level) {
        level = hero(g).level;
        news.push(t / 60);
        levelUps.push(t / 60);
      }
    }
  }
  return { seconds: t, runs: g.save.runCount - runs0, news, gear, levelUps, reached, spent };
}

/**
 * Push a tower to its first clear as a player with goals would: climb, and
 * after `d.stuck` minutes with no new floor, spend `d.farmFor` minutes
 * farming experience where it came fastest (see `Design.mode`). The time
 * farming counts as the tower's: it is what the clear took. Capped climbers
 * have nothing to farm for and keep pushing.
 */
function goalClimb(g: Game, towerId: string, k: number, d: Design, best: Record<string, number>) {
  const p = g.save.towers[towerId];
  const total = { seconds: 0, runs: 0, news: [] as number[], gear: [] as number[], levelUps: [] as number[], reached: {} as Record<number, number>, spent: 0, farmSeconds: 0 };
  const add = (r: ReturnType<typeof climb>, track: boolean) => {
    const at = total.seconds / 60;
    total.runs += r.runs;
    total.spent += r.spent;
    total.gear.push(...r.gear.map((m) => m + at));
    if (track) {
      total.news.push(...r.news.map((m) => m + at));
      total.levelUps.push(...r.levelUps.map((m) => m + at));
      for (const [f, m] of Object.entries(r.reached)) if (total.reached[+f] === undefined) total.reached[+f] = m + at;
    }
    total.seconds += r.seconds;
  };
  const capped = () => d.levelCap > 0 && hero(g).level >= d.levelCap;
  while (!p.cleared && total.seconds < 12 * 3600) {
    let last = p.best, since = 0;
    const stuck = () => {
      since += DT;
      if (p.best > last) {
        last = p.best;
        since = 0;
      }
      return p.cleared || (since >= d.stuck * 60 && !capped());
    };
    if (!g.run || g.run.towerId !== towerId) enterTower(g, towerId);
    add(climb(g, towerId, d, 12 * 3600 - total.seconds, stuck, true), true);
    if (p.cleared || total.seconds >= 12 * 3600) break;
    // An experience goal: the best (tower, split) tried so far, an untried one first.
    const options = [TOWER_ORDER[k - 2], towerId].filter((t): t is string => !!t && towerOpen(g, t)).flatMap((t) => ['bot', 'power+speed'].map((s) => `${t}|${s}`));
    const pick = options.find((o) => best[o] === undefined) ?? options.reduce((a, b) => (best[b] > best[a] ? b : a));
    const [tower, split] = pick.split('|');
    const xp0 = totalXp(g);
    const level0 = hero(g).level;
    enterTower(g, tower);
    const r = climb(g, tower, d, d.farmFor * 60, () => false, false, true, split === 'bot' ? undefined : SPLITS[split]);
    best[pick] = (totalXp(g) - xp0) / Math.max(1, r.seconds);
    total.farmSeconds += r.seconds;
    add(r, false);
    // levels gained farming are noted when the climber comes back
    for (let l = level0; l < hero(g).level; l++) total.levelUps.push(total.seconds / 60);
    enterTower(g, towerId);
  }
  return total;
}

/**
 * One step of the game with the design's levels: the game's own level and XP
 * are put back for the step (so its XP curve runs as ever), and afterwards
 * the climber shows its level on the new curve, held at the cap. Stat points
 * follow the shown level; combat reads only spent points.
 */
/** Called after every step of every climb when set (the tuning suite's fight probe watches combat through it). */
let stepWatch: ((g: Game) => void) | null = null;
export function watchSteps(f: ((g: Game) => void) | null) {
  stepWatch = f;
}

function stepLevels(g: Game, d: Design) {
  const c = hero(g);
  const u = rw(g);
  const custom = d.levels.length > 0;
  if (custom) {
    c.level = u.gameLevel;
    c.xp = u.gameXp;
  }
  step(g, DT);
  stepWatch?.(g);
  if (custom) {
    u.gameLevel = c.level;
    u.gameXp = c.xp;
    c.level = newLevel(u.gameLevel, d);
  }
  if (d.levelCap > 0 && c.level >= d.levelCap) {
    c.level = d.levelCap;
    if (!custom) c.xp = 0;
  }
}

function snapshot(o: Record<string, number>) {
  return { ...o };
}

/** Every stat point worth `f` times what it is now (`applyTuning` has just put the tables back, so this never stacks). */
function scalePoints(f: number) {
  for (const s of Object.keys(POINT_VALUE) as (keyof typeof POINT_VALUE)[]) POINT_VALUE[s] *= f;
}

/** The climber's level on the new curve for a game level (fractions dropped). */
function newLevel(game: number, d: Design): number {
  const pts = d.levels;
  if (!pts.length) return game;
  if (game <= pts[0][0]) return Math.max(1, Math.floor((pts[0][1] * game) / pts[0][0]));
  for (let i = 1; i < pts.length; i++) {
    const [g0, l0] = pts[i - 1], [g1, l1] = pts[i];
    if (game <= g1) return Math.floor(l0 + ((l1 - l0) * (game - g0)) / (g1 - g0));
  }
  const [g0, l0] = pts[pts.length - 2], [g1, l1] = pts[pts.length - 1];
  return Math.floor(l1 + ((l1 - l0) * (game - g1)) / (g1 - g0));
}

/** Open the skill tree's rows at the levels the design's curve puts where the game's own levels were (after `applyTuning`, so this never stacks). */
function mapRows(d: Design) {
  for (const c of CLASS_IDS) for (const row of SKILL_ROWS[c]) (row as { level: number }).level = Math.max(1, newLevel(row.level, d));
}

/** Apply the design's changes to the monsters (`applyTuning` has just put them back, so this never stacks). */
function tweakEnemies(d: Design) {
  for (const [id, t] of Object.entries(d.enemies ?? {})) {
    const e = ENEMIES[id];
    if (!e) continue;
    if (t.hp) e.hp *= t.hp;
    if (t.power) e.power *= t.power;
    if (t.interval) e.interval *= t.interval;
    if (t.armor) e.armor = [e.armor[0] * t.armor, e.armor[1] * t.armor];
  }
}

/** Scale the experience every monster gives (`applyTuning` has just put it back, so this never stacks). */
function scaleXp(f: number) {
  for (const e of Object.values(ENEMIES)) e.xp *= f;
}

export function newRework(classId: ClassId, seed: number, d: Design): Game {
  // Every shared table back to the game's numbers with the design's dials laid over them; the design's own changes go on top.
  applyTuning(d.tuning ?? {});
  overrideBotOrder(d.order ?? null);
  scaleXp(d.xpScale * (d.xpClass?.[classId] ?? 1));
  mapRows(d);
  tweakEnemies(d);
  const pierce = d.pierce?.[classId] ?? 0;
  if (pierce) for (const e of Object.values(ENEMIES)) e.armor = [e.armor[0] * (1 - pierce), e.armor[1] * (1 - pierce)];
  scalePoints(d.pointScale);
  for (const [stat, m] of Object.entries(d.pointMult ?? {})) POINT_VALUE[stat as keyof typeof POINT_VALUE] *= m;
  const g = newGame(seed);
  chooseClass(g, classId);
  enterTower(g);
  (g.save as RwSave).rw = {
    ranks: {}, sig: { weapon: 0, offhand: 0, armor: 0 }, form: Object.fromEntries(PIECES.map((p) => [p, FORMS[classId][p][0]])) as Record<Piece, string>, reforged: { weapon: 0, offhand: 0, armor: 0 },
    mats: {}, gained: {}, spent: {}, dry: {}, kills: [], deaths: {}, gameLevel: 1, gameXp: 0, bought: 0, gold: 0, rng: seed ^ 0x5bd1e995,
  };
  applyGear(g, d);
  return g;
}

/**
 * A climber's way up. With `from`, it starts from a saved game (a fixture: a
 * save `keepSaves` returned) and plays only `from.towers`, so one tower can be
 * measured alone; the design and its dials apply as they would from the start.
 */
export function journey(classId: ClassId, seed: number, opts: Partial<Design> & { knockout?: boolean; farm?: boolean; splits?: boolean; keepSaves?: boolean; from?: { save: string; towers: string[] } } = {}) {
  const d: Design = { ...DEFAULT, ...opts };
  const g = newRework(classId, seed, d);
  if (opts.from) {
    g.save = JSON.parse(opts.from.save);
    g.run = null;
  }
  const legs: Leg[] = [];
  const saves: string[] = [];
  const farms: ReturnType<typeof farmTrips>[] = [];
  const farmBest: Record<string, number> = {};
  for (const towerId of opts.from?.towers ?? TOWER_ORDER) {
    const k = TOWER_ORDER.indexOf(towerId) + 1;
    const u = rw(g);
    const levelStart = hero(g).level;
    const xp0 = totalXp(g);
    const gold0 = g.save.gold;
    const gained0 = snapshot(u.gained), spent0 = snapshot(u.spent), bought0 = u.bought;
    const progress = g.save.towers[towerId] ?? null;
    u.kills = [];
    u.deaths = {};
    enterTower(g, towerId);
    const p = g.save.towers[towerId];
    const up = d.mode === 'goal' ? goalClimb(g, towerId, k, d, farmBest) : climb(g, towerId, d, 12 * 3600, () => p.cleared, true);
    let farm = { seconds: 0, spent: 0 };
    if (p.cleared && d.mode === 'complete' && !bandDone(g, k, d)) farm = climb(g, towerId, d, d.farmCap * 60, () => bandDone(g, k, d), false);
    void progress;
    // One last visit to the shop with what the climb brought home.
    const before = g.save.gold;
    shop(g, d);
    const spentGold = up.spent + farm.spent + (before - g.save.gold);
    const minutes = up.seconds / 60;
    const floorsAt = Object.entries(up.reached).filter(([f]) => +f > 1).map(([, m]) => m);
    const floors = TOWERS[towerId].floors.length;
    const stepsOut: number[] = [];
    for (let f = 1; f <= floors; f++) {
      const from = up.reached[f] ?? minutes;
      const to = f === floors ? minutes : (up.reached[f + 1] ?? minutes);
      stepsOut.push(minutes > 0 ? (to - from) / minutes : 0);
    }
    const s = heroStats(hero(g));
    const diff = (a: Record<string, number>, b: Record<string, number>) => Object.fromEntries(Object.keys(a).map((m) => [m, a[m] - (b[m] ?? 0)]).filter(([, v]) => (v as number) > 0));
    legs.push({
      towerId, cleared: p.cleared, xp: totalXp(g) - xp0, minutes, farmMinutes: farm.seconds / 60, runs: up.runs, levelStart, level: hero(g).level, gameLevel: d.levels.length ? u.gameLevel : hero(g).level,
      quiet: longestGap([...up.news, ...floorsAt], minutes), dry: longestGap(floorsAt, minutes), steps: stepsOut, gear: up.gear, levelUps: up.levelUps, farming: ('farmSeconds' in up ? (up.farmSeconds as number) : 0) / 60, kills: [...u.kills], deaths: { ...u.deaths },
      gold: { earned: g.save.gold - gold0 + spentGold, spent: spentGold, held: g.save.gold },
      ranks: { ...u.ranks }, sig: { ...u.sig }, form: { ...u.form }, reforged: { ...u.reforged },
      gained: diff(u.gained, gained0), spent: diff(u.spent, spent0), bought: u.bought - bought0, bandDone: bandDone(g, k, d),
      stats: { health: s.maxHp, armor: s.armor, power: s.power, speed: s.speed, crit: s.crit, regen: s.regen },
    });
    if (opts.knockout || opts.keepSaves) saves.push(JSON.stringify(g.save));
    if (opts.farm && p.cleared) farms.push(farmTrips(g, k, d, opts.splits ?? false));
    if (!p.cleared) break;
  }
  const u = rw(g);
  const out: Record<string, unknown> = { classId, seed, legs, held: { ...u.mats }, gained: { ...u.gained }, spent: { ...u.spent } };
  if (opts.knockout) out.worth = knockouts(classId, saves, d);
  if (opts.farm) out.farms = farms;
  if (opts.keepSaves) out.saves = saves;
  return out;
}

/* ------------------------------------------------------------------ */
/* Where to spend time                                                 */
/* ------------------------------------------------------------------ */

const FARM_MINUTES = 30;

type Stat4 = 'health' | 'armor' | 'power' | 'speed';
type Share = Partial<Record<Stat4, number>>;
const STAT4: Stat4[] = ['health', 'armor', 'power', 'speed'];

/** Put the climber's points exactly as given (as far as the points go). */
function setPoints(g: Game, target: Record<Stat4, number>) {
  const c = hero(g);
  for (const s of STAT4) while (c.points[s] > target[s] && allocate(g, s, -1));
  for (const s of STAT4) while (c.points[s] < target[s] && unspentPoints(c) > 0 && allocate(g, s, 1));
}

/** Meditate on points for this tower when it is new or the climber has gained `meditateEvery` levels; otherwise keep the last answer. */
function meditatePoints(g: Game, towerId: string, d: Design, farming = false) {
  const c = hero(g);
  const u = rw(g);
  const budget = STAT4.reduce((n, s) => n + c.points[s], 0) + unspentPoints(c);
  const how = d.meditateGoal ?? 'depth';
  const want = how !== 'depth' && farming ? 'xp' : 'depth';
  const fresh = u.med && u.med.tower === towerId && (u.med.want ?? 'depth') === want && c.level - u.med.level < (d.meditateEvery ?? 2);
  if (!fresh) {
    const build = { points: { ...c.points }, skills: [...c.skills], equipment: { ...c.equipment } };
    let res = meditateNow(g.save, towerId, build, 'points', { scale: d.meditateScale ?? 0.5, goal: want });
    let goal: 'depth' | 'xp' = want;
    // At a wall the deepest split is often the slowest to grow: when nothing clears, meditate for experience instead.
    if (how === 'wall' && want === 'depth' && res.best.clears === 0 && res.start.clears === 0) {
      res = meditateNow(g.save, towerId, build, 'points', { scale: d.meditateScale ?? 0.5, goal: 'xp' });
      goal = 'xp';
    }
    u.med = { tower: towerId, level: c.level, points: { ...res.points }, want, goal };
    u.meditations = (u.meditations ?? 0) + 1;
  }
  const target = { ...u.med!.points };
  const extra = budget - STAT4.reduce((n, s) => n + target[s], 0);
  if (extra > 0) target[STAT4.reduce((a, b) => (target[b] > target[a] ? b : a))] += extra;
  setPoints(g, target);
}
/** Stat splits a farming trip can try in place of the bot's, as shares of every point. */
const SPLITS: Record<string, Share> = {
  power: { power: 1 },
  speed: { speed: 1 },
  'power+speed': { power: 0.5, speed: 0.5 },
  'power+health': { power: 0.5, health: 0.5 },
  'power+armor': { power: 0.5, armor: 0.5 },
  'health+armor': { health: 0.5, armor: 0.5 },
  'power3+health': { power: 0.75, health: 0.25 },
  even: { health: 0.25, armor: 0.25, power: 0.25, speed: 0.25 },
  'power2+health+armor': { power: 0.5, health: 0.25, armor: 0.25 },
};

/** Spread every point by the given shares (the remainder to the biggest share). */
function spreadShare(g: Game, share: Share) {
  const c = hero(g);
  const stats = ['health', 'armor', 'power', 'speed'] as const;
  const total = stats.reduce((n, s) => n + c.points[s], 0) + unspentPoints(c);
  const target = Object.fromEntries(stats.map((s) => [s, Math.floor(total * (share[s] ?? 0))])) as Record<(typeof stats)[number], number>;
  const top = stats.reduce((a, b) => ((share[b] ?? 0) > (share[a] ?? 0) ? b : a));
  target[top] += total - stats.reduce((n, s) => n + target[s], 0);
  for (const s of stats) while (c.points[s] > target[s] && allocate(g, s, -1));
  for (const s of stats) while (c.points[s] < target[s] && unspentPoints(c) > 0 && allocate(g, s, 1));
}

/** Experience earned in all (the game's own level and XP under a custom curve). */
function totalXp(g: Game): number {
  const c = hero(g);
  const u = rw(g);
  const custom = u.gameLevel > 1 || u.gameXp > 0;
  const level = custom ? u.gameLevel : c.level;
  let xp = custom ? u.gameXp : c.xp;
  for (let l = 1; l < level; l++) xp += xpToNext(l);
  return xp;
}

/**
 * Right after tower k's first clear: half an hour in each open tower, buying
 * nothing, and what it brings per minute: XP, gold and each material. If one
 * tower were best for everything, where to spend time would be no choice.
 */
function farmTrips(g: Game, k: number, d: Design, splits: boolean) {
  const out: { tower: string; split: string; xp: number; gold: number; mats: Record<string, number>; depth: number }[] = [];
  const minutes = splits ? 20 : FARM_MINUTES;
  for (const tower of TOWER_ORDER.slice(0, Math.min(k + 1, TOWER_ORDER.length))) {
    for (const split of ['bot', ...(splits ? Object.keys(SPLITS) : [])]) {
      const f: Game = { save: JSON.parse(JSON.stringify(g.save)), run: null };
      if (!towerOpen(f, tower)) continue;
      const xp0 = totalXp(f), gold0 = f.save.gold, mats0 = { ...rw(f).gained };
      enterTower(f, tower);
      // gold counts what was earned: a tree reset on arrival is not the trip's yield
      const trip = climb(f, tower, d, minutes * 60, () => false, false, false, SPLITS[split]);
      const mats: Record<string, number> = {};
      for (const [m, n] of Object.entries(rw(f).gained)) if (n - (mats0[m] ?? 0) > 0) mats[m] = (n - (mats0[m] ?? 0)) / minutes;
      out.push({ tower, split, xp: (totalXp(f) - xp0) / minutes, gold: (f.save.gold - gold0 + trip.spent) / minutes, mats, depth: f.save.towers[tower]?.best ?? 0 });
    }
  }
  applyGear(g, d);
  return { after: TOWER_ORDER[k - 1], trips: out };
}

/* ------------------------------------------------------------------ */
/* What each material is worth                                         */
/* ------------------------------------------------------------------ */

/**
 * For each tower k cleared: take back what one material bought in band k and
 * forecast the next tower (the last tower itself for the Needle), against the
 * climber as they were. Rooms lost is what that material was worth.
 */
function knockouts(classId: ClassId, saves: string[], d: Design) {
  const out: Record<string, { tower: string; rooms: number; base: number }> = {};
  const climbs = 48;
  saves.forEach((json, i) => {
    const k = i + 1;
    const next = TOWER_ORDER[Math.min(i + 1, TOWER_ORDER.length - 1)];
    let forms: Record<Piece, string> | null = null;
    const depth = (save: Save) => {
      const g: Game = { save: JSON.parse(JSON.stringify(save)), run: null };
      enterTower(g, next);
      manage(g);
      // The forms are chosen once, for the climber as they are; a knockout keeps them, so only the material's ranks differ.
      if (!forms) {
        chooseForms(g, d);
        forms = { ...rw(g).form };
      } else {
        rw(g).form = { ...forms };
        applyGear(g, d);
      }
      const t = simulate(g.save, { towerId: next, climbs });
      return t.depth[0] / t.climbs;
    };
    const save = JSON.parse(json) as RwSave;
    if (!TOWERS[next] || (next !== TOWER_ORDER[i] && !save.towers[next])) {
      // the next tower is not open yet in this save: open it as the journey would
    }
    const base = depth(save);
    const tower = TOWER_ORDER[i];
    const mats = MATS[tower];
    const variants: [string, (s: RwSave) => void][] = [];
    for (const m of new Set([mats.offense, mats.defense, mats.swift, mats.arcane])) {
      variants.push([m, (s) => {
        for (const l of LINES[classId]) if (MATS[tower][l.role] === m) s.rw.ranks[l.id] = Math.min(s.rw.ranks[l.id] ?? 0, d.ranks * (k - 1));
      }]);
    }
    variants.push([mats.rare, (s) => PIECES.forEach((p) => (s.rw.sig[p] = Math.min(s.rw.sig[p], (k - 1) * d.sigSteps)))]);
    variants.push([mats.boss, (s) => PIECES.forEach((p) => (s.rw.reforged[p] = Math.min(s.rw.reforged[p], k - 1)))]);
    for (const [m, cut] of variants) {
      const s = JSON.parse(json) as RwSave;
      cut(s);
      out[m] = { tower: next, base, rooms: base - depth(s) };
    }
  });
  return out;
}

/** Today's game, through progression.ts's own journey, in the same shape. */
/**
 * Today's game in the same shape: progression.ts's own journey for the rules,
 * and the same climber replayed with the balance bot to note when its gear got
 * better (a find it keeps, or a change in what it wears), for the pacing view.
 */
export function baseline(classId: ClassId, seed: number, tuning: Tuning = {}) {
  applyTuning(tuning);
  // Today's game plays with the game bot's own orders.
  overrideBotOrder(null);
  const j = playJourney(classId, seed);
  const g = newGame(seed);
  chooseClass(g, classId);
  enterTower(g);
  const gearAt: Record<string, number[]> = {};
  for (const towerId of TOWER_ORDER) {
    const moments: number[] = [];
    const kit = () => JSON.stringify(g.save.collection.filter((i) => canUse(i, classId)).map((i) => [i.base, itemRank(i)]).sort());
    const worn = () => JSON.stringify(hero(g).equipment);
    let had = kit(), wearing = worn();
    const r = autoplay(g, 12 * 3600, towerId, undefined, (_at, seconds, moment) => {
      if (moment === 'arrive' && kit() !== had) moments.push(seconds / 60);
      if (moment === 'leave' && worn() !== wearing && moments[moments.length - 1] !== seconds / 60) moments.push(seconds / 60);
      had = kit();
      wearing = worn();
    });
    gearAt[towerId] = moments;
    if (!r.cleared) break;
  }
  return {
    classId, seed,
    legs: j.legs.map((l) => ({ towerId: l.towerId, cleared: l.cleared, minutes: l.minutes, farmMinutes: 0, levelStart: l.levelStart, level: l.level, quiet: l.quiet, dry: l.dry, steps: l.steps, gear: gearAt[l.towerId] ?? [], gold: { earned: l.gold.earned, spent: l.gold.spent, held: l.gold.end } })),
  };
}

export { journeySeed } from '../src/game/progression';
export { CLASS_IDS, TOWERS, TOWER_ORDER } from '../src/game/data';

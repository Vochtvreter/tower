/**
 * The Hunt (docs/specs/perks.md): when a monster comes up tainted, what a
 * perk's rank costs in trophies and gold, whether it can be bought, and what
 * the perks held do in a fight with the tainted (`perkVs`). Perks act in
 * combat only and never touch `heroStats`.
 */

import { ENEMIES, pluralName, PERKS, PERK_COUNT, PERK_GOLD, PERK_GROWTH, PERK_IDS, PERK_KEY_COUNT, PERK_KEY_RISE, PERK_SEALS, TAINT_BOSS, TAINT_CHANCE, TAINT_EVERY, TAINT_GROWTH, TOWERS, TOWER_ORDER, TROPHIES, TROPHY_WEIGHT } from './data';
import type { EnemyType, PerkId } from './data';
import type { Character, Enemy, Game } from './types';
import { hero } from './character';

/** Chance that a monster met on a floor (0-based) of a hunt is tainted: more on every floor, twice for an elite, `TAINT_BOSS` for the warden. */
export function taintChance(floor: number, elite: boolean, boss: boolean): number {
  if (boss) return Math.min(1, TAINT_BOSS);
  return Math.min(1, (TAINT_CHANCE + TAINT_GROWTH * floor) * (elite ? 2 : 1));
}

/**
 * Whether the next monster of a kind comes up tainted, given a roll in 0..1.
 * Counts the kind's guarantee in the climber's `dry` (under `taint:<kind>`):
 * after `TAINT_EVERY` of a kind with none tainted, the next one is.
 */
export function rollTaint(c: Pick<Character, 'dry'>, type: string, chance: number, roll: number): boolean {
  const key = `taint:${type}`;
  const dry = (c.dry[key] ?? 0) + 1;
  const tainted = roll < chance || dry > TAINT_EVERY;
  c.dry[key] = tainted ? 0 : dry;
  return tainted;
}

/** The rank a climber holds in a perk (0 for none). */
export function perkRank(c: Pick<Character, 'perks'>, id: PerkId): number {
  return c.perks?.[id] ?? 0;
}

/** Whether the perks a perk stands on are held: one of them for most, all of them for a capstone, none for the root. */
export function perkOpen(c: Pick<Character, 'perks'>, id: PerkId): boolean {
  const def = PERKS[id];
  if (!def.needs.length) return true;
  const held = (n: PerkId) => perkRank(c, n) > 0;
  return def.kind === 'capstone' ? def.needs.every(held) : def.needs.some(held);
}

export interface PerkPrice {
  /** Trophies taken, by the monster kind that drops them. */
  trophies: [type: EnemyType, n: number][];
  gold: number;
}

/** What rank `rank` (from 1) of a perk costs: its two trophies and gold, each rank `PERK_GROWTH` times the last; a keystone its seal shards and a heap of its other trophy. */
export function perkPrice(id: PerkId, rank: number): PerkPrice {
  const def = PERKS[id];
  const grown = Math.pow(PERK_GROWTH, Math.max(0, rank - 1));
  const [a, b] = def.takes;
  // Each trophy counts by how fast its monster is hunted (`TROPHY_WEIGHT`).
  const of = (type: EnemyType, n: number): [EnemyType, number] => [type, Math.ceil(n * (TROPHY_WEIGHT[type] ?? 1))];
  const each = PERK_COUNT * grown;
  // A capstone is priced like a keystone's heap of both: it is one rank at the top of a branch.
  // A keystone answers a phase of the final boss, and the later the phase the more it takes (`PERK_KEY_RISE`).
  const rung = 1 + PERK_KEY_RISE * ((def.phase ?? 1) - 1);
  const trophies: [EnemyType, number][] =
    def.kind === 'keystone' ? [of(a, Math.ceil(PERK_SEALS * rung)), of(b, Math.ceil(PERK_KEY_COUNT * rung))] : def.kind === 'capstone' ? [of(a, PERK_KEY_COUNT), of(b, PERK_KEY_COUNT)] : [of(a, Math.ceil(each)), of(b, Math.ceil(each))];
  const gold = Math.round(PERK_GOLD * (def.kind === 'rank' ? grown : Math.pow(PERK_GROWTH, 9)));
  return { trophies, gold };
}

/** The tower a monster kind lives in, and the floors (1-based) it is met on there. */
export function trophyHome(type: string): { towerId: string; from: number; to: number } | null {
  for (const id of TOWER_ORDER) {
    const tower = TOWERS[id];
    const top = tower.floors.length;
    if (tower.boss === type) return { towerId: id, from: top, to: top };
    let from = 0;
    let to = 0;
    tower.pools.forEach((pool, i) => {
      if (!pool.types.includes(type)) return;
      if (!from) from = pool.from;
      // A pool holds until the next one starts; the last one to the floor under the boss.
      to = (tower.pools[i + 1]?.from ?? top) - 1;
    });
    if (from) return { towerId: id, from, to: Math.max(from, to) };
  }
  return null;
}

/** Where a trophy comes from, in words: "tainted Bone Guards in The Crooked Spire". */
export function trophySource(type: string): string {
  const home = trophyHome(type);
  const def = ENEMIES[type];
  if (!home || !def) return '';
  return def.boss ? `a tainted ${def.name.replace(/^The /, '')} at the top of ${TOWERS[home.towerId].name}` : `tainted ${pluralName(def)} in ${TOWERS[home.towerId].name}`;
}

/**
 * The perks still to buy on the way to `id`, from the foot of the tree up, `id` last: each unheld perk it stands
 * on (all of them for a capstone, the nearest one for the rest). Empty when `id` is held. Its first entry is
 * what can be bought next on the way (round 3, B5: a loss named the keystone, and the perk under it was in
 * another tower).
 */
export function perkPath(c: Pick<Character, 'perks'>, id: PerkId): PerkId[] {
  if (perkRank(c, id) > 0) return [];
  const def = PERKS[id];
  if (perkOpen(c, id)) return [id];
  const ways = def.needs.map((n) => perkPath(c, n));
  const below = def.kind === 'capstone' ? ways.flat() : ways.reduce((a, b) => (b.length < a.length ? b : a));
  return [...new Set([...below, id])];
}

/** A perk's two trophies and where they come from, in words: "Black Claw (The Drowned Beacon) and Gilt Carapace (The Hanging Ziggurat)". */
export function perkTrophyWords(id: PerkId): string {
  const where = (t: EnemyType) => {
    const home = trophyHome(t);
    return home ? ` (${TOWERS[home.towerId].name})` : '';
  };
  return PERKS[id].takes.map((t) => `${TROPHIES[t]}${where(t)}`).join(' and ');
}

/** Why the next rank of a perk cannot be bought, or null when it can: its top, what it stands on, the trophies or the gold short. */
export function perkProblem(g: Game, id: PerkId): string | null {
  const c = hero(g);
  const def = PERKS[id];
  if (!def) return 'That is not a perk.';
  const rank = perkRank(c, id);
  if (rank >= def.max) return `${def.name} is as high as it goes.`;
  if (!perkOpen(c, id)) {
    const names = def.needs.map((n) => PERKS[n].name);
    const first = perkPath(c, id)[0];
    const need = def.kind === 'capstone' ? `Needs ${names.join(' and ')} first` : `Needs a rank of ${names.join(' or ')} first`;
    if (!first) return `${need}.`;
    return def.needs.includes(first) && def.kind !== 'capstone' ? `${need}: ${perkTrophyWords(first)}.` : `${need}; the way there starts with ${PERKS[first].name}: ${perkTrophyWords(first)}.`;
  }
  const price = perkPrice(id, rank + 1);
  for (const [type, n] of price.trophies) {
    const held = c.trophies?.[type] ?? 0;
    const home = trophyHome(type);
    if (held < n) return `Needs ${n} ${TROPHIES[type]} (you hold ${held}): from ${trophySource(type)}${home && !c.towers[home.towerId]?.cleared ? ', once that tower is cleared' : ''}.`;
  }
  if (hero(g).gold < price.gold) return `Needs ${price.gold.toLocaleString('en-US')} gold.`;
  return null;
}

/** Buy the next rank of a perk with trophies and gold. Never taken back. */
export function buyPerk(g: Game, id: PerkId): boolean {
  if (perkProblem(g, id)) return false;
  const c = hero(g);
  const rank = perkRank(c, id) + 1;
  const price = perkPrice(id, rank);
  for (const [type, n] of price.trophies) {
    c.trophies[type] -= n;
    if (c.trophies[type] <= 0) delete c.trophies[type];
  }
  hero(g).gold -= price.gold;
  c.perks = { ...c.perks, [id]: rank };
  return true;
}

/** The gold every perk rank not yet held still takes, the whole tree to its tops: what the Hunt keeps from the rift (`riftNeeds`). */
export function perkGoldLeft(c: Pick<Character, 'perks'>): number {
  let sum = 0;
  for (const id of PERK_IDS) for (let rank = perkRank(c, id) + 1; rank <= PERKS[id].max; rank++) sum += perkPrice(id, rank).gold;
  return sum;
}

/** The trophies every perk rank not yet held still takes, by the monster kind that drops them (all of the tree's for a climber with none). */
export function perkTrophiesLeft(c: Pick<Character, 'perks'>): Partial<Record<EnemyType, number>> {
  const out: Partial<Record<EnemyType, number>> = {};
  for (const id of PERK_IDS) for (let rank = perkRank(c, id) + 1; rank <= PERKS[id].max; rank++) for (const [type, n] of perkPrice(id, rank).trophies) out[type] = (out[type] ?? 0) + n;
  return out;
}

/** How many perk ranks the climber can pay for right now. */
export function perksReady(g: Game): number {
  const c = hero(g);
  // Asked at every redraw, from the first climb on: every perk takes trophies, and `perkProblem` writes a sentence for each it refuses.
  if (!Object.keys(c.trophies ?? {}).length) return 0;
  return PERK_IDS.filter((id) => perkOpen(c, id) && !perkProblem(g, id)).length;
}

/** The Hunt shows itself with the first trophy (or a perk already held). */
export function huntOpen(c: Pick<Character, 'perks' | 'trophies'>): boolean {
  return Object.keys(c.trophies ?? {}).length > 0 || Object.keys(c.perks ?? {}).length > 0;
}

/** The Hunt is done when every perk stands at its top rank: nothing is left to buy, and the tainted have nothing left to teach. */
export function huntDone(c: Pick<Character, 'perks'>): boolean {
  return PERK_IDS.every((id) => perkRank(c, id) >= PERKS[id].max);
}

/**
 * Whether the Hunt has a page, a row in the menu and a place at the gate: from the first trophy until the tree is
 * whole. A finished tree is folded away (the owner's call, 2026-12-13: it was dead UI); what it gives is one line
 * on the Character page, and it goes on counting (`perkVs`).
 */
export function huntShown(c: Pick<Character, 'perks' | 'trophies'>): boolean {
  return huntOpen(c) && !huntDone(c);
}

/** Whether the climber holds the keystone that answers a phase (from 1) of the final boss. */
export function hasKeystone(c: Pick<Character, 'perks'>, phase: number): boolean {
  return PERK_IDS.some((id) => PERKS[id].phase === phase && perkRank(c, id) > 0);
}

/** What the perks held do in a fight with one of the tainted. */
export interface PerkEdge {
  /** The climber's damage is multiplied by this. */
  dmg: number;
  /** Share of the enemy's armor the climber's hits ignore. */
  sunder: number;
  /** Skills on a timer come back this many times as fast. */
  quick: number;
  /** A crit's multiple, or 0 for the usual. */
  crit: number;
  /** The enemy's blows are multiplied by this. */
  soften: number;
  /** Its poison is multiplied by this. */
  venom: number;
  /** It enrages this many times as late. */
  patience: number;
  /** Its fury builds this many times as fast. */
  fury: number;
  /** Seconds each of the climber's hits holds off its mending (0 for none). */
  sear: number;
  /** Its blows do not stun. */
  unshaken: boolean;
  /** Share of its tipping of the climber's stats that still counts (1 for all of it). */
  tip: number;
  /** Its echoed blows are multiplied by this. */
  echo: number;
  /** Seconds of ward Last Vigil gives when it saves the climber (0 without it). */
  vigil: number;
}

/** No perk counts: against anything not tainted, and for a climber with none. */
export const NO_EDGE: PerkEdge = { dmg: 1, sunder: 0, quick: 1, crit: 0, soften: 1, venom: 1, patience: 1, fury: 1, sear: 0, unshaken: false, tip: 1, echo: 1, vigil: 0 };

/**
 * What the climber's perks do against this enemy: everything for one of the
 * tainted (the final boss is their source, so it counts) and for the
 * moon-touched of the Blood Moon's towers, nothing otherwise.
 * The one place a perk's rank becomes a number in a fight.
 */
export function perkVs(c: Pick<Character, 'perks'>, e: Pick<Enemy, 'tainted' | 'moon'> | null): PerkEdge {
  if (!(e?.tainted || e?.moon) || !c.perks) return NO_EDGE;
  const of = (id: PerkId) => perkRank(c, id) * PERKS[id].step;
  const has = (id: PerkId) => perkRank(c, id) > 0;
  return {
    dmg: 1 + of('eye') + of('bane'),
    sunder: Math.min(1, of('sundering')),
    quick: perkQuick(c, e),
    crit: has('killing') ? PERKS.killing.step : 0,
    soften: Math.max(0, 1 - of('warding')),
    venom: Math.max(0, 1 - of('thick')) * (has('clean') ? PERKS.clean.step : 1),
    patience: 1 + of('patience'),
    fury: Math.max(0, 1 - of('breath')),
    sear: has('rending') ? PERKS.rending.step : 0,
    unshaken: has('unshaken'),
    tip: has('unweighed') ? 0 : Math.max(0, 1 - of('steady')),
    echo: has('stillness') ? PERKS.stillness.step : 1,
    vigil: has('vigil') ? PERKS.vigil.step : 0,
  };
}

/** Hexbreaker's part of `perkVs` (`quick`) by itself: the skills' clocks ask for it in every step of a fight. */
export function perkQuick(c: Pick<Character, 'perks'>, e: Pick<Enemy, 'tainted' | 'moon'> | null): number {
  if (!(e?.tainted || e?.moon) || !c.perks) return 1;
  return 1 / Math.max(0.1, 1 - perkRank(c, 'hexbreaker') * PERKS.hexbreaker.step);
}

/** A share as a whole percent, for the words below. */
const pct = (x: number) => `${Math.round(x * 100)}%`;

/** What the perks held come to against the tainted, in a few words: the ranked perks as figures, the one-rank perks by name. For a climber whose tree is whole, where no page lists them any more (`huntShown`). */
export function huntText(c: Pick<Character, 'perks'>): string {
  const e = perkVs(c, { tainted: true, moon: false });
  const parts = [
    e.dmg > 1 && `they take ${pct(e.dmg - 1)} more damage`,
    e.sunder > 0 && `your hits ignore ${pct(e.sunder)} of their armor`,
    e.quick > 1 && `your skills come back ${pct(1 - 1 / e.quick)} sooner`,
    e.soften < 1 && `they hit ${pct(1 - e.soften)} softer`,
    e.patience > 1 && `they enrage ${pct(e.patience - 1)} later`,
    e.fury < 1 && `their fury builds ${pct(1 - e.fury)} slower`,
  ].filter(Boolean);
  const named = PERK_IDS.filter((id) => PERKS[id].kind !== 'rank' && perkRank(c, id) > 0).map((id) => PERKS[id].name);
  return [parts.length ? `${parts.join('; ')}.` : '', named.length ? `Held: ${named.join(', ')}.` : ''].filter(Boolean).join(' ');
}

/** What a perk does at a rank, in words, against the tainted. `rank` 0 reads as its first rank. */
export function perkText(id: PerkId, rank: number): string {
  const def = PERKS[id];
  const r = Math.max(1, rank);
  const x = r * def.step;
  switch (id) {
    case 'eye':
    case 'bane':
      return `The tainted take ${pct(x)} more damage from you.`;
    case 'sundering':
      return `Your hits ignore ${pct(x)} of the armor of the tainted.`;
    case 'hexbreaker':
      return `Against the tainted, your skills come back ${pct(x)} sooner.`;
    case 'rending':
      return `Each of your hits stops the mending of the tainted for ${def.step} seconds.`;
    case 'killing':
      return `Your crits on the tainted deal ${def.step === 3 ? 'triple' : `${def.step} times the`} damage, not double.`;
    case 'warding':
      return `The tainted hit you ${pct(x)} softer.`;
    case 'unshaken':
      return 'The tolling of the tainted no longer stuns you or shakes your health loose.';
    case 'thick':
      return `The poison of the tainted is ${pct(x)} weaker.`;
    case 'clean':
      return `The poison of the tainted is ${pct(1 - def.step)} weaker, no longer grows stronger with every blow, and no longer stops your healing.`;
    case 'vigil':
      return `Once a room, a blow from the tainted that would fell you leaves you at 1 health, and no blow lands for ${def.step} seconds.`;
    case 'patience':
      return `The tainted enrage ${pct(x)} later.`;
    case 'steady':
      return `The tainted tip your stats and blunt your blows ${pct(x)} less.`;
    case 'breath':
      return `The fury of the tainted builds ${pct(x)} slower.`;
    case 'unweighed':
      return 'The tainted can no longer tip your stats or blunt your blows.';
    case 'stillness':
      return `The echoes of the tainted stay a murmur, ${pct(def.step)} of the first one's strength, and grow no louder.`;
  }
}

/**
 * The Pentagram (docs/specs/blood-moon.md, B16): the board the Blood Moon gives, the stones of power set in it,
 * how their shards settle to light its lines, what the stones give, and what is done with dust. The one owner of
 * every rule about it; the numbers are in `data/pentagram.ts`.
 */

import {
  BIG_STONES,
  BLEED_SECONDS,
  COLOURS,
  GRAFT_COST,
  GRIND_DUST,
  LINES,
  PLACES,
  POUCH_CAP,
  PRISM,
  PRISM_CHANCE,
  RECUT_COST,
  SET_TWO_ORDER,
  SMALL_STONES,
  STONE_BASE,
  STONE_BIG,
  STONE_DROP,
  STONE_TIER_UP,
  STONE_TIER_DOWN,
  STONE_ELITE,
  STONE_BOSS,
  STONE_LINE,
  STONES,
  STONE_TIERS,
  STONE_TIER_POWER,
  TOWERS,
  TRANSMUTE_COST,
  tuningChanges,
} from './data';
import { an, AUTO_REROLLS, DEMONS, PACTS, PACT_BIND, PACT_REROLL, SOUL_BOSS, SOUL_PER_TIER, TIDE_MAX, VISION_SOUL } from './data';
import type { BigStone, PactId, StoneKind } from './data';
import type { Character, Game, Pact, PactChoice, PactVision, PactWeighed, Penta, Run, Stone } from './types';
import { STAT_IDS } from './types';
import type { StatId } from './types';
import { randOf } from './random';
import { hero, moonRisen } from './character';
import { earn, keep } from './away';
import { potionPowers } from './alchemy';

/* ------------------------------------------------------------------ */
/* The board and its stones                                            */
/* ------------------------------------------------------------------ */

/** The four lines that meet each place, in a fixed order: a shard settles onto one of them. */
export const PLACE_LINES: number[][] = PLACES.map((_, p) => LINES.flatMap(([a, b], i) => (a === p || b === p ? [i] : [])));

/** Whether a place is a point of the star (it takes its own large stone) or a crossing (any small one). */
export function fits(place: number, kind: StoneKind): boolean {
  const want = PLACES[place]?.kind;
  return want ? kind === want : !STONES[kind].big;
}

/** A new stone on the Pentagram's own luck: its colours, a prismatic shard now and then. */
function cutStone(p: Penta, kind: StoneKind, tier: number): Stone {
  const shards = [0, 1, 2, 3].map(() => newShard(p));
  return { id: p.next++, kind, tier, shards };
}

function newShard(p: Penta): number {
  return randOf(p) < PRISM_CHANCE ? PRISM : Math.floor(randOf(p) * COLOURS);
}

/**
 * The board the Blood Moon gives: empty (the owner's call, 2026-12-13: a player builds it up stone by stone from
 * what the blood towers drop, and learns it on the way). `seed` is its own luck from then on.
 */
export function newPenta(seed: number): Penta {
  const p: Penta = { stones: [], board: PLACES.map(() => null), dust: 0, next: 1, seed: seed >>> 0, rev: 1 };
  answer(p);
  return p;
}

/**
 * A board with a tier I stone in every place (each point's own large stone and five small ones, colours at
 * random): what the Blood Moon gave before boards started empty. Tests and the measuring scripts start from it.
 */
export function fullPenta(seed: number): Penta {
  const p: Penta = { stones: [], board: PLACES.map(() => null), dust: 0, next: 1, seed: seed >>> 0, rev: 1 };
  PLACES.forEach((place, i) => {
    const kind = place.kind ?? SMALL_STONES[Math.floor(randOf(p) * SMALL_STONES.length)];
    const stone = cutStone(p, kind, 1);
    p.stones.push(stone);
    p.board[i] = stone.id;
  });
  answer(p);
  return p;
}

/**
 * Give a climber the Pentagram once the Blood Moon has risen for it (the win, or a save from after it), on luck of
 * its own from the save's seed and the class, so the same save always gets the same board.
 */
export function givePenta(c: Character, seed: number) {
  if (c.penta || !moonRisen(c)) return;
  let h = seed >>> 0;
  for (const ch of c.classId) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0;
  c.penta = newPenta(h ^ 0x5bd1e995);
}

/** Mend a Pentagram read from a save: stones that make no sense go, the board keeps only stones that fit, counts are whole. */
export function repairPenta(c: Character) {
  const p = c.penta as Partial<Penta> | undefined;
  if (!p) return;
  if (typeof p !== 'object' || !Array.isArray(p.stones)) {
    delete c.penta;
    return;
  }
  const good = (s: Stone) =>
    s && typeof s.id === 'number' && s.kind in STONES && Number.isInteger(s.tier) && s.tier >= 1 && s.tier <= STONE_TIERS && Array.isArray(s.shards) && s.shards.length === 4 && s.shards.every((x) => Number.isInteger(x) && x >= 0 && x <= PRISM);
  p.stones = p.stones.filter(good);
  const ids = new Set(p.stones.map((s) => s.id));
  const board = Array.isArray(p.board) ? p.board : [];
  const seen = new Set<number>();
  p.board = PLACES.map((_, i) => {
    const id = board[i];
    const s = id == null || seen.has(id) || !ids.has(id) ? undefined : p.stones!.find((x) => x.id === id);
    if (!s || !fits(i, s.kind)) return null;
    seen.add(s.id);
    return s.id;
  });
  // The last grind's stones can come back (`undoGrind`), so they are mended like the rest.
  const ground = (Array.isArray(p.ground) ? p.ground : []).filter((s) => good(s) && !ids.has(s.id));
  if (ground.length) p.ground = ground;
  else delete p.ground;
  p.dust = Number.isFinite(p.dust) && p.dust! > 0 ? Math.floor(p.dust!) : 0;
  p.next = Math.max(Number.isInteger(p.next) ? p.next! : 1, ...[...p.stones, ...ground].map((s) => s.id + 1));
  p.seed = Number.isFinite(p.seed) ? p.seed! >>> 0 : 1;
  p.rev = Number.isInteger(p.rev) ? p.rev! : 1;
  if (Number.isFinite(p.chisels) && p.chisels! >= 1) p.chisels = Math.floor(p.chisels!);
  else delete p.chisels;
  if (p.auto !== true) delete p.auto;
  const turns = p.turns as Penta['turns'] | undefined;
  if (!turns || typeof turns.key !== 'string' || !Array.isArray(turns.order) || turns.order.length !== PLACES.length || !turns.order.every((k) => Number.isInteger(k) && k >= 0 && k < ORDERS.length)) delete p.turns;
  p.soul = Number.isFinite(p.soul) && p.soul! > 0 ? Math.floor(p.soul!) : 0;
  p.binds = Number.isInteger(p.binds) && p.binds! > 0 ? p.binds : 0;
  if (!Number.isInteger(p.seen) || p.seen! < 0) delete p.seen;
  if (!p.vision || !Array.isArray(p.vision.board) || !visionFits(p as Penta, p.vision.board)) delete p.vision;
  // Pacts: only whole demons' offers, in order, each figure's roll between 0 and 1. A reroll's figures waiting to be
  // kept or dropped are part of it: they are paid for.
  const pacts = Array.isArray(p.pacts) ? p.pacts : [];
  const rolls = (id: PactId, q: unknown) => PACTS[id].rolls.map((_, i) => Math.min(1, Math.max(0, Number((q as number[] | undefined)?.[i]) || 0)));
  const kept: Pact[] = [];
  for (const demon of DEMONS) {
    const mine = demon.pacts.map((id) => pacts.find((x) => x && x.id === id));
    if (mine.some((x) => !x)) break;
    kept.push(...mine.map((x) => ({ id: x!.id, q: rolls(x!.id, x!.q), ...(Array.isArray(x!.offer) && x!.offer.length === PACTS[x!.id].rolls.length ? { offer: rolls(x!.id, x!.offer) } : {}) })));
  }
  p.pacts = kept;
  if (!kept.some((x) => x.id === p.bound)) delete p.bound;
  // The last vision of the pacts: only rows whose figures can be read, weighed in a tower there is.
  const v = p.pactVision as Partial<PactVision> | undefined;
  const rows = (Array.isArray(v?.rows) ? v.rows : []).filter((r) => r && r.id in PACTS && Array.isArray(r.q) && Number.isFinite(r.gain) && Number.isFinite(r.error));
  if (rows.length && typeof v?.tower === 'string' && v.tower in TOWERS && Number.isFinite(v.climbs)) p.pactVision = { tower: v.tower, climbs: v.climbs!, rows };
  else delete p.pactVision;
  answer(p as Penta);
}

export function stoneById(p: Penta, id: number | null | undefined): Stone | undefined {
  return id == null ? undefined : p.stones.find((s) => s.id === id);
}

/** The place a stone is set in, or -1. */
export function placeOf(p: Penta, id: number): number {
  return p.board.indexOf(id);
}

/** The stones in the pouch: held and not set. */
export function pouchOf(p: Penta): Stone[] {
  return p.stones.filter((s) => !p.board.includes(s.id));
}

/* ------------------------------------------------------------------ */
/* How the shards settle, and what lights                              */
/* ------------------------------------------------------------------ */

const ORDERS: number[][] = (() => {
  const out: number[][] = [];
  const walk = (left: number[], had: number[]) => (left.length ? left.forEach((x, i) => walk([...left.slice(0, i), ...left.slice(i + 1)], [...had, x])) : out.push(had));
  walk([0, 1, 2, 3], []);
  return out;
})();

/** How the board stands: the shard on each of a place's lines (`PLACE_LINES` order), and which lines are lit. */
export interface Settled {
  shard: (number | null)[][];
  lit: boolean[];
}

const SETTLED = new WeakMap<Penta, { rev: number; settled: Settled }>();

function matches(a: number | null, b: number | null): boolean {
  return a !== null && b !== null && (a === b || a === PRISM || b === PRISM);
}



/** The lines in the order the search decides them: those that close as the places are taken one by one, each next place the one that closes the most. */
const SEARCH_LINES: number[] = (() => {
  const taken = [0];
  const out: number[] = [];
  while (taken.length < PLACES.length) {
    let best = -1;
    let most = -1;
    for (let q = 0; q < PLACES.length; q++) {
      if (taken.includes(q)) continue;
      const n = LINES.filter(([a, b]) => (a === q && taken.includes(b)) || (b === q && taken.includes(a))).length;
      if (n > most) [best, most] = [q, n];
    }
    taken.push(best);
    LINES.forEach(([a, b], line) => {
      if ((a === best || b === best) && taken.includes(a) && taken.includes(b)) out.push(line);
    });
  }
  return out;
})();

/** What the shards' turns were worked out for: every place's shards, in order (an empty place is "-"). */
function turnsKey(stones: (Stone | undefined)[]): string {
  return stones.map((s) => (s ? s.shards.join('') : '-')).join('|');
}

/**
 * The turn of every stone (an index into `ORDERS`, 0 for an empty place) that lights the most lines. An exact
 * search: line by line (`SEARCH_LINES`), each dark or lit in a colour both its places still have a shard for (a
 * prismatic shard stands in for any colour, used only when the colour itself is gone), cut short where what is lit
 * plus every line still undecided that could light cannot beat the best found. Ties go to the first found, so the
 * answer is the same for the same shards. The shards left over at a place face its dark lines in order.
 */
function bestTurns(stones: (Stone | undefined)[]): number[] {
  const left = stones.map((s) => {
    const c = new Array<number>(PRISM + 1).fill(0);
    s?.shards.forEach((x) => c[x]++);
    return c;
  });
  const total = left.map((c) => c.reduce((a, b) => a + b, 0));
  const could = (line: number) => {
    const [a, b] = LINES[line];
    const ca = left[a];
    const cb = left[b];
    if (!total[a] || !total[b]) return false;
    if (ca[PRISM] || cb[PRISM]) return true;
    for (let c = 0; c < PRISM; c++) if (ca[c] && cb[c]) return true;
    return false;
  };
  const undecidedAt = PLACES.map((_, q) => PLACE_LINES[q].map((line) => SEARCH_LINES.indexOf(line)));
  // The most of a place's lines undecided at step `k` its shards left could light, one shard each (a small matching).
  const reach = (q: number, k: number) => {
    if (!total[q]) return 0;
    const wants: number[] = [];
    PLACE_LINES[q].forEach((line, j) => {
      if (undecidedAt[q][j] < k) return;
      const [a, b] = LINES[line];
      const o = a === q ? b : a;
      if (!total[o]) return;
      // The colours of q's shards that could face this line: those the other place still has, or any if it has a prismatic one.
      let mask = 0;
      for (let c = 0; c < PRISM; c++) if (left[o][PRISM] || left[o][c]) mask |= 1 << c;
      if (mask) mask |= 1 << PRISM;
      wants.push(mask);
    });
    if (!wants.length) return 0;
    const shards: number[] = [];
    left[q].forEach((n, c) => {
      for (let i = 0; i < n; i++) shards.push(c);
    });
    const owner = new Array<number>(shards.length).fill(-1);
    const fits = (x: number, mask: number) => (mask & (1 << x)) !== 0 || (x === PRISM && mask !== 0);
    const tryLine = (w: number, seen: boolean[]): boolean => {
      for (let i = 0; i < shards.length; i++) {
        if (seen[i] || !fits(shards[i], wants[w])) continue;
        seen[i] = true;
        if (owner[i] < 0 || tryLine(owner[i], seen)) {
          owner[i] = w;
          return true;
        }
      }
      return false;
    };
    let n = 0;
    for (let w = 0; w < wants.length; w++) if (tryLine(w, [])) n++;
    return n;
  };
  const colour = new Array<number>(LINES.length).fill(-1);
  let bestColour = colour.slice();
  let best = -1;
  const go = (k: number, lit: number) => {
    if (k === SEARCH_LINES.length) {
      if (lit > best) {
        best = lit;
        bestColour = colour.slice();
      }
      return;
    }
    let open = 0;
    for (let j = k; j < SEARCH_LINES.length; j++) if (could(SEARCH_LINES[j])) open++;
    if (lit + open <= best) return;
    // Tighter, near the top of the search where a cut saves the most: at each place, the lines still open that its
    // shards left could light, one shard a line; every line is counted at both its places.
    if (k < 10) {
      let ends = 0;
      for (let q = 0; q < PLACES.length; q++) ends += reach(q, k);
      if (lit + (ends >> 1) <= best) return;
    }
    const line = SEARCH_LINES[k];
    const [a, b] = LINES[line];
    let wild = false;
    for (let c = 0; c < PRISM && best < LINES.length; c++) {
      const ra = left[a][c] > 0;
      const rb = left[b][c] > 0;
      if (!(ra || left[a][PRISM]) || !(rb || left[b][PRISM])) continue;
      // Lit by prismatic shards at both ends: one colour stands for every other.
      if (!ra && !rb) {
        if (wild) continue;
        wild = true;
      }
      const ua = ra ? c : PRISM;
      const ub = rb ? c : PRISM;
      left[a][ua]--;
      left[b][ub]--;
      total[a]--;
      total[b]--;
      colour[line] = c;
      go(k + 1, lit + 1);
      left[a][ua]++;
      left[b][ub]++;
      total[a]++;
      total[b]++;
      colour[line] = -1;
    }
    if (best < LINES.length) go(k + 1, lit);
  };
  go(0, 0);
  // Turn each stone so its shards face the colours chosen: the colour's own shard first, then a prismatic one, and
  // the rest onto the dark lines.
  return stones.map((s, place) => {
    if (!s) return 0;
    const free = s.shards.map((_, i) => i);
    const face = PLACE_LINES[place].map((line) => {
      const c = bestColour[line];
      if (c < 0) return -1;
      const own = free.findIndex((i) => s.shards[i] === c);
      const at = own >= 0 ? own : free.findIndex((i) => s.shards[i] === PRISM);
      return free.splice(at, 1)[0];
    });
    const turn = face.map((i) => (i >= 0 ? i : free.shift()!));
    return ORDERS.findIndex((o) => o.every((x, j) => x === turn[j]));
  });
}

/**
 * Shards have no fixed places: the stones turn their four shards onto their four lines together so that the most
 * lines light (`bestTurns`). The turns are kept on the board (`p.turns`, plain data, so a copy of the save in a
 * forecast worker does not search again) with the shards they were found for, and searched again when those change.
 */
export function settle(p: Penta): Settled {
  const kept = SETTLED.get(p);
  if (kept && kept.rev === p.rev) return kept.settled;
  const stones = p.board.map((id) => stoneById(p, id));
  const key = turnsKey(stones);
  if (!p.turns || p.turns.key !== key) p.turns = { key, order: bestTurns(stones) };
  const order = p.turns.order;
  const shardAt = (place: number, j: number): number | null => {
    const s = stones[place];
    return s ? s.shards[ORDERS[order[place]][j]] : null;
  };
  const shard = PLACES.map((_, place) => PLACE_LINES[place].map((_, j) => shardAt(place, j)));
  const lit = LINES.map(([a, b], line) => matches(shard[a][PLACE_LINES[a].indexOf(line)], shard[b][PLACE_LINES[b].indexOf(line)]));
  const settled = { shard, lit };
  SETTLED.set(p, { rev: p.rev, settled });
  return settled;
}

/** How many of the twenty lines are lit. */
export function litCount(p: Penta): number {
  return settle(p).lit.filter(Boolean).length;
}

/** The share of its power a set stone burns at: `STONE_BASE` alone, `STONE_LINE` more for every lit line it meets. */
export function burnAt(p: Penta, place: number): number {
  if (p.board[place] == null) return 0;
  const { lit } = settle(p);
  return STONE_BASE + STONE_LINE * PLACE_LINES[place].filter((line) => lit[line]).length;
}

/** What a stone gives at a burn (1 is every line lit): its tier's step, up to its cap. */
export function stoneValue(kind: StoneKind, tier: number, burn = 1, boost = 1): number {
  const def = STONES[kind];
  const v = def.step * Math.pow(tier, STONE_TIER_POWER) * burn * boost;
  return def.cap > 0 ? Math.min(def.cap, v) : v;
}

/** A stone's power in words: its text with the figure put in. */
export function stoneText(kind: StoneKind, value: number): string {
  const def = STONES[kind];
  const figure = kind === 'keen' ? `+${round1(value)}%` : def.big ? `${round1(value * 100)}%` : `+${round1(value * 100)}%`;
  return def.text.replace('{v}', figure);
}

function round1(v: number): string {
  return String(Math.round(v * 10) / 10);
}

/* ------------------------------------------------------------------ */
/* The demons and their pacts                                          */
/* ------------------------------------------------------------------ */

/**
 * The highest demon that answers the board now: every place set, all twenty lines lit, and the lowest tier set
 * is the demon's (0 for none).
 */
export function calling(p: Penta): number {
  if (litCount(p) < LINES.length) return 0;
  let low = STONE_TIERS;
  for (const id of p.board) {
    const s = stoneById(p, id);
    if (!s) return 0;
    low = Math.min(low, s.tier);
  }
  return low;
}

/** The demons that have answered (once answered, a demon's pacts stay offered). */
export function answered(p: Penta): number {
  return (p.pacts?.length ?? 0) / 3;
}

/** A demon answers the first time the board calls it: its three pacts are offered, their figures rolled. */
function answer(p: Penta) {
  const tier = calling(p);
  while (answered(p) < tier) {
    const demon = DEMONS[answered(p)];
    p.pacts = [...(p.pacts ?? []), ...demon.pacts.map((id) => ({ id, q: PACTS[id].rolls.map(() => randOf(p)) }))];
  }
}

export function demonOf(id: PactId): (typeof DEMONS)[number] {
  return DEMONS.find((d) => d.pacts.includes(id))!;
}

export function pactOf(p: Penta, id: PactId | undefined): Pact | undefined {
  return id ? p.pacts?.find((x) => x.id === id) : undefined;
}

/** A pact's figure `i`, where its roll fell in its range. */
export function pactFigure(pact: Pact, i: number): number {
  const [lo, hi] = PACTS[pact.id].rolls[i];
  return lo + (hi - lo) * (pact.q[i] ?? 0);
}

/** A pact's figure in words, by its kind. */
function figureText(kind: '%' | 's' | 'n', v: number): string {
  return kind === '%' ? `${round1(v * 100)}%` : kind === 's' ? `${round1(v)} ${round1(v) === '1' ? 'second' : 'seconds'}` : round1(v);
}

/** A pact in words, with its figures put in. */
export function pactText(pact: Pact): string {
  const def = PACTS[pact.id];
  return def.text.replace(/\{(\d)\}/g, (_, d: string) => figureText(def.kinds[Number(d)], pactFigure(pact, Number(d))));
}

/** The range each of a pact's figures rolls in, and where it fell: "Rolls between 6% and 12% (now 9.8%)". */
export function pactRange(pact: Pact): string {
  const def = PACTS[pact.id];
  const parts = def.rolls.map(([a, b], i) => {
    const k = def.kinds[i];
    return `between ${figureText(k, Math.min(a, b))} and ${figureText(k, Math.max(a, b))} (now ${figureText(k, pactFigure(pact, i))})`;
  });
  return parts.length === 1 ? `Rolls ${parts[0]}` : `The first figure rolls ${parts[0]}; the second ${parts.slice(1).join('; ')}`;
}

/** Whether a demon has answered that the player has not seen on the Pacts tab. */
export function pactNews(p: Penta): boolean {
  return answered(p) > (p.seen ?? 0);
}

/** The player has seen every demon that answered (the Pacts tab was shown). */
export function seePacts(p: Penta): boolean {
  if (!pactNews(p)) return false;
  p.seen = answered(p);
  return true;
}

export function bindCost(p: Penta, id: PactId): number {
  return (p.binds ?? 0) > 0 ? PACT_BIND * demonOf(id).tier : 0;
}

export function bindProblem(p: Penta, id: PactId): string | null {
  if (!pactOf(p, id)) return 'Its demon has not answered.';
  if (p.bound === id) return 'It is bound already.';
  if ((p.soul ?? 0) < bindCost(p, id)) return `Binding it takes ${bindCost(p, id)} soul power.`;
  return null;
}

/** Bind a pact (one at a time: it takes the place of the one bound). The first is free. */
export function bind(p: Penta, id: PactId): boolean {
  if (bindProblem(p, id)) return false;
  p.soul = (p.soul ?? 0) - bindCost(p, id);
  p.bound = id;
  p.binds = (p.binds ?? 0) + 1;
  changed(p);
  return true;
}

export function rerollCost(id: PactId): number {
  return PACT_REROLL * demonOf(id).tier;
}

export function rerollProblem(p: Penta, id: PactId): string | null {
  if (!pactOf(p, id)) return 'Its demon has not answered.';
  if ((p.soul ?? 0) < rerollCost(id)) return `Rerolling it takes ${rerollCost(id)} soul power.`;
  return null;
}

/**
 * Roll a pact's figures anew. The new roll is only offered (`offer`): the pact keeps its figures until the player
 * keeps the new ones (`keepRoll`) or goes back (`dropRoll`), so a reroll can never lose a good roll (Blood Moon
 * final report, open call 3: rerolls were a slot machine that could only lose). Rerolling again rolls a new offer.
 */
export function reroll(p: Penta, id: PactId): boolean {
  if (rerollProblem(p, id)) return false;
  p.soul = (p.soul ?? 0) - rerollCost(id);
  const pact = pactOf(p, id)!;
  pact.offer = PACTS[id].rolls.map(() => randOf(p));
  changed(p);
  return true;
}

/**
 * Whether figures `q` are an upgrade on `was`: no figure worse and one better. Every figure's roll runs from its worst
 * (0) to its best (1), so this needs no knowledge of the pact.
 */
export function isUpgradeRoll(was: number[], q: number[]): boolean {
  return q.every((v, i) => v >= (was[i] ?? 0)) && q.some((v, i) => v > (was[i] ?? 0));
}

/** The chance one reroll is an upgrade on the pact's own figures (each figure rolls evenly). */
export function upgradeChance(pact: Pact): number {
  return pact.q.reduce((n, v) => n * (1 - v), 1);
}

export function autoRerollProblem(p: Penta, id: PactId): string | null {
  const pact = pactOf(p, id);
  if (pact && upgradeChance(pact) <= 0) return 'Its figures are at their best already.';
  return rerollProblem(p, id);
}

/**
 * Reroll a pact again and again until a roll is an upgrade on its own figures (`isUpgradeRoll`), soul power runs short
 * or `AUTO_REROLLS` rolls are spent (the owner's ask, 2026-12-18). The upgrade is only offered, as a single reroll's
 * is, and waits to be kept (`keepRoll`) or dropped; when none came, no roll is left on offer. Says how many rolls it
 * made and whether one was an upgrade.
 */
export function autoReroll(p: Penta, id: PactId): { rolls: number; found: boolean; soul: number } {
  const out = { rolls: 0, found: false, soul: 0 };
  if (autoRerollProblem(p, id)) return out;
  const pact = pactOf(p, id)!;
  while (out.rolls < AUTO_REROLLS && !rerollProblem(p, id)) {
    const cost = rerollCost(id);
    p.soul = (p.soul ?? 0) - cost;
    out.soul += cost;
    out.rolls++;
    const q = PACTS[id].rolls.map(() => randOf(p));
    if (isUpgradeRoll(pact.q, q)) {
      pact.offer = q;
      out.found = true;
      break;
    }
  }
  if (!out.found) delete pact.offer;
  changed(p);
  return out;
}

/** The figures a reroll offered, as a pact of their own (for its words), or null when none waits. */
export function offerOf(pact: Pact): Pact | null {
  return pact.offer ? { id: pact.id, q: pact.offer } : null;
}

/** Take the figures a reroll offered in place of the pact's own. */
export function keepRoll(p: Penta, id: PactId): boolean {
  const pact = pactOf(p, id);
  if (!pact?.offer) return false;
  pact.q = pact.offer;
  delete pact.offer;
  changed(p);
  return true;
}

/** Go back to the pact's own figures and let the reroll's offer go. */
export function dropRoll(p: Penta, id: PactId): boolean {
  const pact = pactOf(p, id);
  if (!pact?.offer) return false;
  delete pact.offer;
  changed(p);
  return true;
}

/* ---- the pacts' vision: which pact and roll serves the climber best ---- */

/** Every pact offered and every roll on offer: what the vision of the pacts weighs. */
export function pactChoices(p: Penta): PactChoice[] {
  return (p.pacts ?? []).flatMap((x) => [{ id: x.id, q: [...x.q], offer: false }, ...(x.offer ? [{ id: x.id, q: [...x.offer], offer: true }] : [])]);
}

/**
 * Set a board (a copy: forecasts play it) as if `choice` were bound with its figures, or nothing bound for null. What
 * a pact does is read from `bound` and its figures (`pactPowers`), so this is all a forecast needs.
 */
export function imaginePact(p: Penta, choice: PactChoice | null) {
  if (choice) {
    p.bound = choice.id;
    const pact = pactOf(p, choice.id);
    if (pact) {
      pact.q = [...choice.q];
      delete pact.offer;
    }
  } else delete p.bound;
  p.rev++;
}

export function pactVisionProblem(p: Penta): string | null {
  if (!answered(p)) return 'No demon has answered yet.';
  if (litCount(p) < LINES.length) return 'A pact works only while all twenty lines are lit: light them first.';
  if ((p.soul ?? 0) < visionCost(p)) return `A vision takes ${visionCost(p)} soul power.`;
  return null;
}

/** Pay for a vision of the pacts (the board's vision's price) and keep what it found, until the next. */
export function keepPactVision(p: Penta, v: PactVision): boolean {
  if (pactVisionProblem(p)) return false;
  p.soul = (p.soul ?? 0) - visionCost(p);
  p.pactVision = { tower: v.tower, climbs: v.climbs, rows: v.rows.map((r) => ({ ...r, q: [...r.q] })) };
  return true;
}

const sameRoll = (a: number[] | undefined, b: number[]) => !!a && a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * The last vision of the pacts, the rows of it that still stand (figures rerolled away since drop their row; a roll
 * on offer that was kept stands as the pact's own), best first, and the best of them if luck cannot explain it away (null when none is
 * surely better than no pact). `unweighed` counts the choices on offer now that the vision did not see.
 */
export function pactVisionOf(p: Penta): { tower: string; climbs: number; rows: PactWeighed[]; best: PactWeighed | null; unweighed: number } | null {
  const v = p.pactVision;
  if (!v) return null;
  // A roll on offer that was kept since is the pact's own figures now.
  const rows = v.rows
    .flatMap((r) => {
      const pact = pactOf(p, r.id);
      if (!pact) return [];
      if (sameRoll(pact.q, r.q)) return [{ ...r, offer: false }];
      return r.offer && sameRoll(pact.offer, r.q) ? [r] : [];
    })
    .sort((a, b) => b.gain - a.gain);
  if (!rows.length) return null;
  const best = rows[0].gain - PACT_SURE * rows[0].error > 0 ? rows[0] : null;
  const unweighed = pactChoices(p).filter((c) => !rows.some((r) => r.id === c.id && r.offer === c.offer)).length;
  return { tower: v.tower, climbs: v.climbs, rows, best, unweighed };
}

/** Standard errors a pact's gain must clear for the vision to call it surely better than none. */
export const PACT_SURE = 2;

/** Whether two weighed choices are too close for the climbs played to tell apart. */
export function pactAlike(a: PactWeighed, b: PactWeighed): boolean {
  return Math.abs(a.gain - b.gain) < PACT_SURE * Math.hypot(a.error, b.error);
}

/** What the bound pact does now: nothing unless all twenty lines are lit. Every figure is 0 when it does nothing. */
export interface PactPowers {
  dirge: [every: number, secs: number];
  dread: number;
  requiem: [speed: number, secs: number];
  bloodthorn: number;
  snare: number;
  tithe: number;
  undertow: [every: number, mult: number];
  pressure: number;
  tidebound: number;
  balance: number;
  judgement: [every: number, share: number];
  noon: number;
  stillness: [every: number, secs: number];
  covenant: number;
  hunger: number;
}

export const NO_PACT: PactPowers = {
  dirge: [0, 0], dread: 0, requiem: [0, 0], bloodthorn: 0, snare: 0, tithe: 0, undertow: [0, 0], pressure: 0, tidebound: 0,
  balance: 0, judgement: [0, 0], noon: 0, stillness: [0, 0], covenant: 0, hunger: 0,
};
const PACT_POWERS = new WeakMap<Penta, { rev: number; tuning: number; powers: PactPowers }>();

/** The bound pact's powers, kept until the board or a dial changes; never change the answer. */
export function pactPowers(c: Pick<Character, 'penta'>): PactPowers {
  const p = c.penta;
  const pact = p && pactOf(p, p.bound);
  if (!p || !pact) return NO_PACT;
  const kept = PACT_POWERS.get(p);
  if (kept && kept.rev === p.rev && kept.tuning === tuningChanges()) return kept.powers;
  let powers = NO_PACT;
  if (litCount(p) >= LINES.length) {
    const f = (i: number) => pactFigure(pact, i);
    const two = PACTS[pact.id].rolls.length > 1;
    powers = { ...NO_PACT, [pact.id]: two ? [f(0), f(1)] : f(0) } as PactPowers;
  }
  PACT_POWERS.set(p, { rev: p.rev, tuning: tuningChanges(), powers });
  return powers;
}

/** Balance: the stat the climber gave the fewest points (the first of them, in the stats' order). */
export function leastStat(points: Record<StatId, number>): StatId {
  return STAT_IDS.reduce((low, s) => (points[s] < points[low] ? s : low), STAT_IDS[0]);
}

/** Soul power from a kill in a blood tower (none elsewhere), at the away rate like any earning. */
export function gainSoul(g: Game, run: Run, boss: boolean) {
  const c = hero(g);
  const p = c.penta;
  const tier = stoneTierOf(run.towerId);
  if (!p || tier <= 0) return;
  const n = earn(g, Math.round(SOUL_PER_TIER * tier * (boss ? SOUL_BOSS : 1) * (1 + pactPowers(c).tithe)));
  if (n <= 0) return;
  p.soul = (p.soul ?? 0) + n;
  if (!boss) run.soul = (run.soul ?? 0) + n;
}

/** Tidebound counts a room won above half health, up to its cap. */
export function tideAfter(run: Run, maxHp: number, c: Pick<Character, 'penta'>) {
  if (pactPowers(c).tidebound > 0 && run.hp > maxHp / 2) run.tide = Math.min(TIDE_MAX, (run.tide ?? 0) + 1);
}

/* ------------------------------------------------------------------ */
/* What the stones give                                                */
/* ------------------------------------------------------------------ */

/** What a climber's set stones give: shares of health, armor, power and speed, crit in points, and each large stone's power. */
export interface StonePowers {
  health: number;
  armor: number;
  power: number;
  speed: number;
  crit: number;
  hour: number;
  pyre: number;
  blood: number;
  soul: number;
  grave: number;
}

export const NO_STONES: StonePowers = { health: 0, armor: 0, power: 0, speed: 0, crit: 0, hour: 0, pyre: 0, blood: 0, soul: 0, grave: 0 };
const SMALL_STAT: Record<string, keyof StonePowers> = { heart: 'health', iron: 'armor', wrath: 'power', quick: 'speed', keen: 'crit' };
const POWERS = new WeakMap<Penta, { rev: number; tuning: number; powers: StonePowers }>();

/** What the climber's Pentagram gives now (nothing without one). Kept until the board or a dial changes; never change the answer. */
export function stonePowers(c: Pick<Character, 'penta'>): StonePowers {
  const p = c.penta;
  if (!p) return NO_STONES;
  const kept = POWERS.get(p);
  if (kept && kept.rev === p.rev && kept.tuning === tuningChanges()) return kept.powers;
  const out = { ...NO_STONES };
  const covenant = pactPowers(c).covenant;
  p.board.forEach((id, place) => {
    const s = stoneById(p, id);
    if (!s) return;
    const big = STONES[s.kind].big;
    const key = big ? (s.kind as keyof StonePowers) : SMALL_STAT[s.kind];
    out[key] += stoneValue(s.kind, s.tier, burnAt(p, place), big ? 1 + covenant : 1);
  });
  POWERS.set(p, { rev: p.rev, tuning: tuningChanges(), powers: out });
  return out;
}

/** The Bloodstone: how long a deferred blow bleeds. */
export function bleedSeconds(): number {
  return Math.max(0.5, BLEED_SECONDS);
}

/* ------------------------------------------------------------------ */
/* Finding stones                                                      */
/* ------------------------------------------------------------------ */

/** A blood tower's own tier, the one most of its stones are: I in the Blood Spire to V in the Blood Needle, none for a pale tower. */
export function stoneTierOf(towerId: string): number {
  if (!TOWERS[towerId]?.moon) return 0;
  return Math.min(STONE_TIERS, SET_TWO_ORDER.indexOf(towerId) + 1);
}

/**
 * The chance of each tier (I first) for a stone found in a tower: every tier drops in every blood tower, the
 * tower's own the most, less for each tier further from it (`STONE_TIER_UP`, `STONE_TIER_DOWN`). Empty for a pale tower.
 */
export function stoneTierOdds(towerId: string): number[] {
  const home = stoneTierOf(towerId);
  if (home <= 0) return [];
  const weights = Array.from({ length: STONE_TIERS }, (_, i) => (i + 1 >= home ? Math.max(0, STONE_TIER_UP) ** (i + 1 - home) : Math.max(0, STONE_TIER_DOWN) ** (home - i - 1)));
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => w / sum);
}

/**
 * The tier of one stone found in a tower, on the board's own luck: the one rule for every stone a blood tower gives
 * (a kill's, a boss's, a chest's, time away).
 */
export function rollStoneTier(p: Penta, towerId: string): number {
  const odds = stoneTierOdds(towerId);
  let roll = randOf(p);
  for (let i = 0; i < odds.length; i++) {
    roll -= odds[i];
    if (roll < 0) return i + 1;
  }
  return stoneTierOf(towerId);
}

/** Dust a stone grinds to. */
export function grindOf(tier: number): number {
  return GRIND_DUST * 2 ** (tier - 1);
}

/**
 * A kill in a blood tower may drop a stone (a boss at `STONE_BOSS`; a chest may hold one, `kills`) of a tier rolled for the tower (`rollStoneTier`), kept at the away rate like
 * any drop. With the pouch full, something is ground to make room (`findStone`). Returns the stone kept, or null.
 */
export function dropStone(g: Game, run: Run, elite: boolean, boss: boolean, kills = 1): Stone | null {
  const p = hero(g).penta;
  if (!p || stoneTierOf(run.towerId) <= 0) return null;
  // A Seeker's Philter makes the kills' stones come more often (chests.md, C8). A chest's stone is found here too,
  // at the chance of `kills` ordinary kills (`CHEST_STONE_KILLS`), the philter not counted.
  const chance = boss ? STONE_BOSS : Math.min(1, STONE_DROP * (elite ? STONE_ELITE : 1) * (kills === 1 ? 1 + potionPowers(hero(g)).stones : kills));
  if (!boss) run.stoneChance = (run.stoneChance ?? 0) + chance;
  if (randOf(p) >= chance || !keep(g, 1)) return null;
  run.stones = (run.stones ?? 0) + 1;
  return findStone(p, rollStoneTier(p, run.towerId)).stone;
}

/**
 * A stone of a tier found goes into the pouch. With the pouch full, one stone is ground to dust on the spot to make
 * room: a stone in the junk box (the lowest tier first), else, when the new stone is a step up, a spare one
 * (`spareStones`: the lowest tier, the oldest first), else the new stone itself. The luck drawn is the same whatever
 * is ground. Returns the stone kept (null when the new one was ground) and whether anything was ground.
 */
export function findStone(p: Penta, tier: number): { stone: Stone | null; ground: boolean } {
  const big = randOf(p) < STONE_BIG;
  const kinds = big ? BIG_STONES : SMALL_STONES;
  const stone = cutStone(p, kinds[Math.floor(randOf(p) * kinds.length)], tier);
  p.rev++;
  // The player's switch (`setAuto`): a stone that is spare as it drops is ground on the spot, the pouch full or not.
  // A stone whose Set would light a line is kept too (`lightsAt`: one stone's search, only with the switch on).
  if (p.auto && isSpare(p, stone)) {
    p.stones.push(stone);
    const lights = lightsAt(p, stone.id) >= 0;
    p.stones.pop();
    if (!lights) {
      p.dust += grindOf(tier);
      return { stone: null, ground: true };
    }
  }
  if (pouchOf(p).length < POUCH_CAP) {
    p.stones.push(stone);
    return { stone, ground: false };
  }
  const lowest = (from: Stone[]) => from.reduce<Stone | undefined>((a, b) => (!a || b.tier < a.tier || (b.tier === a.tier && b.id < a.id) ? b : a), undefined);
  const out = lowest(pouchOf(p).filter((s) => s.junk)) ?? (isStepUp(p, stone) ? lowest(spareStones(p)) : undefined);
  if (!out) {
    p.dust += grindOf(tier);
    return { stone: null, ground: true };
  }
  p.dust += grindOf(out.tier);
  p.stones = p.stones.filter((s) => s !== out);
  p.stones.push(stone);
  return { stone, ground: true };
}

/**
 * Stones and soul from time the game did not play (`payAbsence`): `found` stones and `soul` power from the
 * ordinary kills (drawn from the chances the sample's kills had, elites and the Tithe counted, scaled to the stretch and the away
 * rate), and the boss's soul, and a stone at the boss's chance, for each of `bosses` boss kills. Returns how many stones were found, and how
 * many stones were ground to dust to make room, the pouch being full (`findStone`).
 */
export function stonesAway(c: Character, towerId: string, found: number, soul: number, bosses: number): { found: number; ground: number } {
  const p = c.penta;
  const tier = stoneTierOf(towerId);
  if (!p || tier <= 0) return { found: 0, ground: 0 };
  p.soul = (p.soul ?? 0) + soul + Math.round(SOUL_PER_TIER * tier * bosses * SOUL_BOSS * (1 + pactPowers(c).tithe));
  let ground = 0;
  // A boss's stone is drawn kill by kill at its chance, as a live kill's is.
  let fromBosses = 0;
  for (let i = 0; i < bosses; i++) if (randOf(p) < STONE_BOSS) fromBosses++;
  for (let i = 0; i < found + fromBosses; i++) if (findStone(p, rollStoneTier(p, towerId)).ground) ground++;
  return { found: found + fromBosses, ground };
}

/* ------------------------------------------------------------------ */
/* What the player does                                                */
/* ------------------------------------------------------------------ */

function changed(p: Penta) {
  p.rev++;
  answer(p);
}

/** Why a stone cannot be set in a place, or null. Setting and moving are free; a set stone goes back to the pouch. */
export function setProblem(p: Penta, place: number, id: number): string | null {
  const s = stoneById(p, id);
  if (!s) return 'That stone is gone.';
  if (place < 0 || place >= PLACES.length) return 'There is no such place.';
  if (!fits(place, s.kind)) return PLACES[place].kind ? `Only ${an(STONES[PLACES[place].kind as BigStone].name)} sits on this point.` : 'Only a small stone sits on a crossing.';
  if (p.board[place] === id) return 'It is set there already.';
  return null;
}

/** Set a stone in a place (from the pouch or from another place); what sat there goes back to the pouch. */
export function setStone(p: Penta, place: number, id: number): boolean {
  if (setProblem(p, place, id)) return false;
  const from = placeOf(p, id);
  if (from >= 0) p.board[from] = null;
  p.board[place] = id;
  const s = stoneById(p, id)!;
  delete s.junk;
  changed(p);
  return true;
}

/** Take the stone out of a place, back to the pouch. */
export function takeOut(p: Penta, place: number): boolean {
  if (p.board[place] == null) return false;
  p.board[place] = null;
  changed(p);
  return true;
}

/** Send a stone in the pouch to the junk box, or back. */
export function setJunk(p: Penta, id: number, on: boolean): boolean {
  const s = stoneById(p, id);
  if (!s || placeOf(p, id) >= 0) return false;
  if (on) s.junk = true;
  else delete s.junk;
  changed(p);
  return true;
}

/** Grind every stone in the junk box to dust; the last grind can be undone until dust is next spent. */
export function grindJunk(p: Penta): number {
  const junk = p.stones.filter((s) => s.junk && placeOf(p, s.id) < 0);
  if (!junk.length) return 0;
  const dust = junk.reduce((n, s) => n + grindOf(s.tier), 0);
  p.stones = p.stones.filter((s) => !junk.includes(s));
  p.dust += dust;
  p.ground = junk;
  changed(p);
  return dust;
}

/** Put back the stones of the last grind, and take back their dust (only while that dust is unspent). */
export function undoGrind(p: Penta): boolean {
  const back = p.ground;
  if (!back?.length) return false;
  const dust = back.reduce((n, s) => n + grindOf(s.tier), 0);
  if (p.dust < dust) return false;
  p.dust -= dust;
  // Back in the pouch proper: the page has no junk box to take them out of.
  for (const s of back) delete s.junk;
  p.stones.push(...back);
  delete p.ground;
  changed(p);
  return true;
}

function spend(p: Penta, dust: number) {
  p.dust -= dust;
  delete p.ground;
  changed(p);
}

export function recutCost(s: Stone): number {
  return RECUT_COST * grindOf(s.tier);
}
export function graftCost(s: Stone): number {
  return GRAFT_COST * grindOf(s.tier);
}
export function transmuteCost(s: Stone): number {
  return TRANSMUTE_COST * grindOf(s.tier);
}

export function recutProblem(p: Penta, id: number, shard: number): string | null {
  const s = stoneById(p, id);
  if (!s) return 'That stone is gone.';
  if (shard < 0 || shard > 3) return 'A stone has four shards.';
  if (p.dust < recutCost(s)) return `Recutting a shard takes ${recutCost(s)} dust.`;
  return null;
}

export function carveProblem(p: Penta, id: number, shard: number, colour: number): string | null {
  const s = stoneById(p, id);
  if (!s) return 'That stone is gone.';
  if (shard < 0 || shard > 3) return 'A stone has four shards.';
  if (!Number.isInteger(colour) || colour < 0 || colour >= COLOURS) return 'A chisel cuts one of the five colours.';
  if ((p.chisels ?? 0) < 1) return 'Takes a Moon Chisel, a rare find in the chests of the blood towers.';
  if (s.shards[shard] === colour) return 'That shard is that colour already.';
  return null;
}

/** Carve one shard with a Moon Chisel (a chest's bonus, chests.md C9): it takes the colour picked, where a recut rerolls it. */
export function carve(p: Penta, id: number, shard: number, colour: number): boolean {
  if (carveProblem(p, id, shard, colour)) return false;
  const s = stoneById(p, id)!;
  p.chisels = (p.chisels ?? 0) - 1;
  delete p.ground;
  s.shards = s.shards.map((c, i) => (i === shard ? colour : c));
  changed(p);
  return true;
}

/** Recut one shard: its colour rerolls (it may come out the same), the other three stay. */
export function recut(p: Penta, id: number, shard: number): boolean {
  if (recutProblem(p, id, shard)) return false;
  const s = stoneById(p, id)!;
  spend(p, recutCost(s));
  s.shards = s.shards.map((c, i) => (i === shard ? newShard(p) : c));
  changed(p);
  return true;
}

export function graftProblem(p: Penta, place: number, id: number): string | null {
  const old = stoneById(p, p.board[place]);
  const s = stoneById(p, id);
  if (!old) return 'Grafting needs a stone set in the place.';
  if (!s || placeOf(p, id) >= 0) return 'Graft a stone from the pouch.';
  if (!fits(place, s.kind)) return setProblem(p, place, id);
  if (s.kind === old.kind && s.tier <= old.tier) return `No gain: the ${STONES[old.kind].name} there is tier ${old.tier}${s.tier < old.tier ? '' : ' too'}.`;
  if (p.dust < graftCost(s)) return `Grafting it takes ${graftCost(s)} dust.`;
  return null;
}

/** Graft: a stone from the pouch takes a set stone's place and its colours; the old stone is used up. */
export function graft(p: Penta, place: number, id: number): boolean {
  if (graftProblem(p, place, id)) return false;
  const old = stoneById(p, p.board[place])!;
  const s = stoneById(p, id)!;
  spend(p, graftCost(s));
  s.shards = [...old.shards];
  delete s.junk;
  p.stones = p.stones.filter((x) => x !== old);
  p.board[place] = s.id;
  changed(p);
  return true;
}

export function transmuteProblem(p: Penta, id: number): string | null {
  const s = stoneById(p, id);
  if (!s) return 'That stone is gone.';
  if (placeOf(p, id) >= 0) return 'Take it out first: only a stone in the pouch is transmuted.';
  if (p.dust < transmuteCost(s)) return `Transmuting it takes ${transmuteCost(s)} dust.`;
  return null;
}

/** Transmute a stone in the pouch: its kind rerolls among the other kinds of its size; tier and colours stay. */
export function transmute(p: Penta, id: number): boolean {
  if (transmuteProblem(p, id)) return false;
  const s = stoneById(p, id)!;
  spend(p, transmuteCost(s));
  const kinds = (STONES[s.kind].big ? BIG_STONES : SMALL_STONES).filter((k) => k !== s.kind) as StoneKind[];
  s.kind = kinds[Math.floor(randOf(p) * kinds.length)];
  changed(p);
  return true;
}

/* ------------------------------------------------------------------ */
/* What a change would do, and where a stone is best put               */
/* ------------------------------------------------------------------ */

/** The lines that would be lit after `act` is done to a copy of the board (the board itself is untouched). */
function litAfter(p: Penta, act: (copy: Penta) => boolean): number {
  const copy = structuredClone(p);
  return act(copy) ? litCount(copy) : litCount(p);
}

/**
 * The line each of a set stone's four shards faces now (by shard index), and whether it is lit. A shard facing a dark
 * line lights nothing, so (the turns being the best there are) recutting it can only keep or raise the lines lit;
 * recutting one on a lit line may darken it.
 */
export function shardLines(p: Penta, place: number): { line: number; lit: boolean }[] {
  if (p.board[place] == null) return [];
  const { lit } = settle(p);
  const order = ORDERS[p.turns!.order[place]];
  return [0, 1, 2, 3].map((k) => {
    const line = PLACE_LINES[place][order.indexOf(k)];
    return { line, lit: lit[line] };
  });
}

/** The chances a recut of a shard lights more lines and darkens some: every colour it can come out as, weighed. */
export function recutOdds(p: Penta, id: number, shard: number): { more: number; fewer: number } {
  const s = stoneById(p, id);
  if (!s) return { more: 0, fewer: 0 };
  const now = litCount(p);
  let more = 0;
  let fewer = 0;
  for (let colour = 0; colour <= COLOURS; colour++) {
    const chance = colour === PRISM ? PRISM_CHANCE : (1 - PRISM_CHANCE) / COLOURS;
    const n = litAfter(p, (q) => {
      const t = stoneById(q, id)!;
      t.shards = t.shards.map((c, i) => (i === shard ? colour : c));
      q.rev++;
      return true;
    });
    if (n > now) more += chance;
    if (n < now) fewer += chance;
  }
  return { more, fewer };
}

/** The lines lit once a stone is set in a place. */
export function litAfterSet(p: Penta, place: number, id: number): number {
  return litAfter(p, (q) => setStone(q, place, id));
}

/** What a Set would leave: the lines lit on the whole board, and of the four that meet the place. */
export function afterSet(p: Penta, place: number, id: number): { board: number; here: number } {
  const copy = structuredClone(p);
  const q = setStone(copy, place, id) ? copy : p;
  const { lit } = settle(q);
  return { board: lit.filter(Boolean).length, here: PLACE_LINES[place].filter((line) => lit[line]).length };
}

/**
 * Where a stone from the pouch is best put: a large stone on its own point; a small one, in this order, on a
 * crossing that holds its own kind at a lower tier (the lowest first), on an empty crossing, on a crossing of its own
 * kind at the same or a higher tier (so the card says "No gain"), and only when no crossing holds its kind, on the
 * crossing with the lowest tier. It never aims a stone at another kind's place while its own kind is set: a graft
 * there swaps one stat for another. The page asks this (the bot has its own rule, `botPenta`).
 */
export function bestPlaceFor(p: Penta, id: number): number {
  const s = stoneById(p, id);
  if (!s) return 0;
  const places = PLACES.map((_, i) => i).filter((i) => fits(i, s.kind));
  if (STONES[s.kind].big) return places[0];
  const tierAt = (i: number) => stoneById(p, p.board[i])?.tier ?? 0;
  const lowest = (from: number[]) => from.reduce((a, b) => (tierAt(b) < tierAt(a) ? b : a), from[0]);
  const own = places.filter((i) => stoneById(p, p.board[i])?.kind === s.kind);
  const lower = own.filter((i) => tierAt(i) < s.tier);
  if (lower.length) return lowest(lower);
  const empty = places.find((i) => p.board[i] == null);
  if (empty !== undefined) return empty;
  return lowest(own.length ? own : places);
}

/** Whether a stone in the pouch would be a step up somewhere it fits (an empty place, or a lower tier). */
export function isStepUp(p: Penta, s: Stone): boolean {
  return p.board.some((id, place) => fits(place, s.kind) && (stoneById(p, id)?.tier ?? 0) < s.tier);
}

/**
 * The stones in the pouch, out of the junk box, that are no step up anywhere they fit: what "junk the spare" sends
 * there. While a line is dark a stone with a prismatic shard is kept out of it: it matches every colour, so it is the
 * likeliest to light a line by a Set (weighing every stone's Set exactly is too slow for a page: playtest Blood Moon
 * round 2).
 */
export function spareStones(p: Penta): Stone[] {
  return pouchOf(p).filter((s) => !s.junk && isSpare(p, s));
}

/** Whether a stone (held or just found) is spare: no step up anywhere it fits, and no prismatic shard while a line is dark. */
export function isSpare(p: Penta, s: Stone): boolean {
  return !isStepUp(p, s) && !(litCount(p) < LINES.length && s.shards.includes(PRISM));
}

/**
 * Grind spare stones as they drop, or stop (the player's switch on the pouch): with it on, a stone found that is
 * spare (`isSpare`) goes straight to dust and never reaches the pouch. The stones already held are left alone.
 */
export function setAuto(p: Penta, on: boolean): boolean {
  if (!!p.auto === on) return false;
  if (on) p.auto = true;
  else delete p.auto;
  return true;
}

/**
 * The place where a Set of a stone from the pouch would light more lines than are lit now, or -1: only a place that
 * holds its own kind at its tier or lower is tried (an empty place or a lower tier is a step up already, and another
 * kind's place is a swap of stats). Exact, so slow (a search of the turns a place): a page asks it a stone at a time.
 */
export function lightsAt(p: Penta, id: number): number {
  const s = stoneById(p, id);
  if (!s || placeOf(p, id) >= 0) return -1;
  let best = -1;
  let most = litCount(p);
  for (let place = 0; place < PLACES.length; place++) {
    const there = stoneById(p, p.board[place]);
    if (!there || there.kind !== s.kind || there.tier > s.tier) continue;
    const n = litAfterSet(p, place, id);
    if (n > most) [best, most] = [place, n];
  }
  return best;
}

/** A way to light a dark line (`lineFixes`). */
export interface LineFixes {
  /** The line's two places, and the colour each shows it (null for an empty place). */
  ends: [number, number];
  faces: [number | null, number | null];
  /** The end that holds no stone, or -1: the line waits for one. */
  empty: number;
  /** Stones in the pouch a Set of which lights the line (at an empty end: the best that fit), with the lines lit after. */
  sets: { place: number; id: number; lit: number }[];
  /** Recutting the shard an end shows the line: its cost in dust and the chances it lights more lines or darkens some. */
  recuts: { place: number; id: number; shard: number; cost: number; more: number; fewer: number }[];
  /** Carving with a Moon Chisel, when one is held: the lower stone's shard to the colour the other end shows. Sure. */
  carve: { place: number; id: number; shard: number; colour: number } | null;
}

/**
 * Every way to light a dark line, for the page: a stone from the pouch set at one of its ends (only over its own
 * kind, so no stat is swapped), a recut of the shard an end shows it, a carving. Nothing for a lit line.
 */
export function lineFixes(p: Penta, line: number): LineFixes | null {
  const pair = LINES[line];
  const { lit, shard } = settle(p);
  if (!pair || lit[line]) return null;
  const ends: [number, number] = [pair[0], pair[1]];
  const stones = ends.map((place) => stoneById(p, p.board[place]));
  const faces = ends.map((place) => shard[place][PLACE_LINES[place].indexOf(line)]) as [number | null, number | null];
  const now = lit.filter(Boolean).length;
  const pouch = pouchOf(p).filter((s) => !s.junk);
  const lights = (place: number, id: number) => {
    const copy = structuredClone(p);
    if (!setStone(copy, place, id)) return 0;
    const after = settle(copy).lit;
    return after[line] ? after.filter(Boolean).length : 0;
  };
  const empty = ends.find((place) => p.board[place] == null) ?? -1;
  const sets: LineFixes['sets'] = [];
  if (empty >= 0) {
    for (const s of pouch.filter((x) => fits(empty, x.kind)).sort((a, b) => b.tier - a.tier || a.id - b.id).slice(0, 3)) sets.push({ place: empty, id: s.id, lit: litAfterSet(p, empty, s.id) });
    return { ends, faces, empty, sets, recuts: [], carve: null };
  }
  ends.forEach((place, i) => {
    for (const s of pouch) {
      if (s.kind !== stones[i]!.kind) continue;
      const n = lights(place, s.id);
      if (n > now) sets.push({ place, id: s.id, lit: n });
    }
  });
  const tierOf = (id: number) => stoneById(p, id)!.tier;
  sets.sort((a, b) => tierOf(b.id) - tierOf(a.id) || b.lit - a.lit || a.id - b.id);
  const facing = (place: number) => shardLines(p, place).findIndex((x) => x.line === line);
  const recuts = ends.map((place, i) => {
    const s = stones[i]!;
    const k = facing(place);
    return { place, id: s.id, shard: k, cost: recutCost(s), ...recutOdds(p, s.id, k) };
  });
  let carveFix: LineFixes['carve'] = null;
  if ((p.chisels ?? 0) >= 1) {
    const i = stones[0]!.tier <= stones[1]!.tier ? 0 : 1;
    const colour = faces[1 - i];
    if (colour !== null && colour !== PRISM) carveFix = { place: ends[i], id: stones[i]!.id, shard: facing(ends[i]), colour };
  }
  return { ends, faces, empty, sets: sets.slice(0, 3), recuts, carve: carveFix };
}

/**
 * The grafts that are surely a step up: for each place, the best stone in the pouch (out of the junk box) of the same
 * kind as the stone set there and of a higher tier, one stone a place, the lowest place first. A graft keeps the
 * place's shards, so the lines lit never change; nothing is weighed between kinds and no empty place is filled.
 */
export function stepUps(p: Penta): { place: number; id: number }[] {
  const used = new Set<number>();
  const out: { place: number; id: number }[] = [];
  const set = PLACES.map((_, place) => ({ place, s: stoneById(p, p.board[place]) })).filter((x) => x.s);
  set.sort((a, b) => a.s!.tier - b.s!.tier || a.place - b.place);
  for (const { place, s } of set) {
    const best = pouchOf(p)
      .filter((x) => !x.junk && !used.has(x.id) && x.kind === s!.kind && x.tier > s!.tier)
      .sort((a, b) => b.tier - a.tier || a.id - b.id)[0];
    if (!best) continue;
    used.add(best.id);
    out.push({ place, id: best.id });
  }
  return out;
}

/**
 * The best stone in the pouch (out of the junk box) for each empty place: the highest tier that fits, and of those a
 * kind the board does not hold yet; one stone a place. Setting is free, so these are steps up too.
 */
export function emptyFills(p: Penta): { place: number; id: number }[] {
  const used = new Set<number>();
  const kinds = new Set(p.board.map((id) => stoneById(p, id)?.kind));
  const out: { place: number; id: number }[] = [];
  for (let place = 0; place < PLACES.length; place++) {
    if (p.board[place] != null) continue;
    const fit = pouchOf(p)
      .filter((s) => !s.junk && !used.has(s.id) && fits(place, s.kind))
      .sort((a, b) => b.tier - a.tier || a.id - b.id);
    if (!fit.length) continue;
    const best = fit.find((s) => s.tier === fit[0].tier && !kinds.has(s.kind)) ?? fit[0];
    used.add(best.id);
    kinds.add(best.kind);
    out.push({ place, id: best.id });
  }
  return out;
}

/**
 * The stones of the pouch that are surely better: the best for each empty place, and a sure step up over its own kind.
 * The page's marks, its dot and what is said of a stone found all ask this (a Set that lights more lines is `lightsAt`).
 */
export function surelyBetter(p: Penta): Set<number> {
  return new Set([...emptyFills(p), ...stepUps(p)].map((x) => x.id));
}

/** Set the best stone in every empty place (`emptyFills`). Returns how many were set. */
export function setFills(p: Penta): number {
  let n = 0;
  for (const { place, id } of emptyFills(p)) if (setStone(p, place, id)) n++;
  return n;
}

/** The dust all of `stepUps` take, and how many of them (in order) the dust held pays for, and their dust. */
export function stepUpCost(p: Penta): { dust: number; payable: number; payableDust: number } {
  const costs = stepUps(p).map(({ id }) => graftCost(stoneById(p, id)!));
  let payable = 0;
  let payableDust = 0;
  while (payable < costs.length && payableDust + costs[payable] <= p.dust) payableDust += costs[payable++];
  return { dust: costs.reduce((t, x) => t + x, 0), payable, payableDust };
}

/** Graft every step up (`stepUps`) the dust pays for, in order. Returns how many were grafted. */
export function graftStepUps(p: Penta): number {
  let n = 0;
  for (const { place, id } of stepUps(p)) {
    if (graftProblem(p, place, id)) break;
    graft(p, place, id);
    n++;
  }
  return n;
}

/** Send every spare stone to the junk box (nothing is ground: Grind all is its own press). Returns how many went. */
export function junkSpare(p: Penta): number {
  const spare = spareStones(p);
  for (const s of spare) s.junk = true;
  if (spare.length) changed(p);
  return spare.length;
}

/**
 * The better way to put a stone from the pouch into a place, and the board after it (a copy): a Set (free, the stone
 * comes with its own shards and what sat there goes back to the pouch), or, where a graft is allowed and paid for,
 * the graft when the board is worth more with the old stone's shards kept (`boardWorth`). The page shows one button
 * and the game picks the way (the owner's call, 2026-12-16: nobody wants to weigh shards). Null when it cannot go there.
 */
export function putWay(p: Penta, place: number, id: number): { graft: boolean; cost: number; after: Penta } | null {
  if (placeOf(p, id) >= 0 || setProblem(p, place, id)) return null;
  const set = structuredClone(p);
  setStone(set, place, id);
  // A graft uses the old stone up: over another kind that is a stat given away for good, so such a stone is only ever set.
  if (graftProblem(p, place, id) || stoneById(p, p.board[place])?.kind !== stoneById(p, id)?.kind) return { graft: false, cost: 0, after: set };
  const grafted = structuredClone(p);
  graft(grafted, place, id);
  if (boardWorth(grafted).worth > boardWorth(set).worth + 1e-9) return { graft: true, cost: graftCost(stoneById(p, id)!), after: grafted };
  return { graft: false, cost: 0, after: set };
}

/** Put a stone from the pouch into a place the better way (`putWay`). */
export function put(p: Penta, place: number, id: number): boolean {
  const way = putWay(p, place, id);
  if (!way) return false;
  return way.graft ? graft(p, place, id) : setStone(p, place, id);
}

/**
 * Every better stone put in at one press: the best stone into each empty place, each sure step up the better way
 * (`putWay`; a graft the dust cannot pay becomes a Set when the board is still worth more), then each Set the page
 * found to light more lines (`lights`: a stone's id and its place, from `lightsAt`), checked again as the board
 * changes. Returns how many stones went in.
 */
export function putBetter(p: Penta, lights: Iterable<readonly [number, number]> = []): number {
  let n = setFills(p);
  for (const { place, id } of stepUps(p)) {
    const way = putWay(p, place, id);
    if (!way || boardWorth(way.after).worth <= boardWorth(p).worth + 1e-9) continue;
    if (way.graft ? graft(p, place, id) : setStone(p, place, id)) n++;
  }
  // The highest tier first, then the oldest, whatever order they were weighed in.
  const tierOf = (id: number) => stoneById(p, id)?.tier ?? 0;
  for (const [id, place] of [...lights].sort((a, b) => tierOf(b[0]) - tierOf(a[0]) || a[0] - b[0])) {
    if (place < 0 || placeOf(p, id) >= 0 || setProblem(p, place, id)) continue;
    if (litAfterSet(p, place, id) > litCount(p) && setStone(p, place, id)) n++;
  }
  return n;
}

/** Grind these stones of the pouch to dust at once (through the junk box, so the one undo covers them). Returns the dust. */
export function grindStones(p: Penta, ids: number[]): number {
  let any = false;
  for (const id of ids) any = setJunk(p, id, true) || any;
  return any ? grindJunk(p) : 0;
}

/* ------------------------------------------------------------------ */
/* The vision: the board's own meditation                              */
/* ------------------------------------------------------------------ */

/**
 * What a board is worth, to set one arrangement beside another: every set stone's tier at the game's own curve
 * (`STONE_TIER_POWER`) times the share it burns at (`STONE_BASE`, and `STONE_LINE` for each lit line it meets), so a
 * stone of any kind counts as much of its own best; and the lines lit.
 */
function worthOf(stones: (Stone | undefined)[]): { worth: number; lit: number } {
  const order = bestTurns(stones);
  const shardAt = (place: number, line: number) => {
    const s = stones[place];
    return s ? s.shards[ORDERS[order[place]][PLACE_LINES[place].indexOf(line)]] : null;
  };
  const lit = LINES.map(([a, b], line) => matches(shardAt(a, line), shardAt(b, line)));
  let worth = 0;
  stones.forEach((s, place) => {
    if (s) worth += Math.pow(s.tier, STONE_TIER_POWER) * (STONE_BASE + STONE_LINE * PLACE_LINES[place].filter((line) => lit[line]).length);
  });
  return { worth, lit: lit.filter(Boolean).length };
}

/** What the board is worth as it stands, and its lines lit (`worthOf`): the figure a vision is set beside. */
export function boardWorth(p: Penta, board: (number | null)[] = p.board): { worth: number; lit: number } {
  return worthOf(board.map((id) => stoneById(p, id)));
}

/** The most arrangements a vision weighs: enough for a full pouch, and under a tenth of a second. */
const VISION_TRIES = 6000;

/**
 * The best arrangement of the stones held that a search finds: which stone sits in each place, for the most worth
 * (`worthOf`: higher tiers and more lit lines; with a pact bound, all twenty lit comes first, since a pact works only
 * then). Every stone out of the junk box may be used, set or in the pouch. A crossing that holds a stone keeps its
 * kind (another kind there would swap one stat for another, which is the player's to choose), but small stones may
 * change crossings; an empty place takes any stone that fits. The search climbs from the board as it stands, the
 * best single change or swap at a time, so it is the same for the same stones; it is a search, not a proof.
 */
export function arrange(p: Penta): (number | null)[] {
  const search = arranging(p);
  for (;;) {
    const step = search.next();
    if (step.done) return step.value;
  }
}

/**
 * `arrange` a little at a time, for a page that must not stop while it searches: it yields the share of the search
 * done (a guess: the tries used of the most it takes) every few tries, and returns the arrangement. It reads `p` as
 * it runs, so give it a copy.
 */
export function* arranging(p: Penta): Generator<number, (number | null)[]> {
  const free = p.stones.filter((s) => !s.junk);
  const kindAt = PLACES.map((_, place) => stoneById(p, p.board[place])?.kind);
  // One stone of each tier and set of colours is enough to try at a place: the rest are its twins.
  const seen = new Set<string>();
  const board = p.board.map((id) => stoneById(p, id));
  const sign = (s: Stone) => `${s.kind}:${s.tier}:${[...s.shards].sort().join('')}`;
  board.forEach((s) => s && seen.add(sign(s)));
  const pool = [...free].sort((a, b) => b.tier - a.tier || a.id - b.id).filter((s) => board.includes(s) || (!seen.has(sign(s)) && !!seen.add(sign(s))));
  const allowed = (place: number, s: Stone) => fits(place, s.kind) && (!kindAt[place] || kindAt[place] === s.kind || !!PLACES[place].kind);
  let tries = 0;
  const bound = !!p.bound;
  const score = (stones: (Stone | undefined)[]) => {
    tries++;
    const w = worthOf(stones);
    return w.worth + (bound && w.lit === LINES.length ? 1e6 : 0) + w.lit * 1e-6;
  };
  // Empty places first take the highest stone that fits.
  for (let place = 0; place < PLACES.length; place++) {
    if (board[place]) continue;
    const fit = pool.filter((s) => allowed(place, s) && !board.includes(s));
    // Of the highest that fit, a kind the board does not hold yet.
    board[place] = fit.find((s) => s.tier === fit[0].tier && !board.some((x) => x?.kind === s.kind)) ?? fit[0];
  }
  let best = score(board);
  for (let round = 0; round < 60 && tries < VISION_TRIES; round++) {
    let better: (Stone | undefined)[] | null = null;
    let top = best + 1e-9;
    const tryIt = (next: (Stone | undefined)[]) => {
      const v = score(next);
      if (v > top) [top, better] = [v, next];
    };
    for (let place = 0; place < PLACES.length && tries < VISION_TRIES; place++) {
      yield Math.min(0.99, Math.max(tries / VISION_TRIES, (round * PLACES.length + place) / (12 * PLACES.length)));
      for (const s of pool) {
        if (board.includes(s) || !allowed(place, s)) continue;
        tryIt(board.map((x, i) => (i === place ? s : x)));
      }
      // Two crossings change stones (each keeps a kind it held only if both hold the same, or one is empty).
      for (let other = place + 1; other < PLACES.length; other++) {
        if (PLACES[place].kind || PLACES[other].kind) continue;
        const [a, b] = [board[place], board[other]];
        if (a === b || (a && b && sign(a) === sign(b))) continue;
        tryIt(board.map((x, i) => (i === place ? b : i === other ? a : x)));
      }
    }
    if (!better) break;
    board.splice(0, board.length, ...(better as (Stone | undefined)[]));
    best = top;
  }
  return board.map((s) => s?.id ?? null);
}

/** Whether an arrangement can still be laid: every stone is held, out of the junk box, fits its place and is used once. */
function visionFits(p: Penta, board: (number | null)[]): boolean {
  if (board.length !== PLACES.length) return false;
  const used = new Set<number>();
  return board.every((id, place) => {
    if (id == null) return true;
    const s = stoneById(p, id);
    if (!s || s.junk || !fits(place, s.kind) || used.has(id)) return false;
    used.add(id);
    return true;
  });
}

/** What a vision costs in soul power: `VISION_SOUL` for each tier of the highest stone held. */
export function visionCost(p: Penta): number {
  return Math.round(VISION_SOUL * Math.max(1, ...p.stones.map((s) => s.tier)));
}

export function visionProblem(p: Penta): string | null {
  if (!p.stones.some((s) => !s.junk)) return 'There are no stones to arrange yet.';
  if ((p.soul ?? 0) < visionCost(p)) return `A vision takes ${visionCost(p)} soul power.`;
  return null;
}

/** Pay for a vision and keep what it finds (`arrange`) until it is taken or let go. The board itself is not touched. */
export function seekVision(p: Penta): boolean {
  return keepVision(p, arrange(p));
}

/** Pay for a vision found (`arranging`, on a copy, by the page) and keep it; nothing when it can no longer be paid or laid. */
export function keepVision(p: Penta, board: (number | null)[]): boolean {
  if (visionProblem(p) || !visionFits(p, board)) return false;
  p.soul = (p.soul ?? 0) - visionCost(p);
  p.vision = { board: [...board] };
  return true;
}

/**
 * The vision kept, if it can still be laid (a stone of it ground or junked since ends it): its arrangement, the
 * places it changes, and the worth and lines lit now and with it.
 */
export function visionOf(p: Penta): { board: (number | null)[]; moves: number[]; now: { worth: number; lit: number }; then: { worth: number; lit: number } } | null {
  const v = p.vision;
  if (!v || !visionFits(p, v.board)) return null;
  return { board: v.board, moves: PLACES.map((_, i) => i).filter((i) => v.board[i] !== p.board[i]), now: boardWorth(p), then: boardWorth(p, v.board) };
}

/** Lay the vision's arrangement on the board (setting and moving stones is free); what it replaces goes to the pouch. */
export function takeVision(p: Penta): boolean {
  const v = visionOf(p);
  if (!v) return false;
  p.board = [...v.board];
  delete p.vision;
  changed(p);
  return true;
}

/** Let the vision go, the board as it is. */
export function dropVision(p: Penta): boolean {
  if (!p.vision) return false;
  delete p.vision;
  return true;
}

/* ------------------------------------------------------------------ */
/* The balance bot's rule of thumb (never the UI's)                    */
/* ------------------------------------------------------------------ */

/**
 * The bot sets in each place the highest-tier stone that fits it, grafting when it has the dust (so the colours
 * stay), and grinds the pouch's stones under the lowest tier set once the pouch is half full. Which pact it binds is
 * the bot's own (`pickPact` in bot.ts), weighed with forecasts.
 */
export function botPenta(p: Penta) {
  for (let place = 0; place < PLACES.length; place++) {
    const now = stoneById(p, p.board[place]);
    const best = pouchOf(p)
      .filter((s) => fits(place, s.kind) && s.tier > (now?.tier ?? 0))
      .sort((a, b) => b.tier - a.tier)[0];
    if (!best) continue;
    if (now && !graftProblem(p, place, best.id)) graft(p, place, best.id);
    else setStone(p, place, best.id);
  }
  // Light what is dark: recut a shard on a dark line, the cheaper stone's, while the dust lasts (a few tries a gate).
  for (let tries = 0; tries < 12 && litCount(p) < LINES.length; tries++) {
    const { lit, shard } = settle(p);
    // A dark line between two stones: one that ends at an empty place waits for a stone.
    const line = lit.findIndex((on, i) => !on && LINES[i].every((place) => p.board[place] != null));
    if (line < 0) break;
    const [a, b] = LINES[line];
    const sa = stoneById(p, p.board[a])!;
    const sb = stoneById(p, p.board[b])!;
    const [s, place] = sa.tier <= sb.tier ? [sa, a] : [sb, b];
    const colour = shard[place][PLACE_LINES[place].indexOf(line)];
    const i = Math.max(0, s.shards.indexOf(colour ?? -1));
    if (!recut(p, s.id, i)) break;
  }
  if (pouchOf(p).length > POUCH_CAP / 2) {
    const low = Math.min(...p.board.map((id) => stoneById(p, id)?.tier ?? 0));
    for (const s of pouchOf(p)) if (s.tier < Math.max(1, low) || s.tier <= low) s.junk = true;
    grindJunk(p);
    delete p.ground;
  }
}

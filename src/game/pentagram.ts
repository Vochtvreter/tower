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
  STONE_ELITE,
  STONE_LINE,
  STONES,
  STONE_TIERS,
  TOWERS,
  TRANSMUTE_COST,
  tuningChanges,
} from './data';
import type { BigStone, StoneKind } from './data';
import type { Character, Game, Penta, Run, Stone } from './types';
import { randOf } from './random';
import { hero, moonRisen } from './character';
import { keep } from './away';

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
 * The board the Blood Moon gives (the design page: the Eclipse's ten tier I stones): every point's own large
 * stone and five small ones, with colours at random. `seed` is its own luck from then on.
 */
export function newPenta(seed: number): Penta {
  const p: Penta = { stones: [], board: PLACES.map(() => null), dust: 0, next: 1, seed: seed >>> 0, rev: 1 };
  PLACES.forEach((place, i) => {
    const kind = place.kind ?? SMALL_STONES[Math.floor(randOf(p) * SMALL_STONES.length)];
    const stone = cutStone(p, kind, 1);
    p.stones.push(stone);
    p.board[i] = stone.id;
  });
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
  p.dust = Number.isFinite(p.dust) && p.dust! > 0 ? Math.floor(p.dust!) : 0;
  p.next = Math.max(Number.isInteger(p.next) ? p.next! : 1, ...p.stones.map((s) => s.id + 1));
  p.seed = Number.isFinite(p.seed) ? p.seed! >>> 0 : 1;
  p.rev = Number.isInteger(p.rev) ? p.rev! : 1;
  if (!Array.isArray(p.ground)) delete p.ground;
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

/**
 * Shards have no fixed places: each stone turns its four shards onto its four lines to light the most, and the
 * stones around it turn again with it, until no stone can light more by turning (each in turn, from the top).
 */
export function settle(p: Penta): Settled {
  const kept = SETTLED.get(p);
  if (kept && kept.rev === p.rev) return kept.settled;
  const stones = p.board.map((id) => stoneById(p, id));
  const order = PLACES.map(() => 0);
  const shardAt = (place: number, j: number): number | null => {
    const s = stones[place];
    return s ? s.shards[ORDERS[order[place]][j]] : null;
  };
  const other = (line: number, place: number) => (LINES[line][0] === place ? LINES[line][1] : LINES[line][0]);
  const score = (place: number) =>
    PLACE_LINES[place].reduce((n, line, j) => {
      const o = other(line, place);
      return n + (matches(shardAt(place, j), shardAt(o, PLACE_LINES[o].indexOf(line))) ? 1 : 0);
    }, 0);
  for (let round = 0; round < 12; round++) {
    let moved = false;
    for (let place = 0; place < PLACES.length; place++) {
      if (!stones[place]) continue;
      const was = order[place];
      let best = was;
      let top = score(place);
      for (let k = 0; k < ORDERS.length; k++) {
        order[place] = k;
        const s = score(place);
        if (s > top) {
          top = s;
          best = k;
        }
      }
      order[place] = best;
      if (best !== was) moved = true;
    }
    if (!moved) break;
  }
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
  const v = def.step * tier * burn * boost;
  return def.cap > 0 ? Math.min(def.cap, v) : v;
}

/** A stone's power in words: its text with the figure put in. */
export function stoneText(kind: StoneKind, value: number): string {
  const def = STONES[kind];
  const figure = kind === 'keen' ? `+${round1(value)}` : def.big ? `${round1(value * 100)}%` : `+${round1(value * 100)}%`;
  return def.text.replace('{v}', figure);
}

function round1(v: number): string {
  return String(Math.round(v * 10) / 10);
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
  p.board.forEach((id, place) => {
    const s = stoneById(p, id);
    if (!s) return;
    const key = STONES[s.kind].big ? (s.kind as keyof StonePowers) : SMALL_STAT[s.kind];
    out[key] += stoneValue(s.kind, s.tier, burnAt(p, place));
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

/** The tier of stone a tower's monsters drop: I in the Blood Spire to V in the Blood Needle, none in a pale tower. */
export function stoneTierOf(towerId: string): number {
  if (!TOWERS[towerId]?.moon) return 0;
  return Math.min(STONE_TIERS, SET_TWO_ORDER.indexOf(towerId) + 1);
}

/** Dust a stone grinds to. */
export function grindOf(tier: number): number {
  return GRIND_DUST * 2 ** (tier - 1);
}

/**
 * A kill in a blood tower may drop a stone of the tower's tier (a boss always does), kept at the away rate like
 * any drop. With the pouch full it is ground to dust on the spot. Returns the stone kept, or null.
 */
export function dropStone(g: Game, run: Run, elite: boolean, boss: boolean): Stone | null {
  const p = hero(g).penta;
  const tier = stoneTierOf(run.towerId);
  if (!p || tier <= 0) return null;
  const chance = boss ? 1 : STONE_DROP * (elite ? STONE_ELITE : 1);
  if (randOf(p) >= chance || !keep(g, 1)) return null;
  run.stones = (run.stones ?? 0) + 1;
  return findStone(p, tier);
}

/** A stone of a tier found: into the pouch, or with the pouch full ground to dust on the spot (null). */
function findStone(p: Penta, tier: number): Stone | null {
  const big = randOf(p) < STONE_BIG;
  const kinds = big ? BIG_STONES : SMALL_STONES;
  const stone = cutStone(p, kinds[Math.floor(randOf(p) * kinds.length)], tier);
  p.rev++;
  if (pouchOf(p).length >= POUCH_CAP) {
    p.dust += grindOf(tier);
    return null;
  }
  p.stones.push(stone);
  return stone;
}

/**
 * Stones from time the game did not play (`payAbsence`): `kills` ordinary kills and `bosses` boss kills in a
 * tower, each at its chance on the Pentagram's own luck, as live kills would find them (elites are not told
 * apart). Returns how many were found.
 */
export function stonesAway(c: Character, towerId: string, kills: number, bosses: number): number {
  const p = c.penta;
  const tier = stoneTierOf(towerId);
  if (!p || tier <= 0) return 0;
  let found = 0;
  for (let i = 0; i < kills + bosses; i++) {
    if (i < kills && randOf(p) >= STONE_DROP) continue;
    findStone(p, tier);
    found++;
  }
  return found;
}

/* ------------------------------------------------------------------ */
/* What the player does                                                */
/* ------------------------------------------------------------------ */

function changed(p: Penta) {
  p.rev++;
}

/** Why a stone cannot be set in a place, or null. Setting and moving are free; a set stone goes back to the pouch. */
export function setProblem(p: Penta, place: number, id: number): string | null {
  const s = stoneById(p, id);
  if (!s) return 'That stone is gone.';
  if (place < 0 || place >= PLACES.length) return 'There is no such place.';
  if (!fits(place, s.kind)) return PLACES[place].kind ? `Only a ${STONES[PLACES[place].kind as BigStone].name} sits on this point.` : 'Only a small stone sits on a crossing.';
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
/* The balance bot's rule of thumb (never the UI's)                    */
/* ------------------------------------------------------------------ */

/**
 * The bot sets in each place the highest-tier stone that fits it, grafting when it has the dust (so the colours
 * stay), and grinds the pouch's stones under the lowest tier set once the pouch is half full.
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
  if (pouchOf(p).length > POUCH_CAP / 2) {
    const low = Math.min(...p.board.map((id) => stoneById(p, id)?.tier ?? 0));
    for (const s of pouchOf(p)) if (s.tier < Math.max(1, low) || s.tier <= low) s.junk = true;
    grindJunk(p);
    delete p.ground;
  }
}

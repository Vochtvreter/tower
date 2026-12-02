import { T_GATE, TOWERS, TOWER_ORDER } from './data';
import { beginClimb, enterTower, hero, statsAt, step, xpEarned } from './sim';
import type { Build, Character, Game, Save } from './types';
import { SLOTS, STAT_IDS } from './types';

/**
 * Forecasts: play the next climb ahead of time on a copy of the save, to show
 * what the climber's build, or any other build tried on them, is likely to do.
 *
 * Climbs differ from one another by luck, so a forecast is an average with a
 * margin of error. `simulate` plays a batch of climbs and returns raw sums,
 * `merge` adds batches together and `summarize` turns the sums into a forecast.
 */

/** A running total and total of squares, enough for a mean and its error. */
type Sum = [total: number, squares: number];

/** Raw results of a number of simulated climbs. Batches can be merged. */
export interface Tally {
  towerId: string;
  climbs: number;
  clears: number;
  depth: Sum;
  seconds: Sum;
  gold: Sum;
  xp: Sum;
  /** Seconds the climbs took in all, counting the wait at the gate before each. */
  elapsed: number;
  /** How many climbs ended in each room, in climbing order, with clears counted in one extra slot at the end. */
  ends: number[];
}

export interface Forecast {
  towerId: string;
  climbs: number;
  /** How many of the climbs cleared the tower. */
  clears: number;
  /**
   * Average depth in rooms. A room the climber fell in counts for the share of
   * its enemies beaten. A clear counts as every room plus the share of health
   * left at the end, so a safer clear is deeper than a narrow one.
   */
  depth: number;
  /** Rooms in the tower. */
  totalRooms: number;
  /** Average seconds spent climbing. */
  seconds: number;
  /** Gold earned per minute of game time, counting the climb reward and the wait at the gate. */
  goldPerMinute: number;
  /** Experience earned per minute of game time, counting the wait at the gate. */
  xpPerMinute: number;
  /** How many climbs ended in each room, in climbing order; the last slot (index `totalRooms`) counts clears. */
  ends: number[];
  /** Standard errors of the averages above: how far luck alone could move them. */
  depthError: number;
  secondsError: number;
  goldError: number;
  xpError: number;
}

export interface SimulateOptions {
  /** Forecast as if the climber had these points, skills and items instead of their own. */
  build?: Build | null;
  towerId?: string;
  /** Index of the first climb to play. Each index has its own fixed dice. */
  from?: number;
  climbs?: number;
}

/** Climbs played in one go. */
export const FORECAST_BATCH = 10;
/** Climbs the always-visible forecast is refined up to. */
export const FORECAST_CLIMBS = 50;
/** How many runs the planner can be asked to simulate. */
export const RUN_CHOICES = [100, 500, 1000];

const DT = 0.05;
/** A climb that runs this long (game seconds) is cut off where it stands. */
const MAX_SECONDS = 1800;

/** Seed of the nth forecast climb. Fixed, so the same build always gets the same forecast. */
function climbSeed(n: number): number {
  return Math.imul(n + 1, 0x9e3779b1) >>> 0;
}

/**
 * Identifies everything about a climber that changes a forecast. Experience
 * is left out on purpose so the forecast does not need redoing after every kill.
 */
export function buildKey(c: Character, towerId: string, build?: Build | null): string {
  const b = build ?? c;
  // Points and items are listed in a fixed order so the same build always gives the same key.
  return JSON.stringify([towerId, c.classId, c.level, STAT_IDS.map((s) => b.points[s]), b.skills, wornBy(c, b)]);
}

/** The climber's equipment with a build's items put on over it, slot by slot in a fixed order. */
function wornBy(c: Character, build: Build): Character['equipment'] {
  const out: Character['equipment'] = {};
  for (const slot of SLOTS) {
    const item = build.equipment[slot] ?? c.equipment[slot];
    if (item) out[slot] = item;
  }
  return out;
}

function totalRooms(towerId: string): number {
  return TOWERS[towerId].floors.reduce((n, f) => n + f.rooms.length, 0);
}

function roomsBefore(towerId: string, floor: number, room: number): number {
  const floors = TOWERS[towerId].floors;
  let n = room;
  for (let f = 0; f < floor; f++) n += floors[f].rooms.length;
  return n;
}

/** The room a depth falls in, and how much of that room is done. */
export function placeAt(towerId: string, depth: number): { index: number; floor: number; roomName: string; done: number } {
  const floors = TOWERS[towerId].floors;
  const index = Math.min(totalRooms(towerId) - 1, Math.max(0, Math.floor(depth)));
  let left = index;
  let f = 0;
  while (left >= floors[f].rooms.length) left -= floors[f++].rooms.length;
  return { index, floor: f + 1, roomName: floors[f].rooms[left].name, done: Math.min(1, Math.max(0, depth - index)) };
}

/** How deep the run stands right now, in rooms. */
function standing(g: Game): number {
  const run = g.run!;
  const e = run.enemy;
  const beaten = run.roomIndex + (e ? 1 - Math.max(0, e.hp) / e.maxHp : 0);
  // Stay just short of the next room: the climber did not get there.
  const roomDone = run.roomTotal > 0 ? Math.min(0.99, Math.max(0, beaten / run.roomTotal)) : 0;
  return roomsBefore(run.towerId, run.floor, run.room) + roomDone;
}

function add(sum: Sum, value: number) {
  sum[0] += value;
  sum[1] += value * value;
}

/** Play a batch of climbs from the gate. The save passed in is not changed. */
export function simulate(save: Save, options: SimulateOptions = {}): Tally {
  const towerId = options.towerId ?? TOWER_ORDER[0];
  const from = options.from ?? 0;
  const climbs = Math.max(1, options.climbs ?? FORECAST_BATCH);
  const rooms = totalRooms(towerId);
  const frozen = JSON.stringify(save);
  const tally: Tally = { towerId, climbs, clears: 0, depth: [0, 0], seconds: [0, 0], gold: [0, 0], xp: [0, 0], elapsed: 0, ends: new Array<number>(rooms + 1).fill(0) };

  for (let n = from; n < from + climbs; n++) {
    const g: Game = { save: JSON.parse(frozen) as Save, run: null };
    g.save.seed = climbSeed(n);
    g.save.autoClimb = false;
    // Orders would be bought on the way back in and spoil the gold count.
    g.save.orders = [];
    const c = hero(g);
    if (options.build) {
      c.equipment = wornBy(c, options.build);
      c.points = { ...options.build.points };
      c.skills = [...options.build.skills];
    }
    // What is worn is the collection's one of its kind, so a find must beat it to take its place.
    // A shop item tried on counts as bought; otherwise a lesser find of its kind would replace it.
    for (const item of Object.values(c.equipment)) {
      const at = g.save.collection.findIndex((i) => i.base === item.base);
      if (at >= 0) g.save.collection[at] = item;
      else g.save.collection.push(item);
    }
    const goldBefore = g.save.gold;
    const xpBefore = xpEarned(c.level, c.xp);

    // The UI only asks about the tower the climber stands at; anything else is a mistake to report plainly.
    if (!enterTower(g, towerId)) throw new Error(`Cannot forecast ${towerId}: no class chosen, or the tower is not open yet.`);
    beginClimb(g);
    let t = 0;
    // The run is wiped once the climber is back at the gate, so note how it ended as it happens.
    let ended: { depth: number; seconds: number } | null = null;
    while (g.run!.phase !== 'gate' && t < MAX_SECONDS) {
      step(g, DT);
      t += DT;
      const run = g.run!;
      if (ended) continue;
      if (run.phase === 'dead') ended = { depth: standing(g), seconds: run.time };
      else if (run.phase === 'victory') {
        tally.clears++;
        ended = { depth: rooms + Math.max(0, run.hp) / statsAt(g).maxHp, seconds: run.time };
      }
    }
    // No ending on record means the climb hit the time limit and is still out there.
    const depth = ended ? ended.depth : standing(g);
    tally.ends[Math.min(rooms, Math.floor(depth))]++;
    add(tally.depth, depth);
    add(tally.seconds, ended ? ended.seconds : g.run!.time);
    add(tally.gold, g.save.gold - goldBefore);
    add(tally.xp, xpEarned(hero(g).level, hero(g).xp) - xpBefore);
    tally.elapsed += t + T_GATE;
  }
  return tally;
}

/** Add two batches for the same build together. */
export function merge(a: Tally, b: Tally): Tally {
  const sum = (x: Sum, y: Sum): Sum => [x[0] + y[0], x[1] + y[1]];
  return {
    towerId: a.towerId,
    climbs: a.climbs + b.climbs,
    clears: a.clears + b.clears,
    depth: sum(a.depth, b.depth),
    seconds: sum(a.seconds, b.seconds),
    gold: sum(a.gold, b.gold),
    xp: sum(a.xp, b.xp),
    elapsed: a.elapsed + b.elapsed,
    ends: a.ends.map((n, i) => n + b.ends[i]),
  };
}

/** Standard error of the mean of n values, from their total and total of squares. */
function errorOf([total, squares]: Sum, n: number): number {
  if (n < 2) return 0;
  const variance = Math.max(0, squares - (total * total) / n) / (n - 1);
  return Math.sqrt(variance / n);
}

export function summarize(t: Tally): Forecast {
  const minutesEach = t.elapsed / t.climbs / 60;
  return {
    towerId: t.towerId,
    climbs: t.climbs,
    clears: t.clears,
    depth: t.depth[0] / t.climbs,
    totalRooms: totalRooms(t.towerId),
    seconds: t.seconds[0] / t.climbs,
    goldPerMinute: t.gold[0] / t.climbs / minutesEach,
    xpPerMinute: t.xp[0] / t.climbs / minutesEach,
    ends: t.ends,
    depthError: errorOf(t.depth, t.climbs),
    secondsError: errorOf(t.seconds, t.climbs),
    goldError: errorOf(t.gold, t.climbs) / minutesEach,
    xpError: errorOf(t.xp, t.climbs) / minutesEach,
  };
}

/** Simulate one batch of climbs and summarise it. */
export function forecast(save: Save, options: SimulateOptions = {}): Forecast {
  return summarize(simulate(save, options));
}

/** True when two averages differ by more than luck alone would explain (about two standard errors). */
export function differs(a: number, b: number, errorA: number, errorB: number): boolean {
  return Math.abs(a - b) > 2 * Math.sqrt(errorA * errorA + errorB * errorB);
}

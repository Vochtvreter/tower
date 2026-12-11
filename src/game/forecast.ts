/**
 * Forecasts: plays the next climb ahead of time on a plain-data copy of the save
 * (`simulate`), tallies where the climbs end and sums them up. Runs in a web worker.
 */

import { CLASS_SKILLS, GEAR_LINES, T_GATE, TOWERS, TOWER_ORDER } from './data';
import { beginClimb, enterTower, hero, imagine, runDepth, statsAt, step, totalRooms, xpEarned } from './sim';
import type { Upgrade } from './sim';
import type { Build, Character, Game, Save } from './types';
import { PIECES, POINT_IDS } from './types';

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
  /** Materials dropped in all the climbs, by material. */
  mats: Record<string, number>;
  /** Trophies of the Hunt taken in all the climbs, by monster kind (none when no climb was a hunt). */
  trophies?: Record<string, number>;
  /** For each monster kind with a rare: kills in all the climbs, and the sum of the rare's chance at each (`Run.odds`). */
  odds?: Record<string, [kills: number, chance: number]>;
  /**
   * Each climb's own figures, by the number of the dice it was played on, so two
   * builds can be set side by side climb by climb (`gainOver` in optimize.ts).
   */
  each?: ClimbFigures[];
}

/** One climb: the number of its dice (`climbSeed`), depth, experience, gold, and seconds with the wait at the gate. */
export type ClimbFigures = [n: number, depth: number, xp: number, gold: number, seconds: number];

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
  /** Each material dropped per minute of game time, counting the wait at the gate. */
  matsPerMinute: Record<string, number>;
  /** Each trophy of the Hunt taken per minute of game time, by monster kind. */
  trophiesPerMinute: Record<string, number>;
}

export interface SimulateOptions {
  /** Forecast as if the climber had these points instead of their own. */
  build?: Build | null;
  /** Forecast as if this upgrade were bought first (`imagine`; its price is not paid). */
  upgrade?: Upgrade | null;
  towerId?: string;
  /** Index of the first climb to play. Each index has its own fixed dice. */
  from?: number;
  climbs?: number;
}

/** Climbs played in one go. */
export const FORECAST_BATCH = 10;
/** Climbs the always-visible forecast is refined up to. */
export const FORECAST_CLIMBS = 50;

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
  // Points and gear are listed in a fixed order so the same build always gives the same key.
  // Skills (the alterations learned) and their ranks are the climber's own, not the build's.
  return JSON.stringify([towerId, c.classId, c.level, POINT_IDS.map((s) => b.points[s]), c.skills, CLASS_SKILLS[c.classId].map((id) => c.skillRanks?.[id] ?? 1), PIECES.map((p) => c.tiers[p]), GEAR_LINES[c.classId].map((l) => c.ranks[l.id] ?? 0)]);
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
  const tally: Tally = { towerId, climbs, clears: 0, depth: [0, 0], seconds: [0, 0], gold: [0, 0], xp: [0, 0], elapsed: 0, ends: new Array<number>(rooms + 1).fill(0), mats: {}, each: [] };

  for (let n = from; n < from + climbs; n++) {
    const g: Game = { save: JSON.parse(frozen) as Save, run: null };
    g.save.seed = climbSeed(n);
    g.save.autoClimb = false;
    if (options.upgrade) imagine(g.save, options.upgrade);
    const c = hero(g);
    if (options.build) {
      c.points = { ...options.build.points };
    }
    const goldBefore = hero(g).gold;
    const xpBefore = xpEarned(c.level, c.xp);
    const matsBefore = { ...c.mats };
    const trophiesBefore = { ...c.trophies };

    // The UI only asks about the tower the climber stands at; anything else is a mistake to report plainly.
    if (!enterTower(g, towerId)) throw new Error(`Cannot forecast ${towerId}: no class chosen, or the tower is not open yet.`);
    beginClimb(g);
    // The climb's own run: it is replaced as the climber comes back to the gate.
    const climb = g.run!;
    let t = 0;
    // The run is wiped once the climber is back at the gate, so note how it ended as it happens.
    let ended: { depth: number; seconds: number } | null = null;
    while (g.run!.phase !== 'gate' && t < MAX_SECONDS) {
      step(g, DT);
      t += DT;
      const run = g.run!;
      if (ended) continue;
      if (run.phase === 'dead') ended = { depth: runDepth(g), seconds: run.time };
      else if (run.phase === 'victory') {
        tally.clears++;
        ended = { depth: rooms + Math.max(0, run.hp) / statsAt(g).maxHp, seconds: run.time };
      }
    }
    // No ending on record means the climb hit the time limit and is still out there.
    const depth = ended ? ended.depth : runDepth(g);
    tally.ends[Math.min(rooms, Math.floor(depth))]++;
    add(tally.depth, depth);
    add(tally.seconds, ended ? ended.seconds : g.run!.time);
    const gold = hero(g).gold - goldBefore;
    const xp = xpEarned(hero(g).level, hero(g).xp) - xpBefore;
    add(tally.gold, gold);
    add(tally.xp, xp);
    for (const [m, n] of Object.entries(hero(g).mats)) if (n > (matsBefore[m] ?? 0)) tally.mats[m] = (tally.mats[m] ?? 0) + n - (matsBefore[m] ?? 0);
    for (const [m, n] of Object.entries(hero(g).trophies ?? {})) if (n > (trophiesBefore[m] ?? 0)) (tally.trophies ??= {})[m] = (tally.trophies[m] ?? 0) + n - (trophiesBefore[m] ?? 0);
    for (const [type, [k, p]] of Object.entries(climb.odds ?? {})) {
      const o = ((tally.odds ??= {})[type] ??= [0, 0]);
      o[0] += k;
      o[1] += p;
    }
    tally.elapsed += t + T_GATE;
    tally.each!.push([n, depth, xp, gold, t + T_GATE]);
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
    mats: Object.fromEntries([...new Set([...Object.keys(a.mats), ...Object.keys(b.mats)])].map((m) => [m, (a.mats[m] ?? 0) + (b.mats[m] ?? 0)])),
    ...(a.trophies || b.trophies ? { trophies: Object.fromEntries([...new Set([...Object.keys(a.trophies ?? {}), ...Object.keys(b.trophies ?? {})])].map((m) => [m, (a.trophies?.[m] ?? 0) + (b.trophies?.[m] ?? 0)])) } : {}),
    ...(a.each && b.each ? { each: [...a.each, ...b.each] } : {}),
    ...(a.odds || b.odds ? { odds: Object.fromEntries([...new Set([...Object.keys(a.odds ?? {}), ...Object.keys(b.odds ?? {})])].map((m): [string, [number, number]] => [m, [(a.odds?.[m]?.[0] ?? 0) + (b.odds?.[m]?.[0] ?? 0), (a.odds?.[m]?.[1] ?? 0) + (b.odds?.[m]?.[1] ?? 0)]])) } : {}),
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
    matsPerMinute: Object.fromEntries(Object.entries(t.mats).map(([m, n]) => [m, n / t.climbs / minutesEach])),
    trophiesPerMinute: Object.fromEntries(Object.entries(t.trophies ?? {}).map(([m, n]) => [m, n / t.climbs / minutesEach])),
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

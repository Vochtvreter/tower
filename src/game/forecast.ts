/**
 * Forecasts: plays the next climb ahead of time on a plain-data copy of the save
 * (`simulate`), tallies where the climbs end and sums them up. Runs in a web worker.
 */

import { CLASS_SKILLS, GEAR_LINES, POTION_IDS, isSummit, T_GATE, TOWERS, TOWER_ORDER } from './data';
import { moonRisen, potionCover, potionPowers, towerPay, beginClimb, enterTower, hero, imagine, pactPowers, runDepth, statsAt, step, stonePowers, totalRooms, xpEarned } from './sim';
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
  /** Kills in all the climbs (time away counts them among the climber's deeds). Missing in a tally made up by a test. */
  kills?: number;
  /** Chest openings during these climbs, including those without a bonus. */
  chests?: number;
  /** Materials dropped in all the climbs, by material. */
  mats: Record<string, number>;
  /** Trophies of the Hunt taken in all the climbs, by monster kind (none when no climb was a hunt). */
  trophies?: Record<string, number>;
  /** For each monster kind with a rare: kills in all the climbs, and the sum of the rare's chance at each (`Run.odds`). */
  odds?: Record<string, [kills: number, chance: number]>;
  /** What the climbs' ordinary kills, not their bosses, were worth to the Pentagram: stones (the sum of each kill's chance) and soul power (`Run.stoneChance`, `Run.soul`). */
  stones?: number;
  soul?: number;
  /** The sum of the chances of a bonus the climbs' chests had (`Run.bonusChance`): what time away draws its chests' bonuses from. */
  bonus?: number;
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
  /** Each climb's own figures (the tally's, not a copy), so two forecasts can be set side by side on the same dice (`compareOver`). */
  each?: ClimbFigures[];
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
 * What is left of each potion at work, for the key: the same all along while it outlasts the longest climb played
 * (`MAX_SECONDS`), then in steps of about a fifth of what is left. Counted in half minutes, a potion running down had
 * the same climbs played again twice a minute for as long as it worked, and with Auto-drink that is always.
 */
export function coverKey(c: Character): [string, number][] {
  const step = (halves: number) => (halves >= MAX_SECONDS / 30 ? 99 : Math.ceil(Math.log(halves) / Math.log(1.25)));
  return POTION_IDS.filter((id) => (c.alchemy?.active[id] ?? 0) > 0).map((id) => [id, step(Math.max(1, Math.ceil(potionCover(c, id) / 30)))]);
}

/**
 * Key the effects of the build, excluding banked XP and stones still in the pouch. Without `timed` it leaves out how
 * long the potions at work still last: the build as the player sees it, which a clock does not change.
 */
export function buildKey(c: Character, towerId: string, build?: Build | null, timed = true): string {
  const b = build ?? c;
  const hunt = !!c.hunt?.[towerId];
  const perks = hunt || isSummit(towerId) || TOWERS[towerId]?.moon ? c.perks : null;
  const moon = moonRisen(c) ? c.moonFrom ?? 0 : null;
  const effects = [towerPay(c, towerId), hunt, perks, moon, potionPowers(c), timed ? coverKey(c) : null, c.alchemy?.boons];
  return JSON.stringify([towerId, c.classId, c.level, POINT_IDS.map((s) => b.points[s]), c.skills, CLASS_SKILLS[c.classId].map((id) => c.skillRanks?.[id] ?? 1), PIECES.map((p) => c.tiers[p]), GEAR_LINES[c.classId].map((l) => c.ranks[l.id] ?? 0), ...pentaKey(c), ...effects]);
}

/** What the climber's board and bound pact do in a fight, or nothing before the Pentagram. */
function pentaKey(c: Character): unknown[] {
  if (!c.penta) return [];
  return [Object.values(stonePowers(c)).map(round6), Object.values(pactPowers(c)).map((v) => (Array.isArray(v) ? v.map(round6) : round6(v)))];
}

function round6(v: number): number {
  return Math.round(v * 1e6) / 1e6;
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
    if (options.upgrade) imagine(g.save, options.upgrade);
    const c = hero(g);
    if (options.build) {
      c.points = { ...options.build.points };
    }
    const chestsBefore = c.deeds?.chests ?? 0;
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
    if (climb.stoneChance) tally.stones = (tally.stones ?? 0) + climb.stoneChance;
    if (climb.soul) tally.soul = (tally.soul ?? 0) + climb.soul;
    if (climb.bonusChance) tally.bonus = (tally.bonus ?? 0) + climb.bonusChance;
    tally.kills = (tally.kills ?? 0) + climb.kills;
    tally.chests = (tally.chests ?? 0) + ((c.deeds?.chests ?? 0) - chestsBefore);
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
    ...(a.chests !== undefined || b.chests !== undefined ? { chests: (a.chests ?? 0) + (b.chests ?? 0) } : {}),
    ...(a.kills !== undefined || b.kills !== undefined ? { kills: (a.kills ?? 0) + (b.kills ?? 0) } : {}),
    ...(a.stones || b.stones ? { stones: (a.stones ?? 0) + (b.stones ?? 0) } : {}),
    ...(a.soul || b.soul ? { soul: (a.soul ?? 0) + (b.soul ?? 0) } : {}),
    ...(a.bonus || b.bonus ? { bonus: (a.bonus ?? 0) + (b.bonus ?? 0) } : {}),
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
    ...(t.each ? { each: t.each } : {}),
  };
}

/** Simulate one batch of climbs and summarise it. */
export function forecast(save: Save, options: SimulateOptions = {}): Forecast {
  return summarize(simulate(save, options));
}

/** A change from one forecast to another over the same climbs: the mean difference and how far luck could move it. */
export interface Change {
  gain: number;
  error: number;
}

/** Two forecasts set side by side over the climbs both played, on the same dice (balance B4). */
export interface Compared {
  /** How many climbs both played. */
  climbs: number;
  /** Rooms deeper on average. */
  depth: Change;
  /** The share of climbs that clear, 0 to 1, and each side's share over these climbs. */
  clears: Change & { now: number; before: number };
  /** Seconds a climb. */
  seconds: Change;
  /** Gold and experience a minute of game time. */
  gold: Change;
  xp: Change;
}

/**
 * Compare a forecast with an earlier one over the climbs both have played, climb by climb on the
 * same dice (as `gainOver` in optimize.ts does for meditation), so a change is judged on its own
 * and not on the luck of two different sets of climbs. Null when they share fewer than two climbs.
 */
export function compareOver(now: Forecast, before: Forecast): Compared | null {
  if (!now.each || !before.each || now.towerId !== before.towerId) return null;
  const theirs = new Map(before.each.map((c) => [c[0], c]));
  const pairs = now.each.flatMap((c) => (theirs.has(c[0]) ? [[c, theirs.get(c[0])!] as const] : []));
  const n = pairs.length;
  if (n < 2) return null;
  const change = (diffs: number[], gain = diffs.reduce((x, y) => x + y, 0) / n): Change => {
    const m = diffs.reduce((x, y) => x + y, 0) / n;
    const variance = diffs.reduce((x, d) => x + (d - m) ** 2, 0) / (n - 1);
    return { gain, error: Math.sqrt(variance / n) };
  };
  const rooms = now.totalRooms;
  const cleared = (c: ClimbFigures) => (c[1] >= rooms ? 1 : 0);
  // A minute's worth: what was earned over the seconds it took, each climb's part in it (a ratio's error, as `gainOver`).
  const rate = (at: 2 | 3): Change => {
    const side = (i: 0 | 1) => {
      const seconds = pairs.reduce((x, p) => x + p[i][4], 0);
      return { r: pairs.reduce((x, p) => x + p[i][at], 0) / seconds, mean: seconds / n };
    };
    const a = side(0);
    const b = side(1);
    return change(
      pairs.map(([x, y]) => (60 * (x[at] - a.r * x[4])) / a.mean - (60 * (y[at] - b.r * y[4])) / b.mean),
      60 * (a.r - b.r),
    );
  };
  const clears = change(pairs.map(([x, y]) => cleared(x) - cleared(y)));
  return {
    climbs: n,
    depth: change(pairs.map(([x, y]) => x[1] - y[1])),
    clears: { ...clears, now: pairs.reduce((x, p) => x + cleared(p[0]), 0) / n, before: pairs.reduce((x, p) => x + cleared(p[1]), 0) / n },
    seconds: change(pairs.map(([x, y]) => x[4] - y[4])),
    gold: rate(3),
    xp: rate(2),
  };
}

/** True when a change over the same climbs is more than luck alone would explain (about two standard errors). */
export function changed(c: Change): boolean {
  return Math.abs(c.gain) > 2 * c.error;
}

/** True when two averages differ by more than luck alone would explain (about two standard errors). */
export function differs(a: number, b: number, errorA: number, errorB: number): boolean {
  return Math.abs(a - b) > 2 * Math.sqrt(errorA * errorA + errorB * errorB);
}

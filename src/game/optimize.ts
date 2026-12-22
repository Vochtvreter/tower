/**
 * Meditation's search: generators that ask for forecast climbs of stat-point splits
 * and settle on the split that best meets the goal (the deepest, or the most
 * experience a minute), saying why each try is made (`Why`).
 * It plays no climb itself.
 */

import { POINTS_PER_LEVEL, SUMMIT, TOWER_ORDER } from './data';
import { differs, merge, simulate, summarize } from './forecast';
import type { Forecast, Tally } from './forecast';
import { WEIGH_ALL, buyImagined, changedSince, costOf, earn, finalOpen, hero, huntProblem, totalRooms, imagine, holdings, leftOf, outOfReach, pointsAfter, towerOpen, upgradeKey, upgradeName, upgradesOf, waitFor } from './sim';
import type { Income, Upgrade, WeighChoices } from './sim';
import type { Build, Character, Game, PointId, Save } from './types';
import { POINT_IDS, STAT_IDS } from './types';

/**
 * Meditation: thousands of imagined climbs that look for a better build, for
 * free, while the climber sits at the gate (src/meditating.ts runs it, the
 * meditation screen shows it).
 *
 * It is a Monte Carlo search. Every build it tries is judged by forecast
 * climbs (`simulate`), each climb on the same fixed dice as the same climb of
 * every other build, so two builds are compared on equal luck. For points it
 * scans the splits in quarters, looks closer at the best few, then walks from
 * the best one by moving points between stats, a big step first and smaller
 * ones as it stops finding anything better. The finalists, and the build it started
 * from, are then played again on fresh dice, and the best wins: the winner
 * is judged on climbs it was not picked on, so its figure is not flattered by
 * luck, and a build that does not beat the start by more than luck leaves the
 * start be.
 *
 * Its answer is a suggestion that opens in the Upgrades window next to the
 * player's own points: nothing is changed for them.
 *
 * The generators here only decide what to play next and never play a climb
 * themselves, so the same search runs in a test (`meditateNow`) or spread
 * over web workers. Every want says why it is played (`Why`), which is what
 * the meditation screen puts into words.
 */

export type Points = Record<PointId, number>;
/**
 * What meditation looks for: the deepest climbs (`depth`), or the most
 * experience (`xp`) or gold (`gold`) a minute, the wait at the gate counted.
 * At a wall no split clears, and the deepest one is often the one that grows
 * slowest, so a climber who cannot clear yet does better to meditate for
 * experience. `boss` is the final boss (docs/specs/final-boss.md, F18): an
 * attempt on the summit is one fight, so its figure is the share of the boss's
 * health taken (and past 1, a win with that share of the climber's own health
 * left: the depth past the rooms before the fight, `beforeBoss`), and the most
 * of that is what it looks for.
 */
export type Goal = 'depth' | 'xp' | 'gold' | 'boss';
/** Whether a goal is counted in depth (rooms, or the share of the final boss's health), not in something a minute. */
export const inDepth = (goal: Goal) => goal === 'depth' || goal === 'boss';
/** Rooms of the summit before the fight: a forecast's depth there counts them, the boss goal's figure does not. */
const beforeBoss = () => totalRooms(SUMMIT.id) - 1;

/**
 * The stats a search moves points among for a goal: the four that fight, and
 * the goal's own boon (wisdom for experience, luck for gold). The other boon
 * does nothing for the goal, so the search leaves it at none.
 */
export function searchIds(goal: Goal = 'depth'): PointId[] {
  if (goal === 'xp') return [...STAT_IDS, 'wisdom'];
  if (goal === 'gold') return [...STAT_IDS, 'luck'];
  return [...STAT_IDS];
}

/** A forecast's figure for a goal, with its standard error. */
export function goalFigure(f: Forecast, goal: Goal = 'depth'): [value: number, error: number] {
  if (goal === 'xp') return [f.xpPerMinute, f.xpError];
  if (goal === 'gold') return [f.goldPerMinute, f.goldError];
  return [goal === 'boss' ? f.depth - beforeBoss() : f.depth, f.depthError];
}

/** A tally's figure for a goal: rooms reached a climb, or experience or gold a minute. */
export function goalScore(t: Tally, goal: Goal = 'depth'): number {
  if (inDepth(goal)) return t.depth[0] / t.climbs - (goal === 'boss' ? beforeBoss() : 0);
  return (goal === 'xp' ? t.xp[0] : t.gold[0]) / Math.max(1e-9, t.elapsed / 60);
}

/** Why a build is being played: what the meditation screen says it is looking at. */
export type Why =
  | { kind: 'start' }
  | { kind: 'scan' }
  | { kind: 'close' }
  | { kind: 'move'; from: PointId; to: PointId; step: number }
  | { kind: 'final' };

/** Climbs the search needs played for one build: `climbs` of them, from climb number `from`. */
export interface Want {
  points: Points;
  /** An upgrade imagined bought before the climbs (`imagine`), if any. */
  upgrade?: Upgrade | null;
  from: number;
  climbs: number;
  why: Why;
  /** On fresh dice: the deciding climbs, kept apart from the ones that picked the finalists. */
  fresh: boolean;
}

/** What the search wants next, and how far along it is (0 to 1) before and after it. */
export interface SearchStep {
  wants: Want[];
  progress: [from: number, to: number];
  /** Builds tried so far. */
  tried: number;
  /** The save the wants are played on, when it is not the one the search was started on (a step of a path: `searchTree`). */
  save?: Save;
}

export interface SearchResult {
  /** The best build found for the goal; the starting one when nothing beat it by more than luck. */
  points: Points;
  /** Its forecast, on the deciding climbs. */
  best: Forecast;
  /** The build the search started from, on the same climbs. */
  start: Forecast;
  /** True when the best build beats the starting one by more than luck could explain. */
  better: boolean;
  /** Builds tried. */
  tried: number;
}

export interface SearchOptions {
  /** Climbs per build, as a share of the usual (how deeply to meditate). */
  scale?: number;
  /** Skip the deciding climbs on fresh dice and return the best of the search itself (a round of a longer search). */
  final?: boolean;
  /** Points only: start walking from the start at once, skipping the scan (a later round, when the start is already good). */
  walkOnly?: boolean;
  /** What to look for; the deepest climbs unless told otherwise. */
  goal?: Goal;
}

/** How deeply to meditate: the share of the usual climbs each build gets. */
export const MEDITATION_SCALE: Record<'brief' | 'deep' | 'long', number> = { brief: 0.5, deep: 1, long: 2.5 };

/** Climbs each build gets in the first look. */
const SCAN = 10;
/** Climbs for a closer look at the promising ones. */
const CLOSE = 30;
/** How many of the scan's best get a closer look. */
const KEEP = 5;
/** How many of a step's neighbours get a closer look. */
const KEEP_NEAR = 3;
/** Walks the local search may take, so it always ends. */
const MAX_MOVES = 24;
/** Finalists played on fresh dice. */
const FINALISTS = 4;
/** Climbs each finalist gets on fresh dice. */
const FINAL = 80;
/** The first of the fresh climbs: far from any the search itself played. */
const FINAL_FROM = 1_000_000;
/** Below this many splits in all, every one of them is tried. */
const EVERY_SPLIT_UNDER = 40;

const pointsKey = (p: Points) => POINT_IDS.map((s) => p[s]).join(',');
/** A build tried: its points, and the upgrade imagined with them, if any. */
export const tryKey = (p: Points, up?: Upgrade | null) => (up ? `${upgradeKey(up)}|` : '') + pointsKey(p);
const total = (p: Points) => POINT_IDS.reduce((n, s) => n + p[s], 0);
const none = (): Points => Object.fromEntries(POINT_IDS.map((s) => [s, 0])) as Points;
const climbsFor = (base: number, scale = 1, least = 4) => Math.max(least, Math.round(base * scale));

/** Every way to put `budget` points into the stats `ids` (the four that fight unless told), first stat first. */
export function everySplit(budget: number, ids: PointId[] = STAT_IDS): Points[] {
  const out: Points[] = [];
  const fill = (i: number, left: number, p: Points) => {
    if (i === ids.length - 1) out.push({ ...p, [ids[i]]: left });
    else for (let n = left; n >= 0; n--) fill(i + 1, left - n, { ...p, [ids[i]]: n });
  };
  fill(0, budget, none());
  return out;
}

/** The splits in quarters of `budget` among `ids` (35 of them for four stats, 70 for five), rounded to whole points; some fall together when the budget is small. */
export function quarterSplits(budget: number, ids: PointId[] = STAT_IDS): Points[] {
  const out = new Map<string, Points>();
  for (const q of everySplit(4, ids)) {
    const exact = ids.map((s) => (budget * q[s]) / 4);
    const whole = exact.map(Math.floor);
    let left = budget - whole.reduce((a, b) => a + b, 0);
    // What rounding leaves goes to the biggest remainders, first stat first on a tie.
    const order = exact.map((x, i) => [x - whole[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    for (const [, i] of order) if (left-- > 0) whole[i]++;
    const p = { ...none(), ...Object.fromEntries(ids.map((s, i) => [s, whole[i]])) } as Points;
    out.set(pointsKey(p), p);
  }
  return [...out.values()];
}

/** Every split `step` points away from `p`: `step` points moved from one stat to another of `ids` (from any stat holding them, so points in a stat the goal has no use for can leave it). */
function neighbours(p: Points, step: number, ids: PointId[]): { points: Points; from: PointId; to: PointId }[] {
  const out: { points: Points; from: PointId; to: PointId }[] = [];
  for (const from of POINT_IDS) {
    if (p[from] < step) continue;
    for (const to of ids) if (to !== from) out.push({ points: { ...p, [from]: p[from] - step, [to]: p[to] + step }, from, to });
  }
  return out;
}

/** How many times a step of `step` halves before it is gone: the rounds of the walk. */
function halvings(step: number): number {
  let n = 0;
  for (let s = step; s >= 1; s = Math.floor(s / 2)) n++;
  return n;
}

/** A build to try and why: points, and an upgrade imagined bought, if any. */
interface Try {
  points: Points;
  up?: Upgrade | null;
  why: Why;
}

/**
 * The climbs played so far, by build. A longer meditation shares one between
 * its rounds, so a build is never played twice on the same dice.
 */
export class Trials {
  constructor(readonly goal: Goal = 'depth') {}
  readonly seen = new Map<string, { points: Points; up?: Upgrade | null; tally: Tally }>();
  readonly fresh = new Map<string, { points: Points; up?: Upgrade | null; tally: Tally }>();

  climbs(p: Points, up?: Upgrade | null): number {
    return this.seen.get(tryKey(p, up))?.tally.climbs ?? 0;
  }
  /** How well a build does at the goal, by the climbs played so far. */
  score(p: Points, up?: Upgrade | null): number {
    return goalScore(this.seen.get(tryKey(p, up))!.tally, this.goal);
  }
  /** Bring every build in `list` up to `climbs` climbs (on fresh dice, when `fresh`). */
  *play(list: Try[], climbs: number, progress: [number, number], fresh = false): Generator<SearchStep, void, Tally[]> {
    const into = fresh ? this.fresh : this.seen;
    const base = fresh ? FINAL_FROM : 0;
    // The first reason given for a build is the one it is played for.
    const unique = new Map<string, Try>();
    for (const t of list) if (!unique.has(tryKey(t.points, t.up))) unique.set(tryKey(t.points, t.up), t);
    const wants: Want[] = [];
    for (const t of unique.values()) {
      const have = into.get(tryKey(t.points, t.up))?.tally.climbs ?? 0;
      if (have < climbs) wants.push({ points: t.points, upgrade: t.up ?? null, from: base + have, climbs: climbs - have, why: t.why, fresh });
    }
    if (wants.length === 0) return;
    const tallies = yield { wants, progress, tried: this.seen.size };
    wants.forEach((w, i) => {
      const key = tryKey(w.points, w.upgrade);
      const had = into.get(key);
      into.set(key, { points: w.points, up: w.upgrade, tally: had ? merge(had.tally, tallies[i]) : tallies[i] });
    });
  }
  /** The best of `list` by the climbs played so far. */
  best<T extends { points: Points; up?: Upgrade | null }>(list: T[]): T[] {
    return [...list].sort((a, b) => this.score(b.points, b.up) - this.score(a.points, a.up));
  }
}

/** Play the finalists and the start on fresh dice and pick the winner. */
function* decide(trials: Trials, finalists: Try[], start: Try, startComplete: boolean, climbs: number, progress: [number, number]): Generator<SearchStep, SearchResult, Tally[]> {
  const all = [...finalists, start].map((t) => ({ ...t, why: { kind: 'final' } as Why }));
  yield* trials.play(all, climbs, progress, true);
  const deciding = (t: Try) => trials.fresh.get(tryKey(t.points, t.up))!.tally;
  const contenders = startComplete ? [...finalists, start] : finalists;
  const figure = (t: Try) => goalFigure(summarize(deciding(t)), trials.goal);
  const winner = contenders.reduce((a, b) => (figure(b)[0] > figure(a)[0] ? b : a));
  const from = summarize(deciding(start));
  const top = summarize(deciding(winner));
  const [topValue, topError] = goalFigure(top, trials.goal);
  const [fromValue, fromError] = goalFigure(from, trials.goal);
  const better = topValue > fromValue && differs(topValue, fromValue, topError, fromError);
  // A build no better than the one it started from by more than luck leaves that one be.
  const keep = !better && startComplete;
  const pick = keep ? start : winner;
  return { points: pick.points, best: keep ? from : top, start: from, better, tried: trials.seen.size };
}

/** The result of a round that skips the fresh dice: the best by the search's own climbs. */
function roundResult(trials: Trials, best: Try, start: Try): SearchResult {
  const of = (t: Try) => summarize(trials.seen.get(tryKey(t.points, t.up))!.tally);
  return { points: best.points, best: of(best), start: of(start), better: pointsKey(best.points) !== pointsKey(start.points), tried: trials.seen.size };
}

/**
 * The search for the deepest split of `budget` points, starting from `start`
 * (the split it is measured against; it may leave points unspent).
 * Each step yields the climbs it wants played and takes back a tally
 * for each, in the same order.
 */
export function* searchPoints(budget: number, start: Points, options: SearchOptions = {}, trials = new Trials(options.goal)): Generator<SearchStep, SearchResult, Tally[]> {
  const scan = climbsFor(SCAN, options.scale);
  const close = climbsFor(CLOSE, options.scale, 10);
  const at = (points: Points, why: Why): Try => ({ points, why });
  const startTry = at(start, { kind: 'start' });
  const startFull = total(start) === budget;
  const ids = searchIds(options.goal);
  const every = everySplit(budget, ids);
  const walking = every.length >= EVERY_SPLIT_UNDER;
  let here: Try;

  if (options.walkOnly && startFull && walking) {
    yield* trials.play([startTry], close, [0, 0.1]);
    here = startTry;
  } else {
    // A first look at a spread of splits, or every split when there are only a few.
    const spread = (walking ? quarterSplits(budget, ids) : every).map((p) => at(p, { kind: 'scan' }));
    yield* trials.play(startFull ? [startTry, ...spread] : spread, scan, [0, 0.15]);
    const leaders = trials.best(spread).slice(0, KEEP).map((t) => at(t.points, { kind: 'close' }));
    yield* trials.play(leaders, close, [0.15, 0.22]);
    here = trials.best([...leaders, ...(startFull && trials.climbs(start) >= close ? [startTry] : [])])[0];
  }

  // Walk from the best by moving points between stats, a smaller step each time a step finds nothing better.
  if (walking) {
    let step = Math.max(1, Math.round(budget / 8));
    const rounds = halvings(step);
    let round = 0;
    for (let moves = 0; step >= 1 && moves < MAX_MOVES; moves++) {
      const from = 0.22 + (0.63 * round) / rounds;
      const span: [number, number] = [from, from + 0.63 / rounds / 2];
      const near = neighbours(here.points, step, ids).map((n) => at(n.points, { kind: 'move', from: n.from, to: n.to, step }));
      yield* trials.play(near, scan, span);
      yield* trials.play(trials.best(near).slice(0, KEEP_NEAR), close, [span[1], span[1]]);
      const best = trials.best([here, ...near.filter((t) => trials.climbs(t.points) >= close)])[0];
      if (pointsKey(best.points) !== pointsKey(here.points)) here = best;
      else {
        step = Math.floor(step / 2);
        round++;
      }
    }
  }

  if (options.final === false) return roundResult(trials, here, startTry);
  // The finalists, and the split the search started from, on fresh dice.
  const pool = [...trials.seen.values()].filter((s) => s.tally.climbs >= close);
  const finalists = trials.best(pool).slice(0, FINALISTS).map((s) => at(s.points, { kind: 'final' }));
  return yield* decide(trials, finalists, startTry, startFull, climbsFor(FINAL, options.scale, 30), [0.85, 1]);
}

/* ------------------------------------------------------------------ */
/* Upgrades                                                            */
/* ------------------------------------------------------------------ */

/** One upgrade, weighed: where it takes the goal, how long until it can be paid, and what that is worth. */
export interface UpgradeRow {
  up: Upgrade;
  /** The goal's figure with it bought (rooms, or XP or gold a minute), on the same footing as `PlanResult.start`. */
  figure: number;
  /** How far luck could move its gain on the climber now (one standard error of the difference). */
  error: number;
  /** Climbs it was judged on. */
  climbs: number;
  /** For a level: the other places for its point that luck cannot tell from its own (`up.point`). */
  alike?: PointId[];
  /** Minutes of climbing before it can be paid; 0 when it can be now. */
  wait: number;
  /** The gain on the goal for every minute it takes to have it: `(figure − start) / (wait + a climb)`. */
  worth: number;
  /** True when it beats the climber as they are by more than luck could explain. */
  better: boolean;
  /**
   * True when luck cannot tell yet whether it gains `SMALL` of the climber now or
   * more, after the most climbs a row is given; false when it is surely better or
   * surely smaller than that.
   */
  unsure: boolean;
}

/** The answer's order: the upgrades that beat the climber as they are by more than luck first, each part by worth. */
export const rowOrder = (a: UpgradeRow, b: UpgradeRow) => Number(b.better) - Number(a.better) || b.worth - a.worth;

/** What the planner found: every upgrade weighed (best worth first), the climber as they are, and the points. */
export interface PlanResult {
  /** The climber as they are, on the deciding climbs. */
  start: Forecast;
  rows: UpgradeRow[];
  /** Upgrades left out because a climb here never pays for them, with what they need. */
  out: { up: Upgrade; need: string }[];
  /** The points search on the climber as they are, when the points were weighed. */
  points: SearchResult | null;
  tried: number;
  /** What a climb of the climber as they are earns a minute (what every wait is worked out from). */
  income: Income;
  /** Minutes a climb of the climber as they are takes, the gate counted. */
  climbMinutes: number;
}

export interface PlanOptions extends SearchOptions {
  /** Weigh the stat points too (the points search), after the upgrades. */
  points?: boolean;
  /** Minutes until an upgrade can be paid at the climb's income, or null when a climb here never pays for it (`waitFor`). */
  waitOf?: (up: Upgrade, income: Income) => number | null;
  /** What a climb here never pays for, in words (`outOfReach`). */
  needOf?: (up: Upgrade, income: Income) => string | null;
}

/** Finalist upgrades played again on fresh dice: the most worth, */
const FINAL_UPGRADES = 4;
/** and the biggest gains, so the list holds up sorted either way. */
const FINAL_BIGGEST = 2;
/**
 * The climbs an upgrade is brought up to, a step at a time, until it is decided:
 * every one gets the first; one luck cannot yet tell from the climber now goes on
 * to the next, up to the last, after which it is called unsure.
 */
const STEPS = [20, 35, 55, 80, 110];
/** A gain luck shows to be under this share of the climber now is no significant impact. */
export const SMALL = 0.05;
/**
 * Standard errors a gain must clear to be decided. A row is looked at after every
 * step, and every look is a chance for luck to pass for a verdict, so this asks for
 * more than the usual two (about one in a hundred, over the five looks, for an
 * upgrade that does nothing).
 */
export const SURE = 2.5;

/**
 * What an upgrade gains on the goal over the climber as they are, set side by side
 * climb by climb on the dice both were played on, and how far luck could move it
 * (one standard error of the difference). The same dice make the two climbs alike
 * until the upgrade makes them differ, so this is far surer than the two averages
 * apart. Experience and gold a minute are ratios (earned over time), weighed as one
 * by each climb's share of both. Tallies without each climb's figures are set apart
 * as averages.
 */
export function gainOver(mine: Tally, base: Tally, goal: Goal): { gain: number; error: number; climbs: number } {
  const theirs = new Map((base.each ?? []).map((c) => [c[0], c]));
  const pairs = (mine.each ?? []).flatMap((c) => (theirs.has(c[0]) ? [[c, theirs.get(c[0])!] as const] : []));
  if (pairs.length < 2 || !mine.each || !base.each) {
    const [v, e] = goalFigure(summarize(mine), goal);
    const [b, be] = goalFigure(summarize(base), goal);
    return { gain: v - b, error: Math.hypot(e, be), climbs: Math.min(mine.climbs, base.climbs) };
  }
  const n = pairs.length;
  const at = inDepth(goal) ? 1 : goal === 'xp' ? 2 : 3;
  let diffs: number[];
  let gain: number;
  if (inDepth(goal)) {
    diffs = pairs.map(([a, b]) => a[1] - b[1]);
    gain = diffs.reduce((x, y) => x + y, 0) / n;
  } else {
    // A minute's worth: what was earned over the seconds it took, each climb's part in it.
    const rate = (side: 0 | 1) => {
      const earned = pairs.reduce((x, p) => x + p[side][at], 0);
      const seconds = pairs.reduce((x, p) => x + p[side][4], 0);
      return { r: earned / seconds, mean: seconds / n };
    };
    const a = rate(0);
    const b = rate(1);
    gain = 60 * (a.r - b.r);
    diffs = pairs.map(([x, y]) => (60 * (x[at] - a.r * x[4])) / a.mean - (60 * (y[at] - b.r * y[4])) / b.mean);
  }
  const m = diffs.reduce((x, y) => x + y, 0) / n;
  const variance = diffs.reduce((x, d) => x + (d - m) ** 2, 0) / (n - 1);
  return { gain, error: Math.sqrt(variance / n), climbs: n };
}

/** Whether a gain is surely more than nothing (`better`), surely under `SMALL` of `of` (`small`), or neither yet. */
function verdictOf({ gain, error }: { gain: number; error: number }, of: number, sure = SURE): 'better' | 'small' | null {
  if (gain - sure * error > 0) return 'better';
  if (gain + sure * error < SMALL * of) return 'small';
  return null;
}

/** Pass on a search's steps with their progress drawn into `[from, to]`. */
function* within<T>(search: Generator<SearchStep, T, Tally[]>, [from, to]: [number, number]): Generator<SearchStep, T, Tally[]> {
  let step = search.next([]);
  while (!step.done) {
    const [a, b] = step.value.progress;
    const tallies: Tally[] = yield { ...step.value, progress: [from + (to - from) * a, from + (to - from) * b] };
    step = search.next(tallies);
  }
  return step.value;
}

/**
 * A level as the search weighs it: once for each place its new point could
 * go for the goal (`searchIds`), so the answer says where to put it. Anything
 * else, or a level that already names its point, is weighed as it is.
 */
function levelPoints(up: Upgrade, goal: Goal): Upgrade[] {
  return up.kind === 'level' && !up.point ? searchIds(goal).map((point): Upgrade => ({ kind: 'level', point })) : [up];
}

/** Of the level's places for its point, only the one that does best (by `score`); everything else as it is. */
function bestLevel<T extends Upgrade | { up: Upgrade }>(list: T[], score: (t: T) => number): T[] {
  const upOf = (t: T): Upgrade => ('kind' in t ? t : t.up);
  let best: T | null = null;
  for (const t of list) if (upOf(t).kind === 'level' && (!best || score(t) > score(best))) best = t;
  return list.filter((t) => upOf(t).kind !== 'level' || t === best);
}

/** A tally as income: what a climb earns a minute. */
export function incomeOf(t: Tally): Income {
  const f = summarize(t);
  return { xpPerMinute: f.xpPerMinute, goldPerMinute: f.goldPerMinute, matsPerMinute: f.matsPerMinute, trophiesPerMinute: f.trophiesPerMinute };
}

/**
 * The planner: which upgrade to go for next for the goal. The climber as
 * they are is played first (its climbs are also what pays: the income every
 * wait is worked out from); every candidate upgrade is then imagined bought
 * and played on the same dice, step by step until luck has decided it (surely
 * better, or surely short of `SMALL` of the climber now; `STEPS`), the most
 * worth and the biggest gains played to the last step, the stat
 * points searched on the climber as they are (if asked), and the finalists
 * and the start played again on fresh dice. Each upgrade's worth is what it
 * gains on the goal for every minute it takes to have it (the wait until it
 * can be paid, plus a climb), so something small now can beat something big
 * in an hour.
 */
export function* searchUpgrades(budget: number, start: Points, candidates: Upgrade[], options: PlanOptions = {}, trials = new Trials(options.goal)): Generator<SearchStep, PlanResult, Tally[]> {
  const close = climbsFor(CLOSE, options.scale, 10);
  const final = climbsFor(FINAL, options.scale, 30);
  const goal = options.goal ?? 'depth';
  const startTry: Try = { points: start, why: { kind: 'start' } };
  const weighPoints = options.points !== false;

  // The climber as they are, on enough climbs to say what a climb pays (the income
  // every wait is worked out from).
  yield* trials.play([startTry], close, [0, 0.06]);
  const startTally = () => trials.seen.get(tryKey(start))!.tally;
  const income = incomeOf(startTally());
  const minutesPerClimb = startTally().elapsed / startTally().climbs / 60;
  const out: PlanResult['out'] = [];
  const waits = new Map<string, number>();
  const weighed: Upgrade[] = [];
  for (const up of candidates) {
    const wait = options.waitOf ? options.waitOf(up, income) : 0;
    if (wait === null) out.push({ up, need: options.needOf?.(up, income) ?? 'Not from this climb' });
    else
      for (const each of levelPoints(up, goal)) {
        waits.set(upgradeKey(each), wait);
        weighed.push(each);
      }
  }
  const tryOf = (up: Upgrade, why: Why): Try => ({ points: pointsAfter(up, start), up, why });
  const worthOn = (gain: number, up: Upgrade) => gain / (waits.get(upgradeKey(up))! + minutesPerClimb);

  // Every one is played until it is decided: surely better than the climber now, or
  // surely short of `SMALL` of it. One that is neither yet goes on to the next step, so
  // a real gain is never dropped on a handful of lucky or unlucky climbs, and one that
  // changes little is not played for long. Each is set beside the climber now on the
  // same dice (`gainOver`), which the start is always brought up to first.
  const span = weighPoints ? 0.45 : 0.8;
  const steps = STEPS.map((n) => climbsFor(n, options.scale, 6));
  const mineOf = (up: Upgrade) => trials.seen.get(tryKey(pointsAfter(up, start), up))?.tally;
  const judged = (up: Upgrade) => gainOver(mineOf(up)!, startTally(), goal);
  /** Each upgrade's verdict, and the climbs it was given on. */
  const decided = new Map<string, { verdict: 'better' | 'small'; climbs: number }>();
  let open = weighed;
  for (let i = 0; i < steps.length && open.length; i++) {
    const at = 0.06 + ((span * 0.75 - 0.06) * i) / steps.length;
    const to = 0.06 + ((span * 0.75 - 0.06) * (i + 1)) / steps.length;
    yield* trials.play([startTry, ...open.map((up) => tryOf(up, { kind: i ? 'close' : 'scan' }))], steps[i], [at, to]);
    const of = goalScore(startTally(), goal);
    for (const up of open) {
      const g = judged(up);
      const v = verdictOf(g, of);
      if (v) decided.set(upgradeKey(up), { verdict: v, climbs: g.climbs });
    }
    open = open.filter((up) => !decided.has(upgradeKey(up)));
  }
  // The gain so far, for the closer look and the finalists: the most worth and the biggest alike.
  const gainSoFar = (up: Upgrade) => judged(up).gain;
  const byWorth = (ups: Upgrade[]) => [...ups].sort((a, b) => worthOn(gainSoFar(b), b) - worthOn(gainSoFar(a), a));
  const byGain = (ups: Upgrade[]) => [...ups].sort((a, b) => gainSoFar(b) - gainSoFar(a));
  // Where a level's point goes is a choice between near things, so every place still in
  // the running is played to the last step before one is picked; the rest are not shown.
  const last = steps[steps.length - 1];
  const levels = weighed.filter((up) => up.kind === 'level');
  const running = levels.filter((up) => decided.get(upgradeKey(up))?.verdict !== 'small');
  yield* trials.play([startTry, ...running.map((up) => tryOf(up, { kind: 'close' }))], last, [span * 0.75, span * 0.85]);
  const level = bestLevel(running.length ? running : levels, gainSoFar)[0] as Upgrade | undefined;
  // The other places as good as the one picked, as far as luck can tell (on the same dice).
  const alike = (running.length ? running : levels).filter((up) => {
    if (up === level || !level) return false;
    const g = gainOver(mineOf(level)!, mineOf(up)!, goal);
    return g.gain - 2 * g.error <= 0;
  });
  const shownUps = weighed.filter((up) => up.kind !== 'level' || up === level);
  const worthLooking = shownUps.filter((up) => decided.get(upgradeKey(up))?.verdict !== 'small');
  const leaders = [...new Set([...byWorth(worthLooking).slice(0, KEEP), ...byGain(worthLooking).slice(0, KEEP)])];
  yield* trials.play([startTry, ...leaders.map((up) => tryOf(up, { kind: 'close' }))], last, [span * 0.85, span]);

  // The points, on the climber as they are.
  let points: SearchResult | null = null;
  if (weighPoints && budget > 0) points = yield* within(searchPoints(budget, start, { ...options, final: false, walkOnly: total(start) === budget }, trials), [span, 0.8]);

  // The finalists and the start on fresh dice, and the points' best beside them.
  const finalists = [...new Set([...byWorth(leaders).slice(0, FINAL_UPGRADES), ...byGain(leaders).slice(0, FINAL_BIGGEST)])];
  const fresh: Try[] = [startTry, ...finalists.map((up) => tryOf(up, { kind: 'final' }))];
  if (points && pointsKey(points.points) !== pointsKey(start)) fresh.push({ points: points.points, why: { kind: 'final' } });
  yield* trials.play(fresh.map((t) => ({ ...t, why: { kind: 'final' } as Why })), final, [0.8, 1], true);

  // Every row on the start's fresh figure plus its own gain, on every climb it was
  // played (the fresh dice too, for a finalist) beside the start's on the same dice.
  const startFresh = trials.fresh.get(tryKey(start))!.tally;
  const startF = summarize(startFresh);
  const [startValue] = goalFigure(startF, goal);
  const startAll = merge(startTally(), startFresh);
  const rows: UpgradeRow[] = shownUps.map((up) => {
    const key = tryKey(pointsAfter(up, start), up);
    const onFresh = trials.fresh.get(key);
    const all = onFresh ? merge(trials.seen.get(key)!.tally, onFresh.tally) : trials.seen.get(key)!.tally;
    const g = gainOver(all, startAll, goal);
    // A verdict stands unless the upgrade was played on after it (closer, or on fresh dice).
    const had = decided.get(upgradeKey(up));
    const v = had && had.climbs === g.climbs ? had.verdict : verdictOf(g, startValue);
    const row: UpgradeRow = { up, figure: startValue + g.gain, error: g.error, climbs: g.climbs, wait: waits.get(upgradeKey(up))!, worth: worthOn(g.gain, up), better: v === 'better', unsure: v === null };
    if (up === level && alike.length) row.alike = alike.map((a) => (a.kind === 'level' ? a.point! : 'health'));
    return row;
  });
  rows.sort(rowOrder);

  // The points' answer, judged on fresh dice against the start as `searchPoints` would.
  if (points) {
    const found = trials.fresh.get(tryKey(points.points));
    if (found && pointsKey(points.points) !== pointsKey(start)) {
      const best = summarize(found.tally);
      const [v, e] = goalFigure(best, goal);
      const [s, se] = goalFigure(startF, goal);
      const better = v > s && differs(v, s, e, se);
      points = better ? { points: points.points, best, start: startF, better, tried: trials.seen.size } : { points: start, best: startF, start: startF, better: false, tried: trials.seen.size };
    } else points = { points: start, best: startF, start: startF, better: false, tried: trials.seen.size };
  }
  return { start: startF, rows, out, points, tried: trials.seen.size, income, climbMinutes: minutesPerClimb };
}

/**
 * Upgrade rows from whatever climbs were played, each against the climber as
 * they are on the same dice: the answer of a meditation woken early, before
 * the deciding climbs.
 */
export function rowsSoFar(start: Tally, tried: { up: Upgrade; tally: Tally }[], goal: Goal, waitOf: (up: Upgrade, income: Income) => number | null): UpgradeRow[] {
  const income = incomeOf(start);
  const minutesPerClimb = start.elapsed / start.climbs / 60;
  const [s] = goalFigure(summarize(start), goal);
  const rows: UpgradeRow[] = [];
  for (const { up, tally } of tried) {
    const wait = waitOf(up, income);
    if (wait === null) continue;
    const g = gainOver(tally, start, goal);
    const v = verdictOf(g, s);
    rows.push({ up, figure: s + g.gain, error: g.error, climbs: g.climbs, wait, worth: g.gain / (wait + minutesPerClimb), better: v === 'better', unsure: v === null });
  }
  return bestLevel(rows, (r) => r.figure).sort(rowOrder);
}

/** Run a whole meditation here and now, playing every climb in turn. For tests and scripts. */
export function meditateNow(save: Save, towerId: string, build: Build, options: SearchOptions = {}): SearchResult {
  const c = save.chars[save.classId!];
  return playNow(save, towerId, searchPoints((c.level - 1) * POINTS_PER_LEVEL, build.points, options));
}

/** Play a search's every want here and now, in turn. For tests and scripts. */
export function playNow<T>(save: Save, towerId: string, search: Generator<SearchStep, T, Tally[]>): T {
  let step = search.next([]);
  while (!step.done) {
    const wants = step.value.wants;
    const on = step.value.save ?? save;
    step = search.next(wants.map((w) => simulate(on, { towerId, build: { points: w.points }, upgrade: w.upgrade, from: w.from, climbs: w.climbs })));
  }
  return step.value;
}

/** Points meditation shares out: all the climber's points, placed or not. */
export function searchBudget(g: Game): number {
  return (hero(g).level - 1) * POINTS_PER_LEVEL;
}

/**
 * The towers a meditation for a goal looks at, to find where it is best met:
 * for the deepest climbs, the newest tower unlocked (depth in an older one says
 * nothing about pushing on); for experience or gold, every tower unlocked, since
 * an older one may pay better a minute; for the final boss, its summit (none
 * until the boss shows itself).
 */
export function meditationTowers(g: Game, goal: Goal): string[] {
  if (goal === 'boss') return finalOpen(g) ? [SUMMIT.id] : [];
  const open = TOWER_ORDER.filter((id) => towerOpen(g, id));
  return goal === 'depth' ? open.slice(-1) : open;
}

/**
 * The climbs a meditation for the final boss plays first, to see what the towers bring: an attempt pays nothing, so
 * its waits are counted across these (`waitAcross`). Every tower the climber has cleared is climbed plain, and hunted
 * where a hunt still brings trophies: once the Hunt's tree is whole none does (`huntProblem`), but the towers go on
 * paying experience, gold and materials.
 */
export function farmClimbs(g: Game): { towerId: string; hunt: boolean }[] {
  return TOWER_ORDER.filter((id) => hero(g).towers[id]?.cleared).flatMap((towerId) => (huntProblem(g, towerId) ? [false] : [true, false]).map((hunt) => ({ towerId, hunt })));
}

/** Why meditating cannot start now, in words for the player, or null if it can. */
export function meditationProblem(g: Game, weigh: WeighChoices = WEIGH_ALL): string | null {
  if (!g.run || g.run.phase !== 'gate') return 'Meditation happens at the gate, between climbs.';
  const points = weigh.weigh.points && searchBudget(g) > 0;
  if (!points && upgradesOf(g.save, weigh).length === 0) return 'Nothing to weigh yet.';
  return null;
}

/* ------------------------------------------------------------------ */
/* The path and the tree                                               */
/* ------------------------------------------------------------------ */

/**
 * Meditation's path and tree (docs/specs/meditation-path.md): the next few
 * upgrades in order, each weighed on the climber with every step before it
 * bought and paid. The list weighs every upgrade on its own against the
 * climber now; a step here is the list's search run again on the climber a
 * step on (`searchUpgrades` on a copy of the save with the earlier steps
 * bought, `buyImagined`), so its gain counts the steps before it, and its
 * wait what they spent and what was earned meanwhile (`earn`).
 *
 * The path is one branch, each step the best by value (gain a minute waited)
 * that is surely better. The tree is `TREE_WIDTH` branches, one for each of
 * the list's best first steps, grown the same way side by side; two branches
 * that have bought the same things are the same climber from there on, so the
 * later one joins the earlier and is not weighed again. Branches are compared
 * over the same span (`TREE_SPAN`) by the gain they hold minute by minute, so
 * one that gets there in the end but starts slow comes second. The point move
 * the list found, if any, comes first in every branch: it is free and now.
 *
 * Like the other searches, this only asks for climbs; each step it yields
 * says which save its climbs are played on (`SearchStep.save`).
 */

/** Steps a path or a branch has at most, the point move counted. */
export const PATH_STEPS = 5;
/** Branches of the tree: the list's best first steps. */
export const TREE_WIDTH = 5;
/** Minutes of climbing past which a step is not waited for: the path ends there. */
export const PATH_HORIZON = 120;
/** Minutes over which branches are compared. */
export const TREE_SPAN = 45;
/** Upgrades a step carries on from the search before it, the most worth first; the ones the step opened are added. */
const PATH_CARRY = 8;

/** An upgrade with its name on the climber it is bought by ("Edge 16", "Level 15") and the trainings it takes first. */
export interface Named {
  up: Upgrade;
  name: string;
  trains: number;
}

/** One step of a path or a branch. */
export interface TreeNode {
  /** The upgrade bought; null for the point move. */
  up: Upgrade | null;
  /** The point move's points, for the point move. */
  points?: Points;
  /** Its name on the climber the step before it, and the trainings it takes first. */
  name: string;
  trains: number;
  /** The node before it, or -1 for the first. */
  parent: number;
  /** Minutes from now until it can be bought, each step before it bought as soon as it could be. */
  when: number;
  /** What it adds on the goal over the climber the step before (rooms, or XP or gold a minute), and how far luck could move that. */
  adds: number;
  error: number;
  /** What the steps up to it add on the goal over the climber now. */
  total: number;
  /** For a level: the other places for its point that luck cannot tell from its own. */
  alike?: PointId[];
  /** The next best upgrade in its place, when luck cannot tell the two apart by value. */
  rival?: Named;
  /** Set when it has bought the same things as an earlier node: the branch goes on as that one does. */
  joins?: number;
  /** The branch it is on (its index in `branches`), or -1 for the point move. */
  branch: number;
}

/** A branch: its steps in order (the point move left out), why it ended, and the goal over time. */
export interface TreeBranch {
  nodes: number[];
  /** Why it has no more steps: all taken, nothing more surely better, nothing within `PATH_HORIZON`, joined another, or not weighed yet (woken early). */
  end: 'steps' | 'luck' | 'horizon' | 'join' | 'open';
  /** The goal over time: [minutes from now, gain over the climber now], a step at each buy (a joined branch goes on as the one it joins). */
  curve: [number, number][];
  /** The gain held over the span, minute by minute: what ranks the branches. */
  area: number;
}

/** A path (one branch) or a tree (one branch for each of the best first steps). */
export interface TreeResult {
  nodes: TreeNode[];
  /** The point move every branch starts with, if the list found one. */
  trunk: number | null;
  branches: TreeBranch[];
  /** The branch with the most gain over the span. */
  best: number;
  /** Minutes the branches are compared over. */
  span: number;
  /** The goal's figure for the climber now, which every gain is a share of. */
  start: number;
  /** Steps grown past the first (each a search, or one already run for the same climber). */
  searches: number;
  /** Searches it expects to run in all, for the progress shown while it runs. */
  planned: number;
  /** The node whose next step is being weighed, while it runs. */
  growing: number | null;
}

/** What the list found, as a path starts from it. */
export type ListPlan = Pick<PlanResult, 'start' | 'rows' | 'points' | 'income' | 'climbMinutes'>;

export interface TreeOptions extends SearchOptions {
  /** Branches: 1 for the path, `TREE_WIDTH` for the tree. */
  width: number;
  steps?: number;
  horizon?: number;
  span?: number;
  /** Searches already run, by what was bought (`boughtKey`): a path and a tree on the same climber share them. */
  cache?: Map<string, PlanResult>;
}

/** A key for what a branch has bought, in any order: the same climber has the same key. */
export function boughtKey(ups: Upgrade[]): string {
  return ups.map(upgradeKey).sort().join(' ');
}

/** The upgrades on a branch up to a node, first first. */
function boughtTo(nodes: TreeNode[], i: number): Upgrade[] {
  const out: Upgrade[] = [];
  for (let n = i; n >= 0; n = nodes[n].parent) if (nodes[n].up) out.unshift(nodes[n].up!);
  return out;
}

/** An upgrade as a search lists it: a level without its point (the search tries each place). */
const asCandidate = (up: Upgrade): Upgrade => (up.kind === 'level' ? { kind: 'level' } : up);

/** A search's rows on what the climber holds now: each wait worked out again on `save`, its worth with it, those past `horizon` left out, the surely better and the most worth first. */
function rowsOn(found: ListPlan, save: Save, horizon: number, goal: Goal): UpgradeRow[] {
  const c = save.chars[save.classId!];
  const have = holdings(save);
  const [s] = goalFigure(found.start, goal);
  const out: UpgradeRow[] = [];
  for (const r of found.rows) {
    const wait = waitFor(costOf(r.up, c), have, found.income);
    if (wait === null || wait > horizon) continue;
    out.push({ ...r, wait, worth: (r.figure - s) / (wait + found.climbMinutes) });
  }
  return out.sort(rowOrder);
}

/** Whether luck cannot tell the second row from the first by value (both surely better). */
function alikeWorth(a: UpgradeRow, b: UpgradeRow, climbMinutes: number): boolean {
  const ea = a.error / (a.wait + climbMinutes);
  const eb = b.error / (b.wait + climbMinutes);
  return a.better && b.better && a.worth - b.worth <= 2 * Math.hypot(ea, eb);
}

/** An empty tree, for a search to fill in. */
export function emptyTree(): TreeResult {
  return { nodes: [], trunk: null, branches: [], best: 0, span: TREE_SPAN, start: 0, searches: 0, planned: 0, growing: null };
}

/** Fill in the branches' curves, areas and the best branch from the nodes so far. Safe to call at any time (woken early). */
export function finishTree(tree: TreeResult, spanMinutes = TREE_SPAN): TreeResult {
  const trunkGain = tree.trunk !== null ? tree.nodes[tree.trunk].adds : 0;
  let longest = 0;
  for (const b of tree.branches) {
    const curve: [number, number][] = [[0, trunkGain]];
    for (const i of b.nodes) curve.push([tree.nodes[i].when, tree.nodes[i].total]);
    const last = tree.nodes[b.nodes[b.nodes.length - 1]];
    if (b.end === 'join' && last?.joins !== undefined) {
      // The same climber as the node it joins, a little later or sooner: it goes on as that branch does.
      const target = tree.nodes[last.joins];
      const other = tree.branches[target.branch];
      const shift = last.when - target.when;
      for (const i of other.nodes.slice(other.nodes.indexOf(last.joins) + 1)) curve.push([Math.max(last.when, tree.nodes[i].when + shift), tree.nodes[i].total + last.total - target.total]);
    }
    b.curve = curve;
    longest = Math.max(longest, ...curve.map(([t]) => t));
  }
  tree.span = Math.max(1, Math.min(spanMinutes, Math.ceil(longest) || spanMinutes));
  for (const b of tree.branches) {
    let area = 0;
    b.curve.forEach(([t, g], i) => {
      const next = i + 1 < b.curve.length ? b.curve[i + 1][0] : tree.span;
      area += g * Math.max(0, Math.min(tree.span, next) - Math.min(tree.span, t));
    });
    b.area = area;
  }
  tree.best = tree.branches.reduce((best, b, i) => (b.area > tree.branches[best].area ? i : best), 0);
  return tree;
}

/**
 * Grow a path (`width` 1) or a tree from the list's answer (`plan`, weighed by
 * the caller on `save`, the climber's own points being `start`). The first
 * steps are the list's best rows by value, as the list weighed them; every
 * later step is found by a search of its own (`searchUpgrades`, on the upgrades
 * worth carrying on and the ones the step before opened) on a copy of the save
 * with the steps before it bought and paid, the wait for each earned at the
 * pace of the climber before it. A branch ends when it has `steps` steps, when
 * nothing after it is surely better (`luck`) or none within `horizon` minutes,
 * or when it joins a branch that bought the same things. `out` is filled in as
 * it goes, so a caller woken early can show what there is (`finishTree`).
 */
export function* searchTree(save: Save, start: Points, plan: ListPlan, options: TreeOptions, out: TreeResult = emptyTree()): Generator<SearchStep, TreeResult, Tally[]> {
  const goal = options.goal ?? 'depth';
  const horizon = options.horizon ?? PATH_HORIZON;
  const span = options.span ?? TREE_SPAN;
  const cache = options.cache ?? new Map<string, PlanResult>();
  const figureOf = (f: Forecast) => goalFigure(f, goal)[0];
  const [s0] = goalFigure(plan.start, goal);
  out.start = s0;
  const c0 = save.chars[save.classId!];

  // The root: the climber now, with the point move made if the list found one.
  const root = JSON.parse(JSON.stringify(save)) as Save;
  let points = start;
  let left = options.steps ?? PATH_STEPS;
  const moved = plan.points;
  if (moved?.better && POINT_IDS.some((s) => moved.points[s] !== start[s])) {
    points = moved.points;
    const [b, e] = goalFigure(moved.best, goal);
    const adds = b - figureOf(moved.start);
    out.trunk = out.nodes.push({ up: null, points, name: 'Move points', trains: 0, parent: -1, when: 0, adds, error: e, total: adds, branch: -1 }) - 1;
    left--;
  }
  root.chars[root.classId!].points = { ...points };
  const trunkGain = out.trunk !== null ? out.nodes[out.trunk].adds : 0;

  /** A branch's last node, waiting to grow: its climber (the steps bought and paid) and the rows of the search that chose it. */
  interface Tip {
    branch: number;
    node: number;
    save: Save;
    points: Points;
    /** What a climb before this step earned a minute: the pace its wait was earned at. */
    income: Income;
    /** The rows that chose it: what the next search carries on. */
    from: UpgradeRow[];
  }
  const named = (up: Upgrade, c: Character): Named => ({ up, ...upgradeName(up, c) });
  const nextTip = (branch: number, node: number, before: Save, beforePoints: Points, income: Income, from: UpgradeRow[]): Tip => {
    const n = out.nodes[node];
    const s = JSON.parse(JSON.stringify(before)) as Save;
    earn(s, income, n.when - (n.parent >= 0 ? out.nodes[n.parent].when : 0));
    buyImagined(s, n.up!);
    return { branch, node, save: s, points: pointsAfter(n.up!, beforePoints), income, from };
  };

  // The first steps: the list's best rows by value, as the list weighed them.
  const firstRows = rowsOn(plan, root, horizon, goal).filter((r) => r.better);
  let tips: Tip[] = [];
  firstRows.slice(0, options.width).forEach((r, i) => {
    const branch = out.branches.push({ nodes: [], end: 'open', curve: [], area: 0 }) - 1;
    const node: TreeNode = { ...named(r.up, c0), parent: out.trunk ?? -1, when: r.wait, adds: r.figure - s0, error: r.error, total: trunkGain + r.figure - s0, alike: r.alike, branch };
    if (options.width === 1 && firstRows[i + 1] && alikeWorth(r, firstRows[i + 1], plan.climbMinutes)) node.rival = named(firstRows[i + 1].up, c0);
    out.branches[branch].nodes.push(out.nodes.push(node) - 1);
    tips.push(nextTip(branch, out.nodes.length - 1, root, points, plan.income, plan.rows));
  });
  out.planned = tips.length * Math.max(0, left - 1);

  // Grow every branch a step at a time, the best first, so a later branch can join an earlier one.
  for (let depth = 1; depth < left && tips.length; depth++) {
    const next: Tip[] = [];
    for (const tip of tips) {
      const b = out.branches[tip.branch];
      const key = boughtKey(boughtTo(out.nodes, tip.node));
      out.growing = tip.node;
      const c = tip.save.chars[tip.save.classId!];
      let found = cache.get(key);
      if (!found) {
        // What the search before found worth weighing, the step just bought, and what that step opened.
        const carried = new Set(
          tip.from
            .filter((r) => r.better || r.unsure)
            .slice(0, PATH_CARRY)
            .map((r) => upgradeKey(asCandidate(r.up))),
        );
        carried.add(upgradeKey(asCandidate(out.nodes[tip.node].up!)));
        const weighed = new Set(tip.from.map((r) => upgradeKey(asCandidate(r.up))));
        const candidates = upgradesOf(tip.save).filter((u) => carried.has(upgradeKey(u)) || !weighed.has(upgradeKey(u)));
        const have = holdings(tip.save);
        const search = searchUpgrades(0, tip.points, candidates, {
          goal,
          scale: options.scale,
          points: false,
          waitOf: (u, income) => waitFor(costOf(u, c), have, income),
          needOf: (u, income) => outOfReach(costOf(u, c), have, income),
        });
        const at = out.searches / Math.max(1, out.planned);
        found = yield* onSave(within(search, [Math.min(1, at), Math.min(1, at + 1 / Math.max(1, out.planned))]), tip.save);
        cache.set(key, found);
      }
      out.searches++;
      const rows = rowsOn(found, tip.save, horizon, goal).filter((r) => r.better);
      const best = rows[0];
      if (!best) {
        b.end = found.rows.some((r) => r.better) ? 'horizon' : 'luck';
        out.planned -= Math.max(0, left - 1 - depth);
        continue;
      }
      const parent = out.nodes[tip.node];
      const adds = best.figure - figureOf(found.start);
      const node: TreeNode = { ...named(best.up, c), parent: tip.node, when: parent.when + best.wait, adds, error: best.error, total: parent.total + adds, alike: best.alike, branch: tip.branch };
      if (options.width === 1 && rows[1] && alikeWorth(best, rows[1], found.climbMinutes)) node.rival = named(rows[1].up, c);
      const i = out.nodes.push(node) - 1;
      b.nodes.push(i);
      // Bought the same things as a node already weighed on another branch: the same climber, so this branch goes on as that one.
      const mine = boughtKey(boughtTo(out.nodes, i));
      const twin = out.nodes.findIndex((n, j) => j !== i && n.up !== null && n.branch !== tip.branch && n.joins === undefined && boughtKey(boughtTo(out.nodes, j)) === mine);
      if (twin >= 0) {
        node.joins = twin;
        b.end = 'join';
        out.planned -= Math.max(0, left - 1 - depth);
        continue;
      }
      if (depth + 1 >= left) {
        b.end = 'steps';
        continue;
      }
      next.push(nextTip(tip.branch, i, tip.save, tip.points, found.income, found.rows));
    }
    tips = next;
  }
  for (const b of out.branches) if (b.end === 'open') b.end = b.nodes.length >= left ? 'steps' : 'luck';
  out.growing = null;
  return finishTree(out, span);
}

/** Pass on a search's steps, each saying the save its climbs are played on. */
function* onSave<T>(search: Generator<SearchStep, T, Tally[]>, save: Save): Generator<SearchStep, T, Tally[]> {
  let step = search.next([]);
  while (!step.done) step = search.next(yield { ...step.value, save });
  return step.value;
}

/* ---- following a path ---- */

/**
 * The steps of a branch in the order they are bought: the point move, the
 * branch's own steps, and, for a branch that joined another, that branch's
 * steps after the node it joined (the same climber from there on).
 */
export function stepsOf(tree: TreeResult, branch: number): number[] {
  const b = tree.branches[branch];
  if (!b) return [];
  const out = tree.trunk !== null ? [tree.trunk] : [];
  out.push(...b.nodes);
  const last = tree.nodes[b.nodes[b.nodes.length - 1]];
  if (last?.joins !== undefined) {
    const other = tree.branches[tree.nodes[last.joins].branch];
    out.push(...other.nodes.slice(other.nodes.indexOf(last.joins) + 1));
  }
  return out;
}

/** Whether `now` holds at least what `c` does: levels, gear ranks and tiers, skill ranks and alterations. */
function holdsAll(now: Character, c: Character): boolean {
  return changedSince(now, c).bought.length === 0;
}

/** How far the climber has come along a path. */
export interface PathProgress {
  /** The steps done, counted from the first: a step is done when it and every one before it is. */
  done: number;
  /** They bought something the whole path does not hold: it no longer says what to buy next. */
  off: boolean;
  /** For each step, whether it is had already, in order or not (the point move when each stat has at least the points it asked for). */
  had: boolean[];
  /** For each step, what is left to buy of it (`leftOf`): part of it may have been bought another way. Null when it is had, and for the point move. */
  left: (Upgrade | null)[];
}

/**
 * How far the climber has come along a path weighed when they were as `save`
 * holds them. Buying a later step first, or part of one by hand, is not off
 * the path: what is left of the steps is what is still to buy.
 */
export function pathDone(tree: TreeResult, steps: number[], save: Save, now: Character): PathProgress {
  const s = JSON.parse(JSON.stringify(save)) as Save;
  const had: boolean[] = [];
  const left: (Upgrade | null)[] = [];
  for (const i of steps) {
    const n = tree.nodes[i];
    if (n.up) {
      const before = { ...s.chars[s.classId!] };
      imagine(s, n.up);
      left.push(leftOf(n.up, before, s.chars[s.classId!], now));
      had.push(!left.at(-1));
    } else {
      left.push(null);
      had.push(POINT_IDS.every((p) => (now.points[p] ?? 0) >= (n.points?.[p] ?? 0)));
    }
  }
  const open = had.indexOf(false);
  return { done: open < 0 ? had.length : open, off: !holdsAll(s.chars[s.classId!], now), had, left };
}

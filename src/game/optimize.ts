/**
 * Meditation's search: generators that ask for forecast climbs of stat-point splits
 * and owned gear and settle on the build that best meets the goal (the deepest, or
 * the most experience a minute), saying why each try is made (`Why`).
 * It plays no climb itself.
 */

import { POINTS_PER_LEVEL } from './data';
import { differs, merge, simulate, summarize } from './forecast';
import type { Forecast, Tally } from './forecast';
import { canUse, hero, itemSlot } from './sim';
import type { Build, Game, Item, Save, Slot, StatId } from './types';
import { SLOTS, STAT_IDS } from './types';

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
 * ones as it stops finding anything better. For gear it tries, slot by slot,
 * every owned item that fits, and keeps what climbs furthest. Both together
 * take turns until neither moves. The finalists, and the build it started
 * from, are then played again on fresh dice, and the best wins: the winner
 * is judged on climbs it was not picked on, so its figure is not flattered by
 * luck, and a build that does not beat the start by more than luck leaves the
 * start be.
 *
 * Gear meditation only ever weighs items the climber owns, and its answer is
 * a suggestion that opens in the planner next to the player's own build:
 * nothing is put on for them.
 *
 * The generators here only decide what to play next and never play a climb
 * themselves, so the same search runs in a test (`meditateNow`) or spread
 * over web workers. Every want says why it is played (`Why`), which is what
 * the meditation screen puts into words.
 */

export type Points = Record<StatId, number>;
/** Worn items by slot; a slot left out keeps what the climber wears. */
export type Gear = Partial<Record<Slot, Item>>;
export type MeditationMode = 'points' | 'gear' | 'both';
/**
 * What meditation looks for: the deepest climbs (`depth`), or the most
 * experience (`xp`) or gold (`gold`) a minute, the wait at the gate counted.
 * At a wall no split clears, and the deepest one is often the one that grows
 * slowest, so a climber who cannot clear yet does better to meditate for
 * experience.
 */
export type Goal = 'depth' | 'xp' | 'gold';
export const GOALS: Goal[] = ['depth', 'xp', 'gold'];

/** A forecast's figure for a goal, with its standard error. */
export function goalFigure(f: Forecast, goal: Goal = 'depth'): [value: number, error: number] {
  if (goal === 'xp') return [f.xpPerMinute, f.xpError];
  if (goal === 'gold') return [f.goldPerMinute, f.goldError];
  return [f.depth, f.depthError];
}

/** A tally's figure for a goal: rooms reached a climb, or experience or gold a minute. */
export function goalScore(t: Tally, goal: Goal = 'depth'): number {
  if (goal === 'depth') return t.depth[0] / t.climbs;
  return (goal === 'xp' ? t.xp[0] : t.gold[0]) / Math.max(1e-9, t.elapsed / 60);
}

/** Why a build is being played: what the meditation screen says it is looking at. */
export type Why =
  | { kind: 'start' }
  | { kind: 'scan' }
  | { kind: 'close' }
  | { kind: 'move'; from: StatId; to: StatId; step: number }
  | { kind: 'item'; slot: Slot; item: Item }
  | { kind: 'final' };

/** Climbs the search needs played for one build: `climbs` of them, from climb number `from`. */
export interface Want {
  points: Points;
  gear: Gear;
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
}

export interface SearchResult {
  /** The best build found for the goal; the starting one when nothing beat it by more than luck. */
  points: Points;
  gear: Gear;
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
/** How many of a slot's items get a closer look. */
const KEEP_ITEMS = 2;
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
/** Passes over the slots a gear search may take. */
const GEAR_PASSES = 2;
/** Turns of gear and points that meditating on both may take. */
const BOTH_ROUNDS = 3;

const pointsKey = (p: Points) => STAT_IDS.map((s) => p[s]).join(',');
const gearKey = (g: Gear) => SLOTS.map((s) => g[s]?.id ?? '-').join(',');
const keyOf = (p: Points, g: Gear = {}) => `${pointsKey(p)}|${gearKey(g)}`;
const total = (p: Points) => STAT_IDS.reduce((n, s) => n + p[s], 0);
const climbsFor = (base: number, scale = 1, least = 4) => Math.max(least, Math.round(base * scale));

/** Every way to put `budget` points into the four stats. */
export function everySplit(budget: number): Points[] {
  const out: Points[] = [];
  for (let h = budget; h >= 0; h--)
    for (let a = budget - h; a >= 0; a--)
      for (let p = budget - h - a; p >= 0; p--) out.push({ health: h, armor: a, power: p, speed: budget - h - a - p });
  return out;
}

/** The splits in quarters of `budget` (35 of them), rounded to whole points; some fall together when the budget is small. */
export function quarterSplits(budget: number): Points[] {
  const out = new Map<string, Points>();
  for (const q of everySplit(4)) {
    const exact = STAT_IDS.map((s) => (budget * q[s]) / 4);
    const whole = exact.map(Math.floor);
    let left = budget - whole.reduce((a, b) => a + b, 0);
    // What rounding leaves goes to the biggest remainders, first stat first on a tie.
    const order = exact.map((x, i) => [x - whole[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    for (const [, i] of order) if (left-- > 0) whole[i]++;
    const p = Object.fromEntries(STAT_IDS.map((s, i) => [s, whole[i]])) as Points;
    out.set(pointsKey(p), p);
  }
  return [...out.values()];
}

/** Every split `step` points away from `p`: `step` points moved from one stat to another. */
function neighbours(p: Points, step: number): { points: Points; from: StatId; to: StatId }[] {
  const out: { points: Points; from: StatId; to: StatId }[] = [];
  for (const from of STAT_IDS) {
    if (p[from] < step) continue;
    for (const to of STAT_IDS) if (to !== from) out.push({ points: { ...p, [from]: p[from] - step, [to]: p[to] + step }, from, to });
  }
  return out;
}

/** How many times a step of `step` halves before it is gone: the rounds of the walk. */
function halvings(step: number): number {
  let n = 0;
  for (let s = step; s >= 1; s = Math.floor(s / 2)) n++;
  return n;
}

/** A build to try and why. */
interface Try {
  points: Points;
  gear: Gear;
  why: Why;
}

/**
 * The climbs played so far, by build. A longer meditation shares one between
 * its rounds, so a build is never played twice on the same dice.
 */
export class Trials {
  constructor(readonly goal: Goal = 'depth') {}
  readonly seen = new Map<string, { points: Points; gear: Gear; tally: Tally }>();
  readonly fresh = new Map<string, { points: Points; gear: Gear; tally: Tally }>();

  climbs(p: Points, g: Gear): number {
    return this.seen.get(keyOf(p, g))?.tally.climbs ?? 0;
  }
  /** How well a build does at the goal, by the climbs played so far. */
  score(p: Points, g: Gear): number {
    return goalScore(this.seen.get(keyOf(p, g))!.tally, this.goal);
  }
  /** Bring every build in `list` up to `climbs` climbs (on fresh dice, when `fresh`). */
  *play(list: Try[], climbs: number, progress: [number, number], fresh = false): Generator<SearchStep, void, Tally[]> {
    const into = fresh ? this.fresh : this.seen;
    const base = fresh ? FINAL_FROM : 0;
    // The first reason given for a build is the one it is played for.
    const unique = new Map<string, Try>();
    for (const t of list) if (!unique.has(keyOf(t.points, t.gear))) unique.set(keyOf(t.points, t.gear), t);
    const wants: Want[] = [];
    for (const t of unique.values()) {
      const have = into.get(keyOf(t.points, t.gear))?.tally.climbs ?? 0;
      if (have < climbs) wants.push({ points: t.points, gear: t.gear, from: base + have, climbs: climbs - have, why: t.why, fresh });
    }
    if (wants.length === 0) return;
    const tallies = yield { wants, progress, tried: this.seen.size };
    wants.forEach((w, i) => {
      const key = keyOf(w.points, w.gear);
      const had = into.get(key);
      into.set(key, { points: w.points, gear: w.gear, tally: had ? merge(had.tally, tallies[i]) : tallies[i] });
    });
  }
  /** The best of `list` by the climbs played so far. */
  best<T extends { points: Points; gear: Gear }>(list: T[]): T[] {
    return [...list].sort((a, b) => this.score(b.points, b.gear) - this.score(a.points, a.gear));
  }
}

/** Play the finalists and the start on fresh dice and pick the winner. */
function* decide(trials: Trials, finalists: Try[], start: Try, startComplete: boolean, climbs: number, progress: [number, number]): Generator<SearchStep, SearchResult, Tally[]> {
  const all = [...finalists, start].map((t) => ({ ...t, why: { kind: 'final' } as Why }));
  yield* trials.play(all, climbs, progress, true);
  const deciding = (t: Try) => trials.fresh.get(keyOf(t.points, t.gear))!.tally;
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
  return { points: pick.points, gear: pick.gear, best: keep ? from : top, start: from, better, tried: trials.seen.size };
}

/** The result of a round that skips the fresh dice: the best by the search's own climbs. */
function roundResult(trials: Trials, best: Try, start: Try): SearchResult {
  const of = (t: Try) => summarize(trials.seen.get(keyOf(t.points, t.gear))!.tally);
  return { points: best.points, gear: best.gear, best: of(best), start: of(start), better: keyOf(best.points, best.gear) !== keyOf(start.points, start.gear), tried: trials.seen.size };
}

/**
 * The search for the deepest split of `budget` points, starting from `start`
 * (the split it is measured against; it may leave points unspent), wearing
 * `gear`. Each step yields the climbs it wants played and takes back a tally
 * for each, in the same order.
 */
export function* searchPoints(budget: number, start: Points, gear: Gear = {}, options: SearchOptions = {}, trials = new Trials(options.goal)): Generator<SearchStep, SearchResult, Tally[]> {
  const scan = climbsFor(SCAN, options.scale);
  const close = climbsFor(CLOSE, options.scale, 10);
  const at = (points: Points, why: Why): Try => ({ points, gear, why });
  const startTry = at(start, { kind: 'start' });
  const startFull = total(start) === budget;
  const every = everySplit(budget);
  const walking = every.length >= EVERY_SPLIT_UNDER;
  let here: Try;

  if (options.walkOnly && startFull && walking) {
    yield* trials.play([startTry], close, [0, 0.1]);
    here = startTry;
  } else {
    // A first look at a spread of splits, or every split when there are only a few.
    const spread = (walking ? quarterSplits(budget) : every).map((p) => at(p, { kind: 'scan' }));
    yield* trials.play(startFull ? [startTry, ...spread] : spread, scan, [0, 0.15]);
    const leaders = trials.best(spread).slice(0, KEEP).map((t) => at(t.points, { kind: 'close' }));
    yield* trials.play(leaders, close, [0.15, 0.22]);
    here = trials.best([...leaders, ...(startFull && trials.climbs(start, gear) >= close ? [startTry] : [])])[0];
  }

  // Walk from the best by moving points between stats, a smaller step each time a step finds nothing better.
  if (walking) {
    let step = Math.max(1, Math.round(budget / 8));
    const rounds = halvings(step);
    let round = 0;
    for (let moves = 0; step >= 1 && moves < MAX_MOVES; moves++) {
      const from = 0.22 + (0.63 * round) / rounds;
      const span: [number, number] = [from, from + 0.63 / rounds / 2];
      const near = neighbours(here.points, step).map((n) => at(n.points, { kind: 'move', from: n.from, to: n.to, step }));
      yield* trials.play(near, scan, span);
      yield* trials.play(trials.best(near).slice(0, KEEP_NEAR), close, [span[1], span[1]]);
      const best = trials.best([here, ...near.filter((t) => trials.climbs(t.points, gear) >= close)])[0];
      if (keyOf(best.points, gear) !== keyOf(here.points, gear)) here = best;
      else {
        step = Math.floor(step / 2);
        round++;
      }
    }
  }

  if (options.final === false) return roundResult(trials, here, startTry);
  // The finalists, and the split the search started from, on fresh dice.
  const pool = [...trials.seen.values()].filter((s) => s.tally.climbs >= close && gearKey(s.gear) === gearKey(gear));
  const finalists = trials.best(pool).slice(0, FINALISTS).map((s) => at(s.points, { kind: 'final' }));
  return yield* decide(trials, finalists, startTry, startFull, climbsFor(FINAL, options.scale, 30), [0.85, 1]);
}

/**
 * The search for the deepest gear among `choices` (the owned items that fit
 * each slot), with `points` spent, starting from `start`. Slot by slot it tries
 * every choice with the rest as they are, looks closer at the best, and keeps
 * the deepest; a second pass sees whether an earlier slot now wants another.
 */
export function* searchGear(points: Points, start: Gear, choices: Partial<Record<Slot, Item[]>>, options: SearchOptions = {}, trials = new Trials(options.goal)): Generator<SearchStep, SearchResult, Tally[]> {
  const scan = climbsFor(SCAN, options.scale);
  const close = climbsFor(CLOSE, options.scale, 10);
  const startTry: Try = { points, gear: start, why: { kind: 'start' } };
  const open = SLOTS.filter((s) => (choices[s] ?? []).some((i) => i.id !== start[s]?.id));
  let here = startTry;
  yield* trials.play([startTry], close, [0, 0.05]);
  const steps = Math.max(1, open.length * GEAR_PASSES);
  let done = 0;
  for (let pass = 0; pass < GEAR_PASSES; pass++) {
    let changed = false;
    for (const slot of open) {
      const from = 0.05 + (0.8 * done++) / steps;
      const span: [number, number] = [from, from + 0.8 / steps];
      const others = (choices[slot] ?? []).filter((i) => i.id !== here.gear[slot]?.id);
      const tries = others.map((item): Try => ({ points, gear: { ...here.gear, [slot]: item }, why: { kind: 'item', slot, item } }));
      if (tries.length === 0) continue;
      yield* trials.play(tries, scan, [span[0], (span[0] + span[1]) / 2]);
      yield* trials.play(trials.best(tries).slice(0, KEEP_ITEMS), close, [(span[0] + span[1]) / 2, span[1]]);
      const best = trials.best([here, ...tries.filter((t) => trials.climbs(t.points, t.gear) >= close)])[0];
      if (keyOf(points, best.gear) !== keyOf(points, here.gear)) {
        here = best;
        changed = true;
      }
    }
    if (!changed) break;
  }
  if (options.final === false) return roundResult(trials, here, startTry);
  const pool = [...trials.seen.values()].filter((s) => s.tally.climbs >= close && pointsKey(s.points) === pointsKey(points));
  const finalists = trials.best(pool).slice(0, FINALISTS).map((s): Try => ({ points, gear: s.gear, why: { kind: 'final' } }));
  return yield* decide(trials, finalists, startTry, true, climbsFor(FINAL, options.scale, 30), [0.85, 1]);
}

/** A search's steps with their progress squeezed into `span` of a longer one. */
function* within<T>(search: Generator<SearchStep, T, Tally[]>, span: [number, number]): Generator<SearchStep, T, Tally[]> {
  const map = (x: number) => span[0] + (span[1] - span[0]) * x;
  let step = search.next([]);
  while (!step.done) {
    const tallies = yield { ...step.value, progress: [map(step.value.progress[0]), map(step.value.progress[1])] };
    step = search.next(tallies);
  }
  return step.value;
}

/**
 * Meditate on points, gear or both, starting from `start`. `choices` are the
 * owned items that fit each slot (`gearChoices`). Both together take turns, a
 * round of gear and a round of points, until a round changes nothing.
 */
export function* meditate(mode: MeditationMode, budget: number, start: { points: Points; gear: Gear }, choices: Partial<Record<Slot, Item[]>>, options: SearchOptions = {}): Generator<SearchStep, SearchResult, Tally[]> {
  if (mode === 'points') return yield* searchPoints(budget, start.points, start.gear, options);
  if (mode === 'gear') return yield* searchGear(start.points, start.gear, choices, options);
  const trials = new Trials(options.goal);
  let points = start.points;
  let gear = start.gear;
  const share = 0.85 / BOTH_ROUNDS;
  for (let round = 0; round < BOTH_ROUNDS; round++) {
    const at = round * share;
    const g = yield* within(searchGear(points, gear, choices, { ...options, final: false }, trials), [at, at + share * 0.35]);
    const p = yield* within(searchPoints(budget, points, g.gear, { ...options, final: false, walkOnly: round > 0 }, trials), [at + share * 0.35, at + share]);
    const moved = gearKey(g.gear) !== gearKey(gear) || pointsKey(p.points) !== pointsKey(points);
    gear = g.gear;
    points = p.points;
    if (!moved && round > 0) break;
  }
  const startTry: Try = { ...start, why: { kind: 'start' } };
  const found: Try = { points, gear, why: { kind: 'final' } };
  return yield* decide(trials, [found], startTry, total(start.points) === budget, climbsFor(FINAL, options.scale, 30), [0.85, 1]);
}

/** The owned items that fit each slot, the worn one included. */
export function gearChoices(save: Save, worn: Gear): Partial<Record<Slot, Item[]>> {
  const classId = save.classId!;
  const out: Partial<Record<Slot, Item[]>> = {};
  for (const slot of SLOTS) {
    const items = save.collection.filter((i) => canUse(i, classId) && itemSlot(i) === slot);
    const w = worn[slot];
    if (w && !items.some((i) => i.id === w.id)) items.unshift(w);
    if (items.length) out[slot] = items;
  }
  return out;
}

/** Run a whole meditation here and now, playing every climb in turn. For tests and scripts. */
export function meditateNow(save: Save, towerId: string, build: Build, mode: MeditationMode = 'points', options: SearchOptions = {}): SearchResult {
  const c = save.chars[save.classId!];
  const search = meditate(mode, (c.level - 1) * POINTS_PER_LEVEL, { points: build.points, gear: build.equipment }, gearChoices(save, build.equipment), options);
  let step = search.next([]);
  while (!step.done) {
    const wants = step.value.wants;
    step = search.next(wants.map((w) => simulate(save, { towerId, build: { ...build, points: w.points, equipment: { ...build.equipment, ...w.gear } }, from: w.from, climbs: w.climbs })));
  }
  return step.value;
}

/** Points meditation shares out: all the climber's points, placed or not. */
export function searchBudget(g: Game): number {
  return (hero(g).level - 1) * POINTS_PER_LEVEL;
}

/** Slots with more than one owned item to choose from. */
export function gearToWeigh(g: Game, worn: Gear): number {
  return Object.values(gearChoices(g.save, worn)).filter((items) => items.length > 1).length;
}

/** Why meditating on `mode` cannot start now, in words for the player, or null if it can. */
export function meditationProblem(g: Game, mode: MeditationMode, worn: Gear): string | null {
  if (!g.run || g.run.phase !== 'gate') return 'Meditation happens at the gate, between climbs.';
  const points = searchBudget(g) > 0;
  const gear = gearToWeigh(g, worn) > 0;
  if (mode === 'points' && !points) return 'There are no points to weigh before level 2.';
  if (mode === 'gear' && !gear) return 'There is only one owned item for each slot, so there is nothing to choose between.';
  if (mode === 'both' && !points && !gear) return 'There are no points before level 2 and only one owned item for each slot.';
  return null;
}

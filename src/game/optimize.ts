import { POINT_SEARCH_COST, POINTS_PER_LEVEL } from './data';
import { differs, merge, simulate, summarize } from './forecast';
import type { Forecast, Tally } from './forecast';
import { hero } from './sim';
import type { Build, Game, Save, StatId } from './types';
import { STAT_IDS } from './types';

/**
 * The point search: for a price, find the split of the climber's stat points
 * that gets furthest up the tower with a given set of skills and items.
 *
 * It is a Monte Carlo search. Every split it tries is judged by forecast
 * climbs (`simulate`), each climb on the same fixed dice as the same climb of
 * every other split, so two splits are compared on equal luck. It scans the
 * splits in quarters, looks closer at the best few, then walks from the best
 * one by moving points between stats, a big step first and smaller ones as
 * it stops finding anything better. The finalists, and the split the search
 * started from, are then played again on fresh dice, and the deepest wins:
 * the winner is judged on climbs it was not picked on, so its figure is not
 * flattered by luck.
 *
 * `searchPoints` only decides what to play next and never plays a climb
 * itself, so the same search runs in a test (`optimizePoints`) or spread over
 * web workers (`src/optimizing.ts`).
 */

export type Points = Record<StatId, number>;

/** Climbs the search needs played for one split: `climbs` of them, from climb number `from`. */
export interface Want {
  points: Points;
  from: number;
  climbs: number;
}

/** What the search wants next, and how far along it is (0 to 1) before and after it. */
export interface SearchStep {
  wants: Want[];
  progress: [from: number, to: number];
  /** Splits tried so far. */
  tried: number;
}

export interface SearchResult {
  /** The deepest split found; the starting split when nothing beat it by more than luck. */
  points: Points;
  /** Its forecast, on the deciding climbs. */
  best: Forecast;
  /** The split the search started from, on the same climbs. */
  start: Forecast;
  /** True when the best split beats the starting one by more than luck could explain. */
  better: boolean;
  /** Splits tried. */
  tried: number;
}

/** Climbs each split gets in the first look. */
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

const keyOf = (p: Points) => STAT_IDS.map((s) => p[s]).join(',');
const total = (p: Points) => STAT_IDS.reduce((n, s) => n + p[s], 0);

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
    out.set(keyOf(p), p);
  }
  return [...out.values()];
}

/** Every split `step` points away from `p`: `step` points moved from one stat to another. */
function neighbours(p: Points, step: number): Points[] {
  const out: Points[] = [];
  for (const from of STAT_IDS) {
    if (p[from] < step) continue;
    for (const to of STAT_IDS) if (to !== from) out.push({ ...p, [from]: p[from] - step, [to]: p[to] + step });
  }
  return out;
}

/** How many times a step of `step` halves before it is gone: the rounds of the walk. */
function halvings(step: number): number {
  let n = 0;
  for (let s = step; s >= 1; s = Math.floor(s / 2)) n++;
  return n;
}

/**
 * The search for the deepest split of `budget` points, starting from `start`
 * (the split it is measured against; it may leave points unspent). Each step
 * yields the climbs it wants played and takes back a tally for each, in the
 * same order.
 */
export function* searchPoints(budget: number, start: Points): Generator<SearchStep, SearchResult, Tally[]> {
  const seen = new Map<string, { points: Points; tally: Tally }>();
  const fresh = new Map<string, { points: Points; tally: Tally }>();
  const depth = (p: Points) => {
    const t = seen.get(keyOf(p))!.tally;
    return t.depth[0] / t.climbs;
  };
  const climbsOf = (p: Points) => seen.get(keyOf(p))?.tally.climbs ?? 0;

  /** Bring every split in `list` up to `climbs` climbs in `into`, starting at climb `base`. */
  function* play(list: Points[], climbs: number, progress: [number, number], into = seen, base = 0): Generator<SearchStep, void, Tally[]> {
    const unique = new Map(list.map((p) => [keyOf(p), p]));
    const wants: Want[] = [];
    for (const p of unique.values()) {
      const have = into.get(keyOf(p))?.tally.climbs ?? 0;
      if (have < climbs) wants.push({ points: p, from: base + have, climbs: climbs - have });
    }
    if (wants.length === 0) return;
    const tallies = yield { wants, progress, tried: seen.size };
    wants.forEach((w, i) => {
      const had = into.get(keyOf(w.points));
      into.set(keyOf(w.points), { points: w.points, tally: had ? merge(had.tally, tallies[i]) : tallies[i] });
    });
  }

  const byDepth = (list: Points[]) => [...list].sort((a, b) => depth(b) - depth(a));
  const deepest = (min: number) => byDepth([...seen.values()].filter((s) => s.tally.climbs >= min).map((s) => s.points));
  const startFull = total(start) === budget;

  // A first look at a spread of splits, or every split when there are only a few.
  const every = everySplit(budget);
  const scan = every.length < EVERY_SPLIT_UNDER ? every : quarterSplits(budget);
  yield* play(startFull ? [...scan, start] : scan, SCAN, [0, 0.15]);
  yield* play(byDepth(scan).slice(0, KEEP), CLOSE, [0.15, 0.22]);

  // Walk from the best by moving points between stats, a smaller step each time a step finds nothing better.
  if (every.length >= EVERY_SPLIT_UNDER) {
    let here = deepest(CLOSE)[0];
    let step = Math.max(1, Math.round(budget / 8));
    const rounds = halvings(step);
    let round = 0;
    for (let moves = 0; step >= 1 && moves < MAX_MOVES; moves++) {
      const at = 0.22 + (0.63 * round) / rounds;
      const span: [number, number] = [at, at + 0.63 / rounds / 2];
      const near = neighbours(here, step);
      yield* play(near, SCAN, span);
      yield* play(byDepth(near).slice(0, KEEP_NEAR), CLOSE, [span[1], span[1]]);
      const best = byDepth([here, ...near.filter((p) => climbsOf(p) >= CLOSE)])[0];
      if (keyOf(best) !== keyOf(here)) here = best;
      else {
        step = Math.floor(step / 2);
        round++;
      }
    }
  }

  // The finalists, and the split the search started from, on fresh dice.
  const finalists = deepest(CLOSE).slice(0, FINALISTS);
  yield* play([...finalists, start], FINAL, [0.85, 1], fresh, FINAL_FROM);
  const deciding = (p: Points) => fresh.get(keyOf(p))!.tally;
  const contenders = startFull ? [...finalists, start] : finalists;
  const winner = contenders.reduce((a, b) => (summarize(deciding(b)).depth > summarize(deciding(a)).depth ? b : a));
  const from = summarize(deciding(start));
  const top = summarize(deciding(winner));
  const better = top.depth > from.depth && differs(top.depth, from.depth, top.depthError, from.depthError);
  // A split no better than the one it started from by more than luck leaves that one be.
  const keep = !better && startFull;
  return { points: keep ? start : winner, best: keep ? from : top, start: from, better, tried: seen.size };
}

/** Run the whole search here and now, playing every climb in turn. For tests and scripts. */
export function optimizePoints(save: Save, towerId: string, build: Build): SearchResult {
  const c = save.chars[save.classId!];
  const search = searchPoints((c.level - 1) * POINTS_PER_LEVEL, build.points);
  let step = search.next([]);
  while (!step.done) {
    const wants = step.value.wants;
    step = search.next(wants.map((w) => simulate(save, { towerId, build: { ...build, points: w.points }, from: w.from, climbs: w.climbs })));
  }
  return step.value;
}

/** Points the search shares out: all the climber's points, placed or not. */
export function searchBudget(g: Game): number {
  return (hero(g).level - 1) * POINTS_PER_LEVEL;
}

/** Why the point search cannot run now, in words for the player, or null if it can. */
export function pointSearchProblem(g: Game): string | null {
  if (searchBudget(g) === 0) return 'There are no points to share out before level 2.';
  if (g.save.gold < POINT_SEARCH_COST) return `It costs ${POINT_SEARCH_COST.toLocaleString('en')} gold; you have ${Math.floor(g.save.gold).toLocaleString('en')}.`;
  return null;
}

/** Pay for a finished point search. False, and nothing taken, when the gold is no longer there. */
export function payForPointSearch(g: Game): boolean {
  if (pointSearchProblem(g)) return false;
  g.save.gold -= POINT_SEARCH_COST;
  return true;
}

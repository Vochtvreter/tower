/**
 * Runs a meditation (game/optimize.ts) for a goal on its own pool of forecast workers:
 * finds the tower, weighs everything there, logs every batch for the meditation screen to
 * replay, keeps the last answer, and holds that screen's actions.
 */

import ForecastWorker from './forecast.worker?worker';
import type { ForecastJob, ForecastReply } from './forecast.worker';
import { FORECAST_BATCH, merge, summarize } from './game/forecast';
import type { Forecast, Tally } from './game/forecast';
import { MEDITATION_SCALE, goalFigure, goalScore, meditationTowers, rowsSoFar, searchBudget, searchPoints, searchUpgrades, tryKey } from './game/optimize';
import type { Goal, PlanResult, Points, SearchResult, SearchStep, UpgradeRow, Why } from './game/optimize';
import { applyBuild, changedSince, costOf, hero, holdings, outOfReach, touchGate, upgradesOf, waitFor } from './game/sim';
import type { Income, Upgrade, WeighKind } from './game/sim';
import type { Build, Character, Piece, Save } from './game/types';
import { GEAR_LINES } from './game/data';
import { act, game, notifySoon, openUpgrades, ui } from './store';
import type { MeditationSort } from './store';

/**
 * Runs a meditation on web workers of its own, the same as the forecasts',
 * and keeps what the meditation screen shows: every build tried (points, and
 * an upgrade imagined bought) and how its climbs ended, single climbs for the
 * ghosts to act out, and the answer. The player picks only the goal: the
 * climber is taken as they are and everything is weighed (the points and
 * every upgrade, with what they hold). For experience or gold it first plays
 * the climber in every tower unlocked ("where", `meditationTowers`) and
 * weighs in the one that pays best; for depth, in the newest. The last answer
 * is kept for the page's life (`kept`), with the climber as it was, so
 * reopening meditation can show it and what has been bought since. It is
 * free; stopping it costs nothing.
 */

export interface MeditationConfig {
  /** What for: the deepest climbs, or the most experience or gold a minute. */
  goal: Goal;
}

/** A build the meditation has played, with its climbs so far. */
export interface Tried {
  key: string;
  points: Points;
  /** The upgrade imagined bought, if any. */
  up: Upgrade | null;
  /** Why it was first played. */
  why: Why;
  /** Set for the climber as they are, played in a tower to see where the goal is met best. */
  where?: string;
  /** Its climbs on the search's own dice. */
  tally: Tally | null;
  /** Its climbs on fresh dice, once it is a finalist. */
  fresh: Tally | null;
}

/** A tower the climber was played in, as they are, and its figure for the goal. */
export interface TowerFigure {
  towerId: string;
  figure: number;
  error: number;
}

/** What a meditation found. */
export interface Answer {
  /** The tower it was weighed in. */
  towerId: string;
  /** Every tower looked at, the climber as they are (one or none when only one was). */
  towers: TowerFigure[];
  /** The upgrades weighed, the most worth first. */
  rows: UpgradeRow[];
  /** Upgrades a climb here never pays for, with what they need. */
  out: PlanResult['out'];
  /** The points answer, when there are points to place. */
  points: SearchResult | null;
  /** The climber as they are. */
  start: Forecast;
  /** Minutes a climb takes here, the gate counted. */
  climbMinutes: number;
  tried: number;
  /** Climbs imagined. */
  climbs: number;
  /** Woken before the deciding climbs. */
  early: boolean;
}

/** One entry of a meditation's log: a batch of climbs of one build. */
export interface Logged {
  key: string;
  points: Points;
  up: Upgrade | null;
  why: Why;
  where?: string;
  fresh: boolean;
  tally: Tally;
}

export interface Meditation {
  config: MeditationConfig;
  /** The build it started from: the climber's own points. */
  start: Build;
  startKey: string;
  budget: number;
  /** Upgrades weighed (none: only the points). */
  ups: number;
  /** The towers looked at first; the search waits for the best of them when there are more than one. */
  where: string[];
  /** The tower the upgrades are weighed in, once chosen. */
  towerId: string | null;
  towers: TowerFigure[];
  /** 0 to 1. */
  progress: number;
  /** Climbs played so far. */
  climbs: number;
  /** When it started (performance.now()). */
  startedAt: number;
  builds: Map<string, Tried>;
  /** Every batch of climbs as it came in, in order: the screen replays these at a pace the eye can follow. */
  log: Logged[];
  /** Set once it is done (or woken early). */
  result: Answer | null;
  /** Set if it stopped without an answer. */
  failed: string | null;
  /** The player asked for the answer now: the screen stops replaying and shows it. */
  hurried: boolean;
}

/** The last answer, kept after rising: what it was for, when, and the climber as it was then. */
export interface Kept {
  answer: Answer;
  config: MeditationConfig;
  /** Date.now() when it was found. */
  at: number;
  /** The climber when it was weighed (a copy). */
  then: Character;
  classId: string;
}

/** The meditation under way or just finished, if any. */
export let meditation: Meditation | null = null;
/** The last answer, kept for the page's life (not in the save). */
export let kept: Kept | null = null;
let stopWorkers: (() => void) | null = null;

/** Workers to spread the climbs over: one core is left for the page. The climb is paused while meditating. */
function poolSize(): number {
  const cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 2;
  return Math.max(1, Math.min(6, cores - 1));
}

/** The least time the screen takes to show a meditation, in seconds: a quick search is replayed at this pace. */
export const SHOW_SECONDS = 20;
/** Climbs of the climber as they are in each tower, to see where the goal is met best. */
const WHERE_CLIMBS = 40;
/** The share of the progress bar the "where" stage takes. */
const WHERE_SHARE = 0.15;

/** Add a batch of climbs to what is known of a build. */
export function addClimbs(builds: Map<string, Tried>, e: Logged): void {
  let t = builds.get(e.key);
  if (!t) {
    t = { key: e.key, points: e.points, up: e.up ?? null, why: e.why, where: e.where, tally: null, fresh: null };
    builds.set(e.key, t);
  }
  if (e.fresh) t.fresh = t.fresh ? merge(t.fresh, e.tally) : e.tally;
  else t.tally = t.tally ? merge(t.tally, e.tally) : e.tally;
}

/** One batch of climbs to play: a build in a tower. */
interface Want {
  points: Points;
  upgrade?: Upgrade | null;
  why: Why;
  where?: string;
  fresh: boolean;
  from: number;
  climbs: number;
  towerId: string;
}

const keyOf = (w: Pick<Want, 'points' | 'upgrade' | 'where'>) => (w.where ? `where:${w.where}` : tryKey(w.points, w.upgrade ?? undefined));

function record(m: Meditation, w: Want, tally: Tally) {
  const e: Logged = { key: keyOf(w), points: w.points, up: w.upgrade ?? null, why: w.why, where: w.where, fresh: w.fresh, tally };
  addClimbs(m.builds, e);
  m.climbs += tally.climbs;
  m.log.push(e);
}

/**
 * The best build so far for the goal by its climbs: the deciding ones once there are any.
 * Points alone (no upgrade) when `pointsOnly`; with `where`, the best tower of the "where" stage.
 */
export function bestSoFar(builds: Map<string, Tried>, goal: Goal = 'depth', pointsOnly = false, where = false): Tried | null {
  let best: Tried | null = null;
  let bestDepth = -Infinity;
  const all = [...builds.values()].filter((t) => !!t.where === where && (!pointsOnly || !t.up));
  const finals = all.filter((t) => t.fresh && t.fresh.climbs > 0);
  const pool = finals.length ? finals : all.filter((t) => t.tally && t.tally.climbs >= 10);
  for (const t of pool) {
    const tally = finals.length ? t.fresh! : t.tally!;
    const d = goalScore(tally, goal);
    if (d > bestDepth) {
      bestDepth = d;
      best = t;
    }
  }
  return best;
}

/** Minutes until an upgrade can be paid, for this save, at a climb's income. */
function waitsFor(save: Save) {
  const c = save.chars[save.classId!];
  const have = holdings(save);
  return {
    waitOf: (up: Upgrade, income: Income) => waitFor(costOf(up, c), have, income),
    needOf: (up: Upgrade, income: Income) => outOfReach(costOf(up, c), have, income),
  };
}

/** Keep an answer for after rising. */
function keep(m: Meditation, answer: Answer) {
  kept = { answer, config: m.config, at: Date.now(), then: JSON.parse(JSON.stringify(hero(game))), classId: game.save.classId! };
}

/** The towers looked at, as figures for the goal, best first. */
function towerFigures(m: Meditation): TowerFigure[] {
  return m.where
    .map((towerId) => {
      const t = m.builds.get(`where:${towerId}`)?.tally;
      const [figure, error] = t ? goalFigure(summarize(t), m.config.goal) : [0, 0];
      return { towerId, figure, error };
    })
    .sort((a, b) => b.figure - a.figure);
}

/** Start meditating on the climber as they are now. False if it could not start. */
function startMeditation(config: MeditationConfig, onDone: () => void): boolean {
  stopMeditation();
  const c = hero(game);
  const start: Build = { points: { ...c.points } };
  const save = JSON.parse(JSON.stringify({ ...game.save, climbs: [] })) as Save;
  const budget = searchBudget(game);
  const scale = MEDITATION_SCALE.deep;
  const { waitOf, needOf } = waitsFor(save);
  const ups = upgradesOf(save);
  const where = meditationTowers(game, config.goal);
  const m: Meditation = {
    config,
    start,
    startKey: tryKey(start.points),
    budget,
    ups: ups.length,
    where: where.length > 1 ? where : [],
    towerId: where.length > 1 ? null : (where[0] ?? game.run!.towerId),
    towers: [],
    progress: 0,
    climbs: 0,
    startedAt: performance.now(),
    builds: new Map(),
    log: [],
    result: null,
    failed: null,
    hurried: false,
  };
  meditation = m;
  const searchFrom = m.where.length ? WHERE_SHARE : 0;
  const answerOf = (r: PlanResult | SearchResult): Answer => {
    const s = m.builds.get(m.startKey)?.tally;
    const base = { towerId: m.towerId!, towers: m.towers, start: r.start, climbMinutes: s ? s.elapsed / s.climbs / 60 : 1, tried: r.tried, climbs: m.climbs, early: false };
    return 'rows' in r ? { ...base, rows: r.rows, out: r.out, points: r.points } : { ...base, rows: [], out: [], points: r };
  };
  const finish = (r: PlanResult | SearchResult) => {
    stopWorkers?.();
    m.result = answerOf(r);
    m.progress = 1;
    keep(m, m.result);
    notifySoon();
    onDone();
  };
  const workers: Worker[] = [];
  let stopped = false;
  stopWorkers = () => {
    stopped = true;
    for (const w of workers) w.terminate();
    stopWorkers = null;
  };
  const fail = (why: string) => {
    if (stopped) return;
    stopWorkers?.();
    m.failed = why;
    notifySoon();
    onDone();
  };

  /** Play a step's wants on the workers, one want after another, and hand back each want's climbs. */
  const play = (wants: Want[], progress: [number, number], then: (parts: Tally[]) => void) => {
    const parts = wants.map(() => null as Tally | null);
    const jobs: ForecastJob[] = [];
    // Jobs go out one want at a time, so the screen can follow one build at a time.
    wants.forEach((w, i) => {
      for (let from = w.from; from < w.from + w.climbs; from += FORECAST_BATCH) {
        const climbs = Math.min(FORECAST_BATCH, w.from + w.climbs - from);
        jobs.push({ key: `${i}`, save, towerId: w.towerId, build: { points: w.points }, upgrade: w.upgrade ?? null, from, climbs });
      }
    });
    const count = jobs.length;
    let finished = 0;
    const feed = (worker: Worker) => {
      const next = jobs.shift();
      if (next) worker.postMessage(next);
    };
    for (const worker of workers) {
      worker.onmessage = (e: MessageEvent<ForecastReply>) => {
        if (stopped) return;
        const i = Number(e.data.key);
        parts[i] = parts[i] ? merge(parts[i]!, e.data.tally) : e.data.tally;
        record(m, wants[i], e.data.tally);
        finished++;
        m.progress = progress[0] + ((progress[1] - progress[0]) * finished) / count;
        notifySoon();
        if (finished === count) then(parts as Tally[]);
        else feed(worker);
      };
      feed(worker);
    }
  };

  /** The search proper, in the chosen tower. */
  const search = () => {
    const towerId = m.towerId!;
    const plan = ups.length ? searchUpgrades(budget, start.points, ups, { scale, goal: config.goal, points: budget > 0, waitOf, needOf }) : null;
    const gen = (plan ?? searchPoints(budget, start.points, { scale, goal: config.goal })) as Generator<SearchStep, PlanResult | SearchResult, Tally[]>;
    const span = (p: [number, number]): [number, number] => [searchFrom + (1 - searchFrom) * p[0], searchFrom + (1 - searchFrom) * p[1]];
    const step = (next: IteratorResult<SearchStep, PlanResult | SearchResult>) => {
      if (next.done) finish(next.value);
      else
        play(
          next.value.wants.map((w) => ({ ...w, towerId })),
          span(next.value.progress),
          (parts) => step(gen.next(parts)),
        );
    };
    step(gen.next([]));
  };

  try {
    for (let i = 0; i < poolSize(); i++) {
      const w = new ForecastWorker();
      w.onerror = () => fail('This browser cannot run the simulations.');
      workers.push(w);
    }
  } catch {
    fail('This browser cannot run the simulations.');
    return false;
  }
  if (m.where.length) {
    const wants: Want[] = m.where.map((towerId) => ({ points: start.points, why: { kind: 'start' }, where: towerId, fresh: false, from: 0, climbs: WHERE_CLIMBS, towerId }));
    play(wants, [0, WHERE_SHARE], () => {
      m.towers = towerFigures(m);
      m.towerId = m.towers[0].towerId;
      search();
    });
  } else search();
  return true;
}

/** Stop now and keep the best found so far, judged on the climbs played. */
export function wakeEarly(): void {
  const m = meditation;
  if (!m) return;
  m.hurried = true;
  if (m.result) return;
  stopWorkers?.();
  const start = m.builds.get(m.startKey);
  if (!m.towerId || !start?.tally) {
    m.failed = 'Woken before anything was weighed.';
    return;
  }
  const save = JSON.parse(JSON.stringify(game.save)) as Save;
  const { waitOf } = waitsFor(save);
  const tried = [...m.builds.values()].filter((t) => t.up && t.tally).map((t) => ({ up: t.up!, tally: t.tally! }));
  const rows = rowsSoFar(start.tally, tried, m.config.goal, waitOf);
  let points: SearchResult | null = null;
  const best = bestSoFar(m.builds, m.config.goal, true);
  if (best?.tally) {
    const b = best.fresh ?? best.tally;
    const s = (best.fresh && start.fresh) || start.tally;
    points = { points: best.points, best: summarize(b), start: summarize(s), better: best.key !== m.startKey, tried: m.builds.size };
  }
  const climbMinutes = start.tally.elapsed / start.tally.climbs / 60;
  m.result = { towerId: m.towerId, towers: m.towers, rows, out: [], points, start: summarize(start.tally), climbMinutes, tried: m.builds.size, climbs: m.climbs, early: true };
  keep(m, m.result);
}

/** Stop the meditation, keeping nothing but the kept answer. */
export function stopMeditation(): void {
  stopWorkers?.();
  meditation = null;
}

/* ---- the kept answer ---- */

/** What has been bought since the kept answer was found, and whether the points moved (`changedSince`). */
export function sinceKept(k: Kept): { bought: string[]; points: boolean } {
  return changedSince(k.then, hero(game));
}

/** The kept answer, if it is this climber's. */
export function keptHere(): Kept | null {
  return kept && kept.classId === game.save.classId ? kept : null;
}

/* ---- what the meditation screen's buttons do ---- */

/** Sit down to meditate: the screen opens on the kept answer if there is one, otherwise on the goals; auto-climb waits. */
export function openMeditation(): void {
  act(() => {
    if (!game.run || game.run.phase !== 'gate') return;
    const last = ui.meditation;
    const k = keptHere();
    ui.meditation = { screen: k ? 'kept' : 'config', goal: last?.goal ?? k?.config.goal ?? 'depth', sort: last?.sort ?? 'value', show: 'all' };
    ui.tip = null;
  });
}

/** What putting the goals away goes back to: the answer, or the kept one; with neither, the climber rises. */
function answerScreen(): 'done' | 'kept' | null {
  return meditation?.result ? 'done' : keptHere() ? 'kept' : null;
}

/** Show the goals again, or put them away: back to the answer if there is one, otherwise up from meditation. */
export function showMeditationChoices(open: boolean): void {
  const back = open ? 'config' : answerScreen();
  if (!back) return riseFromMeditation();
  act(() => {
    if (ui.meditation) ui.meditation.screen = back;
  });
}

/** What the close button and Escape do: from the goals, back to the answer (or rise); anywhere else, rise. */
export function leaveMeditation(): void {
  if (ui.meditation?.screen === 'config') showMeditationChoices(false);
  else riseFromMeditation();
}

/** Whether closing the goals goes back to an answer (or rises). */
export function closesToAnswer(): boolean {
  return !!answerScreen();
}

/** Close the eyes: meditate for a goal, on the climber as they are. */
export function beginMeditation(goal: Goal): void {
  act(() => {
    const u = ui.meditation;
    if (!u) return;
    u.goal = goal;
    u.screen = 'run';
    u.show = 'all';
    const ok = startMeditation({ goal }, () =>
      act(() => {
        if (ui.meditation) ui.meditation.screen = 'done';
      }),
    );
    // It could not start (`meditationProblem`): the goals stay, and say why.
    if (!ok) u.screen = 'config';
  });
}

/** Order the answer's list: the most gain a minute waited, the soonest, or the biggest. */
export function sortMeditation(sort: MeditationSort): void {
  act(() => {
    if (ui.meditation) ui.meditation.sort = sort;
  });
}

/** Show only one kind of row in the answer's list, or all. */
export function showMeditationKind(show: 'all' | WeighKind): void {
  act(() => {
    if (ui.meditation) ui.meditation.show = show;
  });
}

/** Open the eyes now and keep the best so far. */
export function wakeMeditation(): void {
  act(() => {
    wakeEarly();
    if (ui.meditation) ui.meditation.screen = 'done';
  });
}

/** Get up and go back to the gate; the countdown to the next climb starts afresh. The answer is kept. */
export function riseFromMeditation(): void {
  act(() => {
    stopMeditation();
    ui.meditation = null;
    touchGate(game);
  });
}

/**
 * Place the points as the meditation found them, as the player asked (points
 * move freely, so it can be undone), and show them on the Upgrades window's
 * Character page, where it says what this changed.
 */
export function useMeditationPoints(): void {
  const points = (meditation?.result ?? keptHere()?.answer)?.points;
  if (!points) return;
  riseFromMeditation();
  openUpgrades('char');
  act(() => void applyBuild(game, { points: { ...points.points } }));
}

/** Get up and open the Upgrades window where an upgrade is bought: the Character page for a level, the piece's page for gear, the skill for a skill. */
export function showUpgrade(up: Upgrade): void {
  riseFromMeditation();
  if (up.kind === 'level') openUpgrades('char');
  else if (up.kind === 'skill' || up.kind === 'alter') {
    openUpgrades('skills');
    act(() => {
      if (ui.upgrades) ui.upgrades.skill = up.skill;
    });
  } else {
    const piece: Piece = up.kind === 'tier' ? up.piece : (GEAR_LINES[hero(game).classId].find((l) => l.id === up.line)?.piece ?? 'weapon');
    openUpgrades('gear');
    act(() => {
      if (ui.upgrades) ui.upgrades.gear = piece;
    });
  }
}


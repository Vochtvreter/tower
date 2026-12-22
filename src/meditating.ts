/**
 * Runs a meditation (game/optimize.ts) for a goal on its own pool of forecast workers:
 * finds the tower, weighs everything there, logs every batch for the meditation screen to
 * replay, keeps the last answer, weighs the path from it as soon as it is found and the tree when
 * asked, and holds that screen's actions, buying from the answer among them.
 */

import ForecastWorker from './forecast.worker?worker';
import type { ForecastJob, ForecastReply } from './forecast.worker';
import { FORECAST_BATCH, buildKey, merge, summarize } from './game/forecast';
import type { Forecast, Tally } from './game/forecast';
import { MEDITATION_SCALE, PATH_STEPS, TREE_WIDTH, emptyTree, farmClimbs, finishTree, goalFigure, goalScore, incomeOf, meditationTowers, pathDone, rowsSoFar, searchBudget, searchPoints, searchTree, searchUpgrades, stepsOf, tryKey } from './game/optimize';
import type { Goal, ListPlan, PathProgress, PlanResult, Points, SearchResult, SearchStep, TreeNode, TreeResult, UpgradeRow, Why } from './game/optimize';
import { WEIGH_ALL, WEIGH_HUNT, applyBuild, changedSince, nextRank, costOf, imagine, purchase, purchaseProblem, hero, holdings, isAttempt, outOfReach, outOfReachAcross, touchGate, upgradeHome, upgradesOf, waitAcross, waitFor } from './game/sim';
import type { Cost, Income, Upgrade, WeighKind } from './game/sim';
import type { Build, Character, Game, Save } from './game/types';
import { act, closeUpgrades, doRetreat, game, notifySoon, openUpgrades, toast, ui, whenBackAtGate, whenClimberChanges } from './store';
import { atFrameEnd } from './drawnFrame';
import { forecastFor } from './forecasting';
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
  /** What for: the deepest climbs, the most experience or gold a minute, or the most of the final boss's health. */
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
  /** Set for the climber as they are, played in a tower to see where the goal is met best (for the final boss: what a climb or a hunt there brings). */
  where?: string;
  /** With `where`: the climbs were hunts. */
  hunt?: boolean;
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
  /** What a climb of the climber as they are brings in a minute (none for points alone): what a path waits with. */
  income: Income | null;
  /** For the final boss: what climbs and hunts in the towers bring, which its waits were counted across (`Meditation.incomes`). */
  incomes: Income[] | null;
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
  hunt?: boolean;
  fresh: boolean;
  tally: Tally;
}

export interface Meditation {
  config: MeditationConfig;
  /** The build it started from: the climber's own points. */
  start: Build;
  startKey: string;
  /** The save it weighs on (a copy). */
  save: Save;
  budget: number;
  /** Upgrades weighed (none: only the points). */
  ups: number;
  /** The towers looked at first; the search waits for the best of them when there are more than one. */
  where: string[];
  /** The tower the upgrades are weighed in, once chosen. */
  towerId: string | null;
  towers: TowerFigure[];
  /** For the final boss: what a climb and a hunt in each tower bring a minute, which every wait is worked out from (an attempt pays nothing). */
  incomes: Income[] | null;
  /** 0 to 1. */
  progress: number;
  /** Climbs played so far. */
  climbs: number;
  /** When it started (performance.now()). */
  startedAt: number;
  /** How long a climb then lasted, in game seconds (the forecast's), which a row's time follows; missing before a forecast. */
  climb?: number;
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
  /** The save it was weighed on (a copy, climb history left out): a path is weighed on it. */
  save: Save;
  /** Seconds the meditation took, when it ran to the end: what the path's and tree's times are guessed from. */
  listSeconds: number | null;
  /** The path and the tree, once weighed (or as far as they got when woken early). */
  path: TreeResult | null;
  tree: TreeResult | null;
  /** Which of them was woken early. */
  early: { path: boolean; tree: boolean };
  /** The branch the player follows when it is not the path ("Follow" on the tree). */
  follow: { kind: PlanKind; branch: number } | null;
  /** The searches the path and the tree ran, by what was bought: one reuses the other's. */
  cache: Map<string, PlanResult>;
}

/** The two ways an answer goes further than the list: a path of the best next steps, or a tree of the best first steps and where each leads. */
export type PlanKind = 'path' | 'tree';

/** A path or a tree being weighed from the kept answer. */
export interface Planning {
  kind: PlanKind;
  /** Filled in as it grows. */
  tree: TreeResult;
  /** 0 to 1. */
  progress: number;
  startedAt: number;
  climbs: number;
  done: boolean;
  failed: string | null;
}

/** The meditation under way or just finished, if any. */
export let meditation: Meditation | null = null;
/** The last answer, kept for the page's life (not in the save). */
export let kept: Kept | null = null;
/** The path or tree being weighed, or just weighed, if any. */
export let planning: Planning | null = null;
/** The workers at work: one pool at a time, for a meditation or a path. */
let working: Pool | null = null;

/** Workers to spread the climbs over: one core is left for the page. The climb is paused while meditating. */
function poolSize(): number {
  const cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 2;
  return Math.max(1, Math.min(6, cores - 1));
}

/** The least time the screen takes to show a meditation, in seconds: a quick search is replayed at this pace. */
export const SHOW_SECONDS = 20;
/** Climbs of the climber as they are in each tower, to see where the goal is met best. */
const WHERE_CLIMBS = 40;
/** Climbs and hunts of the climber as they are in each tower, for the final boss: enough to say what each brings a minute. */
const FARM_CLIMBS = 20;
/** The share of the progress bar the "where" stage takes. */
const WHERE_SHARE = 0.15;

/** Add a batch of climbs to what is known of a build. */
export function addClimbs(builds: Map<string, Tried>, e: Logged): void {
  let t = builds.get(e.key);
  if (!t) {
    t = { key: e.key, points: e.points, up: e.up ?? null, why: e.why, where: e.where, hunt: e.hunt, tally: null, fresh: null };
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
  hunt?: boolean;
  /** The save to play on, when it is not the meditation's own (a hunt switched on or off). */
  save?: Save;
  fresh: boolean;
  from: number;
  climbs: number;
  towerId: string;
}

const keyOf = (w: Pick<Want, 'points' | 'upgrade' | 'where' | 'hunt'>) => (w.where ? `where:${w.where}${w.hunt ? ':hunt' : ''}` : tryKey(w.points, w.upgrade ?? undefined));

function record(m: Meditation, w: Want, tally: Tally) {
  const e: Logged = { key: keyOf(w), points: w.points, up: w.upgrade ?? null, why: w.why, where: w.where, hunt: w.hunt, fresh: w.fresh, tally };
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

/**
 * Minutes until an upgrade can be paid, for this save, at a climb's income;
 * with `incomes` (the final boss: an attempt pays nothing), at what climbs
 * and hunts in the towers bring, each thing gathered where it comes fastest.
 */
function waitsFor(save: Save, incomes: Income[] | null = null) {
  const c = save.chars[save.classId!];
  const have = holdings(save);
  if (incomes)
    return {
      waitOf: (up: Upgrade) => waitAcross(costOf(up, c), have, incomes),
      needOf: (up: Upgrade) => outOfReachAcross(costOf(up, c), have, incomes),
    };
  return {
    waitOf: (up: Upgrade, income: Income) => waitFor(costOf(up, c), have, income),
    needOf: (up: Upgrade, income: Income) => outOfReach(costOf(up, c), have, income),
  };
}

/** Where the last meditation's real time is kept, by goal, apart from the save (a browser's speed is not progress). */
const TIME_KEY = 'tower-meditation-time';
/**
 * Before this browser has meditated, the guess is this many seconds an upgrade weighed in one tower when a climb
 * lasts `TYPICAL_CLIMB` game seconds (measured in the Blood Moon's playtest: 1.5 to 5 minutes for rows at about 4 to
 * 6 seconds each; a flat minute promised too little, QA systems 2.16).
 */
const FIRST_ROW_SECONDS = 5;
/**
 * A first towers' climb, in game seconds. A row costs about a climb's length, and the Blood Moon's climbs are
 * several times longer: the first guess scaled by nothing said "≈ 2 min" for six (playtest Blood Moon round 2).
 */
const TYPICAL_CLIMB = 120;

/** A meditation's real time, the upgrades and towers it weighed, and how long a climb lasted then (game seconds). */
type Timed = { seconds: number; ups: number; towers: number; climb?: number };

/** How long the next climb lasts in game seconds, as the forecast has it (none before it is known). */
function climbSeconds(): number | undefined {
  const f = forecastFor(null);
  return f && f.seconds > 0 ? f.seconds : undefined;
}

function readTimes(): Partial<Record<Goal, Timed>> {
  try {
    return JSON.parse(localStorage.getItem(TIME_KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

function noteTime(goal: Goal, t: Timed) {
  try {
    localStorage.setItem(TIME_KEY, JSON.stringify({ ...readTimes(), [goal]: t }));
  } catch {
    /* private mode: the guess stays the first one */
  }
}

/**
 * Roughly how long a meditation for `goal` takes here, in seconds (round 4: the picker said "≈ 20 s", a constant,
 * and it took one to five minutes): the last one's real time in this browser, scaled by the upgrades and towers
 * there are to weigh now and by how long a climb lasts now against then. Never under the replay's own `SHOW_SECONDS`.
 */
export function meditationSeconds(goal: Goal): number {
  const times = readTimes();
  const c = hero(game);
  const ups = upgradesOf(game.save, goal === 'boss' || Object.keys(c.hunt ?? {}).length ? WEIGH_HUNT : WEIGH_ALL).length;
  const towers = Math.max(1, meditationTowers(game, goal).length);
  const climb = climbSeconds();
  const last = times[goal] ?? Object.values(times)[0] ?? { seconds: Math.max(1, ups) * FIRST_ROW_SECONDS, ups: Math.max(1, ups), towers: 1, climb: TYPICAL_CLIMB };
  const longer = climb && last.climb ? climb / last.climb : 1;
  const scale = (Math.max(1, ups) / Math.max(1, last.ups)) * (0.5 + (0.5 * towers) / Math.max(1, last.towers)) * longer;
  return Math.max(SHOW_SECONDS, last.seconds * scale);
}

const timed = new WeakSet<Meditation>();

/** The screen shows a meditation's answer: note how long the player waited for it (once; not when woken or hurried). */
export function noteShown(m: Meditation) {
  if (timed.has(m) || !m.result || m.result.early || m.hurried) return;
  timed.add(m);
  noteTime(m.config.goal, { seconds: (performance.now() - m.startedAt) / 1000, ups: m.ups, towers: Math.max(1, m.where.length), climb: m.climb });
}

/** Keep an answer for after rising. */
function keep(m: Meditation, answer: Answer) {
  kept = {
    answer,
    config: m.config,
    at: Date.now(),
    then: JSON.parse(JSON.stringify(hero(game))),
    classId: game.save.classId!,
    save: m.save,
    listSeconds: answer.early ? null : (performance.now() - m.startedAt) / 1000,
    path: null,
    tree: null,
    early: { path: false, tree: false },
    follow: null,
    cache: new Map(),
  };
}

/* ---- the workers ---- */

/** A pool of forecast workers that plays a batch of jobs and says when each comes back. */
interface Pool {
  run(jobs: ForecastJob[], onReply: (key: string, tally: Tally, finished: number, count: number) => void, then: () => void): void;
  stop(): void;
}

/** Start a pool of workers, stopping any other. Null (and `fail` told why) if this browser cannot run them. */
function openPool(fail: (why: string) => void): Pool | null {
  working?.stop();
  const workers: Worker[] = [];
  let stopped = false;
  const why = 'This browser cannot run the simulations.';
  const pool: Pool = {
    stop() {
      stopped = true;
      for (const w of workers) w.terminate();
      if (working === pool) working = null;
    },
    run(jobs, onReply, then) {
      const count = jobs.length;
      let finished = 0;
      if (!count) return void then();
      const feed = (worker: Worker) => {
        const next = jobs.shift();
        if (next) worker.postMessage(next);
      };
      for (const worker of workers) {
        worker.onmessage = (e: MessageEvent<ForecastReply>) => {
          if (stopped) return;
          finished++;
          onReply(e.data.key, e.data.tally, finished, count);
          if (finished === count) then();
          else feed(worker);
        };
        feed(worker);
      }
    },
  };
  try {
    for (let i = 0; i < poolSize(); i++) {
      const w = new ForecastWorker();
      w.onerror = () => {
        if (stopped) return;
        pool.stop();
        fail(why);
      };
      workers.push(w);
    }
  } catch {
    pool.stop();
    fail(why);
    return null;
  }
  working = pool;
  return pool;
}

/** A search's wants as jobs for the workers, each want in batches, keyed by its place. One want after another, so the screen can follow one build at a time. */
function jobsOf(wants: Want[], save: Save): ForecastJob[] {
  const jobs: ForecastJob[] = [];
  wants.forEach((w, i) => {
    for (let from = w.from; from < w.from + w.climbs; from += FORECAST_BATCH) {
      const climbs = Math.min(FORECAST_BATCH, w.from + w.climbs - from);
      jobs.push({ key: `${i}`, save: w.save ?? save, towerId: w.towerId, build: { points: w.points }, upgrade: w.upgrade ?? null, from, climbs });
    }
  });
  return jobs;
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
  const boss = config.goal === 'boss';
  // The Hunt's perks count only against the tainted: weighed for the boss, and when a hunt is switched on.
  const ups = upgradesOf(save, boss || Object.keys(c.hunt ?? {}).length ? WEIGH_HUNT : WEIGH_ALL);
  const where = meditationTowers(game, config.goal);
  // For the boss, the towers are looked at for what they bring: every one cleared.
  const farms = boss ? farmClimbs(game) : [];
  const m: Meditation = {
    config,
    start,
    startKey: tryKey(start.points),
    save,
    budget,
    ups: ups.length,
    where: boss ? [...new Set(farms.map((f) => f.towerId))] : where.length > 1 ? where : [],
    towerId: boss || where.length <= 1 ? (where[0] ?? game.run!.towerId) : null,
    towers: [],
    incomes: null,
    progress: 0,
    climbs: 0,
    startedAt: performance.now(),
    climb: climbSeconds(),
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
    const base = { towerId: m.towerId!, towers: m.towers, start: r.start, climbMinutes: s ? s.elapsed / s.climbs / 60 : 1, incomes: m.incomes, tried: r.tried, climbs: m.climbs, early: false };
    return 'rows' in r ? { ...base, rows: r.rows, out: r.out, points: r.points, income: r.income } : { ...base, rows: [], out: [], points: r, income: null };
  };
  const finish = (r: PlanResult | SearchResult) => {
    pool?.stop();
    m.result = answerOf(r);
    m.progress = 1;
    keep(m, m.result);
    notifySoon();
    onDone();
  };
  const fail = (why: string) => {
    m.failed = why;
    notifySoon();
    onDone();
  };
  const pool = openPool(fail);
  if (!pool) return false;

  /** Play a step's wants on the workers, one want after another, and hand back each want's climbs. */
  const play = (wants: Want[], progress: [number, number], then: (parts: Tally[]) => void) => {
    const parts = wants.map(() => null as Tally | null);
    pool.run(
      jobsOf(wants, save),
      (key, tally, finished, count) => {
        const i = Number(key);
        parts[i] = parts[i] ? merge(parts[i]!, tally) : tally;
        record(m, wants[i], tally);
        m.progress = progress[0] + ((progress[1] - progress[0]) * finished) / count;
        notifySoon();
      },
      () => then(parts as Tally[]),
    );
  };

  /** The search proper, in the chosen tower. */
  const search = () => {
    const towerId = m.towerId!;
    const { waitOf, needOf } = waitsFor(save, m.incomes);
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

  if (boss && farms.length) {
    // What a climb (the commons) and a hunt (the trophies) in each tower bring a minute, the climber as they are.
    // The hunt switch is the climber's own: a copy of the save whose climber hunts in every tower farmed, and one whose climber hunts nowhere.
    const withHunt = (on: boolean): Save => ({ ...save, chars: { ...save.chars, [c.classId]: { ...save.chars[c.classId], hunt: on ? Object.fromEntries(farms.map((f) => [f.towerId, true])) : {} } } });
    const [hunts, climbs] = [withHunt(true), withHunt(false)];
    const wants = farms.map(({ towerId, hunt }): Want => ({ points: start.points, why: { kind: 'start' }, where: towerId, hunt, save: hunt ? hunts : climbs, fresh: false, from: 0, climbs: FARM_CLIMBS, towerId }));
    play(wants, [0, WHERE_SHARE], (parts) => {
      m.incomes = parts.map(incomeOf);
      search();
    });
  } else if (m.where.length) {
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
  working?.stop();
  const start = m.builds.get(m.startKey);
  if (!m.towerId || !start?.tally) {
    m.failed = 'Woken before anything was weighed.';
    return;
  }
  const save = JSON.parse(JSON.stringify(game.save)) as Save;
  const { waitOf } = waitsFor(save, m.incomes);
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
  m.result = { towerId: m.towerId, towers: m.towers, rows, out: [], points, start: summarize(start.tally), climbMinutes, income: incomeOf(start.tally), incomes: m.incomes, tried: m.builds.size, climbs: m.climbs, early: true };
  keep(m, m.result);
}

/** Stop the meditation, keeping nothing but the kept answer (and its path and tree as far as they got). */
export function stopMeditation(): void {
  if (planning && !planning.done) wakePlanning();
  working?.stop();
  meditation = null;
  planning = null;
}

/* ---- the path and the tree ---- */

/** Why a path or tree cannot be weighed now, or null. Only from an answer that still fits the climber, one with upgrades in it. */
export function planProblem(): string | null {
  const k = keptHere();
  if (!k) return 'Meditate first.';
  if (k.config.goal === 'boss') return 'A path is weighed from what one climb brings, and what the Unsealed takes comes from hunts in several towers: the rows below are each weighed on their own.';
  if (!k.answer.income || !k.answer.rows.some((r) => r.better)) return 'Nothing here is surely worth buying, so there is no path to follow.';
  const since = sinceKept(k);
  if (since.bought.length || since.points) return 'The climber has changed since: meditate again.';
  return null;
}

/** The time one step's search takes, as a share of the list's (measured 2026-12-08: a path 6 to 9 s and a tree 22 to 33 s after a list of about 3 s). */
const PLAN_SHARE = 0.6;

/** Roughly how long a path or tree takes to weigh, in seconds, from how long the list took; null when that is not known. */
export function planSeconds(kind: PlanKind): number | null {
  const k = keptHere();
  if (!k?.listSeconds) return null;
  // Each step is a search over fewer upgrades than the list weighed.
  const searches = kind === 'path' ? PATH_STEPS - 1 : (PATH_STEPS - 2) * TREE_WIDTH;
  return Math.max(5, k.listSeconds * PLAN_SHARE * searches);
}

/** Weigh a path or a tree from the kept answer, on workers of its own. False if it could not start. */
function startPlanning(kind: PlanKind, onDone: () => void): boolean {
  const k = keptHere();
  if (!k || planProblem()) return false;
  const a = k.answer;
  const tree = emptyTree();
  const p: Planning = { kind, tree, progress: 0, startedAt: performance.now(), climbs: 0, done: false, failed: null };
  planning = p;
  const pool = openPool((why) => {
    p.failed = why;
    p.done = true;
    notifySoon();
    onDone();
  });
  if (!pool) return false;
  const plan: ListPlan = { start: a.start, rows: a.rows, points: a.points, income: a.income!, climbMinutes: a.climbMinutes };
  const start = k.save.chars[k.save.classId!].points;
  const gen = searchTree(k.save, start, plan, { width: kind === 'path' ? 1 : TREE_WIDTH, goal: k.config.goal, scale: MEDITATION_SCALE.deep, cache: k.cache }, tree);
  const step = (next: IteratorResult<SearchStep, TreeResult>) => {
    if (planning !== p || p.done) return;
    if (next.done) {
      pool.stop();
      k[kind] = next.value;
      k.early[kind] = false;
      p.progress = 1;
      p.done = true;
      notifySoon();
      onDone();
      return;
    }
    const { wants, progress } = next.value;
    const on = next.value.save ?? k.save;
    const parts = wants.map(() => null as Tally | null);
    pool.run(
      jobsOf(
        wants.map((w) => ({ ...w, towerId: a.towerId })),
        on,
      ),
      (key, tally, finished, count) => {
        const i = Number(key);
        parts[i] = parts[i] ? merge(parts[i]!, tally) : tally;
        p.climbs += tally.climbs;
        p.progress = progress[0] + ((progress[1] - progress[0]) * finished) / count;
        notifySoon();
      },
      () => step(gen.next(parts as Tally[])),
    );
  };
  step(gen.next([]));
  return true;
}

/** Stop weighing the path or tree and keep the steps found so far. */
function wakePlanning(): void {
  const p = planning;
  const k = keptHere();
  if (!p || p.done) return;
  working?.stop();
  p.done = true;
  p.tree.growing = null;
  if (k && p.tree.branches.length) {
    k[p.kind] = finishTree(p.tree, p.tree.span);
    k.early[p.kind] = true;
  }
}

/** The branch being followed: the tree's, if the player chose one there, otherwise the path. */
export function followed(k: Kept): { tree: TreeResult; branch: number; kind: PlanKind } | null {
  if (k.follow) {
    const t = k[k.follow.kind];
    if (t?.branches[k.follow.branch]) return { tree: t, branch: k.follow.branch, kind: k.follow.kind };
  }
  return k.path?.branches.length ? { tree: k.path, branch: 0, kind: 'path' } : null;
}

/** Where the climber is on the path they follow: its steps, and how far they are along them. */
export interface OnPath extends PathProgress {
  tree: TreeResult;
  branch: number;
  kind: PlanKind;
  steps: TreeNode[];
}

/** Where the climber is on the path they follow, if there is one for this climber. */
export function onPath(): OnPath | null {
  const k = keptHere();
  const f = k && followed(k);
  if (!k || !f) return null;
  const ids = stepsOf(f.tree, f.branch);
  const on = pathDone(f.tree, ids, k.save, hero(game));
  // A path walked to its end is done, not left: what is bought after it is no step astray.
  return { ...f, ...on, steps: ids.map((i) => f.tree.nodes[i]), off: on.off && on.done < ids.length };
}

/** The next upgrade on the path followed, for the Upgrades window to mark; none when it is done or left. */
export function nextOnPath(): Upgrade | null {
  const p = onPath();
  if (!p || p.off) return null;
  return p.left.find((up) => up) ?? null;
}

/* ---- the kept answer ---- */

/** What has been bought since the kept answer was found, and whether the points moved (`changedSince`). */
export function sinceKept(k: Kept): { bought: string[]; points: boolean } {
  return changedSince(k.then, hero(game));
}

// Each climber's answer waits for it, but progress that starts over takes the climber the answer was for with it.
whenClimberChanges((startedOver) => {
  if (startedOver) kept = null;
});

/** The kept answer, if it is this climber's. */
export function keptHere(): Kept | null {
  return kept && kept.classId === game.save.classId ? kept : null;
}

/* ---- what the meditation screen's buttons do ---- */

/** The mark in `Character.firsts` that a climber has meditated once. */
export const MEDITATED = 'meditated';

/**
 * Whether the gate should point at meditation (ux T10: players bought before meditating, or never found it): until
 * the climber has meditated once, or just back from time away, while two or more things wait to be bought.
 */
export function meditationInvites(choresWaiting: number): boolean {
  if (!game.save.classId || choresWaiting < 2) return false;
  return !hero(game).firsts?.includes(MEDITATED) || !!ui.away;
}

/**
 * Whether sitting down has to wait for the gate: an attempt on the final boss is not walked away from for it, and
 * a climb that has just ended (the fall, the victory banner) is at the gate in a moment anyway.
 */
export function meditationWaits(): boolean {
  const run = game.run;
  return !!run && run.phase !== 'gate' && (isAttempt(run) || run.phase === 'dead' || run.phase === 'victory');
}

/**
 * Meditate from the Upgrades window: close it and sit down (a frame apart, as `riseInto`), ending a climb underway.
 * Where that has to wait for the gate (`meditationWaits`), ask for it there, or take that back (R2 ux T5: a refusal
 * in a corner toast read as a dead button).
 */
export function meditateFromUpgrades(): void {
  if (meditationWaits()) {
    act(() => void (ui.meditateNext = !ui.meditateNext));
    return;
  }
  closeUpgrades();
  atFrameEnd(openMeditation);
}

// Meditation asked for mid-climb opens when the climb is back at the gate, over the Upgrades window too; never over
// the final boss's scenes, and not at an attempt's end (it waits for the next gate of a climb).
whenBackAtGate(() => {
  if (!ui.meditateNext || ui.faceoff || ui.bloodMoon || ui.ending || !game.run || game.run.phase !== 'gate') return;
  ui.meditateNext = false;
  atFrameEnd(() => {
    closeUpgrades();
    openMeditation();
  });
});

/**
 * Whether a kept answer is too old to open on (R2 ux T16a: a list 13 minutes old, for another tower, came up
 * before the goals): weighed in another tower, or three or more things bought since. It stays one tap away.
 */
function stale(k: Kept): boolean {
  return k.then.towerId !== hero(game).towerId || sinceKept(k).bought.length >= 3;
}

/**
 * Sit down to meditate: the screen opens on the kept answer if there is one, otherwise on the goals. Meditating is
 * the one thing that stops the climbs (the owner's call): a climb underway ends where it stands, as a retreat, and
 * the next sets off when the climber rises.
 */
export function openMeditation(): void {
  act(() => {
    if (!game.run) return;
    // An attempt on the final boss, or a climb just ended: it opens at the next gate.
    if (meditationWaits()) {
      ui.meditateNext = true;
      toast('You will meditate at the next gate.', 'good');
      return;
    }
    // Mid-climb the climber walks back to the gate first (the floor reward is paid, the climb is recorded).
    if (game.run.phase !== 'gate') doRetreat();
    if (game.run.phase !== 'gate') return;
    ui.meditateNext = false;
    const last = ui.meditation;
    const k = keptHere();
    // Noted on the climber, so the gate stops pointing at it (ux T10: `meditationInvites`).
    const c = hero(game);
    if (!c.firsts?.includes(MEDITATED)) c.firsts = [...(c.firsts ?? []), MEDITATED];
    ui.meditation = { screen: k && !stale(k) ? 'kept' : 'config', goal: last?.goal ?? k?.config.goal ?? 'depth', sort: last?.sort ?? 'value', show: 'all', view: 'path', pick: null, armed: null };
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

/** Close the eyes: meditate for a goal, on the climber as they are; then, if asked, weigh a path or tree on the answer. */
export function beginMeditation(goal: Goal, then: PlanKind = 'path'): void {
  act(() => {
    const u = ui.meditation;
    if (!u) return;
    u.goal = goal;
    u.screen = 'run';
    u.show = 'all';
    u.view = 'path';
    u.pick = null;
    u.armed = null;
    const ok = startMeditation({ goal }, () => {
      act(() => {
        if (ui.meditation) ui.meditation.screen = 'done';
      });
      if (!meditation?.result) return;
      // The path is part of the answer (the owner's pick, 2026-12-16: the answer opens on it): it is weighed at once,
      // while the screen is still showing the search, and the screen waits for it only if it catches up first.
      if (!planProblem() && ui.meditation) startPlanning('path', () => notifySoon());
      // Asked from the tree: weigh it again on the fresh answer.
      if (then === 'tree') showMeditationView('tree');
    });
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

/** Open the eyes now and keep the best so far; while a path or tree is weighed, keep the steps found so far. */
export function wakeMeditation(): void {
  act(() => {
    const u = ui.meditation;
    if (planning && !planning.done) {
      wakePlanning();
      // Woken while the search was still being shown: the screen goes straight to the answer.
      if (meditation) meditation.hurried = true;
      if (u) u.screen = meditation?.result ? 'done' : 'kept';
      return;
    }
    wakeEarly();
    if (u) u.screen = 'done';
  });
}

/**
 * Show the answer as the list, the path or the tree. A path or tree not yet
 * weighed is weighed now (the climb waits on), if the answer still fits the
 * climber; one weighed already is shown as it is.
 */
export function showMeditationView(view: PlanKind): void {
  act(() => {
    const u = ui.meditation;
    if (!u) return;
    u.view = view;
    u.pick = null;
    u.armed = null;
    const k = keptHere();
    if (!k || k[view] || (view === 'path' && k.follow) || planProblem()) return;
    // The answer's own path is still being weighed: the tree waits for it (one pool of workers at a time).
    if (planning && !planning.done) wakePlanning();
    const back = u.screen;
    u.screen = 'run';
    const ok = startPlanning(view, () =>
      act(() => {
        if (ui.meditation) ui.meditation.screen = back;
      }),
    );
    if (!ok) u.screen = back;
  });
}

/** Weigh again from here: a fresh meditation for the same goal, then the same view once it is done. */
export function planAgain(): void {
  const u = ui.meditation;
  if (!u) return;
  beginMeditation(u.goal, u.view);
}

/** Pick a step on the tree to see it said in full, or put it away. */
export function pickTreeNode(node: number | null): void {
  act(() => {
    if (ui.meditation) ui.meditation.pick = node;
  });
}

/** Follow a branch of the tree: its steps become the path the Upgrades window marks. */
export function followBranch(branch: number): void {
  act(() => {
    const k = keptHere();
    if (!k?.tree) return;
    k.follow = { kind: 'tree', branch };
    if (ui.meditation) {
      ui.meditation.view = 'path';
      ui.meditation.pick = null;
    }
  });
}

/** Get up and go back to the gate; the short rest before the next climb starts afresh. The answer is kept. */
export function riseFromMeditation(): void {
  act(() => {
    stopMeditation();
    ui.meditation = null;
    ui.tip = null;
    touchGate(game);
  });
}

/**
 * Place the points as the meditation found them, as the player asked (points move freely, so it can be undone),
 * without getting up: the path ticks its step and the Character page shows them when it is next opened.
 */
export function placeMeditationPoints(): void {
  const points = (meditation?.result ?? keptHere()?.answer)?.points;
  if (!points) return;
  act(() => {
    if (ui.meditation) ui.meditation.armed = null;
    if (!applyBuild(game, { points: { ...points.points } })) toast('The points could not be placed.');
  });
}

/* ---- buying from the answer (the owner's call, 2026-12-16: a press buys; nothing is bought without one) ---- */

/** Whether an upgrade can be bought from the answer now: what the climber holds pays all of it. */
export function canBuy(up: Upgrade): boolean {
  return purchaseProblem(game, up) === null;
}

/**
 * Buy an upgrade from the answer, on the player's press, by the game's own rule (`purchase`: all of it, trainings
 * included, or nothing). An alteration takes two presses, as on the Skills page: the first arms it under `key` (the
 * row says what it will do and that it is for good), the second buys.
 */
export function buyFromMeditation(up: Upgrade, key: string): void {
  act(() => {
    const u = ui.meditation;
    if (!u) return;
    if (up.kind === 'alter' && u.armed !== key) {
      u.armed = key;
      return;
    }
    u.armed = null;
    const why = purchase(game, up);
    if (why) toast(why);
  });
}

/** Put away the alteration armed on the answer. */
export function disarmMeditation(): void {
  if (ui.meditation?.armed) act(() => void (ui.meditation && (ui.meditation.armed = null)));
}

/** A step of the path followed, from the first still to do: what it costs with the steps before it bought, and whether it is ready. */
export interface StepPlan {
  /** Its price once every step before it is bought and paid; null for the point move, which is free, and for a step had already. */
  cost: Cost | null;
  /** It, and every step before it, can be paid now, in order, from what the climber holds. */
  ready: boolean;
}

/**
 * The steps of the path from the first not yet done, each with the price of what is left of it (`PathProgress.left`)
 * after the steps before it (a training is dearer after another) and whether what the climber holds pays for all of
 * them up to it, in order: played on a copy of the save by the game's own buying. Nothing is ready off the path, nor
 * is a step had already.
 */
export function stepPlans(on: OnPath): StepPlan[] {
  const copy: Game = { save: JSON.parse(JSON.stringify({ ...game.save, climbs: [] })) as Save, run: null };
  let ready = !on.off;
  return on.left.slice(on.done).map((up, k) => {
    if (on.had[on.done + k]) return { cost: null, ready: false };
    if (!up) return { cost: null, ready };
    if (up.kind === 'rank' && !nextRank(hero(copy), up.line)) {
      ready = false;
      return { cost: null, ready };
    }
    const cost = costOf(up, hero(copy));
    // Past the first step that cannot be paid, the rest are priced as if it had been (imagined bought, unpaid).
    if (ready && purchase(copy, up) !== null) ready = false;
    if (!ready) imagine(copy.save, up);
    return { cost, ready };
  });
}

/** The key the "buy every ready step" button is armed under. */
export const ALL_READY = 'all-ready';

/**
 * Buy every step of the path that is ready, in the path's order, on one press: the order each was weighed in, so
 * the steps after stay true. With an alteration among them it takes a second press, as buying it alone does.
 */
export function buyReadySteps(): void {
  act(() => {
    const u = ui.meditation;
    const on = onPath();
    if (!u || !on) return;
    const plans = stepPlans(on);
    const ready = on.steps.flatMap((n, i) => (plans[i - on.done]?.ready ? [{ points: n.points, up: on.left[i] }] : []));
    if (ready.some(({ up }) => up?.kind === 'alter') && u.armed !== ALL_READY) {
      u.armed = ALL_READY;
      return;
    }
    u.armed = null;
    for (const { up, points } of ready) {
      if (!up) {
        if (points) applyBuild(game, { points: { ...points } });
        continue;
      }
      const why = purchase(game, up);
      if (why) {
        toast(why);
        return;
      }
    }
  });
}

/**
 * Rise, then open what `then` opens at the end of the frame the rising is drawn in, never in the same task:
 * meditation's screen leaving and the Upgrades window arriving in one style pass left Chrome drawing nothing but
 * the stage's navy (the main screen kept its old `content-visibility: hidden`, whatever its class said; room-bugs
 * T6, reproduced with Show and fixed by this).
 */
function riseInto(then: () => void): void {
  riseFromMeditation();
  atFrameEnd(then);
}

/** Get up and open the Upgrades window where an upgrade is bought (`upgradeHome`): the Character page for a level, the piece's page for gear, the skill for a skill or an alteration of it. */
export function showUpgrade(up: Upgrade): void {
  const home = upgradeHome(up, hero(game).classId);
  riseInto(() => {
    openUpgrades(home.page);
    act(() => {
      const u = ui.upgrades;
      if (!u) return;
      if (home.skill) u.skill = home.skill;
      if (home.piece) u.gear = home.piece;
      if (home.perk) u.perk = home.perk;
      // Marked on its page (`PathMark`) until something is bought or the page changes (playtest Blood Moon round 2:
      // Show opened the Plate page and nothing on it said which line).
      u.mark = { up, page: u.page, key: buildKey(hero(game), game.run?.towerId ?? hero(game).towerId) };
    });
  });
}


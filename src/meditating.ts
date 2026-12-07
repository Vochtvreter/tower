/**
 * Runs a meditation (game/optimize.ts) on its own pool of forecast workers, logs every
 * batch for the meditation screen to replay, keeps the last answer, and holds that
 * screen's actions.
 */

import ForecastWorker from './forecast.worker?worker';
import type { ForecastJob, ForecastReply } from './forecast.worker';
import { FORECAST_BATCH, merge, summarize } from './game/forecast';
import type { Forecast, Tally } from './game/forecast';
import { MEDITATION_SCALE, goalScore, rowsSoFar, searchBudget, searchPoints, searchUpgrades, tryKey } from './game/optimize';
import type { Goal, PlanResult, Points, SearchResult, SearchStep, UpgradeRow, Why } from './game/optimize';
import { WEIGH_ALL, applyBuild, changedSince, costOf, hero, holdings, outOfReach, touchGate, upgradesOf, waitFor } from './game/sim';
import type { Income, Upgrade, WeighChoices } from './game/sim';
import type { Build, Character, Piece, Save } from './game/types';
import { GEAR_LINES } from './game/data';
import { act, game, notifySoon, openUpgrades, ui } from './store';

/**
 * Runs a meditation on web workers of its own, the same as the forecasts',
 * and keeps what the meditation screen shows: every build tried (points, and
 * an upgrade imagined bought) and how its climbs ended, single climbs for the
 * ghosts to act out, and the answer. The search is `searchUpgrades` when any
 * upgrade is to be weighed, `searchPoints` when only the points are. The last
 * answer is kept for the page's life (`kept`), with the climber as it was, so
 * reopening meditation can show it and what has been bought since. It is
 * free; stopping it costs nothing.
 */

export type Depth = 'brief' | 'deep' | 'long';

export interface MeditationConfig {
  /** What for: the deepest climbs, or the most experience or gold a minute. */
  goal: Goal;
  towerId: string;
  depth: Depth;
  /** What to weigh. */
  weigh: WeighChoices;
}

/** A build the meditation has played, with its climbs so far. */
export interface Tried {
  key: string;
  points: Points;
  /** The upgrade imagined bought, if any. */
  up: Upgrade | null;
  /** Why it was first played. */
  why: Why;
  /** Its climbs on the search's own dice. */
  tally: Tally | null;
  /** Its climbs on fresh dice, once it is a finalist. */
  fresh: Tally | null;
}

/** What a meditation found. */
export interface Answer {
  /** The upgrades weighed, the most worth first (none when only the points were weighed). */
  rows: UpgradeRow[];
  /** Upgrades a climb here never pays for, with what they need. */
  out: PlanResult['out'];
  /** The points answer, when the points were weighed. */
  points: SearchResult | null;
  /** The climber as they are. */
  start: Forecast;
  tried: number;
  /** Climbs imagined. */
  climbs: number;
  /** Woken before the deciding climbs. */
  early: boolean;
}

export interface Meditation {
  config: MeditationConfig;
  /** The build it started from: the climber's own points. */
  start: Build;
  startKey: string;
  budget: number;
  /** 0 to 1. */
  progress: number;
  /** Climbs played so far. */
  climbs: number;
  /** When it started (performance.now()). */
  startedAt: number;
  builds: Map<string, Tried>;
  /** Every batch of climbs as it came in, in order: the screen replays these at a pace the eye can follow. */
  log: { key: string; points: Points; up: Upgrade | null; why: Why; fresh: boolean; tally: Tally }[];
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

/** The least time the screen takes to show a meditation, by depth: a quick search is replayed at this pace. */
export const SHOW_SECONDS: Record<Depth, number> = { brief: 10, deep: 20, long: 40 };

/** Add a batch of climbs to what is known of a build. */
export function addClimbs(builds: Map<string, Tried>, e: { key: string; points: Points; up?: Upgrade | null; why: Why; fresh: boolean; tally: Tally }): void {
  let t = builds.get(e.key);
  if (!t) {
    t = { key: e.key, points: e.points, up: e.up ?? null, why: e.why, tally: null, fresh: null };
    builds.set(e.key, t);
  }
  if (e.fresh) t.fresh = t.fresh ? merge(t.fresh, e.tally) : e.tally;
  else t.tally = t.tally ? merge(t.tally, e.tally) : e.tally;
}

function record(m: Meditation, w: SearchStep['wants'][number], tally: Tally) {
  const key = tryKey(w.points, w.upgrade);
  const up = w.upgrade ?? null;
  addClimbs(m.builds, { key, points: w.points, up, why: w.why, fresh: w.fresh, tally });
  m.climbs += tally.climbs;
  m.log.push({ key, points: w.points, up, why: w.why, fresh: w.fresh, tally });
}

/** The best build so far for the goal by its climbs: the deciding ones once there are any. Points alone (no upgrade) when `pointsOnly`. */
export function bestSoFar(builds: Map<string, Tried>, goal: Goal = 'depth', pointsOnly = false): Tried | null {
  let best: Tried | null = null;
  let bestDepth = -Infinity;
  const all = [...builds.values()].filter((t) => !pointsOnly || !t.up);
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

/** Minutes until an upgrade can be paid, for this save and these choices, at a climb's income. */
function waitsFor(save: Save, weigh: WeighChoices) {
  const c = save.chars[save.classId!];
  const have = holdings(save, weigh);
  return {
    waitOf: (up: Upgrade, income: Income) => waitFor(costOf(up, c), have, income),
    needOf: (up: Upgrade, income: Income) => outOfReach(costOf(up, c), have, income),
  };
}

/** Whether a meditation with these choices weighs anything but the points. */
export function weighsUpgrades(weigh: WeighChoices): boolean {
  return weigh.weigh.level || weigh.weigh.gear || weigh.weigh.skills || weigh.weigh.reforge;
}

/** Keep an answer for after rising. */
function keep(m: Meditation, answer: Answer) {
  kept = { answer, config: m.config, at: Date.now(), then: JSON.parse(JSON.stringify(hero(game))), classId: game.save.classId! };
}

/** Start meditating on the climber's build as it is now. False if it could not start. */
function startMeditation(config: MeditationConfig, onDone: () => void): boolean {
  stopMeditation();
  const c = hero(game);
  const start: Build = { points: { ...c.points } };
  const save = JSON.parse(JSON.stringify({ ...game.save, climbs: [] })) as Save;
  const budget = searchBudget(game);
  const scale = MEDITATION_SCALE[config.depth];
  const { waitOf, needOf } = waitsFor(save, config.weigh);
  const ups = weighsUpgrades(config.weigh) ? upgradesOf(save, config.weigh) : [];
  const points = config.weigh.weigh.points && budget > 0;
  const plan = ups.length ? searchUpgrades(budget, start.points, ups, { scale, goal: config.goal, points, waitOf, needOf }) : null;
  const pointsOnly = ups.length ? null : searchPoints(budget, start.points, { scale, goal: config.goal });
  const search = (plan ?? pointsOnly)! as Generator<SearchStep, PlanResult | SearchResult, Tally[]>;
  const m: Meditation = {
    config,
    start,
    startKey: tryKey(start.points),
    budget,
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
  const answerOf = (r: PlanResult | SearchResult): Answer =>
    'rows' in r ? { rows: r.rows, out: r.out, points: r.points, start: r.start, tried: r.tried, climbs: m.climbs, early: false } : { rows: [], out: [], points: r, start: r.start, tried: r.tried, climbs: m.climbs, early: false };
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

  const runStep = (step: SearchStep) => {
    const parts = step.wants.map(() => null as Tally | null);
    const jobs: ForecastJob[] = [];
    // Jobs go out one want at a time, so the screen can follow one build at a time.
    step.wants.forEach((w, i) => {
      for (let from = w.from; from < w.from + w.climbs; from += FORECAST_BATCH) {
        const climbs = Math.min(FORECAST_BATCH, w.from + w.climbs - from);
        jobs.push({ key: `${i}`, save, towerId: config.towerId, build: { points: w.points }, upgrade: w.upgrade ?? null, from, climbs });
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
        record(m, step.wants[i], e.data.tally);
        finished++;
        m.progress = step.progress[0] + ((step.progress[1] - step.progress[0]) * finished) / count;
        notifySoon();
        if (finished === count) {
          const next = search.next(parts as Tally[]);
          if (next.done) finish(next.value);
          else runStep(next.value);
        } else feed(worker);
      };
      feed(worker);
    }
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
  const first = search.next([]);
  if (first.done) finish(first.value);
  else runStep(first.value);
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
  if (!start?.tally) {
    m.failed = 'Woken before anything was weighed.';
    return;
  }
  const save = JSON.parse(JSON.stringify(game.save)) as Save;
  const { waitOf } = waitsFor(save, m.config.weigh);
  const tried = [...m.builds.values()].filter((t) => t.up && t.tally).map((t) => ({ up: t.up!, tally: t.tally! }));
  const rows = rowsSoFar(start.tally, tried, m.config.goal, waitOf);
  let points: SearchResult | null = null;
  if (m.config.weigh.weigh.points || !weighsUpgrades(m.config.weigh)) {
    const best = bestSoFar(m.builds, m.config.goal, true);
    if (best?.tally) {
      const b = best.fresh ?? best.tally;
      const s = (best.fresh && start.fresh) || start.tally;
      points = { points: best.points, best: summarize(b), start: summarize(s), better: best.key !== m.startKey, tried: m.builds.size };
    }
  }
  m.result = { rows, out: [], points, start: summarize(start.tally), tried: m.builds.size, climbs: m.climbs, early: true };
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

/** The choices a new meditation starts with: everything weighed. */
export function defaultWeigh(): WeighChoices {
  return { ...WEIGH_ALL, weigh: { ...WEIGH_ALL.weigh } };
}

/** Sit down to meditate: the screen opens on the kept answer if there is one, otherwise on its choices; auto-climb waits. */
export function openMeditation(): void {
  act(() => {
    if (!game.run || game.run.phase !== 'gate') return;
    const last = ui.meditation;
    const k = keptHere();
    ui.meditation = {
      screen: k ? 'kept' : 'config',
      goal: last?.goal ?? k?.config.goal ?? 'depth',
      towerId: game.run.towerId,
      depth: last?.depth ?? k?.config.depth ?? 'deep',
      weigh: last?.weigh ?? k?.config.weigh ?? defaultWeigh(),
      more: false,
    };
    ui.tip = null;
  });
}

/** Change what to meditate on. */
export function chooseMeditation(change: Partial<Omit<MeditationConfig, 'weigh'>>): void {
  act(() => {
    if (ui.meditation) Object.assign(ui.meditation, change);
  });
}

/** Change what is weighed: a kind on or off, the lines or skills allowed, what to keep. */
export function chooseWeigh(change: (w: WeighChoices) => void): void {
  act(() => {
    if (ui.meditation) change(ui.meditation.weigh);
  });
}

/** Open or fold the "More choices" column. */
export function showMoreChoices(open: boolean): void {
  act(() => {
    if (ui.meditation) ui.meditation.more = open;
  });
}

/** Show the choices again, or put them away. */
export function showMeditationChoices(open: boolean): void {
  act(() => {
    if (ui.meditation) ui.meditation.screen = open ? 'config' : meditation?.result ? 'done' : keptHere() ? 'kept' : 'idle';
  });
}

/** Close the eyes: start meditating on the choices made. */
export function beginMeditation(): void {
  act(() => {
    const u = ui.meditation;
    if (!u) return;
    u.screen = 'run';
    const ok = startMeditation({ goal: u.goal, towerId: u.towerId, depth: u.depth, weigh: JSON.parse(JSON.stringify(u.weigh)) }, () =>
      act(() => {
        if (ui.meditation) ui.meditation.screen = 'done';
      }),
    );
    if (!ok) u.screen = 'idle';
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
    const piece: Piece = up.kind === 'reforge' ? up.piece : (GEAR_LINES[hero(game).classId].find((l) => l.id === up.line)?.piece ?? 'weapon');
    openUpgrades('gear');
    act(() => {
      if (ui.upgrades) ui.upgrades.gear = piece;
    });
  }
}


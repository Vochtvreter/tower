/**
 * Runs a meditation (game/optimize.ts) on its own pool of forecast workers, logs every
 * batch for the meditation screen to replay, and holds that screen's actions.
 */

import ForecastWorker from './forecast.worker?worker';
import type { ForecastJob, ForecastReply } from './forecast.worker';
import { FORECAST_BATCH, merge, summarize } from './game/forecast';
import type { Tally } from './game/forecast';
import { MEDITATION_SCALE, gearChoices, goalScore, meditate, searchBudget } from './game/optimize';
import type { Gear, Goal, MeditationMode, Points, SearchResult, SearchStep, Why } from './game/optimize';
import { hero, touchGate } from './game/sim';
import type { Build, Save } from './game/types';
import { SLOTS, STAT_IDS } from './game/types';
import { act, game, notifySoon, openPlanner, ui } from './store';

/**
 * Runs a meditation (`meditate` in src/game/optimize.ts) on web workers of
 * its own, the same as the forecasts', and keeps what the meditation screen
 * shows: every build tried and how its climbs ended, the build looked at
 * last and why, single climbs for the ghosts to act out, and the answer.
 * It is free; stopping it costs nothing.
 */

export type Depth = 'brief' | 'deep' | 'long';

export interface MeditationConfig {
  mode: MeditationMode;
  /** What for: the deepest climbs, or the most experience or gold a minute. */
  goal: Goal;
  towerId: string;
  depth: Depth;
}

/** A build the meditation has played, with its climbs so far. */
export interface Tried {
  key: string;
  points: Points;
  gear: Gear;
  /** Why it was first played. */
  why: Why;
  /** Its climbs on the search's own dice. */
  tally: Tally | null;
  /** Its climbs on fresh dice, once it is a finalist. */
  fresh: Tally | null;
}

export interface Meditation {
  config: MeditationConfig;
  /** The build it started from: the climber's, with what is on order to be worn. */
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
  log: { key: string; points: Points; gear: Gear; why: Why; fresh: boolean; tally: Tally }[];
  /** Set once it is done (or woken early). */
  result: (SearchResult & { early: boolean }) | null;
  /** Set if it stopped without an answer. */
  failed: string | null;
  /** The player asked for the answer now: the screen stops replaying and shows it. */
  hurried: boolean;
}

const keyOf = (p: Points, g: Gear) => `${STAT_IDS.map((s) => p[s]).join(',')}|${SLOTS.map((s) => g[s]?.id ?? '-').join(',')}`;

/** The meditation under way or just finished, if any. */
export let meditation: Meditation | null = null;
let stopWorkers: (() => void) | null = null;

/** Workers to spread the climbs over: one core is left for the page. The climb is paused while meditating. */
function poolSize(): number {
  const cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 2;
  return Math.max(1, Math.min(6, cores - 1));
}

/** The least time the screen takes to show a meditation, by depth: a quick search is replayed at this pace. */
export const SHOW_SECONDS: Record<Depth, number> = { brief: 10, deep: 20, long: 40 };

/** Add a batch of climbs to what is known of a build. */
export function addClimbs(builds: Map<string, Tried>, e: { key: string; points: Points; gear: Gear; why: Why; fresh: boolean; tally: Tally }): void {
  let t = builds.get(e.key);
  if (!t) {
    t = { key: e.key, points: e.points, gear: e.gear, why: e.why, tally: null, fresh: null };
    builds.set(e.key, t);
  }
  if (e.fresh) t.fresh = t.fresh ? merge(t.fresh, e.tally) : e.tally;
  else t.tally = t.tally ? merge(t.tally, e.tally) : e.tally;
}

function record(m: Meditation, w: SearchStep['wants'][number], tally: Tally) {
  const key = keyOf(w.points, w.gear);
  addClimbs(m.builds, { key, points: w.points, gear: w.gear, why: w.why, fresh: w.fresh, tally });
  m.climbs += tally.climbs;
  m.log.push({ key, points: w.points, gear: w.gear, why: w.why, fresh: w.fresh, tally });
}

/** The best build so far for the goal by its climbs: the deciding ones once there are any. */
export function bestSoFar(builds: Map<string, Tried>, goal: Goal = 'depth'): Tried | null {
  let best: Tried | null = null;
  let bestDepth = -Infinity;
  const finals = [...builds.values()].filter((t) => t.fresh && t.fresh.climbs > 0);
  const pool = finals.length ? finals : [...builds.values()].filter((t) => t.tally && t.tally.climbs >= 10);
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

/** Start meditating on the climber's build as it is now. False if it could not start. */
function startMeditation(config: MeditationConfig, onDone: () => void): boolean {
  stopMeditation();
  const c = hero(game);
  const start: Build = { points: { ...c.points }, skills: [...c.skills], equipment: { ...c.equipment } };
  const save = JSON.parse(JSON.stringify(game.save)) as Save;
  const budget = searchBudget(game);
  const search = meditate(config.mode, budget, { points: start.points, gear: start.equipment }, gearChoices(save, start.equipment), { scale: MEDITATION_SCALE[config.depth], goal: config.goal });
  const m: Meditation = {
    config,
    start,
    startKey: keyOf(start.points, start.equipment),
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
        jobs.push({ key: `${i}`, save, towerId: config.towerId, build: { ...start, points: w.points, equipment: { ...start.equipment, ...w.gear } }, from, climbs });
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
          if (next.done) {
            stopWorkers?.();
            m.result = { ...next.value, early: false };
            m.progress = 1;
            notifySoon();
            onDone();
          } else runStep(next.value);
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
  if (first.done) {
    m.result = { ...first.value, early: false };
    onDone();
  } else runStep(first.value);
  return true;
}

/** Stop now and keep the best build found so far, judged on the climbs played. */
export function wakeEarly(): void {
  const m = meditation;
  if (!m) return;
  m.hurried = true;
  if (m.result) return;
  stopWorkers?.();
  const best = bestSoFar(m.builds);
  const start = m.builds.get(m.startKey);
  if (!best || !best.tally || !start?.tally) {
    m.failed = 'Woken before anything was weighed.';
    return;
  }
  const b = best.fresh ?? best.tally;
  const s = (best.fresh && start.fresh) || start.tally;
  m.result = {
    points: best.points,
    gear: best.gear,
    best: summarize(b),
    start: summarize(s),
    better: best.key !== m.startKey,
    tried: m.builds.size,
    early: true,
  };
  m.progress = Math.max(m.progress, 0);
}

/** Stop the meditation, keeping nothing. */
export function stopMeditation(): void {
  stopWorkers?.();
  meditation = null;
}

/** The build a result suggests, as worn items. */
export function resultGear(m: Meditation): Gear {
  return m.result ? { ...m.start.equipment, ...m.result.gear } : m.start.equipment;
}

/* ---- what the meditation screen's buttons do ---- */

/** Sit down to meditate: the screen opens on its choices, and auto-climb waits. */
export function openMeditation(): void {
  act(() => {
    if (!game.run || game.run.phase !== 'gate') return;
    const last = ui.meditation;
    ui.meditation = { screen: 'config', mode: last?.mode ?? 'points', goal: last?.goal ?? 'depth', towerId: game.run.towerId, depth: last?.depth ?? 'deep' };
    ui.tip = null;
  });
}

/** Change what to meditate on. */
export function chooseMeditation(change: Partial<MeditationConfig>): void {
  act(() => {
    if (ui.meditation) Object.assign(ui.meditation, change);
  });
}

/** Show the choices again, or put them away. */
export function showMeditationChoices(open: boolean): void {
  act(() => {
    if (ui.meditation) ui.meditation.screen = open ? 'config' : meditation?.result ? 'done' : 'idle';
  });
}

/** Close the eyes: start meditating on the choices made. */
export function beginMeditation(): void {
  act(() => {
    const u = ui.meditation;
    if (!u) return;
    u.screen = 'run';
    const ok = startMeditation({ mode: u.mode, goal: u.goal, towerId: u.towerId, depth: u.depth }, () => act(() => {
      if (ui.meditation) ui.meditation.screen = meditation?.result ? 'done' : 'idle';
    }));
    if (!ok) u.screen = 'idle';
  });
}

/** Open the eyes now and keep the best so far. */
export function wakeMeditation(): void {
  act(() => {
    wakeEarly();
    if (ui.meditation) ui.meditation.screen = meditation?.result ? 'done' : 'idle';
  });
}

/** Get up and go back to the gate; the countdown to the next climb starts afresh. */
export function riseFromMeditation(): void {
  act(() => {
    stopMeditation();
    ui.meditation = null;
    touchGate(game);
  });
}

/** Put what the meditation found into the planner, next to the climber's own build. */
export function openMeditationInPlanner(): void {
  const m = meditation;
  if (!m?.result) return;
  const gear = resultGear(m);
  riseFromMeditation();
  openPlanner();
  act(() => {
    if (!ui.planner) return;
    ui.planner.points = { ...m.result!.points };
    for (const slot of SLOTS) {
      const item = gear[slot];
      if (item) ui.planner.items[slot] = item.id;
    }
  });
}

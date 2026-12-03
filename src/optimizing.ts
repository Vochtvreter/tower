import ForecastWorker from './forecast.worker?worker';
import type { ForecastJob, ForecastReply } from './forecast.worker';
import { POINT_SEARCH_COST } from './game/data';
import { FORECAST_BATCH, buildKey, merge } from './game/forecast';
import type { Tally } from './game/forecast';
import { payForPointSearch, pointSearchProblem, searchBudget, searchPoints } from './game/optimize';
import type { Points, SearchResult, SearchStep } from './game/optimize';
import { hero } from './game/sim';
import type { Build, Save } from './game/types';
import { act, game, notify, notifySoon, toast } from './store';
import { averageEnd } from './ui/ForecastView';

/**
 * Runs the point search (`src/game/optimize.ts`) for the build planner. The
 * search's climbs are played on a few web workers of their own, beside the
 * one that keeps the forecasts going, so the climb on screen keeps its frame
 * rate. Gold is only taken once the answer is in: stopping it, or a change to
 * what it searches for, costs nothing.
 */

export interface PointSearchState {
  /** How far along it is, 0 to 1. */
  progress: number;
  /** Splits tried so far. */
  tried: number;
}

/** What the planner shows of the last search that finished. */
export interface PointSearchAnswer extends SearchResult {
  /** The skills, items, level and tower it was for; points left out. */
  key: string;
}

/** The search that is running, if any. */
export let searching: PointSearchState | null = null;
/** The last search that finished and was paid for. Forgotten once the planner moves on. */
export let answer: PointSearchAnswer | null = null;

/** What a search is for, leaving out the points it shares out. */
export function searchKey(build: Build): string {
  const none: Points = { health: 0, armor: 0, power: 0, speed: 0 };
  return buildKey(hero(game), game.run?.towerId ?? game.save.towerId, { ...build, points: none });
}

/** Workers to spread the climbs over: one core is left for the page and one is the forecasts'. */
function poolSize(): number {
  const cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 2;
  return Math.max(1, Math.min(4, cores - 2));
}

let stopRun: ((why?: string) => void) | null = null;

/** Stop the search that is running, without charging anything. */
export function stopPointSearch(why?: string) {
  stopRun?.(why);
}

/**
 * Start a search for the best split of the climber's points with a build's
 * skills and items, starting from its points. `current` says what the planner
 * holds now (null once it is closed): a search that no longer matches it stops.
 * `done` gets the answer once it is paid for.
 */
export function startPointSearch(build: Build, current: () => Build | null, done: (points: Points) => void): boolean {
  if (searching || pointSearchProblem(game)) return false;
  const key = searchKey(build);
  const save = JSON.parse(JSON.stringify(game.save)) as Save;
  const towerId = game.run?.towerId ?? game.save.towerId;
  const search = searchPoints(searchBudget(game), build.points);
  const workers: Worker[] = [];
  let stopped = false;
  answer = null;
  const state: PointSearchState = { progress: 0, tried: 0 };
  searching = state;

  const finish = () => {
    stopped = true;
    for (const w of workers) w.terminate();
    if (searching === state) searching = null;
    stopRun = null;
  };
  stopRun = (why) => {
    if (stopped) return;
    finish();
    if (why) toast(why, 'bad');
    notify();
  };

  /** Still wanted: the planner is open on the same skills, items, level and tower. */
  const level = hero(game).level;
  const wanted = () => {
    const now = current();
    const why = !now
      ? 'The point search stopped when the planner closed. Nothing was charged.'
      : hero(game).level !== level
        ? 'A new level means new points, so the point search stopped. Nothing was charged; run it again for the new points.'
        : searchKey(now) !== key
          ? "The plan's skills or items changed, so the point search stopped. Nothing was charged."
          : null;
    if (why) stopRun?.(why);
    return !why;
  };

  const deliver = (result: SearchResult) => {
    if (!wanted()) return;
    finish();
    act(() => {
      if (!payForPointSearch(game)) {
        toast(`The point search is done, but it costs ${POINT_SEARCH_COST.toLocaleString('en')} gold and you no longer have it.`, 'bad');
        return;
      }
      answer = { ...result, key };
      done(result.points);
      toast(
        result.better
          ? `Point search done: the best of ${result.tried} splits is in your plan, ${averageEnd(result.best)} on average.`
          : `Point search done: of ${result.tried} splits, none beat yours by more than luck.`,
      );
    });
  };

  // One round: every climb the search wants, in batches over the workers.
  const runStep = (step: SearchStep) => {
    const parts = step.wants.map(() => null as Tally | null);
    // Each job's key is the number of the want it belongs to.
    const jobs: ForecastJob[] = [];
    step.wants.forEach((w, i) => {
      for (let from = w.from; from < w.from + w.climbs; from += FORECAST_BATCH) {
        const climbs = Math.min(FORECAST_BATCH, w.from + w.climbs - from);
        jobs.push({ key: `${i}`, save, towerId, build: { ...build, points: w.points }, from, climbs });
      }
    });
    const count = jobs.length;
    let finished = 0;
    const feed = (w: Worker) => {
      const next = jobs.shift();
      if (next) w.postMessage(next);
    };
    for (const w of workers) {
      w.onmessage = (e: MessageEvent<ForecastReply>) => {
        if (stopped) return;
        const i = Number(e.data.key);
        const had = parts[i];
        parts[i] = had ? merge(had, e.data.tally) : e.data.tally;
        finished++;
        state.progress = step.progress[0] + ((step.progress[1] - step.progress[0]) * finished) / count;
        notifySoon();
        if (!wanted()) return;
        if (finished === count) {
          const next = search.next(parts as Tally[]);
          if (next.done) deliver(next.value);
          else {
            state.tried = next.value.tried;
            runStep(next.value);
          }
        } else feed(w);
      };
      feed(w);
    }
  };

  try {
    for (let i = 0; i < poolSize(); i++) {
      const w = new ForecastWorker();
      w.onerror = () => stopRun?.('This browser cannot run the simulations. Nothing was charged.');
      workers.push(w);
    }
  } catch {
    finish();
    toast('This browser cannot run the simulations. Nothing was charged.', 'bad');
    return false;
  }
  const first = search.next([]);
  if (first.done) deliver(first.value);
  else runStep(first.value);
  notify();
  return true;
}

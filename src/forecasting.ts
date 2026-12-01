import ForecastWorker from './forecast.worker?worker';
import type { ForecastJob, ForecastReply } from './forecast.worker';
import { FORECAST_BATCH, FORECAST_CLIMBS, buildKey, merge, summarize } from './game/forecast';
import type { Forecast, Tally } from './game/forecast';
import { hero } from './game/sim';
import type { Item, Save } from './game/types';
import { game, notify } from './store';

/**
 * Forecasts for the UI. Components ask for one while rendering. A first batch
 * of climbs is played on a background thread and the screen redraws when it
 * arrives; as long as something keeps asking, further batches refine it.
 */

interface Known {
  tally: Tally;
  value: Forecast;
}

interface Wanted {
  key: string;
  wear: Item | null;
}

const MAX_WAITING = 6;
const MAX_KEPT = 200;

const known = new Map<string, Known>();
const waiting: Wanted[] = [];
let working: string | null = null;
let worker: Worker | null = null;
let unavailable = false;

function towerId(): string {
  return game.run?.towerId ?? 'crooked';
}

function keyFor(wear: Item | null): string {
  return buildKey(hero(game), towerId(), wear);
}

function getWorker(): Worker | null {
  if (worker || unavailable) return worker;
  try {
    worker = new ForecastWorker();
    worker.onmessage = (e: MessageEvent<ForecastReply>) => {
      const { key, from, tally } = e.data;
      working = null;
      const had = known.get(key);
      // Batches arrive in order; anything else is a leftover and is dropped.
      if ((had ? had.tally.climbs : 0) === from) {
        if (!had && known.size >= MAX_KEPT) known.clear();
        const total = had ? merge(had.tally, tally) : tally;
        known.set(key, { tally: total, value: summarize(total) });
      }
      startNext();
      notify();
    };
    worker.onerror = () => {
      // Forecasts are an extra: without the worker the game simply shows none.
      unavailable = true;
      worker = null;
      working = null;
      waiting.length = 0;
      notify();
    };
  } catch {
    unavailable = true;
  }
  return worker;
}

function startNext() {
  if (working) return;
  const w = getWorker();
  if (!w) return;
  // A first look at something new comes before refining what is already shown.
  const firstNew = waiting.findIndex((x) => !known.has(x.key));
  const [next] = waiting.splice(Math.max(0, firstNew), 1);
  if (!next) return;
  const done = known.get(next.key)?.tally.climbs ?? 0;
  // The build may have changed while this waited; the result would be filed under the wrong key.
  if (done >= FORECAST_CLIMBS || keyFor(next.wear) !== next.key) {
    startNext();
    return;
  }
  working = next.key;
  const job: ForecastJob = { key: next.key, save: game.save, towerId: towerId(), wear: next.wear, from: done, climbs: FORECAST_BATCH };
  w.postMessage(job);
}

function lookup(wear: Item | null): Forecast | undefined {
  if (!game.save.classId || !game.run) return undefined;
  const key = keyFor(wear);
  const hit = known.get(key);
  if (unavailable) return hit?.value;
  if ((!hit || hit.tally.climbs < FORECAST_CLIMBS) && working !== key && !waiting.some((w) => w.key === key)) {
    // Newest first: the thing just hovered matters more than the one before it.
    waiting.unshift({ key, wear });
    if (waiting.length > MAX_WAITING) waiting.length = MAX_WAITING;
    startNext();
  }
  return hit?.value;
}

/** False when forecasts cannot run in this browser. */
export function forecastsAvailable(): boolean {
  return !unavailable;
}

/** The forecast with `item` worn in its slot, once it is known. */
export function forecastWearing(item: Item): Forecast | undefined {
  return lookup(item);
}

let shown: { save: Save; classId: string; key: string; value: Forecast } | null = null;
let before: Forecast | null = null;

export interface BuildForecast {
  /** The latest known forecast; it may be for the previous build while `updating`. */
  value?: Forecast;
  /** The forecast of the build as it was before the last change, for comparison. */
  before?: Forecast;
  updating: boolean;
}

/** The forecast for the build as it stands, and the one it replaced. */
export function forecastForBuild(): BuildForecast {
  if (!game.save.classId || !game.run) return { updating: false };
  // A new save or another class starts over: nothing earlier is comparable.
  if (shown && (shown.save !== game.save || shown.classId !== game.save.classId)) {
    shown = null;
    before = null;
  }
  const key = keyFor(null);
  const hit = lookup(null);
  if (hit && shown && shown.key === key) shown.value = hit;
  else if (hit) {
    before = shown ? shown.value : null;
    shown = { save: game.save, classId: game.save.classId, key, value: hit };
  }
  return { value: shown?.value, before: before ?? undefined, updating: !hit && !unavailable };
}

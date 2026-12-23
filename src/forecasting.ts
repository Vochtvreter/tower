/**
 * Forecasts for the UI: asks the forecast workers for climbs of the climber as they
 * are or of a planned build, keeps the answers and refines them while something on
 * screen still asks.
 */

import type { ForecastJob, ForecastReply } from './forecast.worker';
import { FORECAST_BATCH, FORECAST_CLIMBS, buildKey, coverKey, merge, summarize } from './game/forecast';
import type { Forecast, Tally } from './game/forecast';
import { hero, towerPay } from './game/sim';
import type { Build, Save } from './game/types';
import { scriptComing, startWorker } from './startWorker';
import { game, notify, notifySoon, provideForecast, saveShown, ui } from './store';

/**
 * Forecasts for the UI. Components ask for one while rendering. A first batch
 * of climbs is played on a background thread and the screen redraws when it
 * arrives; for as long as something keeps asking, further batches refine it.
 */

interface Known {
  tally: Tally;
  value: Forecast;
}

interface Wanted {
  key: string;
  build: Build | null;
  /** The place it is forecast for when that is not where the climber stands (the summit, for the final boss's card). */
  tower: string | null;
  /** Climbs to refine up to. */
  climbs: number;
  /** When it was last asked for. Things no longer on screen are dropped. */
  asked: number;
}

const MAX_KEPT = 200;
/** The page redraws a few times a second at the least while it is on screen, so anything asked for less often than this is gone. */
const STALE_MS = 1500;

const known = new Map<string, Known>();
let waiting: Wanted[] = [];
let working: Wanted | null = null;
let worker: Worker | null = null;
let unavailable = false;

function towerId(): string {
  return game.run?.towerId ?? hero(game).towerId;
}

/** The keys of the climber's own build, with and without the time its potions have left (`buildKey`). */
interface OwnKey {
  save: string;
  tower: string;
  cover: string;
  key: string;
  bare: string;
}
let ownKey: OwnKey | null = null;

/**
 * The climber's own build as keys, kept until the save, the tower or what its potions still cover changes
 * (`saveShown` holds no clocks). Asked for on every redraw; working them out means writing the whole build as text.
 */
function own(): OwnKey {
  const save = saveShown();
  const tower = towerId();
  const c = hero(game);
  const cover = coverKey(c).join();
  if (!ownKey || ownKey.save !== save || ownKey.tower !== tower || ownKey.cover !== cover) ownKey = { save, tower, cover, key: buildKey(c, tower), bare: buildKey(c, tower, null, false) };
  return ownKey;
}

function keyFor(build: Build | null, place: string | null = null): string {
  if (place) return buildKey(hero(game), place, build);
  if (build) return buildKey(hero(game), towerId(), build);
  return own().key;
}

function getWorker(): Worker | null {
  if (worker || unavailable || scriptComing()) return worker;
  try {
    worker = startWorker();
    worker.onmessage = (e: MessageEvent<ForecastReply>) => {
      const { key, from, tally } = e.data;
      const job = working;
      working = null;
      const current = job && game.save.classId && game.run && job.key === key && keyFor(job.build, job.tower) === key;
      const had = known.get(key);
      // Batches arrive in order; anything else is a leftover and is dropped.
      if (current && (had ? had.tally.climbs : 0) === from) {
        if (!had && known.size >= MAX_KEPT) known.clear();
        const total = had ? merge(had.tally, tally) : tally;
        known.set(key, { tally: total, value: summarize(total) });
      }
      startNext();
      // Batches come quickly while forecasts refine: redraw once a frame at most.
      notifySoon();
    };
    worker.onerror = () => {
      // Forecasts are an extra: without the worker the game simply shows none.
      unavailable = true;
      worker = null;
      working = null;
      waiting = [];
      notify();
    };
  } catch {
    unavailable = true;
  }
  return worker;
}

// The usage data notes the forecast a climb sets off under (store/usage.ts): the one known, never one asked for.
provideForecast(() => (game.save.classId && game.run ? known.get(keyFor(null))?.value : undefined));

function climbsDone(key: string): number {
  return known.get(key)?.tally.climbs ?? 0;
}

function startNext() {
  // The climbs of time away come first: they hold the game up (`ui.counting`), and a forecast does not.
  if (working || ui.counting) return;
  const w = getWorker();
  if (!w) return;
  const now = performance.now();
  // Keep only what is still wanted: on screen, not finished, and for the build as it is now.
  waiting = waiting.filter((x) => now - x.asked < STALE_MS && climbsDone(x.key) < x.climbs && keyFor(x.build, x.tower) === x.key);
  // The one with the fewest climbs goes next, so something new gets its first look
  // before anything else is refined, and forecasts shown side by side keep pace.
  let next: Wanted | null = null;
  for (const x of waiting) if (!next || climbsDone(x.key) < climbsDone(next.key)) next = x;
  if (!next) return;
  waiting = waiting.filter((x) => x !== next);
  working = next;
  // The climb history plays no part in a climb, and copying it to the worker for every batch would cost.
  const job: ForecastJob = { key: next.key, save: { ...game.save, climbs: [] }, towerId: next.tower ?? towerId(), build: next.build, from: climbsDone(next.key), climbs: FORECAST_BATCH };
  w.postMessage(job);
}

/**
 * The forecast for a build (null for the climber as they are), as far as it is
 * known, refining it up to `climbs` climbs in the background.
 */
export function forecastFor(build: Build | null, climbs = FORECAST_CLIMBS, tower: string | null = null): Forecast | undefined {
  if (!game.save.classId || !game.run) return undefined;
  const key = keyFor(build, tower);
  const hit = known.get(key);
  if (unavailable) return hit?.value;
  if (!hit || hit.tally.climbs < climbs) {
    const asked = performance.now();
    const queued = waiting.find((w) => w.key === key);
    if (queued) {
      queued.asked = asked;
      queued.climbs = Math.max(queued.climbs, climbs);
      startNext();
    } else if (working?.key !== key) {
      waiting.push({ key, build, tower, climbs, asked });
      startNext();
    }
  }
  return hit?.value;
}

/** False when forecasts cannot run in this browser. */
export function forecastsAvailable(): boolean {
  return !unavailable;
}

let shown: { save: Save; classId: string; tower: string; pay: string; bare: string; key: string; value: Forecast } | null = null;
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
  // A new save, another class or another tower starts over: nothing earlier is comparable
  // (a climber who travels has not become worse: docs/ui-audit.md, A2). So does the tower's pay changing: a first
  // clear makes it a tower left behind, which pays less, and a buy then read as a gold cut (round 4, Carl and Nora).
  const pay = JSON.stringify(towerPay(hero(game), towerId()));
  if (shown && (shown.save !== game.save || shown.classId !== game.save.classId || shown.tower !== towerId() || shown.pay !== pay)) {
    shown = null;
    before = null;
  }
  const { key, bare } = own();
  const hit = forecastFor(null);
  if (shown?.bare === bare) {
    // Less left of a potion is no change of the player's: the figures it was compared with stay, and new ones take
    // over once they are as sure as those shown.
    if (hit && (shown.key === key || hit.climbs >= shown.value.climbs)) Object.assign(shown, { key, value: hit });
    return { value: shown.value, before: before ?? undefined, updating: false };
  }
  if (hit) {
    before = shown ? shown.value : null;
    shown = { save: game.save, classId: game.save.classId, tower: towerId(), pay, bare, key, value: hit };
  }
  return { value: shown?.value, before: before ?? undefined, updating: !hit && !unavailable };
}

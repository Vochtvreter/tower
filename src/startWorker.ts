/**
 * Starts the workers that play forecast climbs (forecast.worker.ts), for forecasting.ts, climbPool.ts and
 * pactVision.ts, and keeps their script at hand: a page left open while a new version of the game goes live no longer
 * finds its own version's file on the site, and meditation could not start until the page was loaded again.
 */

import ForecastWorker from './forecast.worker?worker';
import scriptUrl from './forecast.worker?worker&url';

/** Where the page itself holds the script, once `keepWorker` has fetched it. */
let kept: string | null = null;

/** A new worker. Throws where the browser runs none; one whose script does not load says so through its `onerror`. */
export function startWorker(): Worker {
  return kept ? new Worker(kept) : new ForecastWorker();
}

/** Hold on to the script (the browser has it already, from the first worker). In development it is many files, each asked for by its address. */
export async function keepWorker(): Promise<void> {
  if (kept || import.meta.env.DEV) return;
  try {
    const answer = await fetch(scriptUrl);
    if (answer.ok) kept = URL.createObjectURL(await answer.blob());
  } catch {
    // Not to be had now: a worker is then asked for by its address, as the first one was.
  }
}

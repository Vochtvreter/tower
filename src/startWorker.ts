/**
 * Starts the workers that play forecast climbs (forecast.worker.ts), for forecasting.ts, climbPool.ts and
 * pactVision.ts, and keeps their script at hand: a page left open while a new version of the game goes live no longer
 * finds its own version's file on the site, and meditation could not start until the page was loaded again. Nor does a
 * tab the browser brings back (`broughtBack`).
 */

import ForecastWorker from './forecast.worker?worker';
import scriptUrl from './forecast.worker?worker&url';

/**
 * The script itself, once `keepWorker` has it. Its text and not an address made for it: a browser may drop those while
 * a page is long in the background (an iPhone ends the process that holds them), and a new one is made in no time.
 */
let kept: string | null = null;
/** How long the address of a worker's script stands, ms: until it has surely been read. */
const ADDRESS_MS = 60_000;
/** The script is on its way out of the browser's cache (`keepFirst`). */
let coming = false;

/** Whether the first worker has to wait a moment for its script. */
export const scriptComing = (): boolean => coming;

/** Whether the browser brought this page back by itself: a tab it had put to sleep, or its tabs after it was closed. */
export function broughtBack(): boolean {
  return (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'back_forward';
}

/**
 * Such a tab is the version it was, out of the browser's cache, while the site may serve a newer one by now or not be
 * in reach yet. A worker started there asks the site, and the answer that the file is gone takes the place of the
 * browser's own copy: so the script is taken out of the cache before the first one starts, or the tab had no
 * forecasts until it was loaded again.
 */
export async function keepFirst(): Promise<void> {
  coming = true;
  await keepWorker();
  coming = false;
}

/** A new worker. Throws where the browser runs none; one whose script does not load says so through its `onerror`. */
export function startWorker(): Worker {
  if (!kept) return new ForecastWorker();
  const address = URL.createObjectURL(new Blob([kept], { type: 'text/javascript' }));
  setTimeout(() => URL.revokeObjectURL(address), ADDRESS_MS);
  const worker = new Worker(address);
  // Should the browser refuse it, the next one is asked for on the site again.
  worker.addEventListener('error', () => (kept = null));
  return worker;
}

/** Hold on to the script (the browser has it already, from the first worker). In development it is many files, each asked for by its address. */
export async function keepWorker(): Promise<void> {
  if (kept || import.meta.env.DEV) return;
  try {
    // Whatever copy the browser has is the right one: the file is named by what is in it.
    const answer = await fetch(scriptUrl, { cache: 'force-cache' });
    if (answer.ok) kept = await answer.text();
  } catch {
    // Not to be had now: a worker is then asked for by its address, as the first one was.
  }
}

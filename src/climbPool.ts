/**
 * Plays climbs side by side on forecast workers of its own (forecast.worker.ts), off the page's thread: for
 * meditation's searches (meditating.ts) and the climbs of time away (counting.ts).
 */

import ForecastWorker from './forecast.worker?worker';
import type { ForecastJob, ForecastReply } from './forecast.worker';
import type { Tally } from './game/forecast';

/** A pool of forecast workers that plays a batch of jobs and says when each comes back. */
export interface ClimbPool {
  run(jobs: ForecastJob[], onReply: (key: string, tally: Tally, finished: number, count: number) => void, then: () => void): void;
  stop(): void;
}

/** Workers in a pool: one core is left for the page, whose own climb is held meanwhile. */
function poolSize(): number {
  const cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 2;
  return Math.max(1, Math.min(6, cores - 1));
}

/** Start a pool of workers. Null if this browser cannot run them; if one breaks down later the pool stops, and `fail` is told. */
export function openPool(fail: () => void): ClimbPool | null {
  const workers: Worker[] = [];
  let stopped = false;
  const pool: ClimbPool = {
    stop() {
      stopped = true;
      for (const w of workers) w.terminate();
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
        fail();
      };
      workers.push(w);
    }
  } catch {
    pool.stop();
    return null;
  }
  return pool;
}

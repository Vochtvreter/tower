/**
 * Forecast workers for tests, in the test's own thread: they play a job once the test waits (`settled`), or fail as
 * `workers.mode` says. A test puts them in place with `vi.mock('./forecast.worker?worker', () => import('./testWorkers'))`.
 */

import type { ForecastJob, ForecastReply } from './forecast.worker';
import { simulate } from './game/forecast';

/** How the workers behave, and every one made since the test last emptied the list. */
export const workers = {
  /** They play; never answer; break down on the third job; or cannot be made at all. */
  mode: 'play' as 'play' | 'silent' | 'break' | 'none',
  made: [] as TestWorker[],
  jobs: 0,
};

/** Let the workers finish what they were given (each reply brings the next job). */
export const settled = () => new Promise<void>((done) => setTimeout(done));

export default class TestWorker {
  onmessage: ((e: { data: ForecastReply }) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  ended = false;

  constructor() {
    if (workers.mode === 'none') throw new Error('no workers here');
    workers.made.push(this);
  }

  postMessage(job: ForecastJob) {
    // A copy, as the browser sends one: what the page changes afterwards does not reach the worker.
    const { key, save, towerId, build, from, climbs, upgrade } = structuredClone(job);
    const n = ++workers.jobs;
    queueMicrotask(() => {
      if (this.ended || workers.mode === 'silent') return;
      if (workers.mode === 'break' && n > 2) return this.onerror?.(new Error('broken'));
      this.onmessage?.({ data: { key, from, tally: simulate(save, { towerId, build, from, climbs, upgrade }) } });
    });
  }

  terminate() {
    this.ended = true;
  }
}

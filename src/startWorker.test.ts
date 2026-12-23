/** The forecast workers' script is kept by the page, so a page left open over a deploy can still start one. */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const asked = vi.hoisted(() => [] as string[]);
vi.mock('./forecast.worker?worker', () => ({ default: class { constructor() { asked.push('by its address'); } } }));
vi.mock('./forecast.worker?worker&url', () => ({ default: '/assets/forecast.worker-old.js' }));

const fetched = vi.fn();
beforeEach(() => {
  vi.resetModules();
  asked.length = 0;
  fetched.mockReset();
  vi.stubEnv('DEV', false);
  vi.stubGlobal('fetch', fetched);
  vi.stubGlobal('Worker', class { constructor(url: string) { asked.push(url); } });
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:kept');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it('asks for the first by its address, and once the script is kept makes every other from that', async () => {
  const { keepWorker, startWorker } = await import('./startWorker');
  startWorker();
  fetched.mockResolvedValue(new Response('self.onmessage = () => {}'));
  await keepWorker();
  startWorker();
  await keepWorker();
  expect(asked).toEqual(['by its address', 'blob:kept']);
  expect(fetched).toHaveBeenCalledTimes(1);
});

it('goes on asking by the address when the script cannot be had, or in development', async () => {
  const { keepWorker, startWorker } = await import('./startWorker');
  fetched.mockRejectedValueOnce(new Error('offline'));
  await keepWorker();
  fetched.mockResolvedValueOnce(new Response('', { status: 404 }));
  await keepWorker();
  vi.stubEnv('DEV', true);
  await keepWorker();
  startWorker();
  expect(asked).toEqual(['by its address']);
  expect(fetched).toHaveBeenCalledTimes(2);
});

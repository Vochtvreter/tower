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
  vi.stubGlobal('Worker', class extends EventTarget { constructor(url: string) { super(); asked.push(url); } });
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

it('asks the site again once the browser has refused a worker made from the kept script', async () => {
  const { keepWorker, startWorker } = await import('./startWorker');
  fetched.mockResolvedValue(new Response('self.onmessage = () => {}'));
  await keepWorker();
  startWorker().dispatchEvent(new Event('error'));
  startWorker();
  expect(asked).toEqual(['blob:kept', 'by its address']);
});

it('takes the script out of the browser\'s cache first in a tab the browser brought back', async () => {
  const { broughtBack, keepFirst, scriptComing, startWorker } = await import('./startWorker');
  const came = (type: string) => vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type }] as never);
  came('navigate');
  expect(broughtBack()).toBe(false);
  came('back_forward');
  expect(broughtBack()).toBe(true);
  fetched.mockResolvedValue(new Response('self.onmessage = () => {}'));
  const first = keepFirst();
  expect(scriptComing()).toBe(true);
  await first;
  expect(scriptComing()).toBe(false);
  startWorker();
  expect(asked).toEqual(['blob:kept']);
  expect(fetched).toHaveBeenCalledWith('/assets/forecast.worker-old.js', { cache: 'force-cache' });
});

it('lets the first worker go and ask by the address when the browser has no copy either', async () => {
  const { keepFirst, scriptComing, startWorker } = await import('./startWorker');
  fetched.mockRejectedValue(new Error('offline'));
  await keepFirst();
  expect(scriptComing()).toBe(false);
  startWorker();
  expect(asked).toEqual(['by its address']);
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

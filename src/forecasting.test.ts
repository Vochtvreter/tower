// The forecast on screen refines itself in the background, and makes way for the climbs of time away.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { forecastFor } from './forecasting';
import { FORECAST_BATCH } from './game/forecast';
import { chooseClass, enterTower, newSave } from './game/sim';
import { game, ui } from './store';
import { settled, workers } from './testWorkers';

vi.mock('./forecast.worker?worker', () => import('./testWorkers'));

describe('the forecast', () => {
  const before = { ...game };
  afterEach(() => {
    Object.assign(game, before);
    ui.counting = null;
  });

  it('refines batch by batch while it is asked for, waits while time away is counted, and goes on after', async () => {
    game.save = newSave(4);
    chooseClass(game, 'knight');
    enterTower(game);
    const ask = () => forecastFor(null, 3 * FORECAST_BATCH)?.climbs ?? 0;
    expect(ask()).toBe(0);
    expect(workers.jobs).toBe(1);
    // The count begins: the batch being played comes in, and no other is asked for.
    ui.counting = { id: 1, seconds: 3600, share: 0, waited: 0, shown: false };
    await settled();
    expect(ask()).toBe(FORECAST_BATCH);
    await settled();
    expect(ask()).toBe(FORECAST_BATCH);
    expect(workers.jobs).toBe(1);
    ui.counting = null;
    expect(ask()).toBe(FORECAST_BATCH);
    expect(workers.jobs).toBe(2);
    await settled();
    expect(ask()).toBe(2 * FORECAST_BATCH);
  });
});

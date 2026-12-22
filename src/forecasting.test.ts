// The forecast on screen refines itself in the background, and makes way for the climbs of time away.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { forecastFor, forecastForBuild } from './forecasting';
import { FORECAST_BATCH, FORECAST_CLIMBS } from './game/forecast';
import { chooseClass, drink, enterTower, hero, newSave, stock, tickPotions } from './game/sim';
import { game, notify, ui } from './store';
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

  it('takes a potion running down for the same build: new figures come in behind the ones shown, and nothing reads as a change', async () => {
    game.save = newSave(4);
    chooseClass(game, 'knight');
    enterTower(game);
    const c = hero(game);
    stock(c, 'vigor');
    drink(c, 'vigor');
    const refine = async () => {
      for (let i = 0; i <= FORECAST_CLIMBS / FORECAST_BATCH; i++) {
        notify();
        forecastForBuild();
        await settled();
      }
      return forecastForBuild();
    };
    const first = await refine();
    expect(first.value?.climbs).toBe(FORECAST_CLIMBS);
    tickPotions(c, 600);
    notify();
    const jobs = workers.jobs;
    expect(forecastForBuild()).toEqual({ value: first.value, before: undefined, updating: false });
    expect(workers.jobs).toBe(jobs + 1);
    await settled();
    expect(forecastForBuild()).toEqual({ value: first.value, before: undefined, updating: false });
    const second = await refine();
    expect(second.value).not.toBe(first.value);
    expect(second.value?.climbs).toBe(FORECAST_CLIMBS);
    expect(second.before).toBeUndefined();
    // A buy is a change, as it was.
    c.level++;
    notify();
    expect(forecastForBuild()).toEqual({ value: second.value, before: undefined, updating: true });
    await settled();
    expect(forecastForBuild().before).toBe(second.value);
  });
});

// What holds the climb and what does not: it goes on behind every tab the player may look at, and stands only for the
// class select, a meditation and the big scenes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newSave } from '../game/sim';

// What the player presses is not recorded here.
vi.mock('./usage', async (real) => ({ ...(await real<typeof import('./usage')>()), startUsageWatch: () => {}, watchUsage: () => {} }));

/** The game's page with a knight's climb under way, in a tab in the background: its loop runs on a timer there. */
async function playing() {
  vi.resetModules();
  const state = await import('./state');
  const actions = await import('./actions');
  const loop = await import('./loop');
  state.setTab('here');
  state.game.save = newSave(3);
  state.game.run = null;
  actions.pickClass('knight');
  loop.startLoop();
  actions.startClimb();
  vi.advanceTimersByTime(1000);
  return { ...state, ...actions };
}

describe('the climb and the screen', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('document', { hidden: true, title: '', addEventListener: () => {}, hasFocus: () => false });
    vi.stubGlobal('window', { addEventListener: () => {} });
    vi.stubGlobal('requestAnimationFrame', () => 0);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('goes on while the player looks at the towers, and stands still at the class select', async () => {
    const { game, ui, go } = await playing();
    const climbed = (seconds: number) => {
      const [n, t] = [game.save.runCount, game.run!.time];
      vi.advanceTimersByTime(seconds * 1000);
      return game.save.runCount > n ? Infinity : game.run!.time - t;
    };
    expect(climbed(2)).toBeGreaterThan(1.5);
    go('towers');
    expect(ui.screen).toBe('towers');
    expect(climbed(2)).toBeGreaterThan(1.5);
    go('class');
    expect(climbed(2)).toBe(0);
    go('main');
    expect(climbed(2)).toBeGreaterThan(1.5);
  });
});

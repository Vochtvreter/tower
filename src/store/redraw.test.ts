/** The page follows visible changes while the climb's clocks keep their full precision. */
import { describe, expect, it, vi } from 'vitest';
import { alchemyOf, beginClimb, chooseClass, enterTower, hero, newSave, noteReached, step } from '../game/sim';
import { game } from './state';
import { redrawFrame, saveShown } from './redraw';

describe('the visible save', () => {
  it('ignores hidden clocks but notices a find and the end of a potion', () => {
    const before = { ...game };
    vi.stubGlobal('document', { hidden: false });
    try {
      game.save = newSave(11);
      game.run = null;
      game.away = 0;
      chooseClass(game, 'knight');
      const c = hero(game);
      noteReached(game, c.towerId, 1, true);
      enterTower(game);
      beginClimb(game);
      // The clear brings the merchant at the next step: let him come before the clocks are watched.
      step(game, 1 / 60);
      const a = alchemyOf(c);
      a.active.fury = 5;
      const frame = () => {
        redrawFrame(true);
        return saveShown();
      };
      const start = frame();
      for (let i = 0; i < 50; i++) {
        step(game, 1 / 60);
        expect(frame()).toBe(start);
      }
      expect(a.active.fury).toBeCloseTo(5 - 50 / 60);
      a.finds!.due.gravedust = 0.001;
      step(game, 1 / 60);
      const found = frame();
      expect(found).not.toBe(start);
      a.active.fury = 0.001;
      const ending = frame();
      step(game, 1 / 60);
      expect(frame()).not.toBe(ending);
    } finally {
      vi.unstubAllGlobals();
      Object.assign(game, before);
    }
  });
});

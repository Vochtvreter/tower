/** The page follows visible changes while the climb's clocks keep their full precision, and is drawn again only for those. */
import { describe, expect, it, vi } from 'vitest';
import { alchemyOf, beginClimb, chooseClass, enterTower, hero, newSave, noteReached, step } from '../game/sim';
import { game } from './state';
import { OUT_OF_SIGHT, notify, redrawFrame, saveShown, useFrame, useGame } from './redraw';

/** The hooks as a component drawn once would leave them: its effect run, and each redraw it asks for counted. */
const drawn = vi.hoisted(() => ({ by: () => {} }));
vi.mock('preact/hooks', () => ({ useEffect: (fn: () => void) => void fn(), useState: () => [0, drawn.by] }));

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
      for (let i = 0; i < 200; i++) {
        step(game, 1 / 60);
        expect(frame()).toBe(start);
      }
      expect(a.active.fury).toBeCloseTo(5 - 200 / 60);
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

describe('what hides a part of the page', () => {
  it('names each cover with its element, so nothing that shares a class with one is taken for hidden (a pack stands `.behind` its first)', () => {
    for (const cover of OUT_OF_SIGHT.split(', ')) expect(cover.match(/\.[\w-]+/g)!.length, cover).toBeGreaterThan(1);
  });
});

describe('the two lanes', () => {
  /** Counts how often what `listen` registers is drawn again. */
  function counted(listen: () => void) {
    const count = { n: 0 };
    drawn.by = () => count.n++;
    listen();
    return count;
  }

  it('draws the page again as the climb changes shape and not for a blow, and a part with news only when it is new', () => {
    const before = { ...game };
    vi.stubGlobal('document', { hidden: false });
    // The clock stands still, so the safety net of a redraw every half second stays out of it.
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1e6);
    try {
      game.save = newSave(12);
      game.run = null;
      chooseClass(game, 'knight');
      enterTower(game);
      beginClimb(game);
      const run = game.run!;
      const out = { current: null };
      const page = counted(useGame);
      const part = counted(() => useFrame(out));
      const told = counted(() => useFrame(out, () => run.kills));
      notify();
      const shape = () => [run.phase, run.floor, run.room, run.enemy, run.dying, run.kills, run.gold, run.xp].join('|') + (run.enemy ? run.enemy.uid : '');
      let changes = page.n;
      let blows = 0;
      let frames = part.n;
      for (let i = 0; i < 60 * 60 && run.kills < 3 && !run.result; i++) {
        const was = shape();
        const lines = run.log.length;
        step(game, 1 / 60);
        redrawFrame(true);
        frames++;
        if (shape() !== was) changes++;
        else if (run.log.length > lines) blows++;
        expect(page.n).toBe(changes);
      }
      expect(run.kills).toBeGreaterThan(0);
      expect(blows).toBeGreaterThan(3);
      expect(part.n).toBe(frames);
      // Once as it is first asked, then once a kill.
      expect(told.n).toBe(1 + run.kills);
      // Half a second on, the page is drawn whatever the climb did.
      clock.mockReturnValue(1e6 + 500);
      redrawFrame(true);
      expect(page.n).toBe(changes + 1);
    } finally {
      clock.mockRestore();
      vi.unstubAllGlobals();
      Object.assign(game, before);
    }
  });
});

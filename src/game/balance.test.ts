import { describe, expect, it } from 'vitest';
import { autoplay } from './bot';
import { chooseClass, hero, heroStats, newGame } from './sim';
import type { ClassId } from './types';

describe('balance', () => {
  for (const classId of ['knight', 'spellwright'] as ClassId[]) {
    it(`${classId} clears the first tower in a sensible time`, () => {
      const times: number[] = [];
      for (const seed of [1, 2, 3]) {
        const g = newGame(seed * 7919);
        chooseClass(g, classId);
        const r = autoplay(g, 4 * 3600);
        const s = heroStats(hero(g));
        console.log(`${classId} seed ${seed}: cleared=${r.cleared} minutes=${(r.seconds / 60).toFixed(1)} runs=${r.runs} level=${r.level} best=${r.best} hp=${s.maxHp} armor=${s.armor} power=${s.power} speed=${s.speed} crit=${s.crit} regen=${s.regen} gold=${g.save.gold}`);
        expect(r.cleared).toBe(true);
        times.push(r.seconds / 60);
      }
      // A first clear should take real effort but not days.
      expect(Math.min(...times)).toBeGreaterThan(15);
      expect(Math.max(...times)).toBeLessThan(120);
    });
  }
});

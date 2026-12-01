import { describe, expect, it } from 'vitest';
import { autoplay, manage } from './bot';
import { dropPityLimit } from './data';
import { beginClimb, chooseClass, enterTower, hero, heroStats, newGame, step } from './sim';
import type { ClassId, Game } from './types';

const CLASSES: ClassId[] = ['knight', 'spellwright'];

function fresh(classId: ClassId, seed: number): Game {
  const g = newGame(seed);
  chooseClass(g, classId);
  enterTower(g);
  return g;
}

/** Climb once without touching the build; returns the floor reached. */
function climbOnce(g: Game): number {
  beginClimb(g);
  while (g.run!.phase !== 'gate') step(g, 0.05);
  return g.run!.result!.floor;
}

describe('pacing', () => {
  for (const classId of CLASSES) {
    it(`a ${classId} with no gear usually falls on floor 1 and never gets past floor 2`, () => {
      const floors = Array.from({ length: 30 }, (_, i) => climbOnce(fresh(classId, (i + 1) * 104729)));
      expect(Math.max(...floors)).toBeLessThanOrEqual(2);
      const onFirst = floors.filter((f) => f === 1).length / floors.length;
      expect(onFirst).toBeGreaterThanOrEqual(0.6);
    });

    it(`a ${classId} finds a first item within three climbs`, () => {
      for (let seed = 1; seed <= 10; seed++) {
        const g = fresh(classId, seed * 31337);
        for (let i = 0; i < 3 && g.save.backpack.length === 0; i++) climbOnce(g);
        expect(g.save.backpack.length).toBeGreaterThan(0);
        expect(g.save.pity).toBeLessThan(dropPityLimit(2));
      }
    });

    it(`a ${classId} climbs floor by floor and clears the tower in a few hours of play`, () => {
      const minutes: number[] = [];
      for (const seed of [1, 2, 3]) {
        const g = fresh(classId, seed * 7919);
        // Managed play should not skip the early game: note when floors 3 and 6 are first reached.
        let t = 0;
        const reached: Record<number, number> = {};
        while (t < 10 * 3600 && !g.save.towers.crooked.cleared) {
          if (g.run!.phase === 'gate') {
            manage(g);
            beginClimb(g);
          }
          step(g, 0.05);
          t += 0.05;
          const best = g.save.towers.crooked.best;
          if (reached[best] === undefined) reached[best] = g.save.runCount;
        }
        const s = heroStats(hero(g));
        console.log(`${classId} seed ${seed}: cleared=${g.save.towers.crooked.cleared} minutes=${(t / 60).toFixed(0)} runs=${g.save.runCount} level=${hero(g).level} floor3@run${reached[3]} floor6@run${reached[6]} hp=${s.maxHp} armor=${s.armor} power=${s.power}`);
        expect(g.save.towers.crooked.cleared).toBe(true);
        expect(reached[3]).toBeGreaterThanOrEqual(3);
        expect(reached[6]).toBeGreaterThanOrEqual(8);
        expect(reached[6]).toBeLessThanOrEqual(40);
        minutes.push(t / 60);
      }
      expect(Math.min(...minutes)).toBeGreaterThan(90);
      expect(Math.max(...minutes)).toBeLessThan(420);
    });
  }

  it('the autoplay helper still finishes a game', () => {
    const g = fresh('knight', 5);
    const r = autoplay(g, 10 * 3600);
    expect(r.cleared).toBe(true);
    expect(r.runs).toBeGreaterThan(30);
  });
});

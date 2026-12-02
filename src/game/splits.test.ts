import { describe, expect, it } from 'vitest';
import { TOWER_ORDER } from './data';
import { CLASS_IDS, checkpointFloors, dumpSplits, journeySeed, playJourney, progressionChecks, sweepSplits } from './progression';

/**
 * Each stat has its own job, so at every checkpoint of every tower, spreading
 * the points must beat putting them all in one stat. The full sweep of every
 * split, and whether the choice matters enough, is `npm run balance`.
 */
describe('point splits', () => {
  for (const classId of CLASS_IDS) {
    it(`no single stat does every job for the ${classId}`, () => {
      const journey = playJourney(classId, journeySeed(0));
      const expected = TOWER_ORDER.flatMap((t) => checkpointFloors(t).map((f) => `${t} F${f}`));
      expect(journey.checkpoints.map((cp) => `${cp.towerId} F${cp.floor}`)).toEqual(expected);
      const sweeps = journey.checkpoints.map((cp) => sweepSplits(cp, 15, [[1, 1, 1, 1], ...dumpSplits()]));
      const broken = progressionChecks([journey], sweeps, [classId]).filter((f) => f.topic === 'build' && f.level === 'fail');
      expect(broken.map((f) => f.text)).toEqual([]);
    }, 120_000);
  }
});

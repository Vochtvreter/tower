import { describe, expect, it } from 'vitest';
import { TOWER_ORDER } from './data';
import { CLASS_IDS, checkpointFloors, dumpSplits, journeySeed, playJourney, progressionChecks, sweepSplits } from './progression';

/**
 * Each stat has its own job. A stat point is a small share of its stat, so
 * putting every point in one stat can be the best lean for one place (a tower
 * rule, a boss); what must not happen is the same stat winning that way at
 * most checkpoints of a class. The full sweep of every split, and whether the
 * choice matters enough, is `npm run balance`.
 */
describe('point splits', () => {
  for (const classId of CLASS_IDS) {
    it(`no single stat does every job for the ${classId}`, () => {
      const journey = playJourney(classId, journeySeed(0));
      const expected = TOWER_ORDER.flatMap((t) => checkpointFloors(t).map((f) => `${t} F${f}`));
      expect(journey.checkpoints.map((cp) => `${cp.towerId} F${cp.floor}`)).toEqual(expected);
      // 30 climbs a split, as `npm run balance` plays: at 15 a forecast is off by half a room in the later
      // towers, which is more than the rule's own margin, and a dump won or lost a checkpoint on luck.
      const sweeps = journey.checkpoints.map((cp) => sweepSplits(cp, 30, [[1, 1, 1, 1], ...dumpSplits()]));
      const broken = progressionChecks([journey], sweeps, [classId]).filter((f) => f.topic === 'build' && f.level === 'fail');
      expect(broken.map((f) => f.text)).toEqual([]);
    }, 240_000);
  }
});

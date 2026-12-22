import { describe, expect, it } from 'vitest';
import { SET_ONE_ORDER } from './data';
import { CLASS_IDS, checkpointFloors, dumpSplits, journeySeed, playJourney, progressionChecks, sweepSplits } from './progression';
import type { Split } from './progression';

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
      const expected = SET_ONE_ORDER.flatMap((t) => checkpointFloors(t).map((f) => `${t} F${f}`));
      expect(journey.checkpoints.map((cp) => `${cp.towerId} F${cp.floor}`)).toEqual(expected);
      // 30 climbs a split, as `npm run balance` plays: at 15 a forecast is off by half a room in the later
      // towers, which is more than the rule's own margin, and a dump won or lost a checkpoint on luck.
      // On two seeds: one seed's seven checkpoints put the same dump ahead at 2 to 4 of them from one build of
      // the game to the next, either side of the line, with nothing about the stats changed.
      const splits = [[1, 1, 1, 1] as Split, ...dumpSplits()];
      const sweeps = journey.checkpoints.map((cp) => sweepSplits(cp, 30, splits));
      const dumps = playJourney(classId, journeySeed(1)).checkpoints.map((cp) => sweepSplits(cp, 30, splits));
      const broken = progressionChecks([journey], sweeps, [classId], [], { dumps }).filter((f) => f.topic === 'build' && f.level === 'fail');
      expect(broken.map((f) => f.text)).toEqual([]);
    }, 480_000);
  }
});

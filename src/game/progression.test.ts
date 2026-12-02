import { describe, expect, it } from 'vitest';
import { botGaps } from './bot';
import { TOWER_ORDER } from './data';
import type { Journey, Sweep, TowerLeg } from './progression';
import {
  CLASS_IDS,
  RULES,
  dumpSplits,
  journeySeed,
  nearestSplit,
  playJourney,
  progressionChecks,
  progressionReport,
  quantile,
  quarterSplits,
  splitName,
  splitPoints,
  sweepSplits,
} from './progression';
import type { ClassId } from './types';

/** A made-up tower leg: `shares` is the share of the climb spent on each floor. */
function leg(towerId: string, minutes: number, shares: number[], cleared = true): TowerLeg {
  const reached: TowerLeg['reached'] = {};
  let at = 0;
  shares.forEach((s, i) => {
    reached[i + 1] = { run: i + 1, minutes: at * minutes, level: i + 1 };
    at += s;
  });
  return { towerId, cleared, minutes, runs: 40, level: 20, stats: { health: 1, armor: 1, power: 1, speed: 1 }, reached, steps: shares };
}

const smooth = Array(12).fill(1 / 12);
/** Journeys for every class, every tower, on a few seeds, that pass every rule unless changed. */
function fine(minutes: Partial<Record<ClassId, number>> = {}): Journey[] {
  return CLASS_IDS.flatMap((classId) =>
    [1, 2, 3, 4].map((n) => ({ classId, seed: n, checkpoints: [], legs: TOWER_ORDER.map((t) => leg(t, (minutes[classId] ?? 100) * (1 + n / 50), smooth)) })),
  );
}

function sweep(depths: Record<string, number>): Sweep {
  const rows = Object.entries(depths).map(([split, depth]) => ({ split, depth, error: 0.1, clears: 0 }));
  return { classId: 'knight', seed: 1, towerId: 'crooked', floor: 8, level: 10, climbs: 30, rooms: 23, rows, bot: { ...rows[0], points: { health: 1, armor: 1, power: 1, speed: 1 }, nearest: '1111' } };
}

const fails = (journeys: Journey[], sweeps: Sweep[] = []) => progressionChecks(journeys, sweeps).filter((f) => f.level === 'fail');

describe('split helpers', () => {
  it('lists the 35 splits in quarters, each once', () => {
    const all = quarterSplits();
    expect(all).toHaveLength(35);
    expect(new Set(all.map(splitName)).size).toBe(35);
    for (const s of all) expect(s.reduce((a, b) => a + b)).toBe(4);
    for (const d of dumpSplits()) expect(all.map(splitName)).toContain(splitName(d));
  });

  it('shares out exactly the points there are', () => {
    for (const total of [0, 1, 7, 36, 101]) {
      for (const s of quarterSplits()) {
        const p = splitPoints(total, s);
        expect(p.health + p.armor + p.power + p.speed).toBe(total);
      }
    }
    expect(splitPoints(40, [1, 1, 1, 1])).toEqual({ health: 10, armor: 10, power: 10, speed: 10 });
    expect(splitPoints(40, [3, 1, 0, 0])).toEqual({ health: 30, armor: 10, power: 0, speed: 0 });
  });

  it('finds the split nearest to a set of points', () => {
    expect(splitName(nearestSplit({ health: 10, armor: 10, power: 10, speed: 10 }))).toBe('1111');
    expect(splitName(nearestSplit({ health: 29, armor: 11, power: 0, speed: 1 }))).toBe('3100');
  });

  it('takes quantiles', () => {
    expect(quantile([3, 1, 2], 0.5)).toBe(2);
    expect(quantile([0, 10], 0.1)).toBeCloseTo(1);
  });
});

describe('the checks catch what they are for', () => {
  it('passes a smooth, even climb', () => {
    expect(fails(fine())).toEqual([]);
  });

  it('fails a seed that cannot clear', () => {
    const js = fine();
    js[0].legs[0] = leg(TOWER_ORDER[0], 720, smooth, false);
    js[0].legs.length = 1;
    expect(fails(js).map((f) => f.topic)).toContain('clear');
  });

  it('fails a wall: one floor eating half the climb on a typical seed', () => {
    const js = fine();
    const wall = [...Array(11).fill(0.5 / 11), 0.5];
    for (const j of js.filter((j) => j.classId === CLASS_IDS[0])) j.legs[0] = leg(TOWER_ORDER[0], 100, wall);
    const found = fails(js).filter((f) => f.topic === 'wall');
    expect(found).toHaveLength(1);
    expect(found[0].classId).toBe(CLASS_IDS[0]);
  });

  it('fails a class that takes far longer than another', () => {
    if (CLASS_IDS.length < 2) return;
    const found = fails(fine({ [CLASS_IDS[1]]: 100 * (RULES.parityFail + 0.2) })).filter((f) => f.topic === 'parity');
    expect(found.length).toBe(TOWER_ORDER.length);
    expect(found[0].classId).toBe(CLASS_IDS[1]);
  });

  it('fails a build where one stat dumped beats spreading the points', () => {
    expect(fails(fine(), [sweep({ '1111': 14, '4000': 14.1, '0400': 10, '0040': 12, '0004': 11 })])).toEqual([]);
    const found = fails(fine(), [sweep({ '1111': 14, '4000': 13, '0400': 10, '0040': 15, '0004': 11 })]);
    expect(found.map((f) => f.topic)).toEqual(['build']);
    expect(found[0].text).toContain('power');
  });
});

describe('progression', () => {
  it('the balance bot knows every class', () => {
    for (const classId of CLASS_IDS) expect(botGaps(classId), classId).toEqual([]);
  });

  // The full picture (more seeds, every split) is `npm run balance`; this keeps the rules held on a few seeds.
  // Fewer than five makes "a typical seed" one or two lucky climbs.
  it('every class climbs every tower on several seeds with no rule broken', () => {
    const journeys = CLASS_IDS.flatMap((classId) => [0, 1, 2, 3, 4].map((n) => playJourney(classId, journeySeed(n))));
    const findings = progressionChecks(journeys);
    const broken = findings.filter((f) => f.level === 'fail');
    if (broken.length) console.log(progressionReport(journeys, [], findings));
    expect(broken.map((f) => f.text)).toEqual([]);
    for (const j of journeys) expect(j.legs.map((l) => l.towerId)).toEqual(TOWER_ORDER);
  }, 120_000);
});

describe('split sweeps', () => {
  it('share out the points the climber has spent, so the bot is compared like for like', () => {
    const journey = playJourney(CLASS_IDS[0], journeySeed(0), [TOWER_ORDER[0]]);
    const cp = journey.checkpoints[0];
    const save = JSON.parse(cp.save);
    const c = save.chars[save.classId];
    // Spent exactly evenly, with a few levels' points still waiting to be spent at the gate.
    c.points = { health: 6, armor: 6, power: 6, speed: 6 };
    c.level = 1 + 6 + 3;
    const sweep = sweepSplits({ ...cp, save: JSON.stringify(save) }, 4, [[1, 1, 1, 1]]);
    expect(sweep.bot.nearest).toBe('1111');
    expect(sweep.rows[0].depth).toBe(sweep.bot.depth);
  });
});

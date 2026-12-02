import { describe, expect, it } from 'vitest';
import { botGaps } from './bot';
import { SKILL_ROWS, TOWER_ORDER } from './data';
import type { Journey, SkillSweep, Sweep, TowerLeg } from './progression';
import {
  CLASS_IDS,
  RULES,
  dumpSplits,
  journeySeed,
  nearestSplit,
  playJourney,
  progressionChecks,
  progressionReport,
  skillCandidates,
  quantile,
  quarterSplits,
  splitName,
  splitPoints,
  powerShares,
  sweepSkills,
  sweepSplits,
} from './progression';
import type { PowerSweep } from './progression';
import { RARITIES } from './types';
import type { ClassId } from './types';

/** A made-up tower leg: `shares` is the share of the climb spent on each floor. */
function leg(towerId: string, minutes: number, shares: number[], cleared = true): TowerLeg {
  const reached: TowerLeg['reached'] = {};
  let at = 0;
  shares.forEach((s, i) => {
    // The first climb gets three floors up; after that a floor a climb.
    reached[i + 1] = { run: Math.max(1, i - 1), minutes: at * minutes, level: i + 1 };
    at += s;
  });
  return {
    towerId, cleared, minutes, runs: 40, level: 20, stats: { health: 1, armor: 1, power: 1, speed: 1 }, reached, steps: shares,
    levelStart: 1, quiet: 8, dry: Math.max(...shares) * minutes, gold: { start: 0, earned: 1000, spent: 500, end: 500 },
  };
}

const smooth = Array(12).fill(1 / 12);
/** Journeys for every class, every tower, on a few seeds, that pass every rule unless changed. */
function fine(minutes: Partial<Record<ClassId, number>> = {}): Journey[] {
  return CLASS_IDS.flatMap((classId) =>
    // Tower n takes 1.5 times as long as the one before, inside the pacing targets.
    [1, 2, 3, 4].map((n) => ({ classId, seed: n, checkpoints: [], entries: [], legs: TOWER_ORDER.map((t, i) => leg(t, (minutes[classId] ?? 120) * 1.5 ** i * (1 + n / 50), smooth)) })),
  );
}

function sweep(depths: Record<string, number>): Sweep {
  const rows = Object.entries(depths).map(([split, depth]) => ({ split, depth, error: 0.1, clears: 0 }));
  return { classId: 'knight', seed: 1, towerId: 'crooked', floor: 8, level: 10, climbs: 30, rooms: 23, rows, bot: { ...rows[0], points: { health: 3, armor: 3, power: 3, speed: 3 }, nearest: '1111' } };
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
    const found = fails(fine({ [CLASS_IDS[1]]: 120 * (RULES.parityFail + 0.2) })).filter((f) => f.topic === 'parity');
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
  // The first two towers, which these rules were set on. Towers III to V break the wall rule on main's own
  // tuning (ISSUES.md, "Late towers can still go in lumps"); balance.test.ts pins them with wider limits.
  it('every class climbs the first two towers on several seeds with no rule broken', () => {
    const towers = TOWER_ORDER.slice(0, 2);
    const journeys = CLASS_IDS.flatMap((classId) => [0, 1, 2, 3, 4].map((n) => playJourney(classId, journeySeed(n), towers)));
    const findings = progressionChecks(journeys);
    const broken = findings.filter((f) => f.level === 'fail');
    if (broken.length) console.log(progressionReport(journeys, [], findings));
    expect(broken.map((f) => f.text)).toEqual([]);
    for (const j of journeys) expect(j.legs.map((l) => l.towerId)).toEqual(towers);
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

/** A made-up skill sweep: the bot's skills forecast at 20 rooms and 100 XP/min; `swaps` gives others as [skill, out, rooms, xp/min]. */
function skillSweep(floor: number, skills: string[], swaps: [string, string, number, number][]): SkillSweep {
  return {
    classId: 'knight', seed: 1, towerId: 'crooked', floor, level: 20, climbs: 30, skills,
    base: { depth: 20, xpPerMinute: 100, error: 0.2, xpError: 3 },
    swaps: swaps.map(([skill, out, depth, xpPerMinute]) => ({ skill, out, depth, xpPerMinute })),
  };
}

describe('skill checks', () => {
  const skills = ['cleave', 'bash', 'ironwill', 'secondwind'];
  const skillFindings = (sweeps: SkillSweep[]) => progressionChecks(fine(), [], CLASS_IDS, sweeps).filter((f) => f.topic === 'skill');

  it('warn about a skill that loses on depth and XP rate at every checkpoint', () => {
    const losing = (floor: number) => skillSweep(floor, skills, [['riposte', 'ironwill', 19, 90]]);
    const found = skillFindings([losing(8), losing(12)]);
    expect(found.map((f) => f.level)).toEqual(['warn']);
    expect(found[0].text).toContain('Riposte is never worth choosing over Iron Will');
  });

  it('do not warn when it wins somewhere, trades depth for XP, or is slotted', () => {
    const lose = skillSweep(8, skills, [['riposte', 'cleave', 19, 90]]);
    expect(skillFindings([lose, skillSweep(12, skills, [['riposte', 'cleave', 20.1, 100]])])).toEqual([]);
    // Deeper but slower is a trade, not dead weight.
    expect(skillFindings([lose, skillSweep(12, skills, [['riposte', 'cleave', 21, 90]])])).toEqual([]);
    expect(skillFindings([lose, skillSweep(12, [...skills.slice(0, 3), 'riposte'], [])])).toEqual([]);
    // One checkpoint is not enough to call a skill dead.
    expect(skillFindings([lose])).toEqual([]);
  });

  it('note a swap that clearly beats the bot on both counts, and only then', () => {
    const found = skillFindings([skillSweep(8, skills, [['rend', 'cleave', 20.6, 107], ['warcry', 'bash', 20.4, 110], ['laststand', 'bash', 21, 104]])]);
    expect(found.map((f) => [f.level, f.text.includes('Rend in place of Cleave')])).toEqual([['info', true]]);
  });

  it('try the other skill of every row the climber has chosen in', () => {
    const journey = playJourney('knight', journeySeed(0), [TOWER_ORDER[0]]);
    const cp = journey.checkpoints[0];
    const c = JSON.parse(cp.save).chars.knight;
    const sw = sweepSkills(cp, 2);
    // Rows not open yet are left out.
    expect(skillCandidates('knight', 5)).not.toContain('bulwark');
    expect(skillCandidates('knight', 5)).toContain('unbroken');
    const rows = SKILL_ROWS.knight.filter((r) => r.skills.length === 2 && c.level >= r.level && r.skills.some((id) => c.skills.includes(id)));
    expect(rows.length).toBeGreaterThan(1);
    expect(sw.skills).toEqual(c.skills);
    expect(sw.swaps.map((s) => [s.out, s.skill]).sort()).toEqual(rows.map((r) => (c.skills.includes(r.skills[0]) ? r.skills : [r.skills[1], r.skills[0]])).sort());
    expect(sw.base.xpPerMinute).toBeGreaterThan(0);
  });
});

describe('pacing and gold checks', () => {
  const found = (js: Journey[], topic: string) => progressionChecks(js).filter((f) => f.topic === topic);

  it('pass a climb with something new every few minutes and gold that gets used', () => {
    expect(found(fine(), 'pace')).toEqual([]);
    expect(found(fine(), 'gold')).toEqual([]);
  });

  it('warn when nothing new happens for too long, or a floor takes too long to come', () => {
    const quiet = fine();
    for (const j of quiet.filter((j) => j.classId === CLASS_IDS[0])) j.legs[0].quiet = RULES.quietMinutes + 5;
    expect(found(quiet, 'pace').map((f) => [f.level, f.classId, f.towerId])).toEqual([['warn', CLASS_IDS[0], TOWER_ORDER[0]]]);
    const dry = fine();
    for (const j of dry.filter((j) => j.classId === CLASS_IDS[0])) j.legs[1].dry = RULES.dryMinutes + 10;
    expect(found(dry, 'pace').map((f) => f.text)).toEqual([expect.stringContaining('wait for a new floor')]);
  });

  it('warn when a later tower does not take clearly longer than the one before', () => {
    const js = fine();
    for (const j of js.filter((j) => j.classId === CLASS_IDS[0])) j.legs[1].minutes = j.legs[0].minutes;
    expect(found(js, 'pace').map((f) => f.text)).toEqual([expect.stringContaining('should take clearly longer')]);
  });

  it('warn when a tower is quicker or slower than its target', () => {
    const js = fine();
    for (const j of js.filter((j) => j.classId === CLASS_IDS[0])) j.legs[0].minutes = RULES.towerHours[0][0] * 60 * 0.5;
    expect(found(js, 'pace').map((f) => f.text)).toEqual([expect.stringContaining('Too quick')]);
    const slow = fine();
    for (const j of slow.filter((j) => j.classId === CLASS_IDS[0])) j.legs[0].minutes = RULES.towerHours[0][1] * 60 * 1.2;
    expect(found(slow, 'pace').some((f) => f.text.includes('Too slow'))).toBe(true);
  });

  it('warn when gold piles up unspent', () => {
    const js = fine();
    for (const j of js) for (const l of j.legs) l.gold = { start: 0, earned: 100000, spent: 2000, end: 98000 };
    const warns = found(js, 'gold');
    expect(warns).toHaveLength(CLASS_IDS.length);
    expect(warns[0].text).toContain('only 2% of the gold earned gets spent');
  });

  it('measure a real journey consistently', () => {
    const [leg1] = playJourney(CLASS_IDS[0], journeySeed(0), [TOWER_ORDER[0]]).legs;
    const { start, earned, spent, end } = leg1.gold;
    expect(end).toBe(start + earned - spent);
    expect(spent).toBeGreaterThanOrEqual(0);
    expect(earned).toBeGreaterThan(spent);
    // A new floor is something new, so the quiet stretches are no longer than the waits for a floor.
    expect(leg1.quiet).toBeGreaterThan(0);
    expect(leg1.quiet).toBeLessThanOrEqual(leg1.dry + 1e-9);
    expect(leg1.dry).toBeCloseTo(Math.max(...leg1.steps) * leg1.minutes, 6);
    expect(leg1.level).toBeGreaterThan(leg1.levelStart);
  });
});

describe('power and luck checks', () => {
  const power = (towerId: string, noLevels: number, noGear: number): PowerSweep => ({ classId: CLASS_IDS[0], seed: 1, towerId, now: 20, noLevels, noGear, neither: 10 });

  it('share out what a tower added between its levels and its gear', () => {
    expect(powerShares(power('crooked', 15, 15))).toEqual({ levels: 0.5, gear: 0.5 });
    expect(powerShares({ ...power('crooked', 15, 15), neither: 20 }).levels).toBeNaN();
  });

  it('warn when one system carries a tower, and only then', () => {
    const found = (p: PowerSweep[]) => progressionChecks(fine(), [], CLASS_IDS, [], { power: p }).filter((f) => f.topic === 'power');
    expect(found([power('crooked', 14, 15)])).toEqual([]);
    const warned = found([power('crooked', 12, 18)]);
    expect(warned.map((f) => [f.classId, f.towerId])).toEqual([[CLASS_IDS[0], 'crooked']]);
    expect(warned[0].text).toContain('its levels carry 80%');
  });

  it('fail a tower a climber without lucky finds cannot clear, and warn when it is much slower', () => {
    const lucky = fine();
    const found = (capped: Journey[]) => progressionChecks(lucky, [], CLASS_IDS, [], { capped }).filter((f) => f.topic === 'rarity');
    const same = fine();
    expect(found(same)).toEqual([]);
    const slow = fine();
    for (const j of slow.filter((j) => j.classId === CLASS_IDS[0])) j.legs[1].minutes *= RULES.rareSlack + 0.3;
    expect(found(slow).map((f) => f.level)).toEqual(['warn']);
    const stuck = fine();
    for (const j of stuck.filter((j) => j.classId === CLASS_IDS[0])) {
      j.legs[1].cleared = false;
      j.legs.length = 2;
    }
    expect(found(stuck).map((f) => f.level)).toContain('fail');
  });

  it('keep a capped journey from holding anything rarer than the cap', () => {
    const j = playJourney(CLASS_IDS[0], journeySeed(1), [TOWER_ORDER[0]], { rarityCap: 'uncommon' });
    expect(j.capped).toBe('uncommon');
    expect(j.legs[0].cleared).toBe(true);
    const top = RARITIES.indexOf('uncommon');
    for (const cp of [...j.checkpoints, ...j.entries]) {
      const save = JSON.parse(cp.save);
      for (const item of save.collection) expect(RARITIES.indexOf(item.rarity)).toBeLessThanOrEqual(top);
    }
    expect(j.entries.map((e) => [e.towerId, e.floor])).toEqual([[TOWER_ORDER[0], 0]]);
  });
});

import { describe, expect, it } from 'vitest';
import { botGaps } from './bot';
import { CLASS_SKILLS, GEAR_LINES, SKILLS, SKILL_MAX_RANK, SET_ONE_ORDER, classSkills } from './data';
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
  sweepBoons,
  sweepSkills,
  sweepSplits,
} from './progression';
import type { BoonSweep, PowerSweep } from './progression';
import type { ClassId, Save } from './types';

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
    towerId, cleared, minutes, farm: 0, runs: 40, level: 20, stats: { health: 1, armor: 1, power: 1, speed: 1 }, reached, steps: shares,
    levelStart: 1, quiet: 8, dry: Math.max(...shares) * minutes, gold: { start: 0, earned: 1000, spent: 500, end: 500 },
  };
}

const smooth = Array(12).fill(1 / 12);
/** Journeys for every class, every tower, on a few seeds, that pass every rule unless changed. */
function fine(minutes: Partial<Record<ClassId, number>> = {}): Journey[] {
  return CLASS_IDS.flatMap((classId) =>
    // Tower n takes 1.7 times as long as the one before, inside the pacing targets.
    [1, 2, 3, 4].map((n) => ({ classId, seed: n, checkpoints: [], entries: [], legs: SET_ONE_ORDER.map((t, i) => leg(t, (minutes[classId] ?? 120) * 1.7 ** i * (1 + n / 50), smooth)) })),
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
    js[0].legs[0] = leg(SET_ONE_ORDER[0], 720, smooth, false);
    js[0].legs.length = 1;
    expect(fails(js).map((f) => f.topic)).toContain('clear');
  });

  it('fails a wall: one floor eating half the climb on a typical seed', () => {
    const js = fine();
    const wall = [...Array(11).fill(0.5 / 11), 0.5];
    for (const j of js.filter((j) => j.classId === CLASS_IDS[0])) j.legs[0] = leg(SET_ONE_ORDER[0], 100, wall);
    const found = fails(js).filter((f) => f.topic === 'wall');
    expect(found).toHaveLength(1);
    expect(found[0].classId).toBe(CLASS_IDS[0]);
  });

  it('fails a class that takes far longer than another', () => {
    if (CLASS_IDS.length < 2) return;
    const found = fails(fine({ [CLASS_IDS[1]]: 120 * (RULES.parityFail + 0.2) })).filter((f) => f.topic === 'parity');
    expect(found.length).toBe(SET_ONE_ORDER.length);
    expect(found[0].classId).toBe(CLASS_IDS[1]);
  });

  it('fails a class where one stat, with every point in it, beats spreading them at most checkpoints', () => {
    const even = { '1111': 14, '4000': 14.1, '0400': 10, '0040': 12, '0004': 11 };
    const power = { '1111': 14, '4000': 13, '0400': 10, '0040': 15, '0004': 11 };
    const armor = { '1111': 14, '4000': 13, '0400': 15, '0040': 12, '0004': 11 };
    expect(fails(fine(), [sweep(even), sweep(even), sweep(even), sweep(even)])).toEqual([]);
    // A lean that suits one place, or a different stat in each place, is the build choice working.
    expect(fails(fine(), [sweep(power), sweep(even), sweep(even), sweep(even)])).toEqual([]);
    expect(fails(fine(), [sweep(power), sweep(power), sweep(armor), sweep(armor)])).toEqual([]);
    const found = fails(fine(), [sweep(power), sweep(power), sweep(power), sweep(even)]);
    expect(found.map((f) => f.topic)).toEqual(['build']);
    expect(found[0].text).toContain('power');
  });
});

describe('wisdom and luck checks', () => {
  /** A made-up sweep: the goal a minute with none, 5, 10 and all 30 points in each boon. */
  const boons = (wisdom: number[], luck = [100, 110, 115, 90]): BoonSweep => {
    const rows = (v: number[]) => [0, 5, 10, 30].map((points, i) => ({ points, value: v[i], error: 1 }));
    return { classId: 'knight', seed: 1, towerId: 'crooked', floor: 12, level: 31, owned: 30, rows: { wisdom: rows(wisdom), luck: rows(luck) } };
  };
  const failsWith = (b: BoonSweep) => progressionChecks([], [], ['knight'], [], { boons: [b] }).filter((f) => f.level === 'fail' && f.topic === 'build');

  it('fail when every point in one beats a share of them', () => {
    expect(failsWith(boons([100, 110, 115, 90]))).toEqual([]);
    const found = failsWith(boons([100, 110, 115, 130]));
    expect(found).toHaveLength(1);
    expect(found[0].text).toContain('wisdom');
  });

  it('play none, a sixth, a third and every point in each, the rest in the best of a few shapes', () => {
    const journey = playJourney('knight', journeySeed(0), [SET_ONE_ORDER[0]]);
    const cp = journey.checkpoints[journey.checkpoints.length - 1];
    const sw = sweepBoons(cp, 6);
    for (const b of ['wisdom', 'luck'] as const) {
      expect(sw.rows[b][0].points).toBe(0);
      expect(sw.rows[b][sw.rows[b].length - 1].points).toBe(sw.owned);
      // Some wisdom earns more experience a minute than none (and some luck more gold).
      expect(Math.max(...sw.rows[b].slice(1, -1).map((r) => r.value))).toBeGreaterThan(sw.rows[b][0].value);
    }
      // It plays a journey: two seconds here, over the usual five on a busy runner.
  }, 60_000);
});

describe('progression', () => {
  it('the balance bot knows every class', () => {
    for (const classId of CLASS_IDS) expect(botGaps(classId), classId).toEqual([]);
  });

  // The full picture (more seeds, every split) is `npm run balance`; this keeps the rules held on a few seeds.
  // Fewer than five makes "a typical seed" one or two lucky climbs.
  // The first two towers, which these rules were set on. Towers III to V break the wall rule on main's own
  // tuning (ISSUES.md, "The Knight's Beacon spends 41% of its climb on one floor"); balance.test.ts pins them with wider limits.
  it('every class climbs the first two towers on several seeds with no rule broken', () => {
    const towers = SET_ONE_ORDER.slice(0, 2);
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
    const journey = playJourney(CLASS_IDS[0], journeySeed(0), [SET_ONE_ORDER[0]]);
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

/** A made-up skill sweep: the bot's skills forecast at 20 rooms and 100 XP/min; `swaps` gives what one more thing bought would forecast, as [skill, rooms, xp/min]. */
function skillSweep(floor: number, skills: string[], swaps: [string, number, number][], classId: ClassId = 'knight'): SkillSweep {
  return {
    classId, seed: 1, towerId: 'crooked', floor, level: 20, climbs: 30, skills, ranks: {},
    base: { depth: 20, xpPerMinute: 100, error: 0.2, xpError: 3 },
    swaps: swaps.map(([skill, depth, xpPerMinute]) => ({ skill, depth, xpPerMinute })),
  };
}

describe('skill checks', () => {
  const skills: string[] = [...CLASS_SKILLS.knight];
  const skillFindings = (sweeps: SkillSweep[]) => progressionChecks(fine(), [], CLASS_IDS, sweeps).filter((f) => f.topic === 'skill');
  // Gains just inside and just outside what counts as noise.
  const idleDepth = 20 + RULES.noise * 0.5;
  const idleXp = 100 * (1 + RULES.xpNoise * 0.5);
  const realDepth = 20 + RULES.noise * 2;
  const realXp = 100 * (1 + RULES.xpNoise * 2);

  it('warn about an alteration or a rank that gains nothing on depth or XP rate at every checkpoint', () => {
    const idle = (floor: number) => skillSweep(floor, skills, [['riposte', idleDepth, idleXp], ['cleave', 19, 90]]);
    const found = skillFindings([idle(8), idle(12)]);
    expect(found.map((f) => f.level)).toEqual(['warn', 'warn']);
    expect(found.map((f) => f.classId)).toEqual(['knight', 'knight']);
    const text = found.map((f) => f.text).join('\n');
    expect(text).toContain(`learning ${SKILLS.riposte.name} is never worth a skill point`);
    expect(text).toContain(`a rank in ${SKILLS.cleave.name} is never worth a skill point`);
  });

  it('do not warn when it gains somewhere, on depth or on XP rate, or was only tried once', () => {
    const idle = skillSweep(8, skills, [['riposte', idleDepth, idleXp]]);
    expect(skillFindings([idle, skillSweep(12, skills, [['riposte', realDepth, 100]])])).toEqual([]);
    // Faster levels at the same depth are a gain too.
    expect(skillFindings([idle, skillSweep(12, skills, [['riposte', 20, realXp]])])).toEqual([]);
    // Already learned at the second checkpoint: one showing is not enough to call it dead.
    expect(skillFindings([idle, skillSweep(12, [...skills, 'riposte'], [])])).toEqual([]);
    expect(skillFindings([idle])).toEqual([]);
  });

  it('judge each class by its own sweeps', () => {
    const knight = (floor: number) => skillSweep(floor, skills, [['riposte', realDepth, realXp]]);
    const wright = (floor: number) => skillSweep(floor, [...CLASS_SKILLS.spellwright], [['siphon', idleDepth, idleXp]], 'spellwright');
    const found = skillFindings([knight(8), knight(12), wright(8), wright(12)]);
    expect(found.map((f) => [f.classId, f.text.includes(SKILLS.siphon.name)])).toEqual([['spellwright', true]]);
  });

  it('are laid out in the report, a row for every skill and a column for every checkpoint', () => {
    const learned = skillSweep(12, [...skills, 'riposte'], [['cleave', realDepth, realXp]]);
    learned.ranks = { cleave: 2 };
    const report = progressionReport(fine(), [], [], [skillSweep(8, skills, [['riposte', realDepth, realXp], ['cleave', 20, 100]]), learned]);
    expect(report).toContain('## Skill points: Knight');
    const row = (label: string) => report.split('\n').find((l) => l.startsWith(`| ${label}`)) ?? '';
    // An alteration names the skill it changes, and reads "learned" where the bot has it.
    expect(row(`${SKILLS.riposte.name} (${SKILLS.ironwill.name})`)).toContain('learned');
    // A rank says which rank it would be.
    expect(row(`${SKILLS.cleave.name}, a rank`)).toContain('(to 3)');
  });

  it('try one more of everything the climber could spend a skill point on', () => {
    const journey = playJourney('knight', journeySeed(0), [SET_ONE_ORDER[0]]);
    const cp = journey.checkpoints[0];
    const c = JSON.parse(cp.save).chars.knight;
    const sw = sweepSkills(cp, 2);
    // Every skill of the class is a candidate: its five and their alterations.
    expect(skillCandidates('knight')).toEqual(classSkills('knight').map((x) => x.id));
    expect(sw.skills).toEqual(c.skills);
    expect(sw.ranks).toEqual(c.skillRanks);
    // One swap for each rank still to buy and each alteration not learned, and none for the rest.
    const open = skillCandidates('knight').filter((id) => (SKILLS[id].alters ? !c.skills.includes(id) : (c.skillRanks[id] ?? 1) < SKILL_MAX_RANK));
    expect(open.length).toBeGreaterThan(1);
    expect(sw.swaps.map((x) => x.skill)).toEqual(open);
    for (const x of sw.swaps) expect(x.depth).toBeGreaterThan(0);
    expect(sw.base.xpPerMinute).toBeGreaterThan(0);
  });

  it('leave out a skill at its top rank and an alteration already learned', () => {
    const journey = playJourney('knight', journeySeed(0), [SET_ONE_ORDER[0]]);
    const cp = journey.checkpoints[0];
    const save = JSON.parse(cp.save);
    const c = save.chars.knight;
    c.skillRanks = { ...c.skillRanks, cleave: SKILL_MAX_RANK };
    c.skills = [...new Set([...c.skills, 'riposte'])];
    const tried = sweepSkills({ ...cp, save: JSON.stringify(save) }, 1).swaps.map((x) => x.skill);
    expect(tried).not.toContain('cleave');
    expect(tried).not.toContain('riposte');
    expect(tried).toContain('bash');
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
    expect(found(quiet, 'pace').map((f) => [f.level, f.classId, f.towerId])).toEqual([['warn', CLASS_IDS[0], SET_ONE_ORDER[0]]]);
    const dry = fine();
    for (const j of dry.filter((j) => j.classId === CLASS_IDS[0])) j.legs[1].dry = RULES.dryMinutes + 10;
    expect(found(dry, 'pace').map((f) => f.text)).toEqual([expect.stringContaining('wait for a new floor')]);
  });

  it('fail when a tower is left with much of the next band already bought, and warn at a long boss farm', () => {
    const ahead = fine();
    for (const j of ahead.filter((j) => j.classId === CLASS_IDS[0])) j.legs[1].ahead = RULES.aheadShare + 0.1;
    expect(found(ahead, 'pace').map((f) => [f.level, f.classId, f.towerId])).toEqual([['fail', CLASS_IDS[0], SET_ONE_ORDER[1]]]);
    const farm = fine();
    for (const j of farm.filter((j) => j.classId === CLASS_IDS[0])) j.legs[2].farm = RULES.farmMinutes + 5;
    expect(found(farm, 'pace').map((f) => f.text)).toEqual([expect.stringContaining('boss farm')]);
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
    const [leg1] = playJourney(CLASS_IDS[0], journeySeed(0), [SET_ONE_ORDER[0]]).legs;
    const { start, earned, spent, end } = leg1.gold;
    expect(end).toBe(start + earned - spent);
    expect(spent).toBeGreaterThanOrEqual(0);
    expect(earned).toBeGreaterThan(spent);
    // A new floor is something new, so the quiet stretches are no longer than the waits for a floor.
    expect(leg1.quiet).toBeGreaterThan(0);
    expect(leg1.quiet).toBeLessThanOrEqual(leg1.dry + 1e-9);
    // Floors are measured up to the clear: the boss farm after it is counted apart, and is part of the leg.
    expect(leg1.farm).toBeGreaterThan(0);
    expect(leg1.farm).toBeLessThan(leg1.minutes);
    expect(leg1.dry).toBeCloseTo(Math.max(...leg1.steps) * (leg1.minutes - leg1.farm), 6);
    expect(leg1.level).toBeGreaterThan(leg1.levelStart);
  });
});

describe('power checks', () => {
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

  it('play a journey that raises its gear with what it gathers', () => {
    const classId = CLASS_IDS[0];
    const j = playJourney(classId, journeySeed(1), [SET_ONE_ORDER[0]]);
    expect(j.legs[0].cleared).toBe(true);
    expect(j.entries.map((e) => [e.towerId, e.floor])).toEqual([[SET_ONE_ORDER[0], 0]]);
    const ranks = (save: string) => {
      const c = (JSON.parse(save) as Save).chars[classId];
      return GEAR_LINES[classId].reduce((n, l) => n + (c.ranks[l.id] ?? 0), 0);
    };
    // Nothing raised at the door; by the top floor the bot has bought ranks with the tower's materials.
    expect(ranks(j.entries[0].save)).toBe(0);
    const top = j.checkpoints[j.checkpoints.length - 1];
    expect(ranks(top.save)).toBeGreaterThan(GEAR_LINES[classId].length);
    expect(j.legs[0].gold.spent).toBeGreaterThan(0);
  });
});

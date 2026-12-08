import { describe, expect, it } from 'vitest';
import { STAT_IDS } from './types';
import type { Save } from './types';
import { SKILLS } from './data';
import { chooseClass, enterTower, newGame, skillPoints } from './sim';
import { leanPoints, optionsOf, situationsOf, tallyUses, unspendSkills, usefulnessFindings, usefulnessReport, weigh } from './usefulness';
import type { OptionRow, Weighing } from './usefulness';

function freshSave(): Save {
  const g = newGame(7919);
  chooseClass(g, 'knight');
  enterTower(g);
  return g.save;
}

/** A row as the suite would have weighed it. */
function row(key: string, share: number, extra: Partial<OptionRow> = {}): OptionRow {
  const kind = key.startsWith('point:') ? 'points' : key.startsWith('rank:') ? 'gear' : key.startsWith('tier:') ? 'tier' : 'skills';
  return { key, kind, size: 3, gain: share * 10, error: 0.1, share, shareError: 0.01, wait: 5, worth: share, positive: share > 0.02, dominatedBy: [], reasons: share > 0.02 ? ['value'] : [], ...extra };
}

function weighing(rows: OptionRow[], extra: Partial<Weighing> = {}): Weighing {
  return { classId: 'knight', seed: 1, towerId: 'crooked', floor: 0, lean: 'played', goal: 'depth', bare: false, level: 5, start: 10, climbs: 30, rows, out: [], ...extra };
}

describe('the usefulness suite', () => {
  it('leans half the fighting points into one stat and shares the rest, keeping the total', () => {
    const p = { health: 3, armor: 3, power: 3, speed: 3, wisdom: 0, luck: 0 };
    const lean = leanPoints(p, 'power');
    expect(lean.power).toBe(6);
    expect(STAT_IDS.reduce((n, s) => n + lean[s], 0)).toBe(12);
    expect(leanPoints(p, 'played')).toEqual(p);
  });

  it('offers a step of everything a climber can buy, each big enough to measure', () => {
    const save = freshSave();
    const opts = optionsOf(save, 'xp');
    const keys = opts.map((o) => o.key);
    expect(keys).toEqual(expect.arrayContaining(['point:health', 'point:wisdom', 'skill:bash', 'alter:laststand']));
    expect(keys).not.toContain('point:luck');
    // Ranks come three at a time (the dearest alteration's cost); an alteration's size is its cost.
    expect(opts.find((o) => o.key === 'skill:bash')!.size).toBe(3);
    expect(opts.find((o) => o.key === 'alter:laststand')!.size).toBe(SKILLS.laststand.cost);
    // A skill step costs the training it needs, all of it.
    expect(opts.find((o) => o.key === 'skill:bash')!.cost.trains).toBe(3);
  });

  it('weighs a skill step on the climber with it bought, not one rank', () => {
    const save = freshSave();
    const step = optionsOf(save, 'depth').find((o) => o.key === 'skill:bash')!;
    const copy = JSON.parse(JSON.stringify(save)) as Save;
    step.apply(copy);
    expect(copy.chars.knight!.skillRanks.bash).toBe(4);
  });

  it('can take a climber back to their skill points unspent', () => {
    const save = freshSave();
    const c = save.chars.knight!;
    c.trained = 5;
    c.skillRanks = { bash: 3 };
    c.skills = [...c.skills, 'warcry'];
    expect(skillPoints(c)).toBe(1);
    unspendSkills(c);
    expect(skillPoints(c)).toBe(5);
    expect(c.skills).not.toContain('warcry');
  });

  it('adds the unspent-skills situations only where skill points were spent', () => {
    const save = freshSave();
    const point = { classId: 'knight' as const, seed: 1, towerId: 'crooked', floor: 0, save: JSON.stringify(save) };
    expect(situationsOf([point], ['played'], ['depth']).map((s) => s.bare)).toEqual([false]);
    save.chars.knight!.trained = 2;
    save.chars.knight!.skillRanks = { bash: 3 };
    expect(situationsOf([{ ...point, save: JSON.stringify(save) }], ['played'], ['depth', 'xp']).map((s) => s.bare)).toEqual([false, false, true, true]);
  });

  it('calls an option useful if it has a use in any situation, and says why the others have none', () => {
    const ws = [1, 2, 3, 4].map((floor) =>
      weighing(
        [
          row('skill:bash', 0.1),
          row('skill:ironwill', 0.05, { dominatedBy: ['skill:bash'], reasons: [] }),
          row('rank:sigil', 0.001, { shareError: 0.002 }),
          row('rank:edge', floor === 4 ? 0.03 : 0.01),
          row('tier:armor', 0.05),
        ],
        { floor },
      ),
    );
    const t = Object.fromEntries(tallyUses('knight', ws.slice(0, 4)).map((x) => [x.key, x]));
    expect(t['skill:bash'].verdict).toBe('useful');
    expect(t['skill:ironwill']).toMatchObject({ verdict: 'redundant', dominator: { key: 'skill:bash', times: 4, of: 4 } });
    expect(t['rank:sigil'].verdict).toBe('inert');
    // Useful in one situation of four is useful: a rare use is still a use.
    expect(t['rank:edge']).toMatchObject({ verdict: 'useful', useful: 1 });
    expect(t['alter:rend'].verdict).toBe('unseen');
    expect(tallyUses('knight', ws.slice(0, 2)).find((x) => x.key === 'skill:ironwill')!.verdict).toBe('few');
    expect(usefulnessFindings(ws).map((f) => [f.key, f.verdict])).toEqual([
      ['skill:ironwill', 'redundant'],
      ['rank:sigil', 'inert'],
    ]);
    expect(usefulnessReport(ws)).toContain('## Findings: 2 with no use');
  });

  it('weighs a real situation: every option beside the climber, the dominated off the front', () => {
    const w = weigh({ classId: 'knight', seed: 7919, towerId: 'crooked', floor: 0, lean: 'played', goal: 'depth', bare: false, save: JSON.stringify(freshSave()) }, 8);
    expect(w.rows.length).toBeGreaterThan(5);
    for (const r of w.rows) {
      expect(Number.isFinite(r.gain) && Number.isFinite(r.worth)).toBe(true);
      if (r.dominatedBy.length) expect(r.reasons).toEqual([]);
      for (const d of r.dominatedBy) expect(w.rows.find((x) => x.key === d)!.kind).toBe(r.kind);
    }
  });
});

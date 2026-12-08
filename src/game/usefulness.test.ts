import { describe, expect, it } from 'vitest';
import { STAT_IDS } from './types';
import type { Save } from './types';
import { SKILLS } from './data';
import { chooseClass, enterTower, newGame, skillPoints } from './sim';
import { USEFUL, checksWanted, leanPoints, optionsOf, situationsOf, tallyUses, unspendSkills, usefulnessFindings, usefulnessReport, weigh } from './usefulness';
import type { OptionRow, Situation, Weighing } from './usefulness';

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
  return { classId: 'knight', seed: 1, towerId: 'crooked', floor: 0, lean: 'played', goal: 'depth', bare: false, level: 5, start: 10, climbs: 30, from: 0, rows, out: [], ...extra };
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
    const run = { weighings: ws, checks: [] };
    const t = Object.fromEntries(tallyUses('knight', run).map((x) => [x.key, x]));
    expect(t['skill:bash'].verdict).toBe('useful');
    expect(t['skill:ironwill']).toMatchObject({ verdict: 'redundant', dominator: { key: 'skill:bash', times: 4, of: 4 } });
    expect(t['rank:sigil'].verdict).toBe('inert');
    // Useful in one situation of four is useful: a rare use is still a use.
    expect(t['rank:edge']).toMatchObject({ verdict: 'useful', useful: 1 });
    expect(t['alter:rend'].verdict).toBe('unseen');
    expect(tallyUses('knight', { weighings: ws.slice(0, 2), checks: [] }).find((x) => x.key === 'skill:ironwill')!.verdict).toBe('few');
    expect(usefulnessFindings(run).map((f) => [f.key, f.verdict])).toEqual([
      ['skill:ironwill', 'redundant'],
      ['rank:sigil', 'inert'],
    ]);
    expect(usefulnessReport(run)).toContain('## Findings: 2 with no use');
    // Narrowed, only the options asked for are tallied.
    expect(tallyUses('knight', { ...run, only: ['skill:bash'] }).map((x) => x.key)).toEqual(['skill:bash']);
  });

  it('weighs a few uses again on fresh dice, and counts a use only if it held there', () => {
    const ws = [1, 2, 3, 4, 5, 6].map((floor) => weighing([row('skill:bash', 0.1), row('rank:edge', floor === 4 ? 0.03 : 0.01)], { floor }));
    // Edge has one use (floor 4), so that use is weighed again; Bash, useful everywhere, has thin uses too (6 is under thinMin).
    expect(checksWanted({ weighings: ws })).toEqual(ws.map((_, at) => ({ at, only: at === 3 ? ['skill:bash', 'rank:edge'] : ['skill:bash'] })));
    const fresh = (share: number) => [weighing([row('rank:edge', share)], { floor: 4, from: USEFUL.fresh, only: ['rank:edge'] })];
    const edge = (checks: Weighing[]) => tallyUses('knight', { weighings: ws, checks }).find((x) => x.key === 'rank:edge')!;
    expect(edge(fresh(0.03))).toMatchObject({ verdict: 'useful', useful: 1, checked: 1, luck: 0 });
    expect(edge(fresh(0.001))).toMatchObject({ verdict: 'unconfirmed', useful: 0, checked: 1, luck: 1 });
    expect(usefulnessFindings({ weighings: ws, checks: fresh(0.001) }).map((f) => [f.key, f.verdict])).toEqual([['rank:edge', 'unconfirmed']]);
    // A check of another situation says nothing about this one.
    expect(edge([weighing([row('rank:edge', 0.001)], { floor: 5, from: USEFUL.fresh })]).verdict).toBe('useful');
    // Many uses are not checked: luck alone gives about one situation in 40.
    expect(checksWanted({ weighings: Array.from({ length: 12 }, (_, floor) => weighing([row('skill:bash', 0.1)], { floor })) })).toEqual([]);
  });

  const situation: Situation = { classId: 'knight', seed: 7919, towerId: 'crooked', floor: 0, lean: 'played', goal: 'depth', bare: false, save: JSON.stringify(freshSave()) };

  it('weighs a real situation: every option beside the climber, the dominated off the front', () => {
    const w = weigh(situation, 8);
    expect(w.rows.length).toBeGreaterThan(5);
    for (const r of w.rows) {
      expect(Number.isFinite(r.gain) && Number.isFinite(r.worth)).toBe(true);
      if (r.dominatedBy.length) expect(r.reasons).toEqual([]);
      for (const d of r.dominatedBy) expect(w.rows.find((x) => x.key === d)!.kind).toBe(r.kind);
    }

    // Narrowed to a few options, each keeps the row weighing everything gave it (apart from why it is on the front).
    const only = ['skill:ironwill', 'rank:sigil', 'point:speed'];
    const narrow = weigh(situation, 8, { only });
    expect(narrow.rows.map((r) => r.key)).toEqual(w.rows.filter((r) => only.includes(r.key)).map((r) => r.key));
    for (const r of narrow.rows) {
      const full = w.rows.find((x) => x.key === r.key)!;
      // Where it gains nothing surely, its rivals are not played: it has no use either way.
      expect({ ...r, reasons: [] }).toEqual({ ...full, reasons: [], dominatedBy: r.positive ? full.dominatedBy : [] });
    }
    expect(narrow.rows.some((r) => r.positive)).toBe(true);
    // An option the climber cannot buy here: nothing is played.
    expect(weigh(situation, 8, { only: ['tier:nothing'] })).toMatchObject({ rows: [], out: [], start: 0 });

    // Fresh dice: the same options on climbs the suite never plays otherwise.
    const fresh = weigh(situation, 8, { from: USEFUL.fresh, only });
    expect(fresh.from).toBe(USEFUL.fresh);
    expect(fresh.rows.map((r) => r.gain)).not.toEqual(narrow.rows.map((r) => r.gain));
  });
});

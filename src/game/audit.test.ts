import { describe, expect, it } from 'vitest';
import { AUDIT, auditCheckpoint, auditName, auditReport, auditVerdicts, tallyAudits } from './audit';
import type { Audit, AuditRow } from './audit';
import { chooseClass, enterTower, newGame } from './sim';

/** A row as meditation would have weighed it: `share` of the climber gained, with a small error unless told. */
function row(key: string, share: number, extra: Partial<AuditRow> = {}): AuditRow {
  const kind = key === 'level' ? 'level' : key.startsWith('rank:') ? 'gear' : key.startsWith('tier:') ? 'tier' : 'skills';
  return { key, kind, gain: share * 10, error: 0.1, share, shareError: 0.01, wait: 1, worth: share, verdict: share > 0.05 ? 'better' : 'small', climbs: 20, ...extra };
}

/** An audit at a made-up checkpoint whose rows are already in meditation's order. */
function audit(rows: AuditRow[], floor = 1): Audit {
  return { classId: 'knight', seed: 1, towerId: 'crooked', floor, level: 5, goal: 'depth', start: 10, rows, out: [] };
}

describe('the meditation audit', () => {
  // Bash always first of the skills, Cleave always behind it, Edge first of the gear, Point doing nothing.
  const audits = [1, 2, 3, 4, 5].map((floor) =>
    audit([row('level', 0.2, { point: floor % 2 ? 'power' : 'health' }), row('skill:bash', 0.1), row('rank:edge', 0.04), row('skill:cleave', 0.03), row('rank:point', 0, { shareError: 0.005 })], floor),
  );

  it('tallies how often meditation put each upgrade first of its kind, and in its top', () => {
    const t = Object.fromEntries(tallyAudits(audits).map((x) => [x.key, x]));
    expect(t['skill:bash']).toMatchObject({ weighed: 5, picks: 5, top: 5, better: 5 });
    expect(t['skill:cleave']).toMatchObject({ weighed: 5, picks: 0, top: 0, small: 5, ahead: { key: 'skill:bash', times: 5, of: 5 } });
    expect(t['rank:edge'].picks).toBe(5);
    expect(t['rank:point'].ahead).toEqual({ key: 'rank:edge', times: 5, of: 5 });
    expect(t.level.points).toEqual({ power: 3, health: 2 });
  });

  it('pools the gain over every checkpoint with its error', () => {
    const t = tallyAudits(audits).find((x) => x.key === 'skill:cleave')!;
    expect(t.mean).toBeCloseTo(0.03);
    expect(t.median).toBeCloseTo(0.03);
    expect(t.error).toBeCloseTo(Math.sqrt(5 * 0.01 ** 2) / 5);
  });

  it('says what is never picked and what does nothing, and nothing about the rest', () => {
    const v = auditVerdicts('knight', audits);
    expect(v.map((x) => [x.key, x.kind])).toEqual([
      ['skill:cleave', 'outranked'],
      ['rank:point', 'idle'],
    ]);
    expect(v[0].text).toContain('Shield Bash');
  });

  it('counts a pick for any goal: an upgrade one goal wants is worth something', () => {
    const xp = audits.map((a): Audit => ({ ...a, goal: 'xp', rows: [row('skill:cleave', 0.1), row('skill:bash', 0.05)] }));
    expect(auditVerdicts('knight', [...audits, ...xp]).map((x) => x.key)).not.toContain('skill:cleave');
  });

  it('waits for enough checkpoints before saying anything', () => {
    expect(auditVerdicts('knight', audits.slice(0, AUDIT.minWeighed - 1))).toEqual([]);
  });

  it('names upgrades in words and reports every class and goal', () => {
    expect(auditName('knight', 'rank:edge')).toBe('Edge (sword)');
    expect(auditName('knight', 'skill:bash')).toBe('Shield Bash, a rank');
    expect(auditName('knight', 'alter:unbroken')).toContain('alters');
    const report = auditReport(audits);
    expect(report).toContain('Meditation audit: Knight, deeper');
    expect(report).toContain("A level's new point went to: health 2, power 3; never to armor, speed.");
  });

  it('weighs a real checkpoint as meditation does', () => {
    const g = newGame(7919);
    chooseClass(g, 'knight');
    enterTower(g);
    const a = auditCheckpoint({ classId: 'knight', seed: 7919, towerId: 'crooked', floor: 0, save: JSON.stringify(g.save) }, 'depth', 0.3);
    expect(a.rows.length).toBeGreaterThan(3);
    expect(a.rows.some((r) => r.kind === 'level' && r.point)).toBe(true);
    for (const r of a.rows) expect(Number.isFinite(r.share) && Number.isFinite(r.worth)).toBe(true);
  });
});

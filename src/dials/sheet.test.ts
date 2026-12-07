import { describe, expect, it } from 'vitest';
import { DIALS } from '../game/tuning';
import { figures } from './figures';
import { dataNotes, num, notesFrom, sections, skillNotes } from './sheet';
import type { Cell, Section } from './sheet';
import dataSrc from '../game/data.ts?raw';
import skillsSrc from '../game/skills.ts?raw';

function cellsOf(s: Section): Cell[] {
  const l = s.layout;
  if (l.kind === 'list') return l.items.map((i) => i.cell);
  if (l.kind === 'ranked') return l.rows.flatMap((r) => (r.rank ? [r.value, r.rank] : [r.value]));
  if (l.kind === 'groups') return l.groups.flatMap((g) => g.items.map((i) => i.cell));
  return l.rows.flatMap((r) => Object.values(r.cells));
}

describe('the dials page', () => {
  it('shows every dial exactly once', () => {
    const shown = sections(DIALS).flatMap(cellsOf).map((c) => c.dial.id);
    expect(shown.length).toBe(DIALS.length);
    expect(new Set(shown)).toEqual(new Set(DIALS.map((d) => d.id)));
  });

  it('lays enemies, classes and bands out as tables, one row each', () => {
    const by = Object.fromEntries(sections(DIALS).map((s) => [s.id, s.layout]));
    const enemy = by['d-enemy'];
    expect(enemy.kind).toBe('table');
    if (enemy.kind === 'table') expect(enemy.cols).toEqual(['hp', 'power', 'interval', 'xp', 'armor.flat', 'armor.depth']);
    expect(by['d-class'].kind).toBe('table');
    expect(by['d-band'].kind).toBe('table');
    expect(by['d-skillnum'].kind).toBe('ranked');
  });

  it("finds what a number is for in the comment above it, and a group's shared comment", () => {
    const notes = dataNotes(dataSrc);
    expect(notes.POINT_SHARE).toMatch(/stat point/);
    expect(notes.DROP_COMMON).toMatch(/drops its common/);
    expect(notes.DROP_RARE).toBe('See `DROP_COMMON`.');
    expect(notes.MAX_CRIT).toBeUndefined();
    expect(skillNotes(skillsSrc).frostTime).toMatch(/Frost Script/);
    expect(notesFrom('/* ---- Banner ---- */\nexport let A = 1;\n\n/** Gone. */\nfoo();\nexport let B = 2;', /^export let (\w+)/)).toEqual({});
  });

  it('trims float noise from values', () => {
    expect(num(0.043750000000000004)).toBe('0.04375');
    expect(num(3600000)).toBe('3,600,000');
  });

  it('works out every figure with a row for each column', () => {
    for (const f of figures()) {
      expect(f.rows.length, f.id).toBeGreaterThan(0);
      for (const r of f.rows) expect(r.length, f.id).toBe(f.cols.length);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { CLASSES, CLASS_IDS, GEAR_LINES, SKILLS } from '../game/data';
import { DIALS } from '../game/tuning';
import { SECTIONS, shownFigures } from './DialsPage';
import { figures } from './figures';
import { dataNotes, num, notesFrom, sections, skillNotes } from './sheet';
import type { Cell, Section } from './sheet';
import { DATA_SRC, SKILLS_SRC } from './sources';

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
    const notes = dataNotes(DATA_SRC);
    expect(notes.POINT_SHARE).toMatch(/stat point/);
    expect(notes.DROP_COMMON).toMatch(/drops its common/);
    expect(notes.DROP_TOP).toBe('See `DROP_BOTTOM`.');
    expect(notes.MAX_CRIT).toBeUndefined();
    expect(skillNotes(SKILLS_SRC).frostTime).toMatch(/Frost Script/);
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

/** Every word a section of the page shows: its title, its labels and columns, each dial's id (its tip) and note. */
function wordsOf(s: Section): string[] {
  const l = s.layout;
  const labels =
    l.kind === 'list' ? l.items.map((i) => i.label) : l.kind === 'ranked' ? l.rows.map((r) => r.label) : l.kind === 'groups' ? l.groups.flatMap((g) => [g.label, ...g.items.map((i) => i.label)]) : [...l.cols, ...l.rows.map((r) => r.label)];
  return [s.id, s.title, ...labels, ...cellsOf(s).flatMap((c) => [c.dial.id, c.note ?? ''])];
}

describe('a secret class on the dials page', () => {
  const secret = CLASS_IDS.filter((id) => CLASSES[id].joins === 'found');
  /** Everything it could be told by, by id and by name: the class, its climber, its skills, its gear and its lines. */
  const names = secret.flatMap((id) => {
    const { name, heroName, skillWord, pieces } = CLASSES[id];
    return [id, name, heroName, skillWord, ...Object.values(SKILLS).filter((s) => s.classId === id).flatMap((s) => [s.id, s.name]), ...Object.values(pieces).map((p) => p.name), ...GEAR_LINES[id].flatMap((l) => [l.id, l.name])];
  });
  const word = new RegExp(`\\b(${names.join('|')})s?\\b`, 'i');
  /** Whether a text tells of it (`custardRank` counts as two words). */
  const tells = (text: string) => word.test(text.replace(/([a-z])([A-Z])/g, '$1 $2'));

  it('is nowhere on it: no dial, label, note or figure', () => {
    const shown = [...SECTIONS.flatMap(wordsOf), ...shownFigures().flatMap((f) => [f.id, f.title, f.note, ...f.cols, ...f.rows.flat().map(String)])];
    expect(shown.filter(tells)).toEqual([]);
    // (it would show without the page's filter, so the words looked for are the right ones)
    expect(secret).toEqual(['clown']);
    expect(sections(DIALS).flatMap(wordsOf).filter(tells).length).toBeGreaterThan(100);
  });

  it('is all that is left out', () => {
    const shown = new Set(SECTIONS.flatMap(cellsOf).map((c) => c.dial));
    expect(DIALS.filter((d) => !shown.has(d) && !tells(d.id)).map((d) => d.id)).toEqual([]);
    const figs = shownFigures().map((f) => f.id);
    expect(figures().map((f) => f.id).filter((id) => !figs.includes(id))).toEqual(secret.map((id) => `f-gear-${id}`));
  });
});

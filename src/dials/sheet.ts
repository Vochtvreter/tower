/**
 * The dials page's content, worked out from the tuning dials (`DIALS` in
 * game/tuning.ts): the dials sorted into sections and laid out as tables or
 * lists, what each one is for from the comment above it in the source, and
 * the figures the dials make (level prices, each floor's enemies, gear ranks).
 * Everything is read from the dials as they are now, so a dial changed on the
 * page shows in the figures at once.
 */

import type { Dial } from '../game/tuning';
import { CLASSES, CLASS_IDS, ENEMIES, SKILLS, TOWERS } from '../game/data';

/* ------------------------------------------------------------------ */
/* Sections                                                            */
/* ------------------------------------------------------------------ */

/** A dial in a table cell or list row. */
export interface Cell {
  dial: Dial;
  /** What it is for, from the source, if it has a comment. */
  note?: string;
}

/** A row of a table: its key (part of the dial ids), a name to show, and its cells by column. */
export interface Row {
  key: string;
  label: string;
  cells: Record<string, Cell>;
}

export type Layout =
  | { kind: 'list'; items: { label: string; cell: Cell }[] }
  | { kind: 'table'; cols: string[]; rows: Row[] }
  /** Skill numbers: each number with its `...Rank` twin beside it. */
  | { kind: 'ranked'; rows: { label: string; value: Cell; rank?: Cell }[] }
  /** Rows with few columns each, and columns that differ from row to row: a small list per row. */
  | { kind: 'groups'; groups: { label: string; items: { label: string; cell: Cell }[] }[] };

export interface Section {
  id: string;
  title: string;
  family: string;
  dials: Dial[];
  layout: Layout;
}

/** Titles for the single-number families (`SCALAR_DIALS`) and the dotted prefixes; anything new shows under its own name. */
const SCALAR_TITLES: Record<string, string> = {
  levels: 'Levels and experience',
  skills: 'Training and skill ranks',
  stats: 'Stats and hits',
  enemy: 'Enemies by depth',
  rule: 'Tower rules',
  gold: 'Gold',
  gear: 'Gear, ranks and drops',
  pace: 'Pace (phase seconds)',
  rift: 'The rift and its warps',
  away: 'Time away',
};
const PREFIX_TITLES: Record<string, string> = {
  class: 'Classes: base and growth',
  curve: 'Stat curves',
  enemy: 'Monsters',
  tower: 'Towers',
  skillnum: 'Skill numbers',
  skill: 'Skills: cooldowns and costs',
  line: 'Gear lines (size at the top of the first band)',
  band: 'Gear bands',
  yield: 'Material yields (what a class gathers of each common on the way up)',
  rare: 'Rare drops (one kill in this many, and the pity)',
  tier: 'Tier scales',
};

/** Trims float noise: 0.043750000000000004 shows as 0.04375. */
export function num(v: number): string {
  if (!Number.isFinite(v)) return String(v);
  const r = +v.toPrecision(6);
  return Math.abs(r) >= 10000 ? r.toLocaleString('en-US') : String(r);
}

/** A name for a row of a table, from the game's own tables where it has one. */
function rowLabel(prefix: string, key: string): string {
  const [head, ...rest] = key.split('.');
  const named =
    prefix === 'enemy'
      ? ENEMIES[head]?.name
      : prefix === 'tower'
        ? TOWERS[head]?.name
        : prefix === 'skill'
          ? SKILLS[head]?.name
          : (CLASS_IDS as string[]).includes(head)
            ? CLASSES[head as keyof typeof CLASSES].name
            : undefined;
  return [named ?? head, ...rest].join(' ');
}

/**
 * Lays out the dials of one dotted prefix. The last part of an id is its
 * column and the rest its row (`class.knight.base.hp`: row knight.base,
 * column hp); a row that only extends another (`enemy.rat.armor`) joins it.
 * A table much wider than it is tall is turned on its side, and one whose
 * rows mostly have different columns is shown as a list per row.
 */
function layoutDotted(prefix: string, dials: Dial[], notes: Record<string, string>): Layout {
  const parts = dials.map((d) => d.id.split('.').slice(1));
  if (prefix === 'skillnum' || parts.every((p) => p.length === 1)) {
    const names = new Set(parts.map((p) => p.join('.')));
    if (prefix === 'skillnum') {
      const rows: { label: string; value: Cell; rank?: Cell }[] = [];
      dials.forEach((d, i) => {
        const name = parts[i].join('.');
        if (name.endsWith('Rank') && names.has(name.slice(0, -4))) return;
        const twin = dials.find((t) => t.id === `${d.id}Rank`);
        rows.push({ label: name, value: { dial: d, note: notes[name] }, rank: twin ? { dial: twin, note: notes[`${name}Rank`] } : undefined });
      });
      return { kind: 'ranked', rows };
    }
    return { kind: 'list', items: dials.map((d, i) => ({ label: parts[i].join('.'), cell: { dial: d } })) };
  }

  const rowKeys: string[] = [];
  const at = parts.map((p) => ({ row: p.slice(0, -1).join('.'), col: p[p.length - 1] }));
  const rowSet = new Set(at.map((a) => a.row));
  for (const a of at) {
    // enemy.rat.armor.flat joins enemy.rat as armor.flat.
    const dot = a.row.lastIndexOf('.');
    if (dot > 0 && rowSet.has(a.row.slice(0, dot))) {
      a.col = `${a.row.slice(dot + 1)}.${a.col}`;
      a.row = a.row.slice(0, dot);
    }
  }
  const rows = new Map<string, Row>();
  const cols: string[] = [];
  dials.forEach((d, i) => {
    const { row, col } = at[i];
    if (!rows.has(row)) {
      rows.set(row, { key: row, label: rowLabel(prefix, row), cells: {} });
      rowKeys.push(row);
    }
    rows.get(row)!.cells[col] = { dial: d };
    if (!cols.includes(col)) cols.push(col);
  });
  const list = rowKeys.map((k) => rows.get(k)!);
  const filled = dials.length / (list.length * cols.length);
  if (filled < 0.6) {
    return { kind: 'groups', groups: list.map((r) => ({ label: r.label, items: Object.entries(r.cells).map(([label, cell]) => ({ label, cell })) })) };
  }
  if (cols.length > 8 && cols.length > list.length * 2) {
    // On its side: one row per column, one column per row.
    return {
      kind: 'table',
      cols: list.map((r) => r.label),
      rows: cols.map((c) => ({ key: c, label: c, cells: Object.fromEntries(list.filter((r) => r.cells[c]).map((r) => [r.label, r.cells[c]])) })),
    };
  }
  return { kind: 'table', cols, rows: list };
}

/** Sorts the dials into sections: the single numbers by family, then each dotted prefix. */
export function sections(dials: Dial[], notes: Record<string, string> = {}): Section[] {
  const out: Section[] = [];
  const scalar = new Map<string, Dial[]>();
  const dotted = new Map<string, Dial[]>();
  for (const d of dials) {
    if (!d.id.includes('.')) {
      if (!scalar.has(d.family)) scalar.set(d.family, []);
      scalar.get(d.family)!.push(d);
    } else {
      const p = d.id.slice(0, d.id.indexOf('.'));
      if (!dotted.has(p)) dotted.set(p, []);
      dotted.get(p)!.push(d);
    }
  }
  for (const [family, ds] of scalar) {
    out.push({
      id: `n-${family}`,
      title: SCALAR_TITLES[family] ?? family,
      family,
      dials: ds,
      layout: { kind: 'list', items: ds.map((d) => ({ label: d.id, cell: { dial: d, note: notes[d.id] } })) },
    });
  }
  for (const [prefix, ds] of dotted) {
    out.push({ id: `d-${prefix}`, title: PREFIX_TITLES[prefix] ?? prefix, family: ds[0].family, dials: ds, layout: layoutDotted(prefix, ds, notes) });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* What the page leaves out                                            */
/* ------------------------------------------------------------------ */

const SECRET_CLASSES: string[] = CLASS_IDS.filter((id) => CLASSES[id].joins === 'found');
const SECRET_SKILLS = Object.values(SKILLS)
  .filter((s) => SECRET_CLASSES.includes(s.classId))
  .map((s) => s.id);

/**
 * Whether a dial or a figure, by its id, is a secret class's: named by the class (`class.<class>.base.health`,
 * `f-gear-<class>`), one of its skills' (`skill.<skill>.cooldown`) or a number of one, which starts with the skill's id
 * (`skillnum.<skill>`, `skillnum.<skill>Rank`). The page is public and knows no save, so it leaves these out for good
 * (docs/specs/clown.md, C1).
 */
export function isSecret(id: string): boolean {
  const parts = id.split(/[.-]/);
  if (parts.some((part) => SECRET_CLASSES.includes(part))) return true;
  if (parts[0] === 'skill') return SECRET_SKILLS.includes(parts[1]);
  return parts[0] === 'skillnum' && SECRET_SKILLS.some((skill) => parts[1].startsWith(skill) && !/^[a-z]/.test(parts[1].slice(skill.length)));
}

/* ------------------------------------------------------------------ */
/* What each number is for                                             */
/* ------------------------------------------------------------------ */

function commentText(raw: string): string {
  return raw
    .replace(/^\/\*\*?/, '')
    .replace(/\*\/$/, '')
    .split('\n')
    .map((l) => l.replace(/^\s*\*\s?/, '').trim())
    .filter(Boolean)
    .join(' ')
    .trim();
}

/**
 * The comment over each declaration in a source text. A comment is on the
 * declaration right under it; a declaration after that one (no blank line or
 * other code between) is pointed to the first if the comment names it, and
 * otherwise has no comment, as a comment usually describes its first number
 * alone. `decl` finds a declared name on a line. Section banners (`/* ---`)
 * are not comments on anything.
 */
export function notesFrom(src: string, decl: RegExp): Record<string, string> {
  const out: Record<string, string> = {};
  const lines = src.split('\n');
  let note: string | null = null;
  let first: string | null = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();
    if (t.startsWith('/*')) {
      let raw = line;
      while (!raw.includes('*/') && i + 1 < lines.length) raw += `\n${lines[++i]}`;
      const text = commentText(raw.trim());
      note = /^-{3,}/.test(text) || !text ? null : text;
      first = null;
      continue;
    }
    const m = decl.exec(line);
    if (m) {
      const name = m[1];
      if (note && !first) out[name] = note;
      else if (note && first && new RegExp(`\\b${name}\\b`).test(note)) out[name] = `See \`${first}\`.`;
      first ??= name;
      continue;
    }
    note = null;
    first = null;
  }
  return out;
}

/** Comments on the single-number dials in the data modules (`src/game/data/`). */
export function dataNotes(dataSrc: string): Record<string, string> {
  return notesFrom(dataSrc, /^export let ([A-Z_][A-Z0-9_]*)\s*=/);
}

/** Comments on the skill numbers in skills.ts (`SKILL_NUMBERS`). */
export function skillNotes(skillsSrc: string): Record<string, string> {
  const start = skillsSrc.indexOf('const SKILL_NUMBERS = {');
  if (start < 0) return {};
  const end = skillsSrc.indexOf('\n};', start);
  return notesFrom(skillsSrc.slice(start, end < 0 ? undefined : end), /^\s+(\w+):\s*-?[\d.]/);
}

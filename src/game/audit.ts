/**
 * The meditation audit, for `npm run balance -- --meditate` and `npm run audit`:
 * meditation's own planner (`searchUpgrades`) run at checkpoints along the bot's
 * journeys, and tallied over them by upgrade, to find what meditation never
 * picks (an upgrade that is always outranked, or does nothing measurable).
 */

import { CLASSES, SKILLS, TOWERS } from './data';
import { goalFigure, playNow, searchUpgrades } from './optimize';
import type { Goal } from './optimize';
import { costOf, holdings, lineOf, outOfReach, upgradeKey, upgradesOf, waitFor } from './sim';
import type { Income, Upgrade } from './sim';
import type { ClassId, PointId, Save } from './types';
import { POINT_IDS } from './types';

/**
 * Meditation answers one question for the player: of everything they could buy
 * next, what is worth the most for the goal? Asked at many points of a climber's
 * life, its answers say which upgrades the game makes worth having. One that
 * meditation never puts first among its kind, nor near the top of its list,
 * anywhere on the way up, is dead weight a player can ignore; one whose gain
 * cannot be told from nothing even when every checkpoint is pooled does
 * nothing at all, which is usually a bug or a number gone wrong.
 *
 * Each checkpoint is weighed exactly as the meditation screen weighs it: the
 * same candidates (`upgradesOf`), the same waits from what the climber holds
 * (`waitFor`), the same climbs on the same dice and the same order (`rowOrder`:
 * surely better first, then by worth). The points search is left out: a
 * level's row already says where its point goes, and the split sweeps measure
 * the points.
 *
 * Upgrades are compared within their kind, since that is the choice a player
 * makes with the same resource: skill ranks and alterations (skill points),
 * gear ranks (gold and materials), tiers (boss drops), and levels (experience;
 * there is only one, so the tally of where its point goes stands in for it).
 */

/** The kinds an upgrade is compared within: what is paid for it. */
export type AuditKind = 'level' | 'gear' | 'tier' | 'skills';
export const AUDIT_KINDS: AuditKind[] = ['level', 'skills', 'gear', 'tier'];

/** The lines the audit's findings are drawn at. */
export const AUDIT = {
  /** An upgrade must have been weighed at this many checkpoints before anything is said about it. */
  minWeighed: 4,
  /** How many of the top of meditation's list a player is taken to look at. */
  top: 3,
  /** Standard errors the pooled gain must clear to count as more than nothing. */
  sure: 2,
};

/** One upgrade as meditation weighed it at a checkpoint. */
export interface AuditRow {
  /** What it is, the same at every checkpoint: `level`, `rank:<line>`, `tier:<piece>`, `skill:<id>`, `alter:<id>`. */
  key: string;
  kind: AuditKind;
  /** For a level: where meditation put its point, and the other places luck could not tell from it. */
  point?: PointId;
  alike?: PointId[];
  /** What it gains on the goal over the climber now, and the standard error of that. */
  gain: number;
  error: number;
  /** The gain as a share of the climber now (rooms, or XP or gold a minute), and its error. */
  share: number;
  shareError: number;
  /** Minutes of climbing before it can be paid, and the gain for every minute it takes to have it. */
  wait: number;
  worth: number;
  /** Meditation's verdict: surely better, surely under `SMALL` of the climber now, or neither. */
  verdict: 'better' | 'small' | 'unsure';
  climbs: number;
}

/** Meditation at one checkpoint, for one goal. Rows are in meditation's own order, best first. */
export interface Audit {
  classId: ClassId;
  seed: number;
  towerId: string;
  floor: number;
  level: number;
  goal: Goal;
  /** The climber as they are: the goal's figure. */
  start: number;
  rows: AuditRow[];
  /** Upgrades a climb here never pays for (meditation lists them apart), by key. */
  out: string[];
}

/** The save at a point along a journey (as `Checkpoint` in progression.ts). */
export interface AuditPoint {
  classId: ClassId;
  seed: number;
  towerId: string;
  floor: number;
  save: string;
}

/** An upgrade's key with what makes one checkpoint's differ from another's taken off (a level's point). */
export function auditKey(up: Upgrade): string {
  return up.kind === 'level' ? 'level' : upgradeKey(up);
}

export function auditKind(up: Upgrade): AuditKind {
  if (up.kind === 'rank') return 'gear';
  if (up.kind === 'skill' || up.kind === 'alter') return 'skills';
  return up.kind;
}

/** An upgrade by its key, in words: "Edge (sword)", "Shield Bash, a rank", "Unbroken (alters Second Wind)". */
export function auditName(classId: ClassId, key: string): string {
  const [kind, id] = key.split(':');
  if (kind === 'level') return 'A level';
  if (kind === 'rank') {
    const line = lineOf(classId, id);
    return line ? `${line.name} (${CLASSES[classId].pieces[line.piece].short})` : id;
  }
  if (kind === 'tier') return `${CLASSES[classId].pieces[id as keyof (typeof CLASSES)[ClassId]['pieces']]?.short ?? id}, next tier`;
  if (kind === 'skill') return `${SKILLS[id]?.name ?? id}, a rank`;
  const alters = SKILLS[id]?.alters;
  return `${SKILLS[id]?.name ?? id}${alters ? ` (alters ${SKILLS[alters]?.name ?? alters})` : ''}`;
}

/**
 * Meditate at a checkpoint for a goal, as the meditation screen would (without
 * the points search), playing every climb here. `scale` is how deeply: the
 * share of the usual climbs (`MEDITATION_SCALE`).
 */
export function auditCheckpoint(cp: AuditPoint, goal: Goal, scale = 1): Audit {
  const save = JSON.parse(cp.save) as Save;
  const c = save.chars[save.classId!];
  const have = holdings(save);
  const ups = upgradesOf(save);
  const base = { classId: cp.classId, seed: cp.seed, towerId: cp.towerId, floor: cp.floor, level: c.level, goal };
  if (!ups.length) return { ...base, start: 0, rows: [], out: [] };
  const plan = playNow(
    save,
    cp.towerId,
    searchUpgrades(0, { ...c.points }, ups, {
      scale,
      goal,
      points: false,
      waitOf: (up: Upgrade, income: Income) => waitFor(costOf(up, c), have, income),
      needOf: (up: Upgrade, income: Income) => outOfReach(costOf(up, c), have, income),
    }),
  );
  const [start] = goalFigure(plan.start, goal);
  const of = Math.max(1e-9, Math.abs(start));
  const rows = plan.rows.map((r): AuditRow => {
    const gain = r.figure - start;
    const row: AuditRow = {
      key: auditKey(r.up),
      kind: auditKind(r.up),
      gain,
      error: r.error,
      share: gain / of,
      shareError: r.error / of,
      wait: r.wait,
      worth: r.worth,
      verdict: r.better ? 'better' : r.unsure ? 'unsure' : 'small',
      climbs: r.climbs,
    };
    if (r.up.kind === 'level' && r.up.point) row.point = r.up.point;
    if (r.alike?.length) row.alike = r.alike;
    return row;
  });
  return { ...base, start, rows, out: plan.out.map((o) => auditKey(o.up)) };
}

/* ------------------------------------------------------------------ */
/* Over every checkpoint                                               */
/* ------------------------------------------------------------------ */

/** One upgrade over every checkpoint a class was audited at. */
export interface AuditTally {
  key: string;
  kind: AuditKind;
  /** Checkpoints it was weighed at, and those where a climb there never pays for it. */
  weighed: number;
  out: number;
  /** How often meditation put it first among its kind, and among the first `AUDIT.top` of its whole list. */
  picks: number;
  top: number;
  /** How often meditation called it surely better, and no significant impact. */
  better: number;
  small: number;
  /** Its gain as a share of the climber now: the median, and the mean over every checkpoint with its standard error. */
  median: number;
  mean: number;
  error: number;
  /** The upgrade of its kind that came ahead of it the most times, and at how many of the checkpoints both were weighed at. */
  ahead: { key: string; times: number; of: number } | null;
  /** For a level: how often meditation put its point in each place. */
  points?: Partial<Record<PointId, number>>;
}

const median = (xs: number[]) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Tally the audits of one class (any goals, towers and seeds) by upgrade, best picked first within each kind. */
export function tallyAudits(audits: Audit[]): AuditTally[] {
  const by = new Map<string, AuditTally & { shares: number[]; errors: number[]; vs: Map<string, [number, number]> }>();
  const get = (key: string, kind: AuditKind) => {
    let t = by.get(key);
    if (!t) {
      t = { key, kind, weighed: 0, out: 0, picks: 0, top: 0, better: 0, small: 0, median: NaN, mean: NaN, error: NaN, ahead: null, shares: [], errors: [], vs: new Map() };
      by.set(key, t);
    }
    return t;
  };
  for (const a of audits) {
    for (const key of a.out) get(key, kindOfKey(key)).out++;
    a.rows.forEach((r, i) => {
      const t = get(r.key, r.kind);
      t.weighed++;
      if (i < AUDIT.top) t.top++;
      if (r.verdict === 'better') t.better++;
      if (r.verdict === 'small') t.small++;
      t.shares.push(r.share);
      t.errors.push(r.shareError);
      if (r.point) t.points = { ...t.points, [r.point]: (t.points?.[r.point] ?? 0) + 1 };
      const mine = a.rows.filter((o) => o.kind === r.kind);
      if (mine[0] === r) t.picks++;
      // Everything of its kind it was weighed beside, and whether it came ahead (meditation's order).
      const at = mine.indexOf(r);
      mine.forEach((o, j) => {
        if (o === r) return;
        const was = t.vs.get(o.key) ?? [0, 0];
        t.vs.set(o.key, [was[0] + (j < at ? 1 : 0), was[1] + 1]);
      });
    });
  }
  const out: AuditTally[] = [];
  for (const { shares, errors, vs, ...t } of by.values()) {
    if (shares.length) {
      t.median = median(shares);
      t.mean = shares.reduce((x, y) => x + y, 0) / shares.length;
      t.error = Math.sqrt(errors.reduce((x, e) => x + e * e, 0)) / errors.length;
    }
    // The one ahead of it the most times (not the highest share: two of two says little), then the surest.
    for (const [key, [times, of]] of vs) if (times > 0 && (!t.ahead || times > t.ahead.times || (times === t.ahead.times && of < t.ahead.of))) t.ahead = { key, times, of };
    out.push(t);
  }
  return out.sort((a, b) => AUDIT_KINDS.indexOf(a.kind) - AUDIT_KINDS.indexOf(b.kind) || b.picks / Math.max(1, b.weighed) - a.picks / Math.max(1, a.weighed) || b.top - a.top || b.mean - a.mean);
}

function kindOfKey(key: string): AuditKind {
  const kind = key.split(':')[0];
  if (kind === 'level') return 'level';
  if (kind === 'rank') return 'gear';
  if (kind === 'tier') return 'tier';
  return 'skills';
}

/** What the audit says about an upgrade: does nothing measurable, or is never picked. */
export interface AuditVerdict {
  classId: ClassId;
  key: string;
  /** `idle`: its gain pooled over every checkpoint is not `AUDIT.sure` standard errors above nothing. `outranked`: never first of its kind nor in the top of the list. */
  kind: 'idle' | 'outranked';
  text: string;
}

const pct = (x: number, digits = 0) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(digits)}%`;

/** The upgrades of a class the audits show are never worth it, with why. Every goal audited counts: one goal's pick is worth something. */
export function auditVerdicts(classId: ClassId, audits: Audit[]): AuditVerdict[] {
  const out: AuditVerdict[] = [];
  const name = (key: string) => auditName(classId, key);
  for (const t of tallyAudits(audits.filter((a) => a.classId === classId))) {
    if (t.weighed < AUDIT.minWeighed || t.kind === 'level') continue;
    const where = `${t.weighed} checkpoints`;
    if (t.mean - AUDIT.sure * t.error <= 0)
      out.push({
        classId,
        key: t.key,
        kind: 'idle',
        text: `${CLASSES[classId].name}: ${name(t.key)} cannot be told from nothing. Over ${where} its gain averages ${pct(t.mean, 1)} ± ${(t.error * 100).toFixed(1)}% of the climber (median ${pct(t.median, 1)}); meditation called it surely better at ${t.better}.`,
      });
    else if (t.picks === 0 && t.top === 0)
      out.push({
        classId,
        key: t.key,
        kind: 'outranked',
        text: `${CLASSES[classId].name}: meditation never picks ${name(t.key)}: first of its kind at none of ${where}, nor in its top ${AUDIT.top}${t.ahead ? `; ${name(t.ahead.key)} came ahead of it at ${t.ahead.times} of ${t.ahead.of}` : ''}. Median gain ${pct(t.median, 1)} of the climber.`,
      });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */

const KIND_NAME: Record<AuditKind, string> = { level: 'Level', skills: 'Skills', gear: 'Gear', tier: 'Tiers' };
const GOAL_NAME: Record<Goal, string> = { depth: 'deeper', xp: 'experience a minute', gold: 'gold a minute' };

function table(head: string[], rows: (string | number)[][]): string {
  return [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
}

/** The audit as Markdown: for each class and goal, every upgrade over the checkpoints, and where a level's point went. */
export function auditReport(audits: Audit[]): string {
  if (!audits.length) return '';
  const out: string[] = [];
  const classes = [...new Set(audits.map((a) => a.classId))];
  const goals = [...new Set(audits.map((a) => a.goal))];
  const seeds = [...new Set(audits.map((a) => a.seed))];
  for (const classId of classes) {
    for (const goal of goals) {
      const mine = audits.filter((a) => a.classId === classId && a.goal === goal && a.rows.length);
      if (!mine.length) continue;
      const towers = [...new Set(mine.map((a) => TOWERS[a.towerId].numeral))].join(', ');
      out.push(
        `## Meditation audit: ${CLASSES[classId].name}, ${GOAL_NAME[goal]}`,
        '',
        `Meditation's planner at ${mine.length} checkpoints (each tower's door, two thirds up and its top; towers ${towers}; ${seeds.length} seed${seeds.length > 1 ? 's' : ''}), weighing everything the bot's climber could buy next as the meditation screen does. "Picked" is first of its kind in meditation's list (surely better first, then by worth: gain per minute until it is had), "top ${AUDIT.top}" among the first of the whole list. Gain is a share of the climber as they were.`,
        '',
      );
      const tallies = tallyAudits(mine);
      out.push(
        table(
          ['Kind', 'Upgrade', 'Weighed', 'Picked', `Top ${AUDIT.top}`, 'Surely better', 'No significant impact', 'Gain (median, mean ± error)', 'Most often ahead of it'],
          tallies.map((t) => [
            KIND_NAME[t.kind],
            auditName(classId, t.key),
            `${t.weighed}${t.out ? ` (+${t.out} out of reach)` : ''}`,
            t.picks,
            t.top,
            t.better,
            t.small,
            t.weighed ? `${pct(t.median, 1)}, ${pct(t.mean, 1)} ± ${(t.error * 100).toFixed(1)}%` : '-',
            t.ahead ? `${auditName(classId, t.ahead.key)} (${t.ahead.times}/${t.ahead.of})` : '-',
          ]),
        ),
        '',
      );
      const level = tallies.find((t) => t.kind === 'level');
      if (level?.points) {
        const placed = POINT_IDS.filter((p) => level.points![p]).map((p) => `${p} ${level.points![p]}`);
        const never = POINT_IDS.filter((p) => !level.points![p] && (goal === 'depth' ? !['wisdom', 'luck'].includes(p) : goal === 'xp' ? p !== 'luck' : p !== 'wisdom'));
        out.push(`A level's new point went to: ${placed.join(', ')}${never.length ? `; never to ${never.join(', ')}` : ''}.`, '');
      }
    }
  }
  return out.join('\n');
}

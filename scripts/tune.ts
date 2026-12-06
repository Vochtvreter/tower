// The tuning suite's measuring side (docs/tuning-suite.md): plays the Upgrades
// rework with a tuning set laid over the game's dials and the design's, from
// the start or from a saved starting point, and reduces each journey to the
// figures the sweeps and the outlier finder read. Run by scripts/tune.cjs.
import { DIALS, matchDials } from '../src/game/tuning';
import type { Tuning, TuningValue } from '../src/game/tuning';
import { DEFAULT, journey } from './rework-sim';
import type { Design } from './rework-sim';
import type { ClassId } from '../src/game/types';

/** A tuning set as the scripts take it: game dial ids (or patterns) and `rework.<field path>` ids for the design. */
export type TuneSet = Record<string, TuningValue>;

/** How the climber plays while measuring (not a dial; never shipped): rework `mode`, `meditate` and the like. */
export type Lens = Partial<Pick<Design, 'mode' | 'stuck' | 'farmFor' | 'farmCap' | 'meditate' | 'meditateEvery' | 'meditateScale'>>;

/** The design's numeric fields, as dial ids with their defaults (`rework.KbClass.knight.3`). */
export function reworkDials(): { id: string; family: string; def: number }[] {
  const out: { id: string; family: string; def: number }[] = [];
  const walk = (v: unknown, path: string) => {
    if (typeof v === 'number') out.push({ id: `rework.${path}`, family: 'rework', def: v });
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, path ? `${path}.${k}` : k);
  };
  walk(DEFAULT, '');
  return out;
}

/** Every dial, the game's and the design's. */
export function listDials(pattern?: string): { id: string; family: string; def: number }[] {
  const game = (pattern ? matchDials(pattern) : DIALS).map((d) => ({ id: d.id, family: d.family, def: d.def }));
  const rework = reworkDials();
  if (!pattern) return [...game, ...rework];
  const re = new RegExp(`^${pattern.split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
  return [...game, ...rework.filter((d) => re.test(d.id))];
}

function setPath(obj: Record<string, unknown>, path: string[], v: TuningValue, id: string) {
  let o = obj;
  for (const k of path.slice(0, -1)) {
    if (o[k] === undefined || typeof o[k] !== 'object') o[k] = {};
    o = o[k] as Record<string, unknown>;
  }
  const last = path[path.length - 1];
  const was = o[last];
  if (typeof v === 'number') o[last] = v;
  else if (typeof was !== 'number') throw new Error(`"${id}" has no default to scale; give a number`);
  else o[last] = 'x' in v ? was * v.x : was + v.add;
}

/** Split a tuning set into the game's dials and the design (a copy of `DEFAULT` with the `rework.` ids set). */
export function splitSet(set: TuneSet): { tuning: Tuning; design: Design } {
  const tuning: Tuning = {};
  const design = JSON.parse(JSON.stringify(DEFAULT)) as Design;
  for (const [id, v] of Object.entries(set)) {
    if (id.startsWith('rework.')) setPath(design as unknown as Record<string, unknown>, id.slice(7).split('.'), v, id);
    else tuning[id] = v;
  }
  return { tuning, design };
}

export interface LegFigures {
  towerId: string;
  cleared: boolean;
  minutes: number;
  levelStart: number;
  level: number;
  xp: number;
  runs: number;
  quiet: number;
  dry: number;
  /** Minutes spent on each floor (the floor's share of the climb times its minutes). */
  floors: number[];
  /** Falls by "floor:enemy". */
  deaths: Record<string, number>;
  stats: Record<string, number>;
}

export interface JourneyFigures {
  classId: ClassId;
  seed: number;
  legs: LegFigures[];
  saves?: string[];
}

export interface PlayJob {
  classId: ClassId;
  seed: number;
  set?: TuneSet;
  lens?: Lens;
  /** Start from this save and play only these towers. */
  from?: { save: string; towers: string[] };
  keepSaves?: boolean;
}

/** Play one journey and keep the figures the suite reads. */
export function play(job: PlayJob): JourneyFigures {
  const { tuning, design } = splitSet(job.set ?? {});
  const r = journey(job.classId, job.seed, { ...design, ...(job.lens ?? {}), tuning, knockout: false, farm: false, keepSaves: job.keepSaves, from: job.from }) as {
    legs: { towerId: string; cleared: boolean; minutes: number; levelStart: number; level: number; xp: number; runs: number; quiet: number; dry: number; steps: number[]; deaths: Record<string, number>; stats: Record<string, number> }[];
    saves?: string[];
  };
  return {
    classId: job.classId,
    seed: job.seed,
    legs: r.legs.map((l) => ({
      towerId: l.towerId, cleared: l.cleared, minutes: l.minutes, levelStart: l.levelStart, level: l.level, xp: l.xp, runs: l.runs, quiet: l.quiet, dry: l.dry,
      floors: l.steps.map((s) => s * l.minutes), deaths: l.deaths, stats: l.stats,
    })),
    saves: r.saves,
  };
}

export { CLASS_IDS, TOWER_ORDER } from '../src/game/data';
export { journeySeed } from '../src/game/progression';

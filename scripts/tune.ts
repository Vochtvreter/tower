// The tuning suite's measuring side (docs/tuning-suite.md): plays the Upgrades
// rework with a tuning set laid over the game's dials and the design's, from
// the start or from a saved starting point, and reduces each journey to the
// figures the sweeps and the outlier finder read. Run by scripts/tune.cjs.
import { DIALS, matchDials } from '../src/game/tuning';
import { overrideBotPicks } from '../src/game/bot';
import type { StatId } from '../src/game/types';
import type { SkillId } from '../src/game/data';
import type { Tuning, TuningValue } from '../src/game/tuning';
import { DEFAULT, journey, watchSteps } from './rework-sim';
import type { Design } from './rework-sim';
import type { ClassId, Enemy, Game } from '../src/game/types';

/** A tuning set as the scripts take it: game dial ids (or patterns) and `rework.<field path>` ids for the design. */
export type TuneSet = Record<string, TuningValue>;

/** How the climber plays while measuring (not a dial; never shipped): rework `mode`, `meditate` and the like. */
export type Lens = Partial<Pick<Design, 'mode' | 'stuck' | 'farmFor' | 'farmCap' | 'meditate' | 'meditateEvery' | 'meditateScale'>> & {
  /** The bot's point order per class and tower, laid over `ORDER` in bot.ts: {"knight":{"ziggurat":["power","health"]}}. */
  order?: Partial<Record<ClassId, Record<string, StatId[]>>>;
  /** The bot's skill picks per class and tower (or "*" for every tower), laid over `BOT_PICKS`: {"spellwright":{"*":["ward","frost"]}}. */
  picks?: Partial<Record<ClassId, Record<string, SkillId[]>>>;
};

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
  fights?: Record<string, FightTally>;
}

/** What the fights against one kind of monster in one tower came to (keyed "tower:type", elites as "type*", bosses as "type!"). */
export interface FightTally {
  /** Fights that ended (killed, or the climber fell or left). */
  fights: number;
  kills: number;
  /** Seconds spent fighting it. */
  seconds: number;
  /** Its swings, and how many Bulwark blocked outright. */
  swings: number;
  blocked: number;
  /** Health the climber lost while it was the one fighting (poison included). */
  hurt: number;
  /** XP the climber gained while it was the one fighting (its kill, mostly). */
  xp: number;
  /** Times the climber fell to it. */
  falls: number;
}

/** Tallies fights from the run, one step at a time. */
function fightProbe() {
  const tally: Record<string, FightTally> = {};
  let cur: Enemy | null = null;
  let key = '';
  let seq = 0, hp = 0, xp = 0, bulwark = false, holds = 0, time = 0;
  let last: Game['run'] = null;
  const watch = (g: Game) => {
    const run = g.run;
    if (run !== last) {
      // A new climb: nothing carries over from the last one.
      last = run;
      if (cur) tally[key].fights++;
      cur = null;
      xp = run?.xp ?? 0;
    }
    if (!run) return;
    const e = run.enemy;
    if (cur && e === cur) {
      const t = tally[key];
      const swings = run.enemyAttackSeq - seq;
      if (swings > 0) {
        t.swings += swings;
        // A block: the shield came down, or it holds one blow fewer (a shield that holds more blows stays up).
        if (bulwark && (!run.bulwark || (run.bulwarkHolds ?? 0) < holds)) t.blocked++;
      }
      t.hurt += Math.max(0, hp - run.hp);
      t.seconds += run.time - time;
      t.xp += Math.max(0, run.xp - xp);
      if (run.hp <= 0 && hp > 0) t.falls++;
    }
    if (cur && e !== cur) {
      const t = tally[key];
      t.fights++;
      if (cur.hp <= 0) t.kills++;
      // The kill's XP lands on the step the enemy leaves.
      t.xp += Math.max(0, run.xp - xp);
      if (run.hp <= 0 && hp > 0) t.falls++;
      cur = null;
    }
    if (e && !cur) {
      cur = e;
      key = `${run.towerId}:${e.type}${e.boss ? '!' : e.elite ? '*' : ''}`;
      tally[key] ??= { fights: 0, kills: 0, seconds: 0, swings: 0, blocked: 0, hurt: 0, xp: 0, falls: 0 };
    }
    seq = run.enemyAttackSeq;
    hp = run.hp;
    bulwark = run.bulwark;
    holds = run.bulwarkHolds ?? 0;
    time = run.time;
    xp = run.xp;
  };
  return { tally, watch };
}

export interface PlayJob {
  classId: ClassId;
  seed: number;
  set?: TuneSet;
  lens?: Lens;
  /** Start from this save and play only these towers. */
  from?: { save: string; towers: string[] };
  keepSaves?: boolean;
  /** Watch every fight and tally it by tower and monster (`JourneyFigures.fights`). */
  probe?: boolean;
}

/** Play one journey and keep the figures the suite reads. */
export function play(job: PlayJob): JourneyFigures {
  const { tuning, design } = splitSet(job.set ?? {});
  const probe = job.probe ? fightProbe() : null;
  watchSteps(probe ? probe.watch : null);
  const { order, picks, ...lens } = job.lens ?? {};
  // A lens's orders go over the design's own (REWORK_ORDER), which go over the game bot's.
  if (order) for (const [c, towers] of Object.entries(order)) design.order = { ...design.order, [c]: { ...design.order?.[c as ClassId], ...towers } };
  overrideBotPicks(picks ?? null);
  const r = journey(job.classId, job.seed, { ...design, ...lens, tuning, knockout: false, farm: false, keepSaves: job.keepSaves, from: job.from }) as {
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
    fights: probe?.tally,
  };
}

export { CLASS_IDS, TOWER_ORDER } from '../src/game/data';
export { journeySeed } from '../src/game/progression';

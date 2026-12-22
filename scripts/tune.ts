// The tuning suite's measuring side (docs/tuning-suite.md): the game's own
// balance bot plays a journey with a tuning set laid over the game's dials,
// from the start or from a saved starting point, and each journey is reduced
// to the figures the sweeps and the outlier finder read. Run by scripts/tune.cjs.
import { DIALS, applyTuning, matchDials, resetTuning } from '../src/game/tuning';
import { overrideBotOrder, overrideBotSkills } from '../src/game/bot';
import { journeyFrom } from '../src/game/progression';
import { SET_ONE_ORDER } from '../src/game/data';
import { chooseClass, enterTower, newGame } from '../src/game/sim';
import type { SkillId } from '../src/game/data';
import type { Tuning } from '../src/game/tuning';
import type { ClassId, Enemy, Game, Save, StatId } from '../src/game/types';

/** A tuning set as the scripts take it: game dial ids or patterns, each a number, `{x}` or `{add}`. */
export type TuneSet = Tuning;

/** How the bot plays while measuring (not a dial; never shipped). */
export interface Lens {
  /** The bot's point order per class and tower, laid over `ORDER` in bot.ts: {"knight":{"ziggurat":["power","health"]}}. */
  order?: Partial<Record<ClassId, Record<string, StatId[]>>>;
  /** The order the bot buys skill ranks and alterations in, per class, in place of `BOT_SKILLS`: {"spellwright":["ward","frost"]}. */
  skills?: Partial<Record<ClassId, SkillId[]>>;
}

/** Every dial, or those matching a pattern. */
export function listDials(pattern?: string): { id: string; family: string; def: number }[] {
  return (pattern ? matchDials(pattern) : DIALS).map((d) => ({ id: d.id, family: d.family, def: d.def }));
}

export interface LegFigures {
  towerId: string;
  cleared: boolean;
  /** Game minutes in the tower, the boss farm after the clear included, and the farm's alone. */
  minutes: number;
  farm: number;
  levelStart: number;
  level: number;
  xp: number;
  runs: number;
  quiet: number;
  dry: number;
  /** Minutes spent on each floor up to the clear (the boss farm is no floor's). */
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
  /** Play only these towers from the start (default: all of them). */
  towers?: string[];
  /** Keep the save at the door of every tower after the first (`JourneyFigures.saves`). */
  keepSaves?: boolean;
  /** Watch every fight and tally it by tower and monster (`JourneyFigures.fights`). */
  probe?: boolean;
}

/** Tallies each tower's experience and falls from the climbs' results, one step at a time. */
function climbWatch() {
  const xp: Record<string, number> = {};
  const deaths: Record<string, Record<string, number>> = {};
  let last: unknown = null;
  const watch = (g: Game) => {
    const result = g.run?.result;
    if (!result || result === last) return;
    last = result;
    const towerId = g.run!.towerId;
    xp[towerId] = (xp[towerId] ?? 0) + result.xp;
    if (result.outcome !== 'fell') return;
    const key = `${result.floor}:${result.lastHit?.enemy ?? '?'}`;
    const d = (deaths[towerId] ??= {});
    d[key] = (d[key] ?? 0) + 1;
  };
  return { xp, deaths, watch };
}

/** Play one journey and keep the figures the suite reads. The dials and the bot are put back after. */
export function play(job: PlayJob): JourneyFigures {
  const probe = job.probe ? fightProbe() : null;
  const climbs = climbWatch();
  applyTuning(job.set ?? {});
  overrideBotOrder(job.lens?.order ?? null);
  overrideBotSkills(job.lens?.skills ?? null);
  try {
    let g: Game;
    if (job.from) g = { save: JSON.parse(job.from.save) as Save, run: null };
    else {
      g = newGame(job.seed);
      chooseClass(g, job.classId);
      enterTower(g);
    }
    const j = journeyFrom(g, job.classId, job.seed, job.from?.towers ?? job.towers ?? SET_ONE_ORDER, (at) => {
      climbs.watch(at);
      probe?.watch(at);
    });
    return {
      classId: job.classId,
      seed: job.seed,
      legs: j.legs.map((l) => ({
        towerId: l.towerId, cleared: l.cleared, minutes: l.minutes, farm: l.farm, levelStart: l.levelStart, level: l.level, xp: climbs.xp[l.towerId] ?? 0, runs: l.runs, quiet: l.quiet, dry: l.dry,
        floors: l.steps.map((s) => s * (l.minutes - l.farm)), deaths: climbs.deaths[l.towerId] ?? {}, stats: l.stats,
      })),
      saves: job.keepSaves ? j.entries.slice(1).map((e) => e.save) : undefined,
      fights: probe?.tally,
    };
  } finally {
    resetTuning();
    overrideBotOrder(null);
    overrideBotSkills(null);
  }
}

export { CLASS_IDS, SET_ONE_ORDER as TOWER_ORDER } from '../src/game/data';
export { journeySeed } from '../src/game/progression';

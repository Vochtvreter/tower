// The tuning suite's measuring side (docs/tuning-suite.md): plays the game's
// balance bot (`playJourney`) with a tuning set laid over the game's dials,
// from the start or from a saved tower door, and reduces each journey to the
// figures the sweeps, the probe and the outlier finder read. Run by scripts/tune.cjs.
import { DIALS, matchDials, applyTuning } from '../src/game/tuning';
import type { TuningValue } from '../src/game/tuning';
import { overrideBotOrder, overrideBotPicks } from '../src/game/bot';
import { playJourney } from '../src/game/progression';
import type { SkillId } from '../src/game/data';
import type { ClassId, Enemy, Game, StatId } from '../src/game/types';

/** A tuning set as the scripts take it: game dial ids or patterns, each a number, {x} or {add}. */
export type TuneSet = Record<string, TuningValue>;

/** How the bot plays while measuring (never a dial; never shipped). */
export interface Lens {
  /** The bot's point order per class and tower, laid over `ORDER` in bot.ts: {"knight":{"ziggurat":["power","health"]}}. */
  order?: Partial<Record<ClassId, Record<string, StatId[]>>>;
  /** The bot's skill picks per class and tower (or "*" for every tower), laid over `BOT_PICKS`: {"spellwright":{"*":["ward","frost"]}}. */
  picks?: Partial<Record<ClassId, Record<string, SkillId[]>>>;
}

/** Every dial with its family and default. */
export function listDials(pattern?: string): { id: string; family: string; def: number }[] {
  return (pattern ? matchDials(pattern) : DIALS).map((d) => ({ id: d.id, family: d.family, def: d.def }));
}

export interface LegFigures {
  towerId: string;
  cleared: boolean;
  minutes: number;
  levelStart: number;
  level: number;
  /** XP the climbs in this tower brought in. */
  xp: number;
  runs: number;
  quiet: number;
  dry: number;
  /** Minutes spent on each floor (the floor's share of the climb times its minutes). */
  floors: number[];
  /** Falls by "floor:enemy" (floor 1-based). */
  deaths: Record<string, number>;
  stats: Record<string, number>;
}

export interface JourneyFigures {
  classId: ClassId;
  seed: number;
  legs: LegFigures[];
  /** The save at the door of each tower after the first that the journey reached (`saves[k - 1]` is tower k's). */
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

/**
 * Watches every step of a journey: XP and falls per tower (always), and with
 * `probe` every fight tallied by monster.
 */
function watcher(probe: boolean) {
  const tally: Record<string, FightTally> = {};
  const xpBy: Record<string, number> = {};
  const deathsBy: Record<string, Record<string, number>> = {};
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
      hp = run?.hp ?? 0;
    }
    if (!run) return;
    const gained = Math.max(0, run.xp - xp);
    xpBy[run.towerId] = (xpBy[run.towerId] ?? 0) + gained;
    const fell = run.hp <= 0 && hp > 0;
    if (fell) {
      const d = (deathsBy[run.towerId] ??= {});
      const k = `${run.floor + 1}:${run.enemy?.type ?? '?'}`;
      d[k] = (d[k] ?? 0) + 1;
    }
    if (probe) {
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
        t.xp += gained;
        if (fell) t.falls++;
      }
      if (cur && e !== cur) {
        const t = tally[key];
        t.fights++;
        if (cur.hp <= 0) t.kills++;
        // The kill's XP lands on the step the enemy leaves.
        t.xp += gained;
        if (fell) t.falls++;
        cur = null;
      }
      if (e && !cur) {
        cur = e;
        key = `${run.towerId}:${e.type}${e.boss ? '!' : e.elite ? '*' : ''}`;
        tally[key] ??= { fights: 0, kills: 0, seconds: 0, swings: 0, blocked: 0, hurt: 0, xp: 0, falls: 0 };
      }
      seq = run.enemyAttackSeq;
      bulwark = run.bulwark;
      holds = run.bulwarkHolds ?? 0;
      time = run.time;
    }
    hp = run.hp;
    xp = run.xp;
  };
  return { tally, xpBy, deathsBy, watch };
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

/** Play one journey with the game's balance bot and keep the figures the suite reads. */
export function play(job: PlayJob): JourneyFigures {
  // Every dial back to the game's number, then the set laid over them; the bot's own orders and picks, then the lens's.
  applyTuning(job.set ?? {});
  overrideBotOrder(job.lens?.order ?? null);
  overrideBotPicks(job.lens?.picks ?? null);
  const w = watcher(!!job.probe);
  try {
    const j = playJourney(job.classId, job.seed, job.from?.towers, { from: job.from?.save, onStep: w.watch });
    return {
      classId: job.classId,
      seed: job.seed,
      legs: j.legs.map((l) => ({
        towerId: l.towerId, cleared: l.cleared, minutes: l.minutes, levelStart: l.levelStart, level: l.level, xp: w.xpBy[l.towerId] ?? 0, runs: l.runs,
        quiet: l.quiet, dry: l.dry, floors: l.steps.map((s) => s * l.minutes), deaths: w.deathsBy[l.towerId] ?? {}, stats: l.stats,
      })),
      saves: job.keepSaves ? j.entries.slice(1).map((e) => e.save) : undefined,
      fights: job.probe ? w.tally : undefined,
    };
  } finally {
    applyTuning({});
    overrideBotOrder(null);
    overrideBotPicks(null);
  }
}

export { CLASS_IDS, TOWER_ORDER } from '../src/game/data';
export { journeySeed } from '../src/game/progression';

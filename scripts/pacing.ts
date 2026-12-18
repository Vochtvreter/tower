// The pacing pins' measuring side, for scripts/pacing.cjs: the balance bot plays the first set, the hunt to the final
// boss and the blood towers, and each is reduced to the few figures the pins hold (hours and levels).
import { applyTuning, resetTuning, type Tuning } from '../src/game/tuning';
import { SET_TWO_ORDER } from '../src/game/data';
import { hero, migrateSave } from '../src/game/sim';
import { autohunt, autoplay } from '../src/game/bot';
import { climbTowers, newClimber } from './kit';
import { play } from './tune';
import type { ClassId, Game, Save } from '../src/game/types';

export interface PaceJob {
  kind: 'one' | 'hunt' | 'moon';
  classId: ClassId;
  seed: number;
  set?: Tuning;
  /** For `moon`: the game at the win, as JSON. */
  save?: string;
}

/** A job's figures by name ("crooked hours", "hunt hours", "bloodspire level"...), and for a hunt the game at the win. */
export interface PaceFigures {
  figures: Record<string, number>;
  save?: string;
}

/** Game hours a blood tower may take before a climb of set two gives up on it (the balance report's journeys stop at 30, short of the Knight's Blood Ziggurat). */
const MOON_BUDGET_HOURS = 80;

/** Set one's hours a tower and the level each was left at, as the balance report's journeys play it. */
function setOne(job: PaceJob): Record<string, number> {
  const out: Record<string, number> = {};
  for (const l of play({ classId: job.classId, seed: job.seed, set: job.set }).legs) {
    if (!l.cleared) break;
    out[`${l.towerId} hours`] = l.minutes / 60;
    out[`${l.towerId} level`] = l.level;
  }
  return out;
}

/** The blood towers' hours and levels from the game at the win, each tower until it is cleared. */
function setTwo(job: PaceJob, save: Save): Record<string, number> {
  applyTuning(job.set ?? {});
  try {
    const g: Game = { save: migrateSave(save)!, run: null };
    const out: Record<string, number> = {};
    for (const id of SET_TWO_ORDER) {
      const r = autoplay(g, MOON_BUDGET_HOURS * 3600, id);
      if (!r.cleared) break;
      out[`${id} hours`] = r.seconds / 3600;
      out[`${id} level`] = hero(g).level;
    }
    return out;
  } finally {
    resetTuning();
  }
}

/** Play one job. */
export function pace(job: PaceJob): PaceFigures {
  if (job.kind === 'one') return { figures: setOne(job) };
  if (job.kind === 'moon') {
    // The same climber on other dice: the save's seed is where a climb's luck starts.
    const save = JSON.parse(job.save!) as Save;
    save.seed = (save.seed + job.seed * 104729) >>> 0;
    return { figures: setTwo(job, save) };
  }
  applyTuning(job.set ?? {});
  try {
    const g = newClimber(job.classId, job.seed);
    if (!climbTowers(g)) return { figures: {} };
    const r = autohunt(g, 80 * 3600);
    if (!r.won) return { figures: {} };
    return { figures: { 'hunt hours': r.seconds / 3600, 'hunt level': hero(g).level }, save: JSON.stringify(g.save) };
  } finally {
    resetTuning();
  }
}

export { CLASS_IDS, SET_ONE_ORDER, SET_TWO_ORDER } from '../src/game/data';

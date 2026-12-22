// The pacing check's measuring side, for scripts/pacing.cjs: the balance bot plays the first set, the hunt to the
// final boss and the blood towers, and each stage is reduced to its hours, the level it was left at, and the moments
// something new came (a level, a skill point or rank, a gear rank or tier, a perk, a stone set, a new floor).
import { applyTuning, resetTuning, type Tuning } from '../src/game/tuning';
import { GEAR_LINES, SET_ONE_ORDER, SET_TWO_ORDER } from '../src/game/data';
import { chooseClass, enterTower, hero, migrateSave, newGame, tierOf } from '../src/game/sim';
import { autohunt, autoplay } from '../src/game/bot';
import { TOWER_BUDGET_HOURS } from '../src/game/progression';
import { climbTowers, newClimber } from './kit';
import { PIECES, type Character, type ClassId, type Game, type Save } from '../src/game/types';

export interface PaceJob {
  kind: 'one' | 'hunt' | 'moon';
  classId: ClassId;
  seed: number;
  set?: Tuning;
  /** For `moon`: the game at the win, as JSON. */
  save?: string;
}

/** One stage as the bot played it: game hours, the level it was left at, and the game minutes (from the stage's start) of each moment something new came. */
export interface Stage {
  hours: number;
  level: number;
  moments: number[];
}

/** A job's stages by id (a tower's id, or "hunt"), in the order played, and for a hunt the game at the win. */
export interface PaceFigures {
  stages: Record<string, Stage>;
  save?: string;
}

/** Game hours a blood tower may take before a climb of set two gives up on it (the balance report's journeys stop at 30, short of the Knight's Blood Ziggurat). */
const MOON_BUDGET_HOURS = 80;

/** What the player can see change on a climber: anything bought or placed, and the best floor of the tower it climbs. */
function newsOf(c: Character): string {
  const gear = GEAR_LINES[c.classId].reduce((sum, line) => sum + (c.ranks[line.id] ?? 0), 0) + PIECES.reduce((sum, p) => sum + tierOf(c, p), 0);
  const skills = Object.values(c.skillRanks).reduce((a, b) => a + b, 0) + c.skills.length;
  const perks = Object.values(c.perks ?? {}).reduce((a, b) => a + b, 0);
  const best = c.towers[c.towerId]?.best ?? 0;
  return [c.level, c.trained, skills, gear, perks, best, JSON.stringify(c.penta?.board ?? null)].join('|');
}

/** Play towers in order with the bot, as the balance report's journeys do, noting each stage. Stops at the first not cleared. */
function towers(g: Game, ids: readonly string[], budgetHours: number): Record<string, Stage> {
  const out: Record<string, Stage> = {};
  for (const id of ids) {
    const moments: number[] = [];
    let last = newsOf(hero(g));
    const look = (at: Game, seconds: number) => {
      const now = newsOf(hero(at));
      if (now !== last) moments.push(seconds / 60);
      last = now;
    };
    const r = autoplay(g, budgetHours * 3600, id, undefined, (at, seconds) => look(at, seconds));
    if (!r.cleared) break;
    out[id] = { hours: r.seconds / 3600, level: hero(g).level, moments };
  }
  return out;
}

/** Play one job. */
export function pace(job: PaceJob): PaceFigures {
  applyTuning(job.set ?? {});
  try {
    if (job.kind === 'one') {
      // As `play` in tune.ts starts a journey, so the figures are the balance report's.
      const g = newGame(job.seed);
      chooseClass(g, job.classId);
      enterTower(g);
      return { stages: towers(g, SET_ONE_ORDER, TOWER_BUDGET_HOURS) };
    }
    if (job.kind === 'moon') {
      // The same climber on other dice: the save's seed is where a climb's luck starts.
      const save = JSON.parse(job.save!) as Save;
      save.seed = (save.seed + job.seed * 104729) >>> 0;
      return { stages: towers({ save: migrateSave(save)!, run: null }, SET_TWO_ORDER, MOON_BUDGET_HOURS) };
    }
    const g = newClimber(job.classId, job.seed);
    if (!climbTowers(g)) return { stages: {} };
    const r = autohunt(g, 80 * 3600);
    if (!r.won) return { stages: {} };
    // Things bought at one gate are one moment.
    const moments = [...new Set(r.events.map((e) => e.t / 60))];
    return { stages: { hunt: { hours: r.seconds / 3600, level: hero(g).level, moments } }, save: JSON.stringify(g.save) };
  } finally {
    resetTuning();
  }
}

export { CLASS_IDS, SET_ONE_ORDER, SET_TWO_ORDER } from '../src/game/data';

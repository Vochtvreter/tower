// Kill counts for the drop economy (docs/drop-economy.md), loaded by
// scripts/drops.cjs. The balance bot plays one class through every tower;
// every kill is counted by monster, elite and boss. After each first clear it
// farms that tower for an hour on a copy of the game, and goes back to each
// earlier tower for half an hour, so the doc can say how fast a material
// comes in while pushing, while farming, and when coming back stronger.
import { manage } from '../src/game/bot';
import { SET_ONE_ORDER } from '../src/game/data';
import { beginClimb, chooseClass, enterTower, hero, newGame, step } from '../src/game/sim';
import type { ClassId, Game } from '../src/game/types';

export interface Kills {
  n: number;
  elite: number;
  boss: number;
  /** Kills by floor. */
  floors: Record<number, number>;
}

export interface Stretch {
  cleared: boolean;
  minutes: number;
  climbs: number;
  levelStart: number;
  level: number;
  kills: Record<string, Kills>;
}

export interface Leg extends Stretch {
  towerId: string;
  /** An hour in this tower right after its first clear. */
  farm: Stretch | null;
  /** Half an hour back in each earlier tower, right after this one's first clear. */
  back: Record<string, Stretch>;
}

const DT = 0.05;

/** Climb `towerId` for up to `maxSeconds` of climbing (gate time not counted), or until its first clear. */
function play(g: Game, towerId: string, maxSeconds: number, untilClear: boolean): Stretch {
  if (!g.run || g.run.towerId !== towerId) enterTower(g, towerId);
  const progress = hero(g).towers[towerId];
  const climbs = g.save.runCount;
  const levelStart = hero(g).level;
  const kills: Record<string, Kills> = {};
  let seen: unknown = null;
  let t = 0;
  while (t < maxSeconds && !(untilClear && progress.cleared)) {
    if (g.run!.phase === 'gate') {
      manage(g);
      beginClimb(g);
    }
    step(g, DT);
    t += DT;
    // run.dying is a new object for every death, and only one enemy is in the room at a time
    const d = g.run!.dying;
    if (d && d !== seen) {
      seen = d;
      const k = (kills[d.type] ??= { n: 0, elite: 0, boss: 0, floors: {} });
      const floor = g.run!.floor + 1;
      k.n++;
      if (d.elite) k.elite++;
      if (d.boss) k.boss++;
      k.floors[floor] = (k.floors[floor] ?? 0) + 1;
    }
  }
  return { cleared: progress.cleared, minutes: t / 60, climbs: g.save.runCount - climbs, levelStart, level: hero(g).level, kills };
}

export function journey(classId: ClassId, seed: number): { classId: ClassId; seed: number; legs: Leg[] } {
  const g = newGame(seed);
  chooseClass(g, classId);
  enterTower(g);
  const legs: Leg[] = [];
  for (const towerId of SET_ONE_ORDER) {
    const leg = play(g, towerId, 12 * 3600, true);
    const back: Record<string, Stretch> = {};
    let farm: Stretch | null = null;
    if (leg.cleared) {
      farm = play(structuredClone(g), towerId, 3600, false);
      for (const earlier of SET_ONE_ORDER.slice(0, SET_ONE_ORDER.indexOf(towerId))) back[earlier] = play(structuredClone(g), earlier, 1800, false);
    }
    legs.push({ towerId, ...leg, farm, back });
    if (!leg.cleared) break;
  }
  return { classId, seed, legs };
}

export { journeySeed } from '../src/game/progression';
export { CLASS_IDS, ENEMIES, TOWERS, SET_ONE_ORDER as TOWER_ORDER } from '../src/game/data';

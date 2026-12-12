// What the bot-driven reports in scripts/ share: a class's game on the balance report's seeds, the bot clearing the
// towers one after another up to a point, and hours as they print them.
import { SET_ONE_ORDER } from '../src/game/data';
import { chooseClass, hero, newGame } from '../src/game/sim';
import { autoplay } from '../src/game/bot';
import type { ClassId, Game } from '../src/game/types';

/** The balance report's seeds: seed `n` of a class is `n * SEED_STEP`. */
export const SEED_STEP = 7919;
/** Game seconds the bot is given for one tower before it is counted as stuck. */
export const GIVE_UP = 60 * 3600;

/** Game seconds as hours, one decimal. */
export const hours = (s: number) => (s / 3600).toFixed(1);

/** A new game for a class on seed `n`. */
export function newClimber(classId: ClassId, n: number): Game {
  const g = newGame(n * SEED_STEP);
  chooseClass(g, classId);
  return g;
}

/** The bot plays `towers` in order, each until it clears or gives up after `giveUp` seconds; whether the last cleared. */
export function climbTowers(g: Game, towers: string[] = SET_ONE_ORDER, giveUp = GIVE_UP): boolean {
  for (const id of towers) autoplay(g, giveUp, id);
  return !towers.length || hero(g).towers[towers[towers.length - 1]].cleared;
}

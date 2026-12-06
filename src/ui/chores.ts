/**
 * What is worth doing in the planner before the next climb (points, skill points, gear
 * upgrades, and levels and training that can be paid for), for the gate card and the build bar.
 */

import { hero, levelsReady, skillPoints, trainProblem, unspentPoints, upgradesReady } from '../game/sim';
import { game } from '../store';

/**
 * Something worth doing in the build planner before the next climb. The gate
 * card lists them in full; the build bar's Plan button counts them and names
 * them in a few words.
 */
export interface Chore {
  id: 'level' | 'points' | 'skills' | 'train' | 'upgrades';
  icon: string;
  /** The full sentence, for the gate card. */
  text: string;
  /** A few words, for under the Plan button. */
  short: string;
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function chores(): Chore[] {
  const c = hero(game);
  const out: Chore[] = [];
  const levels = levelsReady(c);
  if (levels > 0) out.push({ id: 'level', icon: 'star', text: levels === 1 ? `Level ${c.level + 1} to buy with your XP` : `${levels} levels to buy with your XP`, short: plural(levels, 'level', 'levels') });
  const points = unspentPoints(c);
  if (points > 0) out.push({ id: 'points', icon: 'power', text: `${plural(points, 'stat point', 'stat points')} to place`, short: plural(points, 'point', 'points') });
  const skill = skillPoints(c);
  if (skill > 0) out.push({ id: 'skills', icon: 'star', text: `${plural(skill, 'skill point', 'skill points')} to spend`, short: plural(skill, 'skill point', 'skill points') });
  else if (!trainProblem(c, game.save.gold)) out.push({ id: 'train', icon: 'star', text: 'Training you can pay for: a skill point', short: 'training' });
  const ready = upgradesReady(game);
  if (ready > 0) out.push({ id: 'upgrades', icon: 'armor', text: `${plural(ready, 'gear upgrade', 'gear upgrades')} you can pay for`, short: plural(ready, 'upgrade', 'upgrades') });
  return out;
}

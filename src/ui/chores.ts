/**
 * What is worth doing in the planner before the next climb (points, skill rows, gear
 * upgrades that can be paid for), for the gate card and the build bar.
 */

import { hero, unchosenRows, unspentPoints, upgradesReady } from '../game/sim';
import { game } from '../store';

/**
 * Something worth doing in the build planner before the next climb. The gate
 * card lists them in full; the build bar's Plan button counts them and names
 * them in a few words.
 */
export interface Chore {
  id: 'points' | 'skills' | 'upgrades';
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
  const points = unspentPoints(c);
  if (points > 0) out.push({ id: 'points', icon: 'power', text: `${plural(points, 'stat point', 'stat points')} to place`, short: plural(points, 'point', 'points') });
  const waiting = unchosenRows(c).length;
  if (waiting > 0) out.push({ id: 'skills', icon: 'star', text: waiting === 1 ? 'A new skill to choose' : `${waiting} new skills to choose`, short: waiting === 1 ? 'a skill' : `${waiting} skills` });
  const ready = upgradesReady(game);
  if (ready > 0) out.push({ id: 'upgrades', icon: 'armor', text: `${plural(ready, 'gear upgrade', 'gear upgrades')} you can pay for`, short: plural(ready, 'upgrade', 'upgrades') });
  return out;
}

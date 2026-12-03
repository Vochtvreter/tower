import { buyPrice, canUse, hero, itemSlot, unchosenRows, unspentPoints } from '../game/sim';
import { SLOTS } from '../game/types';
import { game } from '../store';
import { isUpgrade } from './common';

/**
 * Something worth doing in the build planner before the next climb. The gate
 * card lists them in full; the build bar's Plan button counts them and names
 * them in a few words.
 */
export interface Chore {
  id: 'points' | 'skills' | 'empty' | 'shop';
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
  const usable = game.save.collection.filter((item) => canUse(item, c.classId));
  const empty = SLOTS.filter((slot) => !c.equipment[slot] && usable.some((item) => itemSlot(item) === slot)).length;
  if (empty > 0) out.push({ id: 'empty', icon: 'armor', text: `${plural(empty, 'empty slot', 'empty slots')} you have an item for`, short: plural(empty, 'empty slot', 'empty slots') });
  const deals = game.save.shop.filter((item) => isUpgrade(item) && buyPrice(item) <= game.save.gold).length;
  if (deals > 0) out.push({ id: 'shop', icon: 'coin', text: `${plural(deals, 'upgrade', 'upgrades')} you can afford in the shop`, short: plural(deals, 'shop upgrade', 'shop upgrades') });
  return out;
}

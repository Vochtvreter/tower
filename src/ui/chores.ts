/**
 * What is worth doing in the Upgrades window before the next climb (points, skill points,
 * gear upgrades, perks, items to wear, and levels and training that can be paid for), for the gate card and the build bar.
 */

import { hero, itemsReady, levelsReady, perksReady, skillPoints, trainProblem, unspentPoints, upgradesReady } from '../game/sim';
import { game } from '../store';
import type { UpgradesPage } from '../store';

/**
 * Something worth doing in the Upgrades window before the next climb. The gate
 * card lists them in full, each opening the window's page for it; the build
 * bar's Upgrades button counts them.
 */
export interface Chore {
  id: 'level' | 'points' | 'skills' | 'train' | 'upgrades' | 'perks' | 'items';
  /** The Upgrades page it is done on. */
  page: UpgradesPage;
  icon: string;
  /** The full sentence, for the gate card. */
  text: string;
  /** A few words, for the Upgrades button's tip. */
  short: string;
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function chores(): Chore[] {
  const c = hero(game);
  const out: Chore[] = [];
  const levels = levelsReady(c);
  if (levels > 0) out.push({ id: 'level', page: 'char', icon: 'star', text: levels === 1 ? `Level ${c.level + 1} to buy with your XP` : `${levels} levels to buy with your XP`, short: plural(levels, 'level', 'levels') });
  const points = unspentPoints(c);
  if (points > 0) out.push({ id: 'points', page: 'char', icon: 'power', text: `${plural(points, 'stat point', 'stat points')} to place`, short: plural(points, 'point', 'points') });
  const skill = skillPoints(c);
  if (skill > 0) out.push({ id: 'skills', page: 'skills', icon: 'star', text: `${plural(skill, 'skill point', 'skill points')} to spend`, short: plural(skill, 'skill point', 'skill points') });
  else if (!trainProblem(c, hero(game).gold)) out.push({ id: 'train', page: 'skills', icon: 'star', text: 'Training you can pay for: a skill point', short: 'training' });
  const ready = upgradesReady(game);
  if (ready > 0) out.push({ id: 'upgrades', page: 'gear', icon: 'armor', text: `${plural(ready, 'gear upgrade', 'gear upgrades')} you can pay for`, short: plural(ready, 'upgrade', 'upgrades') });
  const perks = perksReady(game);
  if (perks > 0) out.push({ id: 'perks', page: 'hunt', icon: 'grave', text: `${plural(perks, 'perk', 'perks')} of the Hunt you can pay for`, short: plural(perks, 'perk', 'perks') });
  // An empty place with an item for it, or a rarer one of an item worn: plainly better, so worth a line (docs/specs/items.md).
  const items = itemsReady(c);
  if (items > 0) out.push({ id: 'items', page: 'items', icon: 'charm', text: items === 1 ? 'An item to wear' : `${items} items to wear`, short: plural(items, 'item', 'items') });
  return out;
}

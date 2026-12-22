/**
 * What is worth doing in the Upgrades window before the next climb (points, skill points,
 * gear upgrades, and levels and training that can be paid for), for the gate card and the build bar.
 */

import { CLASSES } from '../game/data';
import { hero, levelsReady, perksReady, skillPoints, trainProblem, unspentPoints, upgradesReady } from '../game/sim';
import { game } from '../store';
import type { UpgradesPage } from '../store';

/**
 * Something worth doing in the Upgrades window before the next climb. The gate
 * card lists them in full, each opening the window's page for it; the build
 * bar's Upgrades button counts them.
 */
export interface Chore {
  id: 'level' | 'points' | 'skills' | 'train' | 'upgrades' | 'perks';
  /** The Upgrades page it is done on. */
  page: UpgradesPage;
  icon: string;
  /** The full sentence, for the gate card. */
  text: string;
  /** A few words, for the Upgrades button's tip. */
  short: string;
  /** How many things to do it counts (levels, points, upgrades...): the Upgrades button's badge and the tabs add these up. */
  n: number;
}

/** The things waiting in the Upgrades window, all told, or on one of its pages: what every badge counts (round 4: the button counted kinds, the tabs upgrades). */
export function choreCount(list: Chore[], page?: UpgradesPage): number {
  return list.reduce((n, ch) => n + (!page || ch.page === page ? ch.n : 0), 0);
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function chores(): Chore[] {
  const c = hero(game);
  const out: Chore[] = [];
  const levels = levelsReady(c);
  if (levels > 0) out.push({ id: 'level', page: 'char', icon: 'star', text: levels === 1 ? `Level ${c.level + 1} to buy with your XP` : `${levels} levels to buy with your XP`, short: plural(levels, 'level', 'levels'), n: levels });
  const points = unspentPoints(c);
  if (points > 0) out.push({ id: 'points', page: 'char', icon: 'power', text: `${plural(points, 'stat point', 'stat points')} to place`, short: plural(points, 'point', 'points'), n: points });
  const skill = skillPoints(c);
  const word = CLASSES[c.classId].skillWord;
  if (skill > 0) out.push({ id: 'skills', page: 'skills', icon: 'star', text: `${plural(skill, `${word} point`, `${word} points`)} to spend`, short: plural(skill, `${word} point`, `${word} points`), n: skill });
  else if (!trainProblem(c, hero(game).gold)) out.push({ id: 'train', page: 'skills', icon: 'star', text: `A ${word} point to train`, short: 'training', n: 1 });
  const ready = upgradesReady(game);
  if (ready > 0) out.push({ id: 'upgrades', page: 'gear', icon: 'armor', text: `${plural(ready, 'gear upgrade', 'gear upgrades')} you can pay for`, short: plural(ready, 'upgrade', 'upgrades'), n: ready });
  const perks = perksReady(game);
  if (perks > 0) out.push({ id: 'perks', page: 'hunt', icon: 'grave', text: `${plural(perks, 'perk', 'perks')} of the Hunt you can pay for`, short: plural(perks, 'perk', 'perks'), n: perks });
  return out;
}

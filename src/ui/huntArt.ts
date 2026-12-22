/**
 * How the Hunt's perks are drawn: each perk's icon and its place in the tree on the Hunt page. A keystone wears
 * the mark of the tower whose power its phase of the final boss turns, and the boss's bar wears the same mark
 * on that phase, so the tree and the fight are read together (docs/ui-audit.md, C1 and C2).
 */

import { FINAL_PHASES } from '../game/data';
import type { PerkId } from '../game/data';

/** Each perk's icon, a sprite from `sprites.ts`. Keyed by `PerkId`, so a new perk without one does not compile. */
export const PERK_ICON: Record<PerkId, string> = {
  eye: 'lampMark',
  bane: 'power',
  sundering: 'axe',
  hexbreaker: 'rune',
  rending: 'waveSign',
  killing: 'executioner',
  warding: 'armor',
  unshaken: 'bell',
  thick: 'vial',
  clean: 'fang',
  vigil: 'laststand',
  patience: 'pilgrim',
  steady: 'health',
  breath: 'horn',
  unweighed: 'sunSign',
  stillness: 'starSign',
};

/** Each perk's place in the tree: a column (0 to 5, two a branch; halves sit between) and a row from the root down. */
export const PERK_PLACE: Record<PerkId, [col: number, row: number]> = {
  eye: [2.5, 0],
  bane: [0.5, 1],
  sundering: [0, 2],
  hexbreaker: [1, 2],
  rending: [0, 3],
  killing: [0.5, 4],
  warding: [2.5, 1],
  unshaken: [2, 2],
  thick: [3, 2],
  clean: [3, 3],
  vigil: [2.5, 4],
  patience: [4.5, 1],
  steady: [4, 2],
  breath: [5, 2],
  unweighed: [4, 3],
  stillness: [5, 3],
};

/** The icon of one of the final boss's phases (from 1): its keystone's. */
export function phaseIcon(phase: number): string {
  return PERK_ICON[FINAL_PHASES[phase - 1].keystone];
}

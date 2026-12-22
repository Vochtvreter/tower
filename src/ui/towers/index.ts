/**
 * Gathers every later tower's monster figures. A new tower file is added here once.
 */

import type { Figure } from '../lanternKit';
import { BEACON_FIGURES } from './beacon';
import { ZIGGURAT_FIGURES } from './ziggurat';
import { NEEDLE_FIGURES } from './needle';
import { SUMMIT_FIGURES } from './summit';

/**
 * The monsters of every tower after the first two, gathered from their files
 * here. A new tower adds its file and one entry below; lantern.ts and
 * sprites.ts pick them up from this.
 */
export const TOWER_FIGURES: Record<string, Figure> = { ...BEACON_FIGURES, ...ZIGGURAT_FIGURES, ...NEEDLE_FIGURES, ...SUMMIT_FIGURES };

/**
 * How each tower theme looks on the tower map: its roof and its boss mark
 * (`THEME_LOOKS`).
 */

import type { TowerTheme } from '../game/data';

/**
 * How each tower theme looks on the tower map: its roof and what marks the
 * boss room. Keyed by `TowerTheme`, so a new theme missing here does not
 * compile. The Towers screen's silhouettes are in `TowerSelect.tsx`, keyed
 * the same way; the rooms' dressing (sign, lights, the Spire's bell) is
 * `ROOM_SETS` in `scenery/sets.ts`.
 */
export interface ThemeLook {
  /** The roof on the tower map: how steeply it steps in, its two alternating colours, the eaves, and what flies from the pole. */
  roof: { step: number; colors: [string, string]; eaves: string; top: 'flag' | 'lamp' | 'star' | null };
  /** The sprite that marks the boss room on the map before it is reached; without one, a plain tag. */
  bossMark?: string;
}

export const THEME_LOOKS: Record<TowerTheme, ThemeLook> = {
  spire: {
    roof: { step: 40, colors: ['#c9414a', '#a8323a'], eaves: '#8a2832', top: 'flag' },
    bossMark: 'bell',
  },
  fangs: {
    roof: { step: 28, colors: ['#3f8f9a', '#2f6f7a'], eaves: '#245761', top: null },
  },
  beacon: {
    roof: { step: 30, colors: ['#3f6b74', '#2f5560'], eaves: '#ffd166', top: 'lamp' },
    bossMark: 'lampMark',
  },
  ziggurat: {
    roof: { step: 64, colors: ['#e0b04a', '#b8862e'], eaves: '#8a5f22', top: null },
    bossMark: 'sunMark',
  },
  needle: {
    roof: { step: 14, colors: ['#3a2d6b', '#2a2050'], eaves: '#1c1533', top: 'star' },
    bossMark: 'starMark',
  },
};

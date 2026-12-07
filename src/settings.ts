/**
 * Browser preferences (sound, music, the view to watch a climb in, how often the
 * page draws), kept apart from the save, and which view follows a climb.
 */

import { DEFAULT_FRAME_RATE, FRAME_RATES } from './frameRate';
import type { FrameRate } from './frameRate';
import type { Phase } from './game/types';

/** The two ways of watching a climb: the whole tower, or the room the climber is in. */
export type View = 'tower' | 'room';

/**
 * Preferences for this browser. They are kept apart from the save, so
 * resetting progress does not turn the sound back on.
 */
export interface Settings {
  /** Play sound effects. */
  sound: boolean;
  /** Play background music. */
  music: boolean;
  /** How loud the music is, from 0 to 100. */
  musicVolume: number;
  /** The view that follows the climb when one starts. */
  defaultView: View;
  /** Frames drawn a second: 30 leaves the computer to whatever else is open, 60 is smooth motion. */
  frameRate: FrameRate;
}

export const DEFAULT_SETTINGS: Settings = { sound: true, music: true, musicVolume: 50, defaultView: 'room', frameRate: DEFAULT_FRAME_RATE };

/** Read stored settings, falling back to the default for anything missing or odd. */
export function readSettings(raw: unknown): Settings {
  const got = raw && typeof raw === 'object' ? (raw as Partial<Record<keyof Settings, unknown>>) : {};
  return {
    sound: typeof got.sound === 'boolean' ? got.sound : DEFAULT_SETTINGS.sound,
    music: typeof got.music === 'boolean' ? got.music : DEFAULT_SETTINGS.music,
    musicVolume: typeof got.musicVolume === 'number' && Number.isFinite(got.musicVolume) ? Math.round(Math.max(0, Math.min(100, got.musicVolume))) : DEFAULT_SETTINGS.musicVolume,
    defaultView: got.defaultView === 'tower' || got.defaultView === 'room' ? got.defaultView : DEFAULT_SETTINGS.defaultView,
    frameRate: FRAME_RATES.find((r) => r === got.frameRate) ?? DEFAULT_SETTINGS.frameRate,
  };
}

/**
 * The view to switch to when the climb moves from one phase to another, or
 * null to leave the view alone. The gate is always shown on the tower, where
 * the result of the last climb is; once the climber has stepped through it,
 * the player's default view takes over.
 */
export function viewAfter(before: Phase, after: Phase, settings: Settings): View | null {
  if (before === after) return null;
  if (after === 'gate') return 'tower';
  if (before === 'intro') return settings.defaultView;
  return null;
}

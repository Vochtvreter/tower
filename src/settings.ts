/**
 * Browser preferences (sound, music, the view to watch a climb in, how often the
 * page draws, usage data), kept apart from the save, and which view follows a climb.
 */

import { DEFAULT_MOTION, MOTION_FPS } from './frameRate';
import type { Motion } from './frameRate';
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
  /**
   * How many frames the page draws a second (`MOTION_FPS`): smooth, or light to leave more of the
   * computer to whatever else is open. Stored under its own name: an earlier `frameRate` defaulted
   * to 30 for a few hours and was saved with every other setting, so it is not read.
   */
  motion: Motion;
  /** When the face-off before the final boss plays in full: every attempt, a climber's first, or never (then an attempt starts at once). */
  faceoff: FaceoffPlays;
  /** Which of the enemy's numbers float up in the room: every hit, its crits only, or none (words, gold and the climber's numbers always do). */
  numbers: DamageNumbers;
  /** How the game's pages are reached (docs/specs/menu.md): the one Upgrades window, or one of the three menus being tried. */
  menu: MenuStyle;
  /** Record how the UI is used (src/usage.ts): kept in this browser, and sent if the build names a collector. */
  usage: boolean;
}

/** The ways to the game's pages: `classic` is the Upgrades window holding every page; the others are the menu designs under test. */
export type MenuStyle = 'classic' | 'hub' | 'drawer' | 'dock';
export const MENU_STYLES: MenuStyle[] = ['classic', 'hub', 'drawer', 'dock'];

/** The enemy's numbers that float in the room (Blood Moon round 2, owner's call O4: the column is loud for some). */
export type DamageNumbers = 'all' | 'crits' | 'off';

/** How much of the face-off plays before an attempt on the final boss. */
export type FaceoffPlays = 'always' | 'first' | 'never';

export const DEFAULT_SETTINGS: Settings = { sound: true, music: true, musicVolume: 50, defaultView: 'room', motion: DEFAULT_MOTION, faceoff: 'first', numbers: 'all', menu: 'classic', usage: true };

/**
 * Read stored settings, falling back to the default for anything missing or odd.
 * `optOut`: the browser asks sites not to track (Global Privacy Control or Do Not
 * Track), so usage data starts off until the player switches it on.
 */
export function readSettings(raw: unknown, optOut = false): Settings {
  const got = raw && typeof raw === 'object' ? (raw as Partial<Record<keyof Settings, unknown>>) : {};
  return {
    sound: typeof got.sound === 'boolean' ? got.sound : DEFAULT_SETTINGS.sound,
    music: typeof got.music === 'boolean' ? got.music : DEFAULT_SETTINGS.music,
    musicVolume: typeof got.musicVolume === 'number' && Number.isFinite(got.musicVolume) ? Math.round(Math.max(0, Math.min(100, got.musicVolume))) : DEFAULT_SETTINGS.musicVolume,
    defaultView: got.defaultView === 'tower' || got.defaultView === 'room' ? got.defaultView : DEFAULT_SETTINGS.defaultView,
    motion: typeof got.motion === 'string' && got.motion in MOTION_FPS ? (got.motion as Motion) : DEFAULT_SETTINGS.motion,
    faceoff: got.faceoff === 'always' || got.faceoff === 'first' || got.faceoff === 'never' ? got.faceoff : DEFAULT_SETTINGS.faceoff,
    numbers: got.numbers === 'all' || got.numbers === 'crits' || got.numbers === 'off' ? got.numbers : DEFAULT_SETTINGS.numbers,
    menu: MENU_STYLES.includes(got.menu as MenuStyle) ? (got.menu as MenuStyle) : DEFAULT_SETTINGS.menu,
    usage: typeof got.usage === 'boolean' ? got.usage : DEFAULT_SETTINGS.usage && !optOut,
  };
}

/**
 * The view to switch to when the climb moves from one phase to another, or
 * null to leave the view alone. Once the climber has stepped through the gate
 * the camera goes to the view the player last picked with the Tower and Room
 * buttons (`chosen`), or until they pick one, to the default view. Nothing
 * else moves it: both views show the gate (the map its card, the room its
 * bar), so a climb's end leaves the camera where it is (docs/ui-audit.md, N3).
 */
export function viewAfter(before: Phase, after: Phase, settings: Settings, chosen: View | null = null): View | null {
  if (before === after || before !== 'intro') return null;
  return chosen ?? settings.defaultView;
}

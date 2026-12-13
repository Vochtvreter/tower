/**
 * Saving and what stops the game: `saveNow` (only while this tab plays and no
 * notice is up), `act` (every player action: do it, save, redraw), the stored
 * save for copying out or replacing, and `crash`.
 */

import { underwayOf } from '../game/sim';
import type { Save } from '../game/types';
import { SAVE_KEY, backUp } from '../persist';
import { notify } from './redraw';
import { noteBuys } from './usage';
import { STAMP_KEY, game, live, presence, setTab, storage, ui } from './state';

export function saveNow() {
  if (!live()) return;
  try {
    // The climb underway goes beside it, so that closing the game does not lose it (`settleUnderway`).
    const c = game.save.classId ? game.save.chars[game.save.classId] : null;
    const underway = c ? underwayOf(game, ui.climbStart?.level ?? c.level) : undefined;
    storage()?.setItem(SAVE_KEY, JSON.stringify(underway ? { ...game.save, underway } : game.save));
    storage()?.setItem(STAMP_KEY, JSON.stringify({ savedAt: Date.now(), seenAt: presence.seenAt }));
  } catch {
    /* storage unavailable: the game still runs, it just will not persist */
  }
}

/** The save as stored, for copying out: what a reload would bring back. Falls back to the save in play. */
export function storedSaveText(): string {
  try {
    const raw = storage()?.getItem(SAVE_KEY);
    if (raw) return raw;
  } catch {
    /* fall through */
  }
  return JSON.stringify(game.save);
}

/** The unreadable save was dealt with (copied, or given up): start over with a fresh one. */
export function startOverFromBroken() {
  if (ui.notice?.kind !== 'broken') return;
  ui.notice = null;
  saveNow();
  notify();
}

/** Put a save the player pasted in place of the one in play, keeping a backup of the old one, and reload. */
export function replaceSave(save: Save): boolean {
  const store = storage();
  if (!store || !live()) return false;
  saveNow();
  if (!backUp(store, storedSaveText(), Date.now())) return false;
  try {
    store.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    return false;
  }
  // Stop here: nothing in this page may save over the new save before the reload.
  setTab('checking');
  location.reload();
  return true;
}

/** The game cannot go on: stop it where it stands and say so. The last save stays as it was. */
export function crash(error: unknown) {
  if (ui.notice?.kind === 'crash') return;
  console.error(error);
  ui.notice = { kind: 'crash', message: error instanceof Error ? error.message : String(error) };
  ui.upgrades = null;
  ui.settingsOpen = false;
  ui.tip = null;
  notify();
}

/** Run a player action, then persist and redraw. The gate's countdown runs on (the owner's call: activity never restarts it). */
export function act(fn: () => void) {
  fn();
  noteBuys();
  saveNow();
  notify();
}

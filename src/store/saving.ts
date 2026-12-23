/**
 * Saving and what stops the game: `saveNow` (only while this tab plays and no
 * notice is up), `act` (every player action: do it, save, redraw) and `look`
 * (the same for what only changes what the page shows), the stored save for
 * copying out or replacing (what the player has found is kept, `keepFound`), and
 * `crash`.
 */

import { findClass, underwayOf } from '../game/sim';
import type { ClimbRecord, Save } from '../game/types';
import { SAVE_KEY, backUp } from '../persist';
import type { SaveStorage } from '../persist';
import { USAGE_KEY } from '../usage';
import { notify, notifySoon } from './redraw';
import { noteBuys } from './usage';
import { STAMP_KEY, game, live, presence, setTab, storage, ui } from './state';
import { toast } from './tips';

/**
 * The climb history as text. It is nearly all of a late save (`CLIMBS_KEPT` climbs in each tower) and changes only as
 * a climb is recorded at its end (`recordClimb`), so it is written out again then, not at every save.
 */
let history: { climbs: ClimbRecord[]; count: number; last: ClimbRecord | undefined; text: string } | null = null;

function historyText(climbs: ClimbRecord[]): string {
  const last = climbs[climbs.length - 1];
  if (history?.climbs !== climbs || history.count !== climbs.length || history.last !== last) history = { climbs, count: climbs.length, last, text: JSON.stringify(climbs) };
  return history.text;
}

/** Include the live climb even when the browser will not accept another write. */
function snapshot(): string {
  const c = game.save.classId ? game.save.chars[game.save.classId] : null;
  const underway = c ? underwayOf(game, ui.climbStart?.level ?? c.level) : undefined;
  const { climbs, ...rest } = game.save;
  return `${JSON.stringify(underway ? { ...rest, underway } : rest).slice(0, -1)},"climbs":${historyText(climbs)}}`;
}

function warn(message: string | null) {
  if (ui.saveWarning === message) return;
  ui.saveWarning = message;
  notifySoon();
}

/** Write the save down; whether it was. With no room left for it, the usage log makes way: progress goes before a diagnostic. */
function writeSave(store: SaveStorage): boolean {
  const text = snapshot();
  try {
    store.setItem(SAVE_KEY, text);
    return true;
  } catch {
    try {
      store.removeItem(USAGE_KEY);
      store.setItem(SAVE_KEY, text);
      return true;
    } catch {
      return false;
    }
  }
}

export function saveNow() {
  if (!live()) return;
  const store = storage();
  if (!store || !writeSave(store)) return warn('Progress is not saving. Use Copy save in Settings before leaving.');
  try {
    // Time away that is not paid yet stays owed from when it began, whatever is saved meanwhile.
    store.setItem(STAMP_KEY, JSON.stringify(presence.owed ?? { savedAt: Date.now(), seenAt: presence.seenAt }));
    warn(null);
  } catch {
    // A previous timestamp would pay again for time this snapshot already played.
    try {
      store.removeItem(STAMP_KEY);
    } catch {
      /* Storage access was revoked. */
    }
    warn('Progress saved. Time away may be inaccurate until storage recovers.');
  }
}

/** Copy the current game while playing. After a crash prefer the last persisted snapshot. */
export function storedSaveText(): string {
  if (live()) return snapshot();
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

/** The secret classes the player has found go along to a save that takes this one's place: they are theirs for good (docs/specs/clown.md, C3). */
export function keepFound(from: Save, to: Save) {
  for (const id of from.found ?? []) findClass(to, id);
}

/** Put a save the player pasted in place of the one in play, keeping a backup of the old one, and reload. */
export function replaceSave(save: Save): boolean {
  const store = storage();
  if (!store || !live()) return false;
  if (!backUp(store, snapshot(), Date.now())) return false;
  keepFound(game.save, save);
  try {
    store.setItem(SAVE_KEY, JSON.stringify(save));
    // Time this game was away for is not owed to the one put in its place.
    store.removeItem(STAMP_KEY);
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

/**
 * Whether a change to the game has to wait, since the climbs of a long absence are being counted (store/away.ts): what
 * the climber holds is about to move, and nothing new may be given the time that has passed. It is a matter of
 * moments, so the player is told and presses again. `act` asks it; ask it first where more happens around one.
 */
export function waitsForCount(): boolean {
  if (!ui.counting) return false;
  toast('One moment: the climbs you missed are being counted.');
  return true;
}

/**
 * Run a player action, then persist and redraw. The gate's countdown runs on (the owner's call: activity never
 * restarts it). Says whether it ran: not while the climbs of time away are counted (`waitsForCount`).
 */
export function act(fn: () => void): boolean {
  if (waitsForCount()) return false;
  look(fn);
  return true;
}

/** As `act`, for what only changes what the page shows (a window, a page, a pick): it never waits for a count. */
export function look(fn: () => void) {
  fn();
  noteBuys();
  saveNow();
  notify();
}

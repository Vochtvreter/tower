/**
 * Reading the save from storage, and keeping it safe. Nothing here throws away
 * progress: a save that cannot be read, or is from a game that is gone, is
 * copied to a backup key before anything else may be written over it, and one
 * from a newer version of the game is left alone (see `store/state.ts` for how
 * the game then stops saving).
 */

import { SAVE_VERSION, isRetired, migrateSave } from './game/sim';
import type { Save } from './game/types';

export const SAVE_KEY = 'tower-save-v1';
/** Backups are kept under this prefix followed by the time they were made. */
export const BACKUP_PREFIX = 'tower-save-backup-';
/** Older backups than the newest few are let go, so they cannot fill the browser's storage. */
const BACKUPS_KEPT = 3;

/** The parts of `localStorage` used here, so tests can hand in a plain object. */
export type SaveStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

/** What reading a save turned up. */
export type ReadResult =
  | { kind: 'none' }
  /** `from` is the version the save was written in, before it was brought up to date. */
  | { kind: 'ok'; save: Save; from: number }
  /** A save this game knows how to read only once it is updated. Never write over it. */
  | { kind: 'newer'; version: number; raw: string }
  /** A save from before `OLDEST_SAVE`: its game is gone. Back it up, then start over. */
  | { kind: 'retired'; raw: string }
  /** Text that is no save this game can use. */
  | { kind: 'broken'; raw: string };

/** Make sense of a save's text: the stored save on load, or one the player pastes in. */
export function parseSave(raw: string): ReadResult {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { kind: 'broken', raw };
  }
  const version = (data as { version?: unknown } | null)?.version;
  if (typeof version === 'number' && version > SAVE_VERSION) return { kind: 'newer', version, raw };
  if (isRetired(data)) return { kind: 'retired', raw };
  try {
    const save = migrateSave(data);
    return save ? { kind: 'ok', save, from: typeof version === 'number' ? version : 0 } : { kind: 'broken', raw };
  } catch {
    return { kind: 'broken', raw };
  }
}

/** Read the stored save. Storage that cannot be reached at all counts as no save. */
export function readSave(store: SaveStorage | null): ReadResult {
  let raw: string | null = null;
  try {
    raw = store?.getItem(SAVE_KEY) ?? null;
  } catch {
    raw = null;
  }
  return raw === null ? { kind: 'none' } : parseSave(raw);
}

/** Every backup key, newest first. */
export function backupKeys(store: SaveStorage): string[] {
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (key?.startsWith(BACKUP_PREFIX)) keys.push(key);
  }
  const stamp = (key: string) => Number(key.slice(BACKUP_PREFIX.length)) || 0;
  return keys.sort((a, b) => stamp(b) - stamp(a));
}

/**
 * Copy a save's text to a new backup key and let the oldest backups go.
 * Returns the key, or null if it could not be written (the caller must then
 * not write over the original). A text already backed up keeps its key: a
 * save that cannot be read is met again at every reload, and a copy each time
 * would push out the older, different backups.
 */
export function backUp(store: SaveStorage | null, raw: string, now: number): string | null {
  if (!store) return null;
  let key = `${BACKUP_PREFIX}${now}`;
  try {
    const had = backupKeys(store).find((k) => store.getItem(k) === raw);
    if (had) return had;
    // Never replace an older backup, even one made the same millisecond.
    while (store.getItem(key) !== null) key = `${BACKUP_PREFIX}${++now}`;
    store.setItem(key, raw);
  } catch {
    return null;
  }
  try {
    for (const old of backupKeys(store).slice(BACKUPS_KEPT)) store.removeItem(old);
  } catch {
    /* an old backup that stays is no harm */
  }
  return key;
}

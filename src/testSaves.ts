/** For tests: a save as it was written before progress became each climber's own (`OWN_SINCE`), to read back through `migrateSave`. */

import type { Save } from './game/types';

/**
 * A copy of `save` in the shape of an older version: the gold, towers,
 * standing place, hunts and firsts of the climber it plays (the knight's
 * when no class is chosen) held once for the whole save, and no account
 * record. Loosely typed: tests go on to break it further.
 */
export function sharedSave(save: Save, version: number): any {
  const old = JSON.parse(JSON.stringify(save));
  const from = old.chars[old.classId ?? 'knight'];
  for (const key of ['gold', 'towerId', 'towers', 'hunt', 'firsts']) if (from[key] !== undefined) old[key] = from[key];
  for (const c of Object.values<any>(old.chars)) for (const key of ['gold', 'towerId', 'towers', 'hunt', 'firsts']) delete c[key];
  delete old.cleared;
  old.version = version;
  return old;
}

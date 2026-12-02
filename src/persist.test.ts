import { describe, expect, it } from 'vitest';
import { SAVE_VERSION, newSave } from './game/sim';
import { BACKUP_PREFIX, SAVE_KEY, backUp, backupKeys, parseSave, readSave } from './persist';
import type { SaveStorage } from './persist';

/** A stand-in for localStorage. */
function memory(entries: Record<string, string> = {}, full = false): SaveStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(entries));
  return {
    data,
    get length() {
      return data.size;
    },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (full) throw new Error('QuotaExceededError');
      data.set(k, v);
    },
    removeItem: (k: string) => void data.delete(k),
  };
}

describe('reading the save', () => {
  it('finds nothing in an empty browser, or where storage is out of reach', () => {
    expect(readSave(memory()).kind).toBe('none');
    expect(readSave(null).kind).toBe('none');
  });

  it('reads back a save it wrote', () => {
    const save = newSave(42);
    const read = readSave(memory({ [SAVE_KEY]: JSON.stringify(save) }));
    expect(read.kind).toBe('ok');
    expect(read.kind === 'ok' && read.save.seed).toBe(42);
  });

  it('leaves a save from a newer version alone, and says so', () => {
    const raw = JSON.stringify({ ...newSave(1), version: SAVE_VERSION + 1 });
    const read = parseSave(raw);
    expect(read).toEqual({ kind: 'newer', version: SAVE_VERSION + 1, raw });
  });

  it('calls a save broken, without throwing, whatever is wrong with it', () => {
    expect(parseSave('{not json').kind).toBe('broken');
    expect(parseSave('null').kind).toBe('broken');
    expect(parseSave('{"version": 6}').kind).toBe('broken');
    // A climber that is not an object makes the old level migration throw.
    const odd = { ...newSave(1), version: 1, chars: { knight: 5, spellwright: 5 } };
    expect(parseSave(JSON.stringify(odd)).kind).toBe('broken');
  });

  it('forgets a class it does not know instead of failing on it later', () => {
    const raw = JSON.stringify({ ...newSave(1), classId: 'bard' });
    const read = parseSave(raw);
    expect(read.kind === 'ok' && read.save.classId).toBe(null);
  });
});

describe('backups', () => {
  it('copies the text to a new key and never replaces an older backup', () => {
    const store = memory();
    const a = backUp(store, 'first', 1000);
    const b = backUp(store, 'second', 1000);
    expect(a).toBe(`${BACKUP_PREFIX}1000`);
    expect(b).not.toBe(a);
    expect(store.getItem(a!)).toBe('first');
    expect(store.getItem(b!)).toBe('second');
  });

  it('keeps the newest three and leaves everything else alone', () => {
    const store = memory({ [SAVE_KEY]: 'the save', other: 'x' });
    for (let t = 1; t <= 5; t++) backUp(store, `backup ${t}`, t * 1000);
    expect(backupKeys(store).map((k) => store.getItem(k))).toEqual(['backup 5', 'backup 4', 'backup 3']);
    expect(store.getItem(SAVE_KEY)).toBe('the save');
    expect(store.getItem('other')).toBe('x');
  });

  it('reports a backup it could not write, so the original is not written over', () => {
    expect(backUp(memory({}, true), 'text', 1)).toBeNull();
    expect(backUp(null, 'text', 1)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { BAND_RANKS, CLASSES, GEAR_LINES, LEVEL_CAP, SIG_STEPS, xpToNext } from './game/data';
import { SAVE_VERSION, newCharacter, newSave } from './game/sim';
import type { ClassId, Save } from './game/types';
import { PIECES } from './game/types';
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
    expect(parseSave(JSON.stringify({ ...newSave(1), chars: 'nobody' })).kind).toBe('broken');
    expect(parseSave(JSON.stringify({ ...newSave(1), towers: [] })).kind).toBe('broken');
  });

  it('turns a save from before gear was raised with materials into one with gear', () => {
    // Version 8: found items, worn by slot; a collection, an item counter and drop pity on the save.
    const old = newSave(1) as unknown as Record<string, unknown>;
    const climber = (classId: ClassId, level: number, equipment: Record<string, unknown>) => {
      const { form: _form, ranks: _ranks, sig: _sig, reforged: _reforged, mats: _mats, dry: _dry, ...rest } = newCharacter(classId);
      return { ...rest, level, equipment };
    };
    old.version = 8;
    old.classId = 'knight';
    old.collection = [{ id: 3, base: 'axe', rarity: 'rare', tier: 2 }];
    old.nextItemId = 4;
    old.pity = 2;
    old.towers = { crooked: { best: 12, cleared: true, lastDeath: null }, fangs: { best: 6, cleared: false, lastDeath: null } };
    old.chars = {
      // Wears an axe and a buckler, and a trinket the game no longer has; cleared the first tower and half the second.
      knight: climber('knight', 20, { weapon: { id: 3, base: 'axe', rarity: 'rare', tier: 2 }, offhand: { id: 2, base: 'buckler', rarity: 'common', tier: 1 }, trinket: { id: 1, base: 'charm', rarity: 'common', tier: 1 } }),
      // Never played.
      spellwright: climber('spellwright', 1, {}),
    };
    const read = parseSave(JSON.stringify(old));
    expect(read.kind).toBe('ok');
    if (read.kind !== 'ok') return;
    const save = read.save as Save & Record<string, unknown>;
    expect(save.version).toBe(SAVE_VERSION);
    for (const gone of ['collection', 'nextItemId', 'pity']) expect(save[gone], gone).toBeUndefined();
    const { knight, spellwright } = save.chars;
    for (const c of [knight, spellwright]) expect((c as unknown as Record<string, unknown>).equipment).toBeUndefined();
    // Forms follow what was worn; a piece with nothing worn (or nothing the game still has) keeps the class's own.
    expect(knight.form).toEqual({ weapon: 'axe', offhand: 'buckler', armor: CLASSES.knight.gear.armor });
    // Level 20 on the old curve (260 x level^1.7 past the first): its experience buys what it can on today's, and the rest is banked.
    let xp = 100;
    for (let l = 2; l < 20; l++) xp += Math.round(260 * Math.pow(l, 1.7));
    let level = 1;
    while (level < LEVEL_CAP && xp >= xpToNext(level)) xp -= xpToNext(level++);
    expect(level).toBeGreaterThan(1);
    expect(level).toBeLessThan(20);
    expect(knight.level).toBe(level);
    expect(knight.xp).toBe(xp);
    // The cleared tower's whole band, and half of the next for the six floors of twelve beaten there.
    const rank = BAND_RANKS + Math.floor((BAND_RANKS * 6) / 12);
    expect(knight.ranks).toEqual(Object.fromEntries(GEAR_LINES.knight.map((l) => [l.id, rank])));
    for (const piece of PIECES) {
      expect(knight.sig[piece]).toBe(SIG_STEPS);
      expect(knight.reforged[piece]).toBe(1);
    }
    expect(knight.mats).toEqual({});
    expect(knight.dry).toEqual({});
    // A climber who never climbed starts as a new one does.
    expect(spellwright).toEqual(newCharacter('spellwright'));
    // Reading it again changes nothing more.
    expect(parseSave(JSON.stringify(save))).toEqual({ kind: 'ok', save });
  });

  it('gives a class the save has no climber for a new one, and mends a climber it can read', () => {
    const save = newSave(1) as unknown as Record<string, unknown>;
    save.chars = { knight: { level: 'x', xp: -5, points: { health: 2, armor: 'lots' }, skills: ['cleave'] }, spellwright: 5 };
    save.gold = null;
    save.towers = { crooked: { best: 3, cleared: 'yes' } };
    const read = parseSave(JSON.stringify(save));
    expect(read.kind).toBe('ok');
    if (read.kind !== 'ok') return;
    const { knight, spellwright } = read.save.chars;
    // Level 1 has no points to spend, so the two in health go.
    expect(knight).toMatchObject({ classId: 'knight', level: 1, xp: 0, points: { health: 0, armor: 0, power: 0, speed: 0 } });
    expect(spellwright).toMatchObject({ classId: 'spellwright', level: 1, xp: 0 });
    expect(read.save.gold).toBe(0);
    expect(read.save.towers.crooked).toEqual({ best: 3, cleared: false, lastDeath: null });
    expect(read.save.towers.fangs).toEqual({ best: 0, cleared: false, lastDeath: null });
  });

  it('shrinks more points than the level gives to fit, keeping their shape', () => {
    const save = newSave(1);
    save.chars.knight.level = 3;
    save.chars.knight.points = { health: 40, armor: 20, power: 0, speed: 0 };
    const read = parseSave(JSON.stringify(save));
    expect(read.kind === 'ok' && read.save.chars.knight.points).toEqual({ health: 1, armor: 1, power: 0, speed: 0 });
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

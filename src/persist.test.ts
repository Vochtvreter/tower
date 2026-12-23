import { sharedSave } from './testSaves';
import { describe, expect, it, vi } from 'vitest';
import { GEAR_LINES, LEVEL_CAP, TOWER_MATS, TOWER_ORDER, SET_ONE_ORDER } from './game/data';
import { replaceSave, saveNow, storedSaveText } from './store/saving';
import { game, ui, setTab, STAMP_KEY } from './store/state';
import { beginClimb, CLIMBS_KEPT, chooseClass, classesShown, enterTower, findClass, recordClimb, LONG_BANDS_SINCE, OLDEST_SAVE, OWN_SINCE, SAVE_VERSION, bandRanks, bandStart, bandTop, longBandRank, maxRank, migrateSave, newSave } from './game/sim';
import { BACKUP_PREFIX, SAVE_KEY, backUp, backupKeys, parseSave, readSave } from './persist';
import type { SaveStorage } from './persist';
import type { ClimbRecord, Save } from './game/types';
import { USAGE_KEY } from './usage';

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
  it('exports the live climb during a write failure and clears the warning on recovery', () => {
    const previous = { ...game };
    const stale = JSON.stringify(newSave(1));
    try {
      game.save = newSave(2);
      chooseClass(game, 'knight');
      enterTower(game);
      beginClimb(game);
      setTab('here');
      for (const storage of [memory({ [SAVE_KEY]: stale }, true), undefined]) {
        vi.stubGlobal('localStorage', storage);
        saveNow();
        expect(ui.saveWarning).toBeTruthy();
        expect(JSON.parse(storedSaveText())).toMatchObject({ runCount: 1, underway: { floor: 0 } });
      }
      const store = memory({ [STAMP_KEY]: 'old' });
      vi.stubGlobal('localStorage', store);
      const put = store.setItem;
      store.setItem = (key, value) => {
        if (key === STAMP_KEY) throw new Error('quota');
        put(key, value);
      };
      saveNow();
      expect(ui.saveWarning).toMatch(/Time away/);
      expect(store.getItem(STAMP_KEY)).toBeNull();
      store.setItem = put;
      saveNow();
      expect(ui.saveWarning).toBeNull();
      expect(store.getItem(SAVE_KEY)).toBe(storedSaveText());
    } finally {
      vi.unstubAllGlobals();
      Object.assign(game, previous);
      setTab('checking');
      ui.saveWarning = null;
    }
  });

  it('stores the whole climb history, as it is recorded, its oldest climbs go and another save is put in play', () => {
    const previous = { ...game };
    const whole = () => JSON.parse(JSON.stringify(game.save)) as Save;
    const climb = (n: number): ClimbRecord => ({ n, classId: 'knight', towerId: SET_ONE_ORDER[0], level: 1, outcome: 'fell', depth: 1, floor: 1, roomName: 'Hall', foe: null, time: 9, gold: 1, xp: 1, kills: 1, newBest: false, build: 'x' });
    try {
      game.save = newSave(3);
      chooseClass(game, 'knight');
      enterTower(game);
      setTab('here');
      expect(JSON.parse(storedSaveText())).toEqual(whole());
      for (let n = 1; n <= CLIMBS_KEPT + 3; n++) {
        recordClimb(game.save, climb(n));
        game.save.runCount = n;
        const stored = JSON.parse(storedSaveText()) as Save;
        expect(stored.climbs.map((r) => r.n)).toEqual(game.save.climbs.map((r) => r.n));
        expect(stored.runCount).toBe(n);
      }
      expect(JSON.parse(storedSaveText())).toEqual(whole());
      // Another save with as many climbs: its own history goes with it.
      game.save = { ...newSave(4), classId: 'knight', chars: game.save.chars, climbs: game.save.climbs.map((r) => ({ ...r, gold: 77 })) };
      expect((JSON.parse(storedSaveText()) as Save).climbs[0].gold).toBe(77);
      expect(parseSave(storedSaveText()).kind).toBe('ok');
    } finally {
      Object.assign(game, previous);
      setTab('checking');
    }
  });

  it('writes the save where there is no room for it and the usage log: the log goes', () => {
    const previous = { ...game };
    try {
      game.save = newSave(2);
      chooseClass(game, 'knight');
      enterTower(game);
      setTab('here');
      const store = memory({ [USAGE_KEY]: 'x'.repeat(5000), other: 'x' });
      const put = store.setItem;
      const room = 5100;
      store.setItem = (key, value) => {
        const rest = [...store.data].reduce((n, [k, v]) => n + (k === key ? 0 : k.length + v.length), 0);
        if (rest + key.length + value.length > room) throw new Error('QuotaExceededError');
        put(key, value);
      };
      vi.stubGlobal('localStorage', store);
      expect(storedSaveText().length).toBeGreaterThan(room - 5000);
      saveNow();
      expect(ui.saveWarning).toBeNull();
      expect(store.getItem(SAVE_KEY)).toBe(storedSaveText());
      expect(store.getItem(USAGE_KEY)).toBeNull();
      expect(store.getItem('other')).toBe('x');
    } finally {
      vi.unstubAllGlobals();
      Object.assign(game, previous);
      setTab('checking');
      ui.saveWarning = null;
    }
  });

  it('puts a loaded save in place of the one in play, which is backed up, and keeps whom the player has found', () => {
    const previous = { ...game };
    const store = memory();
    const reload = vi.fn();
    vi.stubGlobal('localStorage', store);
    vi.stubGlobal('location', { reload });
    try {
      setTab('here');
      // Found here, and unknown to the save put in its place: he is the player's, so he comes along.
      game.save = newSave(2);
      findClass(game.save, 'clown');
      const loaded = parseSave(JSON.stringify(newSave(7)));
      expect(loaded.kind === 'ok' && classesShown(loaded.save)).not.toContain('clown');
      expect(loaded.kind === 'ok' && replaceSave(loaded.save)).toBe(true);
      expect(reload).toHaveBeenCalledTimes(1);
      const inPlace = readSave(store);
      expect(inPlace.kind === 'ok' && inPlace.save).toMatchObject({ seed: 7, found: ['clown'] });
      expect(parseSave(store.getItem(backupKeys(store)[0])!)).toMatchObject({ kind: 'ok', save: { seed: 2, found: ['clown'] } });
      // The other way round he is in the save already; and with nobody found, nobody is.
      game.save = newSave(3);
      setTab('here');
      if (inPlace.kind === 'ok') replaceSave(inPlace.save);
      expect(readSave(store)).toMatchObject({ kind: 'ok', save: { seed: 7, found: ['clown'] } });
      setTab('here');
      replaceSave(newSave(8));
      const none = readSave(store);
      expect(none.kind === 'ok' && none.save.seed).toBe(8);
      expect(none.kind === 'ok' && classesShown(none.save)).not.toContain('clown');
    } finally {
      vi.unstubAllGlobals();
      Object.assign(game, previous);
      setTab('checking');
      ui.saveWarning = null;
    }
  });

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
    expect(parseSave(JSON.stringify({ ...newSave(1), chars: 'nobody' })).kind).toBe('broken');
    expect(parseSave(JSON.stringify({ ...sharedSave(newSave(1), OWN_SINCE - 1), towers: [] })).kind).toBe('broken');
  });

  it('backs up a save from before the oldest version it reads, instead of reading it', () => {
    for (let version = 1; version < OLDEST_SAVE; version++) {
      const raw = JSON.stringify({ ...newSave(1), version });
      expect(parseSave(raw), `version ${version}`).toEqual({ kind: 'retired', raw });
      expect(migrateSave(JSON.parse(raw)), `version ${version}`).toBeNull();
    }
    // Only the version says so: the rest of an old save need not be readable.
    expect(parseSave('{"version": 6}').kind).toBe('retired');
    expect(parseSave(JSON.stringify({ version: 11, equipment: {}, tree: [] })).kind).toBe('retired');
    // A version that is no number, or no version at all, is broken, not retired.
    expect(parseSave(JSON.stringify({ ...newSave(1), version: '11' })).kind).toBe('broken');
    expect(parseSave(JSON.stringify({ ...newSave(1), version: 0 })).kind).toBe('broken');
  });

  it('reads a save of this version back as it was written, and changes nothing on a second read', () => {
    const save = newSave(7);
    const knight = save.chars.knight;
    knight.level = 4;
    knight.xp = 123;
    knight.points = { health: 1, armor: 0, power: 1, speed: 0, wisdom: 0, luck: 0 };
    knight.ranks = { [GEAR_LINES.knight[0].id]: 3 };
    knight.tiers = { weapon: 1, offhand: 0, armor: 0 };
    knight.mats = { [TOWER_MATS.crooked.rare]: 2 };
    knight.gold = 500;
    const read = parseSave(JSON.stringify(save));
    expect(read).toEqual({ kind: 'ok', save, from: SAVE_VERSION });
    if (read.kind !== 'ok') return;
    expect(read.save.version).toBe(SAVE_VERSION);
    expect(parseSave(JSON.stringify(read.save))).toEqual(read);
  });

  it('keeps a version 12 save\'s reforges as its pieces\' tiers', () => {
    const save = sharedSave(newSave(3), 12) as { version: number; chars: Record<string, Record<string, unknown>> };
    delete save.chars.knight.tiers;
    save.chars.knight.reforged = { weapon: 2, offhand: 1, armor: 0 };
    const read = parseSave(JSON.stringify(save));
    expect(read.kind).toBe('ok');
    if (read.kind !== 'ok') return;
    expect(read.save.version).toBe(SAVE_VERSION);
    expect(read.save.chars.knight.tiers).toEqual({ weapon: 2, offhand: 1, armor: 0 });
    expect(read.save.chars.knight).not.toHaveProperty('reforged');
    expect(read.save.chars.spellwright.tiers).toEqual({ weapon: 0, offhand: 0, armor: 0 });
  });

  it('keeps every line\'s place in its band when an older save meets the longer bands', () => {
    const save = sharedSave(newSave(3), LONG_BANDS_SINCE - 1) as { version: number; chars: Record<string, { ranks: Record<string, number>; tiers: Record<string, number> }> };
    const [a, b, c, d, e] = GEAR_LINES.knight;
    save.chars.knight.tiers = { weapon: 5, offhand: 5, armor: 5 };
    // The first band's top, the third's, three ranks of five into the last band, two past it, and one rank.
    save.chars.knight.ranks = { [a.id]: 5, [b.id]: 15, [c.id]: 23, [d.id]: 27, [e.id]: 1 };
    const read = parseSave(JSON.stringify(save));
    expect(read.kind).toBe('ok');
    if (read.kind !== 'ok') return;
    expect(read.save.chars.knight.ranks).toEqual({ [a.id]: bandTop(1), [b.id]: bandTop(3), [c.id]: bandTop(4) + Math.ceil((3 * bandRanks(5)) / 5), [d.id]: bandTop(5) + 2, [e.id]: 1 });
    // No rank is lost, a later rank never lands under an earlier one, and a save of this version is left alone.
    for (let old = 1; old <= 40; old++) expect(longBandRank(old), `rank ${old}`).toBeGreaterThanOrEqual(Math.max(old, longBandRank(old - 1)));
    // The old last rank is the end of the first set's ranks: the Blood Moon's bands come after it.
    expect(longBandRank(40)).toBe(bandStart(SET_ONE_ORDER.length + 1));
    const again = parseSave(JSON.stringify(read.save));
    expect(again.kind === 'ok' && again.save.chars.knight.ranks).toEqual(read.save.chars.knight.ranks);
  });

  it('puts right the gear and level of a broken climber of this version', () => {
    const save = newSave(1);
    const knight = save.chars.knight as unknown as Record<string, unknown>;
    const [a, b] = GEAR_LINES.knight;
    knight.level = LEVEL_CAP + 50;
    knight.ranks = { [a.id]: maxRank() + 10, [b.id]: -3, nonsense: 4 };
    knight.tiers = { weapon: 99, offhand: 'x' };
    knight.mats = { [TOWER_MATS.crooked.rare]: 2, 'no such stone': 5, [TOWER_MATS.crooked.boss]: -1 };
    const read = parseSave(JSON.stringify(save));
    expect(read.kind).toBe('ok');
    if (read.kind !== 'ok') return;
    const c = read.save.chars.knight;
    expect(c.level).toBe(LEVEL_CAP);
    // Ranks within what can be bought, only for the class's own lines; none is no entry.
    expect(c.ranks).toEqual({ [a.id]: maxRank() });
    expect(c.tiers).toEqual({ weapon: TOWER_ORDER.length, offhand: 0, armor: 0 });
    // Only materials the game knows, in whole positive counts.
    expect(c.mats).toEqual({ [TOWER_MATS.crooked.rare]: 2 });
  });

  it('gives a class the save has no climber for a new one, and mends a climber it can read', () => {
    const save = newSave(1) as unknown as Record<string, unknown>;
    save.chars = { knight: { level: 'x', xp: -5, points: { health: 2, armor: 'lots' }, skills: ['cleave'], gold: null, towers: { crooked: { best: 3, cleared: 'yes' } } }, spellwright: 5 };
    const read = parseSave(JSON.stringify(save));
    expect(read.kind).toBe('ok');
    if (read.kind !== 'ok') return;
    const { knight, spellwright } = read.save.chars;
    // Level 1 has no points to spend, so the two in health go.
    expect(knight).toMatchObject({ classId: 'knight', level: 1, xp: 0, points: { health: 0, armor: 0, power: 0, speed: 0 } });
    expect(spellwright).toMatchObject({ classId: 'spellwright', level: 1, xp: 0 });
    expect(knight.gold).toBe(0);
    expect(knight.towers.crooked).toEqual({ best: 3, cleared: false, lastDeath: null });
    expect(knight.towers.fangs).toEqual({ best: 0, cleared: false, lastDeath: null });
  });

  it('sends back every point when more are spent than the level gives, so they can be placed again', () => {
    const save = newSave(1);
    save.chars.knight.level = 3;
    save.chars.knight.points = { health: 40, armor: 20, power: 0, speed: 0, wisdom: 0, luck: 0 };
    const read = parseSave(JSON.stringify(save));
    expect(read.kind === 'ok' && read.save.chars.knight.points).toEqual({ health: 0, armor: 0, power: 0, speed: 0, wisdom: 0, luck: 0 });
    // Points that fit the level are kept as they are.
    save.chars.knight.points = { health: 1, armor: 0, power: 0, speed: 1, wisdom: 0, luck: 0 };
    const fits = parseSave(JSON.stringify(save));
    expect(fits.kind === 'ok' && fits.save.chars.knight.points).toEqual({ health: 1, armor: 0, power: 0, speed: 1, wisdom: 0, luck: 0 });
  });

  it('reads back whom the player has found, and gives back a climber that was played', () => {
    const save = newSave(1);
    const text = JSON.stringify(save);
    // Nobody found is no field at all, so a save says nothing of a secret.
    expect(text).not.toContain('found');
    findClass(save, 'clown');
    expect(parseSave(JSON.stringify(save))).toEqual({ kind: 'ok', save, from: SAVE_VERSION });
    const foundIn = (found: unknown, change: (s: ReturnType<typeof newSave>) => void = () => {}) => {
      const s = JSON.parse(text) as ReturnType<typeof newSave>;
      if (found !== undefined) s.found = found as typeof s.found;
      change(s);
      const read = parseSave(JSON.stringify(s));
      return read.kind === 'ok' ? read.save.found : read.kind;
    };
    // Only secret classes can be found, each once; what is no list of them is nobody.
    expect(foundIn(['clown', 'knight', 'bard', 5, 'clown'])).toEqual(['clown']);
    for (const bad of [undefined, null, 'clown', 3, {}, [], ['knight']]) expect(foundIn(bad), JSON.stringify(bad)).toBeUndefined();
    // A damaged save never locks the player out of a climber of theirs.
    expect(foundIn(null, (s) => (s.chars.clown.level = 9))).toEqual(['clown']);
    expect(foundIn(undefined, (s) => (s.chars.clown.xp = 50))).toEqual(['clown']);
    expect(foundIn('x', (s) => (s.classId = 'clown'))).toEqual(['clown']);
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

  it('copies the same text once, however often the page is reloaded on it', () => {
    const store = memory();
    backUp(store, 'older', 1000);
    const key = backUp(store, 'cannot be read', 2000);
    for (let t = 3; t <= 8; t++) expect(backUp(store, 'cannot be read', t * 1000)).toBe(key);
    expect(backupKeys(store).map((k) => store.getItem(k))).toEqual(['cannot be read', 'older']);
  });

  it('reports a backup it could not write, so the original is not written over', () => {
    expect(backUp(memory({}, true), 'text', 1)).toBeNull();
    expect(backUp(null, 'text', 1)).toBeNull();
  });
});

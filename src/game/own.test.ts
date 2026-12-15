/** Progress is each climber's own (docs/specs/character-progress.md): gold, towers, hunts and where it stands; the account record; and old saves that held them once for all. */

import { describe, expect, it } from 'vitest';
import { GEAR_LINES, SUMMIT, TOWERS, TOWER_MATS, SET_ONE_ORDER, trainCost } from './data';
import { OWN_SINCE, SAVE_VERSION, awayWindow, bandTop, bandsOpen, beginClimb, chooseClass, clearedBy, enterTower, hero, huntProblem, goldShrink, migrateSave, newGame, newSave, noteCleared, setHunt, step, towerOpen, train } from './sim';
import type { Character, ClassId, ClimbRecord, Game } from './types';
import { sharedSave } from '../testSaves';

const [FIRST, SECOND] = SET_ONE_ORDER;

/** A knight far too strong for the first tower, at its gate. */
function strongKnight(seed = 5): Game {
  const g = newGame(seed);
  chooseClass(g, 'knight');
  const c = hero(g);
  c.level = 60;
  c.points = { health: 20, armor: 10, power: 19, speed: 10, wisdom: 0, luck: 0 };
  enterTower(g);
  return g;
}

/** Climb until back at the gate. */
function climb(g: Game) {
  beginClimb(g);
  for (let i = 0; i < 200000 && g.run!.phase !== 'gate'; i++) step(g, 0.1);
  expect(g.run!.phase).toBe('gate');
}

describe('each climber has its own progress', () => {
  it('a tower cleared and gold earned by one climber do nothing for another', () => {
    const g = strongKnight();
    climb(g);
    expect(g.run!.result!.outcome).toBe('cleared');
    const knight = g.save.chars.knight;
    expect(knight.towers[FIRST].cleared).toBe(true);
    expect(knight.gold).toBeGreaterThan(0);
    expect(towerOpen(g, SECOND)).toBe(true);
    expect(bandsOpen(knight)).toBe(2);
    const window = awayWindow(g.save);

    chooseClass(g, 'spellwright');
    const other = hero(g);
    expect(other.classId).toBe('spellwright');
    expect(other.gold).toBe(0);
    expect(other.towers[FIRST]).toEqual({ best: 0, cleared: false, lastDeath: null });
    expect(towerOpen(g, SECOND)).toBe(false);
    expect(enterTower(g, SECOND)).toBe(false);
    expect(bandsOpen(other)).toBe(1);
    expect(huntProblem(g, FIRST)).not.toBeNull();
    expect(awayWindow(g.save).full).toBeLessThan(window.full);
    // Nor can it spend the knight's gold.
    other.xp = trainCost(0, 1).xp;
    train(g);
    expect(other.trained).toBe(0);
    expect(knight.gold).toBeGreaterThan(0);
  });

  it('a climber stands where it was left, and hunts where it chose to', () => {
    const g = strongKnight();
    hero(g).towers[FIRST].cleared = true;
    expect(enterTower(g, SECOND)).toBe(true);
    expect(setHunt(g, FIRST, true)).toBe(true);
    chooseClass(g, 'spellwright');
    enterTower(g);
    expect(g.run!.towerId).toBe(FIRST);
    expect(hero(g).hunt).toBeUndefined();
    chooseClass(g, 'knight');
    enterTower(g);
    expect(g.run!.towerId).toBe(SECOND);
    expect(hero(g).hunt).toEqual({ [FIRST]: true });
  });
});

describe('the account record', () => {
  it('gains a class when its climber clears a stage, and never loses one', () => {
    const g = strongKnight();
    expect(clearedBy(g.save, FIRST)).toEqual([]);
    climb(g);
    expect(clearedBy(g.save, FIRST)).toEqual(['knight']);
    expect(clearedBy(g.save, SECOND)).toEqual([]);
    // Clearing it again, or falling there later, changes nothing.
    climb(g);
    expect(clearedBy(g.save, FIRST)).toEqual(['knight']);
    noteCleared(g.save, FIRST, 'spellwright');
    noteCleared(g.save, FIRST, 'knight');
    expect(clearedBy(g.save, FIRST)).toEqual(['knight', 'spellwright']);
    // A save read back keeps it, even where a climber's own towers no longer say so.
    const raw = JSON.parse(JSON.stringify(g.save));
    raw.chars.knight.towers[FIRST].cleared = false;
    expect(clearedBy(migrateSave(raw)!, FIRST)).toEqual(['knight', 'spellwright']);
  });

  it('is put right from the climbers when a save lacks it', () => {
    const g = strongKnight();
    hero(g).towers[SUMMIT.id].cleared = true;
    const raw = JSON.parse(JSON.stringify(g.save));
    raw.cleared = { [FIRST]: ['nobody', 'knight', 'knight'], nowhere: ['knight'] };
    const read = migrateSave(raw)!;
    expect(read.cleared).toEqual({ [FIRST]: ['knight'], [SUMMIT.id]: ['knight'] });
  });
});

/** A climb as the history keeps it. */
const climbed = (classId: ClassId, towerId: string, floor: number, outcome: ClimbRecord['outcome'] = 'fell'): ClimbRecord => ({ n: 1, classId, towerId, level: 2, outcome, depth: floor * 2, floor, roomName: 'Hall', foe: null, time: 60, gold: 5, xp: 5, kills: 3, newBest: false, build: '' });
const FIRST_TOP = TOWERS[FIRST].floors.length;

describe('sharing out an old save', () => {
  /** An old save: the knight played to the second tower, with gold, a hunt and firsts held once for the save. */
  function old(played: (save: ReturnType<typeof newSave>) => void = () => {}) {
    const save = newSave(11);
    save.classId = 'knight';
    const k = save.chars.knight;
    k.level = 9;
    k.gold = 4321;
    k.towerId = SECOND;
    k.towers[FIRST] = { best: TOWERS[FIRST].floors.length, cleared: true, lastDeath: { floor: 2, room: 1 } };
    k.towers[SECOND] = { best: 3, cleared: false, lastDeath: null };
    k.hunt = { [FIRST]: true };
    k.firsts = ['cleared', 'elite'];
    save.climbs.push(climbed('knight', FIRST, FIRST_TOP, 'cleared'), climbed('knight', SECOND, 3));
    played(save);
    return sharedSave(save, OWN_SINCE - 1);
  }

  it('gives the only climber that was played all of it and leaves one never played fresh', () => {
    // Even with nothing of its own to show for the clear: nobody else can account for it.
    const raw = old((save) => (save.climbs = []));
    expect(raw.gold).toBe(4321);
    expect(raw.chars.knight.gold).toBeUndefined();
    const read = migrateSave(raw)!;
    expect(read.version).toBe(SAVE_VERSION);
    const { knight, spellwright } = read.chars;
    // The old gold, in the gold of today at the climber's frontier (`goldShrink`).
    expect(knight.gold).toBe(Math.round(4321 * goldShrink(knight)));
    expect(knight.towerId).toBe(SECOND);
    expect(knight.towers[FIRST]).toEqual({ best: TOWERS[FIRST].floors.length, cleared: true, lastDeath: { floor: 2, room: 1 } });
    expect(knight.towers[SECOND].best).toBe(3);
    expect(knight.hunt).toEqual({ [FIRST]: true });
    expect(knight.firsts).toEqual(['cleared', 'elite']);
    expect(spellwright.gold).toBe(0);
    expect(spellwright.towerId).toBe(FIRST);
    expect(Object.values(spellwright.towers).every((t) => t.best === 0 && !t.cleared)).toBe(true);
    expect(spellwright.hunt).toBeUndefined();
    expect(spellwright.firsts).toBeUndefined();
    expect(read.cleared).toEqual({ [FIRST]: ['knight'] });
    // Nothing of the old shape is left on the save.
    for (const key of ['gold', 'towers', 'towerId', 'hunt', 'firsts']) expect(read).not.toHaveProperty(key);
    // A save already brought over is read back unchanged.
    expect(migrateSave(JSON.parse(JSON.stringify(read)))).toEqual(read);
  });

  it('a second climber keeps only what its own climbs show, and none of the gold', () => {
    const read = migrateSave(old((save) => {
      save.chars.spellwright.level = 4;
      save.climbs.push(climbed('spellwright', FIRST, 4), climbed('spellwright', FIRST, 6));
    }))!;
    const { knight, spellwright } = read.chars;
    expect(spellwright.gold).toBe(0);
    expect(spellwright.towers[FIRST]).toEqual({ best: 6, cleared: false, lastDeath: null });
    expect(spellwright.towers[SECOND].best).toBe(0);
    expect(spellwright.towerId).toBe(FIRST);
    // The old gold, in the gold of today at the climber's frontier (`goldShrink`).
    expect(knight.gold).toBe(Math.round(4321 * goldShrink(knight)));
    expect(knight.towers[FIRST].cleared).toBe(true);
    expect(knight.towers[SECOND].best).toBe(3);
    expect(read.cleared).toEqual({ [FIRST]: ['knight'] });
    expect(migrateSave(JSON.parse(JSON.stringify(read)))).toEqual(read);
  });

  it('reads a clear from a climb, a boss drop, a raised piece, or anything of the tower after', () => {
    const proofs: ((c: Character, save: ReturnType<typeof newSave>) => void)[] = [
      (_, save) => save.climbs.push(climbed('spellwright', FIRST, TOWERS[FIRST].floors.length, 'cleared')),
      (c) => (c.mats[TOWER_MATS[FIRST].boss] = 1),
      (c) => (c.tiers.weapon = 1),
      (c) => (c.mats[TOWER_MATS[SECOND].offense] = 2),
      (c) => (c.ranks[GEAR_LINES.spellwright[0].id] = bandTop(1) + 1),
      (_, save) => save.climbs.push(climbed('spellwright', SECOND, 2)),
    ];
    for (const [i, proof] of proofs.entries()) {
      const read = migrateSave(old((save) => proof(save.chars.spellwright, save)))!;
      const { knight, spellwright } = read.chars;
      expect(spellwright.towers[FIRST], `proof ${i}`).toEqual({ best: TOWERS[FIRST].floors.length, cleared: true, lastDeath: null });
      expect(spellwright.gold).toBe(0);
      // The knight, being played, keeps what the save held: both cleared it.
      expect(knight.towers[FIRST].cleared).toBe(true);
      expect(knight.towers[SECOND].best).toBe(3);
      expect(read.cleared).toEqual({ [FIRST]: ['knight', 'spellwright'] });
      // Each has its own copy.
      expect(spellwright.towers[FIRST]).not.toBe(knight.towers[FIRST]);
    }
  });

  it('never gives a climber more than the save held', () => {
    const read = migrateSave(old((save) => (save.chars.spellwright.mats[TOWER_MATS[SET_ONE_ORDER[3]].boss] = 1)))!;
    const { spellwright } = read.chars;
    expect(spellwright.towers[FIRST].cleared).toBe(true);
    expect(spellwright.towers[SECOND]).toEqual({ best: 3, cleared: false, lastDeath: null });
    expect(spellwright.towers[SET_ONE_ORDER[2]].best).toBe(0);
    expect(read.cleared[SECOND]).toBeUndefined();
  });

  it('while another climber is played, the one who earned it keeps its towers and the played one the rest', () => {
    const read = migrateSave(old((save) => {
      save.classId = 'spellwright';
      // `old` builds the shared part from the climber being played: hand the spellwright what the save held.
      Object.assign(save.chars.spellwright, { gold: 4321, towerId: SECOND, towers: JSON.parse(JSON.stringify(save.chars.knight.towers)) });
      save.chars.knight.mats[TOWER_MATS[FIRST].boss] = 3;
    }))!;
    const { knight, spellwright } = read.chars;
    expect(knight.towers[FIRST].cleared).toBe(true);
    expect(knight.towers[SECOND].best).toBe(3);
    expect(knight.towerId).toBe(SECOND);
    expect(knight.gold).toBe(0);
    // Nothing shows the spellwright entered a tower: it keeps the gold and only what nobody accounts for (nothing here).
    expect(spellwright.gold).toBe(Math.round(4321 * goldShrink(spellwright)));
    expect(spellwright.towers[FIRST].cleared).toBe(false);
    expect(spellwright.towerId).toBe(FIRST);
    expect(read.cleared).toEqual({ [FIRST]: ['knight'] });
  });
});

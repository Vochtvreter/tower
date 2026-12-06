import { describe, expect, it } from 'vitest';
import { CLASSES, CLASS_IDS, ITEM_KINDS, TOWERS, classOpen } from './data';
import { chooseClass, enterTower, migrateSave, newGame, newSave, rollItem } from './sim';

/** The clown is a secret climber: hidden until found, and invisible to the other classes' climbs. */
describe('the secret clown', () => {
  it('is hidden from a new save and offered once found', () => {
    const save = newSave();
    expect(classOpen(save, 'knight')).toBe(true);
    expect(classOpen(save, 'spellwright')).toBe(true);
    expect(classOpen(save, 'clown')).toBe(false);
    expect(classOpen({ ...save, unlocked: ['clown'] }, 'clown')).toBe(true);
    // A save already climbing as the clown keeps it, found or not.
    expect(classOpen({ ...save, classId: 'clown' }, 'clown')).toBe(true);
  });

  it('stays found through a save round trip', () => {
    const save = { ...newSave(), unlocked: ['clown' as const] };
    expect(migrateSave(JSON.parse(JSON.stringify(save)))?.unlocked).toEqual(['clown']);
  });

  it("is the only class whose gear never drops for the others, and its own gear drops for it", () => {
    const hidden = CLASS_IDS.filter((id) => CLASSES[id].hidden);
    expect(hidden).toEqual(['clown']);
    const clownKinds = new Set(Object.values(ITEM_KINDS).filter((k) => k.classId === 'clown').map((k) => k.id));
    for (const classId of CLASS_IDS) {
      const g = newGame(99);
      chooseClass(g, classId);
      enterTower(g);
      const bases = Array.from({ length: 600 }, () => rollItem(g, TOWERS.crooked, 6, 'normal').base);
      const clownGear = bases.filter((b) => clownKinds.has(b)).length;
      if (classId === 'clown') expect(clownGear).toBeGreaterThan(300);
      else expect(clownGear).toBe(0);
    }
  });
});

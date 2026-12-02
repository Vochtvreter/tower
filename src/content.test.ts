import { describe, expect, it } from 'vitest';
import { CLASSES, CLASS_IDS, SKILLS, SKILL_ROWS, TIER_GOLD, TIER_NAME, TIER_SCALE, TIER_SCALE_SOFT, TOWERS, TOWER_ORDER, classMoves, towerTier } from './game/data';
import { TUNES } from './tunes';
import type { TuneId } from './tunes';
import { ART } from './ui/sprites';
import css from './styles.css?raw';

/**
 * Content is spread over many tables: data, art, rigs, effects, sounds,
 * music and styles. Tables keyed by an id type are checked by the compiler
 * (a new skill, enemy, class or move missing from one does not build). The
 * ones that cannot be keyed that way are checked here, from the data, so a
 * new class, skill or tower is covered without editing this file.
 */

describe('every class', () => {
  it('shows off only moves it makes, and names the gear of every slot it starts with', () => {
    for (const classId of CLASS_IDS) {
      const cls = CLASSES[classId];
      const moves = classMoves(classId);
      for (const move of cls.showcase) expect(moves, `${classId} showcase ${move}`).toContain(move);
      for (const slot of Object.keys(cls.gear)) expect(cls.gearText[slot as keyof typeof cls.gearText], `${classId} ${slot}`).toBeTruthy();
      expect(cls.skillWord && cls.attackWord && cls.playStyle, classId).toBeTruthy();
    }
  });
});

describe('every skill', () => {
  it('sits in exactly one row of its own class, which names it', () => {
    for (const [id, skill] of Object.entries(SKILLS)) {
      const homes = CLASS_IDS.flatMap((c) => SKILL_ROWS[c].filter((r) => r.skills.includes(id)).map(() => c));
      expect(homes, id).toEqual([skill.classId]);
      expect(skill.id).toBe(id);
    }
    for (const classId of CLASS_IDS) {
      for (const row of SKILL_ROWS[classId]) for (const id of row.skills) expect(SKILLS[id], `${classId} row ${row.role}: ${id}`).toBeDefined();
    }
  });

  it('has an icon', () => {
    for (const id of Object.keys(SKILLS)) expect(ART[id], id).toBeDefined();
  });

  it('that fires on a cooldown or every so many hits says how often', () => {
    for (const skill of Object.values(SKILLS)) {
      if (skill.kind === 'cooldown') expect(skill.cooldown, skill.id).toBeGreaterThan(0);
      if (skill.kind === 'nth') expect(skill.nth, skill.id).toBeGreaterThan(1);
    }
  });
});

describe('every tower', () => {
  it('is in the order, opened by the tower before it', () => {
    expect([...TOWER_ORDER].sort()).toEqual(Object.keys(TOWERS).sort());
    TOWER_ORDER.forEach((id, i) => {
      expect(TOWERS[id].id).toBe(id);
      expect(TOWERS[id].requires, id).toBe(i === 0 ? undefined : TOWER_ORDER[i - 1]);
      expect(towerTier(TOWERS[id])).toBe(i + 1);
    });
  });

  it('has a row in every tier table', () => {
    for (const table of [TIER_SCALE, TIER_SCALE_SOFT, TIER_GOLD, TIER_NAME]) expect(table.length).toBeGreaterThanOrEqual(TOWER_ORDER.length);
  });

  it('has its own tune and its own look', () => {
    for (const id of TOWER_ORDER) {
      const theme = TOWERS[id].theme;
      expect(TUNES[theme as TuneId], `tune for ${theme}`).toBeDefined();
      // The first tower's look is the default the others override.
      if (id !== TOWER_ORDER[0]) expect(css.includes(`.theme-${theme}`), `styles for .theme-${theme}`).toBe(true);
    }
    expect(new Set(TOWER_ORDER.map((id) => TOWERS[id].theme)).size, 'a theme per tower').toBe(TOWER_ORDER.length);
  });
});

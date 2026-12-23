import { describe, expect, it } from 'vitest';
import {
  BAND_GOLD,
  ENEMIES,
  pluralName,
  BAND_SIZE,
  CLASSES,
  CLASS_IDS,
  DROPS,
  GEAR_LINES,
  MAT_NAME,
  MAT_YIELD,
  RARE_EVERY,
  CLASS_SKILLS,
  FINAL_WEARS,
  BLOOD_FINAL_WEARS,
  SKILLS,
  TIER_NAME,
  TIER_SCALE,
  TIER_SCALE_SOFT,
  TOWERS,
  STAGES,
  SUMMIT,
  SUMMITS,
  TOWER_MATS,
  TOWER_ORDER,
  SET_ONE_ORDER,
  SET_TWO_ORDER,
  alterationsOf,
  classMoves,
  classSkills,
  towerTier,
  ruleText,
} from './game/data';
import type { EnemyType, MatKind } from './game/data';
import { enemySizeOf } from './ui/climbView';
import { FINDS, FIND_IDS } from './game/data';
import { droppersOf, dropsOf, matInfo, maxRank, moonTierOf, rankCost, tierLook, tiersOf, wornOf } from './game/sim';
import { moonMark, moonRim, moonTouch } from './ui/gearArt';
import { PIECES } from './game/types';
import type { Piece } from './game/types';
import { TUNES } from './tunes';
import { DEMONS } from './game/data';
import { DEMON_FACES, DEMON_FIGURES } from './render/pactVision';
import type { TuneId } from './tunes';
import { ART } from './ui/sprites';
import { MAT_ART } from './ui/matArt';
import { LANTERN, LOOKS, climberLook, lanternLook, lookPart } from './ui/lantern';
import { castColour, castCss } from './ui/moonCast';
import { HERO_RIGS } from './render/hero';
import css from './styles.css?raw';

/**
 * Content is spread over many tables: data, art, rigs, effects, sounds,
 * music and styles. Tables keyed by an id type are checked by the compiler
 * (a new skill, enemy, class or move missing from one does not build). The
 * ones that cannot be keyed that way are checked here, from the data, so a
 * new class, skill, tower, piece or material is covered without editing this file.
 */

describe('every class', () => {
  it('shows off only moves it makes, and says how it plays', () => {
    for (const classId of CLASS_IDS) {
      const cls = CLASSES[classId];
      const moves = classMoves(classId);
      for (const move of cls.showcase) expect(moves, `${classId} showcase ${move}`).toContain(move);
      expect(cls.skillWord && cls.attackWord && cls.playStyle, classId).toBeTruthy();
    }
  });

  it('wears every look of every piece in the room, each one different from the one before', () => {
    for (const classId of CLASS_IDS) {
      for (const piece of PIECES) expect(CLASSES[classId].pieces[piece].looks.length + 1, `${classId} ${piece}`).toBe(LOOKS);
      const parts = HERO_RIGS[classId].parts.map((p) => p.art);
      const drawn = (looks: Record<Piece, number>) => JSON.stringify(parts.map((p) => LANTERN[lookPart(p, looks)]?.layers));
      for (const piece of PIECES) {
        for (let look = 0; look < LOOKS; look++) {
          const looks = { weapon: 0, offhand: 0, armor: 0, [piece]: look };
          for (const p of parts) expect(LANTERN[lookPart(p, looks)], `${classId} ${p} in ${piece} look ${look}`).toBeDefined();
          if (look > 0) expect(drawn(looks), `${classId} ${piece} look ${look}`).not.toBe(drawn({ ...looks, [piece]: look - 1 }));
          expect(lanternLook(climberLook(classId, looks))?.layers.length, `${classId} portrait`).toBeGreaterThan(0);
        }
      }
    }
  });

  it('shows every tier past Ascended apart: the last look with the moon\'s touch, a step a tier (Blood Moon round 1)', () => {
    for (const classId of CLASS_IDS) {
      for (const piece of PIECES) {
        const last = CLASSES[classId].pieces[piece].looks.length + 1;
        const shown = (tier: number) => `${tierLook(classId, piece, tier)} ${moonTouch(moonTierOf(classId, piece, tier))}`;
        expect(moonTierOf(classId, piece, last), `${classId} ${piece} Ascended`).toBe(0);
        // (Ascended itself wears the last look as it is: it says what it gives instead)
        for (let tier = 1; tier <= tiersOf(); tier++) if (tier !== last) expect(shown(tier), `${classId} ${piece} tier ${tier}`).not.toBe(shown(tier - 1));
      }
    }
  });

  it('draws every tier as the Upgrades window names it, in the room and the portraits too (playtest round 3)', () => {
    // one number a piece (`wornOf`) says what every place draws: past Ascended, the last look in its moon tier's cast
    for (const classId of CLASS_IDS) {
      const parts = HERO_RIGS[classId].parts.map((p) => p.art);
      for (const piece of PIECES) {
        const worn = (tier: number) => ({ weapon: 0, offhand: 0, armor: 0, [piece]: wornOf({ classId, tiers: { [piece]: tier } } as never, piece) });
        const drawn = (tier: number) => JSON.stringify(parts.map((p) => lanternLook(lookPart(p, worn(tier)))?.layers));
        const last = CLASSES[classId].pieces[piece].looks.length + 1;
        for (let tier = last + 1; tier <= tiersOf(); tier++) {
          expect(drawn(tier), `${classId} ${piece} tier ${tier}`).not.toBe(drawn(tier - 1));
          expect(lanternLook(climberLook(classId, worn(tier)))?.layers.length, `${classId} portrait at tier ${tier}`).toBeGreaterThan(0);
        }
      }
    }
    // the cast baked into the art is the one the CSS filter gives: Tidewrought turns a grey sea-teal
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(castColour('#808080', 3).slice(i, i + 2), 16));
    expect(g).toBeGreaterThan(r);
    expect(b).toBeGreaterThan(r);
    expect(castCss(3)).toBe('sepia(0.3) hue-rotate(140deg) saturate(1.2)');
  });

  it('gives each moon tier a rim of its own, far apart in colour (Blood Moon round 2, R4)', () => {
    const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const rims = [1, 2, 3, 4, 5].map((n) => rgb(moonRim(n)));
    for (let a = 0; a < rims.length; a++)
      for (let b = a + 1; b < rims.length; b++) expect(Math.hypot(...rims[a].map((v, i) => v - rims[b][i])), `tiers ${a + 1} and ${b + 1}`).toBeGreaterThan(90);
    expect(new Set([1, 2, 3, 4, 5].map(moonMark)).size).toBe(5);
  });
});

describe('every skill', () => {
  it('is one of its own class\'s five, or an alteration of one of them', () => {
    for (const [id, skill] of Object.entries(SKILLS)) {
      const homes = CLASS_IDS.filter((c) => classSkills(c).some((s) => s.id === id));
      expect(homes, id).toEqual([skill.classId]);
      expect(skill.id).toBe(id);
      const five = CLASS_SKILLS[skill.classId] as string[];
      if (skill.alters) {
        // An alteration changes one of the five, costs skill points, and never fires by itself.
        expect(five, id).toContain(skill.alters);
        expect(skill.cost, id).toBeGreaterThan(0);
        expect(skill.kind, id).toBe('passive');
        expect(five, id).not.toContain(id);
      } else {
        expect(five, id).toContain(id);
        expect(skill.cost, id).toBeUndefined();
        expect(skill.move, id).toBeUndefined();
      }
    }
    for (const classId of CLASS_IDS) {
      const five = CLASS_SKILLS[classId];
      expect(new Set(five).size, classId).toBe(five.length);
      for (const id of five) {
        expect(SKILLS[id]?.classId, `${classId}: ${id}`).toBe(classId);
        // Every one of the five can be changed by something.
        expect(alterationsOf(id).length, `alterations of ${id}`).toBeGreaterThan(0);
      }
      // The moves a class shows include the alterations that change a skill's move.
      for (const s of classSkills(classId)) if (s.move) expect(classMoves(classId), s.id).toContain(s.id);
    }
  });

  it('has a loop of its move in the climb for the Upgrades window, and so does every alteration with a move of its own', () => {
    const moves = [...CLASS_IDS.flatMap((c) => CLASS_SKILLS[c] as string[]), ...Object.values(SKILLS).filter((s) => s.alters && s.move).map((s) => s.id)];
    const loops = Object.keys(import.meta.glob('./ui/upgrades/loops/*.webp'));
    for (const id of moves) expect(loops, id).toContain(`./ui/upgrades/loops/${id}.webp`);
  });

  it('has an icon', () => {
    for (const id of Object.keys(SKILLS)) expect(ART[id], id).toBeDefined();
  });

  it('and the final boss has a figure of its own', () => {
    expect(ART[FINAL_WEARS], FINAL_WEARS).toBeDefined();
    expect(JSON.stringify(ART[FINAL_WEARS].layers)).not.toBe(JSON.stringify(ART.eclipse.layers));
    // The Blood Moon's final boss is a figure of its own, on a bigger grid, and stands a third bigger than a boss.
    expect(ART[BLOOD_FINAL_WEARS], BLOOD_FINAL_WEARS).toBeDefined();
    expect(ART[BLOOD_FINAL_WEARS].size).toBeGreaterThan(ART[FINAL_WEARS].size);
    expect(enemySizeOf({ boss: true, type: BLOOD_FINAL_WEARS })).toBeGreaterThan(enemySizeOf({ boss: true, type: FINAL_WEARS }));
    expect(enemySizeOf({ boss: true, type: BLOOD_FINAL_WEARS }) % ART[BLOOD_FINAL_WEARS].size).toBe(0);
  });

  it('that fires on a cooldown or every so many hits says how often', () => {
    for (const skill of Object.values(SKILLS)) {
      if (skill.kind === 'cooldown') expect(skill.cooldown, skill.id).toBeGreaterThan(0);
      if (skill.kind === 'nth') expect(skill.nth, skill.id).toBeGreaterThan(1);
    }
  });
});

describe('every tower', () => {
  it('states its rule to a class in its own skills, never the other class\'s (R2 ux T10)', () => {
    for (const tower of Object.values(TOWERS)) {
      if (!tower.rule) continue;
      for (const classId of CLASS_IDS) {
        const text = ruleText(tower.rule, classId);
        for (const other of CLASS_IDS.filter((c) => c !== classId))
          for (const skill of classSkills(other)) expect(text, `${tower.id} to a ${classId}`).not.toContain(skill.name);
      }
    }
  });

  it('is in the order, opened by the tower before it', () => {
    // `TOWERS` also knows the summits, where the final bosses are fought: places, not towers in the order.
    expect([...TOWER_ORDER, ...SUMMITS.map((s) => s.id)].sort()).toEqual(Object.keys(TOWERS).sort());
    expect(STAGES).toEqual([...TOWER_ORDER, ...SUMMITS.map((s) => s.id)]);
    expect(SUMMITS.at(-1)!.requires).toBe(SET_TWO_ORDER.at(-1));
    expect(SUMMIT.requires).toBe(SET_ONE_ORDER[SET_ONE_ORDER.length - 1]);
    expect(TOWER_ORDER).toEqual([...SET_ONE_ORDER, ...SET_TWO_ORDER]);
    TOWER_ORDER.forEach((id, i) => {
      expect(TOWERS[id].id).toBe(id);
      // The Blood Moon's first tower opens when the final boss falls (blood-moon.md, B2).
      expect(TOWERS[id].requires, id).toBe(i === 0 ? undefined : id === SET_TWO_ORDER[0] ? SUMMIT.id : TOWER_ORDER[i - 1]);
      expect(towerTier(TOWERS[id])).toBe(i + 1);
    });
  });

  it('has a row in every tier table', () => {
    for (const table of [TIER_SCALE, TIER_SCALE_SOFT, TIER_NAME, ...CLASS_IDS.map((c) => BAND_GOLD[c])]) expect(table.length).toBeGreaterThanOrEqual(TOWER_ORDER.length);
    for (const classId of CLASS_IDS) expect(BAND_SIZE[classId].length, `band sizes for ${classId}`).toBeGreaterThanOrEqual(TOWER_ORDER.length);
  });

  it('has its own tune and its own look', () => {
    for (const id of TOWER_ORDER) {
      const theme = TOWERS[id].theme;
      expect(TUNES[theme as TuneId], `tune for ${theme}`).toBeDefined();
      // The first tower's look is the default the others override.
      if (TOWERS[id].theme !== TOWERS[TOWER_ORDER[0]].theme) expect(css.includes(`.theme-${theme}`), `styles for .theme-${theme}`).toBe(true);
    }
    expect(new Set(SET_ONE_ORDER.map((id) => TOWERS[id].theme)).size, 'a theme per tower').toBe(SET_ONE_ORDER.length);
    // A tower of the Blood Moon wears the theme of the tower it is built on, under the moon (blood-moon.md, B13).
    for (const id of SET_TWO_ORDER) expect(TOWERS[id].theme, id).toBe(TOWERS[TOWERS[id].moon!.pale].theme);
  });
});

const MAT_KINDS: MatKind[] = ['offense', 'defense', 'swift', 'arcane', 'rare', 'boss'];
/** Every monster of a tower: its pools and its boss. */
const monstersOf = (towerId: string) => [...new Set([...TOWERS[towerId].pools.flatMap((p) => p.types), TOWERS[towerId].boss])] as EnemyType[];

describe('gear', () => {
  it('gives every class one piece of each kind, named, with an icon and four looks', () => {
    for (const classId of CLASS_IDS) {
      for (const piece of PIECES) {
        const def = CLASSES[classId].pieces[piece];
        const at = `${classId} ${piece}`;
        expect(def, at).toBeDefined();
        expect(def.name, at).toBeTruthy();
        expect(def.short, at).toBeTruthy();
        expect(ART[def.icon], `icon ${def.icon} for ${at}`).toBeDefined();
        expect(def.looks.length, at).toBe(4);
        for (const look of def.looks) expect(look, at).toBeTruthy();
        expect(new Set(def.looks).size, `${at} looks differ`).toBe(def.looks.length);
      }
    }
  });

  it('gives every piece of every class lines to raise, each one stat or one thing for skills', () => {
    for (const classId of CLASS_IDS) {
      const lines = GEAR_LINES[classId];
      expect(new Set(lines.map((l) => l.id)).size, classId).toBe(lines.length);
      for (const piece of PIECES) expect(lines.filter((l) => l.piece === piece).length, `${classId} ${piece}`).toBeGreaterThanOrEqual(2);
      for (const line of lines) {
        expect(line.name, line.id).toBeTruthy();
        expect(Object.keys(line.stats ?? {}).length + (line.fx ? 1 : 0), `${classId} ${line.id}`).toBe(1);
      }
    }
  });

  it('names six materials for every tower, with a rare and a boss drop of its own', () => {
    expect(Object.keys(TOWER_MATS).sort()).toEqual([...TOWER_ORDER].sort());
    const prizes: string[] = [];
    for (const id of TOWER_ORDER) {
      for (const kind of MAT_KINDS) expect(MAT_NAME[TOWER_MATS[id][kind]], `${id} ${kind}`).toBeTruthy();
      const commons = MAT_KINDS.filter((k) => k !== 'rare' && k !== 'boss').map((k) => TOWER_MATS[id][k]);
      expect(commons, id).not.toContain(TOWER_MATS[id].rare);
      expect(commons, id).not.toContain(TOWER_MATS[id].boss);
      prizes.push(TOWER_MATS[id].rare, TOWER_MATS[id].boss);
    }
    // No two towers share a material.
    const all = TOWER_ORDER.flatMap((id) => [...new Set(Object.values(TOWER_MATS[id]))]);
    expect(new Set(all).size).toBe(all.length);
    expect(new Set(prizes).size).toBe(prizes.length);
    // The alchemist's finds are named too: no gear takes them and no monster carries them.
    expect(Object.keys(MAT_NAME).sort()).toEqual([...all, ...FIND_IDS].sort());
  });

  it('has every monster drop the materials of one tower, and every tower drop all of its own', () => {
    // A monster that also turns up in a later tower still drops what it drops at home.
    for (const type of Object.keys(DROPS) as EnemyType[]) {
      const [common, rare] = DROPS[type];
      const home = SET_ONE_ORDER.find((id) => Object.values(TOWER_MATS[id]).includes(common));
      expect(home, `${type} drops ${common}`).toBeDefined();
      const mats = TOWER_MATS[home!];
      const boss = SET_ONE_ORDER.find((id) => TOWERS[id].boss === type);
      if (boss) expect([boss, common], `${type} is a boss`).toEqual([home, mats.boss]);
      else expect([mats.rare, mats.boss], `${type} drops a common`).not.toContain(common);
      if (rare) expect(rare, `${type}'s rare`).toBe(mats.rare);
      // A monster with a rare says how often it drops it, and nothing else does.
      expect(RARE_EVERY[type] !== undefined, `RARE_EVERY.${type}`).toBe(!!rare);
      if (rare) expect(RARE_EVERY[type]).toBeGreaterThan(1);
    }
    for (const id of TOWER_ORDER) {
      const dropped = new Set(monstersOf(id).flatMap((type) => dropsOf(id, type) as string[]));
      // Everything a line, a band's last rank or a tier of this tower's asks for can be found here.
      for (const kind of MAT_KINDS) expect(dropped, `${id}: nothing drops its ${kind} material`).toContain(TOWER_MATS[id][kind]);
    }
  });

  it('names the monsters that drop every material, the Blood Moon\'s twins too (Blood Moon round 1)', () => {
    // What only chests hold has no monster to name.
    for (const mat of Object.keys(MAT_NAME)) if (matInfo(mat)?.kind !== 'chest' && !FINDS[mat]) expect(droppersOf(mat).length, mat).toBeGreaterThan(0);
  });

  it('draws no two materials of a tower alike (Blood Moon round 1: Eclipse Stone and Black Disc)', () => {
    for (const id of TOWER_ORDER) {
      const looks = [...new Set(MAT_KINDS.map((kind) => TOWER_MATS[id][kind]))].map((mat) => `${MAT_ART[mat].icon} ${MAT_ART[mat].filter ?? ''}`);
      expect(new Set(looks).size, id).toBe(looks.length);
    }
  });

  it('draws every material, in a shape that exists', () => {
    for (const mat of Object.keys(MAT_NAME)) {
      expect(MAT_ART[mat], mat).toBeDefined();
      expect(ART[MAT_ART[mat].icon], `${mat}: ${MAT_ART[mat].icon}`).toBeDefined();
    }
  });

  it('prices every rank of every line in a material the class gathers', () => {
    for (const classId of CLASS_IDS) {
      for (const line of GEAR_LINES[classId]) {
        for (let rank = 1; rank <= maxRank(); rank++) {
          const cost = rankCost(classId, line, rank);
          expect(MAT_NAME[cost.mat], `${classId} ${line.id} rank ${rank}`).toBeTruthy();
          expect(MAT_YIELD[classId][cost.mat], `${classId} gathers ${cost.mat}`).toBeGreaterThan(0);
          expect(cost.n).toBeGreaterThanOrEqual(1);
          expect(cost.gold).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe('the room\'s motion in the stylesheet', () => {
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');

  // Of two animations that move the same thing the last one listed is the one seen: with the sway after it, the bell
  // never answered the Bell Warden (audit, 2026-12-22).
  it('lets the bell answer over the sway that goes on under it', () => {
    const animation = rules.match(/\.tolls\[data-toll\] \.hung-bell \{ animation: ([^;]+);/)?.[1];
    expect(animation?.split(/,(?![^(]*\))/).map((a) => a.trim().split(' ')[0])).toEqual(['sway', 'bellAnswer']);
  });

  it('shows the plate and shadow of a monster met in the middle of a fight at once, over the rules of an entrance', () => {
    const at = (rule: string) => rules.indexOf(rule);
    expect(at('.enemy-wrap.stands > .plate, .enemy-wrap.stands > .shadow { animation: none; }')).toBeGreaterThan(at('.enemy-wrap.entering > .plate'));
    expect(at('.enemy-wrap.entering > .plate')).toBeGreaterThan(at('.enemy-wrap > .plate, .enemy-wrap > .shadow { animation: foePlateIn'));
  });
});

describe('every enemy', () => {
  it('has a name for many that reads as English (round 4: "Chained Mummys")', () => {
    for (const def of Object.values(ENEMIES)) expect(pluralName(def), def.id).not.toMatch(/[^aeiou]ys$/);
  });
});

describe('the main screen under a full-screen scene', () => {
  // Chrome could keep `.main-wrap` computed as `content-visibility: hidden` after `.behind` came off, and the page
  // stayed navy until reload (playtest round 5: Leo, after the Blood Moon's Continue).
  it('is hidden without content-visibility, which Chrome can leave stuck', () => {
    const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').split('}').filter((r) => r.includes('.main-wrap'));
    expect(rules.length).toBeGreaterThan(0);
    for (const r of rules) expect(r).not.toMatch(/content-visibility/);
  });

  it('gives every demon of the pacts a portrait and a figure for the vision (scripts/pact-art)', () => {
    expect(DEMON_FACES).toHaveLength(DEMONS.length);
    expect(DEMON_FIGURES).toHaveLength(DEMONS.length);
    for (const src of [...DEMON_FACES, ...DEMON_FIGURES]) expect(src).toBeTruthy();
  });
});

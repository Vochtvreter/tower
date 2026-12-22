/** Approved actor art preserves native silhouette, crop, rig reach bounds and Classic while detailing every subject. */
import { afterEach, describe, expect, it } from 'vitest';
import { ART, actorRefinementEnabled, setActorRefinement, spriteArt } from './sprites';
import { CLIMBER_ART_PARTS, MONSTER_PARTS } from './lantern';
import { CLIMBER_STUDY_PARTS } from './climberRefinement';
import { MONSTER_MATERIALS } from './monsterRefinement';
import { artBox, clearBitmapCache } from '../render/bitmaps';
import type { Refined } from './pixel';

const RECT = /M(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)h(\d+(?:\.\d+)?)v(\d+(?:\.\d+)?)h-\d+(?:\.\d+)?z/g;
/** Half-cell occupancy checks both the original blocks and the finer detail overlays. */
function mask(art: Refined) {
  const width = art.size * 2, out = new Uint8Array(width * width);
  for (const [, paths] of art.layers) for (const m of paths.matchAll(RECT)) {
    const [x0, y0, w, h] = m.slice(1).map(Number);
    expect([x0, y0].every(n => n >= 0)).toBe(true);
    expect(x0 + w).toBeLessThanOrEqual(art.size);
    expect(y0 + h).toBeLessThanOrEqual(art.size);
    for (let y = y0 * 2; y < (y0 + h) * 2; y++) for (let x = x0 * 2; x < (x0 + w) * 2; x++) out[y * width + x] = 1;
  }
  return out;
}
const monsterNames = Object.entries(MONSTER_PARTS).flatMap(([type, parts]) => [type, ...(ART[`${type}Icon`] ? [`${type}Icon`] : []), ...parts.flatMap(part => [`${type}${part}`, `${type}${part}~moon`])]);
const climberNames = Object.keys(CLIMBER_ART_PARTS).flatMap(type => [type, ...Array.from({ length: 10 }, (_, n) => `${type}@${n}${n}${n}`)]);
const names = [...monsterNames, ...CLIMBER_STUDY_PARTS, ...climberNames];
afterEach(() => { setActorRefinement(false); clearBitmapCache(); });

describe('approved Forged actor materials', () => {
  it('covers every actual monster definition and all ordinary/Moon gear part names', () => {
    expect(Object.keys(MONSTER_MATERIALS).sort()).toEqual(Object.keys(MONSTER_PARTS).sort());
    expect(Object.keys(MONSTER_PARTS)).toHaveLength(23);
    expect(monsterNames).toHaveLength(208);
    expect(CLIMBER_STUDY_PARTS).toHaveLength(132);
    expect(climberNames).toHaveLength(33);
    expect(new Set(names).size).toBe(373);
  });

  it('preserves every native mask, grid size and padded reach/crop box', () => {
    setActorRefinement(false); clearBitmapCache();
    const before = new Map(names.map(name => [name, { size: spriteArt(name).size, mask: mask(spriteArt(name)), box: artBox(name) }]));
    setActorRefinement(true); clearBitmapCache();
    for (const name of names) {
      const art = spriteArt(name), base = before.get(name)!;
      expect(art.size, name).toBe(base.size);
      expect(mask(art), name).toEqual(base.mask);
      expect(artBox(name), name).toEqual(base.box);
    }
  }, 20_000); // the first to draw all of them, it also puts every sprite together

  it('details every whole monster and climber, caches the result, and restores original art exactly', () => {
    setActorRefinement(false);
    const subjects = [...Object.keys(MONSTER_PARTS), ...climberNames];
    const before = new Map(subjects.map(name => [name, JSON.stringify(spriteArt(name))]));
    const effect = JSON.stringify(spriteArt('coin'));
    expect(setActorRefinement(true)).toBe(true);
    expect(actorRefinementEnabled()).toBe(true);
    for (const name of subjects) {
      const art = spriteArt(name);
      expect(JSON.stringify(art), name).not.toBe(before.get(name));
      expect(spriteArt(name)).toBe(art);
    }
    expect(JSON.stringify(spriteArt('coin'))).toBe(effect);
    expect(setActorRefinement(true)).toBe(false);
    setActorRefinement(false);
    for (const name of subjects) expect(JSON.stringify(spriteArt(name)), name).toBe(before.get(name));
  });
});

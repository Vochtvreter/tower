/** Preserve the approved picker artwork and its bounded images, with Spire lights inside the native floor-progress bands. */
import { describe, expect, it } from 'vitest';
import { CROOKED_SPIRE, SET_ONE_ORDER, TOWERS } from '../../game/data';
import { SELECTOR_ART_SIZE, SELECTOR_THEMES, SPIRE_SELECTOR_LIGHTS, selectorProgressPic, selectorTowerPic } from './selectorArt';
import type { Pic } from './paint';

// Exact source pixels of the owner's approved candidate, spire-selector-73d90b878aa8b9ed34e3.
// Runtime WebP bytes and decoded pixels are checked separately by scripts/check-tower-selection.mjs.
const APPROVED_PICS: Record<string, string> = {
  'spire-open': '705c445e9d7099b4d9e1e09c69852554982f1cb3bdfdc1ea13d9198d9feacc8a',
  'spire-locked': 'b76c4a3b7a09d7e3deb7855acf23ccdc684446cebf220c8e4b3bd1a43468bacf',
  'fangs-open': 'bd407a3073ac0bc419d60eef125bbaaca300c82776a375f4bf6eda15eec51f28',
  'fangs-locked': '0f302337ebd49278f111fdbbc2573b596005be2902ad5968e654e39cbb6bd987',
  'beacon-open': '009f10cc081c5ba1a5fd2b525d7dd0eac0bce815f8d54ebe038b395ba0178f66',
  'beacon-locked': 'affe360f6d8b3a3507aab91efa6c10c57194b9b97538a06ad3115842795c570c',
  'ziggurat-open': '077e21300d58396ad1f19cff2fbd2619b3c65fd0b63fa228cfe16fc133f8a5d8',
  'ziggurat-locked': '223c506743f641450581e600cf5fa33e0cafff39f2d07c09d11f99fe57a3763e',
  'needle-open': 'ca6309e072f1fe8e691d242eb3c9ffc5c6c8ce463a5220e28d4cc5fb606fcb1f',
  'needle-locked': '9797e4191e77b79cb33fe34a8e7d8bed09e85fe2b5ba2a6522feb69b29ef7d35',
  'spire-progress': '984f6ed5e6d2ab2718341c9cf34f829aa81b3c91b9d5dd4e844b987168a13b68',
};
const pictures: Record<string, Pic> = Object.fromEntries(SELECTOR_THEMES.flatMap(theme => [
  [`${theme}-open`, selectorTowerPic(theme)],
  [`${theme}-locked`, selectorTowerPic(theme, { locked: true })],
]));
pictures['spire-progress'] = selectorProgressPic();
const alpha = (c: string | null) => c ? c.length > 7 ? parseInt(c.slice(7, 9), 16) : 255 : 0;

describe('approved tower picker illustrations', () => {
  it('preserves every approved source pixel after extracting the picker from the map study', async () => {
    expect(Object.keys(pictures)).toEqual(Object.keys(APPROVED_PICS));
    for (const [name, p] of Object.entries(pictures)) {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(p)));
      const hash = [...new Uint8Array(digest)].map(n => n.toString(16).padStart(2, '0')).join('');
      expect(hash, name).toBe(APPROVED_PICS[name]);
    }
  });

  it('covers the ordinary set with bounded open and locked illustrations that keep the same silhouette', () => {
    expect([...SELECTOR_THEMES]).toEqual(SET_ONE_ORDER.map(id => TOWERS[id].theme));
    expect(SELECTOR_ART_SIZE).toEqual({ w: 224, h: 420 });
    let decodedBytes = 0;
    for (const p of Object.values(pictures)) {
      expect([p.w, p.h, p.px.length]).toEqual([224, 420, 224 * 420]);
      decodedBytes += p.w * p.h * 4;
    }
    expect(decodedBytes).toBeLessThan(4 * 1024 * 1024);
    for (const theme of SELECTOR_THEMES) {
      expect(pictures[`${theme}-locked`].px.map(alpha), theme).toEqual(pictures[`${theme}-open`].px.map(alpha));
    }
  });

  it('places each Spire lamp wholly in the floor band selected by the native best-floor clip', () => {
    const progress = pictures['spire-progress'];
    expect(SPIRE_SELECTOR_LIGHTS).toHaveLength(CROOKED_SPIRE.floors.length);
    for (const [floor, band] of SPIRE_SELECTOR_LIGHTS.entries()) {
      expect([band.floor, band.top, band.bottom]).toEqual([floor, 420 - (floor + 1) * 28, 420 - floor * 28]);
      expect(band.windows.length).toBeGreaterThan(0);
      for (const w of band.windows) {
        expect(w.x).toBeGreaterThanOrEqual(0);
        expect(w.x + w.w).toBeLessThanOrEqual(224);
        expect(w.y).toBeGreaterThanOrEqual(band.top);
        expect(w.y + w.h).toBeLessThanOrEqual(band.bottom);
        expect(alpha(progress.px[(w.y + 6) * progress.w + w.x + 2])).toBe(255);
        for (const best of [0, 7, CROOKED_SPIRE.floors.length]) {
          const height = best >= CROOKED_SPIRE.floors.length ? 420 : best * 28;
          expect(w.y + 6 >= 420 - height, `floor ${floor + 1} at best ${best}`).toBe(floor < best);
        }
      }
    }
    const roofRows = 420 - CROOKED_SPIRE.floors.length * 28;
    expect(progress.px.slice(0, roofRows * progress.w).every(c => alpha(c) === 0)).toBe(true);
  });
});

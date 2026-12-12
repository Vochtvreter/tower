/** The Blood Moon's move effects: every monster's move draws, with sprites that exist, and ends. */

import { describe, expect, it } from 'vitest';
import { heroMoonFx, moonMoveFx } from './moonFx';
import type { FxNode } from './fx';
import { lifeOf } from './fx';
import { ART } from '../ui/sprites';
import { ECLIPSE, MOON_MOVES } from '../game/data';

function sprites(n: FxNode, out: string[] = []): string[] {
  if (n.paint && 'sprite' in n.paint) out.push(n.paint.sprite);
  for (const k of n.kids ?? []) sprites(k, out);
  return out;
}

describe('moon move effects', () => {
  it('every monster with a moon move draws one that ends, from sprites that exist', () => {
    for (const type of Object.keys(MOON_MOVES)) {
      for (const landed of [false, true]) {
        const node = moonMoveFx({ type, left: 600, size: 192, feet: 150, landed });
        for (const s of sprites(node)) expect(ART[s], `${type}: ${s}`).toBeDefined();
        expect(lifeOf(node), type).toBeLessThan(2);
      }
      expect(moonMoveFx({ type, left: 600, size: 192, feet: 150, landed: false }).kids!.length, type).toBeGreaterThan(0);
    }
  });

  it('the Eclipse draws each of its phases (B21): its call, the moon falling and its shards', () => {
    for (const move of [undefined, ECLIPSE.shards, ECLIPSE.totality])
      for (const landed of [false, true]) {
        const node = moonMoveFx({ type: 'eclipse', left: 600, size: 240, feet: 150, landed, move });
        expect(node.kids!.length, `${move} ${landed}`).toBeGreaterThan(0);
        for (const s of sprites(node)) expect(ART[s]).toBeDefined();
        expect(lifeOf(node)).toBeLessThan(2);
      }
  });

  it('the marks on the climber show only while they last', () => {
    expect(heroMoonFx({ hex: false, web: false, coil: false, beam: false }, false)).toHaveLength(0);
    const all = heroMoonFx({ hex: true, web: true, coil: true, beam: true }, false);
    expect(all.length).toBeGreaterThanOrEqual(4);
    for (const n of all) for (const s of sprites(n)) expect(ART[s]).toBeDefined();
  });
});

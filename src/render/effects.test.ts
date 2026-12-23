import { describe, expect, it } from 'vitest';
import { chestFx, chestGold, cushionProp, fallFx, floatFx, foeFx, foeStatusFx, moveFx, wideFx, wipeFx } from './effects';
import type { FxNode } from './fx';
import { lifeOf } from './fx';
import { HERO_RIGS } from './hero';
import { ART, FOE_PARTS } from '../ui/sprites';
import { CLASS_IDS, ENEMIES, T_DEAD, T_LOOT, TOWERS, classMoves } from '../game/data';
import { FOE_RIGS } from './foes';
import { foeLook } from './looks';

/** Every class's moves that show an effect: all but the second attack form and the raising of the shield. */
const MOVES = Object.fromEntries(CLASS_IDS.map((c) => [c, classMoves(c).filter((m) => m !== 'attack-b' && m !== 'bulwark')]));
const params = { ey: 222, alt: false, drain: false, still: false };

/** Every sprite a tree paints. */
function sprites(n: FxNode, out: string[] = []): string[] {
  if (n.paint && 'sprite' in n.paint) out.push(n.paint.sprite);
  for (const k of n.kids ?? []) sprites(k, out);
  return out;
}

describe('canvas effects', () => {
  it('give every move of every class an effect that ends', () => {
    for (const [cls, kinds] of Object.entries(MOVES)) {
      for (const kind of kinds) {
        const node = moveFx(cls, kind, params);
        expect(node, `${cls} ${kind}`).not.toBeNull();
        const life = lifeOf(node!);
        expect(life, `${cls} ${kind}`).toBeGreaterThan(0.1);
        expect(life, `${cls} ${kind}`).toBeLessThan(1.5);
        for (const s of sprites(node!)) expect(ART[s], s).toBeDefined();
      }
    }
  });

  it('add the siphon motes to a draining move', () => {
    const plain = sprites(moveFx('spellwright', 'frost', params)!).length;
    const drain = moveFx('spellwright', 'frost', { ...params, drain: true })!;
    expect(drain.kids).toHaveLength(2);
    expect(sprites(drain).length).toBe(plain);
  });

  it('give every enemy an attack effect, the warden two', () => {
    for (const type of Object.keys(FOE_PARTS)) {
      for (const seq of [1, 2]) expect(foeFx({ type, seq, left: 500, size: 144, feet: 150 }), `${type} ${seq}`).not.toBeNull();
    }
    const fist = foeFx({ type: 'warden', seq: 1, left: 500, size: 288, feet: 150 })!;
    const toll = foeFx({ type: 'warden', seq: 2, left: 500, size: 288, feet: 150 })!;
    expect(fist.kids!.length).not.toBe(toll.kids!.length);
    expect(foeFx({ type: 'spider', seq: 1, left: 500, size: 144, feet: 150 })!.tone).toBe('venom');
  });

  it('draw every enemy of every tower: art in parts, a rig for those parts, and a different attack for each boss form', () => {
    const met = new Set(Object.values(TOWERS).flatMap((t) => [t.boss, ...t.pools.flatMap((p) => p.types)]));
    for (const type of met) expect(ENEMIES[type], type).toBeDefined();
    for (const type of Object.keys(ENEMIES)) {
      expect(FOE_PARTS[type], type).toBeDefined();
      const rig = FOE_RIGS[type]!;
      expect(rig, type).toBeDefined();
      expect(rig.parts.map((p) => p.art)).toEqual(FOE_PARTS[type].map((p) => `${type}${p}`));
      for (const part of rig.parts) expect(ART[part.art], part.art).toBeDefined();
      expect(ART[type], type).toBeDefined();
      if (ENEMIES[type].boss) expect(ART[`${type}Icon`], `${type}Icon`).toBeDefined();
      // The Matriarch's bite and stab look alike on the climber; every other boss shows two.
      if (ENEMIES[type].boss && type !== 'matriarch') {
        const a = foeFx({ type, seq: 1, left: 500, size: 288, feet: 150 })!;
        const b = foeFx({ type, seq: 2, left: 500, size: 288, feet: 150 })!;
        expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
      }
    }
  });

  it('draw status effects only for what is being done, and stars not through ice', () => {
    const none = { stunned: false, frozen: false, slowed: false, burning: false, wounded: false };
    expect(foeStatusFx(none, 'slime', 144, false)).toHaveLength(0);
    expect(foeStatusFx({ ...none, stunned: true }, 'slime', 144, false)).toHaveLength(1);
    expect(foeStatusFx({ ...none, stunned: true, frozen: true }, 'slime', 144, false)).toHaveLength(1);
    expect(foeStatusFx({ ...none, slowed: true }, 'slime', 144, true)).toHaveLength(0);
  });

  it('let custard run off a creamed face, and hold a slipped one\'s stars over it where it lies, no higher than when it stands', () => {
    const none = { stunned: false, frozen: false, slowed: false, burning: false, wounded: false };
    for (const type of Object.keys(FOE_RIGS)) {
      for (const w of [192, 240, 360]) {
        const [stands] = foeStatusFx({ ...none, stunned: true }, type, w, false);
        const [lies] = foeStatusFx({ ...none, stunned: true, slipped: true }, type, w, false);
        expect(sprites(lies), type).toEqual(sprites(stands));
        expect(lies.box![1], `${type} ${w}`).toBeGreaterThanOrEqual(stands.box![1]);
        expect(lies.box![1], `${type} ${w}`).toBeLessThan(w * 1.5);
        expect(lies.box![0], `${type} ${w}`).toBeLessThanOrEqual(w * 0.8);
        // beside a boss that others join their plates begin at its shoulder: no star goes past it (46 out, and half a star)
        const { right } = foeLook(type).shoulders ?? {};
        if (right && w === 360) expect(lies.box![0] + 59, type).toBeLessThanOrEqual(w / 2 + right * 1.5);
      }
    }
    expect(foeStatusFx({ ...none, creamed: true }, 'slime', 192, false).length).toBeGreaterThan(0);
    // with motion reduced nothing runs: the custard on its face is part of the figure
    expect(foeStatusFx({ ...none, creamed: true }, 'slime', 192, true)).toHaveLength(0);
  });

  it('draw what the clown leaves about, from art that exists: his cushion, a blow gone wide, custard shaken off, his own peel', () => {
    const passing = [wideFx(), wipeFx({ ey: 222, face: [0, -40] }), fallFx('clown')!];
    for (const node of [cushionProp(false), cushionProp(true), ...passing]) for (const s of sprites(node)) expect(ART[s], s).toBeDefined();
    expect(sprites(cushionProp(true))).toEqual(['cushionFx']);
    for (const node of passing) {
      expect(lifeOf(node)).toBeGreaterThan(0.1);
      // his fall is the longest of them, and is over before he is carried off
      expect(lifeOf(node)).toBeLessThanOrEqual(T_DEAD);
    }
    // nobody else slips on a peel as they fall
    for (const c of CLASS_IDS) if (c !== 'clown') expect(fallFx(c), c).toBeNull();
  });

  it('float numbers up and away', () => {
    const n = floatFx('crit', '64!', 300, 200);
    expect(n.paint && 'text' in n.paint && n.paint.text).toBe('64!');
    expect(lifeOf(n)).toBeCloseTo(1.3);
  });
});

describe('the chest', () => {
  it('throws out what it gave for no longer than the loot lasts, from art that exists', () => {
    for (const still of [false, true]) {
      const node = chestFx(676, 332, still);
      expect(lifeOf(node)).toBeGreaterThan(0.3);
      expect(lifeOf(node)).toBeLessThanOrEqual(T_LOOT + 1e-9);
      for (const s of sprites(node)) expect(ART[s], s).toBeDefined();
    }
    // with motion reduced the prize only shows: no coins fly
    expect(sprites(chestFx(676, 332, true))).toEqual(['chestCoin']);
    expect(sprites(chestFx(676, 332, false)).filter((s) => s === 'coin').length).toBeGreaterThan(2);
  });

  it('counts its gold over its mouth, with the coin the kills\' gold has', () => {
    const node = chestGold(676, 332, 51);
    expect(node.paint && 'text' in node.paint && node.paint.text).toBe('+51');
    expect(sprites(node)).toEqual(['coin']);
    expect(node.box![1]).toBeLessThan(332);
  });

  it('has its art shut and open, on the map too', () => {
    for (const name of ['bigChest', 'bigChestOpen', 'chest', 'chestOpen', 'chestCoin']) expect(ART[name], name).toBeDefined();
    expect(ART.bigChest.layers).not.toEqual(ART.bigChestOpen.layers);
  });
});

describe('climber rigs', () => {
  it('draw parts that exist, with a clip for every move the class makes', () => {
    for (const [cls, rig] of Object.entries(HERO_RIGS)) {
      for (const p of rig.parts) expect(ART[p.art], p.art).toBeDefined();
      // what it holds for a moment (a pie), during a move it has
      for (const p of rig.props ?? []) {
        expect(ART[p.art], p.art).toBeDefined();
        expect(rig.acts[p.on], `${cls} ${p.on}`).toBeDefined();
      }
      expect(ART[cls], cls).toBeDefined();
      for (const kind of classMoves(cls as (typeof CLASS_IDS)[number])) if (kind !== 'bulwark') expect(rig.acts[kind], `${cls} ${kind}`).toBeDefined();
    }
  });
});

import { sharedSave } from '../testSaves';
import { describe, expect, it } from 'vitest';
import { ENEMIES, FINAL_PHASES, PERKS, PERK_IDS, SUMMIT, TAINT_EVERY, TOWERS, SET_ONE_ORDER, TROPHIES } from './data';
import type { EnemyType, PerkId } from './data';
import { simulate } from './forecast';
import {
  NO_EDGE,
  beginClimb,
  buyPerk,
  chooseClass,
  enterTower,
  hasKeystone,
  hero,
  heroStats,
  huntDone,
  huntOpen,
  huntShown,
  huntText,
  hunting,
  huntProblem,
  migrateSave,
  newGame,
  perkOpen,
  perkPrice,
  perkPath,
  perkProblem,
  perkText,
  perkVs,
  rollTaint,
  setHunt,
  step,
  taintChance,
  trophyHome,
  SAVE_VERSION,
} from './sim';
import type { ClassId, Enemy, Game } from './types';

/** A climber at a tower's gate with every tower cleared, grown enough to farm it. */
function cleared(towerId = 'crooked', classId: ClassId = 'knight', seed = 7): Game {
  const g = newGame(seed);
  chooseClass(g, classId);
  for (const id of SET_ONE_ORDER) hero(g).towers[id].cleared = true;
  const c = hero(g);
  c.level = 60;
  c.points = { health: 20, armor: 10, power: 19, speed: 10, wisdom: 0, luck: 0 };
  enterTower(g, towerId);
  return g;
}

/** Everything a climb showed, step by step: enough to tell two climbs apart. */
function play(g: Game, seconds = 400): string {
  const seen: string[] = [];
  beginClimb(g);
  for (let t = 0; t < seconds && g.run!.phase !== 'gate'; t += 0.05) {
    step(g, 0.05);
    const e = g.run!.enemy;
    if (e) seen.push(`${e.name}:${Math.round(e.hp)}:${Math.round(g.run!.hp)}`);
  }
  return seen.join('|');
}

/** A full tree, bought by hand. */
function fullTree(): Record<string, number> {
  return Object.fromEntries(PERK_IDS.map((id) => [id, PERKS[id].max]));
}

describe('the tainted', () => {
  it('never come up unless the player hunts, in a tower that is cleared', () => {
    const g = cleared();
    const tainted = play(g).includes('Tainted');
    expect(tainted).toBe(false);
    // A tower not yet cleared cannot be hunted in.
    const fresh = newGame(7);
    chooseClass(fresh, 'knight');
    enterTower(fresh);
    expect(huntProblem(fresh, 'crooked')).toMatch(/Clear/);
    expect(setHunt(fresh, 'crooked', true)).toBe(false);
    expect(huntProblem(fresh, SUMMIT.id)).not.toBeNull();
  });

  it('leave every climb that is not a hunt exactly as it was, whatever perks are held (P2)', () => {
    for (const classId of ['knight', 'spellwright'] as ClassId[]) {
      const plain = cleared('fangs', classId);
      const perked = cleared('fangs', classId);
      hero(perked).perks = fullTree();
      expect(play(perked)).toBe(play(plain));
      expect(heroStats(hero(perked))).toEqual(heroStats(hero(plain)));
    }
  });

  it('come up on a hunt, stronger, and each leaves its own trophy', () => {
    const g = cleared();
    expect(setHunt(g, 'crooked', true)).toBe(true);
    const seen = play(g);
    expect(seen).toContain('Tainted');
    const c = hero(g);
    const kinds = Object.keys(c.trophies);
    expect(kinds.length).toBeGreaterThan(0);
    for (const k of kinds) expect(TROPHIES[k as EnemyType], k).toBeDefined();
    // The trophies of the climb are on its result, and the Hunt has shown itself.
    expect(g.run!.result?.trophies).toEqual(c.trophies);
    expect(huntOpen(c)).toBe(true);
    // A hunt brings no common materials.
    const commons = Object.keys(g.run!.result!.mats).filter((m) => ['gel', 'hide', 'iron', 'wick'].includes(m));
    expect(commons).toEqual([]);
  });

  it('gather near the top, twice as often among elites, and the guarantee forces one', () => {
    expect(taintChance(5, false, false)).toBeGreaterThan(taintChance(0, false, false));
    expect(taintChance(2, true, false)).toBeCloseTo(2 * taintChance(2, false, false));
    const c = { dry: {} as Record<string, number> };
    let met = 0;
    while (!rollTaint(c, 'bat', 0, 0.99)) met++;
    expect(met).toBe(TAINT_EVERY);
    expect(c.dry['taint:bat']).toBe(0);
  });

  it('are forecast like any climb: the same hunt on the same dice twice', () => {
    const g = cleared();
    setHunt(g, 'crooked', true);
    const a = simulate(g.save, { towerId: 'crooked', climbs: 3 });
    const b = simulate(g.save, { towerId: 'crooked', climbs: 3 });
    expect(a.each).toEqual(b.each);
    // A forecast plays on a copy: nothing is taken or counted on the real climber.
    expect(hero(g).trophies).toEqual({});
    expect(hero(g).dry).toEqual({});
  });
});

describe('trophies', () => {
  it('every monster has one, found in one tower', () => {
    for (const type of Object.keys(ENEMIES)) {
      expect(TROPHIES[type as EnemyType], type).toBeTruthy();
      const home = trophyHome(type);
      expect(home, type).not.toBeNull();
      expect(TOWERS[home!.towerId].floors.length).toBeGreaterThanOrEqual(home!.to);
    }
    expect(new Set(Object.values(TROPHIES)).size).toBe(Object.keys(TROPHIES).length);
  });

  it('every one is wanted by a perk, and each keystone takes the seal shard of its phase’s tower', () => {
    const wanted = new Set(PERK_IDS.flatMap((id) => PERKS[id].takes));
    for (const type of Object.keys(TROPHIES)) expect(wanted.has(type as EnemyType), type).toBe(true);
    FINAL_PHASES.forEach((phase, i) => {
      const key = PERKS[phase.keystone];
      expect(key.kind).toBe('keystone');
      expect(key.phase).toBe(i + 1);
      expect(key.takes[0]).toBe(TOWERS[phase.tower].boss);
    });
  });
});

describe('the tree', () => {
  it('opens a perk only on the perks it stands on, a capstone on all of them', () => {
    const c = { perks: {} as Record<string, number> };
    expect(perkOpen(c, 'eye')).toBe(true);
    expect(perkOpen(c, 'bane')).toBe(false);
    c.perks = { eye: 1 };
    expect(perkOpen(c, 'bane')).toBe(true);
    c.perks = { eye: 1, unshaken: 1 };
    expect(perkOpen(c, 'vigil')).toBe(false);
    c.perks = { eye: 1, unshaken: 1, clean: 1 };
    expect(perkOpen(c, 'vigil')).toBe(true);
    // Every perk can be reached from the root.
    const held: Record<string, number> = {};
    for (let pass = 0; pass < PERK_IDS.length; pass++) for (const id of PERK_IDS) if (perkOpen({ perks: held }, id)) held[id] = 1;
    expect(Object.keys(held).sort()).toEqual([...PERK_IDS].sort());
  });

  it('takes exactly its price, in its own trophies and gold, and stops at its top', () => {
    const g = cleared();
    const c = hero(g);
    expect(perkProblem(g, 'eye')).toMatch(new RegExp(`Needs ${perkPrice('eye', 1).trophies[0][1]} Graven Skull.*tainted Bone Guards in The Crooked Spire`));
    const price = perkPrice('eye', 1);
    for (const [type, n] of price.trophies) c.trophies[type] = n + 1;
    c.trophies.slime = 9;
    expect(perkProblem(g, 'eye')).toMatch(/gold/);
    hero(g).gold = price.gold + 5;
    expect(perkProblem(g, 'eye')).toBeNull();
    const before = c.perks;
    expect(buyPerk(g, 'eye')).toBe(true);
    expect(c.perks).not.toBe(before);
    expect(c.perks.eye).toBe(1);
    expect(hero(g).gold).toBe(5);
    for (const [type] of price.trophies) expect(c.trophies[type]).toBe(1);
    expect(c.trophies.slime).toBe(9);
    expect(perkProblem(g, 'eye')).toMatch(/as high as it goes/);
    expect(buyPerk(g, 'eye')).toBe(false);
    expect(perkProblem(g, 'killing')).toMatch(/Rending Light and Hexbreaker/);
  });

  it('names the way to a perk from the foot of the tree, and where its first step\'s trophies come from', () => {
    expect(perkPath({ perks: {} }, 'rending')).toEqual(['eye', 'bane', 'sundering', 'rending']);
    expect(perkPath({ perks: { eye: 1, bane: 1 } }, 'rending')).toEqual(['sundering', 'rending']);
    expect(perkPath({ perks: { rending: 1 } }, 'rending')).toEqual([]);
    // A capstone needs every perk it names, each by its own way.
    expect(perkPath({ perks: { eye: 1, bane: 1, sundering: 1 } }, 'killing')).toEqual(['rending', 'hexbreaker', 'killing']);
    const g = cleared();
    hero(g).perks = { eye: 1, bane: 1 };
    expect(perkProblem(g, 'rending')).toMatch(/Needs a rank of Sundering first: Black Claw \(The Drowned Beacon\) and Gilt Carapace \(The Hanging Ziggurat\)/);
  });

  it('costs more each rank, and a keystone takes seal shards', () => {
    expect(perkPrice('bane', 10).trophies[0][1]).toBeGreaterThan(perkPrice('bane', 1).trophies[0][1] * 10);
    expect(perkPrice('bane', 2).gold).toBeGreaterThan(perkPrice('bane', 1).gold);
    const [seal, other] = perkPrice('unshaken', 1).trophies;
    expect(seal[0]).toBe('warden');
    expect(other[1]).toBeGreaterThan(seal[1]);
  });

  it('acts against the tainted only, each perk on one thing', () => {
    const c = { perks: fullTree() };
    expect(perkVs(c, { tainted: undefined })).toBe(NO_EDGE);
    expect(perkVs(c, null)).toBe(NO_EDGE);
    expect(perkVs({ perks: {} }, { tainted: true })).toEqual(NO_EDGE);
    for (const id of PERK_IDS) {
      const edge = perkVs({ perks: { [id]: PERKS[id].max } }, { tainted: true });
      const changed = (Object.keys(NO_EDGE) as (keyof typeof NO_EDGE)[]).filter((k) => edge[k] !== NO_EDGE[k]);
      expect(changed.length, id).toBe(1);
      expect(perkText(id as PerkId, 1).length, id).toBeGreaterThan(10);
    }
    for (let phase = 1; phase <= FINAL_PHASES.length; phase++) {
      expect(hasKeystone({ perks: {} }, phase)).toBe(false);
      expect(hasKeystone(c, phase)).toBe(true);
    }
  });

  it('makes the tainted fall faster and hit softer', () => {
    const fight = (perks: Record<string, number>) => {
      const g = cleared('crooked', 'knight', 11);
      hero(g).perks = perks;
      // A climber the tainted can stand against for a while.
      hero(g).level = 22;
      hero(g).points = { health: 8, armor: 4, power: 5, speed: 4, wisdom: 0, luck: 0 };
      setHunt(g, 'crooked', true);
      beginClimb(g);
      // Ten seconds against the first tainted monster, neither able to fall: what the climber dealt and took.
      let dealt = 0;
      let taken = 0;
      let left = 10;
      let first: Enemy | null = null;
      for (let t = 0; t < 600 && g.run!.phase !== 'gate' && left > 0; t += 0.05) {
        const e = g.run!.enemy;
        if (e?.tainted && !first) {
          first = e;
          e.hp = e.maxHp = 1e9;
          g.run!.hp = 1e9;
        }
        const hp = first?.hp ?? 0;
        const mine = g.run!.hp;
        step(g, 0.05);
        if (!first) continue;
        left -= 0.05;
        dealt += Math.max(0, hp - first.hp);
        taken += Math.max(0, mine - g.run!.hp);
      }
      return { dealt, taken };
    };
    const none = fight({});
    expect(none.dealt).toBeGreaterThan(0);
    expect(none.taken).toBeGreaterThan(0);
    // The same dice bring the same first tainted monster: Strike hits it harder, and Endure takes less from it.
    expect(fight({ eye: 1, bane: 10, sundering: 5 }).dealt).toBeGreaterThan(none.dealt * 1.1);
    expect(fight({ eye: 1, warding: 10 }).taken).toBeLessThan(none.taken);
  });
});

describe('a whole tree', () => {
  it('folds the Hunt away and ends the hunting, and its perks go on counting', () => {
    const g = cleared();
    const c = hero(g);
    c.trophies = { bat: 3 };
    setHunt(g, 'crooked', true);
    expect(huntShown(c)).toBe(true);
    expect(hunting(g, 'crooked')).toBe(true);
    // One rank short of whole: still shown.
    const whole = Object.fromEntries(PERK_IDS.map((id) => [id, PERKS[id].max]));
    c.perks = { ...whole, bane: PERKS.bane.max - 1 };
    expect(huntDone(c)).toBe(false);
    expect(huntShown(c)).toBe(true);
    c.perks = whole;
    expect(huntDone(c)).toBe(true);
    expect(huntOpen(c)).toBe(true);
    expect(huntShown(c)).toBe(false);
    // The switch left on hunts no more, and cannot be set again.
    expect(hunting(g, 'crooked')).toBe(false);
    expect(huntProblem(g, 'crooked')).toMatch(/complete/);
    expect(setHunt(g, 'fangs', true)).toBe(false);
    beginClimb(g);
    expect(g.run!.hunt).toBeFalsy();
    // What it gives is unchanged, and can be said in a line.
    expect(perkVs(c, { tainted: false, moon: true }).dmg).toBeGreaterThan(1);
    expect(huntText(c)).toMatch(/more damage/);
    expect(huntText(c)).toContain(PERKS.stillness.name);
  });
});

describe('saves', () => {
  it('a save from before the Hunt gains empty perks, trophies and the summit', () => {
    const g = newGame(3);
    chooseClass(g, 'knight');
    const old = sharedSave(g.save, 17) as Record<string, unknown> & { chars: Record<string, Record<string, unknown>>; towers: Record<string, unknown> };
    delete old.towers[SUMMIT.id];
    for (const c of Object.values(old.chars)) {
      delete c.perks;
      delete c.trophies;
    }
    const read = migrateSave(old)!;
    expect(read.version).toBe(SAVE_VERSION);
    expect(read.chars.knight.perks).toEqual({});
    expect(read.chars.knight.trophies).toEqual({});
    expect(read.chars.knight.towers[SUMMIT.id]).toEqual({ best: 0, cleared: false, lastDeath: null });
    // A second read changes nothing.
    expect(migrateSave(JSON.parse(JSON.stringify(read)))).toEqual(read);
  });

  it('puts right what a broken save holds', () => {
    const g = cleared();
    const c = hero(g);
    c.perks = { bane: 99, nope: 3, eye: -2 };
    c.trophies = { bat: 4.7, dragon: 9 };
    hero(g).hunt = { crooked: true, summit: true, nope: true };
    hero(g).towerId = SUMMIT.id;
    const read = migrateSave(JSON.parse(JSON.stringify(g.save)))!;
    expect(read.chars.knight.perks).toEqual({ bane: PERKS.bane.max });
    expect(read.chars.knight.trophies).toEqual({ bat: 4 });
    expect(read.chars.knight.hunt).toEqual({ crooked: true });
    expect(read.chars.knight.towerId).toBe(SET_ONE_ORDER[0]);
  });
});

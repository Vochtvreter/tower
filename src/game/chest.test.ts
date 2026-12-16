import { describe, expect, it } from 'vitest';
import { BELLOWS_STEP, CHEST_BONUS, CHEST_JACKPOT, CHEST_ONLY_DRY, CHEST_STONE_KILLS, COLOURS, STILLS, STONE_DROP, SUMMIT, TIER_CHEST, TOWERS, TOWER_MATS, TOWER_ORDER } from './data';
import {
  alchemyOf, beginClimb, bonusesAway, bonusesFor, brew, brewSeconds, buyUpgrade, carve, carveProblem, chestCommons, chestGoldAt, chestWords, chooseClass, dropStone, enterTower, fullPenta, giveBonus, hero, migrateSave,
  newGame, newPenta, openChest, potionPowers, potionWords, stills, tickBrews, upgradeCost, upgradeProblem,
} from './sim';
import { CHEST_SINCE } from './save';
import type { ChestLoot, Game } from './types';

/** A knight on a climb of a tower, standing on a floor, with the towers before it cleared. */
function climbing(towerId = 'crooked', floor = 2, seed = 7): Game {
  const g = newGame(seed);
  chooseClass(g, 'knight');
  const c = hero(g);
  for (const t of TOWER_ORDER.slice(0, TOWER_ORDER.indexOf(towerId))) c.towers[t] = { ...c.towers[t], best: 1, cleared: true };
  if (TOWERS[towerId].moon) {
    c.towers[SUMMIT.id] = { ...c.towers[SUMMIT.id], best: 1, cleared: true };
    delete c.penta;
  }
  enterTower(g, towerId);
  beginClimb(g);
  g.run!.floor = floor;
  return g;
}

/** Open `n` chests on the climb. */
function open(g: Game, n: number): ChestLoot[] {
  return Array.from({ length: n }, () => ({ ...openChest(g, g.run!) }));
}

describe('a chest\'s loot table', () => {
  it('always holds gold and often one of its tower\'s commons, and pays them to the climber and the climb', () => {
    const g = climbing();
    const c = hero(g);
    const before = { gold: c.gold, run: g.run!.gold };
    const loots = open(g, 200);
    const commons = chestCommons('crooked');
    expect(commons).toEqual(['iron', 'hide', 'gel', 'wick']);
    for (const loot of loots) {
      expect(loot.gold).toBeGreaterThanOrEqual(chestGoldAt('crooked', 2));
      expect(Object.keys(loot.mats).filter((m) => commons.includes(m)).length).toBeLessThanOrEqual(1);
    }
    // Every common comes up, none far more than the others.
    for (const m of commons) expect(loots.filter((l) => l.mats[m]).length, m).toBeGreaterThan(12);
    const gold = loots.reduce((n, l) => n + l.gold, 0);
    expect(c.gold - before.gold).toBe(gold);
    expect(g.run!.gold - before.run).toBe(gold);
    for (const m of commons) expect(c.mats[m] ?? 0).toBe(loots.reduce((n, l) => n + (l.mats[m] ?? 0), 0));
    expect(g.run!.chest).toEqual(loots[loots.length - 1]);
  });

  it('holds more commons higher in the tower, as kills drop more there', () => {
    const count = (floor: number) => open(climbing('crooked', floor), 100).reduce((n, l) => n + chestCommons('crooked').reduce((k, m) => k + (l.mats[m] ?? 0), 0), 0);
    expect(count(7)).toBeGreaterThan(count(0) * 2);
  });

  it('holds what only its tower\'s chests hold about every other time, and never stays dry for long', () => {
    for (const towerId of ['crooked', 'needle']) {
      const g = climbing(towerId);
      const only = TOWER_MATS[towerId].chest;
      const loots = open(g, 400);
      const found = loots.filter((l) => l.mats[only]).length;
      expect(found / loots.length, towerId).toBeGreaterThan(0.45);
      expect(found / loots.length, towerId).toBeLessThan(0.7);
      let dry = 0;
      for (const l of loots) {
        dry = l.mats[only] ? 0 : dry + 1;
        expect(dry).toBeLessThanOrEqual(CHEST_ONLY_DRY);
      }
      // No other tower's.
      for (const t of TOWER_ORDER) if (t !== towerId) expect(hero(g).mats[TOWER_MATS[t].chest] ?? 0).toBe(0);
    }
  });

  it('holds no commons on a hunt, as a hunt\'s kills drop none', () => {
    const g = climbing();
    g.run!.hunt = true;
    for (const loot of open(g, 50)) expect(Object.keys(loot.mats).filter((m) => chestCommons('crooked').includes(m))).toEqual([]);
  });

  it('holds a stone only under the Blood Moon, and not every time', () => {
    const pale = climbing('needle');
    hero(pale).penta = newPenta(1);
    expect(open(pale, 100).some((l) => l.stone)).toBe(false);
    const g = climbing('bloodspire');
    const none = open(g, 50);
    expect(none.some((l) => l.stone)).toBe(false);
    hero(g).penta = newPenta(1);
    g.run!.stoneChance = 0;
    const loots = open(g, 400);
    // Found, the pouch full or not (a stone found with it full may be ground on the spot and is not shown).
    const stones = g.run!.stones ?? 0;
    expect(loots.filter((l) => l.stone).length).toBeGreaterThan(0);
    const chance = STONE_DROP * CHEST_STONE_KILLS;
    expect(stones / loots.length).toBeGreaterThan(chance - 0.1);
    expect(stones / loots.length).toBeLessThan(chance + 0.1);
    // What time away pays stones from: the sum of the chances.
    expect(g.run!.stoneChance).toBeCloseTo(loots.length * chance, 6);
    // And it holds the blood tower's own materials.
    expect(hero(g).mats[TOWER_MATS.bloodspire.chest]).toBeGreaterThan(0);
  });

  it('now and then holds a bonus, and says what it held', () => {
    const g = climbing();
    const loots = open(g, 2000);
    const bonus = loots.filter((l) => l.bonus);
    expect(bonus.length / loots.length).toBeGreaterThan(CHEST_BONUS / 2);
    expect(bonus.length / loots.length).toBeLessThan(CHEST_BONUS * 2);
    expect(g.run!.bonusChance).toBeCloseTo(loots.length * CHEST_BONUS, 6);
    // With no recipe known and no moon, a bonus is the tower's rare or a jackpot.
    expect(new Set(bonus.map((l) => l.bonus))).toEqual(new Set(['rare', 'jackpot']));
    const jackpot = bonus.find((l) => l.bonus === 'jackpot')!;
    expect(jackpot.gold).toBe(chestGoldAt('crooked', 2) * (1 + CHEST_JACKPOT));
    expect(chestWords({ gold: 1200, mats: { hide: 3, wax: 1 } })).toBe('1,200 gold, 3 Hide and 1 Sealing Wax');
    expect(chestWords({ gold: 5, mats: {} })).toBe('5 gold');
  });
});

describe('a chest\'s bonus', () => {
  it('is only what the climber can use: a potion needs a recipe known, a chisel the moon and the Pentagram', () => {
    const g = climbing();
    const c = hero(g);
    expect(bonusesFor(c, 'crooked').map((b) => b.gives)).toEqual(['jackpot', 'rare']);
    alchemyOf(c).known = ['vigor'];
    expect(bonusesFor(c, 'crooked').map((b) => b.gives)).toEqual(['jackpot', 'rare', 'potion']);
    expect(bonusesFor(c, 'bloodspire').map((b) => b.gives)).toEqual(['jackpot', 'rare', 'potion']);
    c.penta = newPenta(1);
    expect(bonusesFor(c, 'bloodspire').map((b) => b.gives)).toEqual(['jackpot', 'rare', 'potion', 'chisel']);
    expect(bonusesFor(c, 'crooked').map((b) => b.gives)).toEqual(['jackpot', 'rare', 'potion']);
  });

  it('gives the rare, a potion onto the shelf, a chisel or a jackpot', () => {
    const g = climbing();
    const c = hero(g);
    alchemyOf(c).known = ['vigor'];
    c.penta = newPenta(1);
    const table = bonusesFor(c, 'bloodspire');
    const total = table.reduce((n, b) => n + b.weight, 0);
    const rollFor = (gives: string) => {
      let at = 0;
      for (const b of table) {
        if (b.gives === gives) return (at + b.weight / 2) / total;
        at += b.weight;
      }
      return 0;
    };
    expect(giveBonus(c, 'bloodspire', rollFor('rare'), 0, 100)).toEqual({ bonus: 'rare', mats: { [TOWER_MATS.bloodspire.rare]: 1 } });
    expect(c.mats[TOWER_MATS.bloodspire.rare]).toBe(1);
    expect(giveBonus(c, 'bloodspire', rollFor('potion'), 0, 100)).toMatchObject({ bonus: 'potion', potion: 'vigor' });
    expect(c.alchemy!.shelf.vigor).toBe(1);
    expect(c.alchemy!.brewed.vigor ?? 0).toBe(0);
    expect(giveBonus(c, 'bloodspire', rollFor('chisel'), 0, 100).bonus).toBe('chisel');
    expect(c.penta.chisels).toBe(1);
    expect(giveBonus(c, 'bloodspire', rollFor('jackpot'), 0, 100)).toMatchObject({ bonus: 'jackpot', jackpot: 100 * CHEST_JACKPOT });
  });

  it('comes home from time away as from a live chest, the jackpot\'s gold left to the climbs', () => {
    const g = climbing();
    const c = hero(g);
    const gold = c.gold;
    let i = 0;
    const got = bonusesAway(c, 'crooked', 40, () => ((i++ * 0.37) % 1));
    expect(c.gold).toBe(gold);
    expect(got.mats[TOWER_MATS.crooked.rare]).toBeGreaterThan(0);
    expect(c.mats[TOWER_MATS.crooked.rare]).toBe(got.mats[TOWER_MATS.crooked.rare]);
  });
});

describe('what the chest materials buy', () => {
  it('the alchemist\'s bellows make the still faster, a level a pale tower', () => {
    const g = climbing();
    const c = hero(g);
    expect(upgradeProblem(c, 'bellows')).toMatch(/first tower is cleared/);
    c.towers.crooked = { ...c.towers.crooked, best: 5, cleared: true };
    const cost = upgradeCost(c, 'bellows')!;
    expect(cost.mat).toBe('wax');
    expect(upgradeProblem(c, 'bellows')).toMatch(/Sealing Wax, found in the chests of/);
    c.mats.wax = cost.n;
    expect(upgradeProblem(c, 'bellows')).toMatch(/gold/);
    c.gold = cost.gold;
    const before = brewSeconds(c);
    expect(buyUpgrade(c, 'bellows')).toBe(true);
    expect(c.mats.wax).toBe(0);
    expect(c.gold).toBe(0);
    expect(brewSeconds(c)).toBeCloseTo(before / (1 + BELLOWS_STEP), 6);
    expect(upgradeCost(c, 'bellows')!.mat).toBe('antivenom');
    // It comes through a save.
    const read = migrateSave(JSON.parse(JSON.stringify(g.save)))!;
    expect(read.chars.knight.alchemy!.bellows).toBe(1);
  });

  it('another still brews a second potion at the same time', () => {
    const g = climbing();
    const c = hero(g);
    c.towers.crooked = { ...c.towers.crooked, best: 5, cleared: true };
    Object.assign(alchemyOf(c), { known: ['vigor'], know: 4 });
    c.mats = { hide: 100, [TOWER_MATS[STILLS[0].tower].chest]: STILLS[0].n };
    c.gold = 1e12;
    expect(stills(c)).toBe(1);
    expect(buyUpgrade(c, 'stills')).toBe(true);
    expect(stills(c)).toBe(2);
    expect(brew(c, 'vigor') && brew(c, 'vigor')).toBe(true);
    tickBrews(c, brewSeconds(c));
    expect(c.alchemy!.shelf.vigor).toBe(2);
  });

  it('a Moon Chisel carves a shard to the colour picked', () => {
    const p = fullPenta(3);
    const s = p.stones[0];
    const colour = (s.shards[1] + 1) % COLOURS;
    expect(carveProblem(p, s.id, 1, colour)).toMatch(/Moon Chisel/);
    p.chisels = 1;
    expect(carveProblem(p, s.id, 1, s.shards[1] % COLOURS === s.shards[1] ? s.shards[1] : 0)).toMatch(/already|null/);
    const others = s.shards.filter((_, i) => i !== 1);
    expect(carve(p, s.id, 1, colour)).toBe(true);
    expect(p.stones[0].shards[1]).toBe(colour);
    expect(p.stones[0].shards.filter((_, i) => i !== 1)).toEqual(others);
    expect(p.chisels).toBe(0);
    expect(carve(p, s.id, 2, colour)).toBe(false);
  });

  it('a Seeker\'s Philter makes kills drop stones more often, not chests', () => {
    const g = climbing('bloodspire');
    const c = hero(g);
    c.penta = newPenta(1);
    g.run!.stoneChance = 0;
    dropStone(g, g.run!, false, false);
    expect(g.run!.stoneChance).toBeCloseTo(STONE_DROP, 9);
    Object.assign(alchemyOf(c), { active: { seeker: 600 }, rev: 99 });
    g.run!.stoneChance = 0;
    dropStone(g, g.run!, false, false);
    expect(g.run!.stoneChance).toBeCloseTo(STONE_DROP * 1.5, 9);
    g.run!.stoneChance = 0;
    dropStone(g, g.run!, false, false, CHEST_STONE_KILLS);
    expect(g.run!.stoneChance).toBeCloseTo(STONE_DROP * CHEST_STONE_KILLS, 9);
  });

  it('a Seeker\'s Philter is a drink for drops, and speaks of stones only once there is a Pentagram', () => {
    const g = climbing('needle');
    const c = hero(g);
    expect(potionPowers(c).drops).toBe(0);
    Object.assign(alchemyOf(c), { active: { seeker: 600 }, rev: 99 });
    expect(potionPowers(c).drops).toBeCloseTo(0.5, 9);
    expect(potionPowers(c).stones).toBeCloseTo(0.5, 9);
    expect(potionWords(c, 'seeker')).toBe('material drops');
    c.penta = newPenta(1);
    expect(potionWords(c, 'seeker')).toContain('stones');
    expect(potionWords(c, 'plenty')).toBe('material drops');
  });
});

describe('a save from before the chests', () => {
  it('is given what the tiers of the towers it has cleared still take', () => {
    const g = climbing('fangs');
    const c = hero(g);
    c.tiers = { weapon: 1, offhand: 0, armor: 0 };
    const old = JSON.parse(JSON.stringify(g.save));
    old.version = CHEST_SINCE - 1;
    const read = migrateSave(old)!;
    // The Spire is cleared and two pieces have not taken its tier; the Fangs are not cleared.
    expect(read.chars.knight.mats.wax).toBe(2 * TIER_CHEST);
    expect(read.chars.knight.mats.antivenom ?? 0).toBe(0);
    // A save of today is given nothing.
    expect(migrateSave(JSON.parse(JSON.stringify(g.save)))!.chars.knight.mats.wax ?? 0).toBe(0);
  });
});

import { describe, expect, it } from 'vitest';
import { SCALAR_DIALS, LEVEL_CAP, MOON_XP_STEP, XP_CURVE_BASE, XP_CURVE_POWER, xpToNext, xpWorth, BREW_QUEUE, KNOW_SHELF, MASTERY_FIRST, MASTERY_STEP, POTIONS, POTION_SECONDS, TOWER_ORDER, ADDITIONS, ADDITION_IDS, ADD_COST, ADD_LASTS, ADD_CRIT, ADD_GOLD, RESEARCH_BATCH, RESEARCH_SECONDS, SET_ONE_ORDER, TOWER_MATS, rarityOf, FINDS, FIND_IDS, BOONS, BOON_LASTS, BOON_POTENCY, BOON_THRIFT, FIND_RARE_HOURS, FIND_EPIC_HOURS, FIND_SPREAD, ADD_RARE_POWER, POTION_IDS, MOON_IDS, MOON_POTENCY, STEEP_SHARE, STEEP_TIME, TWINS, PALE_IDS, moonOf, SET_TWO_ORDER, BLOOD_IDS, ADD_BLOOD_RARE, BOON_MOONBREW, BOON_SHELF, BOON_STEEP, BOON_MASTERY, BOON_CONDENSE, POTION_SHELF, RESEARCH_PASSES, RESEARCH_PASSES_STEP, RESEARCH_TIERS, RESEARCH_TIER_POTENCY } from './data';
import { tickAlchemy, tickFinds, findSeen, hasBoon, bottleSeconds, boonWords, stills, potionShare, recipeOpen, researchMats, batchOf, additionOf, additionWords, additionsWorking, infusedOf, knownAdditions, potionCover, setAddition, alchemyOf, discoveries, research, researchProblem, researchSeconds, tickResearch, repairAlchemy, alchemyOpen, condenseLeft, condenseSeconds, condensing, tickCondense, brew, brewProblem, brewSeconds, brewing, stillLeft, tickBrews, condense, condenseProblem, drink, enterTower, hero, heroStats, knowPrice, masteryOf, migrateSave, newGame, potionPowers, setKeep, step, tickPotions, keepUp, beginClimb, researchTier, researchGauge, researchTop, passesTo, researchBonus, additionSize, setRepeat } from './sim';
import { steep, steepCost, steepProblem, steepSeconds, potionWaits, shelfMax } from './alchemy';
import { payAbsence } from './absence';
import { gainXp } from './run';
import type { Character, Game } from './types';
import type { PotionId } from './data';

/** Condense `n` knowledge and wait for it. */
function known(c: Character, n: number): boolean {
  const ok = condense(c, n);
  tickCondense(c, n * condenseSeconds());
  return ok;
}

/** Brew one and wait for the still to finish it. */
function made(c: Character, id: PotionId): boolean {
  const ok = brew(c, id);
  tickBrews(c, brewSeconds());
  return ok;
}

/** Research `mats` together, pass after pass, until each one's first tier is full (what teaches). */
function teach(c: Character, mats: string[]) {
  while (mats.some((m) => researchTier(c, m) < 1)) {
    expect(research(c, mats)).toBe(true);
    tickResearch(c, researchSeconds(mats.length));
  }
}

/** A knight who has cleared the first tower and reached the second, with plenty to spend. */
function alchemist(seed = 5): Game {
  const g = newGame(seed);
  g.save.classId = 'knight';
  const c = hero(g);
  c.towers[TOWER_ORDER[0]] = { ...c.towers[TOWER_ORDER[0]], best: 5, cleared: true };
  c.towers[TOWER_ORDER[1]] = { ...c.towers[TOWER_ORDER[1]], best: 3 };
  c.level = 12;
  c.xp = 1e9;
  c.gold = 1e9;
  c.mats = { hide: 500, fang: 500 };
  // The book holds the recipes of the towers reached (research is tested on its own).
  alchemyOf(c).known = ['vigor', 'fury'];
  return g;
}

describe('the recipe book', () => {
  it('starts empty, and a recipe is found once every reagent’s first tier of research is full', () => {
    const g = newGame(3);
    g.save.classId = 'knight';
    const c = hero(g);
    c.towers[TOWER_ORDER[0]] = { ...c.towers[TOWER_ORDER[0]], best: 5, cleared: true };
    c.mats = { hide: 300, wick: 300, gel: 300, iron: 300, lantern: 300 };
    expect(alchemyOf(c).known).toEqual([]);
    expect(researchProblem(c, ['lantern'])).toMatch(/reagent/);
    expect(researchProblem(c, ['hide', 'wick', 'gel', 'iron'])).toMatch(/at most/);
    expect(research(c, ['hide', 'wick', 'gel'])).toBe(true);
    expect(c.mats).toMatchObject({ hide: 300 - RESEARCH_BATCH, wick: 300 - RESEARCH_BATCH, gel: 300 - RESEARCH_BATCH });
    expect(researchProblem(c, ['iron'])).toMatch(/already/);
    tickResearch(c, researchSeconds(3) - 1);
    expect(researchGauge(c, 'hide')).toEqual({ tier: 0, top: RESEARCH_TIERS, into: 0, need: RESEARCH_PASSES });
    tickResearch(c, 1);
    // One pass fills a third of the first tier and teaches nothing yet.
    expect(researchGauge(c, 'hide')).toEqual({ tier: 0, top: RESEARCH_TIERS, into: 1, need: RESEARCH_PASSES });
    expect(c.alchemy!.known).toEqual([]);
    // Hide alone makes Vigor: its first tier full teaches it. Wick and gel each make half of Plenty, so wick alone
    // teaches nothing, and gel's first tier full later finds Plenty whatever it is studied with.
    for (let i = 1; i < RESEARCH_PASSES; i++) {
      research(c, ['hide', 'wick']);
      tickResearch(c, researchSeconds(2));
    }
    expect(c.alchemy!.known).toEqual(['vigor']);
    expect(c.alchemy!.found).toEqual(['vigor']);
    expect(researchTier(c, 'wick')).toBe(1);
    for (let i = 1; i < RESEARCH_PASSES; i++) {
      research(c, ['gel', 'iron']);
      tickResearch(c, researchSeconds(2));
    }
    expect(c.alchemy!.found).toEqual(['plenty']);
    expect(c.alchemy!.known!.sort()).toEqual(['plenty', 'vigor']);
    expect(discoveries([], ['wick'])).toEqual([]);
    // The batch is spent all the same.
    expect(c.mats.iron).toBe(300 - (RESEARCH_PASSES - 1) * RESEARCH_BATCH);
  });

  it('fills each material’s gauge in tiers, the later ones longer, and refuses one researched in full', () => {
    const c = hero(alchemist());
    c.mats.hide = 1000;
    expect(passesTo('hide', 1)).toBe(RESEARCH_PASSES);
    expect(passesTo('hide', 2)).toBe(2 * RESEARCH_PASSES + RESEARCH_PASSES_STEP);
    let n = 0;
    while (!researchProblem(c, ['hide'])) {
      research(c, ['hide']);
      tickResearch(c, researchSeconds(1));
      n++;
    }
    expect(n).toBe(passesTo('hide', RESEARCH_TIERS));
    expect(researchTier(c, 'hide')).toBe(RESEARCH_TIERS);
    expect(researchProblem(c, ['hide'])).toMatch(/in full/);
    // An epic or a legendary find has one tier of one pass; a rare find a tier a pass.
    expect(researchTop('bellheart')).toBe(1);
    expect(passesTo('bellheart', 1)).toBe(1);
    expect(researchTop('gravedust')).toBe(RESEARCH_TIERS);
    expect(passesTo('gravedust', RESEARCH_TIERS)).toBe(RESEARCH_TIERS);
  });

  it('makes a potion slightly stronger for each tier past the first of its reagents, and an addition too', () => {
    const c = hero(alchemist());
    c.mats = { hide: 1000, wick: 1000, gel: 1000, wax: 1000 };
    alchemyOf(c).known = [];
    teach(c, ['hide', 'wick', 'gel', 'wax'].slice(0, 3));
    teach(c, ['wax']);
    const first = potionShare(c, 'vigor');
    const plenty = potionShare(c, 'plenty');
    const wax = additionSize(c, 'wax');
    expect(researchBonus(c, 'vigor')).toBe(1);
    // Hide to its top: Vigor is stronger by two tiers' worth.
    while (!researchProblem(c, ['hide'])) {
      research(c, ['hide']);
      tickResearch(c, researchSeconds(1));
    }
    expect(potionShare(c, 'vigor')).toBeCloseTo(first * (1 + 2 * RESEARCH_TIER_POTENCY), 9);
    // One of Plenty's two reagents a tier up: half a tier's worth.
    while (researchTier(c, 'wick') < 2) {
      research(c, ['wick']);
      tickResearch(c, researchSeconds(1));
    }
    expect(potionShare(c, 'plenty')).toBeCloseTo(plenty * (1 + RESEARCH_TIER_POTENCY / 2), 9);
    while (researchTier(c, 'wax') < 2) {
      research(c, ['wax']);
      tickResearch(c, researchSeconds(1));
    }
    expect(additionSize(c, 'wax')).toBeCloseTo(wax * (1 + RESEARCH_TIER_POTENCY), 9);
    expect(c.alchemy!.journal![0].up).toEqual({ wax: 2 });
  });

  it('takes several passes paid at once, made one after another', () => {
    const c = hero(alchemist());
    c.mats = { hide: 100 };
    expect(researchProblem(c, ['hide'], 99)).toMatch(/fewer passes/);
    expect(research(c, ['hide'], RESEARCH_PASSES)).toBe(true);
    expect(c.mats.hide).toBe(100 - RESEARCH_PASSES * RESEARCH_BATCH);
    tickResearch(c, researchSeconds(1));
    expect(researchTier(c, 'hide')).toBe(0);
    expect(c.alchemy!.research?.more).toBe(RESEARCH_PASSES - 2);
    tickResearch(c, researchSeconds(1) * 10);
    expect(researchTier(c, 'hide')).toBe(1);
    expect(c.alchemy!.known).toContain('vigor');
    expect(c.alchemy!.research).toBeUndefined();
  });

  it('researches the same materials again when repeat is on, until each is in full or runs short', () => {
    const c = hero(alchemist());
    c.mats = { hide: 1000, wick: RESEARCH_BATCH * 2 };
    setRepeat(c, true);
    research(c, ['hide', 'wick']);
    // A long stretch away: every pass is made in turn.
    tickResearch(c, researchSeconds(2) * 2);
    expect(c.mats.wick).toBe(0);
    // Wick ran out: hide goes on alone.
    expect(c.alchemy!.research?.mats).toEqual(['hide']);
    tickResearch(c, researchSeconds(1) * 100);
    expect(researchTier(c, 'hide')).toBe(RESEARCH_TIERS);
    expect(c.alchemy!.research).toBeUndefined();
    expect(c.alchemy!.journal!.length).toBe(passesTo('hide', RESEARCH_TIERS));
  });

  it('keeps the recipes an old save could brew, and adds none it could not', () => {
    const g = newGame(4);
    g.save.classId = 'knight';
    const c = hero(g);
    c.towers[TOWER_ORDER[0]] = { ...c.towers[TOWER_ORDER[0]], best: 5, cleared: true };
    c.towers[TOWER_ORDER[1]] = { ...c.towers[TOWER_ORDER[1]], best: 2 };
    c.alchemy = { know: 2, shelf: { vigor: 1 }, active: {}, keep: {}, brewed: { vigor: 3 }, still: [], rev: 0 };
    repairAlchemy(c);
    expect(c.alchemy!.known).toEqual(['vigor', 'fury']);
    // A climber who never used the alchemist starts with an empty book.
    const fresh = hero(newGame(5));
    fresh.alchemy = alchemyOf({ ...fresh, alchemy: undefined } as typeof fresh);
    expect(fresh.alchemy.known).toEqual([]);
  });

  it('brews the drinks of what a climb brings: experience, gold and drops', () => {
    const g = alchemist();
    const c = hero(g);
    c.alchemy!.known = ['sage', 'gilt', 'plenty'];
    c.mats = { pearl: 10, stormgel: 10, scarab: 20, linen: 20, wick: 10, gel: 10 };
    known(c, 3);
    made(c, 'sage');
    made(c, 'gilt');
    made(c, 'plenty');
    const stats = heroStats(c);
    drink(c, 'sage');
    drink(c, 'gilt');
    drink(c, 'plenty');
    expect(potionPowers(c)).toMatchObject({ xp: POTIONS.sage.share, gold: POTIONS.gilt.share, drops: POTIONS.plenty.share });
    // They strengthen what the climb brings, not the climber.
    expect(heroStats(c)).toEqual(stats);
    enterTower(g);
    beginClimb(g);
    expect(gainXp(g, g.run!, 1000)).toBe(Math.round(1000 * (1 + POTIONS.sage.share)));
  });
});

describe('the alchemist', () => {
  it('opens with the first clear, and prices knowledge from the climber’s frontier', () => {
    const g = newGame(1);
    g.save.classId = 'knight';
    const c = hero(g);
    expect(alchemyOpen(c)).toBe(false);
    expect(condenseProblem(c)).toMatch(/first tower/);
    const a = alchemist();
    const near = knowPrice(hero(a));
    hero(a).towers[TOWER_ORDER[1]].best = 9;
    const far = knowPrice(hero(a));
    expect(far.xp).toBeGreaterThan(near.xp);
    expect(far.gold).toBeGreaterThan(near.gold);
  });

  it('condenses experience and gold into knowledge, up to the shelf', () => {
    const g = alchemist();
    const c = hero(g);
    const p = knowPrice(c);
    expect(condense(c, 3)).toBe(true);
    // Paid now, held once condensed: 20 minutes each, one at a time.
    expect(c.alchemy!.know).toBe(0);
    expect(condensing(c)).toBe(3);
    expect(condenseSeconds()).toBe(20 * 60);
    expect(condenseLeft(c)).toBe(3 * condenseSeconds());
    tickCondense(c, condenseSeconds() + 1);
    expect(c.alchemy!.know).toBe(1);
    expect(condenseLeft(c)).toBe(2 * condenseSeconds() - 1);
    tickCondense(c, 10 * condenseSeconds());
    expect(c.alchemy!.know).toBe(3);
    expect(condensing(c)).toBe(0);
    expect(c.xp).toBe(1e9 - 3 * p.xp);
    expect(c.gold).toBe(1e9 - 3 * p.gold);
    expect(condense(c, KNOW_SHELF)).toBe(false);
    c.xp = p.xp - 1;
    expect(condenseProblem(c)).toMatch(/experience/);
  });

  it('brews only recipes whose tower was reached, from knowledge and the tower’s material', () => {
    const g = alchemist();
    const c = hero(g);
    expect(brewProblem(c, 'vigor')).toMatch(/knowledge/);
    known(c, 5);
    expect(brewProblem(c, 'shell')).toMatch(/book/);
    const hide = c.mats.hide;
    expect(brew(c, 'vigor')).toBe(true);
    expect(c.mats.hide).toBe(hide - POTIONS.vigor.mats.hide);
    expect(c.alchemy!.know).toBe(4);
    // Paid now, on the shelf once brewed.
    expect(c.alchemy!.shelf.vigor ?? 0).toBe(0);
    expect(brewing(c, 'vigor')).toBe(1);
    tickBrews(c, brewSeconds());
    expect(c.alchemy!.shelf.vigor).toBe(1);
    expect(brewing(c)).toBe(0);
  });

  it('brews one at a time, in order, for a good while each', () => {
    const g = alchemist();
    const c = hero(g);
    known(c, 4);
    brew(c, 'vigor');
    brew(c, 'fury');
    brew(c, 'vigor');
    expect(brewSeconds()).toBeGreaterThanOrEqual(15 * 60);
    expect(stillLeft(c)).toBeCloseTo(3 * brewSeconds(), 6);
    tickBrews(c, brewSeconds() - 1);
    expect(c.alchemy!.shelf.vigor ?? 0).toBe(0);
    tickBrews(c, 2);
    expect(c.alchemy!.shelf.vigor).toBe(1);
    expect(c.alchemy!.still.map((b) => b.id)).toEqual(['fury', 'vigor']);
    expect(c.alchemy!.brewed.vigor).toBe(1);
    // A long stretch finishes the rest at once.
    tickBrews(c, 10 * brewSeconds());
    expect(c.alchemy!.shelf).toEqual({ vigor: 2, fury: 1 });
    expect(brewing(c)).toBe(0);
  });

  it('makes several at once with more stills (an upgrade to come)', () => {
    const g = alchemist();
    const c = hero(g);
    known(c, 3);
    SCALAR_DIALS.BREW_STILLS.set(2);
    try {
      brew(c, 'vigor');
      brew(c, 'fury');
      brew(c, 'vigor');
      expect(stillLeft(c)).toBeCloseTo(2 * brewSeconds(), 6);
      tickBrews(c, brewSeconds());
      expect(c.alchemy!.shelf).toEqual({ vigor: 1, fury: 1 });
      tickBrews(c, brewSeconds());
      expect(c.alchemy!.shelf.vigor).toBe(2);
    } finally {
      SCALAR_DIALS.BREW_STILLS.set(1);
    }
  });

  it('brews on at the gate, and counts what is brewing against the shelf and the still', () => {
    const g = alchemist();
    const c = hero(g);
    c.mats.hide = 1e6;
    known(c, KNOW_SHELF);
    enterTower(g);
    brew(c, 'vigor');
    for (let i = 0; i < 20; i++) step(g, 0.5);
    expect(c.alchemy!.still[0].left).toBeCloseTo(brewSeconds() - 10, 6);
    let n = 1;
    while (brew(c, 'vigor')) n++;
    expect(n).toBe(Math.min(BREW_QUEUE, 24));
    expect(brewProblem(c, 'vigor')).toMatch(/shelf|still/);
  });

  it('condenses on at the gate and through time away, and counts what is condensing against the shelf', () => {
    const g = alchemist(9);
    const c = hero(g);
    // A climber who has not set out waits at the gate, and is paid no climbs for time away.
    g.save.runCount = 0;
    enterTower(g);
    g.run!.timer = 1e9;
    condense(c, 2);
    for (let i = 0; i < 20; i++) step(g, 0.5);
    expect(c.alchemy!.condenseLeft).toBeCloseTo(condenseSeconds() - 10, 6);
    expect(condense(c, KNOW_SHELF - 1)).toBe(false);
    expect(payAbsence(g, 0, 2 * condenseSeconds())).toBeNull();
    expect(c.alchemy!.know).toBe(2);
  });

  it('brews through time away, climbing or not', () => {
    const g = alchemist(9);
    const c = hero(g);
    g.save.runCount = 0;
    known(c, 2);
    brew(c, 'vigor');
    brew(c, 'vigor');
    expect(payAbsence(g, 0, 3 * brewSeconds())).toBeNull();
    expect(c.alchemy!.shelf.vigor).toBe(2);
  });

  it('makes the climber stronger while a potion works, and not after', () => {
    const g = alchemist();
    const c = hero(g);
    known(c, 2);
    made(c, 'vigor');
    made(c, 'fury');
    const before = heroStats(c);
    drink(c, 'vigor');
    drink(c, 'fury');
    const during = heroStats(c);
    expect(during.maxHp).toBeGreaterThan(before.maxHp * (1 + POTIONS.vigor.share) - 2);
    expect(during.power).toBeGreaterThan(before.power);
    tickPotions(c, POTION_SECONDS + 1);
    expect(potionPowers(c).health).toBe(0);
    expect(heroStats(c).maxHp).toBe(before.maxHp);
  });

  it('runs only while the climber climbs, and drinks the next when kept up', () => {
    const g = alchemist();
    const c = hero(g);
    known(c, 3);
    made(c, 'vigor');
    made(c, 'vigor');
    setKeep(c, 'vigor', true);
    expect(c.alchemy!.active.vigor).toBe(POTION_SECONDS);
    expect(c.alchemy!.shelf.vigor).toBe(1);
    enterTower(g);
    // At the gate nothing runs.
    for (let i = 0; i < 100; i++) step(g, 0.1);
    beginClimb(g);
    const left = c.alchemy!.active.vigor;
    for (let i = 0; i < 50; i++) step(g, 0.1);
    expect(c.alchemy!.active.vigor).toBeLessThan(left);
    tickPotions(c, POTION_SECONDS);
    expect(c.alchemy!.shelf.vigor).toBe(0);
    expect(c.alchemy!.active.vigor).toBeGreaterThan(0);
  });

  it('kept up, drinks again once a bottle stands on a shelf that had run dry: in the game itself, live and away', () => {
    const g = alchemist();
    const c = hero(g);
    known(c, 9);
    made(c, 'vigor');
    setKeep(c, 'vigor', true);
    tickPotions(c, POTION_SECONDS + 5);
    expect(c.alchemy!.active.vigor).toBeUndefined();
    made(c, 'vigor');
    enterTower(g, TOWER_ORDER[0]);
    beginClimb(g);
    // A forecast's climb, or the bot's, stays as it was.
    step(g, 0.05);
    expect(c.alchemy!.shelf.vigor).toBe(1);
    g.away = 0;
    step(g, 0.05);
    expect(c.alchemy!.shelf.vigor).toBe(0);
    expect(c.alchemy!.active.vigor).toBe(POTION_SECONDS);
    // Away the same: three on the shelf and none at work, two hours of climbing.
    delete c.alchemy!.active.vigor;
    c.alchemy!.shelf.vigor = 3;
    g.save.runCount = 1;
    enterTower(g, TOWER_ORDER[0]);
    payAbsence(g, 86400, 86400 + 7200);
    expect(c.alchemy!.shelf.vigor).toBe(0);
  });

  it('kept up, a pale potion is left on the shelf while its moon form works', () => {
    const c = hero(alchemist());
    const a = alchemyOf(c);
    a.keep = { vigor: true };
    a.shelf.vigor = 1;
    a.active[moonOf('vigor')] = 60;
    keepUp(c);
    expect(a.shelf.vigor).toBe(1);
    delete a.active[moonOf('vigor')];
    keepUp(c);
    expect(a.shelf.vigor).toBe(0);
    expect(a.active.vigor).toBeGreaterThan(0);
  });

  it('masters a recipe by brewing it, a step at a time', () => {
    const g = alchemist();
    const c = hero(g);
    c.mats.hide = 1e6;
    expect(masteryOf(c, 'vigor')).toBe(0);
    for (let i = 0; i < MASTERY_FIRST; i++) {
      known(c, 1);
      made(c, 'vigor');
    }
    expect(masteryOf(c, 'vigor')).toBe(1);
    drink(c, 'vigor');
    expect(potionPowers(c).health).toBeCloseTo(POTIONS.vigor.share * (1 + MASTERY_STEP), 6);
  });

  it('keeps its alchemy through a save, and puts a broken one right', () => {
    const g = alchemist();
    const c = hero(g);
    known(c, 2);
    made(c, 'vigor');
    const json = JSON.parse(JSON.stringify(g.save));
    json.chars.knight.alchemy.shelf.vigor = -4;
    json.chars.knight.alchemy.shelf.nonsense = 3;
    json.chars.knight.alchemy.know = 'lots';
    const save = migrateSave(json)!;
    expect(save.chars.knight.alchemy!.shelf).toEqual({});
    expect(save.chars.knight.alchemy!.know).toBe(0);
    expect(save.chars.knight.alchemy!.brewed.vigor).toBe(1);
  });

  it.each([5, 150, 200])('uses only bottles ready by the refill time (brew finishes at %s)', (left) => {
    const g = alchemist();
    g.save.runCount = 1;
    enterTower(g);
    const c = hero(g);
    const a = alchemyOf(c);
    a.active.fury = 150;
    a.keep.fury = true;
    a.still = [{ id: 'fury', left }];
    const live = structuredClone(c);
    for (let t = 0; t < 300; t++) {
      tickAlchemy(live, 1);
      tickPotions(live, 1);
      keepUp(live);
    }
    // Beyond the earning window, treasure chests cannot add unrelated bottles.
    payAbsence(g, 86400, 86400 + 300);
    expect(a.active).toEqual(live.alchemy!.active);
    expect(a.shelf).toEqual(live.alchemy!.shelf);
    expect(a.brewed).toEqual(live.alchemy!.brewed);
  });

  it('pays time away with the potions for the share of it they cover, and spends them', () => {
    const g = alchemist(9);
    const c = hero(g);
    g.save.runCount = 1;
    enterTower(g, TOWER_ORDER[0]);
    known(c, 2);
    made(c, 'vigor');
    drink(c, 'vigor');
    const pay = payAbsence(g, 0, 4 * 3600);
    expect(pay).not.toBeNull();
    expect(c.alchemy!.active.vigor ?? 0).toBe(0);
  });
});

describe('research and what it remembers', () => {
  it('keeps a journal of each research, newest first, and the materials studied', () => {
    const g = alchemist();
    const c = hero(g);
    c.mats = { hide: 500, wick: 500, gel: 500 };
    expect(research(c, ['wick'])).toBe(true);
    tickResearch(c, RESEARCH_SECONDS);
    expect(c.alchemy!.journal).toEqual([{ mats: ['wick'], found: [], adds: [] }]);
    for (let i = 1; i < RESEARCH_PASSES; i++) {
      expect(research(c, ['wick', 'gel'])).toBe(true);
      tickResearch(c, 2 * RESEARCH_SECONDS);
    }
    expect(c.alchemy!.journal![0]).toEqual({ mats: ['wick', 'gel'], found: [], adds: [], up: { wick: 1 } });
    research(c, ['gel']);
    tickResearch(c, RESEARCH_SECONDS);
    expect(c.alchemy!.journal![0]).toEqual({ mats: ['gel'], found: ['plenty'], adds: [], up: { gel: 1 } });
    expect(c.alchemy!.journal).toHaveLength(RESEARCH_PASSES + 1);
    expect(c.alchemy!.studied).toEqual(['wick', 'gel']);
  });

  it('gives an old save the materials of the recipes it knows as studied, and keeps the rest through a save', () => {
    const g = alchemist();
    const c = hero(g);
    repairAlchemy(c);
    expect(c.alchemy!.studied).toEqual(['hide', 'fang']);
    // A save from before the tiers: what it studied starts with its first tier full.
    expect(researchTier(c, 'hide')).toBe(1);
    expect(researchTier(c, 'wick')).toBe(0);
    c.mats.wax = 50;
    teach(c, ['wax']);
    setAddition(c, 'vigor', 'wax');
    known(c, 1);
    made(c, 'vigor');
    const save = migrateSave(JSON.parse(JSON.stringify(g.save)))!;
    const a = save.chars.knight.alchemy!;
    expect(a.adds).toEqual(['wax']);
    expect(a.plus).toEqual({ vigor: 'wax' });
    expect(a.infused).toEqual({ vigor: { wax: 1 } });
    expect(a.journal).toHaveLength(RESEARCH_PASSES);
    expect(a.studied).toContain('wax');
    expect(a.passes).toMatchObject({ hide: RESEARCH_PASSES, wax: RESEARCH_PASSES });
    // A broken one is put right: no addition never learned, no more bottles with one than the shelf holds.
    const json = JSON.parse(JSON.stringify(g.save));
    json.chars.knight.alchemy.plus = { vigor: 'prism', fury: 7 };
    json.chars.knight.alchemy.infused = { vigor: { wax: 99, nonsense: 2 } };
    json.chars.knight.alchemy.adds = ['wax', 'hide'];
    const fixed = migrateSave(json)!.chars.knight.alchemy!;
    expect(fixed.plus).toBeUndefined();
    expect(fixed.infused).toEqual({ vigor: { wax: 1 } });
    expect(fixed.adds).toEqual(['wax']);
  });

  it('gives every material a rarity, the chests’ finds a step over the commons', () => {
    for (const t of SET_ONE_ORDER) {
      expect(rarityOf(TOWER_MATS[t].offense)).toBe('common');
      expect(rarityOf(TOWER_MATS[t].chest)).toBe('uncommon');
      expect(rarityOf(TOWER_MATS[t].rare)).toBe('rare');
      expect(rarityOf(TOWER_MATS[t].boss)).toBe('epic');
    }
  });
});

describe('additions', () => {
  it('expires additions on bottles opened during a long tick', () => {
    const c = hero(alchemist());
    const a = alchemyOf(c);
    a.keep.fury = true;
    a.active.fury = 10;
    a.shelf.fury = 2;
    a.infused = { fury: { antivenom: 1 } };
    const live = structuredClone(c);
    const duration = bottleSeconds(c) + 20;
    tickPotions(c, duration);
    for (let i = 0; i < duration; i++) tickPotions(live, 1);
    expect(a.active).toEqual(live.alchemy!.active);
    expect(a.plusActive).toEqual(live.alchemy!.plusActive);
    expect(potionPowers(c)).toEqual(potionPowers(live));
  });

  /** An alchemist who has researched every chest find and holds plenty of each. */
  function adept(): Game {
    const g = alchemist();
    const c = hero(g);
    for (const m of ADDITION_IDS) c.mats[m] = 100;
    for (const m of ADDITION_IDS) teach(c, [m]);
    return g;
  }

  it('are what the first set’s chests alone hold, each with words', () => {
    expect(ADDITION_IDS).toEqual([...SET_ONE_ORDER.map((t) => TOWER_MATS[t].chest), ...FIND_IDS.filter((m) => FINDS[m].rarity === 'rare')]);
    for (const m of ADDITION_IDS) expect(additionWords(m)).not.toBe('');
    expect(ADDITIONS.wax.gives).toBe('lasts');
  });

  it('are learned by researching the chest find, whatever it is studied with', () => {
    const g = alchemist();
    const c = hero(g);
    c.mats.wax = 30;
    expect(knownAdditions(c)).toEqual([]);
    expect(setAddition(c, 'vigor', 'wax')).toBe(false);
    teach(c, ['wax', 'hide']);
    expect(knownAdditions(c)).toEqual(['wax']);
    expect(c.alchemy!.journal![0].adds).toEqual(['wax']);
    expect(c.mats.wax).toBe(30 - RESEARCH_PASSES * RESEARCH_BATCH);
  });

  it('take one more of the chest find a brew, and the bottle carries it', () => {
    const g = adept();
    const c = hero(g);
    known(c, 3);
    expect(setAddition(c, 'vigor', 'whaleoil')).toBe(true);
    expect(additionOf(c, 'vigor')).toBe('whaleoil');
    const before = c.mats.whaleoil;
    expect(made(c, 'vigor')).toBe(true);
    expect(c.mats.whaleoil).toBe(before - ADD_COST);
    expect(infusedOf(c, 'vigor')).toBe(1);
    // Without the chest find the brew is refused; with the addition taken off it is plain again.
    c.mats.whaleoil = 0;
    expect(brewProblem(c, 'vigor')).toMatch(/addition/);
    setAddition(c, 'vigor', null);
    expect(made(c, 'vigor')).toBe(true);
    expect(infusedOf(c, 'vigor')).toBe(1);
    expect(c.alchemy!.shelf.vigor).toBe(2);
  });

  it('work while their bottle does, once however many potions carry the same one', () => {
    const g = adept();
    const c = hero(g);
    known(c, 4);
    setAddition(c, 'vigor', 'whaleoil');
    setAddition(c, 'fury', 'whaleoil');
    made(c, 'vigor');
    made(c, 'fury');
    expect(potionPowers(c).crit).toBe(0);
    const plain = heroStats(c).crit;
    drink(c, 'vigor');
    expect(additionsWorking(c, 'vigor')).toEqual(['whaleoil']);
    expect(potionPowers(c).crit).toBeCloseTo(ADD_CRIT, 6);
    expect(heroStats(c).crit).toBeCloseTo(plain + ADD_CRIT * 100, 1);
    drink(c, 'fury');
    expect(potionPowers(c).crit).toBeCloseTo(ADD_CRIT, 6);
    tickPotions(c, POTION_SECONDS + 1);
    expect(potionPowers(c).crit).toBe(0);
    expect(heroStats(c).crit).toBeCloseTo(plain, 1);
    expect(c.alchemy!.plusActive).toEqual({});
  });

  it('drink the bottle with an addition first, and a plain bottle after it gives none', () => {
    const g = adept();
    const c = hero(g);
    known(c, 4);
    made(c, 'vigor');
    setAddition(c, 'vigor', 'prism');
    made(c, 'vigor');
    setKeep(c, 'vigor', true);
    expect(infusedOf(c, 'vigor')).toBe(0);
    expect(potionPowers(c).gold).toBeCloseTo(ADD_GOLD, 6);
    tickPotions(c, POTION_SECONDS + 10);
    // The second bottle, a plain one, was drunk as the first ran out.
    expect(c.alchemy!.shelf.vigor ?? 0).toBe(0);
    expect(c.alchemy!.active.vigor).toBeGreaterThan(0);
    expect(potionPowers(c).gold).toBe(0);
  });

  it('make a bottle last longer with Sealing Wax, counted in what the shelf covers', () => {
    const g = adept();
    const c = hero(g);
    known(c, 4);
    setAddition(c, 'vigor', 'wax');
    made(c, 'vigor');
    made(c, 'vigor');
    setKeep(c, 'vigor', true);
    expect(c.alchemy!.active.vigor).toBeCloseTo(POTION_SECONDS * (1 + ADD_LASTS), 6);
    expect(potionCover(c, 'vigor')).toBeCloseTo(2 * POTION_SECONDS * (1 + ADD_LASTS), 6);
  });
});

describe('the alchemist’s finds', () => {
  const HOUR = 3600;

  it('are three a first-set tower, a rare, an epic and a legendary, each with a use', () => {
    for (const t of SET_ONE_ORDER) {
      const here = FIND_IDS.filter((m) => FINDS[m].tower === t);
      expect(here.map((m) => rarityOf(m))).toEqual(['rare', 'epic', 'legendary']);
      expect(ADDITIONS[here[0]], here[0]).toBeDefined();
      expect(POTION_IDS.some((id) => (POTIONS[id] as { key?: string }).key === here[1]), here[1]).toBe(true);
      expect(boonWords(here[2]), here[2]).not.toBe('');
      for (const m of here) expect(researchMats()).toContain(m);
    }
  });

  it('come with the time climbed in their own tower, never later than twice the usual wait, on luck of their own', () => {
    const g = alchemist();
    const c = hero(g);
    const seed = g.save.seed;
    // Nothing before the wait can be over, nothing in another tower.
    expect(tickFinds(c, 'fangs', 1000 * HOUR)?.gravedust).toBeUndefined();
    expect(c.mats.gravedust ?? 0).toBe(0);
    let n = 0;
    let longest = 0;
    let since = 0;
    for (let i = 0; i < 4000; i++) {
      since += 0.25;
      const got = tickFinds(c, 'crooked', 0.25 * HOUR)?.gravedust ?? 0;
      if (got) {
        n += got;
        longest = Math.max(longest, since);
        since = 0;
      }
    }
    expect(longest).toBeLessThanOrEqual(FIND_RARE_HOURS * (1 + FIND_SPREAD) + 0.25);
    expect(longest).toBeLessThanOrEqual(2 * FIND_RARE_HOURS + 0.25);
    expect(1000 / n).toBeGreaterThan(FIND_RARE_HOURS * 0.9);
    expect(1000 / n).toBeLessThan(FIND_RARE_HOURS * 1.1);
    expect(c.mats.gravedust).toBe(n);
    // The climb's own luck is not drawn.
    expect(g.save.seed).toBe(seed);
  });

  it('bring one epic and one legendary, and no more until it is researched, then never again', () => {
    const g = alchemist();
    const c = hero(g);
    tickFinds(c, 'crooked', 1000 * HOUR);
    expect(c.mats.bellheart).toBe(1);
    expect(c.mats.firstflame).toBe(1);
    expect(findSeen(c, 'bellheart')).toBe(true);
    expect(findSeen(c, 'queenegg')).toBe(false);
    expect(research(c, ['bellheart'])).toBe(true);
    expect(c.mats.bellheart).toBe(0);
    tickResearch(c, RESEARCH_SECONDS);
    expect(recipeOpen(c, 'keen')).toBe(true);
    expect(c.alchemy!.journal![0].found).toEqual(['keen']);
    tickFinds(c, 'crooked', 1000 * HOUR);
    expect(c.mats.bellheart).toBe(0);
    expect(c.mats.firstflame).toBe(1);
    expect(findSeen(c, 'bellheart')).toBe(true);
  });

  it('do not come in a forecast or for the bot: only the game itself finds them', () => {
    const g = alchemist();
    const c = hero(g);
    enterTower(g, 'crooked');
    beginClimb(g);
    for (let i = 0; i < 2000; i++) step(g, 0.1);
    expect(c.alchemy?.finds).toBeUndefined();
  });

  it('teach an epic find’s recipe by the find alone, never by its reagents', () => {
    const mats = Object.keys(POTIONS.keen.mats);
    expect(discoveries([], mats)).not.toContain('keen');
    expect(discoveries([], ['bellheart'])).toEqual(['keen']);
  });

  it('take one of a find to research, and one rare a brew as an addition worth more than a chest find’s', () => {
    const g = alchemist();
    const c = hero(g);
    expect(batchOf('kingvenom')).toBe(1);
    expect(researchProblem(c, ['kingvenom'])).toMatch(/hold no/);
    c.mats.kingvenom = 3;
    expect(research(c, ['kingvenom'])).toBe(true);
    tickResearch(c, RESEARCH_SECONDS);
    expect(knownAdditions(c)).toContain('kingvenom');
    known(c, 2);
    setAddition(c, 'vigor', 'kingvenom');
    made(c, 'vigor');
    expect(c.mats.kingvenom).toBe(2 - ADD_COST);
    setKeep(c, 'vigor', true);
    tickPotions(c, 1);
    expect(potionPowers(c).power).toBeCloseTo(ADD_RARE_POWER, 6);
    expect(ADD_RARE_POWER).toBeGreaterThan(ADD_CRIT);
  });

  it('give something that lasts for a legendary find researched, each its own', () => {
    const g = alchemist();
    const c = hero(g);
    const before = { stills: stills(c), bottle: bottleSeconds(c), brew: brewSeconds(c), share: potionShare(c, 'vigor'), price: knowPrice(c) };
    for (const m of Object.keys(BOONS)) {
      c.mats[m] = 1;
      expect(research(c, [m]), m).toBe(true);
      tickResearch(c, RESEARCH_SECONDS);
    }
    for (const kind of ['still', 'lasts', 'bellows', 'potency', 'thrift'] as const) expect(hasBoon(c, kind), kind).toBe(true);
    expect(stills(c)).toBe(before.stills + 1);
    expect(bottleSeconds(c)).toBeCloseTo(before.bottle * (1 + BOON_LASTS), 6);
    expect(brewSeconds(c)).toBeLessThan(before.brew);
    expect(potionShare(c, 'vigor')).toBeCloseTo(before.share * (1 + BOON_POTENCY), 6);
    expect(knowPrice(c).gold).toBeLessThanOrEqual(Math.ceil(before.price.gold * (1 - BOON_THRIFT)) + 1);
    // A save keeps them.
    const fixed = migrateSave(JSON.parse(JSON.stringify(g.save)))!.chars.knight.alchemy!;
    expect(fixed.boons).toEqual(Object.keys(BOONS));
  });

  it('come from time away at what the time earns, and the notice tells of them', () => {
    const g = alchemist();
    const c = hero(g);
    enterTower(g, 'crooked');
    const pay = payAbsence(g, 0, 6 * HOUR);
    const got = c.mats.gravedust ?? 0;
    expect(pay?.mats.gravedust ?? 0).toBe(got);
    // Six hours away earn for fewer than six: never more finds than open play brings at the soonest.
    expect(got).toBeLessThanOrEqual(Math.ceil(6 / (FIND_RARE_HOURS * (1 - FIND_SPREAD))));
    expect(c.mats.bellheart ?? 0).toBe(0);
    expect(FIND_EPIC_HOURS).toBeGreaterThan(6);
  });
});

describe('the moon forms', () => {
  /** The alchemist above with Vigor in the book, a few of its bottles and a pile of its blood twin. */
  function moonlit(): Character {
    const c = hero(alchemist());
    c.mats.nighthide = 500;
    c.alchemy!.know = 20;
    for (let i = 0; i < 3; i++) made(c, 'vigor');
    return c;
  }

  it('are one a recipe, from the blood twins of its reagents, stronger by MOON_POTENCY', () => {
    expect(MOON_IDS.length).toBe(PALE_IDS.length);
    for (const id of PALE_IDS) {
      const moon = POTIONS[moonOf(id)];
      expect(moon.pale).toBe(id);
      expect(Object.keys(moon.mats).sort()).toEqual(Object.keys(POTIONS[id].mats).map((m) => TWINS[m]).sort());
      // Every twin it takes can be researched.
      for (const m of Object.keys(moon.mats)) expect(researchMats()).toContain(m);
      expect(moon.key).toBeUndefined();
    }
    const c = moonlit();
    alchemyOf(c).known!.push('bloodVigor');
    expect(potionShare(c, 'bloodVigor')).toBeCloseTo(potionShare(c, 'vigor') * MOON_POTENCY);
  });

  it('are found by researching the twins, only with the pale recipe in the book', () => {
    expect(discoveries([], ['nighthide'])).toEqual([]);
    expect(discoveries(['vigor'], ['nighthide'])).toEqual(['bloodVigor']);
    // Found with the pale recipe in the same research.
    expect(discoveries([], ['hide', 'nighthide']).sort()).toEqual(['bloodVigor', 'vigor']);
    // An epic find's recipe: the twins teach its moon form once the find has taught it.
    expect(discoveries([], ['bloodiron', 'redwick'])).toEqual([]);
    expect(discoveries(['keen'], ['bloodiron', 'redwick'])).toEqual(['bloodKeen']);
    const c = moonlit();
    expect(brewProblem(c, 'bloodVigor')).toMatch(/blood twins/);
    research(c, ['nighthide'], RESEARCH_PASSES);
    tickResearch(c, researchSeconds(1) * RESEARCH_PASSES);
    expect(recipeOpen(c, 'bloodVigor')).toBe(true);
    expect(made(c, 'bloodVigor')).toBe(true);
    expect(c.alchemy!.shelf.bloodVigor).toBe(1);
  });

  it('share their mastery with the pale recipe', () => {
    const c = moonlit();
    alchemyOf(c).known!.push('bloodVigor');
    c.alchemy!.brewed = { vigor: MASTERY_FIRST - 1 };
    expect(masteryOf(c, 'bloodVigor')).toBe(0);
    made(c, 'bloodVigor');
    expect(masteryOf(c, 'vigor')).toBe(1);
    expect(masteryOf(c, 'bloodVigor')).toBe(1);
  });

  it('never stack with the pale form: the pale one waits while the moon form works, and goes on after', () => {
    const c = moonlit();
    alchemyOf(c).known!.push('bloodVigor');
    made(c, 'bloodVigor');
    drink(c, 'vigor');
    const pale = potionPowers(c).health;
    expect(pale).toBeCloseTo(potionShare(c, 'vigor'));
    drink(c, 'bloodVigor');
    expect(potionPowers(c).health).toBeCloseTo(potionShare(c, 'bloodVigor'));
    expect(potionWaits(c, 'vigor')).toBe(true);
    const left = c.alchemy!.active.vigor;
    tickPotions(c, POTION_SECONDS / 2);
    expect(c.alchemy!.active.vigor).toBe(left);
    tickPotions(c, POTION_SECONDS / 2);
    expect(c.alchemy!.active.bloodVigor).toBeUndefined();
    expect(potionWaits(c, 'vigor')).toBe(false);
    expect(potionPowers(c).health).toBeCloseTo(pale);
  });

  it('can be steeped from a pale bottle with a share of the twins, in a share of a brew’s time, no knowledge', () => {
    const c = moonlit();
    expect(steepProblem(c, 'vigor')).toMatch(/moon form/);
    expect(steepProblem(c, 'bloodVigor')).toMatch(/blood twins/);
    alchemyOf(c).known!.push('bloodVigor');
    const cost = steepCost('bloodVigor');
    expect(cost.bottle).toBe('vigor');
    expect(cost.mats.nighthide).toBe(Math.ceil(POTIONS.bloodVigor.mats.nighthide * STEEP_SHARE));
    expect(steepSeconds()).toBeCloseTo(brewSeconds() * STEEP_TIME);
    const know = c.alchemy!.know;
    const hide = c.mats.nighthide;
    const brews = c.alchemy!.brewed.vigor;
    expect(steep(c, 'bloodVigor')).toBe(true);
    expect(c.alchemy!.shelf.vigor).toBe(2);
    expect(c.alchemy!.know).toBe(know);
    expect(c.mats.nighthide).toBe(hide - cost.mats.nighthide);
    tickBrews(c, steepSeconds() - 1);
    expect(c.alchemy!.shelf.bloodVigor ?? 0).toBe(0);
    tickBrews(c, 1);
    expect(c.alchemy!.shelf.bloodVigor).toBe(1);
    // The bottle was counted toward mastery when it was brewed pale.
    expect((c.alchemy!.brewed.vigor ?? 0) + (c.alchemy!.brewed.bloodVigor ?? 0)).toBe(brews);
    c.alchemy!.shelf.vigor = 0;
    expect(steepProblem(c, 'bloodVigor')).toMatch(/from the shelf/);
  });

  it('keep a pale bottle’s addition when it is steeped, taking a plain bottle first', () => {
    const c = moonlit();
    alchemyOf(c).known!.push('bloodVigor');
    c.alchemy!.adds = ['wax'];
    c.alchemy!.infused = { vigor: { wax: 1 } };
    steep(c, 'bloodVigor');
    expect(c.alchemy!.still.at(-1)!.plus).toBeUndefined();
    steep(c, 'bloodVigor');
    steep(c, 'bloodVigor');
    expect(c.alchemy!.still.at(-1)!.plus).toBe('wax');
    expect(infusedOf(c, 'vigor')).toBe(0);
    tickBrews(c, steepSeconds() * 3);
    expect(infusedOf(c, 'bloodVigor')).toBe(1);
  });

  it('keep a steeping through a save', () => {
    const c = moonlit();
    alchemyOf(c).known!.push('bloodVigor');
    steep(c, 'bloodVigor');
    repairAlchemy(c);
    expect(c.alchemy!.still.at(-1)).toMatchObject({ id: 'bloodVigor', steep: true });
    expect(c.alchemy!.known).toContain('bloodVigor');
  });
});

describe('the blood towers’ finds', () => {
  it('are three a blood tower too, a rare, an epic and a legendary, each with a use of its own', () => {
    const kinds = new Set<string>();
    for (const t of SET_TWO_ORDER) {
      const here = FIND_IDS.filter((m) => FINDS[m].tower === t);
      expect(here.map((m) => rarityOf(m)), t).toEqual(['rare', 'epic', 'legendary']);
      expect(ADDITIONS[here[0]], here[0]).toBeDefined();
      const recipe = BLOOD_IDS.find((id) => POTIONS[id].key === here[1]);
      expect(recipe, here[1]).toBeDefined();
      expect(POTIONS[recipe!].tower).toBe(t);
      // Brewed from its own blood tower's materials, each of which research takes.
      for (const m of Object.keys(POTIONS[recipe!].mats)) expect(Object.values(TOWER_MATS[t])).toContain(m);
      expect(boonWords(here[2]), here[2]).not.toBe('');
      kinds.add(BOONS[here[2]]);
      for (const m of here) expect(researchMats()).toContain(m);
    }
    // Five gifts unlike the first set's.
    expect(kinds.size).toBe(5);
    for (const m of FIND_IDS.filter((f) => SET_ONE_ORDER.includes(FINDS[f].tower))) if (BOONS[m]) expect(kinds.has(BOONS[m])).toBe(false);
  });

  it('make a rare an addition half again its pale twin’s', () => {
    expect(ADDITIONS.thornvenom.gives).toBe(ADDITIONS.kingvenom.gives);
    expect(ADDITIONS.thornvenom.size()).toBeCloseTo(ADDITIONS.kingvenom.size() * ADD_BLOOD_RARE);
  });

  it('come with climbing time in their blood tower', () => {
    const c = hero(alchemist());
    expect(tickFinds(c, 'bloodfangs', FIND_RARE_HOURS * 3600 * 2)).toMatchObject({ thornvenom: expect.any(Number) });
    expect(c.mats.thornvenom).toBeGreaterThan(0);
    expect(c.mats.kingvenom ?? 0).toBe(0);
  });

  it('teach a blood recipe by the epic alone', () => {
    expect(discoveries([], ['bloodiron', 'redwick'])).not.toContain('ruin');
    expect(discoveries([], ['ruinbell'])).toEqual(['ruin']);
    expect(POTIONS.ruin.pale).toBeUndefined();
  });

  it('give lasting gifts: stronger moon potions, a bigger shelf, cheaper steeping, faster mastery and knowledge', () => {
    const c = hero(alchemist());
    const a = alchemyOf(c);
    a.known!.push('bloodVigor', 'ruin');
    const moon = potionShare(c, 'bloodVigor');
    const ruin = potionShare(c, 'ruin');
    const pale = potionShare(c, 'vigor');
    const steepBefore = steepCost('bloodVigor', c).mats.nighthide;
    const timeBefore = steepSeconds(c);
    a.brewed = { vigor: MASTERY_FIRST / 2 };
    expect(masteryOf(c, 'vigor')).toBe(0);
    a.boons = ['redflame', 'bloodmaw', 'tideheart', 'deadsun', 'lastlight'];
    expect(potionShare(c, 'bloodVigor')).toBeCloseTo(moon * (1 + BOON_MOONBREW) * (1 + MASTERY_STEP));
    expect(potionShare(c, 'ruin')).toBeCloseTo(ruin * (1 + BOON_MOONBREW));
    expect(potionShare(c, 'vigor')).toBeCloseTo(pale * (1 + MASTERY_STEP));
    expect(shelfMax(c)).toBe(Math.round(POTION_SHELF * (1 + BOON_SHELF)));
    expect(steepCost('bloodVigor', c).mats.nighthide).toBeLessThan(steepBefore);
    expect(steepSeconds(c)).toBeCloseTo(timeBefore * (1 - BOON_STEEP));
    expect(BOON_MASTERY).toBeGreaterThan(1);
    expect(masteryOf(c, 'vigor')).toBe(1);
    expect(condenseSeconds(c)).toBeCloseTo(condenseSeconds() / (1 + BOON_CONDENSE));
  });
});

describe('the step between the sets', () => {
  it('prices every level past the first set\'s cap at MOON_XP_STEP times the curve', () => {
    const plain = (level: number) => Math.round(XP_CURVE_BASE * Math.pow(level, XP_CURVE_POWER) * xpWorth(level));
    expect(xpToNext(LEVEL_CAP - 1)).toBe(plain(LEVEL_CAP - 1));
    expect(xpToNext(LEVEL_CAP) / plain(LEVEL_CAP)).toBeCloseTo(MOON_XP_STEP, 3);
    expect(MOON_XP_STEP).toBeGreaterThan(1);
  });
});

import { describe, expect, it } from 'vitest';
import {
  ASCEND_BAND,
  ASCEND_RANKS,
  ASCEND_STEP,
  CAP_RARES,
  BAND_GROWTH_MIN,
  BAND_GROWTH_MIN_SOFT,
  BAND_SIZE,
  BAND_SIZE_SOFT,
  blockShare,
  BAND_GOLD,
  CLASS_IDS,
  CLASS_SKILLS,
  CLASSES,
  climbReward,
  CROOKED_SPIRE,
  DEPTH_KNEE,
  depthSteps,
  DROP_BOTTOM,
  DROP_COMMON,
  DROP_TOP,
  DROPS,
  ELITE_COMMONS,
  ELITE_HP,
  ELITE_HP_FADE_FROM,
  ELITE_HP_LATE,
  ELITE_HP_MIN,
  ELITE_POWER,
  eliteHp,
  ENEMIES,
  ENEMY_HP_SPREAD,
  ENEMY_POWER_SPREAD,
  enemySteps,
  FLOOR_HP_BASE,
  FLOOR_HP_GROWTH,
  FLOOR_POWER_BASE,
  FLOOR_POWER_GROWTH,
  floorDepth,
  GEAR_LINES,
  HIT_SIZE,
  hitSize,
  LATE_KNEE,
  LEVEL_CAP,
  MAT_NAME,
  POINTS_PER_LEVEL,
  TIER_BONUS,
  TIER_BOSS,
  TIER_CHEST,
  T_GATE,
  TIER_SCALE,
  TIER_SCALE_SOFT,
  TOP_EASE,
  TOP_EASE_FLOORS,
  TOWER_MATS,
  TOWER_ORDER,
  SET_ONE_ORDER,
  SUMMIT,
  TOWER_TUNE,
  blowAt,
  lifeAt,
  TOWERS,
  TWIN_FANGS,
  UP_PAY,
  TRADE_FEE,
  TRADE_PURSE,
  TRADE_VISIT,
  TRADE_AWAY_MINUTES,
  VENOM_TIME,
  AWAY_GRACE_MINUTES,
} from './data';
import {
  CLIMBS_KEPT,
  OLDEST_SAVE,
  SAVE_VERSION,
  climbsOf,
  recordClimb,
  totalRooms,
  allocate,
  bandOf,
  bandOwned,
  bandRanks,
  bandTop,
  pastBand,
  bandsOpen,
  buyRank,
  canPay,
  dropMaterials,
  gearTotals,
  isPrize,
  lineAt,
  lineOf,
  isCapstone,
  lookName,
  lookOf,
  looksOf,
  matInfo,
  maxRank,
  nextRank,
  paidWith,
  tierCost,
  payPlan,
  offerFor,
  spareOf,
  GOLD,
  tradeProblem,
  tradeRank,
  traderOf,
  traderHere,
  tickTrader,
  sendAway,
  prizes,
  rankCost,
  rareEvery,
  rankProblem,
  pieceCap,
  rankCap,
  stretchOf,
  tierLook,
  tierMult,
  tierProblem,
  tierWaitsOn,
  bossWaits,
  tierUp,
  tiersOf,
  scaleAt,
  skillCooldown,
  skillNumbers,
  skillText,
  applyBuild,
  beginClimb,
  buildProblem,
  chooseClass,
  currentRoom,
  endClimb,
  enterTower,
  floorsBeaten,
  hero,
  idleAtGate,
  seeClear,
  resumeClimb,
  underwayOf,
  heroStats,
  statsAt,
  wardTop,
  migrateSave,
  newGame,
  retreat,
  step,
  towerOpen,
  unspentPoints,
  towerPay,
  payAt,
  floorReward,
  upgradesReady,
  pieceUpgradesReady,
  chestCommons,
  onwardTower,
  setOnward,
} from './sim';
import { applyTuning, resetTuning } from './tuning';
import type { Build, ClassId, ClimbRecord, Game } from './types';
import { PIECES } from './types';
import { goBackFor } from './bot';

/** A game standing at the gate, ready to climb. */
function atGate(classId: ClassId = 'knight', seed = 42): Game {
  const g = newGame(seed);
  chooseClass(g, classId);
  enterTower(g);
  return g;
}

function climbing(classId: ClassId = 'knight', seed = 42): Game {
  const g = atGate(classId, seed);
  beginClimb(g);
  return g;
}

/** Make the climber strong enough to get past the first floors, for tests about what comes after. */
function strengthen(g: Game) {
  const c = hero(g);
  c.level = 5;
  c.points = { health: 1, armor: 1, power: 2, speed: 0, wisdom: 0, luck: 0 };
  if (g.run) g.run.hp = heroStats(c).maxHp;
}

function runUntil(g: Game, done: (g: Game) => boolean, maxSeconds = 3600) {
  for (let t = 0; t < maxSeconds && !done(g); t += 0.05) step(g, 0.05);
}

describe('armor', () => {
  it('blocks a growing share of each hit, never all of it', () => {
    expect(blockShare(0)).toBe(0);
    expect(blockShare(32)).toBeCloseTo(0.2424, 3);
    expect(blockShare(100)).toBe(0.5);
    expect(blockShare(10_000)).toBeLessThan(1);
  });
});

describe('the gate', () => {
  it('waits for the player before the first climb', () => {
    const g = atGate();
    expect(g.run!.phase).toBe('gate');
    runUntil(g, () => false, T_GATE * 3);
    expect(g.run!.phase).toBe('gate');
    expect(g.save.runCount).toBe(0);
  });

  it('starts the next climb by itself after a fall', () => {
    const g = climbing();
    runUntil(g, (x) => x.run!.phase === 'gate');
    expect(g.run!.result).not.toBeNull();
    const runs = g.save.runCount;
    runUntil(g, (x) => x.run!.phase !== 'gate', T_GATE + 1);
    expect(g.save.runCount).toBe(runs + 1);
  });

  it('counts down at a gate with no result for a climber who has climbed before (the game opened again, another tower)', () => {
    const g = climbing();
    runUntil(g, (x) => x.run!.phase === 'gate');
    // As the page does on load: a fresh gate, no result.
    enterTower(g);
    expect(g.run!.result).toBeNull();
    expect(idleAtGate(g)).toBe(false);
    const runs = g.save.runCount;
    runUntil(g, (x) => x.run!.phase !== 'gate', T_GATE + 1);
    expect(g.save.runCount).toBe(runs + 1);
  });
});

describe('moving on', () => {
  it('sets off in the tower a clear opened, only when asked, never from time away, and the save keeps the choice', () => {
    const next = TOWER_ORDER[1];
    const cleared = () => {
      const g = climbing();
      g.run!.phase = 'victory';
      endClimb(g);
      hero(g).towers[CROOKED_SPIRE.id].cleared = true;
      return g;
    };
    // Farming (the default): the climbs stay in the tower cleared.
    const farm = cleared();
    expect(onwardTower(farm)).toBeNull();
    runUntil(farm, (x) => x.run!.phase !== 'gate', T_GATE + 1);
    expect(farm.run!.towerId).toBe(CROOKED_SPIRE.id);

    const g = cleared();
    setOnward(g, true);
    expect(onwardTower(g)).toBe(next);
    // A climber left alone past the away grace stays where it is, and moves on once the player is back.
    g.away = AWAY_GRACE_MINUTES * 60;
    expect(onwardTower(g)).toBeNull();
    g.away = 1;
    // The gate rests first, with the clear's result on it, then the climb sets off next door; the clear is answered.
    expect(g.run!.towerId).toBe(CROOKED_SPIRE.id);
    runUntil(g, (x) => x.run!.phase !== 'gate', T_GATE + 1);
    expect(g.run!.towerId).toBe(next);
    expect(hero(g).towerId).toBe(next);
    expect(hero(g).newClear).toBeUndefined();
    // There, with nothing cleared, it climbs on in place.
    runUntil(g, (x) => x.run!.phase === 'gate');
    expect(onwardTower(g)).toBeNull();
    const save = migrateSave(JSON.parse(JSON.stringify(g.save)))!;
    expect(save.chars.knight.onward).toBe(true);
    setOnward(g, false);
    expect('onward' in hero(g)).toBe(false);
  });

  it('does not move on from a tower not cleared', () => {
    const g = climbing();
    setOnward(g, true);
    runUntil(g, (x) => x.run!.phase === 'gate');
    expect(onwardTower(g)).toBeNull();
  });
});

describe('a first clear', () => {
  it('is shown until the player has seen it, and holds nothing up; a later clear is not', () => {
    const g = climbing();
    g.run!.phase = 'victory';
    expect(endClimb(g)).toBe(true);
    expect(g.run!.result!.outcome).toBe('cleared');
    expect(hero(g).newClear).toBe(CROOKED_SPIRE.id);
    // The gate counts down as after any climb, and the news stays through the climbs that follow.
    expect(idleAtGate(g)).toBe(false);
    runUntil(g, () => g.run!.phase !== 'gate', T_GATE * 3);
    expect(g.run!.phase).not.toBe('gate');
    expect(hero(g).newClear).toBe(CROOKED_SPIRE.id);
    seeClear(g);
    expect(hero(g).newClear).toBeUndefined();
    // The tower is cleared now: its next clear is news to no one.
    hero(g).towers[CROOKED_SPIRE.id].cleared = true;
    hero(g).towers[CROOKED_SPIRE.id].best = CROOKED_SPIRE.floors.length;
    g.run!.beatenBefore = CROOKED_SPIRE.floors.length;
    g.run!.phase = 'victory';
    endClimb(g);
    expect(hero(g).newClear).toBeUndefined();
  });
});

describe('a climb the game closed on', () => {
  it('is noted as it stands, and ends there when the game opens again: best floor, floor reward and its own number', () => {
    const g = climbing();
    strengthen(g);
    runUntil(g, (x) => x.run!.floor >= 1 && x.run!.phase === 'fight');
    const note = underwayOf(g, 3)!;
    expect(note).toBeDefined();
    expect(note.floor).toBe(g.run!.floor);
    expect(note.level).toBe(3);
    // The page closes and opens again: the save as written, a fresh gate.
    const save = migrateSave(JSON.parse(JSON.stringify({ ...g.save, underway: note })))!;
    expect(save.underway).toEqual(note);
    const back: Game = { save, run: null };
    delete back.save.underway;
    hero(back).towers[CROOKED_SPIRE.id].best = 1;
    enterTower(back);
    const gold = hero(back).gold;
    expect(resumeClimb(back, note)).toBe(true);
    const r = back.run!.result!;
    expect(r.left).toBe(true);
    expect(r.outcome).toBe('retreated');
    expect(r.runNumber).toBe(note.n);
    expect(r.floor).toBe(note.floor + 1);
    expect(r.kills).toBe(note.kills);
    expect(r.depth).toBe(note.depth);
    expect(hero(back).towers[CROOKED_SPIRE.id].best).toBe(note.floor + 1);
    expect(hero(back).gold).toBe(gold + r.reward);
    expect(back.run!.phase).toBe('gate');
    expect(idleAtGate(back)).toBe(false);
  });

  it('is not noted at the gate or on an attempt, and a note for another tower is left alone', () => {
    const g = atGate();
    expect(underwayOf(g, 1)).toBeUndefined();
    const h = climbing();
    const note = { ...underwayOf(h, 1)!, towerId: 'fangs' };
    expect(resumeClimb(atGate(), note)).toBe(false);
    expect(migrateSave({ ...h.save, underway: { towerId: 'nowhere' } })!.underway).toBeUndefined();
  });

  it('a fall still being shown ends as a fall, not a retreat (endClimb)', () => {
    const g = climbing();
    runUntil(g, (x) => x.run!.phase === 'dead');
    expect(endClimb(g)).toBe(true);
    expect(g.run!.result!.outcome).toBe('fell');
    expect(endClimb(g)).toBe(false);
  });
});

describe('a climb', () => {
  it('leaves the gate with full health and walks into the tower', () => {
    const g = climbing();
    expect(g.run!.phase).toBe('intro');
    expect(g.run!.hp).toBe(heroStats(hero(g)).maxHp);
    runUntil(g, (x) => x.run!.phase === 'fight');
    expect(g.run!.floor).toBe(0);
    expect(g.run!.room).toBe(1);
    expect(g.run!.enemy).not.toBeNull();
  });

  it('ends in defeat at 0 health, pays gold for the floor reached and returns to the gate with everything kept', () => {
    const g = climbing();
    runUntil(g, (x) => x.run!.phase === 'dead');
    expect(g.run!.hp).toBe(0);
    const c = hero(g);
    const before = { level: c.level, xp: c.xp, gold: hero(g).gold, floor: g.run!.floor + 1, mats: JSON.stringify(c.mats), ranks: JSON.stringify(c.ranks) };
    expect(before.xp + before.level).toBeGreaterThan(1);
    expect(before.gold).toBeGreaterThan(0);

    runUntil(g, (x) => x.run!.phase === 'gate');
    const result = g.run!.result!;
    expect(result.outcome).toBe('fell');
    expect(result.floor).toBe(before.floor);
    expect(result.reward).toBe(Math.round(floorReward('crooked', before.floor, 'fell')));
    expect(result.lastHit).not.toBeNull();
    expect(hero(g).gold).toBe(before.gold + result.reward);
    expect(hero(g).towers.crooked.lastDeath).not.toBeNull();
    expect(g.run!.floor).toBe(0);
    expect(g.run!.room).toBe(0);
    expect(g.run!.hp).toBe(heroStats(c).maxHp);
    expect(c.level).toBe(before.level);
    expect(c.xp).toBe(before.xp);
    expect(JSON.stringify(c.mats)).toBe(before.mats);
    expect(JSON.stringify(c.ranks)).toBe(before.ranks);
  });

  it('pays more for higher floors, nothing for floor 1, and a bonus for a clear', () => {
    expect(climbReward(CROOKED_SPIRE, 1, 'fell')).toBe(0);
    expect(climbReward(CROOKED_SPIRE, 6, 'fell')).toBeGreaterThan(climbReward(CROOKED_SPIRE, 3, 'fell'));
    expect(climbReward(CROOKED_SPIRE, 12, 'cleared')).toBeGreaterThan(climbReward(CROOKED_SPIRE, 12, 'fell'));
    // A deeper tower pays more for the same climb, but still nothing for its first floor.
    expect(climbReward(TWIN_FANGS, 1, 'retreated')).toBe(0);
    expect(climbReward(TWIN_FANGS, 3, 'fell')).toBeGreaterThan(climbReward(CROOKED_SPIRE, 3, 'fell'));
  });

  it('lets the player retreat to the gate and still pays the floor reward', () => {
    const g = atGate();
    strengthen(g);
    beginClimb(g);
    runUntil(g, (x) => x.run!.floor >= 1 && x.run!.phase === 'fight');
    expect(g.run!.floor).toBe(1);
    const gold = hero(g).gold;
    expect(retreat(g)).toBe(true);
    expect(g.run!.phase).toBe('gate');
    expect(g.run!.result!.outcome).toBe('retreated');
    // The cleared tower pays as one left behind (`towerPay`).
    const rate = payAt(towerPay(hero(g), 'crooked'), floorDepth(CROOKED_SPIRE, 2)).gold / TOWER_TUNE.crooked.gold;
    expect(hero(g).gold).toBe(gold + Math.round(floorReward('crooked', 2, 'retreated') * rate));
    expect(retreat(g)).toBe(false);
  });

  it('remembers the floors beaten on earlier climbs as the personal best', () => {
    const g = atGate();
    expect(floorsBeaten(g, 'crooked')).toBe(0);
    strengthen(g);
    beginClimb(g);
    expect(g.run!.beatenBefore).toBe(0);
    runUntil(g, (x) => x.run!.floor >= 2 && x.run!.phase === 'fight');
    // Floors passed on this climb count right away, but the climb is still measured against the old record.
    expect(floorsBeaten(g, 'crooked')).toBe(2);
    expect(g.run!.beatenBefore).toBe(0);
    expect(g.run!.log.some((l) => l.text === 'New best: floor 2.')).toBe(true);
    retreat(g);
    expect(g.run!.result!.newBest).toBe(true);
    expect(g.run!.beatenBefore).toBe(2);

    // Matching the record is not a new best.
    beginClimb(g);
    runUntil(g, (x) => x.run!.floor >= 1 && x.run!.phase === 'fight');
    retreat(g);
    expect(g.run!.result!.newBest).toBe(false);
    expect(g.run!.beatenBefore).toBe(2);
  });

  it('is deterministic for a given seed', () => {
    const a = climbing('spellwright', 7);
    const b = climbing('spellwright', 7);
    runUntil(a, (x) => x.run!.phase === 'gate');
    runUntil(b, (x) => x.run!.phase === 'gate');
    expect(a.run!.result!.time).toBe(b.run!.result!.time);
    expect(hero(a).gold).toBe(hero(b).gold);
  });
});

describe('luck', () => {
  /** The first enemy met on floor 1 for a given seed. */
  function firstEnemy(seed: number) {
    const g = atGate('knight', seed);
    beginClimb(g);
    while (!g.run!.enemy) step(g, 0.05);
    return g.run!.enemy!;
  }

  it('rolls each enemy its own health and power, inside the spread', () => {
    const met = Array.from({ length: 60 }, (_, i) => firstEnemy(i + 1));
    expect(met.every((e) => e.type === 'slime')).toBe(true);
    const hp = met.map((e) => e.maxHp);
    const power = met.map((e) => e.power);
    // A floor 1 slime before the roll: the floor's base, at the Spire's own tuning and its way in.
    const steps = enemySteps(CROOKED_SPIRE, 1);
    // Its health stands on the fights' damage scale (`lifeAt`).
    const hpBase = FLOOR_HP_BASE * FLOOR_HP_GROWTH ** steps * ENEMIES.slime.hp * TOWER_TUNE.crooked.hp * lifeAt(TOWER_TUNE.crooked, 1, CROOKED_SPIRE.floors.length);
    // Its blows stand on the fights' health scale (`blowAt`).
    const powerBase = FLOOR_POWER_BASE * FLOOR_POWER_GROWTH ** steps * ENEMIES.slime.power * TOWER_TUNE.crooked.power * blowAt(TOWER_TUNE.crooked, 1, CROOKED_SPIRE.floors.length);
    expect(Math.min(...hp)).toBeGreaterThanOrEqual(Math.round(hpBase * (1 - ENEMY_HP_SPREAD)));
    expect(Math.max(...hp)).toBeLessThanOrEqual(Math.round(hpBase * (1 + ENEMY_HP_SPREAD)));
    expect(Math.max(...hp) - Math.min(...hp)).toBeGreaterThan(hpBase * ENEMY_HP_SPREAD);
    expect(Math.min(...power)).toBeGreaterThanOrEqual(powerBase * (1 - ENEMY_POWER_SPREAD));
    expect(Math.max(...power)).toBeLessThanOrEqual(powerBase * (1 + ENEMY_POWER_SPREAD));
    expect(Math.max(...power) - Math.min(...power)).toBeGreaterThan(powerBase * ENEMY_POWER_SPREAD);
  });

  it('gives the same seed the same enemy', () => {
    expect(firstEnemy(7)).toEqual(firstEnemy(7));
  });
});

describe('gear', () => {
  it('starts as the class\'s three pieces, plain and unraised, with nothing held', () => {
    for (const classId of CLASS_IDS) {
      const g = atGate(classId);
      const c = hero(g);
      for (const piece of PIECES) {
        expect(lookOf(c, piece)).toBe(0);
        expect(c.tiers[piece]).toBe(0);
      }
      expect(c.ranks).toEqual({});
      expect(c.mats).toEqual({});
      expect(hero(g).gold).toBe(0);
      expect(Object.values(gearTotals(c).stats).every((v) => v === 0)).toBe(true);
      expect(upgradesReady(g)).toBe(0);
    }
  });

  it('gives every class seven lines over the three pieces', () => {
    for (const classId of CLASS_IDS) {
      for (const piece of PIECES) expect(GEAR_LINES[classId].some((l) => l.piece === piece)).toBe(true);
      expect(GEAR_LINES[classId].length).toBe(7);
      expect(new Set(GEAR_LINES[classId].map((l) => l.id)).size).toBe(7);
      // Every line gives one thing, and nothing takes anything away.
      for (const line of GEAR_LINES[classId]) {
        const gives = [...Object.values(line.stats ?? {}), ...(line.fx ? [line.fx.value] : [])];
        expect(gives.length).toBe(1);
        expect(gives[0]).toBeGreaterThan(0);
        expect(lineOf(classId, line.id)).toBe(line);
      }
    }
    expect(lineOf('knight', 'ink')).toBeUndefined();
  });

  it('gives nothing at rank 0 and more with every rank, through every band and past the last', () => {
    const top = bandTop(TOWER_ORDER.length);
    expect(maxRank()).toBe(top + ASCEND_RANKS);
    expect(bandOf(1)).toBe(1);
    expect(bandOf(bandTop(1))).toBe(1);
    expect(bandOf(bandTop(1) + 1)).toBe(2);
    expect(bandOf(maxRank())).toBe(TOWER_ORDER.length);
    for (const classId of CLASS_IDS) {
      for (const soft of [false, true]) {
        expect(scaleAt(classId, 0, soft)).toBe(0);
        for (let rank = 1; rank <= maxRank(); rank++) expect(scaleAt(classId, rank, soft)).toBeGreaterThan(scaleAt(classId, rank - 1, soft));
      }
      // A band's last rank is the tower's tier, at the class's size for that band.
      for (let k = 1; k <= TOWER_ORDER.length; k++) {
        expect(scaleAt(classId, bandTop(k), false)).toBeCloseTo(BAND_SIZE[classId][k - 1] * TIER_SCALE[k - 1]);
        expect(scaleAt(classId, bandTop(k), true)).toBeCloseTo(BAND_SIZE_SOFT * TIER_SCALE_SOFT[k - 1]);
      }
      // Every band grows enough over the one before for its ranks to count (balance B3).
      for (let k = 2; k <= TOWER_ORDER.length; k++) expect(scaleAt(classId, bandTop(k), false) / scaleAt(classId, bandTop(k - 1), false)).toBeGreaterThanOrEqual(BAND_GROWTH_MIN);
      // The soft lines too, on their gentler floor (round 3, B2: their late ranks changed nothing).
      for (let k = 2; k <= TOWER_ORDER.length; k++) expect(scaleAt(classId, bandTop(k), true) / scaleAt(classId, bandTop(k - 1), true)).toBeGreaterThanOrEqual(BAND_GROWTH_MIN_SOFT - 1e-9);
      // The first band rises in even steps from nothing: rank 1 is one step of its band's top, each rank the same.
      for (let r = 1; r <= bandTop(1); r++) expect(scaleAt(classId, r, false)).toBeCloseTo((scaleAt(classId, bandTop(1), false) * r) / bandTop(1));
      // Past the last band every rank adds the same small step.
      expect(scaleAt(classId, top + 3, false) / scaleAt(classId, top + 2, false)).toBeCloseTo(1 + ASCEND_STEP);
      const c = hero(atGate(classId));
      for (const line of GEAR_LINES[classId]) {
        const none = lineAt(c, line, 0);
        expect(Object.values(none.stats).every((v) => v === 0)).toBe(true);
        expect(none.fx?.value ?? 0).toBe(0);
        const some = lineAt(c, line, bandTop(1));
        expect(Object.values(some.stats).reduce((n, v) => n + v, 0) + (some.fx?.value ?? 0)).toBeGreaterThan(0);
      }
    }
    // Speed and crit multiply everything else, so they grow more gently from band to band.
    const grow = (soft: boolean) => scaleAt('knight', bandTop(2), soft) / scaleAt('knight', bandTop(1), soft);
    expect(grow(true)).toBeLessThan(1.4);
    expect(grow(true)).toBeLessThan(grow(false));
  });

  it('says how much of a band a climber owns, over every line', () => {
    const g = newGame(1);
    chooseClass(g, 'knight');
    const c = hero(g);
    expect(bandOwned(c, 1)).toBe(0);
    const lines = GEAR_LINES.knight;
    c.ranks = { [lines[0].id]: bandTop(1) + 1 };
    expect(bandOwned(c, 1)).toBeCloseTo(1 / lines.length);
    expect(bandOwned(c, 2)).toBeCloseTo(1 / (lines.length * bandRanks(2)));
    c.ranks = Object.fromEntries(lines.map((l) => [l.id, bandTop(2)]));
    expect(bandOwned(c, 2)).toBe(1);
    expect(bandOwned(c, 3)).toBe(0);
  });

  it('gives something that shows with every rank of every line', () => {
    for (const classId of CLASS_IDS) {
      const c = hero(atGate(classId));
      for (const line of GEAR_LINES[classId]) {
        const shown = (rank: number) => {
          const at = lineAt(c, line, rank);
          return Object.values(at.stats).reduce((n, v) => n + v, 0) + (at.fx?.value ?? 0);
        };
        for (let rank = 1; rank <= maxRank(); rank++) expect(shown(rank), `${classId} ${line.id} rank ${rank}`).toBeGreaterThan(shown(rank - 1));
      }
    }
  });

  it('feeds the lines\' stats into the climber, crit and regen included', () => {
    const g = atGate();
    const c = hero(g);
    const base = heroStats(c);
    c.ranks = { edge: 3, point: 3, facing: 3, padding: 3, mending: 3 };
    const s = heroStats(c);
    expect(s.power).toBeGreaterThan(base.power);
    expect(s.crit).toBe(base.crit + lineAt(c, lineOf('knight', 'point')!, 3).stats.crit!);
    expect(s.armor).toBeGreaterThan(base.armor);
    expect(s.maxHp).toBeGreaterThan(base.maxHp);
    // Regen is counted in health, so it stands on the fights' health scale with it.
    expect(s.regen).toBeCloseTo(lineAt(c, lineOf('knight', 'mending')!, 3).stats.regen! * s.hpScale!, 1);
    expect(s.hpScale).toBeLessThan(1);
    expect(base.regen).toBe(0);
    // A line that works on skills adds to the climber's effects.
    const haste = s.fx.haste;
    c.ranks.sigil = 3;
    expect(heroStats(c).fx.haste).toBeCloseTo(haste + lineAt(c, lineOf('knight', 'sigil')!, 3).fx!.value);
  });

  it('pays for a rank in its material and gold, and each rank of a band costs more', () => {
    const g = atGate();
    const c = hero(g);
    const line = lineOf('knight', 'edge')!;
    const next = nextRank(c, 'edge')!;
    expect(next).toEqual({ rank: 1, band: 1, ...rankCost('knight', line, 1) });
    expect(next.mat).toBe('iron');
    expect(next.n).toBeGreaterThan(0);
    expect(next.gold).toBeGreaterThan(0);
    expect(rankProblem(g, 'edge')).toMatch(/Iron/);
    expect(buyRank(g, 'edge')).toBe(false);
    c.mats.iron = next.n + 2;
    expect(rankProblem(g, 'edge')).toMatch(/gold/);
    expect(buyRank(g, 'edge')).toBe(false);
    hero(g).gold = next.gold + 7;
    expect(rankProblem(g, 'edge')).toBeNull();
    expect(upgradesReady(g)).toBeGreaterThanOrEqual(1);
    const power = heroStats(c).power;
    expect(buyRank(g, 'edge')).toBe(true);
    expect(c.ranks.edge).toBe(1);
    expect(c.mats.iron).toBe(2);
    expect(hero(g).gold).toBe(7);
    expect(heroStats(c).power).toBeGreaterThan(power);
    for (let rank = 2; rank <= bandTop(1); rank++) {
      expect(rankCost('knight', line, rank).gold).toBeGreaterThan(rankCost('knight', line, rank - 1).gold);
      expect(rankCost('knight', line, rank).n).toBeGreaterThanOrEqual(rankCost('knight', line, rank - 1).n);
    }
    expect(rankProblem(g, 'ink')).toMatch(/not one of your lines/);
    expect(nextRank(c, 'ink')).toBeNull();
    c.ranks.edge = maxRank();
    expect(nextRank(c, 'edge')).toBeNull();
    expect(rankProblem(g, 'edge')).toMatch(/as high as it goes/);
  });

  it('eases a line into its first band in steps, and the band still costs what it did', () => {
    // Rank 1 alone at a quarter made rank 2 five times its price for the same gain (playtest round 4, T6).
    for (const classId of CLASS_IDS) {
      for (const line of GEAR_LINES[classId]) {
        for (let rank = 2; rank <= bandTop(1); rank++) expect(rankCost(classId, line, rank).gold).toBeLessThan(2.5 * rankCost(classId, line, rank - 1).gold);
      }
      for (let band = 1; band <= 2; band++) {
        let gold = 0;
        for (const line of GEAR_LINES[classId]) for (let rank = bandTop(band - 1) + 1; rank <= bandTop(band); rank++) gold += rankCost(classId, line, rank).gold;
        expect(Math.abs(gold - BAND_GOLD[classId][band - 1])).toBeLessThan(GEAR_LINES[classId].length * bandTop(band));
      }
    }
  });

  it('prices a soft line by what it gives, and the band still costs what it did', () => {
    // A whole band of speed, crit or a skill line was worth 3 to 30 times less a gold than a big stat's at an even
    // price (playtest round 4, T3); the class's lines split the band's gold and each material by `price`.
    const edge = lineOf('knight', 'edge')!;
    const balance = lineOf('knight', 'balance')!;
    const rank = bandTop(1) + 1;
    expect(rankCost('knight', balance, rank).gold).toBeCloseTo((rankCost('knight', edge, rank).gold * balance.price) / edge.price, -1);
    expect(rankCost('knight', balance, rank).gold).toBeLessThan(rankCost('knight', edge, rank).gold);
  });

  it('opens a band\'s ranks with its tower', () => {
    const g = atGate();
    const c = hero(g);
    expect(bandsOpen(c)).toBe(1);
    c.ranks.edge = bandTop(1);
    // A tempered sword (a later boss's drops can raise it early): only the tower holds the band back.
    c.tiers.weapon = 1;
    c.mats = { fang: 1e6, iron: 1e6 };
    hero(g).gold = 1e9;
    expect(nextRank(c, 'edge')).toMatchObject({ band: 2, mat: 'fang' });
    expect(rankProblem(g, 'edge')).toMatch(new RegExp(`open with ${TOWERS.fangs.name}`));
    expect(buyRank(g, 'edge')).toBe(false);
    hero(g).towers.crooked.cleared = true;
    expect(bandsOpen(c)).toBe(2);
    expect(buyRank(g, 'edge')).toBe(true);
    expect(c.ranks.edge).toBe(bandTop(1) + 1);
  });

  it('buys a rank with its own tower\'s material and nothing else', () => {
    // The owner's report (2026-12-17): a rank read "4/4" with none of its material held, and the buy took another
    // tower's material unseen. Other towers' materials pay only through the merchant's trade (below).
    expect(paidWith(2, 'offense')).toEqual([['fang', 1]]);
    expect(paidWith(1, 'offense', 'later').slice(0, 2)).toEqual([['iron', 1], ['fang', 1]]);
    expect(paidWith(2, 'offense', 'all')[0]).toEqual(['fang', 1]);
    expect(paidWith(2, 'offense', 'all').at(-1)).toEqual(['iron', UP_PAY]);
    // An earlier tower's rare stands in at `UP_PAY` to one; a boss drop never does.
    expect(paidWith(2, 'rare', 'all').at(-1)).toEqual(['lantern', UP_PAY]);
    expect(paidWith(2, 'boss', 'all').some(([m]) => m === 'glyph')).toBe(false);

    const g = atGate();
    const c = hero(g);
    c.gold = 1e9;
    c.towers.crooked.cleared = true;
    c.ranks.edge = bandTop(1);
    c.tiers.weapon = 1;
    const next = nextRank(c, 'edge')!;
    expect(next.mat).toBe('fang');
    // Heaps of an earlier and a later tower's material, none of its own: it cannot be bought.
    c.mats = { iron: 1e6, pearl: 1e6 };
    expect(canPay(c, next.band, 'offense')).toBe(0);
    expect(rankProblem(g, 'edge')).toMatch(/Fang/);
    expect(buyRank(g, 'edge')).toBe(false);
    expect(c.mats).toEqual({ iron: 1e6, pearl: 1e6 });
    c.mats.fang = next.n;
    expect(buyRank(g, 'edge')).toBe(true);
    expect(c.mats).toEqual({ iron: 1e6, pearl: 1e6, fang: 0 });
  });

  it('trades other towers\' materials for a rank only through the merchant, who is asked each time', () => {
    const g = atGate();
    const c = hero(g);
    c.towers.crooked.cleared = true;
    c.ranks.edge = bandTop(1);
    c.tiers.weapon = 1;
    const next = nextRank(c, 'edge')!;
    const fee = Math.ceil(next.gold * TRADE_FEE);
    // Its own first, then a later tower's one for one, then an earlier one's at `UP_PAY` to one: the offer says all of it.
    c.mats = { fang: 1, pearl: 1, iron: next.n * UP_PAY };
    const offer = offerFor(c, 'edge')!;
    expect(offer).toMatchObject({ line: 'edge', rank: next.rank, fee, gold: next.gold });
    expect(offer.gives).toEqual([['pearl', 1], ['iron', (next.n - 2) * UP_PAY]]);
    expect(offer.gets).toEqual([['fang', next.n - 1]]);
    // The fee is paid on top of the rank's gold.
    c.gold = next.gold + fee - 1;
    expect(tradeProblem(g, 'edge')).toMatch(/gold/);
    expect(tradeRank(g, 'edge')).toBe(false);
    c.gold = next.gold + fee;
    expect(tradeProblem(g, 'edge')).toBeNull();
    // Buying never trades by itself.
    expect(buyRank(g, 'edge')).toBe(false);
    expect(tradeRank(g, 'edge')).toBe(true);
    expect(c.ranks.edge).toBe(next.rank);
    expect(c.gold).toBe(0);
    expect(c.mats).toEqual({ fang: 0, pearl: 0, iron: 2 * UP_PAY });
    // A full purse pays more: his share of the gold the climber can spare, once that is more than the rank's own.
    const rich = structuredClone(c);
    rich.ranks.edge = bandTop(1);
    rich.mats = { fang: 1, pearl: 1, iron: next.n * UP_PAY };
    rich.gold = next.gold * 100;
    expect(offerFor(rich, 'edge')!.fee).toBe(Math.ceil(spareOf(rich, GOLD) * TRADE_PURSE));
    expect(offerFor(rich, 'edge')!.fee).toBeGreaterThan(next.gold * 10);
    expect(traderOf(c)).toEqual({ left: TRADE_VISIT - 1, away: 0 });
    // No offer where the rank's own material pays, or where nothing held pays.
    c.mats = { fang: 1e6 };
    expect(offerFor(c, 'edge')).toBeNull();
    c.mats = {};
    expect(offerFor(c, 'edge')).toBeNull();
    expect(tradeProblem(g, 'edge')).toMatch(/no trade/);
  });

  it('sends the merchant away after his trades or when turned away, and brings him back with one visit\'s trades', () => {
    const g = atGate();
    const c = hero(g);
    c.towers.crooked.cleared = true;
    c.tiers = { weapon: 1, offhand: 1, armor: 1 };
    c.gold = 1e12;
    c.ranks.edge = bandTop(1);
    c.mats = { iron: 1e9 };
    // Any rank of the band, not only its first: his visits are what limit it.
    for (let i = 0; i < TRADE_VISIT; i++) expect(tradeRank(g, 'edge')).toBe(true);
    expect(c.ranks.edge).toBe(bandTop(1) + TRADE_VISIT);
    expect(traderHere(c)).toBe(false);
    expect(tradeProblem(g, 'edge')).toMatch(new RegExp(`back in ${TRADE_AWAY_MINUTES} min`));
    expect(tradeRank(g, 'edge')).toBe(false);
    // His time runs with the game's, at the gate too.
    for (let t = 0; t < TRADE_AWAY_MINUTES * 60 - 2; t += 1) step(g, 1);
    expect(traderHere(c)).toBe(false);
    tickTrader(c, 1e6);
    expect(traderOf(c)).toEqual({ left: TRADE_VISIT, away: 0 });
    // Turned away with trades left, he is gone as long; a long absence still brings one visit's trades.
    expect(tradeRank(g, 'edge')).toBe(true);
    sendAway(g);
    expect(traderOf(c)).toEqual({ left: 0, away: TRADE_AWAY_MINUTES * 60 });
    tickTrader(c, 1e9);
    expect(traderOf(c)).toEqual({ left: TRADE_VISIT, away: 0 });
  });

  it('raises a tier with a later tower\'s boss drop, and says what it takes', () => {
    const g = atGate();
    const c = hero(g);
    c.mats = { broodsilk: 5, antivenom: 50 };
    expect(payPlan(c, 1, 'boss', tierCost(1).n, 'later')).toEqual([['broodsilk', tierCost(1).n]]);
    expect(tierProblem(g, 'weapon')).toBeNull();
    expect(tierUp(g, 'weapon')).toBe(true);
    expect(c.mats.broodsilk).toBe(5 - tierCost(1).n);
  });

  it('wears its tier as its look: plain, then one a tier, the last look past the looks', () => {
    const c = hero(atGate());
    expect(looksOf('knight', 'weapon')).toBe(4);
    expect(tiersOf()).toBe(TOWER_ORDER.length);
    expect(lookOf(c, 'weapon')).toBe(0);
    // Ranks do not change the look; the tier does.
    c.ranks = { edge: 5, balance: 5, point: 5 };
    expect(lookOf(c, 'weapon')).toBe(0);
    c.tiers.weapon = 2;
    expect(lookOf(c, 'weapon')).toBe(2);
    expect(lookOf(c, 'offhand')).toBe(0);
    c.tiers.weapon = tiersOf();
    expect(lookOf(c, 'weapon')).toBe(4);
    expect(tierLook('knight', 'weapon', tiersOf())).toBe(looksOf('knight', 'weapon'));
  });

  it('names a tier: plain, then the piece\'s own words in order, then Ascended', () => {
    expect(lookName('knight', 'weapon', 0)).toBe('Plain');
    CLASSES.knight.pieces.weapon.looks.forEach((name, i) => expect(lookName('knight', 'weapon', i + 1)).toBe(name));
    expect(lookName('knight', 'weapon', 1)).toBe('Tempered');
    expect(lookName('knight', 'weapon', 4)).toBe('Drowned');
    expect(lookName('knight', 'weapon', 5)).toBe('Ascended');
    expect(lookName('spellwright', 'armor', 2)).toBe(CLASSES.spellwright.pieces.armor.looks[1]);
  });

  it('stops a piece\'s lines at the top of its tier\'s band until it is raised', () => {
    for (let tier = 0; tier < tiersOf(); tier++) expect(rankCap(tier)).toBe(bandTop(tier + 1));
    expect(rankCap(tiersOf())).toBe(maxRank());
    const g = atGate();
    const c = hero(g);
    hero(g).gold = 1e9;
    hero(g).towers.crooked.cleared = true;
    c.mats = { iron: 999, fang: 999, lantern: 9, heartstone: 9 };
    c.ranks = { edge: bandTop(1) };
    // The Twin Fangs are open, but a plain sword's lines stop at the first band's top.
    expect(pieceCap(c, 'weapon')).toBe(bandTop(1));
    expect(rankProblem(g, 'edge')).toMatch(/top of its tier.*Tempered.*Bell Glyph/);
    expect(buyRank(g, 'edge')).toBe(false);
    // Another piece's tier does not help.
    c.tiers.offhand = 1;
    expect(buyRank(g, 'edge')).toBe(false);
    c.tiers.weapon = 1;
    expect(buyRank(g, 'edge')).toBe(true);
    expect(c.ranks.edge).toBe(bandTop(1) + 1);
  });

  it('takes a rare of the band for each line\'s last rank in it, and none for the others', () => {
    // The last rank of every band, then every `ASCEND_BAND`th rank past the last band.
    const top = bandTop(TOWER_ORDER.length);
    const tops = new Set(TOWER_ORDER.map((_, i) => bandTop(i + 1)));
    // The ranks past the first set's last band (before the Blood Moon's bands) and past the very last band alike.
    for (let rank = 1; rank <= maxRank(); rank++) expect(isCapstone(rank), `rank ${rank}`).toBe(pastBand(rank) ? (rank - bandTop(bandOf(rank))) % ASCEND_BAND === 0 : tops.has(rank));
    expect(pastBand(bandTop(SET_ONE_ORDER.length) + 1)).toBe(true);
    expect(pastBand(top)).toBe(false);
    for (let rank = 1; rank <= maxRank(); rank++) {
      const { from, to } = stretchOf(rank);
      expect(rank > from && rank <= to, `rank ${rank}`).toBe(true);
      expect(isCapstone(to)).toBe(true);
    }
    const edge = lineOf('knight', 'edge')!;
    expect(rankCost('knight', edge, bandTop(1))).toMatchObject({ rare: 'lantern', rares: CAP_RARES });
    expect(rankCost('knight', edge, bandTop(1) - 1).rares).toBe(0);
    expect(rankCost('knight', edge, bandTop(2)).rare).toBe(TOWER_MATS.fangs.rare);
    // Past the last band of a set, every `ASCEND_BAND`th rank takes that tower's rare.
    expect(rankCost('knight', edge, bandTop(SET_ONE_ORDER.length) + ASCEND_RANKS)).toMatchObject({ rare: TOWER_MATS.needle.rare, rares: CAP_RARES });
    expect(rankCost('knight', edge, maxRank())).toMatchObject({ rare: TOWER_MATS.bloodneedle.rare, rares: CAP_RARES });

    const g = atGate();
    const c = hero(g);
    hero(g).gold = 1e9;
    c.ranks = { edge: bandTop(1) - 1 };
    const next = nextRank(c, 'edge')!;
    expect(next.band).toBe(1);
    c.mats = { iron: next.n + 3 };
    expect(rankProblem(g, 'edge')).toMatch(/Wraith Lantern/);
    expect(rankProblem(g, 'edge')).toMatch(/last of Edge's band/);
    expect(buyRank(g, 'edge')).toBe(false);
    expect(c.ranks.edge).toBe(bandTop(1) - 1);
    // With a rare, the rank costs the usual material and gold and exactly `CAP_RARES` rares.
    c.mats.lantern = CAP_RARES + 1;
    expect(rankProblem(g, 'edge')).toBeNull();
    const gold = hero(g).gold;
    expect(buyRank(g, 'edge')).toBe(true);
    expect(c.ranks.edge).toBe(bandTop(1));
    expect(c.mats).toEqual({ iron: 3, lantern: 1 });
    expect(hero(g).gold).toBe(gold - next.gold);
    // A rank that is not a band's last takes no rare, with none held.
    c.mats = { hide: 1e6 };
    expect(rankProblem(g, 'facing')).toBeNull();
    expect(buyRank(g, 'facing')).toBe(true);
    expect(c.mats).toEqual({ hide: 1e6 - rankCost('knight', lineOf('knight', 'facing')!, 1).n });
  });

  it('takes a later tower\'s rare for an earlier band\'s last rank only as a trade, and asks for the band\'s own rare by name', () => {
    const g = atGate();
    const c = hero(g);
    hero(g).gold = 1e9;
    c.ranks = { balance: bandTop(1) - 1 };
    const first = nextRank(c, 'balance')!;
    c.mats = { [first.mat]: first.n, heartstone: 1 };
    expect(buyRank(g, 'balance')).toBe(false);
    expect(offerFor(c, 'balance')).toMatchObject({ gives: [['heartstone', 1]], gets: [[first.rare, 1]] });
    expect(tradeRank(g, 'balance')).toBe(true);
    expect(c.mats.heartstone).toBe(0);
    // The second tower's band wants that tower's rare; short of `UP_PAY` of the first tower's, not even the merchant helps.
    hero(g).towers.crooked.cleared = true;
    c.ranks = { edge: bandTop(2) - 1 };
    c.tiers.weapon = 2;
    const late = nextRank(c, 'edge')!;
    expect(late.band).toBe(2);
    c.mats = { [late.mat]: late.n, lantern: UP_PAY - 1 };
    expect(rankProblem(g, 'edge')).toMatch(new RegExp(MAT_NAME[TOWER_MATS.fangs.rare]));
    expect(offerFor(c, 'edge')).toBeNull();
    c.mats[TOWER_MATS.fangs.rare] = 1;
    expect(buyRank(g, 'edge')).toBe(true);
    expect(c.mats).toMatchObject({ lantern: UP_PAY - 1, [TOWER_MATS.fangs.rare]: 0 });
    hero(g).towers.fangs.cleared = true;
    c.ranks.edge = bandTop(3) - 1;
    const third = nextRank(c, 'edge')!;
    // An earlier tower's rare never buys it outright: it is the merchant's to take.
    c.mats = { [third.mat]: third.n, lantern: UP_PAY * 2 };
    expect(buyRank(g, 'edge')).toBe(false);
    expect(offerFor(c, 'edge')!.gives).toEqual([['lantern', UP_PAY]]);
    c.mats[TOWER_MATS.beacon.rare] = 1;
    expect(buyRank(g, 'edge')).toBe(true);
    expect(c.mats.lantern).toBe(UP_PAY * 2);
  });

  it('raises a piece a tier with its tower\'s boss drops, making that piece\'s lines bigger', () => {
    const g = atGate();
    const c = hero(g);
    c.ranks = { edge: 4, facing: 4 };
    const edge = lineOf('knight', 'edge')!;
    const facing = lineOf('knight', 'facing')!;
    const before = { edge: lineAt(c, edge, 4).stats.power!, facing: lineAt(c, facing, 4).stats.armor! };
    expect(tierMult(c, 'weapon')).toBe(1);
    expect(tierProblem(g, 'weapon')).toMatch(new RegExp(`${TIER_BOSS === 1 ? 'a' : TIER_BOSS} Bell Glyph`));
    expect(tierUp(g, 'weapon')).toBe(false);
    c.mats.glyph = TIER_BOSS - 1;
    expect(tierUp(g, 'weapon')).toBe(false);
    c.mats.glyph = TIER_BOSS + 1;
    // And a few of what the tower's chests alone hold (chests.md, C6).
    expect(tierProblem(g, 'weapon')).toMatch(new RegExp(`${TIER_CHEST} Sealing Wax, found in the chests`));
    expect(tierUp(g, 'weapon')).toBe(false);
    c.mats.wax = TIER_CHEST + 1;
    expect(tierUp(g, 'weapon')).toBe(true);
    expect(c.mats.glyph).toBe(1);
    expect(c.mats.wax).toBe(1);
    expect(c.tiers).toEqual({ weapon: 1, offhand: 0, armor: 0 });
    expect(tierMult(c, 'weapon')).toBeCloseTo(1 + TIER_BONUS);
    expect(lineAt(c, edge, 4).stats.power!).toBeCloseTo(before.edge * (1 + TIER_BONUS), 0);
    expect(lineAt(c, facing, 4).stats.armor!).toBe(before.facing);
    // The second tier is the second tower's: an earlier boss's drop does not pay for it, a later one's does.
    c.mats.glyph = 9;
    expect(tierProblem(g, 'weapon')).toMatch(/Brood Silk/);
    expect(tierUp(g, 'weapon')).toBe(false);
    c.mats[TOWER_MATS.beacon.boss] = TIER_BOSS;
    // The same goes for what the chests hold: the Spire's wax never pays for the Fangs' tier, the Beacon's oil does.
    c.mats.wax = 99;
    expect(tierProblem(g, 'weapon')).toMatch(/Antivenom/);
    c.mats[TOWER_MATS.beacon.chest] = TIER_CHEST;
    expect(tierUp(g, 'weapon')).toBe(true);
    expect(c.mats.wax).toBe(99);
    expect(c.tiers.weapon).toBe(2);
    c.tiers.weapon = tiersOf();
    expect(tierProblem(g, 'weapon')).toMatch(/as high as it goes/);
    expect(tierMult(c, 'weapon')).toBeCloseTo(Math.pow(1 + TIER_BONUS, TOWER_ORDER.length));
  });

  it('names the tower whose boss a piece waits on, and how the pieces stand against a boss (the way back)', () => {
    const g = atGate();
    const c = hero(g);
    // Its tower is open from the start: a plain piece waits on the Spire's boss.
    expect(tierWaitsOn(c, 'weapon')).toBe('crooked');
    expect(bossWaits(c, 'crooked')).toEqual({ raised: 0, waiting: PIECES.length, pieces: PIECES.length });
    c.mats.glyph = TIER_BOSS;
    c.mats.wax = TIER_CHEST;
    expect(tierWaitsOn(c, 'weapon')).toBeNull();
    expect(bossWaits(c, 'crooked').waiting).toBe(PIECES.length - 1);
    expect(tierUp(g, 'weapon')).toBe(true);
    expect(bossWaits(c, 'crooked')).toEqual({ raised: 1, waiting: PIECES.length - 1, pieces: PIECES.length });
    // The next tier is the Fangs', which is shut until the Spire is cleared.
    expect(tierWaitsOn(c, 'weapon')).toBeNull();
    c.towers.crooked.cleared = true;
    expect(tierWaitsOn(c, 'weapon')).toBe('fangs');
    // The bot goes back only for a piece with nothing left to buy below its tier's top, and only to an earlier tower.
    expect(goBackFor(c, 1)).toBeNull();
    for (const l of GEAR_LINES.knight) if (l.piece === 'offhand') c.ranks[l.id] = pieceCap(c, 'offhand');
    expect(goBackFor(c, 1)).toBe('crooked');
    expect(goBackFor(c, 0)).toBeNull();
  });

  it('counts the upgrades that can be paid for', () => {
    const g = atGate();
    const c = hero(g);
    expect(upgradesReady(g)).toBe(0);
    hero(g).gold = 1e9;
    c.mats = { iron: 1e6 };
    // Iron pays for the knight's offense lines: Edge and Point.
    expect(upgradesReady(g)).toBe(GEAR_LINES.knight.filter((l) => l.role === 'offense').length);
    // Iron for one offense line's next rank: each line alone could take it, but it pays for one of them.
    const offense = GEAR_LINES.knight.filter((l) => l.role === 'offense');
    c.mats = { iron: Math.max(...offense.map((l) => nextRank(c, l.id)!.n)) };
    expect(offense.filter((l) => !rankProblem(g, l.id)).length).toBe(offense.length);
    expect(upgradesReady(g)).toBe(1);
    // The drops one tier takes raise one piece: the others count only once it is paid for (R2 ux T6).
    c.mats = { glyph: TIER_BOSS, wax: TIER_CHEST };
    expect(upgradesReady(g)).toBe(1);
    // ...and so do the tabs: a drop promised to one piece is not promised to another (playtest round 3).
    expect(PIECES.reduce((n, p) => n + pieceUpgradesReady(g, p), 0)).toBe(1);
    c.mats = { glyph: TIER_BOSS * PIECES.length, wax: TIER_CHEST * PIECES.length };
    expect(upgradesReady(g)).toBe(PIECES.length);
    c.mats = { glyph: TIER_BOSS - 1 };
    expect(upgradesReady(g)).toBe(0);
  });

  it('knows where a material is from and which ones are prizes', () => {
    expect(matInfo('iron')).toEqual({ towerId: 'crooked', kind: 'offense' });
    expect(matInfo('heartstone')).toEqual({ towerId: 'fangs', kind: 'rare' });
    expect(matInfo('ember')).toEqual({ towerId: 'needle', kind: 'boss' });
    expect(matInfo('nothing')).toBeUndefined();
    expect(isPrize('iron')).toBe(false);
    expect(isPrize('lantern')).toBe(true);
    expect(isPrize('glyph')).toBe(true);
    expect(prizes({ iron: 12, hide: 3, lantern: 2, glyph: 1 })).toBe(3);
    expect(prizes({})).toBe(0);
    // Every tower has a material for every use, every material has a name, and every monster drops one of its tower's.
    for (const towerId of TOWER_ORDER) for (const mat of Object.values(TOWER_MATS[towerId])) expect(MAT_NAME[mat]).toBeTruthy();
    for (const [type, [common, rare]] of Object.entries(DROPS)) {
      expect(ENEMIES[type]).toBeTruthy();
      const from = matInfo(common)!.towerId;
      if (rare) expect(matInfo(rare)).toEqual({ towerId: from, kind: 'rare' });
    }
  });
});

describe('drops', () => {
  /** A knight in a fight on a floor of the first tower, to drop things for. */
  function fighting(floor = 0, seed = 42): Game {
    const g = climbing('knight', seed);
    runUntil(g, (x) => x.run!.phase === 'fight');
    g.run!.floor = floor;
    return g;
  }
  const topFloor = CROOKED_SPIRE.floors.length - 1;

  it('always gives a boss\'s own material, and tallies it for the climber and the climb', () => {
    const g = fighting();
    expect(dropMaterials(g, g.run!, 'warden', false, true)).toEqual({ glyph: 1 });
    expect(dropMaterials(g, g.run!, 'warden', false, true)).toEqual({ glyph: 1 });
    expect(hero(g).mats.glyph).toBe(2);
    expect(g.run!.mats.glyph).toBe(2);
    expect(dropMaterials(g, g.run!, 'nothing', false, false)).toEqual({});
  });

  it('gives a common on about one kill in a few, more often higher up the tower', () => {
    const rate = (floor: number) => {
      const g = fighting(floor);
      const kills = 4000;
      for (let i = 0; i < kills; i++) dropMaterials(g, g.run!, 'bones', false, false);
      expect(Object.keys(hero(g).mats)).toEqual(['iron']);
      expect(g.run!.mats).toEqual(hero(g).mats);
      return hero(g).mats.iron / kills;
    };
    expect(rate(0)).toBeCloseTo(DROP_BOTTOM / DROP_COMMON, 1);
    expect(rate(topFloor)).toBeCloseTo(DROP_TOP / DROP_COMMON, 1);
    expect(rate(topFloor)).toBeGreaterThan(rate(0) * 2.5);
  });

  it('gives an elite a handful of commons every time', () => {
    const g = fighting();
    for (let i = 0; i < 20; i++) expect(dropMaterials(g, g.run!, 'bones', true, false)).toEqual({ iron: ELITE_COMMONS });
    expect(hero(g).mats.iron).toBe(20 * ELITE_COMMONS);
    // A real kill drops through the same door, and says so.
    const k = fighting();
    const e = k.run!.enemy!;
    e.elite = true;
    e.hp = 1;
    runUntil(k, (x) => x.run!.enemy !== e, 30);
    const [common] = DROPS[e.type as keyof typeof DROPS];
    expect(hero(k).mats[common]).toBe(ELITE_COMMONS);
    expect(k.run!.mats[common]).toBe(ELITE_COMMONS);
    expect(k.run!.log.some((l) => l.text === `Drops ${ELITE_COMMONS} ${MAT_NAME[common]} · ${e.name}`)).toBe(true);
  });

  it('gives a rare seldom, more often from elites, and always by the kill the pity is due', () => {
    const g = fighting();
    const c = hero(g);
    // A bone thrall has no rare: no count is kept for it.
    dropMaterials(g, g.run!, 'bones', false, false);
    expect(c.dry.bones).toBeUndefined();
    let longest = 0;
    let since = 0;
    const kills = 6000;
    for (let i = 0; i < kills; i++) {
      const got = dropMaterials(g, g.run!, 'wraith', false, false).lantern ?? 0;
      since = got ? 0 : since + 1;
      expect(c.dry.wraith).toBe(since);
      longest = Math.max(longest, since);
    }
    const every = rareEvery('wraith');
    expect(every).toBeGreaterThan(1);
    expect(longest).toBeLessThan(every);
    const plain = c.mats.lantern / kills;
    expect(plain).toBeGreaterThan(DROP_BOTTOM / every);
    expect(plain).toBeLessThan(2.5 / every);
    // The kill the pity is due always drops it.
    c.dry.wraith = every - 1;
    expect(dropMaterials(g, g.run!, 'wraith', false, false).lantern).toBe(1);
    expect(c.dry.wraith).toBe(0);
    // Elites.
    const e = fighting();
    for (let i = 0; i < kills; i++) dropMaterials(e, e.run!, 'wraith', true, false);
    expect(hero(e).mats.lantern / kills).toBeGreaterThan(plain * 1.5);
    expect(hero(e).mats.wick).toBe(kills * ELITE_COMMONS);
  });

  it('is deterministic for a given seed, and a climb\'s result says what it found', () => {
    const play = () => {
      const g = atGate('knight', 3);
      strengthen(g);
      beginClimb(g);
      runUntil(g, (x) => x.run!.phase === 'gate');
      return g;
    };
    const a = play();
    const b = play();
    expect(Object.keys(a.run!.result!.mats).length).toBeGreaterThan(0);
    expect(a.run!.result!.mats).toEqual(b.run!.result!.mats);
    expect(hero(a).mats).toEqual(a.run!.result!.mats);
    expect(hero(a).dry).toEqual(hero(b).dry);
    // The next climb starts its own tally and adds to what is held.
    const held = { ...hero(a).mats };
    beginClimb(a);
    expect(a.run!.mats).toEqual({});
    runUntil(a, (x) => x.run!.phase === 'gate');
    for (const [m, n] of Object.entries(a.run!.result!.mats)) expect(hero(a).mats[m]).toBe((held[m] ?? 0) + n);
  });

  it('rolls a chest on its loot table: gold, and what else it held goes to the climber and the climb', () => {
    const g = atGate('knight', 5);
    const c = hero(g);
    c.level = 40;
    c.points = { health: 13, armor: 8, power: 13, speed: 5, wisdom: 0, luck: 0 };
    beginClimb(g);
    runUntil(g, (x) => x.run!.phase === 'loot' || x.run!.phase === 'gate');
    expect(g.run!.phase).toBe('loot');
    const before = { gold: hero(g).gold, mats: { ...c.mats }, found: { ...g.run!.mats } };
    runUntil(g, (x) => x.run!.phase !== 'loot', 30);
    const loot = g.run!.chest!;
    expect(loot.gold).toBeGreaterThan(0);
    expect(hero(g).gold).toBe(before.gold + loot.gold);
    // Everything it held went to the climber and the climb's tally, and nothing else did.
    const commons = chestCommons('crooked');
    for (const m of new Set([...Object.keys(c.mats), ...Object.keys(before.mats)])) expect((c.mats[m] ?? 0) - (before.mats[m] ?? 0), m).toBe(loot.mats[m] ?? 0);
    for (const m of Object.keys(loot.mats)) expect((g.run!.mats[m] ?? 0) - (before.found[m] ?? 0), m).toBe(loot.mats[m]);
    for (const m of Object.keys(loot.mats)) expect([...commons, TOWER_MATS.crooked.chest, TOWER_MATS.crooked.rare]).toContain(m);
    expect(g.run!.log.some((l) => /^The chest holds [\d,]+ gold( and .+|, .+)?\.$/.test(l.text))).toBe(true);
  });
});

describe('what the gear\'s skill lines do', () => {
  it('shortens skill cooldowns with the Sigil', () => {
    const g = atGate('knight');
    const c = hero(g);
    const before = skillCooldown(heroStats(c), 'bash');
    c.ranks = { sigil: bandTop(1) };
    const haste = lineAt(c, lineOf('knight', 'sigil')!, bandTop(1)).fx!.value;
    expect(haste).toBeGreaterThan(0);
    expect(heroStats(c).fx.haste).toBeCloseTo(haste);
    expect(skillCooldown(heroStats(c), 'bash')).toBeCloseTo(before * (1 - haste));
  });

  it('makes Ward Page\'s ward bigger with the Wards line, and every other ward of the climber\'s', () => {
    const g = atGate('spellwright', 7);
    strengthen(g);
    const c = hero(g);
    const plain = heroStats(c);
    expect(wardTop(c, plain)).toBeCloseTo(plain.maxHp * skillNumbers().ward);
    c.ranks = { wards: 3 };
    const share = lineAt(c, lineOf('spellwright', 'wards')!, 3).fx!.value;
    const stats = heroStats(c);
    expect(stats.fx.wardBoost).toBeCloseTo(share);
    expect(wardTop(c, stats)).toBeCloseTo(stats.maxHp * (skillNumbers().ward + share));
    // The page casts it once the fight begins with no ward up.
    beginClimb(g);
    runUntil(g, (x) => x.run!.phase === 'fight' && x.run!.ward > 0, 30);
    expect(g.run!.ward).toBe(Math.round(stats.maxHp * (skillNumbers().ward + share)));
  });

  it('knows the biggest ward a climber can stand behind, and no ward in a climb is bigger', () => {
    const g = atGate('spellwright', 7);
    strengthen(g);
    const c = hero(g);
    const n = skillNumbers();
    expect(wardTop(c, heroStats(c))).toBeCloseTo(heroStats(c).maxHp * n.ward);
    c.skills.push('mirror');
    expect(wardTop(c, heroStats(c))).toBeCloseTo(heroStats(c).maxHp * n.mirrorWard);
    c.skills.push('lifebind');
    expect(wardTop(c, heroStats(c))).toBeCloseTo(heroStats(c).maxHp * n.lifebind);
    expect(wardTop(hero(atGate('knight')), heroStats(hero(atGate('knight'))))).toBe(0);
    // A rank in Ward Page makes every ward that much bigger: its own, the door's and Lifebind's.
    c.skillRanks = { ward: 3 };
    expect(wardTop(c, heroStats(c))).toBeCloseTo(heroStats(c).maxHp * (n.lifebind + 2 * n.wardRank));
    c.skills = c.skills.filter((x) => x !== 'lifebind');
    expect(wardTop(c, heroStats(c))).toBeCloseTo(heroStats(c).maxHp * (n.mirrorWard + 2 * n.wardRank));
    c.skills = [...c.skills, 'lifebind'];
    beginClimb(g);
    let seen = 0;
    runUntil(g, (x) => {
      if (x.run) {
        seen = Math.max(seen, x.run.ward);
        expect(x.run.ward).toBeLessThanOrEqual(wardTop(c, statsAt(x)) + 0.5);
      }
      return !x.run || x.run.phase === 'dead' || x.run.phase === 'victory' || x.run.floor >= 2;
    });
    expect(seen).toBeGreaterThan(0);
  });
});

describe('building a character', () => {
  it('spends and refunds stat points', () => {
    const g = atGate();
    const c = hero(g);
    expect(allocate(g, 'power', 1)).toBe(false);
    c.level = 3;
    expect(unspentPoints(c)).toBe(2);
    const before = heroStats(c);
    expect(allocate(g, 'health', 1)).toBe(true);
    expect(allocate(g, 'armor', 1)).toBe(true);
    const after = heroStats(c);
    expect(after.maxHp).toBeGreaterThan(before.maxHp);
    expect(after.armor).toBeGreaterThan(before.armor);
    expect(allocate(g, 'health', -1)).toBe(true);
    expect(allocate(g, 'speed', -1)).toBe(false);
    expect(unspentPoints(c)).toBe(1);
  });

  it('brings Second Wind back sooner the harder the knight is hit', () => {
    const g = atGate('knight');
    const c = hero(g);
    strengthen(g);
    c.skills = ['secondwind'];
    beginClimb(g);
    runUntil(g, (x) => x.run!.phase === 'fight' && !!x.run!.enemy);
    const run = g.run!;
    const stats = heroStats(c);
    const full = skillCooldown(stats, 'secondwind');
    run.cds.secondwind = full;
    const seq = run.heroHurtSeq;
    let hp = run.hp;
    let cd = full;
    for (let t = 0; t < 30 && run.heroHurtSeq === seq; t += 0.05) {
      hp = run.hp;
      cd = run.cds.secondwind;
      step(g, 0.05);
    }
    expect(run.heroHurtSeq).toBe(seq + 1);
    const lost = hp - run.hp;
    expect(lost).toBeGreaterThan(0);
    // The clock ran for one step, and the hit took its share of health off the rest.
    const recharge = skillNumbers().secondwindRecharge;
    expect(run.cds.secondwind).toBeCloseTo(cd - 0.05 - (recharge * full * lost) / stats.maxHp, 5);
    expect(skillText(c, 'secondwind')).toContain(`${Math.round(100 / recharge)}% of your health`);
  });
});

describe('towers', () => {
  it('grow harder with depth, more gently past the knee', () => {
    const step = (d: number) => depthSteps(d + 1) - depthSteps(d);
    expect(depthSteps(1)).toBe(0);
    expect(step(2)).toBe(1);
    expect(step(DEPTH_KNEE + 2)).toBeLessThan(1);
    expect(step(DEPTH_KNEE + 2)).toBeGreaterThan(0);
  });

  it("ease over each tower's last floors, without carrying the ease into the next tower", () => {
    for (const id of TOWER_ORDER) {
      const tower = TOWERS[id];
      const n = tower.floors.length;
      // Past the late knee there is no ease: a floor is its depth's steps and the tower's rise.
      if (floorDepth(tower, n) > LATE_KNEE) {
        expect(enemySteps(tower, n)).toBeCloseTo(depthSteps(floorDepth(tower, n)) + TOWER_TUNE[id].rise * (n - 1), 9);
        continue;
      }
      // A tower's own rise (the Spire's is under zero) comes on top, floor by floor.
      const rise = TOWER_TUNE[id].rise;
      const plain = (f: number) => depthSteps(floorDepth(tower, f + 1)) - depthSteps(floorDepth(tower, f));
      const grow = (f: number) => enemySteps(tower, f + 1) - enemySteps(tower, f);
      // Below the top floors, enemies grow by depth as usual; over them, by TOP_EASE of that, but still up.
      expect(enemySteps(tower, n - TOP_EASE_FLOORS)).toBeCloseTo(depthSteps(floorDepth(tower, n - TOP_EASE_FLOORS)) + rise * (n - TOP_EASE_FLOORS - 1), 9);
      expect(grow(n - 1)).toBeCloseTo(TOP_EASE * plain(n - 1) + rise, 9);
      expect(grow(n - 1)).toBeGreaterThan(0);
      // The next tower starts from its depth as if this one had not eased (less its own way in).
      const next = TOWERS[TOWER_ORDER[TOWER_ORDER.indexOf(id) + 1]];
      if (next) expect(enemySteps(next, 1)).toBe(depthSteps(floorDepth(next, 1)) - TOWER_TUNE[next.id].open);
    }
  });

  it("take a tower's way in off its first floor, half of it off its second, a quarter off its third and nothing after", () => {
    for (const id of TOWER_ORDER) {
      const tower = TOWERS[id];
      const { rise, open } = TOWER_TUNE[id];
      const plain = (f: number) => depthSteps(floorDepth(tower, f)) + rise * (f - 1);
      expect(enemySteps(tower, 1)).toBeCloseTo(plain(1) - open, 9);
      expect(enemySteps(tower, 2)).toBeCloseTo(plain(2) - open / 2, 9);
      expect(enemySteps(tower, 3)).toBeCloseTo(plain(3) - open / 4, 9);
      expect(enemySteps(tower, 4)).toBeCloseTo(plain(4), 9);
    }
    expect(TOWER_TUNE.beacon.open).toBeGreaterThan(0);
  });

  it('weigh the usual hit against armor the same up to the second tower, and more after it', () => {
    expect(hitSize(1)).toBe(HIT_SIZE);
    expect(hitSize(LATE_KNEE)).toBe(HIT_SIZE);
    expect(hitSize(LATE_KNEE + 10)).toBeGreaterThan(HIT_SIZE * 1.5);
  });

  it('open the towers in order, each starting no more than a step past the top of the one before', () => {
    for (let i = 1; i < TOWER_ORDER.length; i++) {
      const tower = TOWERS[TOWER_ORDER[i]];
      const before = TOWERS[TOWER_ORDER[i - 1]];
      // The Blood Moon's first tower opens when the final boss on the summit falls (blood-moon.md, B2).
      expect(tower.requires).toBe(i === SET_ONE_ORDER.length ? SUMMIT.id : before.id);
      expect(floorDepth(tower, 1)).toBeGreaterThan(floorDepth(before, 1));
      // The first three overlap; the last two start where the one before ended, and their softer hits do the easing.
      expect(floorDepth(tower, 1)).toBeLessThanOrEqual(floorDepth(before, before.floors.length) + 2);
    }
  });

  it("add a tower's rise floor by floor, and none on its first", () => {
    try {
      const plain = (f: number) => enemySteps(CROOKED_SPIRE, f);
      const before = [1, 2, 6].map(plain);
      applyTuning({ 'tower.crooked.rise': { add: 0.25 } });
      expect(plain(1)).toBe(before[0]);
      expect(plain(2)).toBeCloseTo(before[1] + 0.25, 9);
      expect(plain(6)).toBeCloseTo(before[2] + 5 * 0.25, 9);
    } finally {
      resetTuning();
    }
  });

  it("scale a tower's enemies by its tuning, and its elites' blows by `elite` besides", () => {
    try {
      applyTuning({ ENEMY_POWER_SPREAD: 0, 'tower.crooked.power': 0.8, 'tower.crooked.elite': 0.5 });
      // Every enemy met over a few climbs: its power is the floor's, its own weight, the tower's, and for an elite the elite's.
      let elites = 0;
      let others = 0;
      for (let seed = 1; seed <= 6 && (elites < 2 || others < 2); seed++) {
        const g = climbing('knight', seed);
        strengthen(g);
        let last: unknown = null;
        runUntil(g, (x) => {
          const e = x.run!.enemy;
          if (e && e !== last) {
            last = e;
            const base = FLOOR_POWER_BASE * Math.pow(FLOOR_POWER_GROWTH, enemySteps(CROOKED_SPIRE, x.run!.floor + 1)) * ENEMIES[e.type].power * 0.8 * blowAt(TOWER_TUNE.crooked, x.run!.floor + 1, CROOKED_SPIRE.floors.length);
            if (e.elite) elites++;
            else if (!e.boss) others++;
            if (!e.boss) expect(e.power).toBeCloseTo(e.elite ? base * ELITE_POWER * 0.5 : base, 6);
          }
          return x.run!.phase === 'gate';
        }, 900);
      }
      expect(elites).toBeGreaterThan(0);
      expect(others).toBeGreaterThan(0);
    } finally {
      resetTuning();
    }
  });

  it('keep elites at full weight in the first tower and lighten them deeper down', () => {
    for (let d = 1; d <= ELITE_HP_FADE_FROM; d++) expect(eliteHp(d)).toBe(ELITE_HP);
    expect(eliteHp(floorDepth(CROOKED_SPIRE, CROOKED_SPIRE.floors.length))).toBe(ELITE_HP);
    expect(eliteHp(floorDepth(TWIN_FANGS, 11))).toBeLessThan(ELITE_HP);
    expect(eliteHp(floorDepth(TWIN_FANGS, 11))).toBeGreaterThan(ELITE_HP_MIN);
    // Past the late knee an elite is light: at full weight one was worth many floors of the gentle late growth.
    expect(eliteHp(LATE_KNEE + 1)).toBe(ELITE_HP_LATE);
    expect(ELITE_HP_LATE).toBeLessThan(ELITE_HP);
  });

  it('keep the second tower shut until the first is cleared', () => {
    const g = atGate();
    expect(towerOpen(g, 'crooked')).toBe(true);
    expect(towerOpen(g, 'fangs')).toBe(false);
    expect(enterTower(g, 'fangs')).toBe(false);
    expect(g.run!.towerId).toBe('crooked');

    hero(g).towers.crooked.cleared = true;
    expect(enterTower(g, 'fangs')).toBe(true);
    expect(g.run!.towerId).toBe('fangs');
    expect(hero(g).towerId).toBe('fangs');
    expect(g.run!.phase).toBe('gate');
  });

  it('end a climb in progress as a retreat when the climber moves to another tower', () => {
    const g = atGate();
    hero(g).towers.crooked.cleared = true;
    strengthen(g);
    beginClimb(g);
    runUntil(g, (x) => x.run!.floor >= 1 && x.run!.phase === 'fight');
    const gold = hero(g).gold;
    expect(enterTower(g, 'fangs')).toBe(true);
    // The cleared tower pays as one left behind (`towerPay`).
    const rate = payAt(towerPay(hero(g), 'crooked'), floorDepth(CROOKED_SPIRE, 2)).gold / TOWER_TUNE.crooked.gold;
    expect(hero(g).gold).toBe(gold + Math.round(floorReward('crooked', 2, 'retreated') * rate));
    expect(g.run!.result).toBeNull();
  });

  it('have open bridges in the second tower that are crossed without a fight', () => {
    const g = atGate();
    hero(g).towers.crooked.cleared = true;
    enterTower(g, 'fangs');
    const c = hero(g);
    c.level = 80;
    c.points = { health: 19, armor: 10, power: 29, speed: 0, wisdom: 0, luck: 0 };
    beginClimb(g);
    runUntil(g, (x) => currentRoom(x.run!).type === 'bridge' || x.run!.phase === 'gate');
    expect(currentRoom(g.run!).type).toBe('bridge');
    expect(g.run!.enemy).toBeNull();
    expect(g.run!.phase).toBe('walk');
    const kills = g.run!.kills;
    runUntil(g, (x) => currentRoom(x.run!).type !== 'bridge');
    expect(g.run!.kills).toBe(kills);
    expect(g.run!.floor).toBe(3);
  });
});

describe('poison', () => {
  it('is left by venomous enemies, ignores armor and wears off', () => {
    expect(ENEMIES.spider.venom).toBe(true);
    const g = atGate();
    hero(g).towers.crooked.cleared = true;
    enterTower(g, 'fangs');
    const c = hero(g);
    c.level = 16;
    c.points = { health: 4, armor: 6, power: 2, speed: 0, wisdom: 0, luck: 0 };
    // Without Iron Will, which shrugs off a share of poison (tested with the skills).
    c.skills = ['cleave'];
    beginClimb(g);
    runUntil(g, (x) => x.run!.poison !== null || x.run!.phase === 'gate');
    const p = g.run!.poison!;
    expect(p).not.toBeNull();
    expect(p.dps).toBeGreaterThan(0);

    // With the enemy gone, the poison alone keeps draining health for its full duration.
    g.run!.enemy = null;
    g.run!.queue = [];
    g.run!.phase = 'walk';
    g.run!.timer = 999;
    g.run!.poison = { ...p, time: VENOM_TIME };
    const before = g.run!.hp;
    runUntil(g, (x) => x.run!.poison === null, VENOM_TIME + 1);
    expect(g.run!.poison).toBeNull();
    expect(before - g.run!.hp).toBeCloseTo(p.dps * VENOM_TIME, 0);
  });

  it('can finish a climber, and is named as the cause', () => {
    const g = atGate();
    hero(g).towers.crooked.cleared = true;
    enterTower(g, 'fangs');
    beginClimb(g);
    g.run!.phase = 'walk';
    g.run!.timer = 999;
    g.run!.hp = 3;
    g.run!.poison = { dps: 10, time: VENOM_TIME, from: 'Fang Spider', fromType: 'spider' };
    runUntil(g, (x) => x.run!.phase === 'gate', 30);
    expect(g.run!.result!.outcome).toBe('fell');
    expect(g.run!.result!.lastHit!.enemy).toBe("Fang Spider's venom");
  });
});

describe('moves', () => {
  /** Every kind of move the climber makes over a stretch of fighting. */
  function movesOf(classId: ClassId, skills: string[]): Set<string> {
    const g = climbing(classId);
    strengthen(g);
    hero(g).skills = skills;
    const seen = new Set<string>();
    let last = 0;
    for (let t = 0; t < 240 && g.run!.phase !== 'gate'; t += 0.05) {
      step(g, 0.05);
      for (const act of g.run!.acts) {
        if (act.id > last) seen.add(act.kind);
      }
      last = Math.max(last, ...g.run!.acts.map((a) => a.id));
    }
    return seen;
  }

  it('reports the knight\'s moves so the room can animate them', () => {
    const seen = movesOf('knight', ['cleave', 'bash', 'bulwark']);
    for (const kind of ['attack', 'cleave', 'bash', 'bulwark', 'block']) expect(seen).toContain(kind);
    expect(seen).not.toContain('ember');
  });

  it('lets Bulwark hold more blows when its dial is turned up, whatever the points', () => {
    function blowsPerRaise(blows: number): number {
      applyTuning({ 'skillnum.bulwarkBlows': blows });
      try {
        const g = climbing('knight');
        strengthen(g);
        hero(g).points = { health: 1, armor: 3, power: 0, speed: 0, wisdom: 0, luck: 0 };
        hero(g).skills = ['cleave', 'bulwark'];
        const count = { bulwark: 0, block: 0 };
        let last = 0;
        for (let t = 0; t < 240 && g.run!.phase !== 'gate'; t += 0.05) {
          step(g, 0.05);
          for (const act of g.run!.acts) if (act.id > last && (act.kind === 'bulwark' || act.kind === 'block')) count[act.kind]++;
          last = Math.max(last, ...g.run!.acts.map((a) => a.id));
        }
        expect(count.bulwark).toBeGreaterThan(2);
        return count.block / count.bulwark;
      } finally {
        resetTuning();
      }
    }
    expect(blowsPerRaise(1)).toBeLessThanOrEqual(1);
    // At 1.5 blows a raise every other raise holds a second (the half carries over), and at 2 every raise does.
    expect(blowsPerRaise(1.5)).toBeGreaterThan(1.2);
    expect(blowsPerRaise(2)).toBeGreaterThan(blowsPerRaise(1.5));
  });

  it('reports the spellwright\'s moves so the room can animate them', () => {
    const seen = movesOf('spellwright', ['ember', 'ward', 'frost', 'storm']);
    for (const kind of ['attack', 'ember', 'ward', 'frost', 'storm']) expect(seen).toContain(kind);
    expect(seen).not.toContain('cleave');
  });

  it('forgets a move shortly after it happened', () => {
    const g = climbing();
    runUntil(g, (x) => x.run!.acts.length > 0);
    const first = g.run!.acts[0];
    expect(first.kind).toBe('attack');
    runUntil(g, (x) => !x.run!.acts.some((a) => a.id === first.id), 5);
    expect(g.run!.acts.some((a) => a.id === first.id)).toBe(false);
    expect(g.run!.time - first.at).toBeLessThan(2);
  });
});

describe('climb history', () => {
  const record = (n: number, towerId = 'crooked', classId: ClassId = 'knight'): ClimbRecord => ({
    n,
    classId,
    towerId,
    level: 1,
    outcome: 'fell',
    depth: 3.5,
    floor: 2,
    roomName: 'Barracks',
    foe: 'Gloom Slime',
    time: 60,
    gold: 100,
    xp: 50,
    kills: 4,
    newBest: false,
    build: 'x',
  });

  it('keeps the newest climbs of each class in each tower, up to a limit', () => {
    const g = atGate();
    recordClimb(g.save, record(1, 'fangs'));
    recordClimb(g.save, record(2, 'crooked', 'spellwright'));
    for (let n = 3; n < CLIMBS_KEPT + 13; n++) recordClimb(g.save, record(n));
    const spire = climbsOf(g.save, 'knight', 'crooked');
    expect(spire).toHaveLength(CLIMBS_KEPT);
    expect(spire[0].n).toBe(13);
    expect(spire[spire.length - 1].n).toBe(CLIMBS_KEPT + 12);
    // Other towers and classes keep theirs.
    expect(climbsOf(g.save, 'knight', 'fangs').map((r) => r.n)).toEqual([1]);
    expect(climbsOf(g.save, 'spellwright', 'crooked').map((r) => r.n)).toEqual([2]);
  });

  it('starts empty in a save without any, and drops records it cannot read', () => {
    const g = atGate();
    const old = JSON.parse(JSON.stringify(g.save));
    delete old.climbs;
    expect(migrateSave(old)!.climbs).toEqual([]);
    const kept = JSON.parse(JSON.stringify(g.save));
    kept.climbs = [record(1), { ...record(2), towerId: 'nowhere' }, { ...record(3), depth: 'deep' }, null, record(4)];
    expect(migrateSave(kept)!.climbs.map((r) => r.n)).toEqual([1, 4]);
  });

  it('measures how deep a climb got in rooms, as forecasts do', () => {
    const g = climbing();
    runUntil(g, (x) => x.run!.phase === 'gate' && !!x.run!.result, 3600);
    const r = g.run!.result!;
    expect(r.outcome).toBe('fell');
    const floors = TOWERS.crooked.floors;
    const before = floors.slice(0, r.floor - 1).reduce((n, f) => n + f.rooms.length, 0);
    expect(r.depth).toBeGreaterThanOrEqual(before);
    expect(r.depth).toBeLessThan(before + floors[r.floor - 1].rooms.length);
    expect(r.depth).toBeLessThan(totalRooms('crooked'));
  });
});

describe('stored saves', () => {
  it('are read from the oldest version kept on, with what is missing put back', () => {
    const g = atGate();
    for (let version = 1; version < OLDEST_SAVE; version++) {
      const old = JSON.parse(JSON.stringify(g.save));
      old.version = version;
      expect(migrateSave(old), `version ${version}`).toBeNull();
    }
    const raw = JSON.parse(JSON.stringify(g.save));
    expect(raw.version).toBe(SAVE_VERSION);
    // A save from before climbs looped by themselves: its switch is dropped.
    raw.autoClimb = false;
    delete raw.chars.knight.towerId;
    delete raw.chars.knight.towers.fangs;
    raw.speed = 3;
    const save = migrateSave(raw)!;
    expect(save.version).toBe(SAVE_VERSION);
    expect('autoClimb' in save).toBe(false);
    expect(save.chars.knight.towerId).toBe('crooked');
    expect(save.chars.knight.towers.fangs).toEqual({ best: 0, cleared: false, lastDeath: null });
    expect(save.speed).toBe(1);
    expect(migrateSave({ version: SAVE_VERSION + 1 })).toBeNull();
    expect(migrateSave({ version: 99 })).toBeNull();
    expect(migrateSave(null)).toBeNull();
  });

  it('mend gear a save holds wrongly', () => {
    const g = atGate();
    const raw = JSON.parse(JSON.stringify(g.save));
    Object.assign(raw.chars.knight, {
      ranks: { edge: 1e6, ink: 4, point: -2, facing: 'many' },
      tiers: { armor: 99 },
      mats: { iron: 12, nothing: 5, hide: -1 },
    });
    delete raw.chars.knight.dry;
    const c = migrateSave(raw)!.chars.knight;
    expect(c.ranks.edge).toBe(maxRank());
    expect(c.ranks.ink).toBeUndefined();
    expect(c.ranks.point ?? 0).toBe(0);
    expect(c.ranks.facing ?? 0).toBe(0);
    expect(c.tiers).toEqual({ weapon: 0, offhand: 0, armor: TOWER_ORDER.length });
    expect(c.mats).toEqual({ iron: 12 });
    expect(c.dry).toEqual({});
  });

  it('cap a level past the last, and send back points the level cannot pay for', () => {
    const g = atGate();
    const raw = JSON.parse(JSON.stringify(g.save));
    Object.assign(raw.chars.knight, { level: LEVEL_CAP + 40, xp: 77, points: { health: LEVEL_CAP * POINTS_PER_LEVEL + 5, armor: 0, power: 0, speed: 0 } });
    const top = migrateSave(raw)!.chars.knight;
    expect(top.level).toBe(LEVEL_CAP);
    expect(top.xp).toBe(77);
    expect(top.points).toEqual({ health: 0, armor: 0, power: 0, speed: 0, wisdom: 0, luck: 0 });
    expect(unspentPoints(top)).toBe((LEVEL_CAP - 1) * POINTS_PER_LEVEL);
    // Points the level pays for stay where they are.
    Object.assign(raw.chars.knight, { level: 4, points: { health: 1, armor: 0, power: 2, speed: 0 } });
    expect(migrateSave(raw)!.chars.knight.points).toEqual({ health: 1, armor: 0, power: 2, speed: 0, wisdom: 0, luck: 0 });
  });

  it('come through a save and load unchanged', () => {
    const g = atGate('knight', 3);
    strengthen(g);
    beginClimb(g);
    runUntil(g, (x) => x.run!.phase === 'gate');
    const once = migrateSave(JSON.parse(JSON.stringify(g.save)))!;
    const twice = migrateSave(JSON.parse(JSON.stringify(once)))!;
    expect(twice).toEqual(once);
    expect(once.chars).toEqual(g.save.chars);
    expect(Object.keys(once.chars.knight.mats).length).toBeGreaterThan(0);
  });
});

describe('applying a whole build', () => {
  /** A level 3 knight at the gate, with a plan of two points. */
  function planning(): { g: Game; build: Build } {
    const g = atGate();
    const c = hero(g);
    c.level = 3;
    c.ranks = { edge: 2 };
    c.tiers.weapon = 1;
    hero(g).gold = 10_000;
    return { g, build: { points: { health: 1, armor: 0, power: 1, speed: 0, wisdom: 0, luck: 0 } } };
  }

  it('sets the points, and leaves the gear and the skills alone', () => {
    const { g, build } = planning();
    const c = hero(g);
    expect(buildProblem(g, build)).toBeNull();
    expect(applyBuild(g, build)).toBe(true);
    expect(c.points).toEqual({ health: 1, armor: 0, power: 1, speed: 0, wisdom: 0, luck: 0 });
    // The plan's points are copied, not shared.
    expect(c.points).not.toBe(build.points);
    expect(c.skills).toEqual(CLASS_SKILLS.knight);
    expect(c.ranks).toEqual({ edge: 2 });
    expect(c.tiers.weapon).toBe(1);
    expect(hero(g).gold).toBe(10_000);
    expect(g.run!.hp).toBe(heroStats(c).maxHp);
  });

  it('changes nothing when the plan cannot be carried out', () => {
    const { g, build } = planning();
    const before = JSON.stringify(g.save);
    const refuse = (b: Build, reason: RegExp) => {
      expect(buildProblem(g, b)).toMatch(reason);
      expect(applyBuild(g, b)).toBe(false);
      expect(JSON.stringify(g.save)).toBe(before);
    };
    refuse({ points: { ...build.points, power: 80 } }, /more stat points/);
    refuse({ points: { ...build.points, power: -1, health: 2 } }, /whole numbers/);
    refuse({ points: { ...build.points, power: 0.5 } }, /whole numbers/);
  });

  it('can still move points during a climb', () => {
    const { g, build } = planning();
    beginClimb(g);
    build.points = { health: 0, armor: 0, power: 2, speed: 0, wisdom: 0, luck: 0 };
    expect(applyBuild(g, build)).toBe(true);
    expect(hero(g).points.power).toBe(2);
    expect(g.run!.hp).toBeLessThanOrEqual(heroStats(hero(g)).maxHp);
  });
});

describe('a tower left behind', () => {
  it('pays its own rates until it is cleared, then the lowest of it and the next times BEHIND_PAY', async () => {
    const { towerPay } = await import('./sim');
    const { BEHIND_PAY, TOWER_TUNE } = await import('./data');
    const g = newGame(5);
    chooseClass(g, 'knight');
    const c = hero(g);
    expect(towerPay(c, 'fangs')).toEqual({ xp: TOWER_TUNE.fangs.xp, gold: TOWER_TUNE.fangs.gold, behind: false, front: 0 });
    // Cleared, the tower pays as one left behind before the next is entered (round 3, B1).
    c.towers.fangs.cleared = true;
    const cleared = towerPay(c, 'fangs');
    expect(cleared.behind).toBe(true);
    expect(cleared.xp).toBeCloseTo(Math.min(TOWER_TUNE.fangs.xp, TOWER_TUNE.beacon.xp) * BEHIND_PAY);
    c.towers.beacon.best = 1;
    const pay = towerPay(c, 'fangs');
    expect(pay.behind).toBe(true);
    expect(pay.xp).toBeCloseTo(Math.min(TOWER_TUNE.fangs.xp, TOWER_TUNE.beacon.xp) * BEHIND_PAY);
    expect(pay.gold).toBeCloseTo(Math.min(TOWER_TUNE.fangs.gold, TOWER_TUNE.beacon.gold) * BEHIND_PAY);
    // The newest tower entered pays as it always has.
    expect(towerPay(c, 'beacon').behind).toBe(false);
  });

  it('pays less for the same kills once the climber has moved on', () => {
    const play = (moved: boolean) => {
      const g = newGame(11);
      chooseClass(g, 'knight');
      const c = hero(g);
      c.level = 8;
      if (moved) c.towers.fangs.best = 1;
      enterTower(g, 'crooked');
      beginClimb(g);
      const xp0 = c.xp;
      for (let t = 0; t < 600 && g.run!.phase !== 'gate'; t += 0.05) step(g, 0.05);
      return hero(g).xp - xp0;
    };
    expect(play(true)).toBeLessThan(play(false) * 0.6);
  });
});

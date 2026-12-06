import { describe, expect, it } from 'vitest';
import {
  ASCEND_RANKS,
  ASCEND_STEP,
  BAND_RANKS,
  BAND_SIZE,
  BAND_SIZE_SOFT,
  BAND_START,
  blockShare,
  CLASS_IDS,
  CLASSES,
  climbReward,
  CROOKED_SPIRE,
  DEPTH_KNEE,
  depthSteps,
  DROP_BOTTOM,
  DROP_COMMON,
  DROP_RARE,
  DROP_TOP,
  DROPS,
  ELITE_COMMONS,
  ELITE_HP,
  ELITE_HP_FADE_FROM,
  ELITE_HP_MIN,
  eliteHp,
  ENEMIES,
  ENEMY_HP_SPREAD,
  ENEMY_POWER_SPREAD,
  enemySteps,
  FLOOR_HP_BASE,
  FLOOR_POWER_BASE,
  floorDepth,
  FORM_START,
  FORMS,
  formsOf,
  GEAR_LINES,
  HIT_SIZE,
  hitSize,
  LATE_KNEE,
  LEVEL_CAP,
  MAT_NAME,
  MAX_COST,
  POINTS_PER_LEVEL,
  REFORGE,
  SIG_STEPS,
  skillLevel,
  T_GATE,
  TIER_SCALE,
  TIER_SCALE_SOFT,
  TOP_EASE,
  TOP_EASE_FLOORS,
  TOWER_MATS,
  TOWER_ORDER,
  TOWERS,
  TWIN_FANGS,
  UP_PAY,
  VENOM_TIME,
  xpToNext,
} from './data';
import {
  CLIMBS_KEPT,
  SAVE_VERSION,
  climbsOf,
  recordClimb,
  totalRooms,
  allocate,
  bandOf,
  bandsOpen,
  buyRank,
  buySig,
  canPay,
  cleaveEvery,
  dropMaterials,
  formEffect,
  formProblem,
  formStrength,
  gearTotals,
  isPrize,
  lineAt,
  lineOf,
  matInfo,
  maxRank,
  maxSig,
  nextRank,
  paidWith,
  prizes,
  rankCost,
  rankProblem,
  reforge,
  reforgeMult,
  reforgeProblem,
  scaleAt,
  setForm,
  sigProblem,
  skillCooldown,
  skillNumbers,
  skillText,
  applyBuild,
  beginClimb,
  buildProblem,
  chooseClass,
  currentRoom,
  enterTower,
  floorsBeaten,
  hero,
  heroStats,
  migrateSave,
  newGame,
  retreat,
  step,
  towerOpen,
  unspentPoints,
  upgradesReady,
  xpEarned,
} from './sim';
import { applyTuning, resetTuning } from './tuning';
import type { Build, ClimbRecord, Game, Piece } from './types';
import { PIECES, STAT_IDS } from './types';

/** A game standing at the gate, ready to climb. */
function atGate(classId: 'knight' | 'spellwright' = 'knight', seed = 42): Game {
  const g = newGame(seed);
  chooseClass(g, classId);
  enterTower(g);
  return g;
}

function climbing(classId: 'knight' | 'spellwright' = 'knight', seed = 42): Game {
  const g = atGate(classId, seed);
  beginClimb(g);
  return g;
}

/** Make the climber strong enough to get past the first floors, for tests about what comes after. */
function strengthen(g: Game) {
  const c = hero(g);
  c.level = 5;
  c.points = { health: 1, armor: 1, power: 2, speed: 0 };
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

  it('starts the next climb by itself after a fall, unless auto-climb is off', () => {
    const g = climbing();
    runUntil(g, (x) => x.run!.phase === 'gate');
    expect(g.run!.result).not.toBeNull();
    const runs = g.save.runCount;
    runUntil(g, (x) => x.run!.phase !== 'gate', T_GATE + 1);
    expect(g.save.runCount).toBe(runs + 1);

    const h = climbing();
    h.save.autoClimb = false;
    runUntil(h, (x) => x.run!.phase === 'gate');
    runUntil(h, () => false, T_GATE * 3);
    expect(h.run!.phase).toBe('gate');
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
    const before = { level: c.level, xp: c.xp, gold: g.save.gold, floor: g.run!.floor + 1, mats: JSON.stringify(c.mats), form: JSON.stringify(c.form) };
    expect(before.xp + before.level).toBeGreaterThan(1);
    expect(before.gold).toBeGreaterThan(0);

    runUntil(g, (x) => x.run!.phase === 'gate');
    const result = g.run!.result!;
    expect(result.outcome).toBe('fell');
    expect(result.floor).toBe(before.floor);
    expect(result.reward).toBe(climbReward(CROOKED_SPIRE, before.floor, 'fell'));
    expect(result.lastHit).not.toBeNull();
    expect(g.save.gold).toBe(before.gold + result.reward);
    expect(g.save.towers.crooked.lastDeath).not.toBeNull();
    expect(g.run!.floor).toBe(0);
    expect(g.run!.room).toBe(0);
    expect(g.run!.hp).toBe(heroStats(c).maxHp);
    expect(c.level).toBe(before.level);
    expect(c.xp).toBe(before.xp);
    expect(JSON.stringify(c.mats)).toBe(before.mats);
    expect(JSON.stringify(c.form)).toBe(before.form);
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
    const gold = g.save.gold;
    expect(retreat(g)).toBe(true);
    expect(g.run!.phase).toBe('gate');
    expect(g.run!.result!.outcome).toBe('retreated');
    expect(g.save.gold).toBe(gold + climbReward(CROOKED_SPIRE, 2, 'retreated'));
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
    expect(g.run!.log.some((l) => l.text === 'New personal best: floor 1 beaten.')).toBe(true);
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
    expect(a.save.gold).toBe(b.save.gold);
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
    // A floor 1 slime is 24 health and 5 power before the roll.
    expect(Math.min(...hp)).toBeGreaterThanOrEqual(Math.round(FLOOR_HP_BASE * (1 - ENEMY_HP_SPREAD)));
    expect(Math.max(...hp)).toBeLessThanOrEqual(Math.round(FLOOR_HP_BASE * (1 + ENEMY_HP_SPREAD)));
    expect(Math.max(...hp) - Math.min(...hp)).toBeGreaterThan(FLOOR_HP_BASE * ENEMY_HP_SPREAD);
    expect(Math.min(...power)).toBeGreaterThanOrEqual(FLOOR_POWER_BASE * (1 - ENEMY_POWER_SPREAD));
    expect(Math.max(...power)).toBeLessThanOrEqual(FLOOR_POWER_BASE * (1 + ENEMY_POWER_SPREAD));
    expect(Math.max(...power) - Math.min(...power)).toBeGreaterThan(FLOOR_POWER_BASE * ENEMY_POWER_SPREAD);
  });

  it('gives the same seed the same enemy', () => {
    expect(firstEnemy(7)).toEqual(firstEnemy(7));
  });
});

describe('gear', () => {
  it('starts as the class\'s three pieces in their first forms, unraised, with nothing held', () => {
    for (const classId of CLASS_IDS) {
      const g = atGate(classId);
      const c = hero(g);
      expect(c.form).toEqual(CLASSES[classId].gear);
      for (const piece of PIECES) expect(c.form[piece]).toBe(formsOf(classId, piece)[0].id);
      expect(c.ranks).toEqual({});
      expect(c.mats).toEqual({});
      expect(g.save.gold).toBe(0);
      expect(Object.values(gearTotals(c).stats).every((v) => v === 0)).toBe(true);
      expect(upgradesReady(g)).toBe(0);
    }
  });

  it('gives every class three forms for every piece, each effect at a cost, and seven lines over the three pieces', () => {
    for (const classId of CLASS_IDS) {
      for (const piece of PIECES) {
        const forms = formsOf(classId, piece);
        expect(forms.length).toBeGreaterThanOrEqual(3);
        for (const form of forms) {
          // An effect has a price; the plain form of a piece has neither.
          expect(!!form.cost).toBe(!!form.effect);
          if (form.cost) {
            expect(form.cost.share).toBeGreaterThan(0);
            expect(form.cost.share).toBeLessThan(0.25);
          }
          if (form.effect) expect(form.effect.value).toBeGreaterThan(0);
        }
        expect(GEAR_LINES[classId].some((l) => l.piece === piece)).toBe(true);
      }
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
    const top = BAND_RANKS * TOWER_ORDER.length;
    expect(maxRank()).toBe(top + ASCEND_RANKS);
    expect(bandOf(1)).toBe(1);
    expect(bandOf(BAND_RANKS)).toBe(1);
    expect(bandOf(BAND_RANKS + 1)).toBe(2);
    expect(bandOf(maxRank())).toBe(TOWER_ORDER.length);
    for (const classId of CLASS_IDS) {
      for (const soft of [false, true]) {
        expect(scaleAt(classId, 0, soft)).toBe(0);
        for (let rank = 1; rank <= maxRank(); rank++) expect(scaleAt(classId, rank, soft)).toBeGreaterThan(scaleAt(classId, rank - 1, soft));
      }
      // A band's last rank is the tower's tier, at the class's size for that band.
      for (let k = 1; k <= TOWER_ORDER.length; k++) {
        expect(scaleAt(classId, BAND_RANKS * k, false)).toBeCloseTo(BAND_SIZE[classId][k - 1] * TIER_SCALE[k - 1]);
        expect(scaleAt(classId, BAND_RANKS * k, true)).toBeCloseTo(BAND_SIZE_SOFT * TIER_SCALE_SOFT[k - 1]);
      }
      expect(scaleAt(classId, 1, false)).toBeGreaterThan(BAND_START * BAND_SIZE[classId][0]);
      // Past the last band every rank adds the same small step.
      expect(scaleAt(classId, top + 3, false) / scaleAt(classId, top + 2, false)).toBeCloseTo(1 + ASCEND_STEP);
      const c = hero(atGate(classId));
      for (const line of GEAR_LINES[classId]) {
        const none = lineAt(c, line, 0);
        expect(Object.values(none.stats).every((v) => v === 0)).toBe(true);
        expect(none.fx?.value ?? 0).toBe(0);
        const some = lineAt(c, line, BAND_RANKS);
        expect(Object.values(some.stats).reduce((n, v) => n + v, 0) + (some.fx?.value ?? 0)).toBeGreaterThan(0);
      }
    }
    // Speed and crit multiply everything else, so they grow more gently from band to band.
    const grow = (soft: boolean) => scaleAt('knight', BAND_RANKS * 2, soft) / scaleAt('knight', BAND_RANKS, soft);
    expect(grow(true)).toBeLessThan(1.4);
    expect(grow(true)).toBeLessThan(grow(false));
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
    expect(s.regen).toBe(lineAt(c, lineOf('knight', 'mending')!, 3).stats.regen);
    expect(base.regen).toBe(0);
    // A line that works on skills adds to what the forms do.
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
    g.save.gold = next.gold + 7;
    expect(rankProblem(g, 'edge')).toBeNull();
    expect(upgradesReady(g)).toBeGreaterThanOrEqual(1);
    const power = heroStats(c).power;
    expect(buyRank(g, 'edge')).toBe(true);
    expect(c.ranks.edge).toBe(1);
    expect(c.mats.iron).toBe(2);
    expect(g.save.gold).toBe(7);
    expect(heroStats(c).power).toBeGreaterThan(power);
    for (let rank = 2; rank <= BAND_RANKS; rank++) {
      expect(rankCost('knight', line, rank).gold).toBeGreaterThan(rankCost('knight', line, rank - 1).gold);
      expect(rankCost('knight', line, rank).n).toBeGreaterThanOrEqual(rankCost('knight', line, rank - 1).n);
    }
    expect(rankProblem(g, 'ink')).toMatch(/not one of your lines/);
    expect(nextRank(c, 'ink')).toBeNull();
    c.ranks.edge = maxRank();
    expect(nextRank(c, 'edge')).toBeNull();
    expect(rankProblem(g, 'edge')).toMatch(/as high as it goes/);
  });

  it('opens a band\'s ranks with its tower', () => {
    const g = atGate();
    const c = hero(g);
    expect(bandsOpen(g.save)).toBe(1);
    c.ranks.edge = BAND_RANKS;
    c.mats = { fang: 1e6, iron: 1e6 };
    g.save.gold = 1e9;
    expect(nextRank(c, 'edge')).toMatchObject({ band: 2, mat: 'fang' });
    expect(rankProblem(g, 'edge')).toMatch(new RegExp(`open with ${TOWERS.fangs.name}`));
    expect(buyRank(g, 'edge')).toBe(false);
    g.save.towers.crooked.cleared = true;
    expect(bandsOpen(g.save)).toBe(2);
    expect(buyRank(g, 'edge')).toBe(true);
    expect(c.ranks.edge).toBe(BAND_RANKS + 1);
  });

  it('takes a later tower\'s material one for one and an earlier tower\'s at a worse rate, its own first', () => {
    expect(paidWith(1, 'offense').slice(0, 2)).toEqual([['iron', 1], ['fang', 1]]);
    expect(paidWith(2, 'offense')[0]).toEqual(['fang', 1]);
    expect(paidWith(2, 'offense').at(-1)).toEqual(['iron', UP_PAY]);
    // Rares and boss drops never pay for a later tower's.
    expect(paidWith(2, 'rare').some(([m]) => m === 'lantern')).toBe(false);
    expect(paidWith(2, 'boss').some(([m]) => m === 'glyph')).toBe(false);
    expect(paidWith(1, 'rare').slice(0, 2)).toEqual([['lantern', 1], ['heartstone', 1]]);

    const g = atGate();
    const c = hero(g);
    g.save.gold = 1e9;
    // A first-band rank bought with the second tower's material alone.
    const first = nextRank(c, 'edge')!;
    c.mats = { fang: first.n };
    expect(canPay(c, 1, 'offense')).toBe(first.n);
    expect(buyRank(g, 'edge')).toBe(true);
    expect(c.mats.fang).toBe(0);
    // A second-band rank: its own material goes first, and the first tower's fills in at `UP_PAY` to one.
    g.save.towers.crooked.cleared = true;
    c.ranks.edge = BAND_RANKS;
    const second = nextRank(c, 'edge')!;
    expect(second.mat).toBe('fang');
    c.mats = { fang: 1, iron: (second.n - 1) * UP_PAY - 1 };
    expect(canPay(c, 2, 'offense')).toBe(second.n - 1);
    expect(rankProblem(g, 'edge')).toMatch(/Fang/);
    c.mats.iron += 1 + 5;
    expect(buyRank(g, 'edge')).toBe(true);
    expect(c.mats).toEqual({ fang: 0, iron: 5 });
  });

  it('strengthens a form with rares, two steps a tower, from a part of its effect to all of it', () => {
    expect(maxSig()).toBe(SIG_STEPS * TOWER_ORDER.length);
    expect(formStrength(0)).toBeCloseTo(FORM_START);
    expect(formStrength(maxSig())).toBeCloseTo(1);
    expect(formStrength(maxSig() + 5)).toBeCloseTo(1);
    for (let s = 1; s <= maxSig(); s++) expect(formStrength(s)).toBeGreaterThan(formStrength(s - 1));

    const g = atGate();
    const c = hero(g);
    expect(formEffect(c, 'weapon')).toEqual({ id: 'critDamage', value: FORMS.sword.effect!.value * FORM_START });
    expect(formEffect(c, 'armor')).toBeUndefined();
    expect(sigProblem(g, 'weapon')).toMatch(/Wraith Lantern/);
    expect(buySig(g, 'weapon')).toBe(false);
    c.mats.lantern = 1;
    // A later tower's rare will do as well.
    c.mats.heartstone = 1;
    expect(upgradesReady(g)).toBe(PIECES.length);
    expect(buySig(g, 'weapon')).toBe(true);
    expect(buySig(g, 'weapon')).toBe(true);
    expect(c.mats).toMatchObject({ lantern: 0, heartstone: 0 });
    expect(c.sig.weapon).toBe(SIG_STEPS);
    expect(formEffect(c, 'weapon')!.value).toBeCloseTo(FORMS.sword.effect!.value * formStrength(SIG_STEPS));
    expect(heroStats(c).fx.critDamage).toBeCloseTo(FORMS.sword.effect!.value * formStrength(SIG_STEPS));
    // The next steps belong to the second tower: it must be open, and the first tower's rare will not pay.
    c.mats.lantern = 3;
    expect(sigProblem(g, 'weapon')).toMatch(new RegExp(`opens with ${TOWERS.fangs.name}`));
    g.save.towers.crooked.cleared = true;
    expect(sigProblem(g, 'weapon')).toMatch(/Heartstone/);
    c.sig.weapon = maxSig();
    expect(sigProblem(g, 'weapon')).toMatch(/full strength/);
    expect(buySig(g, 'weapon')).toBe(false);
  });

  it('reforges a piece with a boss drop, once a tower, making that piece\'s lines bigger', () => {
    const g = atGate();
    const c = hero(g);
    c.ranks = { edge: 4, facing: 4 };
    const edge = lineOf('knight', 'edge')!;
    const facing = lineOf('knight', 'facing')!;
    const before = { edge: lineAt(c, edge, 4).stats.power!, facing: lineAt(c, facing, 4).stats.armor! };
    expect(reforgeMult(c, 'weapon')).toBe(1);
    expect(reforgeProblem(g, 'weapon')).toMatch(/Bell Glyph/);
    expect(reforge(g, 'weapon')).toBe(false);
    c.mats.glyph = 2;
    expect(reforge(g, 'weapon')).toBe(true);
    expect(c.mats.glyph).toBe(1);
    expect(c.reforged).toEqual({ weapon: 1, offhand: 0, armor: 0 });
    expect(reforgeMult(c, 'weapon')).toBeCloseTo(1 + REFORGE);
    expect(lineAt(c, edge, 4).stats.power!).toBeCloseTo(before.edge * (1 + REFORGE), 0);
    expect(lineAt(c, facing, 4).stats.armor!).toBe(before.facing);
    // The second reforge is the second tower's.
    expect(reforgeProblem(g, 'weapon')).toMatch(new RegExp(`opens with ${TOWERS.fangs.name}`));
    g.save.towers.crooked.cleared = true;
    expect(reforgeProblem(g, 'weapon')).toMatch(/Brood Silk/);
    expect(reforge(g, 'weapon')).toBe(false);
    c.reforged.weapon = TOWER_ORDER.length;
    expect(reforgeProblem(g, 'weapon')).toMatch(/as often as it can be/);
    expect(reforgeMult(c, 'weapon')).toBeCloseTo(Math.pow(1 + REFORGE, TOWER_ORDER.length));
  });

  it('counts the upgrades that can be paid for', () => {
    const g = atGate();
    const c = hero(g);
    expect(upgradesReady(g)).toBe(0);
    g.save.gold = 1e9;
    c.mats = { iron: 1e6 };
    // Iron pays for the knight's offense lines: Edge and Point.
    expect(upgradesReady(g)).toBe(GEAR_LINES.knight.filter((l) => l.role === 'offense').length);
    c.mats = { glyph: 1 };
    expect(upgradesReady(g)).toBe(PIECES.length);
  });

  it('changes a piece\'s form for nothing, keeping what was bought for it', () => {
    const g = atGate();
    const c = hero(g);
    c.ranks = { edge: 3 };
    c.sig.weapon = 2;
    c.reforged.weapon = 1;
    c.mats = { iron: 4 };
    g.save.gold = 50;
    expect(formProblem(g, 'weapon', 'axe')).toBeNull();
    expect(setForm(g, 'weapon', 'axe')).toBe(true);
    expect(c.form.weapon).toBe('axe');
    expect(c).toMatchObject({ ranks: { edge: 3 }, sig: { weapon: 2 }, reforged: { weapon: 1 }, mats: { iron: 4 } });
    expect(g.save.gold).toBe(50);
    expect(g.run!.hp).toBe(heroStats(c).maxHp);
    // Not another class's form, another piece's, or one that does not exist.
    for (const [piece, form] of [['weapon', 'grimoire'], ['weapon', 'shield'], ['offhand', 'axe'], ['armor', 'nothing']] as const) {
      expect(formProblem(g, piece, form)).toMatch(/not a form/);
      expect(setForm(g, piece, form)).toBe(false);
    }
    expect(c.form).toEqual({ weapon: 'axe', offhand: 'shield', armor: 'mail' });
  });

  it('takes each form\'s cost as a share of one stat off the whole total, never more than the cap', () => {
    const share = (id: string) => FORMS[id].cost?.share ?? 0;
    const g = atGate('knight', 7);
    strengthen(g);
    const c = hero(g);
    c.ranks = { facing: 5, padding: 5 };
    // The Duelist's Blade costs health and the Tower Shield speed; the Plate Harness is the plain form and costs nothing.
    expect(FORMS.mail.cost).toBeUndefined();
    expect(gearTotals(c).cost).toEqual({ health: share('sword'), armor: 0, power: 0, speed: share('shield') });
    const sword = heroStats(c);
    setForm(g, 'weapon', 'axe');
    const axe = heroStats(c);
    // The Greataxe costs armor instead, gear's armor included, and gives the health back.
    expect(gearTotals(c).cost).toMatchObject({ health: 0, armor: share('axe') });
    expect(axe.armor).toBe(Math.round(sword.armor * (1 - share('axe'))));
    expect(axe.maxHp).toBeCloseTo(sword.maxHp / (1 - share('sword')), -1);
    expect(axe.speed).toBe(sword.speed);
    // Two forms that both cost speed: the shares add up.
    setForm(g, 'weapon', 'mace');
    expect(gearTotals(c).cost.speed).toBeCloseTo(share('mace') + share('shield'));
    expect(gearTotals(c).cost.speed).toBeLessThan(MAX_COST);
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
    expect(k.run!.log.some((l) => l.text === `${e.name} drops ${ELITE_COMMONS} ${MAT_NAME[common]}.`)).toBe(true);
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
    expect(longest).toBeLessThan(DROP_RARE);
    const plain = c.mats.lantern / kills;
    expect(plain).toBeGreaterThan(DROP_BOTTOM / DROP_RARE);
    expect(plain).toBeLessThan(2.5 / DROP_RARE);
    // The kill the pity is due always drops it.
    c.dry.wraith = DROP_RARE - 1;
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

  it('finds only gold in a chest', () => {
    const g = atGate('knight', 5);
    const c = hero(g);
    c.level = 40;
    c.points = { health: 13, armor: 8, power: 13, speed: 5 };
    beginClimb(g);
    runUntil(g, (x) => x.run!.phase === 'loot' || x.run!.phase === 'gate');
    expect(g.run!.phase).toBe('loot');
    const before = { gold: g.save.gold, mats: JSON.stringify(c.mats), found: JSON.stringify(g.run!.mats) };
    runUntil(g, (x) => x.run!.phase !== 'loot', 30);
    expect(g.save.gold).toBeGreaterThan(before.gold);
    expect(JSON.stringify(c.mats)).toBe(before.mats);
    expect(JSON.stringify(g.run!.mats)).toBe(before.found);
    expect(g.run!.log.some((l) => /^The chest holds \d+ gold\.$/.test(l.text))).toBe(true);
  });
});

describe('what forms do', () => {
  /** A level 5 knight with these forms, each at full strength unless `sig` says otherwise. */
  function shaped(form: Partial<Record<Piece, string>>, sig = maxSig()): Game {
    const g = atGate('knight', 7);
    strengthen(g);
    const c = hero(g);
    for (const piece of PIECES) {
      if (form[piece]) expect(setForm(g, piece, form[piece]!)).toBe(true);
      c.sig[piece] = sig;
    }
    return g;
  }

  it('adds each form\'s effect to the climber: a part of it at first, all of it at full strength', () => {
    const plain = heroStats(hero(shaped({})));
    // The knight's first forms: crits and thrown-back blocks, and a Plate Harness that does nothing more.
    expect(plain.fx).toMatchObject({ critDamage: FORMS.sword.effect!.value, reflect: FORMS.shield.effect!.value, cleaveFaster: 0, avoid: 0, fury: 0, leech: 0 });
    expect(cleaveEvery(plain)).toBe(4);
    const s = heroStats(hero(shaped({ weapon: 'axe', offhand: 'buckler', armor: 'harness' })));
    expect(s.fx.cleaveFaster).toBe(1);
    expect(s.fx.avoid).toBeCloseTo(0.12);
    expect(s.fx.fury).toBeCloseTo(FORMS.harness.effect!.value);
    expect(s.fx.critDamage).toBe(0);
    expect(cleaveEvery(s)).toBe(3);
    const early = heroStats(hero(shaped({ weapon: 'axe', offhand: 'buckler', armor: 'harness' }, 0)));
    expect(early.fx.cleaveFaster).toBeCloseTo(FORM_START);
    expect(early.fx.avoid).toBeCloseTo(0.12 * FORM_START);
    expect(cleaveEvery(early)).toBeCloseTo(4 - FORM_START);
    expect(skillText(hero(shaped({ weapon: 'axe' }, 0)), 'cleave')).toContain(`One hit in ${4 - FORM_START}`);
    expect(skillText(hero(shaped({ weapon: 'axe' })), 'cleave')).toContain('Every 3rd hit');
  });

  it('brings Cleave round a part of a hit sooner on average, never early', () => {
    const g = shaped({ weapon: 'axe' }, 0);
    const c = hero(g);
    // Sturdy for the first tower, and not so strong that its fights are over in a swing or two.
    c.level = 10;
    c.points = { health: 20, armor: 10, power: 4, speed: 5 };
    c.skills = ['cleave'];
    const every = cleaveEvery(heroStats(c));
    expect(every).toBeCloseTo(3.7);
    beginClimb(g);
    const swings: string[] = [];
    let last = 0;
    for (let t = 0; t < 400 && g.run!.phase !== 'gate'; t += 0.05) {
      step(g, 0.05);
      for (const act of g.run!.acts) if (act.id > last && (act.kind === 'attack' || act.kind === 'cleave')) swings.push(act.kind);
      last = Math.max(last, ...g.run!.acts.map((a) => a.id));
    }
    expect(swings.length).toBeGreaterThan(150);
    const cleaves = swings.filter((k) => k === 'cleave').length;
    // One swing in 3.7 over the whole climb, give or take the one in the making: the count carries from fight to fight.
    expect(Math.abs(cleaves - swings.length / every)).toBeLessThanOrEqual(1);
    // Three or four hits apart, never fewer.
    const at = swings.flatMap((k, i) => (k === 'cleave' ? [i] : []));
    for (let i = 1; i < at.length; i++) expect([3, 4]).toContain(at[i] - at[i - 1]);
    expect(at[0]).toBe(3);
  });

  it('turns armor into power with the mace, and more armor into more power', () => {
    const light = shaped({ weapon: 'mace' });
    const heavy = shaped({ weapon: 'mace' });
    hero(heavy).ranks = { facing: 5 };
    const a = heroStats(hero(light));
    const b = heroStats(hero(heavy));
    expect(b.armor).toBeGreaterThan(a.armor);
    expect(b.power - a.power).toBeCloseTo((b.armor - a.armor) * FORMS.mace.effect!.value, 0);
    // With another weapon the armor adds no power.
    const sword = shaped({});
    const before = heroStats(hero(sword)).power;
    hero(sword).ranks = { facing: 5 };
    expect(heroStats(hero(sword)).power).toBe(before);
  });

  it('shortens skill cooldowns with the orb', () => {
    const g = atGate('spellwright');
    const c = hero(g);
    c.sig.offhand = maxSig();
    const before = skillCooldown(heroStats(c), 'ember');
    expect(setForm(g, 'offhand', 'orb')).toBe(true);
    expect(skillCooldown(heroStats(c), 'ember')).toBeCloseTo(before * (1 - FORMS.orb.effect!.value));
  });

  it('throws blocked damage back with the tower shield, and not with the buckler', () => {
    const thrown = (offhand: string) => {
      const g = shaped({ offhand });
      beginClimb(g);
      runUntil(g, (x) => x.run!.phase === 'fight' && !!x.run!.enemy);
      const e = g.run!.enemy!;
      // Stop the climber hitting, so anything the enemy loses came back off the shield.
      g.run!.swing = -1e9;
      g.run!.cds = { bash: 1e9 };
      const before = e.hp;
      runUntil(g, (x) => x.run!.heroHurtSeq > 0 || x.run!.enemy !== e, 30);
      expect(g.run!.heroHurtSeq).toBeGreaterThan(0);
      return before - e.hp;
    };
    expect(thrown('shield')).toBeGreaterThan(0);
    expect(thrown('horn')).toBe(0);
  });

  it('opens every fight behind a ward with the ward codex', () => {
    const g = atGate('spellwright', 7);
    strengthen(g);
    const c = hero(g);
    expect(c.form.offhand).toBe('codex');
    c.sig.offhand = SIG_STEPS;
    beginClimb(g);
    runUntil(g, (x) => x.run!.phase === 'fight');
    expect(g.run!.ward).toBe(Math.round(heroStats(c).maxHp * FORMS.codex.effect!.value * formStrength(SIG_STEPS)));
    expect(g.run!.ward).toBeGreaterThan(0);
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
      // Past the late knee the towers were tuned without the ease.
      if (floorDepth(tower, n) > LATE_KNEE) {
        expect(enemySteps(tower, n)).toBe(depthSteps(floorDepth(tower, n)));
        continue;
      }
      const plain = (f: number) => depthSteps(floorDepth(tower, f + 1)) - depthSteps(floorDepth(tower, f));
      const grow = (f: number) => enemySteps(tower, f + 1) - enemySteps(tower, f);
      // Below the top floors, enemies grow by depth as usual; over them, by TOP_EASE of that, but still up.
      expect(enemySteps(tower, n - TOP_EASE_FLOORS)).toBe(depthSteps(floorDepth(tower, n - TOP_EASE_FLOORS)));
      expect(grow(n - 1)).toBeCloseTo(TOP_EASE * plain(n - 1), 9);
      expect(grow(n - 1)).toBeGreaterThan(0);
      // The next tower starts from its depth as if this one had not eased.
      const next = TOWERS[TOWER_ORDER[TOWER_ORDER.indexOf(id) + 1]];
      if (next) expect(enemySteps(next, 1)).toBe(depthSteps(floorDepth(next, 1)));
    }
  });

  it('weigh the usual hit against armor the same up to the second tower, and more after it', () => {
    expect(hitSize(1)).toBe(HIT_SIZE);
    expect(hitSize(LATE_KNEE)).toBe(HIT_SIZE);
    expect(hitSize(LATE_KNEE + 10)).toBeGreaterThan(HIT_SIZE * 1.5);
  });

  it('open the towers in order, each overlapping the top of the one before', () => {
    for (let i = 1; i < TOWER_ORDER.length; i++) {
      const tower = TOWERS[TOWER_ORDER[i]];
      const before = TOWERS[TOWER_ORDER[i - 1]];
      expect(tower.requires).toBe(before.id);
      expect(floorDepth(tower, 1)).toBeGreaterThan(floorDepth(before, 1));
      expect(floorDepth(tower, 1)).toBeLessThanOrEqual(floorDepth(before, before.floors.length));
    }
  });

  it('keep elites at full weight in the first tower and lighten them deeper down', () => {
    for (let d = 1; d <= ELITE_HP_FADE_FROM; d++) expect(eliteHp(d)).toBe(ELITE_HP);
    expect(eliteHp(floorDepth(CROOKED_SPIRE, CROOKED_SPIRE.floors.length))).toBe(ELITE_HP);
    expect(eliteHp(floorDepth(TWIN_FANGS, 11))).toBeLessThan(ELITE_HP);
    expect(eliteHp(floorDepth(TWIN_FANGS, 11))).toBeGreaterThan(ELITE_HP_MIN);
    // Past the late knee elites are back to full weight: later towers keep the elites they were tuned with.
    expect(eliteHp(LATE_KNEE + 1)).toBe(ELITE_HP);
  });

  it('keep the second tower shut until the first is cleared', () => {
    const g = atGate();
    expect(towerOpen(g, 'crooked')).toBe(true);
    expect(towerOpen(g, 'fangs')).toBe(false);
    expect(enterTower(g, 'fangs')).toBe(false);
    expect(g.run!.towerId).toBe('crooked');

    g.save.towers.crooked.cleared = true;
    expect(enterTower(g, 'fangs')).toBe(true);
    expect(g.run!.towerId).toBe('fangs');
    expect(g.save.towerId).toBe('fangs');
    expect(g.run!.phase).toBe('gate');
  });

  it('end a climb in progress as a retreat when the climber moves to another tower', () => {
    const g = atGate();
    g.save.towers.crooked.cleared = true;
    strengthen(g);
    beginClimb(g);
    runUntil(g, (x) => x.run!.floor >= 1 && x.run!.phase === 'fight');
    const gold = g.save.gold;
    expect(enterTower(g, 'fangs')).toBe(true);
    expect(g.save.gold).toBe(gold + climbReward(CROOKED_SPIRE, 2, 'retreated'));
    expect(g.run!.result).toBeNull();
  });

  it('have open bridges in the second tower that are crossed without a fight', () => {
    const g = atGate();
    g.save.towers.crooked.cleared = true;
    enterTower(g, 'fangs');
    const c = hero(g);
    c.level = 80;
    c.points = { health: 19, armor: 10, power: 29, speed: 0 };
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
    g.save.towers.crooked.cleared = true;
    enterTower(g, 'fangs');
    const c = hero(g);
    c.level = 16;
    c.points = { health: 4, armor: 6, power: 2, speed: 0 };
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
    g.save.towers.crooked.cleared = true;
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
  function movesOf(classId: 'knight' | 'spellwright', skills: string[]): Set<string> {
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
    function blowsPerRaise(perArmor: number): number {
      applyTuning({ 'skillnum.bulwarkArmor': perArmor });
      try {
        const g = climbing('knight');
        strengthen(g);
        hero(g).points = { health: 1, armor: 3, power: 0, speed: 0 };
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
    expect(blowsPerRaise(0)).toBeLessThanOrEqual(1);
    // A quarter of the dial is added (`skillLean`): 1.5 blows a raise at 2, every other raise holding a second, and 2 at 4.
    expect(blowsPerRaise(2)).toBeGreaterThan(1.2);
    expect(blowsPerRaise(4)).toBeGreaterThan(blowsPerRaise(2));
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
  const record = (n: number, towerId = 'crooked', classId: 'knight' | 'spellwright' = 'knight'): ClimbRecord => ({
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

  it('starts empty in an older save, and drops records it cannot read', () => {
    const g = atGate();
    const old = JSON.parse(JSON.stringify(g.save));
    old.version = 6;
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

describe('old saves', () => {
  it('are upgraded in place', () => {
    const g = atGate();
    const old = JSON.parse(JSON.stringify(g.save));
    old.version = 1;
    delete old.autoClimb;
    delete old.shop;
    delete old.orders;
    old.chars.knight.equipment = { weapon: { id: 5, base: 'axe', rarity: 'common', level: 1 } };
    old.collection = [{ id: 5, base: 'axe', rarity: 'common', tier: 1 }];
    old.nextItemId = 905;
    old.pity = {};
    old.backpack = [
      { id: 900, base: 'band', rarity: 'rare', level: 8 },
      { id: 901, base: 'mail', rarity: 'epic', level: 17, affixes: [] },
      { id: 902, base: 'gone', rarity: 'common', level: 2 },
      { id: 903, base: 'sword', rarity: 'rare', tier: 1, plus: 3, affixes: [{ stat: 'crit', roll: 1 }] },
      { id: 904, base: 'band', rarity: 'common', tier: 1, plus: 5, affixes: [] },
    ];
    const save = migrateSave(old)!;
    expect(save.version).toBe(SAVE_VERSION);
    // Found items are gone, worn or not: gear is the class's three pieces now, in the form of what was worn.
    for (const key of ['backpack', 'collection', 'nextItemId', 'pity']) expect(key in save).toBe(false);
    const c = save.chars.knight;
    expect('equipment' in c).toBe(false);
    expect(c.form).toEqual({ weapon: 'axe', offhand: 'shield', armor: 'mail' });
    // A climber who had not started gets nothing for it.
    expect(c).toMatchObject({ ranks: {}, mats: {}, dry: {}, sig: { weapon: 0, offhand: 0, armor: 0 }, reforged: { weapon: 0, offhand: 0, armor: 0 } });
    expect(save.autoClimb).toBe(true);
    expect('shop' in save).toBe(false);
    expect('orders' in save).toBe(false);
    delete (old as { towerId?: string }).towerId;
    delete old.towers.fangs;
    const again = migrateSave(old)!;
    expect(again.towerId).toBe('crooked');
    expect(again.towers.fangs).toEqual({ best: 0, cleared: false, lastDeath: null });
    expect(migrateSave({ version: 99 })).toBeNull();
    expect(migrateSave(null)).toBeNull();
  });

  it('turn found items into gear: the forms of what was worn, raised as far as the towers climbed', () => {
    const g = atGate();
    const old = JSON.parse(JSON.stringify(g.save));
    old.version = 8;
    old.collection = [{ id: 1, base: 'axe', rarity: 'epic', tier: 2 }];
    old.nextItemId = 9;
    old.pity = { crooked: 3 };
    for (const c of [old.chars.knight, old.chars.spellwright]) {
      for (const key of ['form', 'ranks', 'sig', 'reforged', 'mats', 'dry']) delete c[key];
    }
    // A knight in the second tower, wearing a Greataxe, a Buckler, a ring that no piece is, and a book it could never wear.
    Object.assign(old.chars.knight, {
      level: 20,
      equipment: { weapon: { id: 1, base: 'axe', rarity: 'epic', tier: 2 }, offhand: { id: 2, base: 'buckler', rarity: 'rare', tier: 1 }, trinket: { id: 3, base: 'band', rarity: 'rare', tier: 1 }, armor: { id: 4, base: 'robe', rarity: 'rare', tier: 1 } },
    });
    old.chars.spellwright.equipment = { weapon: { id: 5, base: 'folio', rarity: 'common', tier: 1 } };
    old.towers.crooked = { best: CROOKED_SPIRE.floors.length, cleared: true, lastDeath: null };
    const beaten = Math.ceil(TWIN_FANGS.floors.length / 2);
    old.towers.fangs = { best: beaten, cleared: false, lastDeath: null };
    const save = migrateSave(old)!;
    const c = save.chars.knight;
    expect(c.form).toEqual({ weapon: 'axe', offhand: 'buckler', armor: 'mail' });
    // Every rank of the cleared tower's band, and a share of the next for the floors beaten there.
    const rank = BAND_RANKS + Math.floor((BAND_RANKS * beaten) / TWIN_FANGS.floors.length);
    expect(rank).toBeGreaterThan(BAND_RANKS);
    expect(rank).toBeLessThan(BAND_RANKS * 2);
    expect(c.ranks).toEqual(Object.fromEntries(GEAR_LINES.knight.map((l) => [l.id, rank])));
    expect(c.sig).toEqual({ weapon: SIG_STEPS, offhand: SIG_STEPS, armor: SIG_STEPS });
    expect(c.reforged).toEqual({ weapon: 1, offhand: 1, armor: 1 });
    expect(c.mats).toEqual({});
    expect('equipment' in c).toBe(false);
    // The other class never climbed: it takes the form of what it wore and nothing else.
    expect(save.chars.spellwright).toMatchObject({ form: { weapon: 'folio', offhand: 'codex', armor: 'robe' }, ranks: {}, sig: { weapon: 0 }, reforged: { weapon: 0 } });
    for (const key of ['collection', 'nextItemId', 'pity']) expect(key in save).toBe(false);
    // Once upgraded, nothing changes on the next load.
    expect(migrateSave(JSON.parse(JSON.stringify(save)))).toEqual(save);
  });

  it('mend gear a save holds wrongly', () => {
    const g = atGate();
    const raw = JSON.parse(JSON.stringify(g.save));
    Object.assign(raw.chars.knight, {
      form: { weapon: 'grimoire', offhand: 'axe' },
      ranks: { edge: 1e6, ink: 4, point: -2, facing: 'many' },
      sig: { weapon: 99 },
      reforged: { armor: 99 },
      mats: { iron: 12, nothing: 5, hide: -1 },
    });
    delete raw.chars.knight.dry;
    const c = migrateSave(raw)!.chars.knight;
    expect(c.form).toEqual({ weapon: 'sword', offhand: 'shield', armor: 'mail' });
    expect(c.ranks.edge).toBe(maxRank());
    expect(c.ranks.ink).toBeUndefined();
    expect(c.ranks.point ?? 0).toBe(0);
    expect(c.ranks.facing ?? 0).toBe(0);
    expect(c.sig).toEqual({ weapon: maxSig(), offhand: 0, armor: 0 });
    expect(c.reforged).toEqual({ weapon: 0, offhand: 0, armor: TOWER_ORDER.length });
    expect(c.mats).toEqual({ iron: 12 });
    expect(c.dry).toEqual({});
  });

  /** XP from one level to the next in versions 5 to 9. */
  const midXp = (level: number) => (level === 1 ? 100 : Math.round(260 * Math.pow(level, 1.7)));
  /** The level the new curve gives for all the XP a climber ever earned, and what is left over. */
  const bought = (total: number) => {
    let level = 1;
    let xp = total;
    while (level < LEVEL_CAP && xp >= xpToNext(level)) xp -= xpToNext(level++);
    return { level, xp };
  };
  /** The points are the old ones in the same proportions, fitted to the new budget. */
  const expectShape = (points: Record<string, number>, old: Record<string, number>, budget: number) => {
    const oldSpent = STAT_IDS.reduce((n, s) => n + old[s], 0);
    expect(STAT_IDS.reduce((n, s) => n + points[s], 0)).toBeLessThanOrEqual(budget);
    for (const s of STAT_IDS) expect(Math.abs(points[s] - (old[s] / oldSpent) * budget), s).toBeLessThan(1);
  };

  it('level a climber again on the slower curve, keeping the shape of the build', () => {
    const g = atGate();
    const old = JSON.parse(JSON.stringify(g.save));
    old.version = 4;
    // Level 27 on the old curve, 104 points: 40 health, 20 armor, 32 power, 8 speed, 4 unspent.
    const points = { health: 40, armor: 20, power: 32, speed: 8 };
    Object.assign(old.chars.knight, {
      level: 27,
      xp: 500,
      treeXp: 1234,
      points: { ...points },
      skills: ['cleave', 'bash', 'ironwill', 'secondwind', 'rend'],
      tree: { honed: 3, rend: 1, ironhide: 3, laststand: 1, warcry: 1 },
    });
    const c = migrateSave(old)!.chars.knight;
    // Every XP earned on the first curve is kept: it buys what it can on today's, and the rest is banked.
    let earned = 500;
    for (let l = 1; l < 27; l++) earned += Math.round(30 * Math.pow(l, 1.62));
    expect({ level: c.level, xp: c.xp }).toEqual(bought(earned));
    expect(c.level).toBeGreaterThan(1);
    expect(c.level).toBeLessThan(27);
    expect(c.xp).toBeLessThan(xpToNext(c.level));
    expect(xpEarned(c.level, c.xp)).toBe(earned);
    const spent = STAT_IDS.reduce((n, s) => n + c.points[s], 0);
    expect(spent).toBeLessThanOrEqual((c.level - 1) * POINTS_PER_LEVEL);
    expect(unspentPoints(c)).toBe(0);
    expectShape(c.points, points, (c.level - 1) * POINTS_PER_LEVEL);
    // The old skill tree is gone; what was in use stays where its row is open at the new level.
    expect('tree' in c).toBe(false);
    expect('treeXp' in c).toBe(false);
    expect(skillLevel('secondwind')).toBeLessThanOrEqual(c.level);
    expect(skillLevel('rend')).toBeGreaterThan(c.level);
    expect(c.skills).toEqual(['cleave', 'bash', 'ironwill', 'secondwind']);
    // Once upgraded, nothing changes on the next load.
    expect(migrateSave(JSON.parse(JSON.stringify(migrateSave(old))))!.chars.knight).toEqual(c);
  });

  it('fit three points a level into one, three times the size', () => {
    const g = atGate();
    const old = JSON.parse(JSON.stringify(g.save));
    old.version = 5;
    const points = { health: 12, armor: 6, power: 9, speed: 2 };
    Object.assign(old.chars.knight, { level: 11, points: { ...points } });
    const c = migrateSave(old)!.chars.knight;
    // Level 11 then is fewer levels now (version 10), and the points follow the level, in the same proportions.
    let earned = 0;
    for (let l = 1; l < 11; l++) earned += midXp(l);
    expect({ level: c.level, xp: c.xp }).toEqual(bought(earned));
    expect(unspentPoints(c)).toBeGreaterThanOrEqual(0);
    expect(unspentPoints(c)).toBeLessThanOrEqual(1);
    expectShape(c.points, points, (c.level - 1) * POINTS_PER_LEVEL);
  });

  it('buy the levels a climber earned on the old curve, keep the rest banked, and shrink the points to fit', () => {
    const g = atGate();
    const old = JSON.parse(JSON.stringify(g.save));
    old.version = 9;
    // Level 60 on the curve of versions 5 to 9, every point spent: late in the fourth tower.
    const points = { health: 20, armor: 9, power: 20, speed: 10 };
    Object.assign(old.chars.knight, { level: 60, xp: 12345, points: { ...points } });
    let earned = 12345;
    for (let l = 1; l < 60; l++) earned += midXp(l);
    const save = migrateSave(old)!;
    expect(save.version).toBe(SAVE_VERSION);
    const c = save.chars.knight;
    expect({ level: c.level, xp: c.xp }).toEqual(bought(earned));
    // Far fewer levels, none of the experience lost.
    expect(c.level).toBeGreaterThan(10);
    expect(c.level).toBeLessThan(LEVEL_CAP);
    expect(c.xp).toBeLessThan(xpToNext(c.level));
    expect(xpEarned(c.level, c.xp)).toBe(earned);
    expect(unspentPoints(c)).toBe(0);
    expectShape(c.points, points, (c.level - 1) * POINTS_PER_LEVEL);
    // The other climber never played: still a new one.
    expect(save.chars.spellwright.level).toBe(1);
    expect(save.chars.spellwright.xp).toBe(0);
    // Nothing more changes on the next load.
    expect(migrateSave(JSON.parse(JSON.stringify(save)))).toEqual(save);

    // More experience than every level costs: the climber stops at the cap and keeps the rest.
    const far = JSON.parse(JSON.stringify(g.save));
    far.version = 9;
    Object.assign(far.chars.knight, { level: 400, xp: 0, points: { health: 399, armor: 0, power: 0, speed: 0 } });
    let all = 0;
    for (let l = 1; l < 400; l++) all += midXp(l);
    const top = migrateSave(far)!.chars.knight;
    expect(top.level).toBe(LEVEL_CAP);
    expect(top.xp).toBe(bought(all).xp);
    expect(top.xp).toBeGreaterThan(0);
    expect(xpEarned(top.level, top.xp)).toBe(all);
    expect(top.points).toEqual({ health: (LEVEL_CAP - 1) * POINTS_PER_LEVEL, armor: 0, power: 0, speed: 0 });
  });

  it('come through a save and load unchanged once upgraded', () => {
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
  /** A level 3 knight at the gate, with a plan of two points, two skills and the forms it has. */
  function planning(): { g: Game; build: Build } {
    const g = atGate();
    const c = hero(g);
    c.level = 3;
    c.ranks = { edge: 2 };
    c.sig.weapon = 1;
    g.save.gold = 10_000;
    return { g, build: { points: { health: 1, armor: 0, power: 1, speed: 0 }, skills: ['cleave', 'bash'], form: { ...c.form } } };
  }

  it('sets points, skills and the forms of the gear, which keeps what was bought for it', () => {
    const { g, build } = planning();
    const c = hero(g);
    build.form.weapon = 'axe';
    build.form.armor = 'pilgrim';
    expect(buildProblem(g, build)).toBeNull();
    expect(applyBuild(g, build)).toBe(true);
    expect(c.points).toEqual({ health: 1, armor: 0, power: 1, speed: 0 });
    expect(c.skills).toEqual(['cleave', 'bash']);
    expect(c.form).toEqual({ weapon: 'axe', offhand: 'shield', armor: 'pilgrim' });
    // The plan's forms are copied, not shared.
    expect(c.form).not.toBe(build.form);
    expect(c.ranks).toEqual({ edge: 2 });
    expect(c.sig.weapon).toBe(1);
    expect(g.save.gold).toBe(10_000);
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
    refuse({ ...build, points: { ...build.points, power: 80 } }, /more stat points/);
    refuse({ ...build, skills: ['cleave', 'bash', 'warcry'] }, /same row/);
    refuse({ ...build, skills: ['bulwark'] }, /not open/);
    refuse({ ...build, skills: ['ember'] }, /not open/);
    refuse({ ...build, form: { ...build.form, weapon: 'grimoire' } }, /not a form/);
    refuse({ ...build, form: { ...build.form, offhand: 'axe' } }, /not a form/);
    refuse({ ...build, form: { ...build.form, armor: 'gone' } }, /not a form/);
  });

  it('can still move points and change forms during a climb', () => {
    const { g, build } = planning();
    beginClimb(g);
    build.form.weapon = 'axe';
    expect(applyBuild(g, build)).toBe(true);
    expect(hero(g).form.weapon).toBe('axe');
    expect(g.run!.hp).toBeLessThanOrEqual(heroStats(hero(g)).maxHp);
  });
});

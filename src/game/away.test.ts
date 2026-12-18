import { describe, expect, it } from 'vitest';
import { payAbsence } from './absence';
import { SUMMITS, STAGES, AWAY_CAP_HOURS, AWAY_FULL_HOURS, AWAY_GRACE_MINUTES, AWAY_SHARE, AWAY_TOWER_HOURS, SET_ONE_ORDER, GEAR_LINES, SET_TWO_ORDER, SUMMIT, TOWERS } from './data';
import { PIECES } from './types';
import { alchemyOf, idleAtGate, retreat, attemptFinal, awayWindow, beginClimb, chooseClass, earnRate, earningSeconds, enterTower, hero, newGame, noteReached, rareDraws, rareEvery, rateAfter, step } from './sim';
import { placeAt, simulate } from './forecast';
import type { ClassId, Game } from './types';
import { applyTuning, resetTuning } from './tuning';

function fresh(classId: ClassId = 'knight', seed = 11): Game {
  const g = newGame(seed);
  chooseClass(g, classId);
  enterTower(g);
  hero(g).level = 5;
  return g;
}

/** Auto-climb for `seconds` of game time; returns what was earned and how far it got. */
function play(g: Game, seconds: number) {
  const c = hero(g);
  const before = { xp: c.xp, gold: hero(g).gold, mats: Object.values(c.mats).reduce((a, b) => a + b, 0), runs: g.save.runCount };
  for (let t = 0; t < seconds; t += 0.05) {
    if (g.run!.phase === 'gate') beginClimb(g);
    step(g, 0.05);
  }
  return {
    xp: c.xp - before.xp,
    gold: hero(g).gold - before.gold,
    mats: Object.values(c.mats).reduce((a, b) => a + b, 0) - before.mats,
    runs: g.save.runCount - before.runs,
  };
}

describe('time away (docs/specs/idle.md)', () => {
  it('earns as play does through the grace, then a share for the full window, then falls evenly to nothing at the cap', () => {
    const c = fresh().save;
    const h = 3600;
    expect(AWAY_SHARE).toBeGreaterThan(0);
    expect(AWAY_SHARE).toBeLessThan(1);
    expect(rateAfter(c, 0)).toBe(1);
    expect(rateAfter(c, AWAY_GRACE_MINUTES * 60)).toBe(1);
    expect(rateAfter(c, AWAY_GRACE_MINUTES * 60 + 1)).toBe(AWAY_SHARE);
    expect(rateAfter(c, AWAY_FULL_HOURS * h)).toBe(AWAY_SHARE);
    expect(rateAfter(c, ((AWAY_FULL_HOURS + AWAY_CAP_HOURS) / 2) * h)).toBeCloseTo(AWAY_SHARE / 2);
    expect(rateAfter(c, AWAY_CAP_HOURS * h)).toBe(0);
    expect(rateAfter(c, 100 * h)).toBe(0);
  });

  it('reads as present when the loop has not set it, as in forecasts and the bot', () => {
    const g = fresh();
    expect(earnRate(g)).toBe(1);
    g.away = AWAY_CAP_HOURS * 3600;
    expect(earnRate(g)).toBe(0);
  });

  it('changes nothing inside the grace: the same climbs, step for step', () => {
    const a = fresh();
    const b = fresh();
    b.away = AWAY_GRACE_MINUTES * 60 - 1;
    play(a, 1200);
    play(b, 1200);
    expect(b.save).toEqual(a.save);
  });

  it('past the cap the climber keeps climbing and brings nothing', () => {
    const present = play(fresh(), 1200);
    const g = fresh();
    g.away = AWAY_CAP_HOURS * 3600 + 1;
    const away = play(g, 1200);
    expect(present.xp).toBeGreaterThan(0);
    expect(present.mats).toBeGreaterThan(0);
    expect(away).toMatchObject({ xp: 0, gold: 0, mats: 0 });
    expect(away.runs).toBeGreaterThan(1);
  });

  it('inside the full window, past the grace, brings about the share', () => {
    const present = play(fresh(), 1800);
    const g = fresh();
    g.away = AWAY_FULL_HOURS * 3600 - 1;
    const part = play(g, 1800);
    for (const k of ['xp', 'gold', 'mats'] as const) {
      expect(part[k]).toBeGreaterThan(present[k] * AWAY_SHARE * 0.6);
      expect(part[k]).toBeLessThan(present[k] * AWAY_SHARE * 1.4);
    }
  });
});

describe('time the game did not play (docs/specs/idle.md)', () => {
  const h = 3600;

  it('counts the seconds of full earnings in a stretch away', () => {
    const save = fresh().save;
    const full = AWAY_FULL_HOURS * h;
    const cap = AWAY_CAP_HOURS * h;
    const grace = AWAY_GRACE_MINUTES * 60;
    expect(earningSeconds(save, 0, grace)).toBe(grace);
    // Past the grace a second is worth the share.
    expect(earningSeconds(save, 0, full)).toBeCloseTo(grace + AWAY_SHARE * (full - grace));
    // The fading part is worth half its length, at the share.
    const whole = grace + AWAY_SHARE * (full - grace + (cap - full) / 2);
    expect(earningSeconds(save, 0, cap)).toBeCloseTo(whole);
    expect(earningSeconds(save, 0, 100 * h)).toBeCloseTo(whole);
    expect(earningSeconds(save, cap, 100 * h)).toBe(0);
    // In pieces it adds up to the whole.
    expect(earningSeconds(save, 0, 1.5 * h) + earningSeconds(save, 1.5 * h, 2.7 * h) + earningSeconds(save, 2.7 * h, 9 * h)).toBeCloseTo(earningSeconds(save, 0, 9 * h));
  });

  it.each([0, 900])('keeps already earned rewards after the cap with overlapping potions (from %s)', (from) => {
    const g = fresh();
    g.save.runCount = 1;
    const c = hero(g);
    c.level = 15;
    noteReached(g, c.towerId, 1, true);
    alchemyOf(c).active = { sage: h, gilt: 2 * h };
    const short = payAbsence(structuredClone(g), from, from + 7 * h)!;
    const long = payAbsence(structuredClone(g), from, from + 7 * 24 * h)!;
    expect(long.earning).toBe(short.earning);
    expect(long.xp).toBe(short.xp);
    expect(long.gold).toBe(short.gold);
    expect(long.climbs).toBeGreaterThan(short.climbs);
  }, 20000);

  it('lengthens the window an hour for each tower cleared', () => {
    const save = fresh().save;
    const before = awayWindow(save);
    save.chars[save.classId!].towers[SET_ONE_ORDER[0]].cleared = true;
    save.chars[save.classId!].towers[SET_ONE_ORDER[1]].cleared = true;
    const after = awayWindow(save);
    expect(after.full - before.full).toBe(2 * AWAY_TOWER_HOURS * h);
    expect(after.cap - before.cap).toBe(2 * AWAY_TOWER_HOURS * h);
    expect(rateAfter(save, before.cap)).toBe(AWAY_SHARE);
  });

  it('waits for the first climb of each character separately', () => {
    const g = fresh();
    beginClimb(g);
    retreat(g);
    chooseClass(g, 'spellwright');
    enterTower(g);
    expect(idleAtGate(g)).toBe(true);
    const before = structuredClone(hero(g));
    expect(payAbsence(g, 0, h)).toBeNull();
    expect(hero(g)).toEqual(before);
    expect(idleAtGate(g)).toBe(true);
    beginClimb(g);
    retreat(g);
    expect(payAbsence(g, 0, h)?.climbs).toBeGreaterThan(0);
  });

  it('pays an absence about what the same time away with the game open earns, and no more past the cap', () => {
    const open = fresh();
    const closed = fresh();
    // A climber that has never set out is paid nothing.
    expect(payAbsence(closed, 0, h)).toBeNull();
    closed.save.runCount = 1;
    noteReached(closed, SET_ONE_ORDER[0], 1);
    // An hour with the game running and the player there, at the full rate.
    open.away = 1;
    const played = play(open, h);
    // The same hour away is paid the grace in full and the rest at the share.
    const got = payAbsence(closed, 0, h)!;
    expect(got.earning).toBeCloseTo(AWAY_GRACE_MINUTES * 60 + AWAY_SHARE * (h - AWAY_GRACE_MINUTES * 60));
    const paid = { ...got, xp: got.xp * (h / got.earning), gold: got.gold * (h / got.earning) };
    expect(paid.xp).toBeGreaterThan(played.xp * 0.6);
    expect(paid.xp).toBeLessThan(played.xp * 1.6);
    expect(paid.gold).toBeGreaterThan(played.gold * 0.6);
    expect(paid.gold).toBeLessThan(played.gold * 1.6);
    expect(paid.climbs).toBeGreaterThan(0);
    expect(hero(closed).xp).toBe(got.xp);
    expect(Object.values(hero(closed).mats).reduce((a, b) => a + b, 0)).toBe(Object.values(got.mats).reduce((a, b) => a + b, 0));
    // No climb is counted as played, but the floors its climbs reach are the climber's (below).
    expect(closed.save.runCount).toBe(1);
    // A day gone is worth the window and no more.
    const day = fresh();
    day.save.runCount = 1;
    noteReached(day, SET_ONE_ORDER[0], 1);
    const long = payAbsence(day, 0, 24 * h)!;
    expect(long.earning).toBeCloseTo(earningSeconds(day.save, 0, AWAY_CAP_HOURS * h));
    expect(long.xp).toBeLessThan(got.xp * (long.earning / got.earning) * 1.01 + 1);
    // Past the cap there is nothing, but the rift's places still rest.
    const late = fresh();
    late.save.runCount = 1;
    noteReached(late, SET_ONE_ORDER[0], 1);
    hero(late).rift.resting = [5000];
    const none = payAbsence(late, AWAY_CAP_HOURS * h, AWAY_CAP_HOURS * h + 6000)!;
    expect(none).toMatchObject({ xp: 0, gold: 0, mats: {} });
    expect(hero(late).rift.resting).toEqual([]);
  });

  it.each(SUMMITS)('farms the return tower during a suspended $id attempt', ({ id }) => {
    const g = fresh();
    for (const stage of STAGES) {
      if (stage === id) break;
      noteReached(g, stage, 1, true);
    }
    const home = hero(g).towerId;
    g.save.runCount = 1;
    expect(attemptFinal(g, id)).toBe(true);
    const attempt = structuredClone(hero(g).towers[id]);
    for (const phase of ['intro', 'fight'] as const) {
      g.run!.phase = phase;
      const pay = payAbsence(g, 0, h);
      expect(pay?.towerId).toBe(home);
      expect(hero(g).towers[id]).toEqual(attempt);
      expect(g.run).toMatchObject({ phase, towerId: id });
    }
  });

  it('credits the deepest of the first climbs the stretch holds, never more than the sample', () => {
    const g = fresh();
    noteReached(g, SET_ONE_ORDER[0], 1);
    g.save.runCount = 1;
    const sample = simulate(g.save, { towerId: SET_ONE_ORDER[0], climbs: 32, from: 1 });
    const paid = payAbsence(g, 0, 2 * h)!;
    const n = Math.min(paid.climbs, 32);
    const reach = Math.max(...sample.each!.slice(0, n).map((e) => e[1]));
    expect(hero(g).towers[SET_ONE_ORDER[0]].best).toBe(placeAt(SET_ONE_ORDER[0], reach).floor);
    expect(paid.reached).toBe(placeAt(SET_ONE_ORDER[0], reach).floor);
    // The climbs it was credited from, for the climb history (R2 ux T2).
    expect(paid.played.map((p) => p.depth)).toEqual(sample.each!.slice(0, n).map((e) => e[1]));
    expect(paid.towerId).toBe(SET_ONE_ORDER[0]);
    // A stretch too short for a climb reaches nothing.
    const short = fresh();
    short.save.runCount = 1;
    noteReached(short, SET_ONE_ORDER[0], 1);
    const none = payAbsence(short, 0, 5)!;
    expect(none.climbs).toBe(0);
    expect(none.reached).toBeUndefined();
    expect(none.played).toEqual([]);
    expect(hero(short).towers[SET_ONE_ORDER[0]].best).toBe(1);
  });

  it('clears a tower its climbs clear, as a live clear does, and the gate shows it', () => {
    const g = fresh();
    noteReached(g, SET_ONE_ORDER[0], 1);
    g.save.runCount = 1;
    hero(g).level = 40;
    const paid = payAbsence(g, 0, 3 * h)!;
    expect(paid.cleared).toBe(true);
    expect(hero(g).towers[SET_ONE_ORDER[0]].cleared).toBe(true);
    expect(g.save.cleared[SET_ONE_ORDER[0]]).toContain('knight');
    expect(hero(g).newClear).toBe(SET_ONE_ORDER[0]);
    // The climb underway counts it: its map flag moves, and its own clear will not be a second first (Blood Moon round 2, R11).
    expect(g.run!.beatenBefore).toBe(TOWERS[SET_ONE_ORDER[0]].floors.length);
    // Cleared already, nothing new to say.
    expect(payAbsence(g, 0, h)!.cleared).toBeUndefined();
  });

  it('clears and pays boss drops over a long stretch as an open tab would, not from the first few climbs', () => {
    // At about a one-in-seven clear, 41 climbs (about two hours) clear nearly always with the tab open
    // (playtest round 4: eight sample climbs left it uncleared 43% of the time and paid no boss drop).
    let clears = 0;
    let drops = 0;
    for (let k = 0; k < 10; k++) {
      const g = fresh('knight', 100 + k);
      // Level 15 with no gear: levels alone carry a climber less far since health and damage are small for real
      // (retune.md, T5: 13 after health, 15 after damage).
      hero(g).level = 15;
      noteReached(g, SET_ONE_ORDER[0], 1);
      g.save.runCount = 1 + 40 * k;
      const paid = payAbsence(g, 0, 2.1 * h)!;
      expect(paid.climbs).toBeGreaterThan(30);
      if (paid.cleared) clears++;
      drops += paid.mats.glyph ?? 0;
    }
    expect(clears).toBeGreaterThanOrEqual(9);
    expect(drops).toBeGreaterThanOrEqual(30);
    // Ten long absences played: two seconds alone, over the usual five on a busy test runner (it failed PR 31's check at 5.4).
  }, 30_000);

  it('never brings the boss’s drop home from a tower it does not clear', () => {
    // Playtest Blood Moon round 1: a Burnt Crown came home from a stretch that left the tower uncleared, as the
    // clear and the boss's kills were drawn apart. A boss kill is a clear.
    let drops = 0;
    for (let k = 0; k < 16; k++) {
      const g = fresh('knight', 300 + k);
      // Two levels more than before the fights' damage scale, for the same reason.
      hero(g).level = 11 + (k % 3);
      noteReached(g, SET_ONE_ORDER[0], 1);
      g.save.runCount = 1 + 40 * k;
      const paid = payAbsence(g, 0, (0.5 + (k % 4) * 0.5) * h)!;
      const n = paid.mats.glyph ?? 0;
      drops += n;
      if (n > 0) expect(hero(g).towers[SET_ONE_ORDER[0]].cleared).toBe(true);
    }
    expect(drops).toBeGreaterThan(0);
    // Sixteen absences played: two seconds alone, over the usual five on a busy test runner (it stopped a deploy).
  }, 30_000);

  it('brings a hunt’s trophies home, as a hunt left open would, and none when not hunting', () => {
    const hunter = (hunt: boolean) => {
      const g = fresh();
      for (const id of SET_ONE_ORDER) hero(g).towers[id].cleared = true;
      hero(g).level = 80;
      hero(g).points = { health: 30, armor: 15, power: 19, speed: 15, wisdom: 0, luck: 0 };
      enterTower(g, SET_ONE_ORDER[0]);
      noteReached(g, SET_ONE_ORDER[0], 1);
      if (hunt) hero(g).hunt = { [SET_ONE_ORDER[0]]: true };
      g.save.runCount = 1;
      return g;
    };
    const g = hunter(true);
    const paid = payAbsence(g, 0, h)!;
    const total = Object.values(paid.trophies).reduce((a, b) => a + b, 0);
    expect(total).toBeGreaterThan(0);
    expect(hero(g).trophies).toEqual(paid.trophies);
    // Against a hunt played with the tab open for the same hour: about as many.
    const open = hunter(true);
    open.away = 1;
    play(open, h);
    const live = Object.values(hero(open).trophies).reduce((a, b) => a + b, 0);
    expect(total).toBeGreaterThan(live * 0.5);
    expect(total).toBeLessThan(live * 2);
    expect(payAbsence(hunter(false), 0, h)!.trophies).toEqual({});
  });

  it('finds stones and soul away in a blood tower about as an open tab does, also where no monster carries a rare', () => {
    // Playtest Blood Moon round 1: closed-tab stretches in the Blood Spire's first floors (slime, bat, bones) found
    // no stone and no soul at all, as only kills of monsters with a rare were counted.
    const moon = () => {
      const g = fresh('knight', 21);
      for (const id of SET_ONE_ORDER) hero(g).towers[id].cleared = true;
      noteReached(g, SUMMIT.id, SUMMIT.floors.length, true);
      // About as strong as a climber at the Blood Spire's door: its climbs end on the first two floors.
      hero(g).level = 60;
      hero(g).points = { health: 20, armor: 10, power: 10, speed: 5, wisdom: 0, luck: 0 };
      for (const l of GEAR_LINES.knight) hero(g).ranks[l.id] = 45;
      for (const piece of PIECES) hero(g).tiers[piece] = 5;
      enterTower(g, SET_TWO_ORDER[0]);
      g.save.runCount = 1;
      return g;
    };
    // Stones are rare (`STONE_DROP`): the two are set side by side at a chance that gives enough of them to compare.
    applyTuning({ STONE_DROP: 0.0125 });
    const closed = moon();
    const soulBefore = hero(closed).penta!.soul ?? 0;
    const paid = payAbsence(closed, 0, h)!;
    const soul = (hero(closed).penta!.soul ?? 0) - soulBefore;
    const open = moon();
    open.away = 1;
    const p = hero(open).penta!;
    const before = { next: p.next, soul: p.soul ?? 0 };
    play(open, h);
    const liveStones = p.next - before.next;
    const liveSoul = (p.soul ?? 0) - before.soul;
    resetTuning();
    expect(liveStones).toBeGreaterThan(5);
    // The hour away is paid for its earning seconds (the grace, then the share); the open tab played it in full.
    const worth = h / paid.earning;
    expect((paid.stones ?? 0) * worth).toBeGreaterThan(liveStones * 0.5);
    expect((paid.stones ?? 0) * worth).toBeLessThan(liveStones * 2);
    expect(soul * worth).toBeGreaterThan(liveSoul * 0.5);
    expect(soul * worth).toBeLessThan(liveSoul * 2);
  });

  it('pays rares kill by kill with the pity counter running on (rareDraws)', () => {
    const g = fresh();
    const every = rareEvery('wraith');
    hero(g).dry.wraith = 0;
    expect(rareDraws(g, 'wraith', every - 1, 0)).toBe(0);
    expect(hero(g).dry.wraith).toBe(every - 1);
    expect(rareDraws(g, 'wraith', 1, 0)).toBe(1);
    expect(hero(g).dry.wraith).toBe(0);
    expect(hero(g).mats.lantern).toBe(1);
    // About the chance a kill, over many kills.
    const many = rareDraws(g, 'wraith', 10_000, 0.05);
    expect(many).toBeGreaterThan(400);
    expect(many).toBeLessThan(750);
  });
});

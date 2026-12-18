import { describe, expect, it } from 'vitest';
import { payAbsence } from './game/absence';
import { LAST_SUMMIT, STAGES, SUMMITS, TOWER_ORDER } from './game/data';
import { beginClimb, chooseClass, enterTower, hero, migrateSave, newGame, noteReached, step } from './game/sim';
import type { Game } from './game/types';
import { counters, nemesis, roadOf, roadOrder, span } from './endStats';

function fresh(seed = 42): Game {
  const g = newGame(seed);
  chooseClass(g, 'knight');
  enterTower(g, TOWER_ORDER[0]);
  return g;
}

function runUntil(g: Game, done: (g: Game) => boolean, maxSeconds = 3600) {
  for (let t = 0; t < maxSeconds && !done(g); t += 0.05) step(g, 0.05);
}

describe('the road', () => {
  it('names every stage once, each set closed by its summit, and ends at the last summit', () => {
    const order = roadOrder();
    expect([...order].sort()).toEqual([...STAGES].sort());
    expect(order[order.length - 1]).toBe(LAST_SUMMIT.id);
    for (const s of SUMMITS) expect(order[order.indexOf(s.id) - 1]).toBe(s.requires);
  });

  it('is a leg for each noted clear, as long as the time between it and the one before', () => {
    const c = hero(fresh());
    const [a, b] = roadOrder();
    c.towers[a].cleared = c.towers[b].cleared = true;
    c.climbed = 5 * 3600;
    c.deeds = { since: 0, climbs: 0, falls: 0, kills: 0, bosses: 0, gold: 0, chests: 0, hit: 0, fellTo: {}, at: { [a]: [3600, 9], [b]: [4 * 3600, 16] } };
    const legs = roadOf(c);
    expect(legs.map((l) => [l.id, l.seconds, l.level])).toEqual([
      [a, 3600, 9],
      [b, 3 * 3600, 16],
      ['since', 3600, undefined],
    ]);
    // The legs add up to the time climbed.
    expect(legs.reduce((sum, l) => sum + l.seconds, 0)).toBe(c.climbed);
  });

  it('puts clears from before the record in one leg, and has no leg for a short stretch since the last clear', () => {
    const c = hero(fresh());
    const [a, b, d] = roadOrder();
    c.towers[a].cleared = c.towers[b].cleared = c.towers[d].cleared = true;
    c.climbed = 10 * 3600 + 30;
    c.deeds = { since: 6 * 3600, climbs: 0, falls: 0, kills: 0, bosses: 0, gold: 0, chests: 0, hit: 0, fellTo: {}, at: { [d]: [10 * 3600, 24] } };
    expect(roadOf(c).map((l) => [l.id, l.seconds])).toEqual([
      ['before', 10 * 3600],
      [d, 0],
    ]);
    // No clear noted at all: no road.
    c.deeds.at = {};
    expect(roadOf(c)).toEqual([]);
    expect(counters(c).map((r) => r[0])).toContain('Towers cleared');
  });

  it('says a summit by its boss and its tries', () => {
    const c = hero(fresh());
    const s = SUMMITS[0];
    c.towers[s.id].cleared = true;
    c.towers[s.id].attempts = 7;
    c.climbed = 100;
    c.deeds = { since: 0, climbs: 0, falls: 0, kills: 0, bosses: 0, gold: 0, chests: 0, hit: 0, fellTo: {}, at: { [s.id]: [100, 40] } };
    const leg = roadOf(c)[0];
    expect(leg.tries).toBe(7);
    expect(leg.name).not.toBe(s.name);
  });

  it('writes time in hours from an hour on', () => {
    expect(span(59)).toBe('1 min');
    expect(span(5400)).toBe('1.5 h');
    expect(span(7200)).toBe('2 h');
    expect(span(207.4 * 3600)).toBe('207 h');
  });
});

describe('deeds', () => {
  it('count a climb as it ends: the kills, the fall and what felled it, the gold, the hardest hit', () => {
    const g = fresh();
    beginClimb(g);
    runUntil(g, (x) => x.run!.phase === 'dead');
    const kills = g.run!.kills;
    const gold = g.run!.gold;
    runUntil(g, (x) => x.run!.phase === 'gate');
    const d = hero(g).deeds!;
    const result = g.run!.result!;
    expect(d.since).toBe(0);
    expect([d.climbs, d.falls, d.bosses]).toEqual([1, 1, 0]);
    expect(d.kills).toBe(kills);
    expect(kills).toBeGreaterThan(0);
    expect(d.gold).toBe(gold + result.reward);
    expect(d.hit).toBeGreaterThan(0);
    expect(nemesis(hero(g))).toEqual([result.lastHit!.enemy, 1]);
    expect(counters(hero(g)).find((r) => r[0] === 'Kills')![1]).toBe(kills);
  });

  it('note when a stage first falls, once, with the time climbed and the level', () => {
    const g = fresh();
    const c = hero(g);
    c.climbed = 1234;
    c.level = 7;
    expect(noteReached(g, TOWER_ORDER[0], 12, true)).toBe('cleared');
    expect(c.deeds!.at[TOWER_ORDER[0]]).toEqual([1234, 7]);
    c.climbed = 9999;
    noteReached(g, TOWER_ORDER[0], 12, true);
    expect(c.deeds!.at[TOWER_ORDER[0]]).toEqual([1234, 7]);
  });

  it('counts simulated chest visits alongside the materials they bring back', () => {
    const g = fresh(11);
    const c = hero(g);
    c.level = 15;
    noteReached(g, c.towerId, 1, true);
    g.save.runCount = 1;
    c.deeds!.chests = 7;
    const pay = payAbsence(g, 0, 3600)!;
    expect(pay.mats.wax).toBeGreaterThan(0);
    expect(c.deeds!.chests).toBeGreaterThan(7);
  });

  it('begin where the climber stands when first kept, and count time away', () => {
    const g = fresh();
    g.save.runCount = 1;
    noteReached(g, TOWER_ORDER[0], 1);
    hero(g).climbed = 5000;
    const pay = payAbsence(g, 0, 3600)!;
    const d = hero(g).deeds!;
    expect(d.since).toBe(5000 + 3600);
    expect(d.climbs).toBe(pay.climbs);
    expect(d.kills).toBeGreaterThan(0);
    expect(d.falls + d.bosses).toBe(d.climbs);
    expect(d.gold).toBe(pay.gold);
  });

  it('are put right in a save: counters numbers, a first clear only of a stage cleared', () => {
    const g = fresh();
    const c = hero(g);
    c.towers[TOWER_ORDER[0]].cleared = true;
    (c as unknown as { deeds: unknown }).deeds = { since: 'x', climbs: 3, falls: -1, kills: NaN, fellTo: { Rat: 2, Bat: 'no' }, at: { [TOWER_ORDER[0]]: [60, 5], [TOWER_ORDER[1]]: [90, 9], junk: 4 } };
    const save = migrateSave(JSON.parse(JSON.stringify(g.save)))!;
    expect(save.chars.knight.deeds).toEqual({ since: 0, climbs: 3, falls: 0, kills: 0, bosses: 0, gold: 0, chests: 0, hit: 0, fellTo: { Rat: 2 }, at: { [TOWER_ORDER[0]]: [60, 5] } });
  });
});

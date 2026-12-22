import { sharedSave } from '../testSaves';
import { describe, expect, it } from 'vitest';
import { BAND_GOLD, CRAVINGS, GEAR_LINES, PERKS, PERK_IDS, SET_ONE_ORDER, trainCost, WARP_BAND_FILL, WARP_FILL_TOP, WARP_GAIN, WARP_GOLD, WARP_MAX, WARP_REST, WARP_START, WARP_WORTH } from './data';
import {
  GOLD,
  SAVE_VERSION,
  activateWarp,
  bandCost,
  buyRank,
  cravingProblem,
  feedCraving,
  fillGauge,
  gaugeWorth,
  gearNeeds,
  goldNeeds,
  migrateSave,
  newGame,
  newSave,
  perkGoldLeft,
  perkTrophiesLeft,
  TROPHY,
  newCraving,
  restRift,
  riftMats,
  settleSpeed,
  spareOf,
  speedProblem,
  spendWarp,
  topUpCravings,
  warpShare,
} from './sim';
import type { Character, Save } from './types';

/** A save whose knight has entered the first `entered` towers and carries `mats`. */
function stocked(mats: Record<string, number>, entered = 1, seed = 7): { save: Save; c: Character } {
  const save = newSave(seed);
  save.classId = 'knight';
  const c = save.chars.knight;
  Object.keys(c.towers).forEach((t, i) => {
    if (i < entered) c.towers[t].best = 3;
  });
  c.mats = { ...mats };
  return { save, c };
}

/** Far more of the first tower's materials than its band costs. */
const PLENTY = { iron: 3000, hide: 3000, gel: 3000, wick: 3000, lantern: 300, glyph: 300 };

describe('the rift', () => {
  it('counts as spare only what the gear\u2019s own band no longer takes', () => {
    const { c } = stocked({});
    const needs = gearNeeds(c);
    // A new climber needs every band whole.
    for (const m of riftMats()) expect(needs[m]).toBe(bandCost('knight', m));
    c.mats = { iron: needs.iron + 12, hide: needs.hide - 1 };
    expect(spareOf(c, 'iron')).toBe(12);
    expect(spareOf(c, 'hide')).toBe(0);
    expect(spareOf(c, 'gel')).toBe(0);
    // A rank bought with the material leaves what is spare as it was.
    const g = newGame(3);
    g.save.classId = 'knight';
    const k = g.save.chars.knight;
    const line = GEAR_LINES.knight[0];
    k.mats = { ...gearNeeds(k) };
    k.gold = 1e9;
    const mat = Object.keys(k.mats).find((m) => bandCost('knight', m) > 0 && gearNeeds({ ...k, ranks: { [line.id]: 1 } })[m] !== gearNeeds(k)[m])!;
    k.mats[mat] += 5;
    expect(buyRank(g, line.id)).toBe(true);
    expect(spareOf(k, mat)).toBe(5);
  });

  it('craves spare gold: never what the ranks the materials held pay for, the next training or the Hunt\'s perks take', () => {
    const { save, c } = stocked({});
    const needs = goldNeeds(c);
    // A new climber's gold goes to the first band's ranks and a training.
    expect(needs).toBeGreaterThan(trainCost(0, 1).gold);
    c.gold = needs;
    expect(spareOf(c, GOLD)).toBe(0);
    c.gold = needs + 500;
    expect(spareOf(c, GOLD)).toBe(500);
    // Measured against the newest tower's band of gold, like a material against its band.
    expect(gaugeWorth(c, GOLD)).toBeCloseTo((BAND_GOLD.knight[0] * 100) / (WARP_BAND_FILL * WARP_GOLD));
    // A huge pile is craved, and feeding it takes gold, not materials.
    c.gold = needs + BAND_GOLD.knight[0] * 10;
    for (let i = 0; i < 30 && !c.rift.cravings.some((k) => k.id === GOLD); i++) {
      c.rift.cravings = [];
      topUpCravings(c);
    }
    const at = c.rift.cravings.findIndex((k) => k.id === GOLD);
    expect(at).toBeGreaterThanOrEqual(0);
    // A reload keeps it.
    expect(migrateSave(JSON.parse(JSON.stringify(save)))!.chars.knight.rift.cravings).toEqual(c.rift.cravings);
    const before = c.gold;
    const want = c.rift.cravings[at].want;
    expect(feedCraving(c, at)).toBe(want);
    expect(c.gold).toBe(before - want);
    expect(c.gold).toBeGreaterThanOrEqual(needs);
    // The Hunt's perks keep their gold after the last tower, and what is beyond it is spare (round 3, B3).
    c.towers[SET_ONE_ORDER[SET_ONE_ORDER.length - 1]].cleared = true;
    const kept = goldNeeds(c) + perkGoldLeft(c);
    c.gold = kept + 700;
    expect(spareOf(c, GOLD)).toBe(700);
    c.perks = Object.fromEntries(PERK_IDS.map((id) => [id, PERKS[id].max]));
    expect(perkGoldLeft(c)).toBe(0);
    expect(spareOf(c, GOLD)).toBe(c.gold - goldNeeds(c));
  });

  it('craves the Hunt\u2019s trophies held beyond what the perks not yet bought take (round 3, B6)', () => {
    const { save, c } = stocked({});
    const left = perkTrophiesLeft(c).bones!;
    expect(left).toBeGreaterThan(0);
    c.trophies = { bones: left };
    expect(spareOf(c, TROPHY + 'bones')).toBe(0);
    c.trophies = { bones: left * 20 };
    expect(spareOf(c, TROPHY + 'bones')).toBe(left * 19);
    // The whole tree's share of a trophy fills `WARP_BAND_FILL`, as a band's material does.
    expect(gaugeWorth(c, TROPHY + 'bones')).toBeCloseTo((left * 100) / WARP_BAND_FILL);
    for (let i = 0; i < 30 && !c.rift.cravings.some((k) => k.id === TROPHY + 'bones'); i++) {
      c.rift.cravings = [];
      topUpCravings(c);
    }
    const at = c.rift.cravings.findIndex((k) => k.id === TROPHY + 'bones');
    expect(at).toBeGreaterThanOrEqual(0);
    expect(migrateSave(JSON.parse(JSON.stringify(save)))!.chars.knight.rift.cravings).toEqual(c.rift.cravings);
    const want = c.rift.cravings[at].want;
    expect(feedCraving(c, at)).toBe(want);
    expect(c.trophies.bones).toBe(left * 20 - want);
    expect(c.trophies.bones).toBeGreaterThanOrEqual(left);
  });

  it('measures a dump by its band, and an old tower\u2019s things for less', () => {
    const one = stocked({}, 1);
    expect(gaugeWorth(one.c, 'iron')).toBeCloseTo((bandCost('knight', 'iron') * 100) / WARP_BAND_FILL);
    const three = stocked({}, 3);
    expect(gaugeWorth(three.c, 'iron')).toBeCloseTo(gaugeWorth(one.c, 'iron') * WARP_WORTH ** 2);
    expect(gaugeWorth(three.c, 'pearl')).toBeCloseTo((bandCost('knight', 'pearl') * 100) / WARP_BAND_FILL);
  });

  it('asks for the same things from the same seed', () => {
    const a = stocked(PLENTY);
    const b = stocked(PLENTY);
    topUpCravings(a.c);
    topUpCravings(b.c);
    expect(a.c.rift.cravings).toEqual(b.c.rift.cravings);
    expect(a.c.rift.cravings.length).toBe(CRAVINGS);
    expect(new Set(a.c.rift.cravings.map((k) => k.id)).size).toBe(CRAVINGS);
  });

  it('craves only what is spare, sized by how far it fills the gauge', () => {
    const { c } = stocked(PLENTY);
    const needs = gearNeeds(c);
    for (let i = 0; i < 300; i++) {
      c.rift.cravings = [];
      const k = newCraving(c)!;
      expect(k.want).toBeLessThanOrEqual(spareOf(c, k.id, needs));
      expect(k.fill).toBeGreaterThanOrEqual(1);
      expect(k.fill).toBeLessThanOrEqual(WARP_FILL_TOP);
      expect(k.want).toBe(Math.ceil((k.fill * gaugeWorth(c, k.id)) / 100));
    }
    // Nothing spare, nothing craved: what the gear still takes is never asked for.
    c.mats = { ...needs };
    c.rift.cravings = [];
    expect(newCraving(c)).toBeNull();
    expect(topUpCravings(c)).toBe(false);
    // A little spare makes a small craving.
    c.mats.iron = needs.iron + Math.ceil(gaugeWorth(c, 'iron') * 0.02);
    expect(newCraving(c)).toMatchObject({ id: 'iron', fill: 2 });
  });

  it('fills the gauge when fed, and the place rests before the rift craves there again', () => {
    const { c } = stocked(PLENTY);
    topUpCravings(c);
    const k = c.rift.cravings[0];
    const held = c.mats[k.id];
    const gauge = c.rift.gauge;
    expect(cravingProblem(c, 0)).toBeNull();
    expect(feedCraving(c, 0)).toBe(k.want);
    expect(c.mats[k.id]).toBe(held - k.want);
    expect(c.rift.gauge).toBe(gauge + k.fill);
    expect(c.rift.cravings.length).toBe(CRAVINGS - 1);
    expect(c.rift.resting).toEqual([k.fill * WARP_REST]);
    // Nothing new is craved while the place rests, however much is spare.
    expect(topUpCravings(c)).toBe(false);
    expect(restRift(c, k.fill * WARP_REST - 1)).toBe(false);
    expect(c.rift.cravings.length).toBe(CRAVINGS - 1);
    expect(restRift(c, 2)).toBe(true);
    expect(c.rift.resting).toEqual([]);
    expect(c.rift.cravings.length).toBe(CRAVINGS);
  });

  it('never fills faster than its rests allow, however much is fed', () => {
    const { c } = stocked(PLENTY);
    c.rift.warps = 0;
    let filled = 0;
    const hours = 50;
    for (let t = 0; t < hours * 3600; t += 60) {
      topUpCravings(c);
      while (c.rift.cravings.length) {
        filled += c.rift.cravings[0].fill;
        feedCraving(c, 0);
        if (c.rift.warps >= WARP_MAX) c.rift.warps = 0;
      }
      c.mats = { ...PLENTY };
      restRift(c, 60);
    }
    // Three places, each filling a percent for every `WARP_REST` seconds of climbing, and what was ready at the start.
    expect(filled).toBeLessThanOrEqual((hours * 3600 * CRAVINGS) / WARP_REST + CRAVINGS * WARP_FILL_TOP);
    expect(filled).toBeGreaterThan(((hours * 3600 * CRAVINGS) / WARP_REST) * 0.9);
  });

  it('drops a craving the gear has since taken the material of', () => {
    const { c } = stocked(PLENTY);
    topUpCravings(c);
    const k = c.rift.cravings[0];
    c.mats[k.id] = gearNeeds(c)[k.id] + k.want - 1;
    expect(cravingProblem(c, 0)).toMatch(/spare/);
    expect(feedCraving(c, 0)).toBe(0);
    topUpCravings(c);
    expect(c.rift.cravings.some((x) => x.id === k.id && x.want === k.want)).toBe(false);
  });

  it('readies warps from a full gauge and stops at the most', () => {
    const { c } = stocked({});
    c.rift.warps = 0;
    c.rift.gauge = 90;
    fillGauge(c.rift, 30);
    expect(c.rift.warps).toBe(1);
    expect(c.rift.gauge).toBe(20);
    fillGauge(c.rift, 100 * WARP_MAX);
    expect(c.rift.warps).toBe(WARP_MAX);
    expect(c.rift.gauge).toBe(100);
  });

  it('readies the warp a full gauge held as soon as one is set off', () => {
    const { save, c } = stocked({});
    c.rift.warps = WARP_MAX;
    c.rift.gauge = 100;
    expect(activateWarp(save, c)).toBe(true);
    expect(c.rift.warps).toBe(WARP_MAX);
    expect(c.rift.gauge).toBe(0);
  });

  it('cannot be fed while every warp is ready', () => {
    const { c } = stocked(PLENTY);
    topUpCravings(c);
    c.rift.warps = WARP_MAX;
    c.rift.gauge = 100;
    expect(cravingProblem(c, 0)).toMatch(/Every warp/);
    expect(feedCraving(c, 0)).toBe(0);
  });

  it('runs faster only while a warp runs, and spends what is gained beyond 1x', () => {
    const { save, c } = stocked({});
    expect(c.rift.warps).toBe(WARP_START);
    expect(speedProblem(c, 1)).toBeNull();
    expect(speedProblem(c, 4)).not.toBeNull();
    expect(activateWarp(save, c)).toBe(true);
    expect(save.speed).toBe(4);
    expect(c.rift.running).toBe(WARP_GAIN);
    expect(speedProblem(c, 2)).toBeNull();
    // 4 game seconds at 4x: 3 of them are the warp's.
    expect(spendWarp(save, c, 4)).toBe(false);
    expect(c.rift.running).toBeCloseTo(WARP_GAIN - 3);
    save.speed = 2;
    spendWarp(save, c, 2);
    expect(c.rift.running).toBeCloseTo(WARP_GAIN - 4);
    // At 1x the warp waits.
    save.speed = 1;
    spendWarp(save, c, 100);
    expect(c.rift.running).toBeCloseTo(WARP_GAIN - 4);
    save.speed = 4;
    expect(spendWarp(save, c, (WARP_GAIN - 4) / warpShare(4) + 1)).toBe(true);
    expect(save.speed).toBe(1);
    expect(c.rift.running).toBeNull();
    save.speed = 4;
    expect(settleSpeed(save, c)).toBe(true);
    expect(save.speed).toBe(1);
  });
});

describe('the rift in saves', () => {
  it('brings an older save back at 1x with a warp ready for every climber who played', () => {
    const save = newSave(9) as unknown as Record<string, unknown> & Save;
    save.classId = 'knight';
    save.speed = 4;
    save.chars.knight.level = 12;
    const old = sharedSave(save, 14);
    for (const c of Object.values(old.chars) as Record<string, unknown>[]) {
      delete c.rift;
    }
    const back = migrateSave(old)!;
    expect(back.version).toBe(SAVE_VERSION);
    expect(back.speed).toBe(1);
    expect(back.chars.knight.rift.warps).toBeGreaterThanOrEqual(1);
    expect(back.chars.knight.rift.running).toBeNull();
    expect('matLocks' in back.chars.knight).toBe(false);
    expect(back.chars.knight.rift.resting).toEqual([]);
    // A save already migrated comes back as it was.
    const again = migrateSave(JSON.parse(JSON.stringify(back)))!;
    expect(again).toEqual(back);
  });

  it('keeps a running warp and its speed through a reload, and drops old locks', () => {
    const save = newSave(5);
    save.classId = 'knight';
    const c = save.chars.knight;
    c.mats = { iron: 40 };
    (c as Character & { matLocks?: string[] }).matLocks = ['iron'];
    activateWarp(save, c);
    save.speed = 2;
    const back = migrateSave(JSON.parse(JSON.stringify(save)))!;
    expect(back.speed).toBe(2);
    expect(back.chars.knight.rift.running).toBe(WARP_GAIN);
    expect('matLocks' in back.chars.knight).toBe(false);
  });

  it('forgets what the rift craved before it craved only what is spare', () => {
    const save = newSave(4);
    save.classId = 'knight';
    const old = sharedSave(save, 15);
    old.chars.knight.rift.cravings = [{ id: 'iron', kind: 'hunger', want: 40, fed: 3, fill: 30 }, { id: 'gold', kind: 'gold', want: 900, fed: 0, fill: 12 }];
    delete old.chars.knight.rift.resting;
    const back = migrateSave(old)!;
    expect(back.version).toBe(SAVE_VERSION);
    expect(back.chars.knight.rift.cravings).toEqual([]);
    expect(back.chars.knight.rift.resting).toEqual([]);
  });
});

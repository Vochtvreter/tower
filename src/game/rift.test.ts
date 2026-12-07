import { describe, expect, it } from 'vitest';
import { CRAVINGS, WARP_EASY_ASK_TOP, WARP_GAIN, WARP_MAX, WARP_SOOTHE, WARP_SOOTHE_MIN, WARP_START } from './data';
import {
  SAVE_VERSION,
  activateWarp,
  cravingProblem,
  feedCraving,
  fillGauge,
  materialWorth,
  migrateSave,
  newSave,
  newCraving,
  riftMats,
  settleSpeed,
  soothe,
  sootheCost,
  speedProblem,
  spendWarp,
  toggleLock,
  topUpCravings,
  warpShare,
} from './sim';
import type { Character, Save } from './types';

/** A save whose knight has entered every tower and carries `mats`, with `gold`. */
function stocked(mats: Record<string, number>, gold = 100_000, seed = 7): { save: Save; c: Character } {
  const save = newSave(seed);
  save.classId = 'knight';
  save.gold = gold;
  for (const t of Object.keys(save.towers)) save.towers[t].best = 3;
  const c = save.chars.knight;
  c.mats = { ...mats };
  return { save, c };
}

const PLENTY = { iron: 300, hide: 120, gel: 40, wick: 12, lantern: 3, glyph: 2, fang: 80, granite: 30, sinew: 60, pearl: 20 };

describe('the rift', () => {
  it('weighs later towers, rares and boss drops more', () => {
    expect(materialWorth('iron')).toBe(1);
    expect(materialWorth('fang')).toBe(3);
    expect(materialWorth('lantern')).toBe(8);
    expect(materialWorth('glyph')).toBe(12);
    expect(materialWorth('ember')).toBe(81 * 12);
    expect(new Set(riftMats()).size).toBe(riftMats().length);
  });

  it('asks for the same things from the same seed', () => {
    const a = stocked(PLENTY);
    const b = stocked(PLENTY);
    topUpCravings(a.save, a.c);
    topUpCravings(b.save, b.c);
    expect(a.c.rift.cravings).toEqual(b.c.rift.cravings);
    expect(a.c.rift.cravings.length).toBe(CRAVINGS);
    expect(new Set(a.c.rift.cravings.map((k) => k.id)).size).toBe(CRAVINGS);
  });

  it('never craves a locked material, and locking a craved one replaces it', () => {
    const { save, c } = stocked(PLENTY);
    topUpCravings(save, c);
    const craved = c.rift.cravings.find((k) => k.id !== 'gold')!.id;
    toggleLock(save, c, craved);
    expect(c.rift.cravings.some((k) => k.id === craved)).toBe(false);
    expect(c.rift.cravings.length).toBe(CRAVINGS);
    for (let i = 0; i < 300; i++) {
      const k = newCraving(save, c);
      expect(k?.id).not.toBe(craved);
    }
  });

  it('asks easy dumps of at most a share of the stack, and hungers for more than is held', () => {
    const { save, c } = stocked(PLENTY);
    let easy = 0;
    let hunger = 0;
    for (let i = 0; i < 400; i++) {
      c.rift.cravings = [];
      const k = newCraving(save, c)!;
      if (k.kind === 'easy') {
        easy++;
        expect(k.want).toBeLessThanOrEqual(Math.max(1, Math.round(c.mats[k.id] * WARP_EASY_ASK_TOP)));
      } else if (k.kind === 'hunger') {
        hunger++;
        expect(k.want).toBeGreaterThan(c.mats[k.id] ?? 0);
      } else {
        expect(k.want).toBeLessThanOrEqual(save.gold);
      }
    }
    expect(easy).toBeGreaterThan(hunger);
    expect(hunger).toBeGreaterThan(0);
  });

  it('only craves materials of towers the save has entered', () => {
    const save = newSave(3);
    const c = save.chars.knight;
    c.mats = { iron: 50, fang: 50 };
    for (let i = 0; i < 200; i++) {
      c.rift.cravings = [];
      const k = newCraving(save, c);
      if (k && k.id !== 'gold') expect(['iron', 'hide', 'gel', 'wick', 'lantern', 'glyph']).toContain(k.id);
    }
  });

  it('takes a part feed and keeps the craving; a full feed fills the gauge and replaces it', () => {
    const { save, c } = stocked({});
    c.rift.cravings = [{ id: 'iron', kind: 'easy', want: 10, fed: 0, fill: 15 }];
    c.mats.iron = 4;
    expect(feedCraving(save, c, 0)).toBe(4);
    expect(c.rift.cravings[0]).toMatchObject({ id: 'iron', fed: 4 });
    expect(c.mats.iron).toBeUndefined();
    expect(cravingProblem(save, c, 0)).toMatch(/carry no/);
    c.mats.iron = 20;
    const gauge = c.rift.gauge;
    expect(feedCraving(save, c, 0)).toBe(6);
    expect(c.mats.iron).toBe(14);
    expect(c.rift.gauge).toBe(gauge + 15);
    expect(c.rift.cravings[0]?.fed ?? 0).toBe(0);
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

  it('cannot be fed while every warp is ready', () => {
    const { save, c } = stocked(PLENTY);
    topUpCravings(save, c);
    c.rift.warps = WARP_MAX;
    c.rift.gauge = 100;
    expect(cravingProblem(save, c, 0)).toMatch(/Every warp/);
    expect(feedCraving(save, c, 0)).toBe(0);
  });

  it('soothes for what it says, replacing the top craving', () => {
    const { save, c } = stocked(PLENTY, 50_000);
    topUpCravings(save, c);
    const top = c.rift.cravings[0].id;
    const cost = sootheCost(save);
    expect(cost).toBe(Math.max(WARP_SOOTHE_MIN, Math.round(50_000 * WARP_SOOTHE)));
    expect(soothe(save, c)).toBe(true);
    expect(save.gold).toBe(50_000 - cost);
    expect(c.rift.cravings[0].id).not.toBe(top);
    expect(c.rift.cravings.length).toBe(CRAVINGS);
    save.gold = WARP_SOOTHE_MIN - 1;
    expect(soothe(save, c)).toBe(false);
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
    const old = JSON.parse(JSON.stringify(save));
    old.version = 14;
    for (const c of Object.values(old.chars) as Record<string, unknown>[]) {
      delete c.rift;
      delete c.matLocks;
    }
    const back = migrateSave(old)!;
    expect(back.version).toBe(SAVE_VERSION);
    expect(back.speed).toBe(1);
    expect(back.chars.knight.rift.warps).toBeGreaterThanOrEqual(1);
    expect(back.chars.knight.rift.running).toBeNull();
    expect(back.chars.knight.matLocks).toEqual([]);
    // A save already migrated comes back as it was.
    const again = migrateSave(JSON.parse(JSON.stringify(back)))!;
    expect(again).toEqual(back);
  });

  it('keeps a running warp, its speed and the locks through a reload', () => {
    const save = newSave(5);
    save.classId = 'knight';
    const c = save.chars.knight;
    c.mats = { iron: 40 };
    c.matLocks = ['iron', 'nonsense'];
    activateWarp(save, c);
    save.speed = 2;
    const back = migrateSave(JSON.parse(JSON.stringify(save)))!;
    expect(back.speed).toBe(2);
    expect(back.chars.knight.rift.running).toBe(WARP_GAIN);
    expect(back.chars.knight.matLocks).toEqual(['iron']);
  });
});

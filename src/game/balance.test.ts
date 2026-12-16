import { describe, expect, it } from 'vitest';
import { FARM_SECONDS, autoplay } from './bot';
import type { BotResult } from './bot';
import { CLASS_IDS, GEAR_LINES, LEVEL_CAP, TOWER_MATS, SET_ONE_ORDER } from './data';
import { bandTop, beginClimb, chooseClass, enterTower, hero, heroStats, newGame, rareEvery, step, tierOf } from './sim';
import type { ClassId, Game } from './types';
import { PIECES } from './types';

function fresh(classId: ClassId, seed: number): Game {
  const g = newGame(seed);
  chooseClass(g, classId);
  enterTower(g);
  return g;
}

/** Climb once without touching the build; returns the floor reached. */
function climbOnce(g: Game): number {
  beginClimb(g);
  while (g.run!.phase !== 'gate') step(g, 0.05);
  return g.run!.result!.floor;
}

function report(label: string, g: Game, r: BotResult) {
  const s = heroStats(hero(g));
  const marks = Object.entries(r.reached)
    .map(([f, m]) => `F${f}@${m.run}/${m.minutes.toFixed(0)}m`)
    .join(' ');
  console.log(`${label}: cleared=${r.cleared} minutes=${climbMinutes(r).toFixed(0)}+${(r.farmSeconds / 60).toFixed(0)} farm runs=${r.runs} level=${r.level} hp=${s.maxHp} armor=${s.armor} power=${s.power}\n   ${marks}`);
}

/** Game minutes from entering a tower to clearing it: the boss farm after the clear is counted on its own. */
function climbMinutes(r: BotResult): number {
  return (r.seconds - r.farmSeconds) / 60;
}

/** The longest wait between first reaching one floor and the next (or the clear), as a share of the climb to the clear. */
function biggestStep(r: BotResult, floors: number): number {
  const total = (r.seconds - r.farmSeconds) / 60;
  let worst = 0;
  for (let f = 1; f <= floors; f++) {
    const from = r.reached[f]?.minutes ?? 0;
    const to = f === floors ? total : (r.reached[f + 1]?.minutes ?? total);
    worst = Math.max(worst, (to - from) / total);
  }
  return worst;
}

describe('pacing', () => {
  for (const classId of CLASS_IDS) {
    // All five skills fight from level 1, so a new climber gets through the first floor's rooms
    // and falls on the second: far enough to see the tower, not far enough to skip upgrading.
    // About one climb in a hundred and fifty gets a lucky run onto the third (300 seeds, both classes).
    it(`a ${classId} with nothing raised almost never gets past floor 2`, () => {
      const floors = Array.from({ length: 30 }, (_, i) => climbOnce(fresh(classId, (i + 1) * 104729)));
      expect(floors.filter((f) => f > 2).length).toBeLessThanOrEqual(1);
      expect(Math.max(...floors)).toBeLessThanOrEqual(3);
    });

    it(`a ${classId} climbs the first tower floor by floor, with no wall at the top`, () => {
      const minutes: number[] = [];
      const steps: number[] = [];
      for (const seed of [1, 2, 3]) {
        const g = fresh(classId, seed * 7919);
        const r = autoplay(g, 10 * 3600, 'crooked');
        report(`${classId} seed ${seed} tower I`, g, r);
        expect(r.cleared).toBe(true);
        // Managed play should not skip the early game...
        expect(r.reached[3].run).toBeGreaterThanOrEqual(3);
        expect(r.reached[6].run).toBeGreaterThanOrEqual(8);
        expect(r.reached[6].run).toBeLessThanOrEqual(40);
        steps.push(biggestStep(r, 12));
        minutes.push(climbMinutes(r));
        // The tower's materials have raised the gear by the clear, its rare has turned up at least
        // once (held, or spent on a band's last rank), and no monster kept its rare past the pity.
        const c = hero(g);
        expect(GEAR_LINES[classId].reduce((n, l) => n + (c.ranks[l.id] ?? 0), 0)).toBeGreaterThan(GEAR_LINES[classId].length);
        expect((c.mats[TOWER_MATS.crooked.rare] ?? 0) + GEAR_LINES[classId].filter((l) => (c.ranks[l.id] ?? 0) >= bandTop(1)).length).toBeGreaterThan(0);
        for (const [type, dry] of Object.entries(c.dry)) expect(dry).toBeLessThan(rareEvery(type));
      }
      // ...and no single floor, the boss included, should eat the climb. A boss can take
      // close to half of one unlucky seed's climb (about one in eight for the
      // Spellwright), so the typical climb is held to the ceiling and none may go far past it.
      steps.sort((a, b) => a - b);
      expect(steps[1]).toBeLessThan(0.4);
      expect(steps[2]).toBeLessThan(0.55);
      // About 70 minutes to the first clear and 100 with the boss farm (12 seeds: 94 to 111): the first
      // levels and each line's first rank come cheap, so the early floors go by quicker than they did.
      expect(Math.min(...minutes)).toBeGreaterThan(60);
      expect(Math.max(...minutes)).toBeLessThan(260);
    }, 30_000);

    it(`a ${classId} who clears the first tower starts the second quickly and can clear it too`, () => {
      const steps: number[] = [];
      for (const seed of [1, 2, 3, 4, 5]) {
        const g = fresh(classId, seed * 7919);
        expect(autoplay(g, 10 * 3600, 'crooked').cleared).toBe(true);
        const r = autoplay(g, 12 * 3600, 'fangs');
        report(`${classId} seed ${seed} tower II`, g, r);
        // The first climb in the new tower should get somewhere: the fast part of the curve again.
        expect(r.reached[3].run).toBe(1);
        expect(r.cleared).toBe(true);
        expect(r.reached[12].run).toBeGreaterThanOrEqual(15);
        // 80, not 90: since the fights' damage scale the Fangs' low floors are lighter and its top heavier (the
        // pins hold its median within 5%), and one of these seeds takes 83 minutes.
        expect(climbMinutes(r)).toBeGreaterThan(80);
        expect(climbMinutes(r)).toBeLessThan(540);
        steps.push(biggestStep(r, 12));
      }
      // No floor should eat the climb. One unlucky seed in a few can see a floor take close
      // to half of it (ISSUES.md, tower II in lumps), so the typical climb is held to the
      // ceiling and no climb may go far past it; a real wall would show in every seed.
      // A climber who farmed the first boss for tiers takes the low floors fast, so the
      // top ones weigh more (ISSUES.md, "Boss floors weigh more since tiers").
      steps.sort((a, b) => a - b);
      expect(steps[2]).toBeLessThan(0.42);
      expect(steps[4]).toBeLessThan(0.55);
    }, 45_000);
  }

  it('both classes climb all five towers, each new one starting fast and taking longer than the last', () => {
    // Every tower after the first has a rule that favours some builds (data.ts, TOWER_RULES), and a
    // rule can suit one class better than the other, so it is the two classes together that must take
    // longer tower by tower. One class can find a later tower about as quick as the one before.
    const minutes: Record<string, number[]> = Object.fromEntries(SET_ONE_ORDER.map((id) => [id, []]));
    // Minutes farming each tower's boss after the clear, until its drops have raised every piece a tier.
    const farms: Record<string, number[]> = Object.fromEntries(SET_ONE_ORDER.map((id) => [id, []]));
    const steps: number[] = [];
    let level = 0;
    // Climbs it took to reach floor 3 of each later tower, by class and tower.
    const starts: Record<string, number[]> = {};
    // Seeds whose boss farm ran out of the bot's time before the tiers, by class and tower.
    const outOfTime: Record<string, number[]> = {};
    for (const classId of CLASS_IDS) {
      for (const seed of [1, 2, 3]) {
        const g = fresh(classId, seed * 7919);
        for (const id of SET_ONE_ORDER) {
          const r = autoplay(g, 30 * 3600, id);
          if (id !== 'crooked') report(`${classId} seed ${seed} ${id}`, g, r);
          expect(r.cleared, `${classId} ${seed} ${id}`).toBe(true);
          // A new tower starts at or under the top of the last one, so the first climbs get somewhere (checked below).
          if (id !== 'crooked') (starts[`${classId} ${id}`] ??= []).push(r.reached[3].run);
          minutes[id].push(climbMinutes(r));
          farms[id].push(r.farmSeconds / 60);
          // Every piece leaves a tower (but the last) at the tier its boss's drops buy, so the next band is
          // open, unless the bot gave up farming at its limit, counted below.
          const index = SET_ONE_ORDER.indexOf(id);
          if (r.farmSeconds >= FARM_SECONDS) (outOfTime[`${classId} ${id}`] ??= []).push(seed);
          else if (index < SET_ONE_ORDER.length - 1) for (const p of PIECES) expect(tierOf(hero(g), p), `${classId} ${seed} ${id} ${p}`).toBe(index + 1);
          if (SET_ONE_ORDER.indexOf(id) >= 2) steps.push(biggestStep(r, 12));
        }
        level = Math.max(level, hero(g).level);
      }
    }
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    for (const [key, seeds] of Object.entries(outOfTime)) expect(seeds.length, `${key} farms out of time`).toBeLessThanOrEqual(1);
    // A typical seed reaches floor 3 of a new tower within three climbs. One seed in a few can take
    // longer (the Spellwright under the Weighing: 7 climbs on one), but none is stuck at the start.
    for (const [key, runs] of Object.entries(starts)) {
      expect([...runs].sort((a, b) => a - b)[1], key).toBeLessThanOrEqual(3);
      expect(Math.max(...runs), key).toBeLessThanOrEqual(8);
    }
    // The boss farm is a stretch after the climb, not a second climb: on average it takes less time than
    // getting to the top did, and the last tower has no next tier to farm for.
    for (const id of SET_ONE_ORDER) expect(mean(farms[id]), `${id} farm`).toBeLessThan(mean(minutes[id]));
    expect(mean(farms[SET_ONE_ORDER[SET_ONE_ORDER.length - 1]])).toBe(0);
    // Each tower's climb takes longer than the one before it.
    for (let i = 1; i < SET_ONE_ORDER.length; i++) {
      expect(mean(minutes[SET_ONE_ORDER[i]]), SET_ONE_ORDER[i]).toBeGreaterThan(mean(minutes[SET_ONE_ORDER[i - 1]]));
    }
    // ...within bounds, not a wall and not a stroll: with their boss farms the towers are meant to take
    // about 5, 10 and 15 game hours (docs/specs/pacing.md), and the climb to the clear is most of that.
    // Over 12 seeds a class the whole tower runs 295 to 367, 568 to 663 and 721 to 1052 minutes (p10 to
    // p90); one seed's climb alone can be a third off either way.
    for (const [id, low, high] of [['beacon', 110, 420], ['ziggurat', 220, 760], ['needle', 500, 1500]] as const) {
      expect(Math.min(...minutes[id]), id).toBeGreaterThan(low);
      expect(Math.max(...minutes[id]), id).toBeLessThan(high);
    }
    // No floor eats a climb. Over 12 seeds a class the typical late climb's biggest floor is 27% to
    // 38% of it and the worst seed's about half (`npm run balance`); luck can still put one past that.
    steps.sort((a, b) => a - b);
    expect(steps[Math.floor(steps.length / 2)]).toBeLessThan(0.42);
    expect(steps[steps.length - 1]).toBeLessThan(0.7);
    // Levels keep coming, and the last tower ends with room under the cap.
    expect(level).toBeLessThan(LEVEL_CAP);
  }, 900_000);
});


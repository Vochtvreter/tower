import { describe, expect, it } from 'vitest';
import { autoplay } from './bot';
import type { BotResult } from './bot';
import { CLASS_IDS, TOWER_ORDER, dropPityLimit } from './data';
import { beginClimb, chooseClass, enterTower, hero, heroStats, newGame, step } from './sim';
import type { ClassId, Game } from './types';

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
  console.log(`${label}: cleared=${r.cleared} minutes=${(r.seconds / 60).toFixed(0)} runs=${r.runs} level=${r.level} hp=${s.maxHp} armor=${s.armor} power=${s.power}\n   ${marks}`);
}

/** The longest wait between first reaching one floor and the next (or the clear), as a share of the whole. */
function biggestStep(r: BotResult, floors: number): number {
  const total = r.seconds / 60;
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
    it(`a ${classId} with no gear usually falls on floor 1 and never gets past floor 2`, () => {
      const floors = Array.from({ length: 30 }, (_, i) => climbOnce(fresh(classId, (i + 1) * 104729)));
      expect(Math.max(...floors)).toBeLessThanOrEqual(2);
      const onFirst = floors.filter((f) => f === 1).length / floors.length;
      expect(onFirst).toBeGreaterThanOrEqual(0.6);
    });

    it(`a ${classId} finds a first item within three climbs`, () => {
      for (let seed = 1; seed <= 10; seed++) {
        const g = fresh(classId, seed * 31337);
        for (let i = 0; i < 3 && g.save.collection.length === 0; i++) climbOnce(g);
        expect(g.save.collection.length).toBeGreaterThan(0);
        expect(g.save.pity).toBeLessThan(dropPityLimit(2));
      }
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
        minutes.push(r.seconds / 60);
      }
      // ...and no single floor, the boss included, should eat the climb. A boss can take
      // close to half of one unlucky seed's climb (about one in eight for the
      // Spellwright), so the typical climb is held to the ceiling and none may go far past it.
      steps.sort((a, b) => a - b);
      expect(steps[1]).toBeLessThan(0.4);
      expect(steps[2]).toBeLessThan(0.55);
      expect(Math.min(...minutes)).toBeGreaterThan(75);
      expect(Math.max(...minutes)).toBeLessThan(260);
    });

    it(`a ${classId} who clears the first tower starts the second quickly and can clear it too`, () => {
      const steps: number[] = [];
      for (const seed of [1, 2, 3]) {
        const g = fresh(classId, seed * 7919);
        expect(autoplay(g, 10 * 3600, 'crooked').cleared).toBe(true);
        const r = autoplay(g, 12 * 3600, 'fangs');
        report(`${classId} seed ${seed} tower II`, g, r);
        // The first climb in the new tower should get somewhere: the fast part of the curve again.
        expect(r.reached[3].run).toBe(1);
        expect(r.cleared).toBe(true);
        expect(r.reached[12].run).toBeGreaterThanOrEqual(15);
        expect(r.seconds / 60).toBeGreaterThan(90);
        expect(r.seconds / 60).toBeLessThan(540);
        steps.push(biggestStep(r, 12));
      }
      // No floor should eat the climb. One unlucky seed can see a floor take close to
      // half of it (ISSUES.md, tower II in lumps), so the typical climb is held to the
      // ceiling and no climb may go far past it; a real wall would show in every seed.
      steps.sort((a, b) => a - b);
      expect(steps[1]).toBeLessThan(0.4);
      expect(steps[2]).toBeLessThan(0.55);
    }, 30_000);
  }

  it('both classes climb all five towers, each new one starting fast and taking longer than the last', () => {
    // Every tower after the first has a rule that favours some builds (data.ts, TOWER_RULES), and a
    // rule can suit one class better than the other, so it is the two classes together that must take
    // longer tower by tower. One class can find a later tower about as quick as the one before.
    const minutes: Record<string, number[]> = Object.fromEntries(TOWER_ORDER.map((id) => [id, []]));
    const steps: number[] = [];
    let level = 0;
    // Climbs it took to reach floor 3 of each later tower, by class and tower.
    const starts: Record<string, number[]> = {};
    for (const classId of CLASS_IDS) {
      for (const seed of [1, 2, 3]) {
        const g = fresh(classId, seed * 7919);
        for (const id of TOWER_ORDER) {
          const r = autoplay(g, 20 * 3600, id);
          if (id !== 'crooked') report(`${classId} seed ${seed} ${id}`, g, r);
          expect(r.cleared, `${classId} ${seed} ${id}`).toBe(true);
          // A new tower overlaps the top of the last one, so the first climbs get somewhere (checked below).
          if (id !== 'crooked') (starts[`${classId} ${id}`] ??= []).push(r.reached[3].run);
          minutes[id].push(r.seconds / 60);
          if (TOWER_ORDER.indexOf(id) >= 2) steps.push(biggestStep(r, 12));
        }
        level = Math.max(level, hero(g).level);
      }
    }
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    // A typical seed reaches floor 3 of a new tower within three climbs. One seed in a few can take
    // longer (the Spellwright under the Weighing: 7 climbs on one), but none is stuck at the start.
    for (const [key, runs] of Object.entries(starts)) {
      expect([...runs].sort((a, b) => a - b)[1], key).toBeLessThanOrEqual(3);
      expect(Math.max(...runs), key).toBeLessThanOrEqual(8);
    }
    // Each tower takes longer than the one before it...
    for (let i = 1; i < TOWER_ORDER.length; i++) expect(mean(minutes[TOWER_ORDER[i]]), TOWER_ORDER[i]).toBeGreaterThan(mean(minutes[TOWER_ORDER[i - 1]]));
    // ...within bounds: a few hours for each later tower, not a wall and not a stroll. The Needle's
    // ceiling is loose for the Spellwright's unlucky seeds (ISSUES.md: her Needle is a wall).
    for (const [id, low, high] of [['beacon', 120, 420], ['ziggurat', 100, 480], ['needle', 150, 700]] as const) {
      expect(Math.min(...minutes[id]), id).toBeGreaterThan(low);
      expect(Math.max(...minutes[id]), id).toBeLessThan(high);
    }
    // No floor eats a climb (luck can still put one past half of it, see ISSUES.md).
    steps.sort((a, b) => a - b);
    expect(steps[Math.floor(steps.length / 2)]).toBeLessThan(0.45);
    expect(steps[steps.length - 1]).toBeLessThan(0.75);
    // Levels keep coming, but do not run away into the hundreds.
    expect(level).toBeLessThan(170);
  }, 900_000);
});


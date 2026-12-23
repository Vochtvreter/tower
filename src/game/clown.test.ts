// The clown's fight (docs/specs/clown.md): what each gag and each alteration does, and what none of them may do (stop
// an enraged blow, quiet the final boss's own rules). That he is a secret is checked with the classes that join later
// (moonmoves.test.ts) and with the saves (persist.test.ts).
import { describe, expect, it } from 'vitest';
import { CLASS_SKILLS, FINAL_PHASES, MOON_MOVES, RAGE_BREAKS, SEAR_TIME, SET_ONE_ORDER, alterationsOf, classMoves } from './data';
import { attemptFinal, beginClimb, chooseClass, enterTower, hero, heroStats, newGame, ranked, rankOf, skillCooldown, skillNumbers, statsAt, step } from './sim';
import { enemyHits, heroDeals } from './combat';
import type { Enemy, Game, Run } from './types';

const n = skillNumbers();

function runUntil(g: Game, done: (g: Game) => boolean, maxSeconds = 3600) {
  for (let t = 0; t < maxSeconds && !done(g); t += 0.05) step(g, 0.05);
}

/** The clown in a fight that lasts: the enemy will not fall and hardly hurts, and neither side strikes by itself. Only `skills` are his. */
function onStage(skills: string[], { level = 20, tower = 'crooked', seed = 42 } = {}): { g: Game; run: Run; e: Enemy } {
  const g = newGame(seed);
  chooseClass(g, 'clown');
  const c = hero(g);
  c.level = level;
  c.skills = skills;
  for (const id of SET_ONE_ORDER) c.towers[id].cleared = true;
  enterTower(g, tower);
  beginClimb(g);
  runUntil(g, (x) => x.run!.phase === 'fight' && !!x.run!.enemy);
  const run = g.run!;
  const e = run.enemy!;
  run.swing = -1e9;
  run.hp = statsAt(g).maxHp;
  e.hp = e.maxHp = 1e9;
  e.power = 0.001;
  e.timer = 1e9;
  e.elite = false;
  return { g, run, e };
}

/** One of his gags, now, and nothing of the others. */
function play(g: Game, id: string) {
  const run = g.run!;
  for (const s of CLASS_SKILLS.clown) run.cds[s] = s === id ? 0 : 1e9;
  step(g, 0.05);
}

const words = (run: Run) => run.fx.map((f) => f.text);
const acts = (run: Run) => run.acts.map((a) => a.kind);
/** The damage a call does to an enemy that will not fall. */
const dealt = (e: Enemy, hit: () => void) => {
  const hp = e.hp;
  hit();
  return hp - e.hp;
};
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe('the clown', () => {
  it('has five gags, with one alteration or two each, and shows every move he makes', () => {
    expect(CLASS_SKILLS.clown).toHaveLength(5);
    for (const id of CLASS_SKILLS.clown) expect(alterationsOf(id).length, id).toBeGreaterThan(0);
    expect(classMoves('clown')).toEqual(expect.arrayContaining(['attack', 'custard', 'peel', 'seltzer', 'pratfall', 'bow', 'clowncar', 'cannon', 'cushion']));
  });

  it('Custard Pie: the next blow misses, and never two in a row, however fast the pies come', () => {
    const { g, run, e } = onStage(['custard']);
    e.power = 50;
    expect(dealt(e, () => play(g, 'custard'))).toBeGreaterThan(0);
    expect(acts(run)).toEqual(['custard']);
    expect(e.blind).toBe(true);
    // Seared, as by an Ember Glyph.
    expect(e.sear).toBeCloseTo(SEAR_TIME, 0);
    // A pie before every blow: it strikes every time, and every other blow finds him.
    const found: boolean[] = [];
    for (let i = 0; i < 8; i++) {
      expect(dealt(e, () => play(g, 'custard'))).toBeGreaterThan(0);
      const hp = (run.hp = statsAt(g).maxHp);
      e.age = 0;
      enemyHits(g, run, statsAt(g));
      found.push(run.hp < hp);
      // A miss wipes its eyes; the blow that finds him through the custard leaves it for the one after.
      expect(!!e.blind).toBe(run.hp < hp);
    }
    expect(found).toEqual([false, true, false, true, false, true, false, true]);
    expect(words(run)).toContain('Missed');
    // One pie is one miss, however long it waits for the blow.
    const once = onStage(['custard']);
    once.e.power = 50;
    play(once.g, 'custard');
    const blows = [0, 1, 2].map(() => {
      const hp = (once.run.hp = statsAt(once.g).maxHp);
      enemyHits(once.g, once.run, statsAt(once.g));
      return once.run.hp < hp;
    });
    expect(blows).toEqual([false, true, true]);
  });

  it('Custard Pie: a moon move made in the place of the blow after a miss is not drawn as a second one', () => {
    const { g, run, e } = onStage(['custard']);
    // The Void Eye's every third turn is its Stare, which it begins in the place of a blow.
    Object.assign(e, { type: 'eye', moon: true, blows: MOON_MOVES.eye.n.every - 2 });
    play(g, 'custard');
    enemyHits(g, run, statsAt(g));
    expect([words(run).filter((w) => w === 'Missed').length, e.swung, e.wary]).toEqual([1, 'wide', true]);
    play(g, 'custard');
    enemyHits(g, run, statsAt(g));
    expect([e.charging, e.swung, e.blind]).toEqual([true, undefined, true]);
    expect(words(run).filter((w) => w === 'Missed')).toHaveLength(1);
    // The rule is about blows, and that was none: the next one still finds him.
    expect(e.wary).toBe(true);
  });

  it('Encore: a second pie half a second behind the first, at a share of it', () => {
    const { g, run, e } = onStage(['custard', 'encore']);
    play(g, 'custard');
    const first = 1e9 - e.hp;
    expect(first).toBeGreaterThan(0);
    runUntil(g, (x) => x.run!.acts.length > 1, 2);
    expect(run.acts.map((a) => a.kind)).toEqual(['custard', 'custard']);
    expect(run.acts[1].at - run.acts[0].at).toBeCloseTo(n.encoreDelay, 1);
    // It is not an echo: it comes in every tower, as itself.
    expect(run.acts[1].echo).toBeFalsy();
    expect(e.hp).toBeLessThan(1e9 - first);
    // With nobody left to throw it at, it is dropped.
    const alone = onStage(['custard', 'encore']);
    play(alone.g, 'custard');
    alone.run.enemy = null;
    alone.run.phase = 'loot';
    alone.run.timer = 5;
    for (let i = 0; i < 20; i++) step(alone.g, 0.05);
    expect(acts(alone.run)).toEqual(['custard']);
    // A first pie that wins the room takes the second with it: none flies in the next one.
    const last = onStage(['custard', 'encore']);
    last.run.queue = [];
    delete last.run.pack;
    last.e.hp = 1;
    play(last.g, 'custard');
    expect(last.run.phase).not.toBe('fight');
    expect(last.run.echoes).toEqual([]);
    // Stunned (the final boss's Toll) he throws nothing: it waits until he is back.
    const held = onStage(['custard', 'encore']);
    play(held.g, 'custard');
    held.run.stunned = 2;
    const thrown = held.run.actSeq;
    for (let i = 0; i < 36; i++) step(held.g, 0.05);
    expect(held.run.actSeq).toBe(thrown);
    for (let i = 0; i < 10; i++) step(held.g, 0.05);
    expect(held.run.actSeq).toBe(thrown + 1);
  });

  it('Banana Peel: the enemy lies there, and hits land harder while it does', () => {
    const { g, run, e } = onStage(['peel']);
    play(g, 'peel');
    expect(acts(run)).toEqual(['peel']);
    const time = ranked(statsAt(g).ranks, 'peelStun');
    // A tick of it is gone already.
    expect(time - e.stun).toBeLessThan(0.06);
    expect(e.down).toBeCloseTo(e.stun, 5);
    const hits = (down: number) => mean(Array.from({ length: 300 }, () => ((e.down = down), dealt(e, () => heroDeals(g, run, statsAt(g), 1, null)))));
    expect(hits(1) / hits(0)).toBeCloseTo(1 + n.peelDown, 1);
    // The peel itself hits for what it says: it is what puts the enemy down.
    const peels = mean(Array.from({ length: 300 }, () => ((e.down = e.stun = e.steady = 0), dealt(e, () => play(g, 'peel')))));
    expect(e.down).toBeGreaterThan(0);
    expect(peels / hits(0)).toBeCloseTo(n.peel, 1);
    // It is up again as soon as the stun ends.
    e.down = e.stun = 0.5;
    for (let i = 0; i < 12; i++) step(g, 0.05);
    expect(e.stun).toBeLessThanOrEqual(0);
    expect(e.down).toBeLessThanOrEqual(0);
  });

  it('Seltzer Spray: a slow that starts as it gets up', () => {
    const { g, run, e } = onStage(['peel', 'seltzer']);
    play(g, 'peel');
    expect(acts(run)).toEqual(['seltzer']);
    expect(e.slow).toBeCloseTo(n.seltzerTime + ranked(statsAt(g).ranks, 'peelStun'), 1);
  });

  it('Pratfall: blows sail over him evenly, one in so many, and the next gag is a sure crit', () => {
    const { g, run, e } = onStage(['pratfall', 'custard']);
    const every = 1 / ranked(statsAt(g).ranks, 'pratfall');
    let missed = 0;
    let since = 0;
    for (let i = 1; i <= 100; i++) {
      const before = run.acts.length;
      enemyHits(g, run, statsAt(g));
      since++;
      if (run.acts.length === before) continue;
      expect(run.acts.at(-1)!.kind).toBe('pratfall');
      // Never two in a row by luck, never a long wait for one.
      expect(Math.abs(since - every)).toBeLessThanOrEqual(1);
      since = 0;
      missed++;
    }
    expect(missed).toBe(Math.floor(100 / every));
    expect(run.tada).toBe(true);
    // The gag that follows uses the crowd's cheer up.
    run.fx = [];
    play(g, 'custard');
    expect(run.fx.some((f) => f.kind === 'crit')).toBe(true);
    expect(run.tada).toBe(false);
    expect(e.hp).toBeLessThan(1e9);
  });

  it('Rubber Bones: heavy blows bounce off as ordinary ones, and poison wears off faster', () => {
    const biggest = (skills: string[]) => {
      const { g, run, e } = onStage(skills);
      e.power = 1000;
      let most = 0;
      for (let i = 0; i < 400; i++) {
        run.hp = 1e9;
        e.age = 0;
        enemyHits(g, run, statsAt(g));
        most = Math.max(most, 1e9 - run.hp);
      }
      return most;
    };
    expect(biggest(['custard']) / biggest(['custard', 'rubber'])).toBeGreaterThan(1.3);
    const lasts = (skills: string[]) => {
      const { g, run } = onStage(skills);
      run.poison = { dps: 0.001, time: 6, from: 'a serpent', fromType: 'serpent' };
      const from = run.time;
      runUntil(g, (x) => !x.run!.poison, 20);
      return run.time - from;
    };
    expect(lasts(['custard']) / lasts(['custard', 'rubber'])).toBeCloseTo(1 + n.rubberVenom, 1);
  });

  it('Take a Bow: waits until he is hurt, heals him, and starts the enemy\'s fury over', () => {
    const { g, run, e } = onStage(['bow']);
    const max = statsAt(g).maxHp;
    e.age = 40;
    play(g, 'bow');
    expect(acts(run)).toEqual([]);
    run.hp = max * n.bowBelow * 0.9;
    const hp = run.hp;
    step(g, 0.05);
    expect(acts(run)).toEqual(['bow']);
    expect(Math.round(run.hp - hp)).toBeGreaterThanOrEqual(Math.round(max * ranked(statsAt(g).ranks, 'bow')));
    expect(e.calmed).toBeCloseTo(e.age, 0);
    expect(run.cds.bow).toBeCloseTo(skillCooldown(statsAt(g), 'bow'), 0);
  });

  it('Applause: every enemy that falls heals him, a big one more, one it summoned not at all', () => {
    const healed = (skills: string[], change: Partial<Enemy>) => {
      const { g, run, e } = onStage(skills);
      Object.assign(e, change, { hp: 1 });
      run.hp = 1;
      heroDeals(g, run, statsAt(g), 1, null);
      return (run.hp - 1) / statsAt(g).maxHp;
    };
    // What the applause adds to the breath any climber takes between fights.
    const clap = (change: Partial<Enemy>) => healed(['bow', 'applause'], change) - healed(['bow'], change);
    expect(clap({})).toBeCloseTo(n.applause, 2);
    expect(clap({ elite: true })).toBeCloseTo(n.applauseBig, 2);
    expect(clap({ part: 0.5 })).toBeCloseTo(n.applause / 2, 2);
    expect(clap({ summoned: true })).toBe(0);
  });

  it('Clown Car: once a floor, the blow that would fell him is his cue', () => {
    const { g, run, e } = onStage(['bow', 'clowncar']);
    e.power = 1e7;
    run.poison = { dps: 1, time: 9, from: 'a serpent', fromType: 'serpent' };
    enemyHits(g, run, statsAt(g));
    expect(run.phase).toBe('fight');
    expect(run.hp).toBe(Math.round(heroStats(hero(g)).maxHp * n.clowncar));
    expect(run.poison).toBeNull();
    expect(e.stun).toBeCloseTo(n.clowncarStun, 1);
    expect(acts(run)).toEqual(['clowncar']);
    e.age = 0;
    enemyHits(g, run, statsAt(g));
    expect(run.phase).toBe('dead');
    // Everyone stares: the one behind that struck him, and the one in front that is only just out of a stun.
    const crowd = onStage(['bow', 'clowncar']);
    const behind = { ...crowd.e, power: 1e7 };
    crowd.run.pack = [behind];
    crowd.e.steady = 0.4;
    enemyHits(crowd.g, crowd.run, statsAt(crowd.g), behind);
    expect(acts(crowd.run)).toEqual(['clowncar']);
    for (const x of [crowd.e, behind]) expect(x.stun).toBeCloseTo(n.clowncarStun, 1);
    // The next floor has a car of its own.
    const next = onStage(['bow', 'clowncar']);
    next.run.lastStand = true;
    next.run.phase = 'climb';
    next.run.timer = 0;
    step(next.g, 0.05);
    expect(next.run.lastStand).toBe(false);
  });

  it('Human Cannonball: hits hardest of all, and leaves a whoopee cushion for the next blow', () => {
    const { g, run, e } = onStage(['cannon', 'cushion']);
    const swing = mean(Array.from({ length: 200 }, () => dealt(e, () => heroDeals(g, run, statsAt(g), 1, null))));
    const shots = mean(Array.from({ length: 60 }, () => dealt(e, () => play(g, 'cannon'))));
    expect(shots / swing).toBeGreaterThan(ranked(statsAt(g).ranks, 'cannon') * 0.8);
    expect(run.cushion).toBe(true);
    // The blow lands on it: softened, and the noise startles the enemy.
    e.power = 1000;
    e.age = 0;
    e.stun = 0;
    run.hp = 1e9;
    enemyHits(g, run, statsAt(g));
    const soft = 1e9 - run.hp;
    expect(run.cushion).toBe(false);
    expect(run.acts.at(-1)!.kind).toBe('cushion');
    expect(e.stun).toBeCloseTo(n.cushionStun, 1);
    expect(e.swung).toBe('cushion');
    run.hp = 1e9;
    e.stun = 0;
    const plain = mean(Array.from({ length: 100 }, () => ((run.hp = 1e9), (e.age = 0), enemyHits(g, run, statsAt(g)), 1e9 - run.hp)));
    expect(soft / plain).toBeLessThan(0.85);
    expect(e.swung).toBeUndefined();
  });

  it('leaves the cushion for whoever steps up next, and behind him when the room is won', () => {
    const { g, run, e } = onStage(['cannon', 'cushion']);
    play(g, 'cannon');
    expect(run.cushion).toBe(true);
    // The shot that fells the one in front, with another to come.
    const more = onStage(['cannon', 'cushion']);
    delete more.run.pack;
    more.run.queue = [{ ...more.e }];
    more.e.hp = 1;
    play(more.g, 'cannon');
    expect(more.run.enemy).toBeNull();
    expect(more.run.cushion).toBe(true);
    // The room won.
    run.queue = [];
    delete run.pack;
    e.hp = 1;
    heroDeals(g, run, statsAt(g), 1, null);
    runUntil(g, (x) => x.run!.phase !== 'fight', 20);
    expect(run.phase).not.toBe('dead');
    expect(run.cushion).toBeFalsy();
  });

  it('cannot fool an enemy that has flown into a rage', () => {
    const { g, run, e } = onStage(['custard', 'pratfall']);
    e.age = 1e6;
    e.rage = RAGE_BREAKS;
    e.blind = true;
    run.trip = 0.999;
    run.hp = 1e9;
    enemyHits(g, run, statsAt(g));
    expect(run.hp).toBeLessThan(1e9);
    expect(words(run)).not.toContain('Missed');
    expect(acts(run)).toEqual([]);
    // The custard is off all the same.
    expect(e.blind).toBe(false);
  });

  it('echoes in the Needle: the pie strikes and does not blind, the bow heals and does not calm', () => {
    const { g, run, e } = onStage(['custard', 'bow'], { tower: 'needle' });
    play(g, 'custard');
    e.blind = false;
    runUntil(g, (x) => x.run!.acts.some((a) => a.echo), 5);
    expect(run.acts.map((a) => [a.kind, !!a.echo])).toEqual([['custard', false], ['custard', true]]);
    expect(e.blind).toBe(false);
    run.hp = statsAt(g).maxHp * n.bowBelow * 0.5;
    e.age = 30;
    play(g, 'bow');
    e.calmed = 0;
    const hp = run.hp;
    runUntil(g, (x) => x.run!.acts.filter((a) => a.kind === 'bow').length > 1, 5);
    expect(run.acts.at(-1)).toMatchObject({ kind: 'bow', echo: true });
    expect(run.hp).toBeGreaterThan(hp);
    expect(e.calmed).toBe(0);
  });

  it('leaves the final boss its own rules: no sear, and its spit stays in him', () => {
    const g = newGame(5);
    chooseClass(g, 'clown');
    const c = hero(g);
    for (const id of SET_ONE_ORDER) c.towers[id].cleared = true;
    c.level = 80;
    c.skills = [...CLASS_SKILLS.clown, 'rubber', 'clowncar'];
    enterTower(g, 'needle');
    expect(attemptFinal(g)).toBe(true);
    runUntil(g, (x) => x.run!.phase === 'fight' && x.run!.enemy !== null, 600);
    const run = g.run!;
    const e = run.enemy!;
    e.hp = e.maxHp = 1e9;
    e.timer = 1e9;
    run.hp = 1e9;
    for (const s of CLASS_SKILLS.clown) run.cds[s] = s === 'custard' ? 0 : 1e9;
    step(g, 0.05);
    expect(e.blind).toBe(true);
    expect(e.sear ?? 0).toBe(0);
    // The car shakes off a tower's poison, never the boss's. (In a phase whose blow is only a blow: the Toll shakes him twice.)
    e.phase = FINAL_PHASES.findIndex((p) => p.id === 'tide') + 1;
    run.poison = { dps: 1, time: 9, from: e.name, fromType: e.type, final: true };
    e.blind = false;
    e.power = 1e12;
    run.trip = 0;
    enemyHits(g, run, statsAt(g));
    expect(acts(run).at(-1)).toBe('clowncar');
    expect(run.phase).toBe('fight');
    expect(run.poison?.final).toBe(true);
  });

  it('grows with every rank of every gag', () => {
    const g = newGame(1);
    chooseClass(g, 'clown');
    for (const id of CLASS_SKILLS.clown) expect(rankOf(hero(g).skillRanks, id), id).toBe(1);
    for (const name of ['custard', 'peelStun', 'pratfall', 'bow', 'cannon'] as const) {
      const of = { custard: 'custard', peelStun: 'peel', pratfall: 'pratfall', bow: 'bow', cannon: 'cannon' }[name];
      expect(ranked({ [of]: 6 }, name), name).toBeGreaterThan(ranked({ [of]: 1 }, name));
    }
  });
});

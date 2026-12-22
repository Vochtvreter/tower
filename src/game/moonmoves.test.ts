// Moon moves (docs/specs/blood-moon.md, B8): every monster has one, only the moon-touched use them, and each does
// what its words say. And the classes that join later: when each is shown, may be played and is news.
import { describe, expect, it } from 'vitest';
import { CLASS_SKILLS, ENEMIES, GORE_DROPLET, MOON_MOVES, MOON_NAMES, SET_ONE_ORDER, SET_TWO_ORDER, STAGES, SUMMIT, TOWERS } from './data';
import { beginClimb, chooseClass, classProblem, classesShown, enterTower, findClass, hero, newClassWaiting, newGame, seeClasses, skillText, statsAt, step } from './sim';
import { enterRoom } from './run';
import { enemyHits, heroDeals, moveOf, stepPack, stunFor, sweep } from './combat';
import type { ClassId, Enemy, Game } from './types';

/** A climber (a knight if not said) who has beaten the final boss, in the first room with a monster on a tower's floor (0-based). */
function fight(towerId: string, floor = 0, classId: ClassId = 'knight'): Game {
  const g = newGame(11);
  chooseClass(g, classId);
  for (const id of [...SET_ONE_ORDER, ...SET_TWO_ORDER]) hero(g).towers[id].cleared = true;
  hero(g).towers[SUMMIT.id].cleared = true;
  enterTower(g, towerId);
  beginClimb(g);
  const run = g.run!;
  run.floor = floor;
  run.room = TOWERS[towerId].floors[floor].rooms.findIndex((r) => r.type === 'combat' || r.type === 'corridor');
  enterRoom(g, run);
  return g;
}

/** The monster in front made into a `type`, with its health and the climber's set so a test can watch. */
function as(g: Game, type: string): Enemy {
  const run = g.run!;
  const e = run.enemy!;
  e.type = type;
  e.name = ENEMIES[type].name;
  e.hp = e.maxHp = 1e9;
  e.power = 1;
  run.hp = statsAt(g).maxHp;
  return e;
}

describe('moon moves', () => {
  it.each([false, true])('keeps a lethal reflection terminal even on a killing crit (queued: %s)', (queued) => {
    const g = fight(SET_TWO_ORDER[4]);
    const r = g.run!;
    const shard = as(g, 'glass');
    shard.hp = r.hp = 1;
    shard.power = 10000;
    r.ward = 0;
    r.lastStand = true;
    r.queue = queued ? [structuredClone(shard)] : [];
    delete r.pack;
    heroDeals(g, r, statsAt(g), 1, null, true);
    expect(r.lastHit?.enemyType).toBe('glass');
    expect(r).toMatchObject({ phase: 'dead', hp: 0, kills: 1 });
    expect(heroDeals(g, r, statsAt(g), 1, null, true)).toBe(0);
  });

  it('still clears a room when the reflection is absorbed', () => {
    const g = fight(SET_TWO_ORDER[4]);
    const r = g.run!;
    as(g, 'glass').hp = 1;
    r.ward = 10000;
    r.queue = [];
    delete r.pack;
    heroDeals(g, r, statsAt(g), 1, null, true);
    expect(r.hp).toBeGreaterThan(0);
    expect(['walk', 'climb']).toContain(r.phase);
  });

  it('belong to every monster and only the moon-touched use them', () => {
    for (const type of Object.keys(ENEMIES)) expect(MOON_MOVES[type as keyof typeof MOON_MOVES], type).toBeDefined();
    const pale = fight(SET_ONE_ORDER[0]);
    expect(moveOf(pale.run!.enemy!)).toBeUndefined();
    const blood = fight(SET_TWO_ORDER[0]);
    expect(moveOf(blood.run!.enemy!)).toBeDefined();
  });

  it('go by their moon names in a blood tower, and by their own in a pale one', () => {
    for (const type of Object.keys(ENEMIES)) {
      expect(MOON_NAMES[type as keyof typeof MOON_NAMES], type).toBeTruthy();
      expect(MOON_NAMES[type as keyof typeof MOON_NAMES]).not.toBe(ENEMIES[type].name);
    }
    const pale = fight(SET_ONE_ORDER[0]).run!.enemy!;
    expect(pale.name.replace(/^Elite /, '')).toBe(ENEMIES[pale.type].name);
    const blood = fight(SET_TWO_ORDER[0]).run!.enemy!;
    expect(blood.name.replace(/^Elite /, '')).toBe(MOON_NAMES[blood.type as keyof typeof MOON_NAMES]);
  });

  it('Drink: a bat’s bite heals it by the share of health it took', () => {
    const g = fight(SET_TWO_ORDER[0]);
    const e = as(g, 'bat');
    e.power = statsAt(g).maxHp / 4;
    e.hp = e.maxHp / 2;
    enemyHits(g, g.run!, statsAt(g));
    expect(e.hp).toBeGreaterThan(e.maxHp / 2);
  });

  it('Hex Flame: every third blow marks the climber, and the next blow uses the mark up', () => {
    const g = fight(SET_TWO_ORDER[0]);
    as(g, 'wraith');
    const run = g.run!;
    run.ward = 0;
    enemyHits(g, run, statsAt(g));
    enemyHits(g, run, statsAt(g));
    expect(run.hex, JSON.stringify([run.phase, run.enemy?.blows, run.log.slice(-3)])).toBeFalsy();
    run.ward = 0;
    enemyHits(g, run, statsAt(g));
    expect(run.hex, JSON.stringify([run.phase, run.enemy?.blows, run.ward, run.log.slice(-3)])).toBe(true);
    enemyHits(g, run, statsAt(g));
    expect(run.hex).toBe(false);
  });

  it('Anchor Throw: the third blow is held back and comes big, unless a stun breaks it', () => {
    const g = fight(SET_TWO_ORDER[2]);
    const e = as(g, 'drowned');
    const run = g.run!;
    const stats = statsAt(g);
    enemyHits(g, run, stats);
    enemyHits(g, run, stats);
    const hp = run.hp;
    enemyHits(g, run, stats);
    expect(e.charging).toBe(true);
    expect(run.hp).toBe(hp);
    expect(e.timer).toBe(MOON_MOVES.drowned.n.charge);
    e.steady = 0;
    expect(stunFor(e, 1)).toBe(true);
    expect(e.charging).toBe(false);
  });

  it('Reknit: a plain blow that fells a bone guard leaves it standing once', () => {
    let seen = false;
    for (let seed = 1; seed < 30 && !seen; seed++) {
      const g = fight(SET_TWO_ORDER[0]);
      g.save.seed = seed;
      const e = as(g, 'bones');
      e.hp = 1;
      e.armor = 0;
      heroDeals(g, g.run!, statsAt(g), 1, null);
      if (e.hp > 0) {
        seen = true;
        expect(e.moved).toBe(1);
        expect(e.hp).toBe(Math.round(e.maxHp * MOON_MOVES.bones.n.share));
      }
    }
    expect(seen).toBe(true);
  });

  it('Split: at half health a slime’s droplet joins the fight, paying nothing', () => {
    const g = fight(SET_TWO_ORDER[0]);
    const e = as(g, 'slime');
    const run = g.run!;
    const total = run.roomTotal;
    e.hp = e.maxHp * 0.51;
    e.armor = 0;
    // A hit of a few hundredths of its health: under half, and not dead.
    const stats = statsAt(g);
    heroDeals(g, run, stats, (0.03 * e.maxHp) / (stats.power * (stats.dmgScale ?? 1)), 'test');
    expect(run.pack?.some((x) => x.type === 'slime' && x.summoned && x.xp === 0 && x.name === GORE_DROPLET)).toBe(true);
    expect(run.roomTotal).toBe(total + 1);
  });

  it('Crown of Chains: the Blood Ziggurat’s king comes with two attendants, who act faster while he lives', () => {
    const id = SET_TWO_ORDER[3];
    const g = fight(id);
    const run = g.run!;
    run.floor = TOWERS[id].floors.length - 1;
    run.room = TOWERS[id].floors[run.floor].rooms.findIndex((r) => r.type === 'boss');
    enterRoom(g, run);
    expect(run.enemy?.type).toBe('king');
    expect(run.pack?.length).toBe(2);
    for (const a of run.pack!) {
      expect(a.summoned).toBe(true);
      expect(a.xp).toBe(0);
    }
  });

  it('are named in the words of the skills that reach the pack, once the moon has risen', () => {
    const g = newGame(11);
    chooseClass(g, 'knight');
    expect(skillText(hero(g), 'cleave')).not.toMatch(/pack/);
    hero(g).towers[SUMMIT.id].cleared = true;
    expect(skillText(hero(g), 'cleave')).toMatch(/In a pack, the swing also hits every one behind/);
    expect(skillText(hero(g), 'bash')).not.toMatch(/pack/);
  });
});

describe('the Eclipse, the act\'s last fight (blood-moon.md, B21)', () => {
  /** A knight in the Blood Needle's boss room, at the Eclipse. */
  function eclipse(classId: ClassId = 'knight'): Game {
    const id = SET_TWO_ORDER.at(-1)!;
    const g = fight(id, 0, classId);
    const run = g.run!;
    run.floor = TOWERS[id].floors.length - 1;
    run.room = TOWERS[id].floors[run.floor].rooms.findIndex((r) => r.type === 'boss');
    enterRoom(g, run);
    run.hp = statsAt(g).maxHp;
    run.ward = 0;
    return g;
  }

  it('stands at the Blood Needle\'s top, moon-touched', () => {
    const g = eclipse();
    const e = g.run!.enemy!;
    expect(e.type).toBe('eclipse');
    expect(moveOf(e)?.name).toBe('Moonfall');
  });

  it('calls the moon down every third turn: a share of health that only a ward softens, and a stun breaks the call', () => {
    const g = eclipse();
    const run = g.run!;
    const e = run.enemy!;
    const stats = statsAt(g);
    const n = MOON_MOVES.eclipse.n;
    enemyHits(g, run, stats);
    enemyHits(g, run, stats);
    run.hp = stats.maxHp;
    enemyHits(g, run, stats);
    expect(e.charging).toBe(true);
    expect(run.hp).toBe(stats.maxHp);
    enemyHits(g, run, stats);
    expect(e.charging).toBe(false);
    expect(stats.maxHp - run.hp).toBe(Math.max(1, Math.round(stats.maxHp * n.fall)));
    // A ward takes it in its place.
    for (let i = 0; i < 2; i++) enemyHits(g, run, stats);
    run.hp = stats.maxHp;
    run.ward = stats.maxHp;
    enemyHits(g, run, stats);
    enemyHits(g, run, stats);
    expect(run.hp).toBe(stats.maxHp);
    // A stun breaks the call.
    for (let i = 0; i < 3; i++) enemyHits(g, run, stats);
    expect(e.charging).toBe(true);
    e.steady = 0;
    expect(stunFor(e, 1)).toBe(true);
    expect(e.charging).toBe(false);
  });

  it('withdraws behind its shards at its first mark, mends there without striking, and drops the moon at its last', () => {
    const g = eclipse();
    const run = g.run!;
    const e = run.enemy!;
    const n = MOON_MOVES.eclipse.n;
    e.armor = 0;
    e.down = 2;
    e.blind = true;
    e.hp = e.maxHp * (n.below - 0.01);
    heroDeals(g, run, statsAt(g), 0.0001, 'test');
    expect(run.enemy?.type).toBe('glass');
    expect(run.pack?.[0]).toBe(e);
    // What the clown did to it is over: it does not lie there, custard and all, for as long as its shards hold.
    expect([e.down, e.blind]).toEqual([0, false]);
    expect(run.pack!.filter((x) => x.type === 'glass').length + 1).toBe(n.shards);
    // The shard in front falls: the next shard steps up past the Eclipse, which waits for the last.
    run.enemy!.hp = 1;
    heroDeals(g, run, statsAt(g), 1, 'test');
    expect(run.enemy?.type).toBe('glass');
    expect(run.pack?.[0]).toBe(e);
    const hp = e.hp;
    const timer = e.timer;
    stepPack(g, run, statsAt(g), 1);
    expect(e.hp).toBeGreaterThan(hp);
    expect(e.timer).toBe(timer);
    // At its last mark the moon drops at once, ward or not, and its calls come more often.
    run.hp = statsAt(g).maxHp;
    e.hp = e.maxHp * (n.last - 0.01);
    sweep(g, run, statsAt(g), 0.0001);
    expect(e.moved).toBe(2);
    expect(statsAt(g).maxHp - run.hp).toBe(Math.max(1, Math.round(statsAt(g).maxHp * n.drop)));
  });

  it('is not laid down behind its shards by the peel whose own hit sent it there', () => {
    const g = eclipse('clown');
    const run = g.run!;
    const e = run.enemy!;
    hero(g).skills.push('seltzer');
    e.hp = Math.floor(e.maxHp * MOON_MOVES.eclipse.n.below) + 1;
    e.timer = 1e9;
    run.swing = -1e9;
    for (const id of CLASS_SKILLS.clown) run.cds[id] = id === 'peel' ? 0 : 1e9;
    for (let i = 0; i < 100 && !run.acts.length; i++) step(g, 0.05);
    expect(run.acts.map((a) => a.kind)).toEqual(['seltzer']);
    expect(run.enemy?.type).toBe('glass');
    expect(run.pack?.[0]).toBe(e);
    expect([e.stun, e.down ?? 0, e.slow]).toEqual([0, 0, 0]);
  });

  it('is no other tower\'s: the pale Needle\'s Eclipse has no moon move', () => {
    const id = SET_ONE_ORDER.at(-1)!;
    const g = fight(id);
    const run = g.run!;
    run.floor = TOWERS[id].floors.length - 1;
    run.room = TOWERS[id].floors[run.floor].rooms.findIndex((r) => r.type === 'boss');
    enterRoom(g, run);
    expect(run.enemy?.type).toBe('eclipse');
    expect(moveOf(run.enemy!)).toBeUndefined();
  });
});

describe('a class that joins later', () => {
  it('is news until the class select is seen', () => {
    const g = newGame(11);
    chooseClass(g, 'knight');
    expect(newClassWaiting(g.save)).toBeNull();
    g.save.cleared[SUMMIT.id] = ['knight'];
    expect(newClassWaiting(g.save)).toBe('hunter');
    seeClasses(g.save);
    expect(newClassWaiting(g.save)).toBeNull();
  });

  it('is a secret, not listed at all, when it is one to be found', () => {
    const g = newGame(11);
    chooseClass(g, 'knight');
    // Everything won, and still nothing says that there is a fourth.
    for (const id of STAGES) g.save.cleared[id] = ['knight', 'spellwright', 'hunter'];
    expect(classesShown(g.save)).toEqual(['knight', 'spellwright', 'hunter']);
    expect(newClassWaiting(g.save)).toBe('hunter');
    seeClasses(g.save);
    expect(newClassWaiting(g.save)).toBeNull();
    expect(JSON.stringify(g.save.classesSeen)).not.toContain('clown');
    expect(classProblem(g.save, 'clown')).not.toBeNull();
    // Found, he is news once, and theirs. A class that is no secret cannot be found.
    findClass(g.save, 'clown');
    findClass(g.save, 'clown');
    findClass(g.save, 'hunter');
    expect(g.save.found).toEqual(['clown']);
    expect(classesShown(g.save)).toEqual(['knight', 'spellwright', 'hunter', 'clown']);
    expect(classProblem(g.save, 'clown')).toBeNull();
    expect(newClassWaiting(g.save)).toBe('clown');
    seeClasses(g.save);
    expect(newClassWaiting(g.save)).toBeNull();
  });

  it('is shown before it can be played when it is no secret', () => {
    const g = newGame(11);
    expect(classesShown(g.save)).toContain('hunter');
    expect(classProblem(g.save, 'hunter')).toContain('Blood Moon');
  });
});

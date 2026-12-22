import { describe, expect, it } from 'vitest';
import { beginClimb, chooseClass, enterTower, hero, heroStats, newGame, step } from './game/sim';
import type { ClassId, Game } from './game/types';
import { RECIPES } from './sound';
import { MOON_SFX, soundSnap, soundsSince } from './soundEvents';
import type { Sfx } from './soundEvents';

function atGate(classId: ClassId, seed = 42): Game {
  const g = newGame(seed);
  chooseClass(g, classId);
  enterTower(g);
  return g;
}

/** Play on, a frame at a time, collecting every sound until `done`. */
function listen(g: Game, done: (g: Game) => boolean, maxSeconds = 600): Sfx[] {
  const heard: Sfx[] = [];
  let snap = soundSnap(g);
  for (let t = 0; t < maxSeconds && !done(g); t += 1 / 60) {
    step(g, 1 / 60);
    heard.push(...soundsSince(snap, g));
    snap = soundSnap(g);
  }
  return heard;
}

describe('sounds of a climb', () => {
  it('are silent while nothing happens', () => {
    const g = atGate('knight');
    expect(listen(g, () => false, 2)).toEqual([]);
  });

  it('follow a knight from the gate to the fall', () => {
    const g = atGate('knight');
    const snap = soundSnap(g);
    beginClimb(g);
    expect(soundsSince(snap, g)).toEqual(['start']);

    const heard = listen(g, (x) => x.run!.phase === 'dead');
    for (const name of ['swing', 'hit', 'squelch', 'hurt', 'kill', 'defeat'] as const) expect(heard).toContain(name);
    expect(heard).not.toContain('cast');
    expect(heard.filter((n) => n === 'defeat')).toHaveLength(1);
    // One swing per basic hit, no more.
    expect(heard.filter((n) => n === 'swing' || n === 'cleave')).toHaveLength(g.run!.hits);
  });

  it('give the spellwright casts instead of swings, and a sound for each spell', () => {
    const g = atGate('spellwright');
    const c = hero(g);
    // Sturdy, and not so strong that the first floors are over before every spell has been cast.
    c.level = 6;
    c.points = { health: 20, armor: 6, power: 6, speed: 1, wisdom: 0, luck: 0 };
    c.skills = ['ember', 'ward', 'frost', 'storm'];
    beginClimb(g);
    g.run!.hp = heroStats(c).maxHp;
    const heard = listen(g, (x) => x.run!.phase === 'gate' || x.run!.floor >= 3);
    for (const name of ['cast', 'ember', 'ward', 'frost', 'ladder', 'kill'] as const) expect(heard).toContain(name);
    expect(heard).not.toContain('swing');
  });

  it('give the clown a squeak for every bonk, and a sound for each gag', () => {
    const g = atGate('clown');
    const c = hero(g);
    // sturdy, with little power: he is struck often enough to fall over
    c.level = 10;
    c.points = { health: 30, armor: 10, power: 0, speed: 0, wisdom: 0, luck: 0 };
    beginClimb(g);
    const heard = listen(g, (x) => x.run!.phase === 'fight' && x.run!.cds.bow === 0);
    // hurt once his bow is ready, so that he has a reason to take it
    g.run!.hp = heroStats(c).maxHp * 0.4;
    heard.push(...listen(g, (x) => x.run!.phase === 'gate' || x.run!.floor >= 7));
    for (const name of ['bonk', 'custard', 'peel', 'pratfall', 'bow', 'cannon', 'kill'] as const) expect(heard, name).toContain(name);
    expect(heard).not.toContain('swing');
    expect(heard).not.toContain('cast');
  });

  it('let the clown car honk where the knight rallies, and never both at once', () => {
    for (const [cls, name, not] of [['knight', 'laststand', 'clowncar'], ['clown', 'clowncar', 'laststand']] as const) {
      const g = atGate(cls);
      beginClimb(g);
      listen(g, (x) => x.run?.phase === 'fight');
      const run = g.run!;
      const snap = soundSnap(g);
      // as the simulation leaves it in the moment he is saved
      run.lastStand = true;
      if (cls === 'clown') run.acts.push({ id: ++run.actSeq, kind: 'clowncar', at: run.time });
      const heard = soundsSince(snap, g);
      expect(heard, cls).toContain(name);
      expect(heard, cls).not.toContain(not);
    }
  });

  it('do not replay when the climber is carried back to the gate', () => {
    const g = atGate('knight');
    beginClimb(g);
    listen(g, (x) => x.run!.phase === 'dead');
    const heard = listen(g, (x) => x.run!.phase === 'gate');
    // Nothing from the climb plays again; a new best floor, if this climb set one, is the one thing announced.
    expect(heard).toEqual(g.run!.result?.newBest ? ['best'] : []);
  });
});

describe('moon moves', () => {
  it('sound by their monster, a charged blow landing heavy, and the Eclipse\'s moon with its own boom', () => {
    const g = atGate('knight');
    beginClimb(g);
    listen(g, (x) => x.run?.phase === 'fight');
    const made = (by: NonNullable<NonNullable<Game['run']>['moonBy']>): Sfx[] => {
      const snap = soundSnap(g);
      g.run!.moonSeq = (g.run!.moonSeq ?? 0) + 1;
      g.run!.moonBy = by;
      return soundsSince(snap, g);
    };
    expect(made({ type: 'spider' })).toContain(MOON_SFX.spider);
    expect(made({ type: 'bones' })).toContain('moonKnit');
    expect(made({ type: 'drowned', landed: true })).toContain('moonHeavy');
    expect(made({ type: 'eclipse', landed: true })).toContain('moonfall');
    expect(made({ type: 'from an old save' })).toContain('moon');
    // more than one sound among them: a move is told by ear
    expect(new Set(Object.values(MOON_SFX)).size).toBeGreaterThan(5);
  });
});

describe('sound recipes', () => {
  it('each make something short enough to keep up with a fight', () => {
    for (const [name, recipe] of Object.entries(RECIPES)) {
      const parts: { end: number; vol: number }[] = [];
      const collect = (s: { dur: number; vol?: number; at?: number }) => parts.push({ end: (s.at ?? 0) + s.dur, vol: s.vol ?? 0.1 });
      recipe({ tone: collect, noise: collect });
      expect(parts.length, name).toBeGreaterThan(0);
      expect(Math.max(...parts.map((p) => p.end)), name).toBeLessThanOrEqual(1.6);
      for (const part of parts) expect(part.vol, name).toBeLessThanOrEqual(0.4);
    }
  });
});

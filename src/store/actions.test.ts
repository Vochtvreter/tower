// What the page remembers of a climber goes before the next one is shown, whether another climber is picked or
// progress starts over, and a secret climber cannot be picked before he is found and stays found after.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SET_ONE_ORDER, SET_TWO_ORDER, SUMMIT } from '../game/data';
import { classesShown, endClimb, findClass, hero, newClassWaiting, newSave, setOnward } from '../game/sim';
import { play } from '../sound';
import { backAtGate, beginAttempt, go, pickClass, playBloodMoon, resetProgress, startClimb, travel, whenBackAtGate } from './actions';
import { closeCodex, codexTower, dockTo, openCodex } from './dock';
import { game, ui } from './state';
import { closeUpgrades, openUpgrades, pressTwice, showPentagram, showRift, viewUpgrades } from './upgrades';

vi.mock('../sound', async (original) => ({ ...(await original<typeof import('../sound')>()), play: vi.fn() }));

/** A Knight far along, met with in every way the page remembers: a welcome card, a way back, a place in the Codex. */
function farKnight() {
  game.save = newSave(3);
  game.run = null;
  pickClass('knight');
  const c = hero(game);
  for (const id of [...SET_ONE_ORDER, ...SET_TWO_ORDER.slice(0, 3)]) c.towers[id] = { best: 12, cleared: true, lastDeath: null };
  c.towerId = SET_TWO_ORDER[2];
  dockTo('camp');
  dockTo('codex');
  codexTower(SET_TWO_ORDER[2]);
  closeCodex();
  ui.away = { id: 1, seconds: 32400 } as typeof ui.away;
  ui.cameFrom = { name: 'Gear', screen: 'main', upgrades: null, codex: null };
  ui.towersSet = 2;
  ui.progressTower = SET_TWO_ORDER[0];
  ui.speeds = { knight: 4 };
  ui.meditateNext = true;
  ui.moonDue = true;
  openCodex();
  expect(ui.codex?.tower).toBe(SET_TWO_ORDER[2]);
  closeCodex();
}

/** Nothing of the climber before is left, and the Codex opens where the new one stands. */
function startsClean() {
  expect(ui.away).toBeNull();
  expect(ui.cameFrom).toBeNull();
  expect(ui.towersSet).toBeNull();
  expect(ui.progressTower).toBeNull();
  expect(ui.milestones).toEqual([]);
  // Meditating was asked for the climber before, and so was the Blood Moon's rising owed.
  expect(ui.meditateNext).toBe(false);
  expect(ui.moonDue).toBe(false);
  openCodex();
  expect(ui.codex?.tower).toBe(SET_ONE_ORDER[0]);
  closeCodex();
}

describe('a change of climber', () => {
  const save = game.save;
  const run = game.run;
  afterEach(() => {
    game.save = save;
    game.run = run;
    ui.screen = 'class';
    ui.away = null;
    ui.upgrades = null;
  });

  it('shows another climber nothing that was said of the one before', () => {
    farKnight();
    pickClass('spellwright');
    expect(hero(game).classId).toBe('spellwright');
    startsClean();
    expect(ui.speeds.knight).toBeDefined();
  });

  it('starts over with nothing left of the climbers that went', () => {
    farKnight();
    resetProgress();
    expect(ui.screen).toBe('class');
    expect(ui.speeds).toEqual({});
    pickClass('knight');
    expect(hero(game).level).toBe(1);
    startsClean();
  });

  it('leaves everything as it is when the climber being played is picked again', () => {
    farKnight();
    pickClass('knight');
    expect(ui.away).not.toBeNull();
    openCodex();
    expect(ui.codex?.tower).toBe(SET_TWO_ORDER[2]);
    closeCodex();
  });
});

describe('the secret climber', () => {
  const save = game.save;
  const run = game.run;
  beforeEach(() => {
    game.save = newSave(3);
    game.run = null;
    pickClass('knight');
  });
  afterEach(() => {
    game.save = save;
    game.run = run;
    ui.screen = 'class';
    ui.welcome = null;
    ui.moonDue = false;
    ui.bloodMoon = null;
  });

  it('cannot be picked, and is not there to pick, before he is found', () => {
    go('class');
    expect(classesShown(game.save)).toEqual(['knight', 'spellwright', 'hunter']);
    expect(ui.welcome).toBeNull();
    const before = JSON.stringify([game.save, game.run]);
    pickClass('clown');
    expect(ui.screen).toBe('class');
    expect(JSON.stringify([game.save, game.run])).toBe(before);
    findClass(game.save, 'clown');
    pickClass('clown');
    expect(ui.screen).toBe('main');
    expect(hero(game).classId).toBe('clown');
  });

  it('is welcomed the first time the class select shows him, and is no news after it', () => {
    vi.mocked(play).mockClear();
    findClass(game.save, 'clown');
    expect(newClassWaiting(game.save)).toBe('clown');
    go('class');
    expect(ui.welcome).toBe('clown');
    expect(newClassWaiting(game.save)).toBeNull();
    go('main');
    go('class');
    expect(ui.welcome).toBeNull();
    // A class that only joins has no such welcome.
    game.save.cleared[SUMMIT.id] = ['knight'];
    go('class');
    expect(ui.welcome).toBeNull();
    expect(vi.mocked(play).mock.calls).toEqual([['honk']]);
  });

  it('keeps his welcome, and what the Blood Moon has to say of the Demon Hunter, when the moon rises in place of the class select', () => {
    findClass(game.save, 'clown');
    game.save.cleared[SUMMIT.id] = ['knight'];
    ui.moonDue = true;
    go('class');
    playBloodMoon();
    expect(ui.welcome).toBeNull();
    expect(newClassWaiting(game.save)).toBe('hunter');
    ui.bloodMoon = null;
    go('class');
    expect(ui.welcome).toBe('clown');
    expect(newClassWaiting(game.save)).toBeNull();
  });

  it('stays found when progress starts over, and is no news again', () => {
    findClass(game.save, 'clown');
    pickClass('clown');
    hero(game).level = 40;
    resetProgress();
    expect(ui.screen).toBe('class');
    expect(classesShown(game.save)).toContain('clown');
    expect(newClassWaiting(game.save)).toBeNull();
    expect(ui.welcome).toBeNull();
    // Only that he is found is kept: he starts over as everyone does.
    expect(game.save.chars.clown.level).toBe(1);
    pickClass('clown');
    expect(hero(game).classId).toBe('clown');
    // A player who has found nobody has nobody after it either.
    game.save = newSave(3);
    resetProgress();
    expect(game.save.found).toBeUndefined();
    expect(classesShown(game.save)).not.toContain('clown');
  });
});

describe('going to a tower by hand', () => {
  const save = game.save;
  const run = game.run;
  afterEach(() => {
    game.save = save;
    game.run = run;
    ui.screen = 'class';
  });

  it('stays in a cleared one, and leaves the switch alone for one still to clear', () => {
    game.save = newSave(3);
    game.run = null;
    pickClass('knight');
    const c = hero(game);
    c.towers[SET_ONE_ORDER[0]] = { best: 12, cleared: true, lastDeath: null };
    setOnward(game, true);
    travel(SET_ONE_ORDER[1]);
    expect(game.run!.towerId).toBe(SET_ONE_ORDER[1]);
    expect(c.onward).toBe(true);
    // With Progress left on, the gate's rest would take the climber straight on again.
    travel(SET_ONE_ORDER[0]);
    expect(game.run!.towerId).toBe(SET_ONE_ORDER[0]);
    expect(c.onward).toBeFalsy();
  });
});

describe('the end of an attempt on the final boss', () => {
  const save = game.save;
  const run = game.run;
  beforeEach(() => vi.stubGlobal('document', { hidden: true }));
  afterEach(() => {
    vi.unstubAllGlobals();
    game.save = save;
    game.run = run;
    ui.screen = 'class';
    ui.toast = null;
  });

  it('is a gate for whatever waits for one (meditation asked for during it)', () => {
    let opened = 0;
    whenBackAtGate(() => opened++);
    farKnight();
    ui.away = null;
    beginAttempt(SUMMIT.id);
    expect(game.run!.towerId).toBe(SUMMIT.id);
    expect(opened).toBe(0);
    expect(endClimb(game)).toBe(true);
    backAtGate();
    expect(opened).toBe(1);
  });

  it('keeps the Blood Moon\'s rising for a player who was not there to see it', () => {
    farKnight();
    ui.meditateNext = false;
    ui.moonDue = false;
    ui.away = null;
    const c = hero(game);
    c.firsts = [];
    beginAttempt(SUMMIT.id);
    endClimb(game);
    game.run!.result!.outcome = 'cleared';
    backAtGate();
    // Nothing stands still under it: the climbs go on until the tab is in front again.
    expect(ui.milestones.some((m) => m.id === 'final')).toBe(true);
    expect(ui.bloodMoon).toBeNull();
    expect(ui.moonDue).toBe(true);
    playBloodMoon();
    expect(ui.bloodMoon).not.toBeNull();
    expect(ui.moonDue).toBe(false);
    ui.bloodMoon = null;
  });
});

describe('the Gear page', () => {
  const save = game.save;
  afterEach(() => {
    game.save = save;
    ui.screen = 'class';
    ui.upgrades = null;
  });

  it('is done with an upgrade\'s flash once the player looks elsewhere', () => {
    game.save = newSave(3);
    pickClass('knight');
    openUpgrades('gear');
    const bought = () => viewUpgrades((u) => (u.lastBuy = { piece: 'weapon', n: 1, text: 'Edge rank 1', look: '' }));
    bought();
    expect(ui.upgrades!.lastBuy).not.toBeNull();
    viewUpgrades((u) => (u.gear = 'armor'));
    expect(ui.upgrades!.lastBuy).toBeNull();
    for (const leave of [() => viewUpgrades((u) => (u.page = 'char')), showRift, showPentagram]) {
      viewUpgrades((u) => (u.page = 'gear'));
      bought();
      leave();
      expect(ui.upgrades!.lastBuy).toBeNull();
    }
  });
});

describe('while the climbs of time away are counted', () => {
  const save = game.save;
  const run = game.run;
  // (a toast makes a sound, unless the page is hidden)
  beforeEach(() => vi.stubGlobal('document', { hidden: true }));
  afterEach(() => {
    vi.unstubAllGlobals();
    game.save = save;
    game.run = run;
    ui.screen = 'class';
    ui.upgrades = null;
    ui.counting = null;
    ui.toast = null;
  });

  it('lets the player look at everything, and changes nothing of the game', () => {
    game.save = newSave(3);
    game.run = null;
    pickClass('knight');
    const c = hero(game);
    c.towers[SET_ONE_ORDER[0]] = { best: 6, cleared: true, lastDeath: null };
    ui.counting = { id: 1, seconds: 3600, share: 0, waited: 0, shown: true };
    const before = JSON.stringify([game.save, game.run]);
    openUpgrades('gear');
    expect(ui.upgrades?.page).toBe('gear');
    viewUpgrades((u) => (u.page = 'skills'));
    expect(ui.upgrades?.page).toBe('skills');
    // A button that asks first: it can be armed, and stays so when the second press comes too soon.
    let done = 0;
    pressTwice('it', true, () => done++);
    pressTwice('it', true, () => done++);
    expect(done).toBe(0);
    expect(ui.upgrades?.arm?.id).toBe('it');
    expect(ui.toast?.text).toMatch(/being counted/);
    closeUpgrades();
    dockTo('towers');
    go('main');
    for (const press of [() => pickClass('spellwright'), () => travel(SET_ONE_ORDER[1]), startClimb, beginAttempt, resetProgress]) {
      ui.toast = null;
      press();
      expect(ui.toast).not.toBeNull();
      expect(ui.screen).toBe('main');
      expect(JSON.stringify([game.save, game.run])).toBe(before);
    }
    ui.counting = null;
    travel(SET_ONE_ORDER[1]);
    expect(game.run!.towerId).toBe(SET_ONE_ORDER[1]);
  });
});

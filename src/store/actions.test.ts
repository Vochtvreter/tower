// What the page remembers of a climber goes before the next one is shown, whether another climber is picked or
// progress starts over.
import { afterEach, describe, expect, it } from 'vitest';
import { SET_ONE_ORDER, SET_TWO_ORDER } from '../game/data';
import { hero, newSave } from '../game/sim';
import { pickClass, resetProgress } from './actions';
import { closeCodex, codexTower, dockTo, openCodex } from './dock';
import { game, ui } from './state';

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

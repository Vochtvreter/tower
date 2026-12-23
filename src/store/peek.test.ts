// The peek (docs/specs/clown.md, C2 and C3): when the secret climber may come up and how often, that he goes again, and
// that a click on him, and nothing else, finds him for good.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MockInstance } from 'vitest';
import { SUMMIT } from '../game/data';
import { classesShown, hero, newSave } from '../game/sim';
import { SAVE_KEY, parseSave } from '../persist';
import { play } from '../sound';
import { openSettings, pickClass } from './actions';
import { playerThere } from './away';
import { BOW_SECONDS, PEEK_ACTS, PEEK_CHANCE, PEEK_ROLL_SECONDS, PEEK_SECONDS, canPeek, catchPeek, stepPeek } from './peek';
import { game, setTab, ui } from './state';

vi.mock('../sound', async (original) => ({ ...(await original<typeof import('../sound')>()), play: vi.fn() }));

const page = { hidden: false, hasFocus: () => true };
/** What the browser says of a player who asked for less motion. */
const lessMotion = { matches: false };
const stored = new Map<string, string>();
let now = 0;
let luck: MockInstance<() => number>;

/** The loop's turns for a while, half a second apart. */
function watch(seconds: number) {
  for (let i = 0; i < seconds * 2; i++) {
    now += 500;
    stepPeek(0.5);
  }
}

/** How often the dice were rolled in ten minutes. */
function rolls(): number {
  luck.mockClear();
  watch(10 * PEEK_ROLL_SECONDS);
  return luck.mock.calls.length;
}

describe('the peek', () => {
  const save = game.save;
  const run = game.run;

  beforeEach(() => {
    page.hidden = false;
    page.hasFocus = () => true;
    lessMotion.matches = false;
    stored.clear();
    vi.stubGlobal('document', page);
    vi.stubGlobal('localStorage', { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => void stored.set(k, v), removeItem: (k: string) => void stored.delete(k) });
    vi.stubGlobal('matchMedia', () => lessMotion);
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    vi.mocked(play).mockClear();
    setTab('here');
    game.save = newSave(5);
    game.run = null;
    game.away = 0;
    pickClass('knight');
    // Never lucky, unless a test says so.
    luck = vi.spyOn(Math, 'random').mockReturnValue(0.9);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    setTab('checking');
    game.save = save;
    game.run = run;
    delete game.away;
    ui.screen = 'class';
    ui.peek = null;
    ui.settingsOpen = false;
  });

  it('(and the act\'s ending) asks for a player who has the tab in front', () => {
    expect(playerThere()).toBe(true);
    page.hidden = true;
    expect(playerThere()).toBe(false);
  });

  it('rolls once for every minute the player has the main screen in view', () => {
    expect(rolls()).toBe(10);
    // Without a touch the player may still be watching, for a few minutes, with the game in front.
    game.away = 200;
    expect(rolls()).toBe(10);
    // A long gap between two turns is not time watched, however much of it the climb makes up for.
    luck.mockClear();
    for (let i = 0; i < PEEK_ROLL_SECONDS - 1; i++) stepPeek(600);
    expect(luck).not.toHaveBeenCalled();
    stepPeek(600);
    expect(luck).toHaveBeenCalledTimes(1);
  });

  it('never rolls where he could not be seen, or would spoil something', () => {
    const c = hero(game);
    const at = game.run!.towerId;
    const cases: [string, () => void, () => void][] = [
      ['another screen', () => (ui.screen = 'towers'), () => (ui.screen = 'main')],
      ['the Upgrades window', () => (ui.upgrades = {} as typeof ui.upgrades), () => (ui.upgrades = null)],
      ['the Codex', () => (ui.codex = {} as typeof ui.codex), () => (ui.codex = null)],
      ['Settings', () => (ui.settingsOpen = true), () => (ui.settingsOpen = false)],
      ['meditation', () => (ui.meditation = {} as typeof ui.meditation), () => (ui.meditation = null)],
      ['the face-off', () => (ui.faceoff = { vs: true, at: 0, summit: SUMMIT.id }), () => (ui.faceoff = null)],
      ['the Blood Moon rising', () => (ui.bloodMoon = { done: true, at: 0 }), () => (ui.bloodMoon = null)],
      ['the ending', () => (ui.ending = { done: true, at: 0 }), () => (ui.ending = null)],
      ['a count of time away', () => (ui.counting = { id: 1, seconds: 9, share: 0, waited: 0, shown: false }), () => (ui.counting = null)],
      ['a notice', () => (ui.notice = { kind: 'elsewhere' }), () => (ui.notice = null)],
      ['a hidden tab', () => (page.hidden = true), () => (page.hidden = false)],
      ['another tab playing', () => setTab('elsewhere'), () => setTab('here')],
      ['no climb', () => (game.run!.towerId = SUMMIT.id), () => (game.run!.towerId = at)],
      ['a first clear shown at the gate', () => (c.newClear = at), () => delete c.newClear],
      ['a save that cannot be kept', () => (ui.saveWarning = 'Progress is not saving.'), () => (ui.saveWarning = null)],
      ['a camera on its way', () => (ui.cameraNext = 'room'), () => (ui.cameraNext = null)],
      ['a player gone for long', () => (game.away = 1000), () => (game.away = 0)],
      ['a player gone to another window', () => ((game.away = 200), (page.hasFocus = () => false)), () => ((game.away = 0), (page.hasFocus = () => true))],
    ];
    for (const [what, begin, end] of cases) {
      begin();
      expect(canPeek(), what).toBe(false);
      expect(rolls(), what).toBe(0);
      end();
      expect(canPeek(), what).toBe(true);
    }
    // A clear nobody answered, with the climbs going on (a climber set to farm): its card waits in the panel, and hides nothing.
    const phase = game.run!.phase;
    expect(phase).toBe('gate');
    c.newClear = at;
    game.run!.phase = 'fight';
    expect(canPeek()).toBe(true);
    delete c.newClear;
    game.run!.phase = phase;
  });

  it('comes up when the roll is won, looks round, and ducks again', () => {
    luck.mockReturnValue(PEEK_CHANCE);
    watch(3 * PEEK_ROLL_SECONDS);
    expect(ui.peek).toBeNull();
    luck.mockReturnValue(PEEK_CHANCE * 0.99);
    watch(PEEK_ROLL_SECONDS);
    expect(ui.peek).toMatchObject({ at: now, caught: false });
    // One at a time: nothing is rolled while he is up.
    luck.mockClear();
    watch(PEEK_SECONDS - 0.5);
    expect(ui.peek).not.toBeNull();
    watch(0.5);
    expect(ui.peek).toBeNull();
    expect(luck).not.toHaveBeenCalled();
    // He was only seen: nothing of it stays.
    expect(classesShown(game.save)).not.toContain('clown');
    expect(play).not.toHaveBeenCalled();
    // The next one is a full minute's roll away again.
    watch(PEEK_ROLL_SECONDS - 0.5);
    expect(ui.peek).toBeNull();
    watch(0.5);
    expect(ui.peek).not.toBeNull();
  });

  it('goes at once when something covers the main screen', () => {
    luck.mockReturnValue(0);
    watch(PEEK_ROLL_SECONDS);
    expect(ui.peek).not.toBeNull();
    openSettings();
    watch(0.5);
    expect(ui.peek).toBeNull();
  });

  it('is found by a click on him, for good, and takes his bow', () => {
    // (a click with nobody there finds nobody)
    catchPeek();
    expect(classesShown(game.save)).not.toContain('clown');
    luck.mockReturnValue(0);
    watch(PEEK_ROLL_SECONDS + 3);
    const { x } = ui.peek!;
    catchPeek();
    expect(ui.peek).toEqual({ at: now, x, caught: true, acts: 0 });
    expect(classesShown(game.save)).toContain('clown');
    // It is written down at once.
    const read = parseSave(stored.get(SAVE_KEY)!);
    expect(read.kind === 'ok' && read.save.found).toEqual(['clown']);
    // A second click changes nothing: he honks once, does each thing of his act in its turn, and leaves.
    const began: [string, number][] = [];
    vi.mocked(play).mockImplementation((name) => void began.push([name, (now - ui.peek!.at) / 1000]));
    watch(1);
    catchPeek();
    watch(BOW_SECONDS - 1.5);
    expect(ui.peek).toMatchObject({ caught: true, acts: PEEK_ACTS.length });
    watch(0.5);
    expect(ui.peek).toBeNull();
    expect(vi.mocked(play).mock.calls.map(([name]) => name)).toEqual(['honk', ...PEEK_ACTS.map((a) => a.act)]);
    for (const [i, [, at]] of began.entries()) {
      expect(at).toBeGreaterThanOrEqual(PEEK_ACTS[i].at);
      expect(at).toBeLessThan(PEEK_ACTS[i].at + 0.5);
    }
    // Found, he never peeks again.
    expect(rolls()).toBe(0);
  });

  it('only stands there for a player who asked for less motion', () => {
    lessMotion.matches = true;
    luck.mockReturnValue(0);
    watch(PEEK_ROLL_SECONDS);
    catchPeek();
    watch(BOW_SECONDS - 0.5);
    expect(ui.peek).toMatchObject({ caught: true, acts: 0 });
    watch(0.5);
    expect(ui.peek).toBeNull();
    expect(vi.mocked(play).mock.calls).toEqual([['honk']]);
    expect(classesShown(game.save)).toContain('clown');
  });
});

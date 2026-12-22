// Time the game did not play is counted in the background and paid in one go: the page opens at once, nothing of the
// game changes until the pay lands, and whatever becomes of the page meanwhile, the time is paid once and whole.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { payAbsence } from '../game/absence';
import { AWAY_GRACE_MINUTES, SET_ONE_ORDER } from '../game/data';
import { beginClimb, chooseClass, endClimb, enterTower, hero, newGame, noteReached } from '../game/sim';
import type { Game, Save } from '../game/types';
import { SAVE_KEY } from '../persist';
import { settled, workers } from '../testWorkers';

vi.mock('../forecast.worker?worker', () => import('../testWorkers'));

const MIN = 60_000;
const HOUR = 60 * MIN;
const START = Date.UTC(2026, 11, 22, 8);
const STAMP_KEY = 'tower-seen-v1';

/** The browser: what it stores, and whether the page is on show and in front. */
let stored: Map<string, string>;
const page = { hidden: false, focused: true };

/** A knight who has set out before and cleared the first tower. */
function knight(): Save {
  const g = newGame(11);
  chooseClass(g, 'knight');
  enterTower(g);
  g.save.runCount = 3;
  hero(g).level = 12;
  noteReached(g, SET_ONE_ORDER[0], 1, true);
  delete hero(g).newClear;
  return g.save;
}

/** Open the game's page on what the browser holds: the store's modules load afresh, as a page's do. */
async function open() {
  vi.resetModules();
  const state = await import('./state');
  const away = await import('./away');
  const saving = await import('./saving');
  state.setTab('here');
  return { ...state, ...away, ...saving };
}
type Page = Awaited<ReturnType<typeof open>>;

/** What the climber holds, to set two games beside each other. */
const holds = (g: Game) => {
  const c = hero(g);
  return { gold: c.gold, xp: c.xp, mats: c.mats, towers: c.towers, seed: g.save.seed, climbed: c.climbed };
};

/** The game after the stretch from `from` to `to` ms away is paid on the spot. */
function paid(game: Game, from: number, to: number) {
  const copy = structuredClone({ save: game.save, run: game.run });
  const pay = payAbsence(copy, from / 1000, to / 1000);
  return { copy, pay: pay! };
}

/** Turns of the loop until the count is in: how many it took. */
async function land(p: Page): Promise<number> {
  for (let n = 1; n < 500; n++) {
    if (p.watchAway(1 / 60).paid) return n;
    await settled();
  }
  throw new Error('the count never lands');
}

describe('time the game did not play (docs/specs/idle.md, A10 and A11)', () => {
  beforeEach(() => {
    workers.mode = 'play';
    workers.made = [];
    workers.jobs = 0;
    page.hidden = false;
    page.focused = true;
    vi.useFakeTimers({ toFake: ['Date'], now: START });
    stored = new Map();
    vi.stubGlobal('localStorage', {
      get length() {
        return stored.size;
      },
      key: (i: number) => [...stored.keys()][i] ?? null,
      getItem: (k: string) => stored.get(k) ?? null,
      setItem: (k: string, v: string) => void stored.set(k, v),
      removeItem: (k: string) => void stored.delete(k),
    });
    vi.stubGlobal('document', { get hidden() { return page.hidden; }, hasFocus: () => page.focused, title: '', addEventListener: () => {}, querySelector: () => null });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** The browser holds a game left `hours` ago, its player last seen `alone` minutes before that. */
  function leave(hours: number, alone = 0) {
    stored.set(SAVE_KEY, JSON.stringify(knight()));
    const savedAt = START - hours * HOUR;
    stored.set(STAMP_KEY, JSON.stringify({ savedAt, seenAt: savedAt - alone * MIN }));
  }
  const stamp = () => JSON.parse(stored.get(STAMP_KEY)!) as { savedAt: number; seenAt: number };

  it('opens at once after a night, holds the game while its climbs are counted, then pays what the time was worth', async () => {
    leave(9, 5);
    const p = await open();
    const want = paid(p.game, 5 * MIN, 9 * HOUR + 5 * MIN);
    const before = JSON.stringify([p.game.save, p.game.run]);
    expect(p.watchAway(0)).toEqual({ gap: false, paid: false });
    expect(p.ui.counting).toMatchObject({ seconds: 9 * 3600 + 300, share: 0, shown: false });
    await settled();
    p.watchAway(1 / 60);
    expect(p.ui.counting!.share).toBeGreaterThan(0);

    // What would change the game waits, and says so; what only the page shows does not.
    const ran = vi.fn();
    expect(p.act(ran)).toBe(false);
    expect(ran).not.toHaveBeenCalled();
    expect(p.ui.toast?.text).toMatch(/being counted/);
    p.look(ran);
    expect(ran).toHaveBeenCalledTimes(1);
    expect(JSON.stringify([p.game.save, p.game.run])).toBe(before);
    expect(p.ui.away).toBeNull();

    await land(p);
    expect(p.ui.counting).toBeNull();
    expect(holds(p.game)).toEqual(holds(want.copy));
    expect(p.ui.away).toMatchObject({ seconds: 9 * 3600 + 300, gold: want.pay.gold, xp: want.pay.xp, climbs: want.pay.climbs });
    expect(p.act(ran)).toBe(true);
    // Paid once: the browser holds the pay, and the time counts from now.
    expect(stamp().savedAt).toBe(START);
    expect(p.watchAway(1 / 60)).toEqual({ gap: false, paid: false });
    expect(p.ui.counting).toBeNull();
    const again = await open();
    expect(holds(again.game)).toEqual(holds(want.copy));
    again.watchAway(0);
    expect(again.ui.counting).toBeNull();
  });

  it('says that it is counting only when it takes a while, and not for a short absence', async () => {
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
    workers.mode = 'silent';
    leave(9);
    const night = await open();
    night.watchAway(0);
    clock.mockReturnValue(1200);
    night.watchAway(0);
    expect(night.ui.counting!.shown).toBe(false);
    clock.mockReturnValue(1400);
    night.watchAway(0);
    expect(night.ui.counting!.shown).toBe(true);

    leave((AWAY_GRACE_MINUTES - 5) / 60);
    const short = await open();
    short.watchAway(0);
    clock.mockReturnValue(9000);
    short.watchAway(0);
    expect(short.ui.counting!.shown).toBe(false);
    clock.mockRestore();
  });

  it('owes a page closed while it was counting the whole of the time at the next opening', async () => {
    leave(6);
    const left = stamp();
    const first = await open();
    first.watchAway(0);
    await settled();
    first.watchAway(1 / 60);
    // Looking around saves, as closing the page does.
    first.look(() => {});
    first.saveNow();
    expect(stamp()).toEqual(left);

    vi.setSystemTime(START + 2 * HOUR);
    const next = await open();
    const want = paid(next.game, 0, 8 * HOUR);
    await land(next);
    expect(holds(next.game)).toEqual(holds(want.copy));
    expect(next.ui.away!.seconds).toBe(8 * 3600);
  });

  it('lets the count go when another tab takes over, unpaid: the time stays owed there', async () => {
    leave(6);
    const left = stamp();
    const p = await open();
    const before = JSON.stringify(p.game.save);
    p.watchAway(0);
    await settled();
    p.setTab('elsewhere');
    expect(p.watchAway(1 / 60).paid).toBe(false);
    expect(p.ui.counting).toBeNull();
    expect(workers.made.every((w) => w.ended)).toBe(true);
    expect(JSON.stringify(p.game.save)).toBe(before);
    expect(stamp()).toEqual(left);
  });

  it('owes nothing for a reload', async () => {
    leave(30 / 3600);
    const p = await open();
    expect(p.watchAway(0)).toEqual({ gap: false, paid: false });
    expect(p.ui.counting).toBeNull();
    expect(workers.made).toHaveLength(0);
    p.saveNow();
    expect(stamp().savedAt).toBe(START);
  });

  /** A page that is open and in play, its player seen a moment ago. */
  async function playing() {
    leave(0);
    const p = await open();
    p.watchAway(1 / 60);
    p.seen();
    return p;
  }

  it.each(['while it counts', 'after'])('pays a page that was frozen for the time it missed, and greets the player who comes back %s', async (when) => {
    const p = await playing();
    vi.setSystemTime(START + 3 * HOUR);
    const want = paid(p.game, 0, 3 * HOUR);
    // The loop must not also play through the time that is paid.
    expect(p.watchAway(600)).toEqual({ gap: true, paid: false });
    if (when === 'while it counts') p.seen();
    await land(p);
    expect(holds(p.game)).toEqual(holds(want.copy));
    if (when === 'after') {
      expect(p.ui.away).toBeNull();
      p.seen();
    }
    expect(p.ui.away).toMatchObject({ seconds: 3 * 3600, gold: want.pay.gold, climbs: want.pay.climbs });
    // Greeted once: a player who stays is not told again.
    p.closeAway();
    p.seen();
    p.watchAway(1 / 60);
    expect(p.ui.away).toBeNull();
  });

  it('keeps the card of a player who comes back to the Towers tab until it has stood in sight for a minute', async () => {
    const p = await playing();
    const { backAtGate } = await import('./actions');
    p.ui.screen = 'towers';
    let now = START + 3 * HOUR;
    vi.setSystemTime(now);
    p.watchAway(600);
    await land(p);
    p.seen();
    const minutes = (n: number) => {
      for (; n > 0; n--) {
        vi.setSystemTime((now += MIN));
        p.watchAway(60);
      }
    };
    const climb = () => {
      beginClimb(p.game);
      endClimb(p.game);
      backAtGate();
    };
    // The climbs go on behind the tab, and none of them puts away what was never seen.
    minutes(5);
    climb();
    expect(p.ui.away).not.toBeNull();
    p.ui.screen = 'main';
    p.watchAway(1 / 60);
    climb();
    expect(p.ui.away).not.toBeNull();
    minutes(2);
    climb();
    expect(p.ui.away).toBeNull();
  });

  it('counts a computer that falls asleep again while it counts as one absence', async () => {
    const p = await playing();
    vi.setSystemTime(START + 2 * HOUR);
    p.watchAway(600);
    await settled();
    p.watchAway(1 / 60);
    const pool = [...workers.made];
    vi.setSystemTime(START + 7 * HOUR);
    const want = paid(p.game, 0, 7 * HOUR);
    expect(p.watchAway(600).gap).toBe(true);
    expect(pool.every((w) => w.ended)).toBe(true);
    await land(p);
    expect(holds(p.game)).toEqual(holds(want.copy));
    p.seen();
    expect(p.ui.away).toMatchObject({ seconds: 7 * 3600, gold: want.pay.gold });
  });

  it('greets a player who left again before the count was in once they are back, with what came since', async () => {
    leave(9);
    const p = await open();
    p.watchAway(0);
    page.hidden = true;
    p.seen();
    await land(p);
    const first = p.ui.away!;
    expect(first.seconds).toBe(9 * 3600);
    // Hidden for a few minutes: the first notice still stands.
    vi.setSystemTime(START + 5 * MIN);
    p.watchAway(1);
    page.hidden = false;
    p.seen();
    expect(p.ui.away).toBe(first);
  });
});

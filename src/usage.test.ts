import { describe, expect, it } from 'vitest';
import { LOG_CHARS, LOG_MAX, POSTHOG, TIP_READ_MS, USAGE_KEY, VISITOR_KEY, batchBody, clickTarget, clickWords, flushUsage, leaveUsage, notePlace, noteUsage, readLog, setUsageOn, startUsage, tipClosed, tipOpened, usageLog, visitorId } from './usage';
import type { ClickNode, Collector, UsageStorage } from './usage';
import { buildData, buysBetween, collectorFor, forecastData, placeOf } from './store/usage';
import type { CodexView } from './store/state';
import { CLASS_IDS, CLASS_SKILLS, GEAR_LINES } from './game/data';
import type { Forecast } from './game/forecast';
import { chooseClass, hero, newGame } from './game/sim';
import { PIECES, POINT_IDS } from './game/types';

function memory(): UsageStorage & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v), removeItem: (k) => void delete data[k] };
}

/** A clock the test moves by hand. */
function clock(start = 1_000_000) {
  let t = start;
  return { now: () => t, add: (ms: number) => void (t += ms) };
}

function node(tagName: string, attrs: Record<string, string> = {}, text = '', parent: ClickNode | null = null, className = ''): ClickNode {
  return { tagName, getAttribute: (n) => attrs[n] ?? null, textContent: text, parentElement: parent, className };
}

const COLLECTOR: Collector = { url: 'https://collector.test/', key: 'phc_test' };

describe('recording where the player goes', () => {
  it('records each move with where it came from and how long the player stayed', () => {
    const t = clock();
    startUsage({ on: true, place: 'main/tower', context: { width: 1420 }, storage: memory(), collector: null, now: t.now });
    t.add(4000);
    notePlace('main/tower');
    notePlace('upgrades/char', { level: 3 });
    t.add(2500);
    notePlace('upgrades/gear/weapon');
    const log = usageLog();
    expect(log.map((e) => e.kind)).toEqual(['start', 'view', 'view']);
    expect(log[0].data).toEqual({ width: 1420 });
    expect(log[1]).toMatchObject({ place: 'upgrades/char', data: { from: 'main/tower', ms: 4000, level: 3 } });
    expect(log[2]).toMatchObject({ place: 'upgrades/gear/weapon', data: { from: 'upgrades/char', ms: 2500 } });
  });

  it('records nothing while switched off, and keeps what it had', () => {
    const t = clock();
    startUsage({ on: false, place: 'class', context: {}, storage: memory(), collector: null, now: t.now });
    notePlace('main/tower');
    noteUsage('click', { kind: 'control', target: 'button:Upgrades' });
    expect(usageLog()).toEqual([]);
    setUsageOn(true);
    notePlace('main/room');
    setUsageOn(false);
    notePlace('main/tower');
    expect(usageLog().map((e) => e.kind)).toEqual(['start', 'view', 'end']);
  });

  it('drops queued events if another tab opted out before the storage event arrived', () => {
    for (const leave of [true, false]) {
      let consent = true;
      const sent: string[] = [];
      startUsage({ on: true, consent: () => consent, storage: memory(), place: 'a', context: {}, collector: COLLECTOR,
        send: async (_, body) => { sent.push(body); return true; } });
      consent = false;
      if (leave) leaveUsage('closed');
      else flushUsage(true);
      noteUsage('click', { target: 'button' });
      expect(usageLog().map(e => e.kind)).toEqual(['start']);
      consent = true;
      flushUsage(true);
      expect(sent).toEqual([]);
    }
  });

  it('counts a tip as read only when it stayed open', () => {
    const t = clock();
    startUsage({ on: true, place: 'main/tower', context: {}, storage: memory(), collector: null, now: t.now });
    tipOpened('Armor');
    t.add(100);
    tipOpened('Power');
    t.add(TIP_READ_MS + 50);
    tipClosed();
    const tips = usageLog().filter((e) => e.kind === 'tip');
    expect(tips).toHaveLength(1);
    expect(tips[0].data).toEqual({ title: 'Power', ms: TIP_READ_MS + 50 });
  });

  it('keeps the log in the browser, at most LOG_MAX events, and reads it back', () => {
    const store = memory();
    const t = clock();
    startUsage({ on: true, place: 'a', context: {}, storage: store, collector: null, now: t.now });
    for (let i = 0; i < LOG_MAX + 10; i++) notePlace(i % 2 ? 'a' : 'b');
    flushUsage(true);
    const kept = readLog(store.data[USAGE_KEY]);
    expect(kept).toHaveLength(LOG_MAX);
    expect(kept.at(-1)!.kind).toBe('view');
    // The next page load carries on from it.
    startUsage({ on: true, place: 'a', context: {}, storage: store, collector: null, now: t.now });
    expect(usageLog()).toHaveLength(LOG_MAX);
    expect(readLog('not json')).toEqual([]);
    expect(readLog('[{"at":"x"}, {"at": 1, "kind": "view", "place": "a"}]')).toHaveLength(1);
  });

  it('keeps the log small, the oldest events going first: the save shares its storage', () => {
    const t = clock();
    const store = memory();
    const long = { build: 'x'.repeat(1200) };
    startUsage({ on: true, place: 'a', context: {}, storage: store, collector: null, now: t.now });
    for (let i = 0; i < 1000; i++) noteUsage('climb', { ...long, n: i });
    flushUsage(true);
    expect(store.data[USAGE_KEY].length).toBeLessThanOrEqual(LOG_CHARS);
    const kept = readLog(store.data[USAGE_KEY]);
    expect(kept.at(-1)!.data!.n).toBe(999);
    expect(JSON.stringify(kept).length).toBeGreaterThan(LOG_CHARS / 2);
    // A log from before it had a size to keep to is cut as the page loads.
    store.data[USAGE_KEY] = JSON.stringify(Array.from({ length: LOG_MAX }, (_, i) => ({ at: i, kind: 'climb', place: 'a', data: { ...long, n: i } })));
    startUsage({ on: false, place: 'a', context: {}, storage: store, collector: null, now: t.now });
    expect(store.data[USAGE_KEY].length).toBeLessThanOrEqual(LOG_CHARS);
    expect(readLog(store.data[USAGE_KEY]).at(-1)!.data!.n).toBe(LOG_MAX - 1);
  });

  it('writes the log down now and then, not with every batch, and always as the page is left', () => {
    const t = clock();
    const store = memory();
    let writes = 0;
    const put = store.setItem;
    store.setItem = (k, v) => {
      if (k === USAGE_KEY) writes++;
      put(k, v);
    };
    startUsage({ on: true, place: 'a', context: {}, storage: store, collector: COLLECTOR, send: async () => true, now: t.now });
    for (let s = 0; s < 9 * 60; s += 30) {
      notePlace(s % 60 ? 'a' : 'b');
      t.add(30_000);
      flushUsage();
    }
    expect(writes).toBe(0);
    t.add(60_000);
    flushUsage();
    expect(writes).toBe(1);
    notePlace('c');
    leaveUsage('hidden');
    expect(writes).toBe(2);
    expect(readLog(store.data[USAGE_KEY]).at(-1)!.kind).toBe('end');
  });
});

describe('sending', () => {
  it('sends batches in the collector\'s shape, places as screens, and only when due', async () => {
    const t = clock();
    const sent: string[] = [];
    startUsage({ on: true, place: 'main/tower', context: { width: 1 }, storage: memory(), collector: COLLECTOR, send: async (_c, body) => (sent.push(body), true), now: t.now });
    notePlace('upgrades/char');
    flushUsage();
    expect(sent).toHaveLength(0);
    t.add(31_000);
    flushUsage();
    await Promise.resolve();
    expect(sent).toHaveLength(1);
    const body = JSON.parse(sent[0]);
    expect(body.api_key).toBe('phc_test');
    expect(body.batch.map((e: { event: string }) => e.event)).toEqual(['ui_start', '$screen']);
    const screen = body.batch[1];
    expect(screen.properties).toMatchObject({ $screen_name: 'upgrades/char', place: 'upgrades/char', from: 'main/tower', $process_person_profile: false });
    expect(screen.properties.distinct_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(screen.properties.distinct_id).toBe(body.batch[0].properties.distinct_id);
    expect(screen.properties.session).toBe(body.batch[0].properties.session);
    expect(screen.properties.session).not.toBe(screen.properties.distinct_id);
    expect(new Date(screen.timestamp).getTime()).toBe(t.now() - 31_000);
  });

  it('sends what waits when the page is left, drops a batch that fails, and gives up after a few failures', async () => {
    const t = clock();
    let calls = 0;
    startUsage({ on: true, place: 'main/tower', context: {}, storage: memory(), collector: COLLECTOR, send: async () => (calls++, false), now: t.now });
    for (let i = 0; i < 5; i++) {
      notePlace(i % 2 ? 'main/room' : 'main/tower');
      leaveUsage('closed');
      await Promise.resolve();
      await Promise.resolve();
    }
    expect(calls).toBe(3);
  });

  it('keeps one random id for the browser, forgets it when switched off, and makes do without storage', () => {
    const store = memory();
    const id = visitorId(store);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(visitorId(store)).toBe(id);
    store.data[VISITOR_KEY] = 'Garrick';
    expect(visitorId(store)).not.toBe('Garrick');
    const broken: UsageStorage = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
    expect(visitorId(broken)).toMatch(/^[0-9a-f-]{36}$/);
    expect(visitorId(null)).not.toBe(visitorId(null));
    const t = clock();
    startUsage({ on: true, place: 'a', context: {}, storage: store, collector: null, now: t.now });
    const kept = store.data[VISITOR_KEY];
    setUsageOn(false);
    expect(store.data[VISITOR_KEY]).toBeUndefined();
    setUsageOn(true);
    expect(store.data[VISITOR_KEY]).not.toBe(kept);
  });

  it('sends from the live site only, unless asked', () => {
    expect(collectorFor('', 'vochtvreter.github.io', true)).toBe(POSTHOG);
    expect(collectorFor('?notrack', 'vochtvreter.github.io', true)).toBeNull();
    expect(collectorFor('?check=1&notrack', 'vochtvreter.github.io', true)).toBeNull();
    expect(collectorFor('', 'localhost', true)).toBeNull();
    expect(collectorFor('', '127.0.0.1', true)).toBeNull();
    expect(collectorFor('', 'vochtvreter.github.io', false)).toBeNull();
    expect(collectorFor('?track', 'localhost', false)).toBe(POSTHOG);
    expect(POSTHOG.url).toBe('https://eu.i.posthog.com');
  });

  it('makes a body with no person profile, the browser\'s id and the page load\'s', () => {
    const body = JSON.parse(batchBody(COLLECTOR, 'id', 'load', [{ at: 0, kind: 'click', place: 'p', data: { target: 'button:Upgrades' } }]));
    expect(body.api_key).toBe('phc_test');
    expect(body.batch[0]).toEqual({ event: 'ui_click', properties: { distinct_id: 'id', $process_person_profile: false, session: 'load', place: 'p', target: 'button:Upgrades' }, timestamp: '1970-01-01T00:00:00.000Z' });
  });
});

describe('naming clicks', () => {
  it('names a control by its data-track, label or words, numbers left out', () => {
    expect(clickWords('  Climb   again 12s ')).toBe('Climb again #s');
    expect(clickWords('Upgrades 3')).toBe('Upgrades #');
    const bar = node('DIV', {}, '', null, 'build-bar');
    expect(clickTarget(node('SPAN', {}, 'Upgrades', node('BUTTON', {}, 'Upgrades 2', bar)))).toEqual({ kind: 'control', target: 'button:Upgrades #' });
    expect(clickTarget(node('BUTTON', { 'aria-label': 'Speed 4x' }, '4x'))).toEqual({ kind: 'control', target: 'button:Speed #x' });
    expect(clickTarget(node('BUTTON', { 'data-track': 'climb', 'aria-label': 'x' }, 'Climb again'))).toEqual({ kind: 'control', target: 'button:climb' });
    expect(clickTarget(node('DIV', { role: 'tab' }, 'Material bag'))).toEqual({ kind: 'control', target: 'div:Material bag' });
  });

  it('tells a tip from a click that does nothing, and names the dead one by what was hit', () => {
    const chip = node('DIV', { 'data-tip': 'Armor', tabindex: '0' }, '186 Armor', node('DIV', {}, '', null, 'chips'), 'chip');
    expect(clickTarget(node('B', {}, '186', chip))).toEqual({ kind: 'tip', target: 'Armor' });
    const card = node('DIV', {}, '', null, 'gate-card first');
    expect(clickTarget(node('SPAN', {}, 'The Crooked Spire', card, 'gate-title'))).toEqual({ kind: 'dead', target: '.gate-title' });
    expect(clickTarget(node('CANVAS', {}, '', card))).toEqual({ kind: 'dead', target: '.gate-card' });
    expect(clickTarget(node('CANVAS'))).toEqual({ kind: 'dead', target: 'canvas' });
  });
});

describe('where the player is', () => {
  const base = { screen: 'main' as const, camera: 'tower' as const, upgrades: null, settingsOpen: false, meditation: null, notice: null };
  it('names the screen, then what covers it, then the camera', () => {
    expect(placeOf(base)).toBe('main/tower');
    expect(placeOf({ ...base, camera: 'room' })).toBe('main/room');
    expect(placeOf({ ...base, screen: 'towers' })).toBe('towers');
    expect(placeOf({ ...base, faceoff: { vs: false, at: 0, summit: 'summit' } })).toBe('faceoff');
    expect(placeOf({ ...base, bloodMoon: { done: false, at: 0 } })).toBe('bloodmoon');
    expect(placeOf({ ...base, ending: { done: false, at: 0 } })).toBe('ending');
    expect(placeOf({ ...base, screen: 'class', settingsOpen: true })).toBe('settings');
    const upgrades = { page: 'gear', gear: 'bag' } as unknown as typeof base.upgrades;
    expect(placeOf({ ...base, upgrades })).toBe('upgrades/gear/bag');
    expect(placeOf({ ...base, upgrades: { page: 'skills', gear: 'weapon' } as unknown as typeof base.upgrades })).toBe('upgrades/skills');
    const meditation = { screen: 'config' } as unknown as typeof base.meditation;
    expect(placeOf({ ...base, upgrades, meditation })).toBe('meditation/config');
    expect(placeOf({ ...base, meditation: { screen: 'done', view: 'tree' } as unknown as typeof base.meditation })).toBe('meditation/done/tree');
    expect(placeOf({ ...base, meditation: { screen: 'kept', view: 'path' } as unknown as typeof base.meditation })).toBe('meditation/kept');
    expect(placeOf({ ...base, notice: { kind: 'elsewhere' }, settingsOpen: true })).toBe('notice/elsewhere');
    expect(placeOf({ ...base, codex: { tab: 'handbook' } as unknown as CodexView })).toBe('codex/handbook');
    expect(placeOf(base, true)).toBe('away');
  });
});

describe('how the game plays', () => {
  it('names the build with every event it is sent with', () => {
    const body = JSON.parse(batchBody(COLLECTOR, 'id', 'load', [{ at: 0, kind: 'buy', place: 'upgrades/gear/weapon', data: { what: 'gear', id: 'edge', to: 3 } }], 'abc1234'));
    expect(body.batch[0].event).toBe('ui_buy');
    expect(body.batch[0].properties).toMatchObject({ build: 'abc1234', what: 'gear', id: 'edge', to: 3 });
  });

  it('writes every class\'s build as plain figures: points, tiers, every gear line, every skill', () => {
    for (const id of CLASS_IDS) {
      const g = newGame();
      chooseClass(g, id);
      const c = hero(g);
      const line = GEAR_LINES[id][0].id;
      c.ranks[line] = 4;
      const data = buildData(c);
      for (const p of POINT_IDS) expect(data[`pt_${p}`]).toBe(c.points[p]);
      for (const piece of PIECES) expect(data[`tier_${piece}`]).toBe(c.tiers[piece]);
      for (const l of GEAR_LINES[id]) expect(data[`gear_${l.id}`]).toBe(c.ranks[l.id] ?? 0);
      for (const skill of CLASS_SKILLS[id]) expect(data[`skill_${skill}`]).toBe(1);
      expect(data.gear_ranks).toBe(4);
      expect(data.skill_ranks).toBe(5);
      expect(data.alters).toBe('');
      // Only plain values: PostHog takes them as they are.
      for (const v of Object.values(data)) expect(['string', 'number', 'boolean']).toContain(typeof v);
    }
  });

  it('sets a climb beside its forecast: how many forecast climbs ended as soon or sooner', () => {
    // Ten climbs of the first tower: two fell in the first room, three in the fourth, four in the sixth, one cleared.
    const ends = new Array<number>(100).fill(0);
    ends[0] = 2;
    ends[3] = 3;
    ends[5] = 4;
    const f = { towerId: 'crooked', climbs: 10, clears: 1, depth: 5.5, totalRooms: 99, seconds: 120, ends } as Forecast;
    ends[99] = 1;
    const early = forecastData(f, 0.4, false);
    expect(early).toMatchObject({ fc_climbs: 10, fc_clear: 0.1, fc_depth: 5.5, fc_worse: 0.2, fc_gap: -5.1 });
    expect(forecastData(f, 3.9, false).fc_worse).toBe(0.5);
    expect(forecastData(f, 50, false).fc_worse).toBe(0.9);
    expect(forecastData(f, 99.5, true).fc_worse).toBe(1);
    expect(early.fc_floor).toBeGreaterThanOrEqual(1);
  });

  it('reads what was bought from how the climber changed', () => {
    const was = { classId: 'knight', level: 3, trained: 1, skillRanks: { bash: 2 }, skills: ['a', 'b'], ranks: { edge: 2 }, tiers: { weapon: 0, offhand: 0, armor: 0 }, perks: {} };
    expect(buysBetween(was, was)).toEqual([]);
    const now = { ...was, level: 4, trained: 2, skillRanks: { bash: 3, cry: 2 }, skills: ['a', 'b', 'rend'], ranks: { edge: 3, guard: 1 }, tiers: { weapon: 1, offhand: 0, armor: 0 }, perks: { eye: 1 } };
    expect(buysBetween(was, now)).toEqual([
      { what: 'level', id: 'level', to: 4, n: 1 },
      { what: 'train', id: 'train', to: 2, n: 1 },
      { what: 'skill', id: 'bash', to: 3, n: 1 },
      { what: 'skill', id: 'cry', to: 2, n: 1 },
      { what: 'alter', id: 'rend', to: 1, n: 1 },
      { what: 'gear', id: 'edge', to: 3, n: 1 },
      { what: 'gear', id: 'guard', to: 1, n: 1 },
      { what: 'tier', id: 'weapon', to: 1, n: 1 },
      { what: 'perk', id: 'eye', to: 1, n: 1 },
    ]);
    // Several at once (Level up ×N, a line's Max) are one event each, saying how many.
    expect(buysBetween(was, { ...was, level: 7, ranks: { edge: 6 } })).toEqual([
      { what: 'level', id: 'level', to: 7, n: 4 },
      { what: 'gear', id: 'edge', to: 6, n: 4 },
    ]);
  });
});

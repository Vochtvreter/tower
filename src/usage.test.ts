import { describe, expect, it } from 'vitest';
import { LOG_MAX, TIP_READ_MS, USAGE_KEY, batchBody, clickTarget, clickWords, flushUsage, leaveUsage, notePlace, noteUsage, readLog, setUsageOn, startUsage, tipClosed, tipOpened, usageLog } from './usage';
import type { ClickNode, Collector, UsageStorage } from './usage';
import { placeOf } from './store/usage';

function memory(): UsageStorage & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v) };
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
    expect(screen.properties.distinct_id).toBe(body.batch[0].properties.distinct_id);
    expect(new Date(screen.timestamp).getTime()).toBe(t.now() - 31_000);
  });

  it('sends what waits when the page is left, and gives up on a collector that keeps failing', async () => {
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

  it('makes a body with no person profile and a session id only', () => {
    const body = JSON.parse(batchBody(COLLECTOR, 'abc', [{ at: 0, kind: 'click', place: 'p', data: { target: 'button:Upgrades' } }]));
    expect(body.batch[0]).toEqual({ event: 'ui_click', properties: { distinct_id: 'abc', $session_id: 'abc', $process_person_profile: false, place: 'p', target: 'button:Upgrades' }, timestamp: '1970-01-01T00:00:00.000Z' });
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
    expect(placeOf({ ...base, screen: 'class', settingsOpen: true })).toBe('settings');
    const upgrades = { page: 'gear', gear: 'bag' } as unknown as typeof base.upgrades;
    expect(placeOf({ ...base, upgrades })).toBe('upgrades/gear/bag');
    expect(placeOf({ ...base, upgrades: { page: 'skills', gear: 'weapon' } as unknown as typeof base.upgrades })).toBe('upgrades/skills');
    const meditation = { screen: 'config' } as unknown as typeof base.meditation;
    expect(placeOf({ ...base, upgrades, meditation })).toBe('meditation/config');
    expect(placeOf({ ...base, notice: { kind: 'elsewhere' }, settingsOpen: true })).toBe('notice/elsewhere');
    expect(placeOf(base, true)).toBe('away');
  });
});

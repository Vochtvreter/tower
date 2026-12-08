/**
 * Usage tracking: where the player goes in the UI (screens, windows, pages, the camera) and how long they
 * stay, what they click (and click on that does nothing), which tips they stop to read and how climbs end,
 * so the layout can be judged by how it is used (docs/usage-tracking.md). Kept in this browser (copied out
 * from Settings) and, when the build names a collector (`VITE_USAGE_URL`, `VITE_USAGE_KEY`), sent there in
 * batches. Nothing personal: no save, no typed text, no lasting id (a random one for each page load).
 *
 * Nothing here changes the page: it listens, keeps a log and sends it, so it stays out of the frames the
 * game draws (docs/graphics-performance.md).
 */

export type UsageKind = 'start' | 'view' | 'click' | 'tip' | 'climb' | 'end';
export type UsageData = Record<string, string | number | boolean>;

export interface UsageEvent {
  /** When it happened, in ms since the epoch. */
  at: number;
  kind: UsageKind;
  /** Where the player was (`placeOf` in store/usage.ts), e.g. `main/tower` or `upgrades/gear/bag`. */
  place: string;
  data?: UsageData;
}

/** Where batches are sent: a PostHog project (docs/usage-tracking.md). Both are public values in the built page. */
export interface Collector {
  url: string;
  key: string;
}

/** Events kept in this browser, the newest last. */
export const LOG_MAX = 2000;
/** Events waiting to be sent at most; older ones are dropped while the collector cannot be reached. */
const PENDING_MAX = 500;
/** A batch is sent this often (ms), or sooner once this many events wait. */
const FLUSH_MS = 30_000;
const FLUSH_COUNT = 40;
/** After this many failed sends in a row, nothing more is sent until the page is loaded again. */
const MAX_FAILURES = 3;
/** A tip counts as read once it has been open this long (ms); a pointer passing over it is not reading. */
export const TIP_READ_MS = 700;
export const USAGE_KEY = 'tower-usage-v1';

/** A storage the log is kept in (localStorage in the browser, a stand-in in tests). */
export interface UsageStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Sends one batch; resolves to whether it arrived. */
export type Send = (collector: Collector, body: string) => Promise<boolean>;

interface State {
  on: boolean;
  session: string;
  place: string;
  placeSince: number;
  log: UsageEvent[];
  pending: UsageEvent[];
  lastFlush: number;
  failures: number;
  sending: boolean;
  tip: { title: string; at: number } | null;
  /** The log has changed since it was last kept. */
  dirty: boolean;
  storage: UsageStorage | null;
  collector: Collector | null;
  send: Send;
  now: () => number;
}

const state: State = {
  on: false,
  session: '',
  place: '',
  placeSince: 0,
  log: [],
  pending: [],
  lastFlush: 0,
  failures: 0,
  sending: false,
  tip: null,
  dirty: false,
  storage: null,
  collector: null,
  send: sendBatch,
  now: () => Date.now(),
};

function randomId(): string {
  const bytes = new Uint8Array(8);
  globalThis.crypto?.getRandomValues?.(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** The log kept in this browser, read back; anything odd in it is dropped. */
export function readLog(raw: string | null): UsageEvent[] {
  try {
    const got = JSON.parse(raw ?? '[]');
    return Array.isArray(got) ? got.filter((e) => e && typeof e.at === 'number' && typeof e.kind === 'string' && typeof e.place === 'string').slice(-LOG_MAX) : [];
  } catch {
    return [];
  }
}

function keep() {
  if (!state.dirty) return;
  state.dirty = false;
  try {
    state.storage?.setItem(USAGE_KEY, JSON.stringify(state.log));
  } catch {
    /* storage full or unavailable: the log lives until the page closes */
  }
}

function record(kind: UsageKind, data?: UsageData, place = state.place) {
  if (!state.on) return;
  const e: UsageEvent = { at: state.now(), kind, place, ...(data ? { data } : {}) };
  state.log.push(e);
  state.dirty = true;
  if (state.log.length > LOG_MAX) state.log.splice(0, state.log.length - LOG_MAX);
  if (state.collector && state.failures < MAX_FAILURES) {
    state.pending.push(e);
    if (state.pending.length > PENDING_MAX) state.pending.splice(0, state.pending.length - PENDING_MAX);
  }
}

/**
 * Start recording (once, at load). `context` is what the session starts with
 * (window size, how far the player is), so events can be grouped by it.
 */
export function startUsage(opts: { on: boolean; place: string; context: UsageData; storage: UsageStorage | null; collector: Collector | null; send?: Send; now?: () => number }) {
  state.storage = opts.storage;
  state.collector = opts.collector;
  state.send = opts.send ?? sendBatch;
  state.now = opts.now ?? (() => Date.now());
  state.session = randomId();
  state.log = readLog(safeGet(opts.storage));
  state.pending = [];
  state.failures = 0;
  state.place = opts.place;
  state.placeSince = state.now();
  state.lastFlush = state.now();
  state.on = opts.on;
  record('start', opts.context);
}

function safeGet(storage: UsageStorage | null): string | null {
  try {
    return storage?.getItem(USAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

/** Switch recording on or off (the Settings switch). Off, nothing waiting is sent; the log already kept stays. */
export function setUsageOn(on: boolean) {
  if (on === state.on) return;
  if (!on) {
    record('end', { why: 'off', ms: state.now() - state.placeSince });
    state.pending = [];
    keep();
  }
  state.on = on;
  state.placeSince = state.now();
  if (on) record('start', { why: 'on' });
}

/** Note where the player is now; a move is recorded with where they came from and how long they stayed there. */
export function notePlace(place: string, data?: UsageData) {
  if (place === state.place) return;
  const now = state.now();
  const from = state.place;
  const ms = now - state.placeSince;
  state.place = place;
  state.placeSince = now;
  record('view', { from, ms, ...data });
}

export function currentPlace(): string {
  return state.place;
}

/** Record something that happened where the player is (a climb ending, say). */
export function noteUsage(kind: 'climb' | 'click', data: UsageData) {
  record(kind, data);
}

/** A tip opened; the one before it, if it was open long enough to be read, is recorded. */
export function tipOpened(title: string) {
  tipClosed();
  state.tip = { title, at: state.now() };
}

export function tipClosed() {
  const tip = state.tip;
  if (!tip) return;
  state.tip = null;
  const ms = state.now() - tip.at;
  if (ms >= TIP_READ_MS) record('tip', { title: tip.title, ms });
}

/* ------------------------------------------------------------------ */
/* Clicks                                                              */
/* ------------------------------------------------------------------ */

/** The little of a DOM element that naming a click needs (a stand-in in tests). */
export interface ClickNode {
  tagName: string;
  getAttribute(name: string): string | null;
  textContent: string | null;
  parentElement: ClickNode | null;
  className?: unknown;
}

const CONTROLS = new Set(['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA', 'LABEL', 'SUMMARY']);
const CONTROL_ROLES = new Set(['button', 'tab', 'link', 'checkbox', 'radio', 'slider', 'option', 'menuitem', 'switch']);

/** Words a click is named by: spaces collapsed, numbers as `#` (counts and prices change), at most 48 characters. */
export function clickWords(text: string): string {
  return text.replace(/\s+/g, ' ').replace(/\d[\d,.]*/g, '#').trim().slice(0, 48);
}

/**
 * What a click landed on: a `control` (a button, tab, link or field) by its
 * `data-track`, label or words; a `tip` (something that explains itself on
 * hover, `data-tip`); or `dead`, nothing that answers a click, named by the
 * class of what was hit, which is what shows where players expect a control.
 */
export function clickTarget(node: ClickNode | null): { kind: 'control' | 'tip' | 'dead'; target: string } {
  let tip: ClickNode | null = null;
  let hit: ClickNode | null = null;
  for (let el = node; el; el = el.parentElement) {
    const role = el.getAttribute('role');
    if (CONTROLS.has(el.tagName) || (role && CONTROL_ROLES.has(role))) {
      const name = el.getAttribute('data-track') ?? el.getAttribute('aria-label') ?? el.textContent ?? '';
      return { kind: 'control', target: `${el.tagName.toLowerCase()}:${clickWords(name) || '?'}` };
    }
    if (!tip && el.getAttribute('data-tip') !== null) tip = el;
    if (!hit && typeof el.className === 'string' && el.className.trim()) hit = el;
  }
  if (tip) return { kind: 'tip', target: clickWords(tip.getAttribute('data-tip') ?? '') || '?' };
  const cls = hit && typeof hit.className === 'string' ? hit.className.trim().split(/\s+/)[0] : '';
  return { kind: 'dead', target: cls ? `.${cls}` : (node?.tagName.toLowerCase() ?? '?') };
}

/* ------------------------------------------------------------------ */
/* Sending                                                             */
/* ------------------------------------------------------------------ */

/**
 * A batch in the shape PostHog's `/batch/` takes: places as screens (so its
 * Paths follow them), everything else as its own event, all without a person
 * profile and tied together by the page load's random id.
 */
export function batchBody(collector: Collector, session: string, events: UsageEvent[]): string {
  const batch = events.map((e) => {
    const event = e.kind === 'view' ? '$screen' : `ui_${e.kind}`;
    const properties: Record<string, unknown> = { distinct_id: session, $session_id: session, $process_person_profile: false, place: e.place, ...e.data };
    if (e.kind === 'view') properties.$screen_name = e.place;
    return { event, properties, timestamp: new Date(e.at).toISOString() };
  });
  return JSON.stringify({ api_key: collector.key, batch });
}

async function sendBatch(collector: Collector, body: string): Promise<boolean> {
  try {
    const res = await fetch(`${collector.url.replace(/\/$/, '')}/batch/`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: body.length < 60_000 });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Keep the log and send what waits, if it is time (`force` when the page is
 * being left). Called from the game loop, which runs in a background tab too.
 */
export function flushUsage(force = false) {
  const now = state.now();
  if (!force && now - state.lastFlush < FLUSH_MS && state.pending.length < FLUSH_COUNT) return;
  state.lastFlush = now;
  keep();
  const collector = state.collector;
  if (!collector || state.sending || !state.pending.length || state.failures >= MAX_FAILURES) return;
  const events = state.pending.splice(0, state.pending.length);
  state.sending = true;
  void state.send(collector, batchBody(collector, state.session, events)).then((ok) => {
    state.sending = false;
    if (ok) state.failures = 0;
    else if (++state.failures < MAX_FAILURES) state.pending.unshift(...events.slice(-(PENDING_MAX - state.pending.length)));
  });
}

/** The page is being left or hidden: say how long the player was where they were, and send what waits. */
export function leaveUsage(why: 'hidden' | 'closed') {
  tipClosed();
  record('end', { why, ms: state.now() - state.placeSince });
  flushUsage(true);
}

/** The log kept in this browser, as text to copy (Settings), for `scripts/usage-report.cjs`. */
export function usageLogText(): string {
  return JSON.stringify(state.log);
}

/** The log kept in this browser (tests). */
export function usageLog(): readonly UsageEvent[] {
  return state.log;
}

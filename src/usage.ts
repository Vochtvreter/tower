/**
 * Usage tracking: where the player goes in the UI (screens, windows, pages, the camera) and how long they
 * stay, what they click (and click on that does nothing), which tips they stop to read, and how the game
 * plays for them (every climb with its forecast and build, what they buy, attempts on the final boss, the
 * rift and time away), so the layout and the tuning can be judged by how the game is played
 * (docs/usage-tracking.md). Kept in this browser (copied out
 * from Settings) and sent in batches to the game's PostHog project (`POSTHOG`, from the live site only:
 * `collectorFor` in store/usage.ts). Anonymous: a random id for this browser (`visitorId`), no save, no
 * typed text, no names, and no person profiles in PostHog.
 *
 * Nothing here changes the page: it listens, keeps a log and sends it, so it stays out of the frames the
 * game draws (docs/graphics-performance.md).
 */

export type UsageKind = 'start' | 'view' | 'click' | 'tip' | 'climb' | 'final' | 'buy' | 'rift' | 'pentagram' | 'alchemy' | 'merchant' | 'plan' | 'back' | 'end';
/** The kinds that say how the game plays (store/usage.ts), which `noteUsage` takes beside a click. */
export type PlayKind = 'climb' | 'final' | 'buy' | 'rift' | 'pentagram' | 'alchemy' | 'merchant' | 'plan' | 'back';
export type UsageData = Record<string, string | number | boolean>;

export interface UsageEvent {
  /** When it happened, in ms since the epoch. */
  at: number;
  kind: UsageKind;
  /** Where the player was (`placeOf` in store/usage.ts), e.g. `main/tower` or `upgrades/gear/bag`. */
  place: string;
  data?: UsageData;
}

/** Where batches are sent: a PostHog project (docs/usage-tracking.md). */
export interface Collector {
  url: string;
  key: string;
}

/**
 * The game's PostHog project, on EU Cloud: the one place its host and key are
 * named. The key is the project's public one, which can only send events (it
 * cannot read them), so it is meant to ship in the page. The project discards
 * client IPs.
 */
export const POSTHOG: Collector = { url: 'https://eu.i.posthog.com', key: 'phc_xJzTqAdb6eevUJeaiqt92coJH9Qa77AjMxueBcnL63hP' };

/** Events kept in this browser, the newest last. */
export const LOG_MAX = 2000;
/**
 * The log kept takes at most this many characters of the browser's storage, the oldest events going first. The save
 * shares that storage, and Safari holds 2.5 million characters in all: two thousand climbs with their builds were as many.
 */
export const LOG_CHARS = 200_000;
/**
 * The log is written down this often (ms), and when the page is left. Chrome writes a page's storage to the disk at a
 * limited rate, everything in turn: a large log written with every batch kept the save waiting for minutes, and a
 * browser that crashed lost them.
 */
const KEEP_MS = 10 * 60_000;
/** Events waiting to be sent at most; older ones are dropped while the collector cannot be reached. */
const PENDING_MAX = 500;
/** A batch is sent this often (ms), or sooner once this many events wait. */
const FLUSH_MS = 30_000;
const FLUSH_COUNT = 40;
/** After this many failed sends, nothing more is sent until the page is loaded again (a failed batch is dropped, not retried). */
const MAX_FAILURES = 3;
/** A tip counts as read once it has been open this long (ms); a pointer passing over it is not reading. */
export const TIP_READ_MS = 700;
export const USAGE_KEY = 'tower-usage-v1';
/** Where this browser's random id is kept (`visitorId`). */
export const VISITOR_KEY = 'tower-usage-id';

/** A storage the log is kept in (localStorage in the browser, a stand-in in tests). */
export interface UsageStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

/** Sends one batch; resolves to whether it arrived. */
export type Send = (collector: Collector, body: string) => Promise<boolean>;

interface State {
  on: boolean;
  consent?: () => boolean;
  /** This browser's random id (`visitorId`): PostHog's `distinct_id`. */
  visitor: string;
  /** A random id for this page load, so one visit's events can be told from the next. */
  session: string;
  /** The build of the game that is playing, sent with every event: tuning changes from build to build. */
  build: string;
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
  lastKept: number;
  storage: UsageStorage | null;
  collector: Collector | null;
  send: Send;
  now: () => number;
}

const state: State = {
  on: false,
  visitor: '',
  session: '',
  build: '',
  place: '',
  placeSince: 0,
  log: [],
  pending: [],
  lastFlush: 0,
  failures: 0,
  sending: false,
  tip: null,
  dirty: false,
  lastKept: 0,
  storage: null,
  collector: null,
  send: sendBatch,
  now: () => Date.now(),
};

/** A random UUID (version 4). */
export function randomUuid(): string {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === 'function') return c.randomUUID();
  const b = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(b);
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * This browser's id: a random UUID made on the first visit and kept in
 * storage, or one for this page load alone where storage cannot be used.
 * It says nothing about the player; it only ties their visits together.
 */
export function visitorId(storage: UsageStorage | null): string {
  try {
    const kept = storage?.getItem(VISITOR_KEY);
    if (kept && UUID.test(kept)) return kept;
    const made = randomUuid();
    storage?.setItem(VISITOR_KEY, made);
    return made;
  } catch {
    return randomUuid();
  }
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

/** Write the log down, within its room (`LOG_CHARS`). */
function keep() {
  state.lastKept = state.now();
  if (!state.dirty) return;
  state.dirty = false;
  let text = JSON.stringify(state.log);
  while (text.length > LOG_CHARS) {
    state.log.splice(0, Math.ceil(state.log.length / 10));
    text = JSON.stringify(state.log);
  }
  try {
    state.storage?.setItem(USAGE_KEY, text);
  } catch {
    /* storage full or unavailable: the log lives until the page closes */
  }
}

/** A suspended page can resume or leave before receiving a storage event. */
function allowed(): boolean {
  if (!state.on) return false;
  if (!state.consent || state.consent()) return true;
  state.on = false;
  state.pending = [];
  state.visitor = '';
  state.tip = null;
  state.dirty = false;
  return false;
}

function record(kind: UsageKind, data?: UsageData, place = state.place) {
  if (!allowed()) return;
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
export function startUsage(opts: { on: boolean; consent?: () => boolean; place: string; context: UsageData; storage: UsageStorage | null; collector: Collector | null; build?: string; send?: Send; now?: () => number }) {
  state.consent = opts.consent;
  state.storage = opts.storage;
  state.collector = opts.collector;
  state.send = opts.send ?? sendBatch;
  state.now = opts.now ?? (() => Date.now());
  state.session = randomUuid();
  state.build = opts.build ?? '';
  state.visitor = opts.on ? visitorId(opts.storage) : '';
  const kept = safeGet(opts.storage);
  state.log = readLog(kept);
  // A log from before it had a size to keep to is cut at once: the save needs the room.
  if (kept && kept.length > LOG_CHARS) {
    state.dirty = true;
    keep();
  }
  state.lastKept = state.now();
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
    state.visitor = '';
    state.tip = null;
    keep();
    // Switched off, the browser's id is forgotten; switched on again, it gets a new one.
    try {
      state.storage?.removeItem?.(VISITOR_KEY);
    } catch {
      /* nothing kept to forget */
    }
  } else state.visitor = visitorId(state.storage);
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

/** Record something that happened where the player is (a click, a climb ending, something bought). */
export function noteUsage(kind: PlayKind | 'click', data: UsageData) {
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
 * profile, tied to the browser's random id (`distinct_id`) and the page
 * load's (`session`).
 */
export function batchBody(collector: Collector, visitor: string, session: string, events: UsageEvent[], build = ''): string {
  const batch = events.map((e) => {
    const event = e.kind === 'view' ? '$screen' : `ui_${e.kind}`;
    const properties: Record<string, unknown> = { distinct_id: visitor, $process_person_profile: false, session, place: e.place, ...(build ? { build } : {}), ...e.data };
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
 * Send what waits and write the log down, each if it is time (`force` when the page is
 * being left). Called from the game loop, which runs in a background tab too.
 */
export function flushUsage(force = false) {
  const now = state.now();
  if (!force && now - state.lastFlush < FLUSH_MS && state.pending.length < FLUSH_COUNT) return;
  if (!allowed()) return;
  state.lastFlush = now;
  if (force || now - state.lastKept >= KEEP_MS) keep();
  const collector = state.collector;
  // Leaving the page, the last batch goes even while another is on its way.
  if (!collector || (state.sending && !force) || !state.pending.length || state.failures >= MAX_FAILURES) return;
  const events = state.pending.splice(0, state.pending.length);
  state.sending = true;
  // Fire and forget: a batch that does not arrive is dropped, and a few failures stop the sending.
  void state.send(collector, batchBody(collector, state.visitor, state.session, events, state.build)).then((ok) => {
    state.sending = false;
    if (!ok) state.failures++;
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

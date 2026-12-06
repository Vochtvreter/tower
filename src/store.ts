import { useEffect, useState } from 'preact/hooks';
import { classOpen } from './game/data';
import type { MeditationMode } from './game/optimize';
import { beginClimb, chooseClass, enterTower, hero, recordClimb, heroStats, idleAtGate, newSave, ruleHere, retreat, step, touchGate, towerOpen } from './game/sim';
import type { Character, ClassId, Game, HeroStats, Item, Save, Slot, StatId } from './game/types';
import { SLOTS, STAT_IDS } from './game/types';
import { claimMilestones } from './milestones';
import type { Milestone } from './milestones';
import { DEFAULT_SETTINGS, readSettings, viewAfter } from './settings';
import type { Settings, View } from './settings';
import { initAudio } from './audio';
import { SAVE_KEY, backUp, readSave } from './persist';
import type { SaveStorage } from './persist';
import { claimTab } from './tabLock';
import type { TabState } from './tabLock';
import { initMusic, setMusic, setTune } from './music';
import { initSound, play, setSoundEnabled } from './sound';
import { soundSnap, soundsSince } from './soundEvents';
import { musicGain, tuneFor } from './tunes';
import { MIN_H, MIN_W, computeLayout } from './ui/stage';

const SETTINGS_KEY = 'tower-settings-v1';
const DT = 1 / 60;
/** Further behind than this (in game seconds), the climb catches up in the bigger steps forecasts use. */
const CATCH_UP_AFTER = 1;
const CATCH_UP_DT = 0.05;
/** Milliseconds a visible tab spends catching up per frame; the rest waits for the next frames, so the page never freezes. */
const CATCH_UP_BUDGET_MS = 8;
/** Real seconds of absence that are made up for at most. */
const MAX_AWAY = 600;

export type Screen = 'main' | 'class' | 'towers';
export type Camera = View;
/**
 * Waking a camera layer out of view, a step a frame: it is `drawn` while the
 * browser still skips it (asleep), then `shown`: styled and painted at
 * opacity 0, and held. A layer that needs drawing again once shown (`stale`)
 * is `redrawn` in a frame of its own.
 */
export type WakeStep = 'asleep' | 'drawn' | 'shown' | 'stale' | 'redrawn';
/** What the progress chart plots for each climb. */
export type ProgressMetric = 'floor' | 'gold' | 'xp';

/** A build being tried out in the planner. Items are kept by id, and a better find of a kind keeps the id of the one it replaces. */
export interface Plan {
  points: Record<StatId, number>;
  skills: string[];
  items: Partial<Record<Slot, number>>;
}

/** A floating hint shown next to whatever the pointer is over. */
export type Tip =
  | { kind: 'item'; item: Item; where: 'worn' | 'owned' | 'loot'; x: number; y: number; w: number; h: number }
  | { kind: 'text'; title: string; body: string; x: number; y: number; w: number; h: number };

/** The browser's storage, or null where it cannot be reached at all (some private modes). */
export function storage(): SaveStorage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/**
 * Something that stops the game and covers it until the player deals with it.
 * While one is up the climb stands still and nothing is saved.
 * - `newer`: the stored save is from a newer version of the game; this copy must not touch it.
 * - `broken`: the stored save could not be read. It is backed up (`backupKey`) or, if even that failed, left in place.
 * - `elsewhere`: another tab is playing (see tabLock.ts).
 * - `crash`: the game hit an error it cannot go on from.
 */
export type Notice =
  | { kind: 'newer'; raw: string }
  | { kind: 'broken'; raw: string; backupKey: string | null }
  | { kind: 'elsewhere' }
  | { kind: 'crash'; message: string };

function load(): { save: Save | null; notice: Notice | null } {
  const store = storage();
  const read = readSave(store);
  if (read.kind === 'ok') return { save: read.save, notice: null };
  if (read.kind === 'newer') return { save: null, notice: { kind: 'newer', raw: read.raw } };
  if (read.kind === 'broken') return { save: null, notice: { kind: 'broken', raw: read.raw, backupKey: backUp(store, read.raw, Date.now()) } };
  return { save: null, notice: null };
}

function freshSave(): Save {
  return newSave((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
}

function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? readSettings(JSON.parse(raw)) : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/** Preferences for this browser (see settings.ts). They outlive a progress reset. */
export const settings: Settings = loadSettings();

const loaded = load();

export const game: Game = { save: loaded.save ?? freshSave(), run: null };
if (game.save.classId) enterTower(game);

/** Whether this tab is the one playing (see tabLock.ts). */
let tab: TabState = 'checking';

export const ui = {
  screen: (game.save.classId ? 'main' : 'class') as Screen,
  camera: 'tower' as Camera,
  /** Where the camera has been asked to move (moveCamera), or null. It moves once that layer has woken. */
  cameraNext: null as Camera | null,
  /** The layer waking up out of view before the camera moves to it (stepCamera, MainScreen.tsx), or null. */
  waking: null as { to: Camera; step: WakeStep } | null,
  /** The row of the skill tree the planner describes, or null to let it pick one. */
  treeRow: null as number | null,
  /** How many of the last climbs the progress chart shows; 0 for every one kept. */
  progressWindow: 25,
  /** What the progress chart plots. */
  progressMetric: 'floor' as ProgressMetric,
  /** The tower whose climbs the progress chart shows, or null for the one the climber is at. */
  progressTower: null as string | null,
  tip: null as Tip | null,
  toast: null as { id: number; text: string; tone: 'good' | 'bad' } | null,
  confirmReset: false,
  /** The climber's level when the current (or last) climb set off. */
  climbStart: null as { level: number } | null,
  /** Firsts reached by the climb that just ended, for the gate card. */
  milestones: [] as Milestone[],
  /** Whether the tower map's key is open; null until the player chooses, when it shows for the first few climbs only. */
  legendOpen: null as boolean | null,
  /** How the game is laid out in the current window (see ui/stage.ts). */
  layout: computeLayout(MIN_W, MIN_H),
  /** The planner window's draft build, or null while the window is closed. */
  planner: null as Plan | null,
  /** How many runs the planner simulates for each build. */
  plannerRuns: 500,
  /** Plans set aside in the planner to compare with one another. Not saved. */
  kept: [] as Plan[],
  /** The settings window is open. */
  settingsOpen: false,
  /**
   * The meditation screen, while it is open (src/meditating.ts): which part
   * shows and what to meditate on. The climb waits at the gate meanwhile.
   */
  meditation: null as { screen: 'idle' | 'config' | 'run' | 'done'; mode: MeditationMode; towerId: string; depth: 'brief' | 'deep' | 'long' } | null,
  /** A secret climber just found, welcomed (confetti) the next time the class screen shows. */
  arrived: null as ClassId | null,
  /** What stops the game until the player deals with it, if anything. */
  notice: loaded.notice as Notice | null,
};

/** The game moves on and saves only in the playing tab, and only while nothing stops it. */
function live(): boolean {
  return tab === 'here' && !ui.notice;
}

const listeners = new Set<() => void>();

/**
 * Counts redraws for any reason but the climb moving on by a frame: player
 * actions, tips, toasts, arriving forecasts. Parts of the page that do not
 * show the climb itself can skip a redraw while it stays the same.
 */
let changes = 0;

export function changeCount(): number {
  return changes;
}

/**
 * The save as text, for telling whether anything a held part of the page
 * shows has changed. The seed is left out: it is the luck's state, moves on
 * every hit of a fight, and nothing on screen shows it.
 */
export function saveShown(): string {
  if (!saveText || saveText.draw !== draws || saveText.save !== game.save) saveText = { draw: draws, save: game.save, text: JSON.stringify({ ...game.save, seed: 0, climbs: lastClimb(game.save) }) };
  return saveText.text;
}

/** The newest climb's number, which stands for the whole history in saveShown: the history only ever grows at its end. */
function lastClimb(save: Save): number {
  return save.climbs.length ? save.climbs[save.climbs.length - 1].n : 0;
}

/** saveShown for the current redraw: several parts of the page ask, and the save cannot change within one. */
let saveText: { draw: number; save: Save; text: string } | null = null;

/** Counts every redraw, so something worked out for one redraw can be reused within it. */
let draws = 0;

function redraw() {
  draws++;
  for (const fn of listeners) fn();
}

let statsShown: { draw: number; hero: Character; stats: HeroStats } | null = null;

/**
 * The climber's stats as they stand, worked out once per redraw however many
 * parts of the page show them. Nothing changes the climber between redraws:
 * the climb's steps and every player action are followed by one.
 */
export function heroStatsNow(): HeroStats {
  const c = hero(game);
  if (!statsShown || statsShown.draw !== draws || statsShown.hero !== c) statsShown = { draw: draws, hero: c, stats: heroStats(c, ruleHere(game)) };
  return statsShown.stats;
}

/** Redraw everything after something other than the climb has changed. */
export function notify() {
  changes++;
  redraw();
}

let notifyPending = false;

/**
 * Like `notify`, but the redraw waits for the next frame, where it joins the
 * one the climb makes anyway. For news that can arrive many times between
 * two frames, such as forecast batches.
 */
export function notifySoon() {
  notifyPending = true;
}

/**
 * A redraw skipped while the tab was in the background. The climb goes on
 * there, a few steps twice a second, but nobody sees the page, and an idle
 * game can sit in a background tab for hours: it is drawn once when it is
 * back in view.
 */
let missedRedraw = false;

/** Redraw for this frame: a full one if anything but the climb changed. */
function redrawFrame(climbMoved: boolean) {
  if (notifyPending) {
    notifyPending = false;
    changes++;
  } else if (!climbMoved) return;
  if (document.hidden) missedRedraw = true;
  else redraw();
}

/** Re-render the calling component whenever the game or UI state changes. */
export function useGame() {
  const [, setVersion] = useState(0);
  useEffect(() => {
    const fn = () => setVersion((v) => (v + 1) % 1_000_000);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);
}

export function saveNow() {
  if (!live()) return;
  try {
    storage()?.setItem(SAVE_KEY, JSON.stringify(game.save));
  } catch {
    /* storage unavailable: the game still runs, it just will not persist */
  }
}

/** The save as stored, for copying out: what a reload would bring back. Falls back to the save in play. */
export function storedSaveText(): string {
  try {
    const raw = storage()?.getItem(SAVE_KEY);
    if (raw) return raw;
  } catch {
    /* fall through */
  }
  return JSON.stringify(game.save);
}

/** The unreadable save was dealt with (copied, or given up): start over with a fresh one. */
export function startOverFromBroken() {
  if (ui.notice?.kind !== 'broken') return;
  ui.notice = null;
  saveNow();
  notify();
}

/** Put a save the player pasted in place of the one in play, keeping a backup of the old one, and reload. */
export function replaceSave(save: Save): boolean {
  const store = storage();
  if (!store || !live()) return false;
  saveNow();
  if (!backUp(store, storedSaveText(), Date.now())) return false;
  try {
    store.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    return false;
  }
  // Stop here: nothing in this page may save over the new save before the reload.
  tab = 'checking';
  location.reload();
  return true;
}

/** The game cannot go on: stop it where it stands and say so. The last save stays as it was. */
export function crash(error: unknown) {
  if (ui.notice?.kind === 'crash') return;
  console.error(error);
  ui.notice = { kind: 'crash', message: error instanceof Error ? error.message : String(error) };
  ui.planner = null;
  ui.settingsOpen = false;
  ui.tip = null;
  notify();
}

/** Run a player action, then persist and redraw. Being busy also holds the gate countdown. */
export function act(fn: () => void) {
  fn();
  touchGate(game);
  saveNow();
  notify();
}

let toastId = 0;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

export function toast(text: string, tone: 'good' | 'bad' = 'good') {
  play(tone);
  ui.toast = { id: ++toastId, text, tone };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    ui.toast = null;
    notify();
  }, 2600);
  notify();
}

/** A plan that matches the climber as they are. */
export function currentPlan(): Plan {
  const b = hero(game);
  const items: Plan['items'] = {};
  for (const slot of SLOTS) {
    const item = b.equipment[slot];
    if (item) items[slot] = item.id;
  }
  // Copies: the planner edits its draft in place, and nothing may reach the climber before Apply.
  return { points: { ...b.points }, skills: [...b.skills], items };
}

export function openPlanner() {
  act(() => {
    ui.planner = currentPlan();
    ui.tip = null;
  });
}

export function closePlanner() {
  act(() => {
    ui.planner = null;
    ui.tip = null;
  });
}

export function openSettings() {
  act(() => {
    ui.settingsOpen = true;
    ui.tip = null;
  });
}

export function closeSettings() {
  act(() => {
    ui.settingsOpen = false;
    ui.confirmReset = false;
  });
}

/** Change one setting, and remember it for this browser. */
export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  settings[key] = value;
  if (key === 'sound') {
    setSoundEnabled(settings.sound);
    // Let the player hear that it is back on.
    play('good');
  }
  if (key === 'music' || key === 'musicVolume') setMusic(settings.music, settings.musicVolume);
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* storage unavailable: the setting holds until the page is closed */
  }
  notify();
}

export function go(screen: Screen) {
  act(() => {
    ui.screen = screen;
    ui.planner = null;
    ui.settingsOpen = false;
    ui.tip = null;
    ui.confirmReset = false;
  });
}

/** Find a secret climber (ClownPeek): from now on, for good, the class screen offers them. */
export function unlockClass(classId: ClassId) {
  if (classOpen(game.save, classId)) return;
  play('honk');
  act(() => {
    game.save.unlocked = [...(game.save.unlocked ?? []), classId];
    ui.arrived = classId;
  });
}

export function pickClass(classId: ClassId) {
  act(() => {
    if (game.save.classId !== classId || !game.run) {
      chooseClass(game, classId);
      enterTower(game);
      ui.treeRow = null;
      ui.progressTower = null;
      jumpCamera('tower');
    }
    ui.planner = null;
    ui.kept = [];
    ui.screen = 'main';
  });
}

/** Go and stand at another tower's gate. A climb in progress ends as a retreat. */
export function travel(towerId: string) {
  act(() => {
    if (!towerOpen(game, towerId)) return;
    if (game.run?.towerId !== towerId) {
      enterTower(game, towerId);
      jumpCamera('tower');
    }
    ui.screen = 'main';
    ui.tip = null;
  });
}

export function startClimb() {
  markClimbStart();
  act(() => beginClimb(game));
}

export function doRetreat() {
  act(() => {
    if (retreat(game)) {
      moveCamera('tower');
      backAtGate();
    }
  });
}

/** A climb just ended: work out which firsts it reached, once, for the gate card. */
function backAtGate() {
  const result = game.run?.result;
  if (!game.run || !result || !game.save.classId) return;
  const levels = ui.climbStart ? game.save.chars[game.save.classId].level - ui.climbStart.level : 0;
  ui.milestones = claimMilestones(game.save, result, game.run.towerId, levels);
  const c = hero(game);
  recordClimb(game.save, {
    n: result.runNumber,
    classId: c.classId,
    towerId: game.run.towerId,
    level: c.level - levels,
    outcome: result.outcome,
    depth: Math.round(result.depth * 1000) / 1000,
    floor: result.floor,
    roomName: result.roomName,
    foe: result.lastHit?.enemy ?? null,
    time: Math.round(result.time * 10) / 10,
    gold: result.gold + result.reward,
    xp: result.xp,
    kills: result.kills,
    newBest: result.newBest,
    build: buildPrint(c),
  });
}

/** A short fingerprint of what the player chose: points, skills and the kinds worn (a better find of a kind is not a change). */
function buildPrint(c: Character): string {
  const text = JSON.stringify([STAT_IDS.map((s) => c.points[s]), c.skills, SLOTS.map((slot) => c.equipment[slot]?.base ?? '')]);
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

export function toggleLegend(open: boolean) {
  ui.legendOpen = open;
  notify();
}

export function setCamera(camera: Camera) {
  moveCamera(camera);
  notify();
}

/**
 * Send the camera to a view. It moves a few frames later: waking a layer that
 * has been asleep out of view costs a render, then a restyle and a paint of
 * the whole view, and each gets a frame of its own (stepCamera) instead of
 * all landing in the frame the zoom starts in, which made it stutter.
 */
function moveCamera(camera: Camera) {
  ui.cameraNext = camera === ui.camera ? null : camera;
  const w = ui.waking;
  // A layer that is already awake is drawn again first (the gate card that
  // appears when a climb ends), in a frame of its own.
  if (w && w.to === ui.cameraNext) {
    if (w.step === 'shown') w.step = 'stale';
  } else wakeLayer(ui.cameraNext);
}

/** Start waking a camera layer out of view, unless it already is. */
function wakeLayer(camera: Camera | null) {
  if ((ui.waking?.to ?? null) !== camera) ui.waking = camera ? { to: camera, step: 'asleep' } : null;
}

/** Put the camera on a view at once, with no zoom worth smoothing (a new screen or tower). */
function jumpCamera(camera: Camera) {
  ui.camera = camera;
  ui.cameraNext = null;
  ui.waking = null;
}

/** What comes after each step of waking a layer (see WakeStep). */
const WAKE_NEXT: Record<WakeStep, WakeStep> = { asleep: 'drawn', drawn: 'shown', shown: 'shown', stale: 'redrawn', redrawn: 'shown' };

/**
 * Once a frame, the layer the camera is going to takes a step towards being
 * in view (WakeStep), and once it is shown (or redrawn) the camera moves. A
 * climb that has ended (the climber fell or won) goes back to the tower, so
 * the tower starts waking as soon as it ends. Says whether the page needs a
 * redraw.
 */
function stepCamera(): boolean {
  const phase = game.run?.phase;
  const ending = ui.screen === 'main' && (phase === 'dead' || phase === 'victory') && ui.camera !== 'tower';
  wakeLayer(ui.cameraNext ?? (ending ? 'tower' : null));
  const w = ui.waking;
  if (!w) return false;
  const ready = w.step === 'shown' || w.step === 'redrawn';
  if (!ready || ui.cameraNext !== w.to) {
    const step = WAKE_NEXT[w.step];
    if (step === w.step) return false;
    w.step = step;
    return true;
  }
  ui.camera = w.to;
  ui.cameraNext = null;
  ui.waking = null;
  notifySoon();
  return false;
}

export function setSpeed(speed: number) {
  act(() => {
    game.save.speed = speed;
  });
}

/** Note the climber's standing as a climb sets off, so the gate can show what the climb gained. */
function markClimbStart() {
  ui.milestones = [];
  if (!game.run || !game.save.classId) return;
  ui.climbStart = { level: game.save.chars[game.save.classId].level };
}

export function toggleAuto() {
  act(() => {
    game.save.autoClimb = !game.save.autoClimb;
  });
}

export function resetProgress() {
  game.save = freshSave();
  game.run = null;
  ui.screen = 'class';
  jumpCamera('tower');
  ui.treeRow = null;
  ui.progressTower = null;
  ui.tip = null;
  ui.confirmReset = false;
  ui.settingsOpen = false;
  ui.milestones = [];
  ui.legendOpen = null;
  ui.planner = null;
  ui.kept = [];
  saveNow();
  notify();
}

/** Show a tip anchored to an element (coordinates are converted into stage space). */
export function showTip(el: Element, tip: { kind: 'item'; item: Item; where: 'worn' | 'owned' | 'loot' } | { kind: 'text'; title: string; body: string }) {
  const stage = document.querySelector('.viewport');
  if (!stage) return;
  const r = el.getBoundingClientRect();
  const v = stage.getBoundingClientRect();
  const s = ui.layout.scale || 1;
  ui.tip = { ...tip, x: (r.left - v.left) / s, y: (r.top - v.top) / s, w: r.width / s, h: r.height / s } as Tip;
  // Reading a tip counts as being busy, so the gate countdown waits.
  touchGate(game);
  notify();
}

export function hideTip() {
  if (!ui.tip) return;
  ui.tip = null;
  notify();
}

/** The element whose tip a touch opened. */
let touchedTip: Element | null = null;
/**
 * True while the player is using a touch screen. Browsers follow every tap
 * with made-up mouse events (enter, leave), which would open and close tips
 * at the wrong moments, so those are ignored until a real mouse moves.
 */
let usingTouch = false;
let lastTouchAt = 0;

/**
 * Handlers that show a tip for an element: on hover and focus, and on a tap
 * for touch screens, where there is no hover. A second tap, or a tap anywhere
 * else, closes it. A tap on a button is left alone so it just does its job.
 */
export function tipHandlers(show: (el: Element) => void) {
  const open = (e: Event) => {
    if (usingTouch && e.type === 'mouseenter') return;
    show(e.currentTarget as Element);
  };
  const leave = () => {
    if (!usingTouch) hideTip();
  };
  const tap = (e: PointerEvent) => {
    const el = e.currentTarget as Element;
    if (e.pointerType !== 'touch' || el.tagName === 'BUTTON') return;
    if (touchedTip === el && ui.tip) {
      touchedTip = null;
      hideTip();
    } else {
      touchedTip = el;
      show(el);
    }
  };
  return { onMouseEnter: open, onFocus: open, onMouseLeave: leave, onBlur: hideTip, onPointerDown: tap };
}

/** Props that make any element show a plain text tip on hover, focus or tap. */
export function tipProps(title: string, body: string) {
  return tipHandlers((el) => showTip(el, { kind: 'text', title, body }));
}

let last = performance.now();

/** Run a step of the loop; an error stops the game with a notice instead of freezing the page. */
function guarded(fn: () => void) {
  if (ui.notice?.kind === 'crash') return;
  try {
    fn();
  } catch (e) {
    crash(e);
  }
}
let acc = 0;
let sinceSave = 0;
/** What the run looked like the last time sounds were worked out. */
let heard = soundSnap(game);

function advance() {
  const now = performance.now();
  // Time away is made up for only up to a point.
  const elapsed = Math.min((now - last) / 1000, MAX_AWAY);
  last = now;
  setTune(live() ? tuneFor(ui.screen, game.run, !!ui.meditation) : null);
  const cameraStepped = stepCamera();
  // While meditating the climber sits still at the gate: the countdown to the next climb waits.
  if (ui.screen !== 'main' || !game.run || !live() || ui.meditation) {
    acc = 0;
    heard = soundSnap(game);
    redrawFrame(cameraStepped);
    return;
  }

  acc = Math.min(acc + elapsed * game.save.speed, MAX_AWAY * game.save.speed);
  // A long way behind (back from another tab or a sleep), the climb catches up in bigger
  // steps and, while the page is on screen, a few milliseconds per frame, so it never freezes.
  const catchingUp = acc > CATCH_UP_AFTER;
  const budgeted = !document.hidden;
  let steps = 0;
  let changed = false;
  while (acc >= DT && game.run) {
    if (budgeted && (++steps & 31) === 0 && performance.now() - now > CATCH_UP_BUDGET_MS) break;
    const dt = acc > CATCH_UP_AFTER ? CATCH_UP_DT : DT;
    const before = game.run.phase;
    // Waiting at the gate a step changes nothing, so there is nothing to redraw.
    if (!idleAtGate(game)) changed = true;
    step(game, dt);
    acc -= dt;
    const after = game.run.phase;
    if (after !== before) {
      // The gate is shown on the tower; once a climb is under way the player's default view follows it.
      const view = viewAfter(before, after, settings);
      if (view) moveCamera(view);
      if (after === 'gate') {
        backAtGate();
        saveNow();
      }
      // A climb that set off by itself (auto-climb) starts from here.
      if (before === 'gate') markClimbStart();
    }
  }
  sinceSave += elapsed;
  if (sinceSave > 5) {
    sinceSave = 0;
    saveNow();
  }
  // Sounds for what just happened, unless the tab was away and this was a long catch-up.
  const sounds = soundsSince(heard, game);
  heard = soundSnap(game);
  if (settings.sound && !document.hidden && elapsed < 0.5 && !catchingUp) for (const name of sounds) play(name, game.save.speed);
  redrawFrame(changed || cameraStepped);
}

export function startLoop() {
  last = performance.now();
  initAudio(() => settings.sound || musicGain(settings.music, settings.musicVolume) > 0);
  initSound(settings.sound);
  initMusic(settings.music, settings.musicVolume);
  // The next frame is asked for first, so an error in this one cannot stop the loop.
  const frame = () => {
    requestAnimationFrame(frame);
    guarded(advance);
  };
  requestAnimationFrame(frame);
  // Animation frames stop in background tabs; this keeps the climb going there.
  setInterval(() => {
    if (document.hidden) guarded(advance);
  }, 500);
  claimTab(
    (state) => {
      tab = state;
      if (state === 'elsewhere' && !ui.notice) ui.notice = { kind: 'elsewhere' };
      // Start timing from now, not from when the tab was last playing.
      last = performance.now();
      notify();
    },
    (canSave) => {
      if (canSave) saveNow();
    },
  );
  // A touch anywhere outside an open tip closes it (there is no "mouse leave" on a touch screen).
  document.addEventListener(
    'pointerdown',
    (e) => {
      usingTouch = e.pointerType === 'touch';
      if (usingTouch) lastTouchAt = performance.now();
      if (!usingTouch || !touchedTip || touchedTip.contains(e.target as Node)) return;
      touchedTip = null;
      hideTip();
    },
    true,
  );
  document.addEventListener('pointermove', (e) => {
    // A mouse that moves well after the last touch is a real one; right after a tap it is the browser tidying up.
    if (e.pointerType === 'mouse' && performance.now() - lastTouchAt > 1000) usingTouch = false;
  });
  window.addEventListener('beforeunload', saveNow);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveNow();
    else if (missedRedraw) {
      missedRedraw = false;
      redraw();
    }
  });
}

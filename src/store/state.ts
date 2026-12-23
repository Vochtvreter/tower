/**
 * The UI's shared state: the game and its save as loaded, the browser's
 * settings, everything the screens show (`ui`) and the shapes it takes, and
 * whether this tab is the one playing. Every other part of the store works on
 * these; nothing here redraws or saves.
 */

import type { Rarity } from '../game/data';
import type { Goal } from '../game/optimize';
import type { Forecast } from '../game/forecast';
import { RIFT_SINCE, enterTower, hero, heroStats, newSave, ruleHere } from '../game/sim';
import type { Upgrade, WeighKind } from '../game/sim';
import type { BoonId, ClassId, Game, HeroStats, Piece, Save, StatId } from '../game/types';
import type { Milestone } from '../milestones';
import { readSettings } from '../settings';
import type { Settings, View } from '../settings';
import { backUp, readSave } from '../persist';
import type { SaveStorage } from '../persist';
import type { TabState } from '../tabLock';
import { MIN_H, MIN_W, computeLayout } from '../ui/stage';

export const SETTINGS_KEY = 'tower-settings-v1';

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

/** The pages of the Upgrades window, and the gear page's tabs. */
export type UpgradesPage = 'char' | 'skills' | 'gear' | 'rift' | 'hunt' | 'pentagram' | 'alchemy' | 'merchant' | 'plan';
/** The Codex's pages, and the window while it is open: the tower, monster and floor the Bestiary shows, the stat the Handbook explains. */
export type CodexTab = 'bestiary' | 'handbook' | 'towers' | 'materials';
export interface CodexView {
  tab: CodexTab;
  tower: string;
  monster: string;
  /** The floor (1-based) the monster's numbers are worked out for. */
  floor: number;
  stat: string;
  book: 'stats' | 'effects';
}
export type GearTab = Piece | 'bag';
export type BagKind = 'all' | Rarity;
export type BagSort = 'tower' | 'name' | 'held';
/** How meditation's answer is ordered: the most gain a minute waited, the soonest had, or the biggest gain. */
export type MeditationSort = 'value' | 'soon' | 'big';

/** What the Pentagram page's panel is given over to: the stones (whatever is picked), the demons' pacts, or the vision. The page has no tab bar. */
export type PentaTab = 'stones' | 'pacts' | 'vision';

/**
 * The Upgrades window while it is open: which page and tab, what the gear
 * pages preview, the material bag's filters, and what the climber was like
 * when it opened (for "what this visit has changed").
 */
export interface UpgradesView {
  page: UpgradesPage;
  gear: GearTab;
  /** The skill the Skills page describes (one of the class's five). */
  skill: string;
  /** The perk the Hunt page describes. */
  perk: string;
  /** The Pentagram page: the place picked on the board, and the stone picked in the pouch (null for none). */
  place: number;
  stone: number | null;
  /** Carving with a Moon Chisel on the stone card: missing for off, -1 with no shard picked yet, else the shard (0 to 3) whose colour is being picked. */
  carve?: number;
  /** What the Pentagram page's panel shows: whatever is picked among the stones, the demons' pacts, or the vision (the board's own meditation). */
  pentaTab: PentaTab;
  /** The demon on the Pacts page's altar (its place in `DEMONS`); missing for the moon's pick, the bound pact's or the newest. */
  demon?: number;
  /** The altar shows the moon's vision of the pacts rather than a demon: from asking it until a demon is picked. */
  gaze?: boolean;
  /** How far a vision's search has come (0 to 1) while it runs; missing when none does. */
  seeking?: number;
  /** The line a shard under the pointer (or in focus) faces, drawn stronger on the board; missing for none. */
  line?: number | null;
  /** The dark line picked on the board, whose ways to be lit the card lists (`lineFixes`); missing for none. */
  fix?: number | null;
  /** A place is picked on the board (a tap on it; the same place again lets it go): the panel shows it. */
  find?: boolean;
  /** The Pentagram page shows every better stone put in at once (`putBetter`) on the board, to be done or left. */
  bulk?: boolean;
  /** A Set the pointer is over in a dark line's list (`LineCard`), shown on the board before it is made. */
  see?: { place: number; id: number } | null;
  /** A look picked on a piece's page to see it; none shows the look it has. */
  peek: Partial<Record<Piece, number>>;
  bag: { q: string; tower: string; kind: BagKind; used: boolean; held: boolean; sort: BagSort; page: number };
  /** The climber's stats when the window opened, under each way a tower counts them: the climber may move on behind it. */
  before: Record<'plain' | 'weighing', Record<StatId, number>>;
  /** What wisdom and luck gave when the window opened: they fall as levels add points elsewhere, and the rows say so. */
  boonsBefore: Record<BoonId, number>;
  /** The climber's forecast key when the window opened, and its forecast once known. */
  startKey: string;
  startForecast: Forecast | null;
  /** The last gear bought here, which the figure lights up (`n` counts them, to restart the flash). */
  lastBuy: { piece: Piece; n: number; text: string; look: string; same?: string } | null;
  /** The rift's cravings in the order the Timewarp page first showed them: a fed one stays in its place (R2 ux T7). */
  riftSlots: string[];
  /** The cravings fed on this visit, which keep their place as sated rows. */
  riftFed: string[];
  /** The last levels bought here, which the Character page's figure marks (`n` counts them, to restart the pop). */
  leveled: { n: number; to: number; count: number } | null;
  /** What meditation's Show opened the window on, marked on its page until something is bought or the page changes
   * (`key`: the climber's forecast key then). */
  mark?: { up: Upgrade; page: UpgradesPage; key: string; met?: boolean } | null;
  /** An alteration whose Learn was pressed once (it cannot be undone, so it takes a second press: R2 ux T16b), and when. */
  arm: { id: string; at: number } | null;
}

/** A floating hint shown next to whatever the pointer is over. */
export type Tip =
  { kind: 'text'; title: string; body: string; x: number; y: number; w: number; h: number };

/** The browser's storage, or null where it cannot be reached at all (some private modes). */
export function storage(): SaveStorage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** What the usage data notes as a climb sets off (store/usage.ts): when, whether it hunts, and the forecast known then. */
export interface ClimbSetOff {
  /** By the wall clock, in ms. */
  at: number;
  hunt: boolean;
  forecast: Forecast | null;
}

/** What a long absence brought (docs/specs/idle.md, A6): seconds away, the window, and what was earned. */
export interface AwayNotice {
  id: number;
  seconds: number;
  /** Seconds of full earnings, and seconds when they reached nothing (`awayWindow`). */
  full: number;
  cap: number;
  xp: number;
  gold: number;
  /** Materials earned, most first. */
  mats: [string, number][];
  /** Trophies of the Hunt brought home, most first. */
  trophies: [string, number][];
  /** Stones for the Pentagram found in a blood tower, and how many of them were ground to dust (the pouch was full). */
  stones?: number;
  ground?: number;
  /** Moon Chisels the chests' bonuses held. */
  chisels?: number;
  climbs: number;
  /** The best floor raised meanwhile (the deepest tower's, if several), or null. */
  best: { towerId: string; floor: number } | null;
  /** Towers cleared for the first time meanwhile. */
  cleared: string[];
  /** The number of the climb underway or last when the card opened: the time away's climbs end with it. */
  runAt: number;
  /** When the card was first in sight (ms since the epoch) and that number then: it puts itself away once a climb begun after it ends, a minute or more on (`awayDone`). */
  seen?: { at: number; run: number };
  /** The pointer is over it: it stays. */
  hover?: boolean;
  /** "+N more" was pressed: every material shows. */
  allMats?: boolean;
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

function load(): { save: Save | null; notice: Notice | null; retired?: boolean; from?: number } {
  const store = storage();
  const read = readSave(store);
  if (read.kind === 'ok') return { save: read.save, notice: null, from: read.from };
  // A save from a game that is gone: kept as a backup, and play starts over. If it cannot be backed up, nothing is written over it.
  if (read.kind === 'retired') {
    const backupKey = backUp(store, read.raw, Date.now());
    return backupKey ? { save: null, notice: null, retired: true } : { save: null, notice: { kind: 'broken', raw: read.raw, backupKey } };
  }
  if (read.kind === 'newer') return { save: null, notice: { kind: 'newer', raw: read.raw } };
  if (read.kind === 'broken') return { save: null, notice: { kind: 'broken', raw: read.raw, backupKey: backUp(store, read.raw, Date.now()) } };
  return { save: null, notice: null };
}

export function freshSave(): Save {
  return newSave((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
}

/** The browser asks sites not to track it (Global Privacy Control, or the older Do Not Track). */
function privacySignal(): boolean {
  const nav = globalThis.navigator as (Navigator & { globalPrivacyControl?: boolean }) | undefined;
  return !!nav && (nav.globalPrivacyControl === true || nav.doNotTrack === '1');
}

function loadSettings(): Settings {
  const optOut = privacySignal();
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return readSettings(raw ? JSON.parse(raw) : {}, optOut);
  } catch {
    return readSettings({}, optOut);
  }
}

/** Preferences for this browser (see settings.ts). They outlive a progress reset. */
export const settings: Settings = loadSettings();

const loaded = load();

export const game: Game = { save: loaded.save ?? freshSave(), run: null };
/** The climb that was underway when the game last saved, if any: taken off the save, and ended once this tab plays (`settleUnderway`). */
export const underwayAtLoad = game.save.underway;
delete game.save.underway;
if (game.save.classId) enterTower(game);

/**
 * When the player was last seen and when the game last saved, by the wall
 * clock. Kept beside the save (not in it: it changes with every save, and
 * the save is copied and compared often), so a game that was closed knows
 * how long it was gone and how long the climber had been alone already.
 */
export const STAMP_KEY = 'tower-seen-v1';
interface Stamp {
  savedAt: number;
  seenAt: number;
}

/** The stamp the last session left, or null (a first visit, a cleared browser, a reset). */
function readStamp(): Stamp | null {
  try {
    const o = JSON.parse(storage()?.getItem(STAMP_KEY) ?? 'null') as { savedAt?: unknown; seenAt?: unknown } | null;
    if (!o || typeof o.savedAt !== 'number' || typeof o.seenAt !== 'number' || !Number.isFinite(o.savedAt) || !Number.isFinite(o.seenAt)) return null;
    return { savedAt: o.savedAt, seenAt: Math.min(o.seenAt, o.savedAt) };
  } catch {
    return null;
  }
}

/**
 * When the player was last seen, and time the game did not play that is still to be paid (`owed`: the stamp as it was
 * when that time began; from the start, how long the game was closed). Until the pay lands (store/away.ts) every save
 * keeps that stamp, so a page closed while its climbs are counted is owed all of it at the next opening.
 */
export const presence: { seenAt: number; owed: Stamp | null } = { seenAt: Date.now(), owed: loaded.save ? readStamp() : null };

/** The old save was retired at load (see `load`), which the player is told once. */
export const retiredAtLoad = !!loaded.retired;
/** The save was from before the rift (`RIFT_SINCE`): speed is earned now, which the player is told once. */
export const riftArrivedAtLoad = loaded.from !== undefined && loaded.from < RIFT_SINCE;

/** Whether this tab is the one playing (see tabLock.ts). */
let tab: TabState = 'checking';

/** Note whether this tab is the one playing (tabLock.ts), or that it must stop (a save is being replaced). */
export function setTab(state: TabState) {
  tab = state;
}

export const ui = {
  screen: (game.save.classId ? 'main' : 'class') as Screen,
  // A climber who has climbed before opens on the Default view setting; a first visit on the tower map, with how the game goes.
  camera: (game.save.classId && game.save.runCount > 0 ? settings.defaultView : 'tower') as Camera,
  /** The view the player last picked with the Tower and Room buttons, or null: where each climb takes the camera (`viewAfter`). */
  view: null as Camera | null,
  /** Where the camera has been asked to move (moveCamera), or null. It moves once that layer has woken. */
  cameraNext: null as Camera | null,
  /** The layer waking up out of view before the camera moves to it (stepCamera, MainScreen.tsx), or null. */
  waking: null as { to: Camera; step: WakeStep } | null,
  /** How many of the last climbs the progress chart shows; 0 for every one kept. */
  progressWindow: 25,
  /** What the progress chart plots. */
  progressMetric: 'floor' as ProgressMetric,
  /** The tower whose climbs the progress chart shows, or null for the one the climber is at. */
  progressTower: null as string | null,
  tip: null as Tip | null,
  /** A short message over the stage for `ms`; a big one (a tower's first clear) in the stage's middle. `upg`: said while the Upgrades window was open, so it goes when the window closes. */
  toast: null as { id: number; text: string; tone: 'good' | 'bad'; ms: number; big: boolean; upg: boolean } | null,
  /** What the time away brought, shown for a few seconds on coming back (store/away.ts), or null. */
  away: null as AwayNotice | null,
  /**
   * While the climbs of a long absence are counted (store/away.ts): the seconds away, how far the count has come (0 to
   * 1), the seconds the climb has waited for it (climbed once it is in), and whether the card says so yet (a short
   * count is over before it is worth a word). Everything that would change the game waits too (`act`). `id` is the
   * notice's to be.
   */
  counting: null as { id: number; seconds: number; share: number; waited: number; shown: boolean } | null,
  confirmReset: false,
  /** Which set of towers the Towers screen shows once the Blood Moon has risen (1 the first five, 2 the blood towers); null for the one the climber stands in. */
  towersSet: null as number | null,
  /** The tower the player asked to travel to, waiting for them to say yes (mid-climb the climb ends there), or null. */
  confirmTravel: null as string | null,
  /** A class picked on the class select mid-climb: the first press asks, as travelling does (the climb would end). */
  confirmClass: null as ClassId | null,
  /** Each climber's last speed this session (the speed is the player's and one per save; a running warp keeps its own). */
  speeds: {} as Partial<Record<ClassId, number>>,
  /** Which control asked (`travel`'s `from`), so only that one shows the question when several lead to one tower. */
  confirmFrom: null as string | null,
  /** The climber's level when the current (or last) climb set off, and what the usage data notes of that moment (store/usage.ts). */
  climbStart: null as { level: number; usage?: ClimbSetOff } | null,
  /** Firsts reached by the climb that just ended, for the gate card. */
  milestones: [] as Milestone[],
  /** Whether the tower map's key is open; null until the player chooses, when it shows for the first few climbs only. */
  legendOpen: null as boolean | null,
  /** How the game is laid out in the current window (see ui/stage.ts). */
  layout: computeLayout(MIN_W, MIN_H),
  /** The Upgrades window, or null while it is closed. */
  upgrades: null as UpgradesView | null,
  /** Where a link was followed from (`follow` in store/dock.ts), kept as the way back: its name and the place as it stood. */
  cameFrom: null as { name: string; screen: Screen; upgrades: UpgradesView | null; codex: CodexView | null } | null,
  /** The Codex window, or null while it is closed. */
  codex: null as CodexView | null,
  /** The settings window is open. */
  settingsOpen: false,
  /**
   * The face-off before an attempt on the final boss, while it plays (src/ui/FaceOff.tsx): whether the
   * split frame is reached (or skipped to) and when it opened, in `performance.now()` time. The game waits under it.
   */
  faceoff: null as { vs: boolean; at: number; summit: string } | null,
  /**
   * The scene after a climber's first win over the final boss, while it shows (src/ui/BloodMoon.tsx): whether it
   * rests on its last frame, and when it opened in `performance.now()` time. The game waits under it.
   */
  bloodMoon: null as { done: boolean; at: number } | null,
  /** That scene is owed: the boss fell in a tab in the background. The climbs go on, and the loop plays it once the player is back. */
  moonDue: false,
  /**
   * The act's ending, after a climber's first clear of the Blood Needle, while it shows (src/ui/MoonWane.tsx,
   * blood-moon.md B22), or when it is played again from the Towers screen (`again`): as `bloodMoon`. The game waits under it.
   */
  ending: null as { done: boolean; at: number; again?: boolean } | null,
  /**
   * The secret climber peeking up over the foot of the main screen (store/peek.ts, src/ui/ClownPeek.tsx), or null: since
   * when, in `performance.now()` time (once caught, since then), how far along the room he has there (0 to 1), whether
   * the player has caught him, which finds him, and how much of his act he has begun since (`PEEK_ACTS`).
   */
  peek: null as { at: number; x: number; caught: boolean; acts: number } | null,
  /** A class the player has found, which the class select shows for the first time: its card tumbles in (`meetClasses` in store/actions.ts). */
  welcome: null as ClassId | null,
  /** Meditation asked for mid-climb (from the Upgrades window, or the gate's button as the gate ended): it opens at the next gate (R2 ux T5). */
  meditateNext: false,
  /**
   * The meditation screen, while it is open (src/meditating.ts): which part
   * shows and what to meditate on. The climb waits at the gate meanwhile.
   */
  meditation: null as {
    screen: 'config' | 'run' | 'done' | 'kept';
    goal: Goal;
    /** How the answer's list is ordered. */
    sort: MeditationSort;
    /** Which kind of row the answer's list shows. */
    show: 'all' | WeighKind;
    /** The answer as the path of the next steps with everything else under it, or as a tree of the best first steps. */
    view: 'path' | 'tree';
    /** The alteration armed by a first press on the answer (its row's key, or the path's "buy every ready step"): the second press buys. */
    armed: string | null;
    /** The step picked on the tree, said in full. */
    pick: number | null;
    /** The list also shows the rows with no significant impact (folded into one line otherwise). */
    flat?: boolean;
  } | null,
  /** What stops the game until the player deals with it, if anything. */
  notice: loaded.notice as Notice | null,
  saveWarning: null as string | null,
};

/** The game moves on and saves only in the playing tab, and only while nothing stops it. */
export function live(): boolean {
  return tab === 'here' && !ui.notice;
}

/** The climber's stats as they stand, in the tower they are at (`heroStats` keeps them until the climber changes). */
export function heroStatsNow(): HeroStats {
  return heroStats(hero(game), ruleHere(game));
}

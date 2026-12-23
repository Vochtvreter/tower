/**
 * Time away (docs/specs/idle.md): when the player was last seen (an input,
 * or the tab shown or hidden), how long the climber has been left alone
 * (`game.away`, which the simulation's earnings read), paying for time the
 * game did not play through (the page closed, or frozen by the browser; its
 * climbs are counted in the background, `src/counting.ts`, and the climb
 * waits until they are in), and, on coming back after `AWAY_GRACE_MINUTES`
 * or more from a real absence (the tab hidden or out of focus, the game
 * closed or frozen, or earnings faded), a notice of what was earned meanwhile.
 */

import { countAbsence } from '../counting';
import type { Count } from '../counting';
import { AWAY_GRACE_MINUTES, TOWER_ORDER } from '../game/data';
import { awayWindow, hero } from '../game/sim';
import { notify, notifySoon } from './redraw';
import { saveNow } from './saving';
import { noteBack } from './usage';
import { recordAway } from './actions';
import { game, live, presence, ui } from './state';
import type { AwayNotice } from './state';

/** A player seen this recently is taken to be at the screen (the clear's card holds the countdown for them). */
export const PRESENT_SECONDS = 20;
/**
 * A player seen this recently, whose tab has stayed shown and in front since, may be watching a boss fight without
 * touching anything: the act's ending plays for them as the victory banner ends, with no click to wake it (playtest
 * round 3, Nico: it waited for the OK on the clear's card). A fight on the Eclipse runs two to four minutes.
 */
const WATCHING_SECONDS = 300;
/** With no input for this long on a visible tab, an absence may have begun: what the climber holds is noted then. */
const SETTLE_MS = 2000;
/** Real seconds the loop makes up for by playing them; a longer gap between its turns is paid for as time away. */
export const MAX_AWAY = 600;
/** A page that was closed for less than this (a reload) is paid nothing: nothing was played, and little was missed. */
const CLOSED_MIN_SECONDS = 60;
/** A count that is over sooner than this is not worth a word: the notice of what it brought comes at once. */
const COUNT_SHOW_MS = 300;

interface Holding {
  xp: number;
  gold: number;
  mats: Record<string, number>;
  trophies: Record<string, number>;
  /** Stones the Pentagram has had cut (found ones among them). */
  stones: number;
  /** Stones held (the rest of those cut since were ground to dust, the pouch being full). */
  kept: number;
  /** Moon Chisels held (a chest's bonus). */
  chisels?: number;
  runs: number;
  /** How far the climber had got in each tower. */
  towers: Record<string, { best: number; cleared: boolean }>;
}

type Gains = Pick<AwayNotice, 'xp' | 'gold' | 'mats' | 'trophies' | 'stones' | 'ground' | 'chisels' | 'climbs' | 'best' | 'cleared'>;

/** What the climber held when the absence began, or null while the player is here. */
let held: Holding | null = null;
/** Climbs the climber is counted as having made in time the game did not play, for the notice. */
let unplayedClimbs = 0;
/** When the loop last had its turn, by the wall clock, so a computer asleep or a frozen tab in between shows as a gap. */
let lastTurn = Date.now();
/** A gap was just found: it is paid for as time away, so the loop does not also play through it. */
let gapFound = false;
/** The count of time the game did not play (`presence.owed`), until it lands. */
let counting: {
  count: Count;
  /** When it began, in `performance.now()` time. */
  at: number;
  /** The time it counts, back to when the player was last seen, in seconds. */
  seconds: number;
  /** The game was closed: the player opened it, so what it brought is said as it lands. */
  closed: boolean;
  /** The player came back to a page that was frozen while this counts: how long it had been gone (ms), or null with nobody there. */
  gone: number | null;
} | null = null;
/**
 * Whether the player really left during this absence: the tab hidden, the window out of focus, or a gap the
 * loop missed. A visible, focused tab with no input still counts as away for earnings (idle.md A4), but its
 * player may be watching, so the notice waits for one of these, or for earnings to have faded (A5).
 */
let left = false;
let noticeId = 0;

function holding(): Holding {
  const c = hero(game);
  const towers = Object.fromEntries(Object.entries(c.towers).map(([id, t]) => [id, { best: t.best, cleared: t.cleared }]));
  return { xp: c.xp, gold: hero(game).gold, mats: { ...c.mats }, trophies: { ...c.trophies }, stones: c.penta?.next ?? 0, kept: c.penta?.stones.length ?? 0, chisels: c.penta?.chisels ?? 0, runs: game.save.runCount, towers };
}

/** What changed between what was held on leaving and now, for the notice; null when nothing came of the time away. */
export function awayGains(before: Holding, now: Holding): Gains | null {
  const gained = (was: Record<string, number>, is: Record<string, number>) =>
    Object.entries(is)
      .map(([m, n]): [string, number] => [m, n - (was[m] ?? 0)])
      .filter(([, n]) => n > 0)
      .sort((a, b) => b[1] - a[1]);
  const mats = gained(before.mats, now.mats);
  const trophies = gained(before.trophies, now.trophies);
  const order = Object.keys(now.towers).filter((id) => TOWER_ORDER.includes(id)).sort((a, b) => TOWER_ORDER.indexOf(a) - TOWER_ORDER.indexOf(b));
  const cleared = order.filter((id) => now.towers[id].cleared && !before.towers[id]?.cleared);
  const raised = order.filter((id) => !now.towers[id].cleared && now.towers[id].best > (before.towers[id]?.best ?? 0)).pop();
  const best = raised ? { towerId: raised, floor: now.towers[raised].best } : null;
  const stones = Math.max(0, (now.stones ?? 0) - (before.stones ?? 0));
  const ground = Math.max(0, stones - Math.max(0, (now.kept ?? 0) - (before.kept ?? 0)));
  const chisels = Math.max(0, (now.chisels ?? 0) - (before.chisels ?? 0));
  const out = { xp: Math.max(0, now.xp - before.xp), gold: Math.max(0, now.gold - before.gold), mats, trophies, ...(stones ? { stones } : {}), ...(chisels ? { chisels } : {}), ...(ground ? { ground } : {}), climbs: Math.max(0, now.runs - before.runs), best, cleared };
  return out.climbs || out.xp || out.gold || mats.length || trophies.length || stones || best || cleared.length ? out : null;
}

/**
 * Count the turns the loop missed, if it missed more than it makes up for by
 * playing (`MAX_AWAY`): the tab was frozen, or the computer slept. The
 * climber is paid as for time away, and the climb goes on from where it
 * stood. A gap in the middle of a count is one absence with what is counted:
 * it starts over for the whole of it.
 */
function settleGap(now: number) {
  const since = lastTurn;
  lastTurn = now;
  if ((now - since) / 1000 <= MAX_AWAY || !live() || !game.run || !game.save.classId) return;
  if (!counting) {
    presence.owed = { savedAt: since, seenAt: presence.seenAt };
    held ??= holding();
  }
  gapFound = true;
  startCount(now, counting?.closed ?? false);
}

/**
 * Once, when this tab starts playing a save that was loaded: count the time
 * the game was closed, as time away (the climber had been alone since the
 * player was last seen before it closed).
 */
function settleClosed(now: number) {
  if (!presence.owed || counting || !live()) return;
  lastTurn = now;
  if ((now - presence.owed.savedAt) / 1000 < CLOSED_MIN_SECONDS || !game.run || !game.save.classId) presence.owed = null;
  else startCount(now, true);
}

/** Start counting what is owed, from when the game last played until now. */
function startCount(now: number, closed: boolean) {
  const { savedAt, seenAt } = presence.owed!;
  const from = Math.max(0, (savedAt - seenAt) / 1000);
  const seconds = from + (now - savedAt) / 1000;
  counting?.count.stop();
  counting = { count: countAbsence(game, from, seconds), at: performance.now(), seconds, closed, gone: null };
  ui.counting = { id: ++noticeId, seconds, share: 0, waited: 0, shown: false };
}

/** A turn of the count, `elapsed` seconds after the last: says whether it landed. The card tells of one that takes a while. */
function stepCount(elapsed: number): boolean {
  if (!counting || !ui.counting) return false;
  // This tab does not play any more: nothing was paid, and whoever plays next owes the time from the stamp.
  if (!live()) {
    counting.count.stop();
    counting = ui.counting = null;
    return false;
  }
  if (counting.count.turn(elapsed)) {
    land();
    return true;
  }
  ui.counting.share = counting.count.share();
  if (!ui.counting.shown && counting.seconds >= AWAY_GRACE_MINUTES * 60 && performance.now() - counting.at >= COUNT_SHOW_MS) {
    ui.counting.shown = true;
    notifySoon();
  }
  return false;
}

/** Every climb is in: pay the climber, and say what the time away brought to a player who is there. */
function land() {
  const { count, at, seconds, closed, gone } = counting!;
  const before = holding();
  const pay = count.land(game);
  if (pay) recordAway(pay);
  counting = null;
  presence.owed = null;
  saveNow();
  const counted = performance.now() - at;
  if (closed) {
    // A short absence is said only when it reached a floor or a clear.
    const gains = pay && (seconds >= AWAY_GRACE_MINUTES * 60 || pay.reached || pay.cleared) ? awayGains(before, { ...holding(), runs: before.runs + pay.climbs }) : null;
    if (gains) show(seconds, gains, true, counted);
  } else {
    // The climbs recorded count in the save's own count; the rest are counted for the notice.
    if (pay) unplayedClimbs += Math.max(0, pay.climbs - pay.played.length);
    left = true;
    if (gone !== null) {
      greet(gone, counted);
      // It may have left again while this was counted.
      left = document.hidden || !document.hasFocus();
    }
  }
  ui.counting = null;
  notifySoon();
}

/** The player is here: an input, or the tab shown or hidden. */
export function seen() {
  const now = Date.now();
  settleGap(now);
  const gone = now - presence.seenAt;
  presence.seenAt = now;
  game.away = 0;
  // What the time away brought is said once it is counted.
  if (counting) counting.gone ??= now - presence.owed!.seenAt;
  else greet(gone);
}

/** The player is back after `gone` ms: from a long absence, say what it brought (`counted`: the ms its climbs took to count). The next absence starts afresh. */
function greet(gone: number, counted = 0) {
  const faded = gone >= awayWindow(game.save).full * 1000;
  if (held && gone >= AWAY_GRACE_MINUTES * 60_000 && (left || faded)) {
    const gains = awayGains(held, { ...holding(), runs: game.save.runCount + unplayedClimbs });
    if (gains) show(gone / 1000, gains, false, counted);
  }
  held = null;
  left = false;
  unplayedClimbs = 0;
}

function show(seconds: number, gains: Gains, closed: boolean, counted: number) {
  noteBack(seconds, closed, gains, counted);
  const { full, cap } = awayWindow(game.save);
  // Counted climbs were told of by a card that this one takes the place of.
  ui.away = { id: ui.counting?.id ?? ++noticeId, seconds, full, cap, ...gains, runAt: game.save.runCount };
  notify();
}

/** The notice's time runs from when it is first in sight: it may open behind the Towers tab, a window or another browser tab. */
function noticeSeen(now: number) {
  const a = ui.away;
  if (a && !a.seen && !document.hidden && ui.screen === 'main' && !ui.upgrades && !ui.codex) a.seen = { at: now, run: game.save.runCount };
}

/**
 * Whether the player may be watching though they have not touched anything for a while: the tab has stayed shown
 * and its window in front since they were last seen (the act's ending after a live clear, blood-moon.md B22).
 */
function watching(): boolean {
  return !left && !document.hidden && document.hasFocus();
}

/** Whether the player is there to see what only shows once (the act's ending, a rare sight): the tab in front, and they seen a moment ago, or watching. */
export function playerThere(): boolean {
  const away = game.away ?? 0;
  return !document.hidden && (away < PRESENT_SECONDS || (away < WATCHING_SECONDS && watching()));
}

/** Close the notice of what the time away brought. */
export function closeAway() {
  if (!ui.away) return;
  ui.away = null;
  notify();
}

/**
 * Once a frame (and twice a second in a background tab), before the climb
 * moves, `elapsed` seconds after the turn before: how long the player has
 * been gone. Says whether the loop missed a gap that is paid for as time away
 * (so it does not play through it too), and whether time away was just paid.
 */
export function watchAway(elapsed: number): { gap: boolean; paid: boolean } {
  const now = Date.now();
  settleClosed(now);
  settleGap(now);
  const paid = stepCount(elapsed);
  // (what the time away being counted brings is not this absence's)
  if (!held && !counting && (document.hidden || now - presence.seenAt > SETTLE_MS)) held = holding();
  game.away = (now - presence.seenAt) / 1000;
  noticeSeen(now);
  const gap = gapFound;
  gapFound = false;
  return { gap, paid };
}

/** Listen for the player: any input, and the tab being shown or hidden. */
export function startAwayWatch() {
  const opts = { capture: true, passive: true };
  for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) window.addEventListener(type, seen, opts);
  document.addEventListener('visibilitychange', () => {
    seen();
    // Hidden, the player has just left: what the climber holds now is what the absence starts from (`watchAway` notes it after a count).
    if (document.hidden) {
      if (!counting) held = holding();
      left = true;
    }
  });
  // Another window in front: the player may have gone (the clock keeps counting from the last input).
  window.addEventListener('blur', () => (left = true));
}

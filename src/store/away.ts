/**
 * Time away (docs/specs/idle.md): when the player was last seen (an input,
 * or the tab shown or hidden), how long the climber has been left alone
 * (`game.away`, which the simulation's earnings read), paying for time the
 * game did not play through (the page closed, or frozen by the browser),
 * and, on coming back after `AWAY_GRACE_MINUTES` or more from a real absence
 * (the tab hidden or out of focus, the game closed or frozen, or earnings
 * faded), a notice of what was earned meanwhile.
 */

import { payAbsence } from '../game/absence';
import { AWAY_GRACE_MINUTES, TOWER_ORDER } from '../game/data';
import { awayWindow, hero } from '../game/sim';
import { notify } from './redraw';
import { saveNow } from './saving';
import { noteBack } from './usage';
import { recordAway } from './actions';
import { game, live, presence, stampAtLoad, ui } from './state';
import type { AwayNotice } from './state';

/** With no input for this long on a visible tab, an absence may have begun: what the climber holds is noted then. */
const SETTLE_MS = 2000;
/** Real seconds the loop makes up for by playing them; a longer gap between its turns is paid for as time away. */
export const MAX_AWAY = 600;
/** A page that was closed for less than this (a reload) is paid nothing: nothing was played, and little was missed. */
const CLOSED_MIN_SECONDS = 60;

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
/** A gap was just paid for: the loop does not also play through it. */
let gapPaid = false;
/** Whether the time the game was closed before this page loaded is still to be paid. */
let closedOwed = stampAtLoad !== null;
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
 * Pay for the turns the loop missed, if it missed more than it makes up for
 * by playing (`MAX_AWAY`): the tab was frozen, or the computer slept. The
 * climber is paid as for time away, and the climb goes on from where it
 * stood.
 */
function settleGap(now: number) {
  const gap = (now - lastTurn) / 1000;
  lastTurn = now;
  if (gap <= MAX_AWAY || !live() || !game.run || !game.save.classId) return;
  const from = Math.max(0, (now - presence.seenAt) / 1000 - gap);
  held ??= holding();
  const pay = payAbsence(game, from, from + gap);
  if (!pay) return;
  // The climbs recorded count in the save's own count; the rest are counted for the notice.
  recordAway(pay);
  unplayedClimbs += Math.max(0, pay.climbs - pay.played.length);
  gapPaid = true;
  left = true;
  saveNow();
}

/**
 * Once, when this tab starts playing a save that was loaded: pay for the
 * time the game was closed, as time away (the climber had been alone since
 * the player was last seen before it closed), and say what it brought.
 */
export function settleClosed() {
  if (!closedOwed || !live()) return;
  closedOwed = false;
  const now = Date.now();
  lastTurn = now;
  const stamp = stampAtLoad!;
  const gap = (now - stamp.savedAt) / 1000;
  if (gap < CLOSED_MIN_SECONDS || !game.run || !game.save.classId) return;
  const from = Math.max(0, (stamp.savedAt - stamp.seenAt) / 1000);
  const before = holding();
  const pay = payAbsence(game, from, from + gap);
  if (!pay) return;
  recordAway(pay);
  saveNow();
  // A short absence is said only when it reached a floor or a clear.
  if (from + gap < AWAY_GRACE_MINUTES * 60 && !pay.reached && !pay.cleared) return;
  const gains = awayGains(before, { ...holding(), runs: before.runs + pay.climbs });
  if (gains) show(from + gap, gains, true);
}

/** The player is here: an input, or the tab shown or hidden. Back from a long absence, say what it brought. */
export function seen() {
  const now = Date.now();
  settleGap(now);
  const gone = now - presence.seenAt;
  const faded = gone >= awayWindow(game.save).full * 1000;
  if (held && gone >= AWAY_GRACE_MINUTES * 60_000 && (left || faded)) {
    const gains = awayGains(held, { ...holding(), runs: game.save.runCount + unplayedClimbs });
    if (gains) show(gone / 1000, gains);
  }
  held = null;
  left = false;
  unplayedClimbs = 0;
  presence.seenAt = now;
  game.away = 0;
}

function show(seconds: number, gains: Gains, closed = false) {
  noteBack(seconds, closed, gains);
  const { full, cap } = awayWindow(game.save);
  ui.away = { id: ++noticeId, seconds, full, cap, ...gains, openedAt: Date.now(), runAt: game.save.runCount };
  notify();
}


/**
 * Whether the player may be watching though they have not touched anything for a while: the tab has stayed shown
 * and its window in front since they were last seen (the act's ending after a live clear, blood-moon.md B22).
 */
export function watching(): boolean {
  return !left && !document.hidden && document.hasFocus();
}

/** Close the notice of what the time away brought. */
export function closeAway() {
  if (!ui.away) return;
  ui.away = null;
  notify();
}

/**
 * Once a frame (and twice a second in a background tab), before the climb
 * moves: how long the player has been gone. Returns true when a gap the
 * loop missed was just paid for, so the loop does not play through it too.
 */
export function watchAway(): boolean {
  const now = Date.now();
  settleClosed();
  settleGap(now);
  if (!held && (document.hidden || now - presence.seenAt > SETTLE_MS)) held = holding();
  game.away = (now - presence.seenAt) / 1000;
  const paid = gapPaid;
  gapPaid = false;
  return paid;
}

/** Listen for the player: any input, and the tab being shown or hidden. */
export function startAwayWatch() {
  const opts = { capture: true, passive: true };
  for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) window.addEventListener(type, seen, opts);
  document.addEventListener('visibilitychange', () => {
    seen();
    // Hidden, the player has just left: what the climber holds now is what the absence starts from.
    if (document.hidden) {
      held = holding();
      left = true;
    }
  });
  // Another window in front: the player may have gone (the clock keeps counting from the last input).
  window.addEventListener('blur', () => (left = true));
}

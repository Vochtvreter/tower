/**
 * Time away (docs/specs/idle.md): when the player was last seen (an input,
 * or the tab shown or hidden), how long the climber has been left alone
 * (`game.away`, which the simulation's earnings read), and, on coming back
 * after `AWAY_GRACE_MINUTES` or more, a notice of what was earned meanwhile.
 */

import { AWAY_GRACE_MINUTES } from '../game/data';
import { awayWindow, hero } from '../game/sim';
import { notify } from './redraw';
import { game, ui } from './state';
import type { AwayNotice } from './state';

/** With no input for this long on a visible tab, an absence may have begun: what the climber holds is noted then. */
const SETTLE_MS = 2000;
/** How long the notice stays (owner: 10 seconds, and it can be closed sooner). */
const NOTICE_MS = 10_000;

/** When the player was last seen, by the wall clock, so a computer asleep in between counts. */
let lastSeen = Date.now();
/** What the climber held when the absence began, or null while the player is here. */
let held: { xp: number; gold: number; mats: Record<string, number>; runs: number } | null = null;
let noticeId = 0;
let noticeTimer: ReturnType<typeof setTimeout> | undefined;

function holding() {
  const c = hero(game);
  return { xp: c.xp, gold: game.save.gold, mats: { ...c.mats }, runs: game.save.runCount };
}

/** What changed between what was held on leaving and now, for the notice; null when nothing came of the time away. */
export function awayGains(
  before: { xp: number; gold: number; mats: Record<string, number>; runs: number },
  now: { xp: number; gold: number; mats: Record<string, number>; runs: number },
): Pick<AwayNotice, 'xp' | 'gold' | 'mats' | 'climbs'> | null {
  const mats = Object.entries(now.mats)
    .map(([m, n]): [string, number] => [m, n - (before.mats[m] ?? 0)])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  const out = { xp: Math.max(0, now.xp - before.xp), gold: Math.max(0, now.gold - before.gold), mats, climbs: Math.max(0, now.runs - before.runs) };
  return out.climbs || out.xp || out.gold || mats.length ? out : null;
}

/** The player is here: an input, or the tab shown or hidden. Back from a long absence, say what it brought. */
export function seen() {
  const now = Date.now();
  const gone = now - lastSeen;
  if (held && gone >= AWAY_GRACE_MINUTES * 60_000) welcome(gone / 1000, held);
  held = null;
  lastSeen = now;
  game.away = 0;
}

function welcome(seconds: number, before: NonNullable<typeof held>) {
  const gains = awayGains(before, holding());
  if (!gains) return;
  const { full, cap } = awayWindow(hero(game));
  ui.away = { id: ++noticeId, seconds, full, cap, ...gains };
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(closeAway, NOTICE_MS);
  notify();
}

/** Close the notice of what the time away brought. */
export function closeAway() {
  clearTimeout(noticeTimer);
  if (!ui.away) return;
  ui.away = null;
  notify();
}

/** Once a frame (and twice a second in a background tab), before the climb moves: how long the player has been gone. */
export function watchAway() {
  const now = Date.now();
  if (!held && (document.hidden || now - lastSeen > SETTLE_MS)) held = holding();
  game.away = (now - lastSeen) / 1000;
}

/** Listen for the player: any input, and the tab being shown or hidden. */
export function startAwayWatch() {
  const opts = { capture: true, passive: true };
  for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) window.addEventListener(type, seen, opts);
  document.addEventListener('visibilitychange', () => {
    seen();
    // Hidden, the player has just left: what the climber holds now is what the absence starts from.
    if (document.hidden) held = holding();
  });
}

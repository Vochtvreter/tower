/**
 * Usage tracking's side in the store (the recorder is `src/usage.ts`): where
 * the player is in the UI, worked out from `ui` (`placeOf`), noted once a
 * frame by the game loop, and the page's clicks, its leaving and the
 * Settings switch passed on to the recorder.
 */

import { hero } from '../game/sim';
import { POSTHOG, clickTarget, currentPlace, flushUsage, leaveUsage, notePlace, noteUsage, setUsageOn, startUsage, usageLogText } from '../usage';
import type { ClickNode, Collector } from '../usage';
import { game, settings, storage, ui } from './state';

type UiState = typeof ui;

/**
 * Where the player is, as a path: the screen, then whatever covers it
 * (a notice, the settings window, meditation, the Upgrades window with its
 * page and tab), or on the main screen the camera's view. `away` while the
 * tab is hidden.
 */
export function placeOf(u: Pick<UiState, 'screen' | 'camera' | 'upgrades' | 'settingsOpen' | 'meditation' | 'notice'>, hidden = false): string {
  if (hidden) return 'away';
  if (u.notice) return `notice/${u.notice.kind}`;
  if (u.settingsOpen) return 'settings';
  if (u.screen !== 'main') return u.screen;
  // The answer as a path or a tree (or weighing one) is a place of its own.
  if (u.meditation) return `meditation/${u.meditation.screen}${u.meditation.view && u.meditation.view !== 'list' ? `/${u.meditation.view}` : ''}`;
  if (u.upgrades) return u.upgrades.page === 'gear' ? `upgrades/gear/${u.upgrades.gear}` : `upgrades/${u.upgrades.page}`;
  return `main/${u.camera}`;
}

/** How far the player is, sent with each move so the paths can be split by it. */
function progress(): Record<string, string | number> {
  if (!game.save.classId) return { runs: game.save.runCount };
  const c = hero(game);
  return { cls: c.classId, level: c.level, tower: game.run?.towerId ?? game.save.towerId, runs: game.save.runCount };
}

/**
 * Where this page sends its events, or null. Only a built game on a real
 * address sends (the live site), so development, tests and the measuring
 * scripts on `localhost` stay out of the data; `?track` sends from anywhere
 * (to try it), `?notrack` from nowhere (the owner's own play, and the
 * script that checks the live site).
 */
export function collectorFor(search: string, hostname: string, built: boolean): Collector | null {
  if (/[?&]notrack\b/.test(search)) return null;
  if (/[?&]track\b/.test(search)) return POSTHOG;
  const local = hostname === 'localhost' || hostname.startsWith('127.') || hostname === '[::1]' || hostname === '';
  return built && !local ? POSTHOG : null;
}

/** Start recording, follow the page's clicks and its leaving. Called once, by `startLoop`. */
export function startUsageWatch() {
  startUsage({
    on: settings.usage,
    place: placeOf(ui, document.hidden),
    storage: storage(),
    collector: collectorFor(location.search, location.hostname, import.meta.env.PROD),
    context: {
      width: window.innerWidth,
      height: window.innerHeight,
      scale: Math.round(ui.layout.scale * 100) / 100,
      touch: matchMedia('(pointer: coarse)').matches,
      returning: !!game.save.classId,
      ...progress(),
    },
  });
  // Captured before the click does its job, so it is recorded where it was made.
  document.addEventListener(
    'click',
    (e) => {
      const { kind, target } = clickTarget(e.target as unknown as ClickNode);
      noteUsage('click', { kind, target, phase: game.run?.phase ?? 'none' });
    },
    true,
  );
  window.addEventListener('pagehide', () => leaveUsage('closed'));
}

/** Note where the player is: once a frame, from the game loop (and in a background tab, from its timer). */
export function watchUsage() {
  const place = placeOf(ui, document.hidden);
  if (place !== currentPlace()) {
    notePlace(place, progress());
    // A hidden tab may never come back: send what waits now.
    if (place === 'away') return flushUsage(true);
  }
  flushUsage();
}

/** A climb ended: how, and where. */
export function noteClimb(outcome: string, floor: number, seconds: number) {
  noteUsage('climb', { outcome, floor, seconds: Math.round(seconds), ...progress() });
}

export { usageLogText };

/** The Settings switch. */
export function followUsageSetting() {
  setUsageOn(settings.usage);
}

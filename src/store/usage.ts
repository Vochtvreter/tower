/**
 * Usage tracking's side in the store (the recorder is `src/usage.ts`): where
 * the player is in the UI, worked out from `ui` (`placeOf`), noted once a
 * frame by the game loop, and the page's clicks, its leaving and the
 * Settings switch passed on to the recorder.
 */

import { hero } from '../game/sim';
import { clickTarget, currentPlace, flushUsage, leaveUsage, notePlace, noteUsage, setUsageOn, startUsage, usageLogText } from '../usage';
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
  if (u.meditation) return `meditation/${u.meditation.screen}`;
  if (u.upgrades) return u.upgrades.page === 'gear' ? `upgrades/gear/${u.upgrades.gear}` : `upgrades/${u.upgrades.page}`;
  return `main/${u.camera}`;
}

/** How far the player is, sent with each move so the paths can be split by it. */
function progress(): Record<string, string | number> {
  if (!game.save.classId) return { runs: game.save.runCount };
  const c = hero(game);
  return { cls: c.classId, level: c.level, tower: game.run?.towerId ?? game.save.towerId, runs: game.save.runCount };
}

function collector(): Collector | null {
  const url = import.meta.env.VITE_USAGE_URL as string | undefined;
  const key = import.meta.env.VITE_USAGE_KEY as string | undefined;
  // `?notrack` keeps a page from sending (the owner's own play, and the scripts that check the live site).
  if (!url || !key || /[?&]notrack\b/.test(location.search)) return null;
  return { url, key };
}

/** Start recording, follow the page's clicks and its leaving. Called once, by `startLoop`. */
export function startUsageWatch() {
  startUsage({
    on: settings.usage,
    place: placeOf(ui, document.hidden),
    storage: storage(),
    collector: collector(),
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

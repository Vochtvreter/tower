/**
 * The root component: picks the screen (class select, towers, or the main screen with
 * meditation over it) and lays the settings window and notices on top.
 */

import { useEffect, useLayoutEffect, useMemo, useState } from 'preact/hooks';
import { drawGate } from '../frameRate';
import { TOWERS } from '../game/data';
import { bloodMoon } from '../game/sim';
import { installTower } from './scenery/install';
import { game, hideTip, ui, useGame } from '../store';
import { ClassSelect } from './ClassSelect';
import { ClownPeek } from './ClownPeek';
import { Dock } from './Dock';
import { Toast, Tooltip } from './common';
import { css } from './css';
import { BloodMoon } from './BloodMoon';
import { MoonWane } from './MoonWane';
import { FaceOff } from './FaceOff';
import { MainScreen } from './MainScreen';
import { MeditationScreen } from './Meditation';
import { Hold } from './Hold';
import { ErrorBoundary, NoticeLayer } from './Notice';
import { SettingsButton, SettingsWindow } from './Settings';
import { computeLayout } from './stage';
import type { Layout } from './stage';
import { TowerSelect } from './TowerSelect';

/**
 * The window's size in CSS pixels. `clientWidth` / `clientHeight` of the
 * page's root are the layout viewport, which a pinch or a double tap's zoom
 * does not shrink (`innerWidth` does, on iOS, and handed the game a phone's
 * half width as its whole window).
 */
function windowSize(): { w: number; h: number } {
  const root = document.documentElement;
  return { w: root.clientWidth || window.innerWidth, h: root.clientHeight || window.innerHeight };
}

/**
 * Turning a phone or tablet sends `resize` before the browser has its new
 * size (iOS Safari reports the old one, or one with the bars half drawn), so
 * the size is read again a few times after any change, until it settles.
 */
const SETTLE_MS = [60, 200, 450, 900];

function useLayout(dock: boolean): Layout {
  const [size, setSize] = useState(windowSize);
  useEffect(() => {
    let timers: number[] = [];
    const read = () => {
      const next = windowSize();
      setSize((was) => (was.w === next.w && was.h === next.h ? was : next));
    };
    const onChange = () => {
      read();
      for (const t of timers) clearTimeout(t);
      timers = SETTLE_MS.map((ms) => window.setTimeout(read, ms));
    };
    const vv = window.visualViewport;
    window.addEventListener('resize', onChange);
    window.addEventListener('orientationchange', onChange);
    window.addEventListener('pageshow', onChange);
    vv?.addEventListener('resize', onChange);
    screen.orientation?.addEventListener?.('change', onChange);
    return () => {
      for (const t of timers) clearTimeout(t);
      window.removeEventListener('resize', onChange);
      window.removeEventListener('orientationchange', onChange);
      window.removeEventListener('pageshow', onChange);
      vv?.removeEventListener('resize', onChange);
      screen.orientation?.removeEventListener?.('change', onChange);
    };
  }, []);
  return useMemo(() => computeLayout(size.w, size.h, dock), [size, dock]);
}

/** Keep keyboard navigation inside the topmost dialog, including notices with a single button. */
function useModalFocus(layer: string | null) {
  useLayoutEffect(() => {
    if (!layer) return;
    const dialog = document.querySelector<HTMLElement>(layer);
    if (!dialog) return;
    const controls = () => Array.from(dialog.querySelectorAll<HTMLElement>('button, input, textarea, select, a[href], [tabindex]'))
      .filter(el => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length > 0);
    if (!dialog.contains(document.activeElement)) controls()[0]?.focus();
    const cycle = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const items = controls();
      const first = items[0];
      const last = items.at(-1);
      if (!dialog.contains(document.activeElement) || document.activeElement === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    };
    document.addEventListener('keydown', cycle, true);
    return () => {
      document.removeEventListener('keydown', cycle, true);
      if (layer === '.settings' && !ui.settingsOpen && !ui.notice) {
        document.querySelector<HTMLElement>('button[aria-label="Settings"]')?.focus();
        // Escape's focus counts as the keyboard's, which opens a tip: nobody asked for the cog's.
        hideTip();
      }
    };
  }, [layer]);
}

export function App() {
  useGame();
  useModalFocus(ui.notice ? '.notice' : ui.settingsOpen ? '.settings' : null);
  let screen = ui.screen;
  if (!game.save.classId || !game.run) screen = 'class';
  // The dock stands beside every screen of a game underway; the class select has the window to itself.
  const dock = screen !== 'class';
  const layout = useLayout(dock);
  ui.layout = layout;
  const covered = !!ui.meditation || !!ui.faceoff || !!ui.bloodMoon || !!ui.ending;
  // As in MainScreen: the frame in which the screen under it comes back is drawn.
  useLayoutEffect(() => {
    if (!covered) drawGate.drawNext();
  }, [covered]);
  // A tower's scenery is painted the first time it can be seen: the one the climber stands in.
  if (game.run) installTower(TOWERS[game.run.towerId].theme, !!TOWERS[game.run.towerId].moon);
  return (
    // `overflow: clip` keeps it from scrolling; where clip is missing (Safari before 16), it is put back at once.
    <div class="fit" onScroll={unscroll} style={css({ width: (layout.width + layout.dockW) * layout.scale, height: (layout.height + layout.dockH) * layout.scale })}>
      {dock && (
        <ErrorBoundary bare>
          <Dock off={covered || ui.settingsOpen || !!ui.notice} />
        </ErrorBoundary>
      )}
      <div class={`viewport ${layout.portrait ? 'portrait' : ''} ${layout.side ? 'side' : ''} ${game.save.classId && bloodMoon(game) ? 'blood-moon' : ''}`} style={css({ left: layout.dockW * layout.scale, width: layout.width, height: layout.height, transform: `scale(${layout.scale})`, '--panel-w': `${layout.panel}px`, '--stage-h': `${layout.stageH}px`, '--scale': String(layout.scale) })}>
        <ErrorBoundary>
          <div style="display: contents" inert={ui.settingsOpen || !!ui.notice}>
            {screen === 'class' && <ClassSelect />}
            {screen === 'towers' && <TowerSelect />}
            {screen === 'main' && (
              // While meditating, the game underneath is out of reach and out of sight, and not redrawn.
              <div class={`main-wrap ${covered ? 'behind' : ''}`} inert={covered}>
                <Hold hold={covered}>
                  <MainScreen />
                </Hold>
              </div>
            )}
            {screen === 'main' && !covered && <ClownPeek />}
            {screen === 'main' && ui.meditation && <MeditationScreen />}
            {screen === 'main' && ui.faceoff && <FaceOff />}
            {screen === 'main' && ui.bloodMoon && <BloodMoon />}
            {screen === 'main' && ui.ending && <MoonWane />}
            {screen !== 'main' && <SettingsButton label />}
          </div>
          {/* Tips and toasts sit over every screen, not in the main screen, which is hidden while meditating (ux T1). */}
          <div style="display: contents" inert={!!ui.notice}>
            <SettingsWindow />
          </div>
          <Tooltip />
          <Toast />
        </ErrorBoundary>
        <NoticeLayer />
      </div>
    </div>
  );
}

/** Puts a box the browser scrolled back where it belongs: the game never scrolls under itself. */
function unscroll(e: Event) {
  const box = e.currentTarget as HTMLElement;
  if (box.scrollLeft || box.scrollTop) box.scrollTo(0, 0);
}

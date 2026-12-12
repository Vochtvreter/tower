/**
 * The root component: picks the screen (class select, towers, or the main screen with
 * meditation over it) and lays the settings window and notices on top.
 */

import { useEffect, useState } from 'preact/hooks';
import { bloodMoon } from '../game/sim';
import { installMoonScenery } from './scenery/install';
import { game, ui, useGame } from '../store';
import { ClassSelect } from './ClassSelect';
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

function useLayout(): Layout {
  const measure = () => computeLayout(window.innerWidth, window.innerHeight);
  const [layout, setLayout] = useState(measure);
  useEffect(() => {
    const onResize = () => setLayout(measure());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return layout;
}

export function App() {
  useGame();
  const layout = useLayout();
  ui.layout = layout;
  let screen = ui.screen;
  if (!game.save.classId || !game.run) screen = 'class';
  const covered = !!ui.meditation || !!ui.faceoff || !!ui.bloodMoon || !!ui.ending;
  // The blood towers' red scenery is painted the first time it can be seen, never before the moon has risen.
  if (game.save.classId && bloodMoon(game)) installMoonScenery();
  return (
    // `overflow: clip` keeps it from scrolling; where clip is missing (Safari before 16), it is put back at once.
    <div class="fit" onScroll={unscroll} style={css({ width: layout.width * layout.scale, height: layout.height * layout.scale })}>
      <div class={`viewport ${layout.portrait ? 'portrait' : ''} ${game.save.classId && bloodMoon(game) ? 'blood-moon' : ''}`} style={css({ width: layout.width, height: layout.height, transform: `scale(${layout.scale})`, '--panel-w': `${layout.panel}px`, '--stage-h': `${layout.stageH}px`, '--scale': String(layout.scale) })}>
        <ErrorBoundary>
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
          {screen === 'main' && ui.meditation && <MeditationScreen />}
          {screen === 'main' && ui.faceoff && <FaceOff />}
          {screen === 'main' && ui.bloodMoon && <BloodMoon />}
          {screen === 'main' && ui.ending && <MoonWane />}
          {screen !== 'main' && <SettingsButton label />}
          {/* Tips and toasts sit over every screen, not in the main screen, which is hidden while meditating (ux T1). */}
          <SettingsWindow />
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

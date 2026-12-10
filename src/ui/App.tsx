/**
 * The root component: picks the screen (class select, towers, or the main screen with
 * meditation over it) and lays the settings window and notices on top.
 */

import { useEffect, useState } from 'preact/hooks';
import { game, ui, useGame } from '../store';
import { ClassSelect } from './ClassSelect';
import { Toast } from './common';
import { css } from './css';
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
  return (
    <div class="fit" style={css({ width: layout.width * layout.scale, height: layout.height * layout.scale })}>
      <div class="viewport" style={css({ width: layout.width, height: layout.height, transform: `scale(${layout.scale})`, '--panel-w': `${layout.panel}px` })}>
        <ErrorBoundary>
          {screen === 'class' && <ClassSelect />}
          {screen === 'towers' && <TowerSelect />}
          {screen === 'main' && (
            // While meditating, the game underneath is out of reach and out of sight, and not redrawn.
            <div class={`main-wrap ${ui.meditation || ui.faceoff ? 'behind' : ''}`} inert={!!ui.meditation || !!ui.faceoff}>
              <Hold hold={!!ui.meditation || !!ui.faceoff}>
                <MainScreen />
              </Hold>
            </div>
          )}
          {screen === 'main' && ui.meditation && <MeditationScreen />}
          {screen === 'main' && ui.faceoff && <FaceOff />}
          {screen !== 'main' && <SettingsButton label />}
          {screen !== 'main' && <Toast />}
          <SettingsWindow />
        </ErrorBoundary>
        <NoticeLayer />
      </div>
    </div>
  );
}

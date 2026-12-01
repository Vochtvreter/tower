import { useEffect, useState } from 'preact/hooks';
import { game, ui, useGame } from '../store';
import { ClassSelect } from './ClassSelect';
import { css } from './css';
import { MainScreen } from './MainScreen';
import { STAGE_H, STAGE_W } from './stage';
import { TowerSelect } from './TowerSelect';

function useScale(): number {
  const measure = () => Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
  const [scale, setScale] = useState(measure);
  useEffect(() => {
    const onResize = () => setScale(measure());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return scale;
}

export function App() {
  useGame();
  const scale = useScale();
  ui.scale = scale;
  let screen = ui.screen;
  if (!game.save.classId || !game.run) screen = 'class';
  return (
    <div class="fit" style={css({ width: STAGE_W * scale, height: STAGE_H * scale })}>
      <div class="viewport" style={css({ transform: `scale(${scale})` })}>
        {screen === 'class' && <ClassSelect />}
        {screen === 'towers' && <TowerSelect />}
        {screen === 'main' && <MainScreen />}
      </div>
    </div>
  );
}

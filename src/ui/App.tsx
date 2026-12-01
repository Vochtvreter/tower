import { useEffect, useState } from 'preact/hooks';
import { game, ui, useGame } from '../store';
import { BuildScreen } from './BuildScreen';
import { ClassSelect } from './ClassSelect';
import { ClimbScreen } from './ClimbScreen';
import { TowerSelect } from './TowerSelect';
import { css } from './css';

const W = 1280;
const H = 800;

function useScale(): number {
  const measure = () => Math.min(window.innerWidth / W, window.innerHeight / H);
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
  let screen = ui.screen;
  if (!game.save.classId) screen = 'class';
  if (screen === 'climb' && !game.run) screen = 'towers';
  return (
    <div class="fit" style={css({ width: W * scale, height: H * scale })}>
      <div class="viewport" style={css({ transform: `scale(${scale})` })}>
        {screen === 'class' && <ClassSelect />}
        {screen === 'towers' && <TowerSelect />}
        {screen === 'climb' && <ClimbScreen />}
        {screen === 'build' && <BuildScreen />}
      </div>
    </div>
  );
}

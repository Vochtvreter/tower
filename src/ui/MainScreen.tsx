import { TOWERS } from '../game/data';
import { climbing } from '../game/sim';
import { cycleSpeed, doRetreat, game, go, setCamera, tipProps, toggleAuto, ui } from '../store';
import { Coin, Toast, Tooltip, fmt } from './common';
import { css } from './css';
import { Panel } from './Panel';
import { Planner } from './Planner';
import { RoomView } from './RoomView';
import { Sprite } from './sprites';
import { TowerView, roomCenter } from './TowerView';

function Hud() {
  const run = game.run!;
  const tower = TOWERS[run.towerId];
  const out = climbing(run);
  return (
    <header class="hud">
      <div class="hud-logo">
        <Sprite name="logo" size={26} />
        <span>TOWER</span>
      </div>
      <div class="hud-title">
        Tower {tower.numeral} · {tower.name}
        <span class="hud-run">{game.save.runCount > 0 ? `Run ${game.save.runCount}` : 'First climb'}</span>
      </div>
      <div class="hud-right">
        <div class="hud-gold" {...tipProps('Gold', 'Earned from enemies, chests and the reward at the end of every climb. Spend it in the shop and on upgrades.')}>
          <Coin size={18} />
          <span key={game.save.gold} class="gold-pop">
            {fmt(game.save.gold)}
          </span>
        </div>
        {out && run.phase !== 'dead' && run.phase !== 'victory' && (
          <button type="button" class="btn small" onClick={doRetreat} {...tipProps('Retreat', 'Walk back to the gate now. You still get the gold reward for the floor you reached.')}>
            Retreat
          </button>
        )}
        <button
          type="button"
          class={`btn small toggle ${game.save.autoClimb ? 'on' : ''}`}
          aria-pressed={game.save.autoClimb}
          onClick={toggleAuto}
          {...tipProps('Auto-climb', 'When on, the next climb starts by itself after a short wait at the gate.')}
        >
          <i />
          Auto-climb
        </button>
        <button type="button" class="btn small" onClick={cycleSpeed} aria-label={`Game speed ${game.save.speed}x. Click to change.`} {...tipProps('Game speed', 'Switch between 1x, 2x and 4x.')}>
          Speed {game.save.speed}x
        </button>
        <button type="button" class="btn small" onClick={() => go('towers')}>
          Towers
        </button>
      </div>
    </header>
  );
}

export function MainScreen() {
  const run = game.run!;
  const center = roomCenter(run);
  const cam = ui.camera;
  return (
    <div class="screen main">
      <Hud />
      <div class="main-body">
        <main class={`stage cam-${cam}`}>
          <div class="layer layer-tower" style={css({ transformOrigin: `${center.x}px ${center.y}px` })} aria-hidden={cam !== 'tower'}>
            <TowerView />
          </div>
          <div class="layer layer-room" aria-hidden={cam !== 'room'}>
            <RoomView />
          </div>
          <nav class="camera" aria-label="Camera">
            <button type="button" class={cam === 'tower' ? 'on' : ''} aria-pressed={cam === 'tower'} onClick={() => setCamera('tower')}>
              Tower
            </button>
            <button type="button" class={cam === 'room' ? 'on' : ''} aria-pressed={cam === 'room'} onClick={() => setCamera('room')}>
              Room
            </button>
          </nav>
        </main>
        <Panel />
      </div>
      <Planner />
      <Tooltip />
      <Toast />
    </div>
  );
}

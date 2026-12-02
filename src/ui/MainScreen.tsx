import { useEffect, useRef, useState } from 'preact/hooks';
import { TOWERS } from '../game/data';
import { climbing } from '../game/sim';
import { changeCount, doRetreat, setSpeed, game, go, setCamera, tipProps, toggleAuto, ui } from '../store';
import { Coin, Toast, Tooltip, fmt } from './common';
import { Hold, Keep } from './Hold';
import { css } from './css';
import { Panel } from './Panel';
import { Planner } from './Planner';
import { RoomView } from './RoomView';
import { SettingsButton } from './Settings';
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
        <div class="hud-gold" {...tipProps('Gold', 'Earned from enemies, chests and the reward at the end of every climb. Spend it in the shop (in the build planner, Plan) and on upgrades.')}>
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
          Auto-climb {game.save.autoClimb ? 'on' : 'off'}
        </button>
        <div class="seg" role="group" aria-label="Game speed" {...tipProps('Game speed', 'How fast the climb plays out.')}>
          {[1, 2, 4].map((n) => (
            <button type="button" key={n} class={game.save.speed === n ? 'on' : ''} aria-pressed={game.save.speed === n} aria-label={`Speed ${n}x`} onClick={() => setSpeed(n)}>
              {n}x
            </button>
          ))}
        </div>
        <button type="button" class="btn small" onClick={() => go('towers')}>
          Towers
        </button>
        <SettingsButton />
      </div>
    </header>
  );
}

/**
 * Time a camera layer needs to finish zooming out of view, in ms. After it
 * the layer is `visibility: hidden` (see `.layer` in styles.css), so there is
 * nothing to gain from keeping it up to date: it is held (no redraws) and
 * asleep (the browser skips its styles, animations and paint).
 */
const LAYER_OUT_MS = 1000;

export function MainScreen() {
  const run = game.run!;
  const center = roomCenter(run);
  const cam = ui.camera;
  // When the camera last moved, so the layer it left can be held once it is out of view.
  const moved = useRef({ cam, at: 0 });
  if (moved.current.cam !== cam) moved.current = { cam, at: performance.now() };
  const settled = performance.now() - moved.current.at > LAYER_OUT_MS;
  // The page is not redrawn while nothing happens (waiting at the gate), so
  // come back once the layer has left, to put it to sleep.
  const [, wake] = useState(0);
  useEffect(() => {
    if (settled) return;
    const timer = setTimeout(() => wake((n) => n + 1), moved.current.at + LAYER_OUT_MS + 20 - performance.now());
    return () => clearTimeout(timer);
  });
  const towerAsleep = settled && cam !== 'tower';
  const roomAsleep = settled && cam !== 'room';
  return (
    <div class="screen main">
      {/* The top bar shows the gold and the run's settings: it only redraws when one of them changes. */}
      <Keep deps={[game.save.gold, game.save.speed, game.save.autoClimb, game.save.runCount, run.towerId, run.phase, climbing(run), changeCount()]}>
        <Hud />
      </Keep>
      <div class="main-body">
        <main class={`stage cam-${cam}`}>
          <div class={`layer layer-tower ${towerAsleep ? 'asleep' : ''}`} style={css({ transformOrigin: `${center.x}px ${center.y}px` })} aria-hidden={cam !== 'tower'}>
            <Hold hold={towerAsleep}>
              <TowerView />
            </Hold>
          </div>
          <div class={`layer layer-room ${roomAsleep ? 'asleep' : ''}`} aria-hidden={cam !== 'room'}>
            <Hold hold={roomAsleep}>
              <RoomView />
            </Hold>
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

/**
 * The main screen: the stage with its two camera layers (the tower map and the room),
 * the top bar, the management panel, tooltip and toast.
 */

import { useEffect, useRef, useState } from 'preact/hooks';
import { FINAL_BOSS, TOWERS, finalOf } from '../game/data';
import { climbing, hero, isAttempt, summitNow } from '../game/sim';
import { changeCount, doRetreat, game, go, setCamera, tipProps, ui } from '../store';
import type { Camera } from '../store';
import { meditationInvites, openMeditation } from '../meditating';
import { chores } from './chores';
import { Coin, compact, fmt } from './common';
import { goldTipProps } from './goldTip';
import { Hold, Keep } from './Hold';
import { css } from './css';
import { Panel } from './Panel';
import { Upgrades } from './Upgrades';
import { Codex } from './Codex';
import { Menu } from './Menu';
import { RoomView } from './RoomView';
import { SettingsButton } from './Settings';
import { SpeedControl } from './SpeedControl';
import { Sprite } from './Sprite';
import { TowerView, roomCenter } from './TowerView';

function Hud() {
  const run = game.run!;
  const tower = TOWERS[run.towerId];
  const out = climbing(run);
  // The final boss is reached from the Towers screen: its button says so until the boss has fallen.
  const summit = summitNow(game);
  const bossWaits = !!summit && !hero(game).towers[summit]?.cleared && !isAttempt(run);
  return (
    <header class="hud">
      <div class="hud-logo">
        <Sprite name="logo" size={26} />
        <span>TOWER</span>
      </div>
      <div class="hud-title">
        {tower.numeral ? `Tower ${tower.numeral} · ${tower.name}` : tower.name}
      </div>
      <div class="hud-right">
        <div class="hud-gold" {...goldTipProps('Earned from enemies, chests and the reward at the end of every climb. Spend it in Upgrades: on raising your gear and on training.')}>
          <Coin size={18} />
          <span key={hero(game).gold} class="gold-pop">
            {/* Short on a phone, where the top bar has no room for millions (round 5: Pia's Settings went off its edge). */}
            {ui.layout.portrait ? compact(hero(game).gold) : fmt(hero(game).gold)}
          </span>
        </div>
        {/* Climbs loop by themselves, so the one way to stop them is to meditate; an attempt on the final boss is walked away from. */}
        {out && isAttempt(run) && run.phase !== 'dead' && run.phase !== 'victory' ? (
          <button type="button" class="btn small hud-retreat" onClick={doRetreat} {...tipProps('Retreat', 'Walk away from the fight now.')}>
            Retreat
          </button>
        ) : (
          (run.result || out || game.save.runCount > 0) && (
            <button
              type="button"
              // A ring while it is worth pointing at (ux T10): emphasis, not words.
              class={`btn small hud-retreat meditate-btn ${meditationInvites(chores().length) ? 'todo' : ''}`}
              data-track="hud-meditate"
              onClick={openMeditation}
              {...tipProps('Meditate', `${hero(game).name} sits down on top of the tower and plays the climb over in the mind’s eye, thousands of times, and weighs every upgrade (points, levels, gear, tiers and skills) for the goal you pick. Free. ${out ? 'This climb ends where it stands, as a retreat (its floor reward is paid), and the' : 'The'} next climb sets off when ${hero(game).name} rises.`)}
            >
              Meditate
            </button>
          )
        )}
        <SpeedControl />
        <button type="button" class={`btn small ${bossWaits ? 'boss-waits' : ''}`} data-track="towers" onClick={() => go('towers')} {...(bossWaits ? tipProps('Towers', `${finalOf(summit!)?.boss.name ?? FINAL_BOSS.name} waits above ${TOWERS[TOWERS[summit!].requires!].name.replace(/^The /, 'the ')}. Face it from here.`) : {})}>
          Towers
          {bossWaits && <span class="boss-dot" aria-label="the final boss waits" />}
        </button>
        <SettingsButton />
      </div>
    </header>
  );
}

/**
 * Time a camera layer needs to finish zooming out of view, in ms. After it
 * the layer is out of sight (see `.layer` in styles.css), so there is nothing
 * to gain from keeping it up to date: it is held (no redraws) and asleep (the
 * browser skips its styles, animations, paint and clicks).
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
  // A layer the camera is about to move to wakes up out of view, a step a
  // frame (WakeStep in store.ts): it is drawn while still asleep (the browser
  // skips its styles and paint), then shown at opacity 0 (`.warm` paints it
  // there) and held, so the frame the zoom starts in has little left to do.
  const layer = (to: Camera) => {
    const out = settled && cam !== to;
    const step = ui.waking?.to === to ? ui.waking.step : 'asleep';
    const shown = step === 'shown' || step === 'stale' || step === 'redrawn';
    return { asleep: out && !shown, held: out && step !== 'drawn' && step !== 'redrawn', warm: cam !== to && shown };
  };
  const tower = layer('tower');
  const room = layer('room');
  // The Upgrades window covers the whole screen. What is under it is not redrawn and not painted
  // (`.covered`), and the room's canvas stops; the camera's own classes still follow the climb, so
  // a zoom that comes due meanwhile has finished out of sight, not when the window closes.
  // The Codex and the hub cover it too; the drawer leaves the climb in view.
  const covered = !!ui.upgrades || !!ui.codex;
  return (
    <div class={`screen main ${covered ? 'covered' : ''}`}>
      {/* The top bar shows the gold and the run's settings: it only redraws when one of them changes. */}
      <Keep deps={[hero(game).gold, game.save.speed, game.save.classId, game.save.classId && game.save.chars[game.save.classId].rift.warps, game.save.runCount, run.towerId, run.phase, climbing(run), changeCount()]}>
        <Hud />
      </Keep>
      <div class="main-body">
        <main class={`stage cam-${cam}`}>
          <div class={`layer layer-tower ${tower.asleep ? 'asleep' : ''} ${tower.warm ? 'warm' : ''}`} style={css({ transformOrigin: `${center.x}px ${center.y}px` })} aria-hidden={cam !== 'tower'}>
            <Hold hold={tower.held || covered}>
              <TowerView />
            </Hold>
          </div>
          <div class={`layer layer-room ${room.asleep ? 'asleep' : ''} ${room.warm ? 'warm' : ''}`} aria-hidden={cam !== 'room'}>
            <Hold hold={room.held || covered}>
              <RoomView />
            </Hold>
          </div>
          <nav class="camera" aria-label="Camera">
            <button type="button" class={cam === 'tower' ? 'on' : ''} aria-pressed={cam === 'tower'} onClick={() => setCamera('tower')}>
              Map
            </button>
            <button type="button" class={cam === 'room' ? 'on' : ''} aria-pressed={cam === 'room'} onClick={() => setCamera('room')}>
              Room
            </button>
          </nav>
        </main>
        <Hold hold={covered}>
          <Panel />
        </Hold>
      </div>
      <Upgrades />
      <Codex />
      <Menu />
    </div>
  );
}

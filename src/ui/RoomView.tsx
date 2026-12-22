/**
 * The room (zoomed-in) view: the framed scene with its scenery, enemies' boxes,
 * plates, the canvas, the feed (at the gate, the gate's news and buttons) and the minimap. Its parts are in `room/`: what
 * stands still is drawn here with the page, what moves with the climb (the enemy,
 * the climber's plate, the action bar, the room's bell) redraws itself every frame.
 */

import { useRef } from 'preact/hooks';
import { TOWERS } from '../game/data';
import { currentRoom, isAttempt } from '../game/sim';
import { changeCount, game, saveShown, ui } from '../store';
import { Keep } from './Hold';
import { ROOM_H, ROOM_W } from './stage';
import { css } from './css';
import { CROWD } from '../render/flags';
import { SceneLayer } from './SceneLayer';
import { FxLayer } from './FxLayer';
import { RoomScenery } from './room/Scenery';
import { MOON_SETS } from './scenery/sets';
import { BossPlate, RoomPlate } from './room/RoomPlate';
import { Crowd, DyingFoe, FoeSpot } from './room/Foe';
import { HeroSpot } from './room/HeroSpot';
import { RoomBell } from './room/Bell';
import { ActionBar, Feed, Minimap, feedLines } from './room/RoomHud';
import { enemiesDown, foesOf } from './climbView';
import { GateBar, GateNews } from './room/Gate';

/**
 * The room is drawn as a framed scene (ROOM_W x ROOM_H) in the middle of the
 * stage, with its readouts around it rather than on top of it. On a bigger
 * stage the scene is zoomed in quarter steps; the readouts keep their size
 * and only get wider. Characters are drawn at whole multiples of their pixel
 * grid (32 units) so every pixel stays square.
 *
 * The climber is authored at 1.5x this scale (a 144px climber) and its
 * plate and shadow sit inside `.authored`, which shrinks them to fit. Every
 * figure, effect and floating number is painted on the room's one canvas
 * (FxLayer); the DOM here is the scenery, the plates and the shadows.
 *
 * This component is drawn with the page, which the climb redraws only when
 * its shape changes (a new room or enemy, a kill, the phase, the save: see
 * `climbShape` in store/redraw.ts), so everything it shows must follow from
 * those. Whatever moves between them is in a part that redraws itself
 * (`useFrame`): FoeSpot, HeroSpot, ActionBar and RoomBell.
 */
export function RoomView() {
  const run = game.run!;
  const tower = TOWERS[run.towerId];
  const floor = tower.floors[run.floor];
  const room = currentRoom(run);
  const e = run.enemy;
  const hasLadder = run.room === floor.rooms.length - 1 && run.floor < tower.floors.length - 1;
  const sceneKey = `${game.save.runCount}-${run.floor}-${run.room}`;
  const defeated = enemiesDown(run);
  const tolls = useRef<HTMLDivElement>(null);
  const zoom = ui.layout.roomZoom;
  const attempt = isAttempt(run);
  // a blood tower rebuilt with pieces of its own keeps its stone and has its moonlight from its own window
  const rebuilt = !!tower.moon && !!MOON_SETS[tower.theme] && room.type !== 'bridge';

  return (
    <div class={`room-view type-${room.type} theme-${tower.theme} ${tower.moon ? 'moonlit' : ''} ${rebuilt ? 'rebuilt' : ''}`} style={css({ '--gs': String(game.save.speed) })}>
      <div class="room-board" style={css({ width: ROOM_W * zoom })}>
        {/* An attempt on the final boss has no floors, rooms or enemy count to show: its plate is the boss's health in five phases. */}
        {attempt ? (
          <BossPlate />
        ) : (
          <Keep deps={[sceneKey, run.phase, run.roomTotal, defeated, !!run.dying, e ? e.type : '', run.pack?.length ?? 0, run.queue.map((q) => q.type).join(), changeCount()]}>
            <RoomPlate run={run} />
          </Keep>
        )}

        <div class="room-frame-box" style={css({ height: ROOM_H * zoom })}>
          <div class="room-frame" style={css({ transform: `scale(${zoom})` })}>
            <SceneLayer>
              <div class={`tolls ${run.phase === 'dead' ? 'dead' : ''}`} ref={tolls}>
                <div class="scene" key={sceneKey}>
                  <Keep deps={[sceneKey, room.type, tower.theme, run.phase === 'fight', hasLadder, changeCount()]}>
                    <RoomScenery tower={tower} room={room} floor={run.floor} hasLadder={hasLadder} chestOpen={run.phase !== 'fight'} />
                  </Keep>
                  {/* The blood moon's light: a shaft from high up and its pool on the floor where the fight stands (static). */}
                  {tower.moon && !rebuilt && <div class="moonlight" aria-hidden="true" />}
                  {/* A new key for every enemy, so each one arrives afresh. */}
                  {/* A pack's members are keyed by their own number, so one keeps its figure as it steps up to the front. */}
                  {foesOf(run).map((x) => (x.uid === undefined ? <FoeSpot key={`${sceneKey}-${run.roomIndex}`} /> : <FoeSpot key={`${sceneKey}-u${x.uid}`} uid={x.uid} />))}
                  {CROWD > 0 && <Crowd />}
                  {run.dying && <DyingFoe key={`d${run.dying.id}`} foe={run.dying} />}
                </div>
              </div>
              <RoomBell tolls={tolls} />

              <div class="authored">
                <HeroSpot />
              </div>
              <FxLayer />
              {run.phase === 'dead' && (
                <div class="banner-text fallen">
                  Fallen
                  <span>Back to the gate with everything you earned</span>
                </div>
              )}
              {run.phase === 'victory' && <div class="banner-text good">Tower cleared!</div>}
              <div class="vignette" />
            </SceneLayer>
          </div>
        </div>

        <div class="room-hud">
          {/* At the gate the feed and the action bar give way to the gate itself, so the camera can stay here between climbs. */}
          {run.phase === 'gate' ? (
            <>
              <Keep deps={[run.result, run.towerId, saveShown(), ui.milestones, changeCount()]}>
                <GateNews />
              </Keep>
              <GateBar />
            </>
          ) : (
            <>
              <Keep deps={[run.gold, run.xp, run.kills, feedLines(run).map((l) => `${l.line.id}${l.quiet}`).join(), changeCount()]}>
                <Feed run={run} />
              </Keep>
              <ActionBar />
            </>
          )}
          {!attempt && (
            <Keep deps={[run.floor, run.room, run.beatenBefore, run.towerId, changeCount()]}>
              <Minimap run={run} />
            </Keep>
          )}
        </div>
      </div>
    </div>
  );
}

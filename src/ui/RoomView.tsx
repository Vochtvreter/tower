import { CLASSES, SLOT_UNLOCKS, TOWERS, floorExtent, skillSlots } from '../game/data';
import { currentRoom, hero, heroStats } from '../game/sim';
import type { Fx } from '../game/types';
import { game, setCamera, ui } from '../store';
import { ROOM_H, ROOM_W } from './stage';
import { Bar, SkillTile } from './common';
import { Sprite } from './sprites';
import { css } from './css';

/**
 * The room is drawn as a framed scene (ROOM_W x ROOM_H) in the middle of the
 * stage, with its readouts around it rather than on top of it. On a bigger
 * stage the scene is zoomed in quarter steps; the readouts keep their size
 * and only get wider. Characters are drawn at whole multiples of their pixel
 * grid (32 units) so every pixel stays square.
 */
const HERO_X = 250;
const ENEMY_X = 470;
const HERO_SIZE = 96;

function enemySizeOf(e: { boss?: boolean; elite?: boolean }): number {
  return e.boss ? 192 : e.elite ? 128 : 96;
}

/** Alternate between two identical keyframe names so a new hit restarts the animation. */
function replay(base: string, seq: number): string {
  return seq === 0 ? '' : `${base}-${seq % 2 ? 'a' : 'b'}`;
}

function Window({ left, moon }: { left: number; moon?: boolean }) {
  return (
    <div class="window" style={css({ left })}>
      <div class="pane">
        <div class="pane-stars" />
        {moon && <div class="pane-moon" />}
        <div class="mullion v" />
        <div class="mullion h" />
      </div>
    </div>
  );
}

function Torch({ left, top = 150 }: { left: number; top?: number }) {
  return (
    <>
      <div class="glow" style={css({ left: left - 108, top: top - 108 })} />
      <div class="wall-torch" style={css({ left, top })}>
        <Sprite name="flame" size={32} class="flick" />
        <div class="cup" />
        <div class="stem" />
      </div>
    </>
  );
}

function FloatText({ fx }: { fx: Fx }) {
  const jitter = (fx.id * 37) % 48;
  const base = fx.target === 'hero' ? HERO_X - 6 : ENEMY_X + 12;
  const top = fx.kind === 'block' || fx.kind === 'ward' ? 300 : fx.kind === 'gold' ? 318 : 236;
  const left = fx.kind === 'block' ? HERO_X - 104 : base + jitter;
  return (
    <div class={`float ${fx.kind}`} style={css({ left, top: top - (fx.id % 3) * 10 })}>
      {fx.kind === 'hurt' ? `-${fx.text}` : fx.text}
    </div>
  );
}

function Minimap() {
  const run = game.run!;
  const tower = TOWERS[run.towerId];
  const count = tower.floors.length;
  return (
    <button type="button" class="minimap" onClick={() => setCamera('tower')} aria-label={`Tower map: floor ${run.floor + 1} of ${count}. Zoom out.`}>
      {tower.floors
        .map((floor, i) => ({ floor, i }))
        .reverse()
        .map(({ floor, i }) => {
          const [a, b] = floorExtent(floor);
          const cls = i === run.floor ? 'now' : i < run.floor ? 'done' : i === count - 1 ? 'boss' : '';
          return <span key={i} class={cls} style={css({ marginLeft: (a - 1) * 9, width: (b - a + 1) * 9, height: i === count - 1 ? 10 : 5 })} />;
        })}
      <b>
        Floor {run.floor + 1} / {count}
      </b>
    </button>
  );
}

export function RoomView() {
  const run = game.run!;
  const tower = TOWERS[run.towerId];
  const floor = tower.floors[run.floor];
  const room = currentRoom(run);
  const c = hero(game);
  const stats = heroStats(c);
  const speed = game.save.speed;
  const e = run.enemy;

  const lastRoom = run.room === floor.rooms.length - 1;
  const hasLadder = lastRoom && run.floor < tower.floors.length - 1;
  const corridor = room.type === 'corridor';
  const sceneKey = `${game.save.runCount}-${run.floor}-${run.room}`;

  const remaining = (e ? 1 : 0) + run.queue.length;
  const defeated = run.roomTotal - remaining;
  const cleared = run.roomTotal > 0 && remaining === 0;

  let heroMove = '';
  if (run.phase === 'walk' || run.phase === 'intro' || run.phase === 'gate') heroMove = run.phase === 'walk' ? 'walk-out' : '';
  else if (run.phase === 'climb') heroMove = 'climb-up';
  else if (run.phase === 'dead') heroMove = 'fallen';
  else heroMove = `arrive-${(run.floor + run.room) % 2 ? 'a' : 'b'}`;
  const timed = run.phase === 'walk' || run.phase === 'climb';

  const enemySize = e ? enemySizeOf(e) : 96;
  const slots = skillSlots(c.level);
  const leveled = run.time - run.leveledAt < 2.2;

  let status = '';
  if (run.phase === 'intro' || run.phase === 'gate') status = run.phase === 'gate' ? 'Waiting at the gate' : 'Setting off';
  else if (run.phase === 'climb') status = `Climbing to floor ${run.floor + 2}`;
  else if (run.phase === 'loot') status = 'Opening the chest';
  else if (run.phase === 'walk') status = 'Moving on';
  else if (cleared) status = 'Room cleared';
  else if (run.roomTotal > 0) status = `Enemy ${Math.min(defeated + 1, run.roomTotal)} of ${run.roomTotal}`;

  const zoom = ui.layout.roomZoom;

  return (
    <div class={`room-view type-${room.type}`}>
      <div class="room-board" style={css({ width: ROOM_W * zoom })}>
        <div class="room-plate">
          <div class="pix16b shadowed">
            Floor {run.floor + 1} · {room.name}
          </div>
          <div class="enemy-pips">
            {run.roomTotal > 0 &&
              Array.from({ length: run.roomTotal }, (_, i) => {
                const done = i < defeated;
                const now = !done && i === defeated && !!e;
                const upcoming = !done && !now ? run.queue[i - defeated - (e ? 1 : 0)] : undefined;
                const type = now ? e!.type : upcoming ? upcoming.type : 'skull';
                return (
                  <div key={i} class={`pip ${done ? 'done' : ''} ${now ? 'now' : ''}`}>
                    <Sprite name={done ? 'skull' : type} size={done ? 16 : 32} />
                  </div>
                );
              })}
            <span class="soft">{status}</span>
          </div>
        </div>

        <div class="room-frame-box" style={css({ height: ROOM_H * zoom })}>
          <div class="room-frame" style={css({ transform: `scale(${zoom})` })}>
            <div class="scene" key={sceneKey}>
              <div class="ceiling" />
              <div class="floor" />
              <div class="motes" />
              {corridor ? (
                <Torch left={410} top={190} />
              ) : (
                <>
                  {/* The boss stands taller than the torches, so they move out to the sides. */}
                  <Torch left={room.type === 'boss' ? 148 : 340} />
                  <Torch left={room.type === 'boss' ? 668 : 480} />
                  <Window left={210} />
                  <Window left={558} moon={room.type !== 'boss'} />
                  {room.type === 'boss' ? (
                    <div class="hung-bell">
                      <div class="rope" />
                      <Sprite name="bell" size={96} />
                    </div>
                  ) : (
                    <>
                      <div class="banner-rod" />
                      <div class="banner">
                        <Sprite name="logo" size={32} />
                      </div>
                    </>
                  )}
                </>
              )}
              <div class="pillar left" />
              <div class="pillar right" />
              <div class={`doorway ${room.type === 'gate' ? 'gate' : ''}`} />
              {hasLadder ? (
                <>
                  <div class="hatch" />
                  <div class="room-ladder" />
                  <div class="sign">To floor {run.floor + 2}</div>
                </>
              ) : (
                room.type !== 'boss' && <div class="doorway exit" />
              )}
              {room.type === 'treasure' && (
                <div class={`big-chest ${run.phase === 'fight' ? '' : 'open'}`}>
                  <Sprite name={run.phase === 'fight' ? 'chest' : 'chestOpen'} size={64} />
                </div>
              )}

              {e && (
                <div class={`enemy-wrap ${e.type} ${e.elite ? 'elite' : ''} ${e.boss ? 'boss' : ''}`} key={`${sceneKey}-${run.roomIndex}`}>
                  <div class="plate" style={css({ width: e.boss ? 176 : 124 })}>
                    <div class="row-between plate-text shadowed">
                      <span>{e.name}</span>
                      <span>{Math.max(0, Math.ceil(e.hp))}</span>
                    </div>
                    <Bar value={e.hp} max={e.maxHp} color={e.boss ? '#ffb84a' : e.elite ? '#ff5d6c' : '#6fdc5c'} class="hp" ghost />
                    {(e.stun > 0 || e.slow > 0) && <div class="plate-text shadowed status-tag">{e.stun > 0 ? 'Stunned' : 'Slowed'}</div>}
                  </div>
                  <div class="shadow" style={css({ width: enemySize * 0.8 })} />
                  <div class={replay('lunge-l', run.enemyAttackSeq)}>
                    <div class={replay('hit', run.enemyHurtSeq)}>
                      <Sprite name={e.type} size={enemySize} class={e.type === 'bat' || e.type === 'wraith' ? 'hover' : 'squish'} label={e.name} />
                    </div>
                  </div>
                </div>
              )}
              {run.dying && (
                <div class={`enemy-wrap dying ${run.dying.type} ${run.dying.elite ? 'elite' : ''} ${run.dying.boss ? 'boss' : ''}`} key={`d${run.dying.id}`}>
                  <Sprite name={run.dying.type} size={enemySizeOf(run.dying)} />
                </div>
              )}
            </div>

            <div class={`hero-wrap ${heroMove}`} style={timed ? { animationDuration: `${run.phaseDuration / speed}s` } : undefined}>
              <div class="plate" style={css({ width: 124 })}>
                <div class="row-between plate-text shadowed">
                  <span>{c.name}</span>
                  <span>{Math.ceil(run.hp)}</span>
                </div>
                <Bar value={run.hp} max={stats.maxHp} color="#e5484d" class="hp" ghost />
                {run.ward > 0 && <Bar value={run.ward} max={stats.maxHp * 0.1} color="#3fe0c5" class="ward" />}
              </div>
              <div class="shadow" style={css({ width: 76 })} />
              {run.bulwark && <div class="bulwark-up" />}
              <div class={replay('lunge-r', run.heroAttackSeq)}>
                <div class={replay('hit', run.heroHurtSeq)}>
                  <Sprite name={c.classId} size={HERO_SIZE} class={timed ? 'step' : 'bob'} label={`${c.name} the ${CLASSES[c.classId].name}`} />
                </div>
              </div>
              {leveled && <div class="level-up">Level up!</div>}
            </div>

            {run.phase === 'fight' && e && run.heroAttackSeq > 0 && (
              <Sprite name={c.classId === 'knight' ? 'slash' : 'burst'} size={72} class={`strike ${c.classId} ${replay('flash', run.heroAttackSeq)}`} />
            )}
            {run.fx.map((fx) => (
              <FloatText key={fx.id} fx={fx} />
            ))}
            {run.phase === 'dead' && <div class="banner-text bad">Defeated</div>}
            {run.phase === 'victory' && <div class="banner-text good">Tower cleared!</div>}
            <div class="vignette" />
          </div>
        </div>

        <div class="room-hud">
          <div class="combat-log" aria-live="off">
            {run.log.slice(-5).map((line) => (
              <div key={line.id} class={`log-${line.tone}`}>
                {line.text}
              </div>
            ))}
          </div>

          <div class="action-bar">
            <div class="swing">
              <div class="auto">
                <i />
                <span class="pix12">Auto-battle</span>
              </div>
              <div class="soft">{c.classId === 'knight' ? 'Next swing' : 'Next cast'}</div>
              <Bar value={run.phase === 'fight' && e ? run.swing : 0} max={1} color="#ffb84a" class="mid" />
            </div>
            <div class="skill-row">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} style={css({ width: 56 })}>
                  <SkillTile id={c.skills[i]} run={run} size={56} lockedLabel={i >= slots ? `Locked until level ${SLOT_UNLOCKS[i]}` : undefined} />
                </div>
              ))}
            </div>
          </div>

          <Minimap />
        </div>
      </div>
    </div>
  );
}

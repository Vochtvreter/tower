import { CLASSES, SLOT_UNLOCKS, TOWERS, floorRuns, skillSlots } from '../game/data';
import { currentRoom, hero, heroStats } from '../game/sim';
import type { Fx } from '../game/types';
import { game, setCamera } from '../store';
import { Bar, SkillTile } from './common';
import { Sprite } from './sprites';
import { css } from './css';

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

function Torch({ left, top = 230 }: { left: number; top?: number }) {
  return (
    <>
      <div class="glow" style={css({ left: left - 160, top: top - 160 })} />
      <div class="wall-torch" style={css({ left, top })}>
        <Sprite name="flame" size={40} class="flick" />
        <div class="cup" />
        <div class="stem" />
      </div>
    </>
  );
}

function FloatText({ fx }: { fx: Fx }) {
  const jitter = (fx.id * 37) % 70;
  const base = fx.target === 'hero' ? 190 : 540;
  const top = fx.kind === 'block' || fx.kind === 'ward' || fx.kind === 'poison' ? 470 : fx.kind === 'gold' ? 500 : 380;
  const left = fx.kind === 'block' ? 60 : base + jitter;
  return (
    <div class={`float ${fx.kind}`} style={css({ left, top: top - (fx.id % 3) * 14 })}>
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
          const cls = i === run.floor ? 'now' : i < run.floor ? 'done' : i === count - 1 ? 'boss' : '';
          return (
            <span key={i} class="mini-row" style={css({ height: i === count - 1 ? 18 : 8 })}>
              {floorRuns(floor).map(([a, b]) => (
                <i key={a} class={cls} style={css({ left: (a - 1) * 10, width: (b - a + 1) * 10 })} />
              ))}
            </span>
          );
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
  const bridge = room.type === 'bridge';
  const sceneKey = `${game.save.runCount}-${run.floor}-${run.room}`;

  const remaining = (e ? 1 : 0) + run.queue.length;
  const defeated = run.roomTotal - remaining;
  const cleared = run.roomTotal > 0 && remaining === 0;

  let heroMove = '';
  if (run.phase === 'walk' || run.phase === 'intro' || run.phase === 'gate') heroMove = run.phase === 'walk' ? `walk-out walk-out-${(run.floor + run.room) % 2 ? 'a' : 'b'}` : '';
  else if (run.phase === 'climb') heroMove = 'climb-up';
  else if (run.phase === 'dead') heroMove = 'fallen';
  else heroMove = `arrive-${(run.floor + run.room) % 2 ? 'a' : 'b'}`;
  const timed = run.phase === 'walk' || run.phase === 'climb';

  const enemySize = e ? (e.boss ? 256 : e.elite ? 176 : 144) : 144;
  const slots = skillSlots(c.level);
  const leveled = run.time - run.leveledAt < 2.2;

  let status = '';
  if (run.phase === 'intro' || run.phase === 'gate') status = run.phase === 'gate' ? 'Waiting at the gate' : 'Setting off';
  else if (run.phase === 'climb') status = `Climbing to floor ${run.floor + 2}`;
  else if (run.phase === 'loot') status = 'Opening the chest';
  else if (bridge) status = 'Crossing the bridge';
  else if (run.phase === 'walk') status = 'Moving on';
  else if (cleared) status = 'Room cleared';
  else if (run.roomTotal > 0) status = `Enemy ${Math.min(defeated + 1, run.roomTotal)} of ${run.roomTotal}`;

  return (
    <div class={`room-view type-${room.type} theme-${tower.theme}`}>
      <div class="scene" key={sceneKey}>
        {bridge && (
          <>
            <div class="bridge-sky" />
            <div class="bridge-spire left" />
            <div class="bridge-spire right" />
            <div class="bridge-rope" />
            <div class="bridge-deck" />
          </>
        )}
        {!bridge && <div class="ceiling" />}
        {!bridge && <div class="floor" />}
        {!bridge && <div class="motes" />}
        {bridge ? null : corridor ? (
          <Torch left={430} top={270} />
        ) : (
          <>
            <Torch left={340} />
            <Torch left={520} />
            <Window left={188} />
            <Window left={600} moon />
            {room.type === 'boss' && tower.theme === 'spire' ? (
              <div class="hung-bell">
                <div class="rope" />
                <Sprite name="bell" size={144} />
              </div>
            ) : (
              <>
                <div class="banner-rod" />
                <div class="banner">
                  <Sprite name={tower.theme === 'fangs' ? 'fang' : 'logo'} size={40} />
                </div>
              </>
            )}
          </>
        )}
        {!bridge && <div class="pillar left" />}
        {!bridge && <div class="pillar right" />}
        {!bridge && <div class={`doorway ${room.type === 'gate' ? 'gate' : ''}`} />}
        {bridge ? null : hasLadder ? (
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
            <Sprite name={run.phase === 'fight' ? 'chest' : 'chestOpen'} size={96} />
          </div>
        )}

        {e && (
          <div class={`enemy-wrap ${e.type} ${e.elite ? 'elite' : ''} ${e.boss ? 'boss' : ''}`} key={`${sceneKey}-${run.roomIndex}`}>
            <div class="plate" style={css({ width: e.boss ? 240 : 160 })}>
              <div class="row-between pix12 shadowed">
                <span>{e.name}</span>
                <span>{Math.max(0, Math.ceil(e.hp))}</span>
              </div>
              <Bar value={e.hp} max={e.maxHp} color={e.boss ? '#ffb84a' : e.elite ? '#ff5d6c' : '#6fdc5c'} class="hp" ghost />
              {(e.stun > 0 || e.slow > 0) && <div class="pix12 shadowed status-tag">{e.stun > 0 ? 'Stunned' : 'Slowed'}</div>}
            </div>
            <div class="shadow" style={css({ width: enemySize * 0.8 })} />
            <div class={replay('lunge-l', run.enemyAttackSeq)}>
              <div class={replay('hit', run.enemyHurtSeq)}>
                <Sprite name={e.type} size={enemySize} class={e.type === 'bat' || e.type === 'wraith' || e.type === 'gargoyle' ? 'hover' : 'squish'} label={e.name} />
              </div>
            </div>
          </div>
        )}
        {run.dying && (
          <div class={`enemy-wrap dying ${run.dying.type} ${run.dying.elite ? 'elite' : ''} ${run.dying.boss ? 'boss' : ''}`} key={`d${run.dying.id}`}>
            <Sprite name={run.dying.type} size={run.dying.boss ? 256 : run.dying.elite ? 176 : 144} />
          </div>
        )}
      </div>

      <div class={`hero-wrap ${heroMove}`} style={timed ? { animationDuration: `${run.phaseDuration / speed}s` } : undefined}>
        <div class="plate" style={css({ width: 160 })}>
          <div class="row-between pix12 shadowed">
            <span>{c.name}</span>
            <span>{Math.ceil(run.hp)}</span>
          </div>
          <Bar value={run.hp} max={stats.maxHp} color="#e5484d" class="hp" ghost />
          {run.ward > 0 && <Bar value={run.ward} max={stats.maxHp * 0.1} color="#3fe0c5" class="ward" />}
          {run.poison && <div class="pix12 shadowed poison-tag">Poisoned</div>}
        </div>
        <div class="shadow" style={css({ width: 112 })} />
        {run.bulwark && <div class="bulwark-up" />}
        <div class={replay('lunge-r', run.heroAttackSeq)}>
          <div class={replay('hit', run.heroHurtSeq)}>
            <Sprite name={c.classId} size={144} class={`${timed ? 'step' : 'bob'} ${run.poison ? 'poisoned' : ''}`} label={`${c.name} the ${CLASSES[c.classId].name}`} />
          </div>
        </div>
        {leveled && <div class="level-up">Level up!</div>}
      </div>

      {run.phase === 'fight' && e && run.heroAttackSeq > 0 && (
        <Sprite name={c.classId === 'knight' ? 'slash' : 'burst'} size={120} class={`strike ${c.classId} ${replay('flash', run.heroAttackSeq)}`} />
      )}
      {run.fx.map((fx) => (
        <FloatText key={fx.id} fx={fx} />
      ))}
      {run.phase === 'dead' && <div class="banner-text bad">Defeated</div>}
      {run.phase === 'victory' && <div class="banner-text good">Tower cleared!</div>}
      <div class="vignette" />

      <div class="room-plate">
        <div class="pix18 shadowed">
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
                  <Sprite name={done ? 'skull' : type} size={done ? 24 : 32} />
                </div>
              );
            })}
          <span class="shadowed soft">{status}</span>
        </div>
      </div>

      <Minimap />

      <div class="combat-log" aria-live="off">
        {run.log.slice(-4).map((line) => (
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
            <div key={i} style={css({ width: 68 })}>
              <SkillTile id={c.skills[i]} run={run} size={68} lockedLabel={i >= slots ? `Locked until level ${SLOT_UNLOCKS[i]}` : undefined} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

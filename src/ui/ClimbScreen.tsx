import { CLASSES, SKILLS, SLOT_NAME, TOWERS, blockShare, skillSlots, xpToNext, SLOT_UNLOCKS } from '../game/data';
import { hero, heroStats, itemName, startRun, unspentPoints } from '../game/sim';
import { SLOTS } from '../game/types';
import { act, game, go, setCamera, ui } from '../store';
import { Bar, Hud, ItemTile, SkillTile, SpeedButton, clock, fmt } from './common';
import { DefeatOverlay, VictoryOverlay } from './Overlays';
import { RoomView } from './RoomView';
import { Sprite } from './sprites';
import { TowerView, roomCenter } from './TowerView';
import { css } from './css';

function SidePanel() {
  const run = game.run!;
  const c = hero(game);
  const cls = CLASSES[c.classId];
  const stats = heroStats(c);
  const need = xpToNext(c.level);
  const spare = unspentPoints(c);
  const slots = skillSlots(c.level);
  return (
    <aside class="side">
      <div class="side-head">
        <div class="portrait">
          <Sprite name={c.classId} size={64} label={cls.name} />
        </div>
        <div class="side-id">
          <div class="name">{c.name}</div>
          <div class="muted">
            {cls.name} · Level {c.level}
          </div>
          <Bar value={c.xp} max={need} color="#8be05c" class="thin" />
          <div class="muted small">
            {fmt(c.xp)} / {fmt(need)} XP to level {c.level + 1}
          </div>
        </div>
      </div>

      <div class="stack6">
        <div class="row-between pix12">
          <span style={css({ color: '#ff8087' })}>Health</span>
          <span>
            {Math.ceil(run.hp)} / {stats.maxHp}
            {run.ward > 0 && <span style={css({ color: '#9ff7e6' })}> +{Math.ceil(run.ward)}</span>}
          </span>
        </div>
        <Bar value={run.hp} max={stats.maxHp} color="#e5484d" class="tall" />
      </div>

      <div class="grid3">
        <div class="stat-tile">
          <span style={css({ color: '#9cc3f0' })}>Armor</span>
          <b>{stats.armor}</b>
          <span class="muted">blocks {Math.round(blockShare(stats.armor) * 100)}%</span>
        </div>
        <div class="stat-tile">
          <span style={css({ color: '#ffb84a' })}>Power</span>
          <b>{Math.round(stats.power)}</b>
          <span class="muted">per hit</span>
        </div>
        <div class="stat-tile">
          <span style={css({ color: '#8be05c' })}>Speed</span>
          <b>{stats.speed.toFixed(2)}</b>
          <span class="muted">hits / sec</span>
        </div>
      </div>

      <div class="stack8">
        <div class="label">Items</div>
        <div class="grid4">
          {SLOTS.map((slot) => {
            const item = c.equipment[slot];
            return (
              <div class="slot" key={slot}>
                <ItemTile item={item} />
                <span class={item ? 'slot-name' : 'slot-name muted'}>{item ? itemName(item) : SLOT_NAME[slot]}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div class="stack8">
        <div class="label">Skills</div>
        <div class="grid4">
          {[0, 1, 2, 3].map((i) => {
            const id = c.skills[i];
            const locked = i >= slots;
            return (
              <div class="slot" key={i}>
                <SkillTile id={id} run={run} lockedLabel={locked ? `Locked until level ${SLOT_UNLOCKS[i]}` : undefined} />
                <span class={id ? 'slot-name' : 'slot-name muted'}>{id ? SKILLS[id].name : locked ? `Level ${SLOT_UNLOCKS[i]}` : 'Empty'}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div class="run-strip">
        <div>
          <span class="muted small">This run</span>
          <b>{clock(run.time)}</b>
        </div>
        <div>
          <span class="muted small">Slain</span>
          <b>{run.kills}</b>
        </div>
        <div>
          <span class="muted small">Gold found</span>
          <b style={css({ color: '#ffe9a8' })}>+{fmt(run.gold)}</b>
        </div>
      </div>

      <div class="side-actions">
        <button type="button" class="btn primary grow" onClick={() => go('build')}>
          Edit build
          {spare > 0 && <span class="badge">{spare}</span>}
        </button>
        <button type="button" class="btn" onClick={() => act(() => { startRun(game); ui.camera = 'tower'; })} title="Walk back to the gate and start over">
          Retreat
        </button>
      </div>
    </aside>
  );
}

export function ClimbScreen() {
  const run = game.run!;
  const tower = TOWERS[run.towerId];
  const center = roomCenter(run);
  const cam = ui.camera;
  return (
    <div class="screen climb">
      <Hud title={`Tower ${tower.numeral} · ${tower.name}`}>
        <span class="hud-run">Run {game.save.runCount}</span>
        <SpeedButton />
        <button type="button" class="btn small" onClick={() => go('towers')}>
          Towers
        </button>
      </Hud>
      <div class="climb-body">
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
        <SidePanel />
      </div>
      {run.phase === 'dead' && <DefeatOverlay />}
      {run.phase === 'victory' && <VictoryOverlay />}
    </div>
  );
}

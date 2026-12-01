import { TOWERS, floorExtent } from '../game/data';
import type { FloorDef, RoomDef, TowerDef } from '../game/data';
import { currentRoom, floorsBeaten, hero } from '../game/sim';
import type { RunResult } from '../game/types';
import type { Run } from '../game/types';
import { game, setCamera, startClimb, toggleAuto, ui } from '../store';
import { Bar, Coin, ItemTile, clock, fmt } from './common';
import { Sprite } from './sprites';
import { css } from './css';

/** Grid pitch of the tower map in px (cell + gap). */
const PITCH_X = 50;
const PITCH_Y = 46;
const ROW_H = 42;
/** The grid starts this far right of the tower's left edge (floor ruler plus gap). */
const GRID_LEFT = 60;
/** Height of the ground strip the tower stands on. */
const GROUND_H = 40;

function rowOf(tower: TowerDef, floor: number): number {
  // Row 0 and 1 belong to the double-height top floor.
  return floor === tower.floors.length - 1 ? 0 : tower.floors.length - floor;
}

/** Centre of the climber's room in stage coordinates, used as the zoom origin. */
export function roomCenter(run: Run): { x: number; y: number } {
  const tower = TOWERS[run.towerId];
  const room = currentRoom(run);
  const top = run.floor === tower.floors.length - 1;
  const width = (room.cols[1] - room.cols[0] + 1) * PITCH_X - 4;
  const { towerLeft, towerZoom: zoom, stageH } = ui.layout;
  // The tower is anchored to the ground at its bottom left and zoomed from there.
  const gridHeight = (tower.floors.length + 1) * PITCH_Y - 4;
  const fromTop = rowOf(tower, run.floor) * PITCH_Y + (top ? 44 : ROW_H / 2);
  return {
    x: towerLeft + zoom * (GRID_LEFT + (room.cols[0] - 1) * PITCH_X + width / 2),
    y: stageH - GROUND_H - zoom * (gridHeight - fromTop),
  };
}

interface Segment {
  left: number;
  width: number;
}

/** Columns of this room that the neighbouring floor does not cover, as left / right strips. */
function uncovered(room: RoomDef, other: FloorDef | undefined): { left?: Segment; right?: Segment } {
  if (!other) return {};
  const [a, b] = room.cols;
  const [oa, ob] = floorExtent(other);
  const out: { left?: Segment; right?: Segment } = {};
  if (a < oa) {
    const end = Math.min(b, oa - 1);
    out.left = { left: -4, width: (end - a + 1) * PITCH_X + 4 };
  }
  if (b > ob) {
    const start = Math.max(a, ob + 1);
    out.right = { left: (start - a) * PITCH_X - 4, width: (b - start + 1) * PITCH_X + 4 };
  }
  return out;
}

function torchSpots(width: number, ladder: number | null): number[] {
  const spots = width > 110 ? [24, width - 30] : [Math.round(width / 2) - 2];
  return spots.map((x) => (ladder !== null && Math.abs(x - ladder) < 18 ? (x + 26 < width - 8 ? x + 26 : x - 26) : x));
}

function RoomCell({ tower, fi, ri, run }: { tower: TowerDef; fi: number; ri: number; run: Run }) {
  const floor = tower.floors[fi];
  const room = floor.rooms[ri];
  const last = fi === tower.floors.length - 1;
  const [a, b] = room.cols;
  const width = (b - a + 1) * PITCH_X - 4;
  const current = fi === run.floor && ri === run.room;
  const cleared = fi < run.floor || (fi === run.floor && ri < run.room);
  const lit = cleared || current;
  // Beaten by an earlier climb but not yet passed on this one.
  const beaten = !lit && fi < run.beatenBefore;
  const ladder = floor.ladder !== undefined && floor.ladder >= a && floor.ladder <= b ? (floor.ladder - a) * PITCH_X + 18 : null;
  const roof = last ? {} : uncovered(room, tower.floors[fi + 1]);
  const under = fi === 0 ? {} : uncovered(room, tower.floors[fi - 1]);
  const death = game.save.towers[tower.id].lastDeath;
  const grave = !lit && death !== null && death.floor === fi && death.room === ri;

  const style = { gridColumn: `${a} / ${b + 1}`, gridRow: last ? '1 / 3' : String(tower.floors.length + 1 - fi) };
  const cls = `room ${lit ? 'lit' : beaten ? 'dim beaten' : 'dim'} ${room.type === 'corridor' ? 'low' : ''} ${current ? 'current pulse' : ''} ${last ? 'top' : ''}`;

  const deco = (
    <>
      {roof.left && <span class="merlon" style={css({ left: roof.left.left, width: roof.left.width })} />}
      {roof.right && <span class="merlon" style={css({ left: roof.right.left, width: roof.right.width })} />}
      {under.left && <span class="corbel cl" style={css({ left: under.left.left, width: under.left.width })} />}
      {under.right && <span class="corbel cr" style={css({ left: under.right.left, width: under.right.width })} />}
      {ladder !== null && <span class="ladder" style={css({ left: ladder, opacity: lit ? 1 : 0.5 })} />}
      {lit && room.type !== 'corridor' && torchSpots(width, ladder).map((x) => <span key={x} class="torch" style={css({ left: x })} />)}
      {room.type === 'gate' && (
        <>
          <span class="gate-door" />
          <span class="gate-banner" />
        </>
      )}
      {last && (
        <div class="spire">
          <div class="pole">
            <div class="flag" />
          </div>
          <div style={css({ width: 20, background: '#c9414a' })} />
          <div style={css({ width: 52, background: '#a8323a' })} />
          <div style={css({ width: 92, background: '#c9414a' })} />
          <div style={css({ width: 132, background: '#a8323a' })} />
          <div style={css({ width: 172, background: '#c9414a' })} />
          <div style={css({ width: 220, background: '#8a2832' })} />
        </div>
      )}
    </>
  );

  if (current) {
    const dead = run.phase === 'dead';
    return (
      <button type="button" class={cls} style={style} onClick={() => setCamera('room')} aria-label={`Floor ${fi + 1}, ${room.name}. Your climber is here. Zoom to room.`}>
        {deco}
        <span class="occupants">
          {dead ? <Sprite name="grave" size={24} /> : <Sprite name={hero(game).classId} size={32} class="bob" />}
          {run.enemy && !dead && <Sprite name={run.enemy.type} size={run.enemy.boss ? 64 : 32} />}
          {run.phase === 'loot' && <Sprite name="chestOpen" size={24} />}
        </span>
      </button>
    );
  }

  let icon = null;
  if (grave) icon = <Sprite name="grave" size={24} label="You fell here last run" />;
  else if (!lit) {
    if (room.type === 'combat') icon = <Sprite name="skull" size={24} />;
    else if (room.type === 'elite') icon = <Sprite name="eliteSkull" size={24} label="Elite enemy" />;
    else if (room.type === 'treasure') icon = <Sprite name="chest" size={24} label="Treasure" />;
    else if (room.type === 'boss')
      icon = (
        <>
          <Sprite name="bell" size={48} />
          <span class="boss-tag">
            <Sprite name="crown" size={32} />
            <span>Boss</span>
          </span>
        </>
      );
  } else if (room.type === 'treasure') icon = <Sprite name="chestOpen" size={24} style={css({ opacity: 0.6 })} />;

  return (
    <div class={cls} style={style}>
      {deco}
      {icon}
    </div>
  );
}

/** A gold line over the ceiling of the highest floor beaten before this climb: the personal best. */
function RecordLine({ tower, run }: { tower: TowerDef; run: Run }) {
  const n = tower.floors.length;
  const beaten = run.beatenBefore;
  if (beaten <= 0 || beaten >= n) return null;
  // Sits in the 4px gap above the top beaten floor, which is grid row n - beaten + 1 counted from 0.
  const top = (n - beaten + 1) * PITCH_Y - 4;
  const passed = run.floor >= beaten;
  return (
    <div class={`record ${passed ? 'passed' : ''}`} style={css({ top })} aria-hidden="true">
      <span class="record-tag">
        <Sprite name="pennant" size={16} />
        Best
      </span>
    </div>
  );
}

function focusText(run: Run): { head: string; line: string } {
  switch (run.phase) {
    case 'intro':
      return { head: 'Setting off', line: 'Through the gate and into the tower' };
    case 'walk':
      return { head: 'Moving on', line: 'Heading to the next room' };
    case 'climb':
      return { head: 'Climbing', line: `Up the ladder to floor ${run.floor + 2}` };
    case 'loot':
      return { head: 'Treasure', line: 'Opening the chest' };
    case 'dead':
      return { head: 'Fallen', line: 'Returning to the gate' };
    case 'victory':
      return { head: 'Victory', line: 'The tower is cleared' };
    default:
      return { head: 'Now fighting', line: '' };
  }
}

function bestText(tower: TowerDef, reached: number, beaten: number): string {
  if (beaten >= tower.floors.length) return 'Personal best: tower cleared';
  if (beaten > 0) return `Personal best: ${beaten} of ${tower.floors.length} floors beaten`;
  return reached > 0 ? 'Personal best: no floor beaten yet' : 'Not climbed yet';
}

function ResultBody({ r }: { r: RunResult }) {
  const title = r.outcome === 'fell' ? 'You fell' : r.outcome === 'cleared' ? 'Tower cleared' : 'Back at the gate';
  const line =
    r.outcome === 'fell'
      ? `Floor ${r.floor} · ${r.roomName}. Struck down by ${r.lastHit ? r.lastHit.enemy : 'the tower'}.`
      : r.outcome === 'cleared'
        ? 'The Bell Warden is silent. Every floor is yours.'
        : `You walked back from floor ${r.floor}.`;
  return (
    <>
      <span class="pix12 muted">
        Run {r.runNumber} · {clock(r.time)}
      </span>
      <span class={`gate-title ${r.outcome}`}>{title}</span>
      {r.newBest && r.outcome !== 'cleared' && (
        <span class="new-best">
          <Sprite name="pennant" size={16} />
          New personal best: floor {r.floor - 1} beaten
        </span>
      )}
      <span class="soft">{line}</span>
      <div class="reward">
        <Coin size={26} />
        <b>+{fmt(r.reward)}</b>
        <span>{r.reward > 0 ? `reward for reaching floor ${r.floor}` : 'Reach floor 2 to earn a climb reward'}</span>
      </div>
      <div class="gate-grid">
        <div>
          <span class="muted">Gold</span>
          <b style={css({ color: '#ffe9a8' })}>+{fmt(r.gold)}</b>
        </div>
        <div>
          <span class="muted">Experience</span>
          <b style={css({ color: '#c9f7a8' })}>+{fmt(r.xp)}</b>
        </div>
        <div>
          <span class="muted">Slain</span>
          <b>{r.kills}</b>
        </div>
      </div>
      {r.loot.length > 0 && (
        <div class="gate-loot">
          <span class="muted fs14">Found</span>
          {r.loot.slice(-4).map((item) => (
            <div style={css({ width: 40 })} key={item.id}>
              <ItemTile item={item} where="loot" height={40} icon={28} />
            </div>
          ))}
          {r.loot.length > 4 && <span class="muted fs14">+{r.loot.length - 4}</span>}
        </div>
      )}
    </>
  );
}

/** Shown while the climber waits at the gate: last climb's results and the start button. */
function GateCard() {
  const run = game.run!;
  const tower = TOWERS[run.towerId];
  const r = run.result;
  const auto = game.save.autoClimb;
  const c = hero(game);
  const counting = !!r && auto;
  return (
    <div class={`gate-card ${r ? r.outcome : 'first'}`}>
      {r ? (
        <ResultBody r={r} />
      ) : (
        <>
          <span class="pix12 amber">At the gate</span>
          <span class="gate-title">{tower.name}</span>
          <span class="soft">
            {tower.floors.length} floors and a boss at the top. {c.name} fights alone; your job is the build.
          </span>
          <span class="muted fs14">You start with no gear, so expect to fall early. Every climb brings experience, gold and items.</span>
        </>
      )}
      <button type="button" class="btn primary big climb-btn" onClick={startClimb}>
        {counting && <span class="climb-fill" style={css({ width: `${(1 - run.timer / run.phaseDuration) * 100}%` })} />}
        <span>{r ? 'Climb again' : 'Start the climb'}</span>
        {counting && <span class="climb-count">{Math.max(1, Math.ceil(run.timer))}s</span>}
      </button>
      {r && (
        <label class="auto-row">
          <input type="checkbox" checked={auto} onChange={toggleAuto} />
          <span>Climb again automatically</span>
        </label>
      )}
    </div>
  );
}

export function TowerView() {
  const run = game.run!;
  const tower = TOWERS[run.towerId];
  const progress = game.save.towers[tower.id];
  const count = tower.floors.length;
  const room = currentRoom(run);
  const focus = focusText(run);
  const e = run.enemy;

  return (
    <div class="tower-view">
      <div class="stars twinkle" />
      <div class="stars big" />
      <div class="moon">
        <div style={css({ width: 32 })} />
        <div style={css({ width: 48 })} />
        <div style={css({ width: 64, background: 'linear-gradient(90deg,#f4efe1 0 62%,#c2bedb 62% 87%,#f4efe1 87%)' })} />
        <div style={css({ width: 64 })} />
        <div style={css({ width: 64, background: 'linear-gradient(90deg,#f4efe1 0 25%,#c2bedb 25% 50%,#f4efe1 50%)' })} />
        <div style={css({ width: 64 })} />
        <div style={css({ width: 48, background: 'linear-gradient(90deg,#f4efe1 0 50%,#c2bedb 50% 67%,#f4efe1 67%)' })} />
        <div style={css({ width: 32 })} />
      </div>
      <div class="hills far" />
      <div class="hills near" />
      <div class="ground" />

      <div class="floor-plate">
        <div class="pix18">
          Floor {run.floor + 1} of {count}
        </div>
        <div class="floor-pips" aria-hidden="true">
          {tower.floors.map((_, i) => (
            <div key={i} class={i < run.floor ? 'done' : i === run.floor ? 'now' : i < run.beatenBefore ? 'beaten' : i === count - 1 ? 'boss' : i + 1 === progress.best ? 'best' : ''} />
          ))}
        </div>
        <div class="soft">{bestText(tower, game.save.towers[tower.id].best, floorsBeaten(game, tower.id))}</div>
      </div>

      <div class="tower-wrap" style={css({ left: ui.layout.towerLeft, transform: `scale(${ui.layout.towerZoom})` })}>
        <div class="ruler" aria-hidden="true">
          {tower.floors
            .map((_, i) => i)
            .reverse()
            .map((i) => (
              <div key={i} class={i === run.floor ? 'now' : i < run.beatenBefore ? 'beaten' : i === count - 1 ? 'boss' : i + 1 === progress.best ? 'best' : ''} style={i === count - 1 ? { gridRow: '1 / 3' } : undefined}>
                F{i + 1}
              </div>
            ))}
        </div>
        <div class="tower-grid" style={css({ gridTemplateColumns: `repeat(${tower.columns}, 46px)`, gridTemplateRows: `repeat(${count + 1}, ${ROW_H}px)` })}>
          {tower.floors.map((floor, fi) => floor.rooms.map((_, ri) => <RoomCell key={`${fi}-${ri}`} tower={tower} fi={fi} ri={ri} run={run} />))}
        </div>
        <RecordLine tower={tower} run={run} />
      </div>

      {run.phase === 'gate' ? <GateCard /> : <button type="button" class="focus-card" onClick={() => setCamera('room')}>
        <span class="pix12 amber">{focus.head}</span>
        <span class="pix15">
          Floor {run.floor + 1}
          <br />
          {room.name}
        </span>
        {e ? (
          <>
            <span class="focus-enemy">
              <Sprite name={e.type} size={32} />
              <span>
                <span class="fs16">{e.name}</span>
                <span class="muted">
                  Enemy {run.roomIndex + 1} of {run.roomTotal}
                </span>
              </span>
            </span>
            <Bar value={e.hp} max={e.maxHp} color="#6fdc5c" class="thin" />
          </>
        ) : (
          <span class="soft">{focus.line || 'Next enemy approaches'}</span>
        )}
        <span class="btn primary fake">Zoom to room</span>
      </button>}

      <div class="legend">
        <div><i class="sw lit" />Cleared</div>
        <div><i class="sw you" />You</div>
        <div><i class="sw dim" />Unexplored</div>
        <div><Sprite name="chest" size={16} />Treasure</div>
        <div><Sprite name="eliteSkull" size={16} />Elite</div>
        <div><i class="sw beaten" />Best so far</div>
        <div><Sprite name="grave" size={16} />Last fall</div>
      </div>
    </div>
  );
}

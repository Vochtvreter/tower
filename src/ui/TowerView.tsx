import { Component } from 'preact';
import type { CSSProperties, JSX } from 'preact';
import { ENEMIES, TOWERS, TOWER_ORDER, TOWER_RULES, floorColumns, xpToNext } from '../game/data';
import type { TowerDef } from '../game/data';
import { buyPrice, canUse, currentRoom, floorsBeaten, hero, itemName, itemSlot, sellValue, towerOpen, unchosenRows, unspentPoints } from '../game/sim';
import type { RunResult } from '../game/types';
import { SLOTS } from '../game/types';
import type { Run } from '../game/types';
import { act, game, go, openPlanner, setCamera, setTab, startClimb, tipProps, toggleAuto, toggleLegend, ui } from '../store';
import { Bar, Coin, ItemTile, clock, fmt, isUpgrade } from './common';
import { Sprite, iconOf } from './sprites';
import { css } from './css';
import { focusRow } from './TreeTab';
import { openMeditation } from '../meditating';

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

/** Runs of columns in a..b that are missing from `cols`. */
function gaps(a: number, b: number, cols: ReadonlySet<number>): [number, number][] {
  const out: [number, number][] = [];
  for (let c = a; c <= b; c++) {
    if (cols.has(c)) continue;
    const last = out[out.length - 1];
    if (last && last[1] === c - 1) last[1] = c;
    else out.push([c, c]);
  }
  return out;
}

const segment = (a: number, run: [number, number]): Segment => ({ left: (run[0] - a) * PITCH_X - 4, width: (run[1] - run[0] + 1) * PITCH_X + 4 });

interface Corbel extends Segment {
  side: 'l' | 'r';
}

/**
 * Stonework around a block spanning columns a..b on a floor: battlements where
 * nothing stands on top of it, and brackets where it overhangs the floor below.
 */
function stoneworkParts(tower: TowerDef, fi: number, a: number, b: number, roofed = false): { merlons: Segment[]; corbels: Corbel[] } {
  const top = fi === tower.floors.length - 1;
  const merlons = top || roofed ? [] : gaps(a, b, floorColumns(tower.floors[fi + 1])).map((run) => segment(a, run));
  const corbels: Corbel[] = [];
  if (fi > 0) {
    const below = floorColumns(tower.floors[fi - 1]);
    for (const run of gaps(a, b, below)) {
      const whole = run[0] === a && run[1] === b;
      let side: 'l' | 'r' | null = null;
      // The bracket leans on whichever side still has floor under it.
      if (whole) side = [...below].some((c) => c > b) ? 'l' : [...below].some((c) => c < a) ? 'r' : null;
      else if (run[0] === a) side = 'l';
      else if (run[1] === b) side = 'r';
      if (side) corbels.push({ ...segment(a, run), side });
    }
  }
  return { merlons, corbels };
}

function stonework(tower: TowerDef, fi: number, a: number, b: number, roofed = false) {
  const { merlons, corbels } = stoneworkParts(tower, fi, a, b, roofed);
  return (
    <>
      {merlons.map((m) => (
        <span key={`m${m.left}`} class="merlon" style={css({ left: m.left, width: m.width })} />
      ))}
      {corbels.map((c) => (
        <span key={`c${c.left}`} class={`corbel c${c.side}`} style={css({ left: c.left, width: c.width })} />
      ))}
    </>
  );
}

/** Each tower's roof: how steeply it steps in, its two alternating colours, the eaves, and what flies from the pole. */
const ROOFS: Record<TowerDef['theme'], { step: number; colors: [string, string]; eaves: string; top: 'flag' | 'lamp' | 'star' | null }> = {
  spire: { step: 40, colors: ['#c9414a', '#a8323a'], eaves: '#8a2832', top: 'flag' },
  fangs: { step: 28, colors: ['#3f8f9a', '#2f6f7a'], eaves: '#245761', top: null },
  beacon: { step: 30, colors: ['#3f6b74', '#2f5560'], eaves: '#ffd166', top: 'lamp' },
  ziggurat: { step: 64, colors: ['#e0b04a', '#b8862e'], eaves: '#8a5f22', top: null },
  needle: { step: 14, colors: ['#3a2d6b', '#2a2050'], eaves: '#1c1533', top: 'star' },
};

/** Size of the ink outline around the tower, in px: left, right and above every shape. */
const INK = 4;
/** Height of a merlon and a corbel, and the period and width of a merlon's teeth (styles.css). */
const MERLON_H = 8;
const CORBEL_H = 28;
const TOOTH_PITCH = 20;
const TOOTH_W = 10;

/**
 * The ink outline of a block's stonework, grown by INK to the left, the right
 * and upwards, the way the outline filter used to draw it: battlements whose
 * teeth each get their own outline, and brackets whose steps do.
 */
function stoneworkInk(tower: TowerDef, fi: number, a: number, b: number, roofed = false) {
  const { merlons, corbels } = stoneworkParts(tower, fi, a, b, roofed);
  return (
    <>
      {merlons.map((m) => {
        // The teeth start at the segment's left edge; the last one may be cut off by its end.
        const lastStart = Math.ceil(m.width / TOOTH_PITCH - 1) * TOOTH_PITCH;
        const end = Math.min(lastStart + TOOTH_W, m.width);
        return <span key={`m${m.left}`} class="merlon-ink" style={css({ left: m.left - INK, width: end + 2 * INK, height: MERLON_H + INK })} />;
      })}
      {corbels.map((c) => {
        // The corbel's steps (33% and 66% of its size, as .cl and .cr cut them), each widened by INK on both sides.
        const w = c.width;
        const h = CORBEL_H;
        const [x1, x2, y1, y2] = [0.33 * w, 0.66 * w, 0.33 * h + INK, 0.66 * h + INK];
        const W = w + 2 * INK;
        const H = h + INK;
        const pts =
          c.side === 'l'
            ? [[0, 0], [W, 0], [W, H], [x2, H], [x2, y2], [x1, y2], [x1, y1], [0, y1]]
            : [[0, 0], [W, 0], [W, y1], [x2 + 2 * INK, y1], [x2 + 2 * INK, y2], [x1 + 2 * INK, y2], [x1 + 2 * INK, H], [0, H]];
        const clipPath = `polygon(${pts.map(([x, y]) => `${+x.toFixed(2)}px ${+y.toFixed(2)}px`).join(', ')})`;
        return <span key={`c${c.left}`} class="corbel-ink" style={css({ left: c.left - INK, width: W, height: H, clipPath })} />;
      })}
    </>
  );
}

/** A stepped pixel roof sized to the block it sits on. */
function Roof({ width, theme }: { width: number; theme: TowerDef['theme'] }) {
  const roof = ROOFS[theme];
  const rows: number[] = [];
  for (let w = width + 24; w > 12; w -= roof.step) rows.unshift(w);
  return (
    <div class="spire">
      <div class="pole">{roof.top && <div class={roof.top} />}</div>
      {rows.map((w, i) => (
        <div key={w} style={css({ width: w, background: i === rows.length - 1 ? roof.eaves : roof.colors[i % 2] })} />
      ))}
    </div>
  );
}

/** What marks the boss room on the map before it is reached: the Spire's bell, and each later tower's own sign. */
const BOSS_MARK: Partial<Record<TowerDef['theme'], string>> = { spire: 'bell', beacon: 'lampMark', ziggurat: 'sunMark', needle: 'starMark' };

/** Where a floor's ladder stands in a block spanning columns a..b, in px from its left, if it is in it. */
function ladderAt(tower: TowerDef, fi: number, a: number, b: number): number | null {
  const ladder = tower.floors[fi].ladder;
  return ladder !== undefined && ladder >= a && ladder <= b ? (ladder - a) * PITCH_X + 18 : null;
}

function torchSpots(width: number, ladder: number | null): number[] {
  const spots = width > 110 ? [24, width - 30] : [Math.round(width / 2) - 2];
  return spots.map((x) => (ladder !== null && Math.abs(x - ladder) < 18 ? (x + 26 < width - 8 ? x + 26 : x - 26) : x));
}

function gridPlace(tower: TowerDef, fi: number, a: number, b: number) {
  const last = fi === tower.floors.length - 1;
  return { gridColumn: `${a} / ${b + 1}`, gridRow: last ? '1 / 3' : String(tower.floors.length + 1 - fi) };
}

/** Solid masonry that shapes the tower but is not part of the climb. */
function SceneryCell({ tower, fi, si }: { tower: TowerDef; fi: number; si: number }) {
  const block = tower.floors[fi].scenery![si];
  const [a, b] = block.cols;
  return (
    <div class="room solid" style={gridPlace(tower, fi, a, b)}>
      {stonework(tower, fi, a, b, block.roof)}
      {block.roof && <Roof width={(b - a + 1) * PITCH_X - 4} theme={tower.theme} />}
    </div>
  );
}

function RoomCell({ tower, fi, ri, run }: { tower: TowerDef; fi: number; ri: number; run: Run }) {
  const floor = tower.floors[fi];
  const room = floor.rooms[ri];
  const last = fi === tower.floors.length - 1;
  const [a, b] = room.cols;
  const width = (b - a + 1) * PITCH_X - 4;
  const bridge = room.type === 'bridge';
  const current = fi === run.floor && ri === run.room;
  const cleared = fi < run.floor || (fi === run.floor && ri < run.room);
  const lit = cleared || current;
  // Beaten by an earlier climb but not yet passed on this one.
  const beaten = !lit && fi < run.beatenBefore;
  const ladder = ladderAt(tower, fi, a, b);
  const death = game.save.towers[tower.id].lastDeath;
  const grave = !lit && death !== null && death.floor === fi && death.room === ri;

  const style = gridPlace(tower, fi, a, b);
  const cls = bridge
    ? `room bridge ${lit ? 'lit' : beaten ? 'dim beaten' : 'dim'} ${current ? 'current' : ''}`
    : `room ${lit ? 'lit' : beaten ? 'dim beaten' : 'dim'} ${room.type === 'corridor' ? 'low' : ''} ${current ? 'current' : ''} ${last ? 'top' : ''}`;

  const deco = bridge ? null : (
    <>
      {stonework(tower, fi, a, b)}
      {ladder !== null && <span class="ladder" style={css({ left: ladder, opacity: lit ? 1 : 0.5 })} />}
      {last && <Roof width={width} theme={tower.theme} />}
    </>
  );

  if (current) {
    // Who is in the room, its torches and its pulse are drawn over the tower (TowerLive).
    return (
      <button type="button" class={cls} style={style} onClick={() => setCamera('room')} aria-label={`Floor ${fi + 1}, ${room.name}. Your climber is here. Zoom to room.`}>
        {deco}
      </button>
    );
  }

  let icon = null;
  if (bridge) icon = null;
  else if (grave) icon = <Sprite name="grave" size={24} label="You fell here last run" />;
  else if (!lit) {
    if (room.type === 'combat') icon = <Sprite name="skull" size={24} />;
    else if (room.type === 'elite') icon = <Sprite name="eliteSkull" size={24} label="Elite enemy" />;
    else if (room.type === 'treasure') icon = <Sprite name="chest" size={24} label="Treasure" />;
    else if (room.type === 'boss')
      icon =
        BOSS_MARK[tower.theme] ? (
          <>
            <Sprite name={BOSS_MARK[tower.theme]!} size={48} />
            <span class="boss-tag">
              <Sprite name="crown" size={32} />
              <span>Boss</span>
            </span>
          </>
        ) : (
          <span class="boss-tag stacked">
            <Sprite name="crown" size={32} />
            <span>Boss</span>
          </span>
        );
  }

  return (
    <div class={cls} style={style}>
      {deco}
      {icon}
    </div>
  );
}

/**
 * The warm light the tower gives off into the night, drawn behind it: a soft
 * shadow around every block and roof, which the tower then covers. It used to
 * be a blurred drop-shadow filter on the tower itself, but the game redraws
 * the screen every frame and the browser has to blur the whole tower again
 * each time. A box-shadow is painted once and kept. It only depends on the
 * tower's layout, so it never needs to redraw.
 */
class TowerGlow extends Component<{ tower: TowerDef; template: CSSProperties }> {
  shouldComponentUpdate(next: { tower: TowerDef }) {
    // The grid template is worked out from the tower, so the tower alone decides.
    return next.tower !== this.props.tower;
  }
  render() {
    const { tower, template } = this.props;
    const block = (key: string, fi: number, [a, b]: [number, number], roofed: boolean) => (
      <i key={key} style={gridPlace(tower, fi, a, b)}>
        {roofed && <Roof width={(b - a + 1) * PITCH_X - 4} theme={tower.theme} />}
      </i>
    );
    const last = tower.floors.length - 1;
    return (
      <div class="tower-glow" style={template} aria-hidden="true">
        {tower.floors.map((floor, fi) => (floor.scenery ?? []).map((sc, si) => block(`s${fi}-${si}`, fi, sc.cols, !!sc.roof)))}
        {tower.floors.map((floor, fi) => floor.rooms.map((room, ri) => block(`${fi}-${ri}`, fi, room.cols, fi === last && room.type !== 'bridge')))}
      </div>
    );
  }
}

/**
 * The ink outline around the tower, drawn behind it: every block, battlement,
 * bracket and roof again in ink, grown by INK px to the left, the right and
 * upwards, which the tower then covers. It used to be a drop-shadow filter on
 * the tower itself, but a filter is redone by the compositor on every frame
 * and the camera's zoom blows the tower up fivefold, so zooming in and out
 * stuttered. Like the glow, this only depends on the tower's layout and is
 * painted once.
 */
class TowerInk extends Component<{ tower: TowerDef; template: CSSProperties }> {
  shouldComponentUpdate(next: { tower: TowerDef }) {
    return next.tower !== this.props.tower;
  }
  render() {
    const { tower, template } = this.props;
    const last = tower.floors.length - 1;
    const block = (key: string, fi: number, [a, b]: [number, number], kind: 'block' | 'bridge', roofed: boolean, stones: boolean) => (
      <i key={key} class={kind === 'bridge' ? 'bridge' : undefined} style={gridPlace(tower, fi, a, b)}>
        {stones && stoneworkInk(tower, fi, a, b, roofed)}
        {roofed && <Roof width={(b - a + 1) * PITCH_X - 4} theme={tower.theme} />}
      </i>
    );
    return (
      <div class="tower-ink" style={template} aria-hidden="true">
        {tower.floors.map((floor, fi) => (floor.scenery ?? []).map((sc, si) => block(`s${fi}-${si}`, fi, sc.cols, 'block', !!sc.roof, true)))}
        {tower.floors.map((floor, fi) =>
          floor.rooms.map((room, ri) => {
            const bridge = room.type === 'bridge';
            return block(`${fi}-${ri}`, fi, room.cols, bridge ? 'bridge' : 'block', fi === last && !bridge, !bridge);
          }),
        )}
      </div>
    );
  }
}

/**
 * Everything on the tower map that moves: torches flickering in the rooms
 * passed, the pulse around the current room and who is in it. They are
 * drawn over the tower, not in it, so the tower itself only changes from room
 * to room. (When its ink outline was a filter, anything moving inside it made
 * the browser draw the outline again every frame: 20 fps on a large high-DPI
 * screen.)
 */
function TowerLive({ tower, run, template }: { tower: TowerDef; run: Run; template: CSSProperties }) {
  const cells: JSX.Element[] = [];
  tower.floors.forEach((floor, fi) =>
    floor.rooms.forEach((room, ri) => {
      const current = fi === run.floor && ri === run.room;
      const lit = current || fi < run.floor || (fi === run.floor && ri < run.room);
      const bridge = room.type === 'bridge';
      const torches = lit && !bridge && room.type !== 'corridor';
      if (!lit && room.type !== 'gate') return;
      const [a, b] = room.cols;
      const width = (b - a + 1) * PITCH_X - 4;
      const dead = run.phase === 'dead';
      const cell = (
        <div key={`${fi}-${ri}`} class={`live ${bridge ? 'bridge' : ''} ${room.type === 'corridor' ? 'low' : ''}`} style={gridPlace(tower, fi, a, b)}>
          {/* Back to front as in the room itself: its pulse, its torches, the gate, who is there. */}
          {current && !bridge && <span class="here" />}
          {torches && (
            <span class="live-torches">
              {torchSpots(width, ladderAt(tower, fi, a, b)).map((x) => (
                <span key={x} class="torch" style={css({ left: x })} />
              ))}
            </span>
          )}
          {/* The gate's door and banner hang in front of its torches. */}
          {room.type === 'gate' && (
            <>
              <span class="gate-door" />
              <span class="gate-banner" />
            </>
          )}
          {/* A treasure room passed shows its chest open, in front of the torches. */}
          {!current && room.type === 'treasure' && <Sprite name="chestOpen" size={24} style={css({ opacity: 0.6 })} />}
          {current && (
            <span class="occupants">
              {dead ? <Sprite name="grave" size={24} /> : <Sprite name={hero(game).classId} size={32} class="bob" />}
              {run.enemy && !dead && <Sprite name={run.enemy.boss && width < 150 ? iconOf(run.enemy.type) : run.enemy.type} size={run.enemy.boss && width >= 150 ? 48 : 32} />}
              {run.phase === 'loot' && <Sprite name="chestOpen" size={24} />}
            </span>
          )}
        </div>
      );
      // The current room's pulse spills over its neighbours, so it goes last, on top.
      if (current) cells.push(cell);
      else cells.unshift(cell);
    }),
  );
  return (
    <div class="tower-live" style={template} aria-hidden="true">
      {cells}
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

/** The map key stays open by itself until this many climbs have been made. */
const KEY_CLIMBS = 3;

function bestText(tower: TowerDef, reached: number, beaten: number): string {
  if (beaten >= tower.floors.length) return 'Personal best: tower cleared';
  if (beaten > 0) return `Personal best: ${beaten} of ${tower.floors.length} floors beaten`;
  return reached > 0 ? 'Personal best: no floor beaten yet' : 'Not climbed yet';
}

/** A thing worth doing at the gate before the next climb, and how to get to where it is done. */
interface Chore {
  id: string;
  open: () => void;
  icon: string;
  text: string;
}

function chores(): Chore[] {
  const c = hero(game);
  const out: Chore[] = [];
  const points = unspentPoints(c);
  if (points > 0) out.push({ id: 'points', open: () => setTab('build'), icon: 'power', text: `${points} stat ${points === 1 ? 'point' : 'points'} to spend` });
  const waiting = unchosenRows(c);
  if (waiting.length > 0) out.push({ id: 'skills', open: () => act(() => focusRow(waiting[0])), icon: 'star', text: waiting.length === 1 ? 'A new skill to choose in the tree' : `${waiting.length} skills to choose in the tree` });
  const empty = SLOTS.filter((slot) => !c.equipment[slot] && game.save.collection.some((item) => itemSlot(item) === slot && canUse(item, c.classId))).length;
  if (empty > 0) out.push({ id: 'empty', open: () => setTab('items'), icon: 'armor', text: `${empty} empty ${empty === 1 ? 'slot' : 'slots'} you have an item for` });
  const deals = game.save.shop.filter((item) => isUpgrade(item) && buyPrice(item) <= game.save.gold).length;
  if (deals > 0) out.push({ id: 'shop', open: openPlanner, icon: 'coin', text: `${deals} ${deals === 1 ? 'upgrade' : 'upgrades'} you can afford in the shop` });
  return out;
}

/**
 * What the last climb achieved. A fall is the normal end of a climb, so the
 * card leads with what was gained and what to do next, not with the defeat.
 */
function ResultBody({ r }: { r: RunResult }) {
  const run = game.run!;
  const tower = TOWERS[run.towerId];
  const c = hero(game);
  const levels = ui.climbStart ? c.level - ui.climbStart.level : 0;
  const sold = r.loot.filter((item) => r.sold.includes(item.id));
  const kept = r.loot.filter((item) => !r.sold.includes(item.id));
  const title = r.outcome === 'cleared' ? 'Tower cleared' : `Reached floor ${r.floor}`;
  const line =
    r.outcome === 'fell'
      ? `Fell in ${/^The /.test(r.roomName) ? '' : 'the '}${r.roomName}${r.lastHit ? ` to ${r.lastHit.enemy}` : ''}.`
      : r.outcome === 'cleared'
        ? `${ENEMIES[tower.boss].name} is defeated. Every floor is yours.`
        : 'You walked back to the gate.';
  const need = xpToNext(c.level);
  const todo = chores();
  return (
    <>
      <span class="pix12 muted">
        Climb {r.runNumber} · {clock(r.time)}
      </span>
      <span class={`gate-title ${r.outcome === 'cleared' ? 'cleared' : r.newBest ? 'best' : ''}`}>{title}</span>
      {r.newBest && r.outcome !== 'cleared' && (
        <span class="new-best">
          <Sprite name="pennant" size={16} />
          New best: floor {r.floor - 1} beaten
        </span>
      )}
      <span class="soft">{line}</span>

      {ui.milestones.map((m) => (
        <div class="first" key={m.id}>
          <Sprite name="pennant" size={20} />
          <span>
            <b>{m.title}</b>
            {m.text}
          </span>
        </div>
      ))}

      <div class="gains">
        <div class="gain">
          <Coin size={20} />
          <b style={css({ color: '#ffe9a8' })}>+{fmt(r.gold + r.reward)}</b>
          <span>{r.reward > 0 ? `gold · ${fmt(r.reward)} for floor ${r.floor}` : 'gold'}</span>
        </div>
        <div class="gain">
          <Sprite name="star" size={20} />
          <b style={css({ color: '#c9f7a8' })}>+{fmt(r.xp)}</b>
          <span>{levels > 0 ? (levels === 1 ? 'XP · level up!' : `XP · ${levels} levels up!`) : `XP · ${fmt(need - c.xp)} to level ${c.level + 1}`}</span>
        </div>
        <Bar value={c.xp} max={need} color="#8be05c" class="thin" />
        {r.reward === 0 && r.outcome === 'fell' && ui.milestones.length === 0 && <div class="gain-tip">Reach floor 2 and every climb pays a gold reward.</div>}
      </div>

      {kept.length > 0 && (
        <div class="gate-loot">
          <span class="muted fs14">Kept</span>
          {kept.slice(-5).map((item) => (
            <div style={css({ width: 36 })} key={item.id}>
              <ItemTile item={item} where="loot" height={36} icon={24} />
            </div>
          ))}
          {kept.length > 5 && <span class="muted fs14">+{kept.length - 5}</span>}
        </div>
      )}
      {sold.length > 0 && (
        <div class="gate-sold muted fs14" {...tipProps('Finds you had already', 'Items of a kind you already have, no better than yours, are sold on the spot. The gold is counted in the climb\'s gold.')}>
          {kept.length === 0 ? 'Found' : 'Also found'} {sold.length} {sold.length === 1 ? 'item' : 'items'} you had as good or better: sold for <Coin size={13} />
          {fmt(sold.reduce((n, i) => n + sellValue(i), 0))}
        </div>
      )}

      {r.bought.length > 0 && (
        <div class="gate-loot">
          <span class="muted fs14">Bought on order</span>
          {r.bought.slice(-5).map((item) => (
            <div style={css({ width: 36 })} key={item.id}>
              <ItemTile item={item} where="loot" height={36} icon={24} />
            </div>
          ))}
          {r.bought.length > 5 && <span class="muted fs14">+{r.bought.length - 5}</span>}
        </div>
      )}
      {r.missed.length > 0 && (
        <div class="gate-missed">
          Could not buy {r.missed.map(itemName).join(', ')} on order: {r.missed.length === 1 ? 'it' : 'they'} needed more gold, or you found one as good on the way.
        </div>
      )}

      {todo.length > 0 && (
        <div class="chores">
          <span class="pix12 amber">Before you climb</span>
          {todo.map((t) => (
            <button type="button" key={t.id} class="chore" onClick={t.open}>
              <Sprite name={t.icon} size={20} />
              <span>{t.text}</span>
              <i aria-hidden="true">›</i>
            </button>
          ))}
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
  // After a clear, point at the tower that just opened (if the climber has not been there yet).
  const after = TOWER_ORDER[TOWER_ORDER.indexOf(tower.id) + 1];
  const nextTower = r?.outcome === 'cleared' && after && towerOpen(game, after) && game.save.towers[after].best === 0 ? after : null;
  return (
    <div class={`gate-card ${r ? r.outcome : 'first'}`}>
      {/* Everything above the buttons scrolls if it ever outgrows the stage, so the buttons always stay in view. */}
      <div class="gate-body">
        {r ? (
          <ResultBody r={r} />
        ) : (
          <>
            <span class="pix12 amber">At the gate</span>
            <span class="gate-title">{tower.name}</span>
            <span class="soft">
              {tower.floors.length} floors, with a boss at the top.
            </span>
            {tower.baseDepth === 0 ? (
              <ul class="how">
                <li>
                  <Sprite name={c.classId} size={24} />
                  <span>{c.name} climbs and fights alone.</span>
                </li>
                <li>
                  <Sprite name="power" size={24} />
                  <span>You shape the build: stats, skills and gear.</span>
                </li>
                <li>
                  <Sprite name="grave" size={24} />
                  <span>Falling is part of it. You keep everything and climb again stronger.</span>
                </li>
              </ul>
            ) : (
              <>
                <span class="muted fs14">A new tower: tougher enemies, better loot, and a shop stocked to match.</span>
                {tower.rule && (
                  <span class="fs14 rule-line">
                    <b>{TOWER_RULES[tower.rule].name}.</b> {TOWER_RULES[tower.rule].text}
                  </span>
                )}
              </>
            )}
          </>
        )}
      </div>
      <button type="button" class="btn primary big climb-btn" onClick={startClimb}>
        {counting && <span class="climb-fill" style={css({ transform: `scaleX(${Math.max(0, Math.min(1, 1 - run.timer / run.phaseDuration))})` })} />}
        <span>{r ? 'Climb again' : 'Start the climb'}</span>
        {counting && <span class="climb-count">{Math.max(1, Math.ceil(run.timer))}s</span>}
      </button>
      <button
        type="button"
        class="btn meditate-btn"
        onClick={openMeditation}
        {...tipProps('Meditate', `${c.name} sits down on top of the tower and plays the climb over in the mind’s eye, thousands of times, to find a better split of points or better gear among what you own. Free. The next climb waits until ${c.name} rises.`)}
      >
        Meditate
      </button>
      {nextTower && (
        <button type="button" class="btn good" onClick={() => go('towers')}>
          {TOWERS[nextTower].name} is open
        </button>
      )}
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
  // The key explains the map on the first few climbs, then waits behind its button.
  const legendOpen = ui.legendOpen ?? game.save.runCount < KEY_CLIMBS;
  const tower = TOWERS[run.towerId];
  const progress = game.save.towers[tower.id];
  const count = tower.floors.length;
  const room = currentRoom(run);
  const focus = focusText(run);
  const e = run.enemy;
  const template = css({ gridTemplateColumns: `repeat(${tower.columns}, 46px)`, gridTemplateRows: `repeat(${count + 1}, ${ROW_H}px)` });

  return (
    <div class={`tower-view theme-${tower.theme}`}>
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
        <div class="tower-body">
          <TowerGlow tower={tower} template={template} />
          <TowerInk tower={tower} template={template} />
          <div class={`tower-grid theme-${tower.theme}`} style={template}>
            {tower.floors.map((floor, fi) => (floor.scenery ?? []).map((_, si) => <SceneryCell key={`${tower.id}-s${fi}-${si}`} tower={tower} fi={fi} si={si} />))}
            {tower.floors.map((floor, fi) => floor.rooms.map((_, ri) => <RoomCell key={`${tower.id}-${fi}-${ri}`} tower={tower} fi={fi} ri={ri} run={run} />))}
          </div>
          <TowerLive tower={tower} run={run} template={template} />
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
              <Sprite name={iconOf(e.type)} size={32} />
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

      <div class="legend-wrap">
        {tower.rule && (
          <div class="rule-tag" {...tipProps(TOWER_RULES[tower.rule].name, TOWER_RULES[tower.rule].text)}>
            Tower rule: {TOWER_RULES[tower.rule].name}
          </div>
        )}
        {legendOpen && (
          <div class="legend" id="map-key">
            <div><i class="sw lit" />Cleared</div>
            <div><i class="sw you" />You</div>
            <div><i class="sw dim" />Unexplored</div>
            <div><Sprite name="chest" size={16} />Treasure</div>
            <div><Sprite name="eliteSkull" size={16} />Elite</div>
            <div><i class="sw beaten" />Best so far</div>
            <div><Sprite name="grave" size={16} />Last fall</div>
          </div>
        )}
        <button type="button" class="legend-toggle" aria-expanded={legendOpen} aria-controls="map-key" onClick={() => toggleLegend(!legendOpen)}>
          <b>?</b>
          {legendOpen ? 'Hide map key' : 'Map key'}
        </button>
      </div>
    </div>
  );
}

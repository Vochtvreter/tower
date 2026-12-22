/**
 * The progress chart: the last climbs of this class in a tower, plotted and listed,
 * against the forecast.
 */

import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { TOWERS, TOWER_ORDER } from '../game/data';
import type { Forecast } from '../game/forecast';
import { climbsOf, floorsBeaten, hero, isAttempt } from '../game/sim';
import type { ClimbRecord } from '../game/types';
import { forecastForBuild, forecastsAvailable } from '../forecasting';
import { changeCount, game, look, saveShown, tipProps, ui } from '../store';
import type { ProgressMetric } from '../store';
import { Keep } from './Hold';
import { brokenPath, perMinute, rollingAverages } from './averages';
import { clock, fmt } from './common';
import { reachText } from './ForecastView';
import { FinalCard } from './TowerSelect';

/*
 * The panel's account of how the climbs are going: the last climbs of this
 * class in this tower on a chart (one column a climb, how far it got, the
 * average of the last few, the personal best and the forecast for the next),
 * with the averages over the chosen window above it and the newest climbs
 * listed below it. Everything comes from `save.climbs`, which the store fills
 * as climbs end; nothing here shows the climb in progress.
 */

/** Climbs the rolling average spans. */
const AVERAGE_OF = 5;
/** Window sizes to choose from; 0 is every climb kept. */
const WINDOWS = [10, 25, 50, 0];

/** How far up a tower a depth in rooms is, in floors: 5.5 is halfway through the sixth floor. */
export function floorPos(towerId: string, depth: number): number {
  const floors = TOWERS[towerId].floors;
  let left = depth;
  for (let f = 0; f < floors.length; f++) {
    const n = floors[f].rooms.length;
    if (left < n) return f + left / n;
    left -= n;
  }
  return floors.length;
}

/** A floor position as the player reads it: "F6.5" is halfway through floor 6. */
function floorText(towerId: string, pos: number): string {
  const count = TOWERS[towerId].floors.length;
  return pos >= count ? 'Clear' : `F${(Math.floor((pos + 1) * 10) / 10).toFixed(1)}`;
}

/**
 * Gold or XP a minute of game time (a minute at 1x), counting the wait at the gate, as forecasts and meditation do
 * (R2-B9: one clock). A climb made during a warp is not counted four times richer, nor one made at 1x poorer.
 */
function valueOf(metric: ProgressMetric, r: ClimbRecord): number {
  if (metric === 'gold') return perMinute(r.gold, r);
  if (metric === 'xp') return perMinute(r.xp, r);
  return floorPos(r.towerId, r.depth);
}

function forecastValue(metric: ProgressMetric, f: Forecast): number {
  if (metric === 'gold') return f.goldPerMinute;
  if (metric === 'xp') return f.xpPerMinute;
  return floorPos(f.towerId, f.depth);
}

function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** Whether a climb counts in the averages: not one the game closed under. */
const counted = (r: ClimbRecord) => r.ended !== 'closed';

/** What a climb did, in a sentence, for its tip and the list. */
function climbText(r: ClimbRecord): string {
  const the = /^The /.test(r.roomName) ? '' : 'the ';
  if (r.ended === 'away') return `${r.outcome === 'cleared' ? 'Cleared the tower' : `Fell on floor ${r.floor} in ${the}${r.roomName}`} while you were away, with the game closed: one of the climbs that time was paid from. ${clock(r.time)}, ${fmt(r.gold)} gold, ${fmt(r.xp)} XP.`;
  const end =
    r.ended === 'closed'
      ? `The game closed on floor ${r.floor}, in ${the}${r.roomName}: the climb ended there and kept what it earned. Left out of the averages.`
      : r.outcome === 'cleared'
        ? 'Cleared the tower.'
        : r.outcome === 'retreated'
          ? `Walked back from floor ${r.floor}, ${r.roomName}.`
          : `Fell on floor ${r.floor} in ${the}${r.roomName}${r.foe ? ` to ${r.foe}` : ''}.`;
  return `${end} ${clock(r.time)}, ${fmt(r.gold)} gold, ${fmt(r.xp)} XP, ${r.kills} ${r.kills === 1 ? 'kill' : 'kills'}.`;
}

/** The tower whose climbs are shown: the one picked, else where the climber stands. */
function shownTower(): string {
  // An attempt on the final boss is not a climb and has no floors to chart: the tower the climber came from stays shown.
  const here = (isAttempt(game.run) ? game.run?.backTo : undefined) ?? game.run?.towerId ?? hero(game).towerId;
  return ui.progressTower && TOWERS[ui.progressTower] ? ui.progressTower : here;
}

interface Tile {
  metric: ProgressMetric | null;
  value: string;
  label: string;
  diff?: { text: string; tone: 'up' | 'down' | '' };
  tip: [string, string];
}

function change(now: number, then: number, text: (d: number) => string, close: number): Tile['diff'] {
  const d = now - then;
  if (Math.abs(d) < close) return { text: '≈', tone: '' };
  return { text: `${d > 0 ? '▲' : '▼'}${text(Math.abs(d))}`, tone: d > 0 ? 'up' : 'down' };
}

function tilesFor(towerId: string, all: ClimbRecord[], allBefore: ClimbRecord[], windowText: string): Tile[] {
  const tower = TOWERS[towerId];
  // A climb the game closed under says nothing of how far climbs get (R2 ux T2).
  const shown = all.filter(counted);
  const before = allBefore.filter(counted);
  const avg = (metric: ProgressMetric, list: ClimbRecord[]) => mean(list.map((r) => valueOf(metric, r)));
  // Compared only with enough climbs before to stand for them: a few early ones would make any window look like a leap.
  const comparable = before.length >= Math.min(shown.length, 5) && shown.length > 0;
  const diff = (metric: ProgressMetric, text: (d: number) => string, close: number) => (comparable ? change(avg(metric, shown), avg(metric, before), text, close) : undefined);
  const compared = before.length >= Math.min(shown.length, 5) && shown.length > 0 ? ` The arrow compares them with the ${before.length} climbs before.` : '';
  const beaten = floorsBeaten(game, towerId);
  const none = shown.length === 0;
  // With no climbs, a tip says so rather than "how far the last 0 climbs got" (round 4, Ada).
  const tiles = (list: Tile[]) => (none ? list.map((t) => (t.label === 'Best' ? t : { ...t, tip: [t.tip[0], 'No climbs here yet: it fills in as you climb.'] as [string, string] })) : list);
  return tiles([
    {
      metric: 'floor',
      value: none ? '–' : floorText(towerId, avg('floor', shown)),
      label: 'Avg floor',
      diff: diff('floor', (d) => d.toFixed(1), 0.05),
      tip: ['Average floor', `How far the ${windowText} got on average. F6.5 is halfway through floor 6, counted by the rooms beaten.${compared}`],
    },
    {
      metric: 'floor',
      value: `${beaten >= tower.floors.length ? beaten : hero(game).towers[towerId]?.best ?? 0}/${tower.floors.length}`,
      label: 'Best',
      tip: ['Personal best', `The highest floor reached in ${tower.name}, as the Towers screen counts it. On the chart it is the dashed line and the amber floor.`],
    },
    {
      metric: 'gold',
      value: none ? '–' : fmt(avg('gold', shown)),
      label: 'Gold/min',
      diff: diff('gold', (d) => fmt(d), 0.5),
      tip: ['Gold per minute', `Gold the ${windowText} earned per minute of game time (as at 1x, whatever the speed), with the climb reward and the wait at the gate counted in.${compared}`],
    },
    {
      metric: 'xp',
      value: none ? '–' : fmt(avg('xp', shown)),
      label: 'XP/min',
      diff: diff('xp', (d) => fmt(d), 0.5),
      tip: ['XP per minute', `Experience the ${windowText} earned per minute of game time (as at 1x, whatever the speed), with the wait at the gate counted in.${compared}`],
    },
  ]);
}

/* ------------------------------------------------------------------ */
/* The chart                                                           */
/* ------------------------------------------------------------------ */

const COLOR = {
  row: '#12101f',
  rowAlt: '#1a1730',
  boss: '#3a1a2a',
  label: '#7d76a6',
  bossLabel: '#e5484d',
  climb: '#7d76a6',
  best: '#ffe9a8',
  clear: '#8be05c',
  amber: '#ffb84a',
  level: '#8be05c',
  build: '#3fe0c5',
  edge: '#0b0a14',
};

/** A round step for a value axis: 1, 2 or 5 times a power of ten. */
function niceStep(max: number, lines: number): number {
  const raw = max / lines;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  return [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? raw;
}

function short(n: number): string {
  return n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(Math.round(n));
}

interface ChartProps {
  towerId: string;
  metric: ProgressMetric;
  /** Every climb kept, oldest first; the chart shows the last `count` of them. */
  all: ClimbRecord[];
  count: number;
  forecast: Forecast | null;
  width: number;
  height: number;
}

function Chart({ towerId, metric, all, count, forecast, width, height }: ChartProps) {
  const tower = TOWERS[towerId];
  const floors = tower.floors.length;
  const start = all.length - count;
  const shown = all.slice(start);
  const values = all.map((r) => valueOf(metric, r));
  const next = forecast ? forecastValue(metric, forecast) : null;
  const L = 30;
  const R = 6;
  const T = 4;
  const B = 16;
  const pw = Math.max(10, width - L - R);
  const ph = Math.max(10, height - T - B);
  const cols = shown.length + (next !== null ? 1 : 0);
  const colW = pw / Math.max(cols, 1);
  const x = (i: number) => L + (i + 0.5) * colW;
  // The floor chart spans the tower; the others run from 0 to a round number above the highest value.
  const top = metric === 'floor' ? floors : (() => {
    const max = Math.max(1, ...values.slice(start), next ?? 0);
    const step = niceStep(max, 3);
    return Math.ceil((max * 1.08) / step) * step;
  })();
  const y = (v: number) => T + ph - (Math.min(top, Math.max(0, v)) / top) * ph;
  const dot = Math.max(3, Math.min(8, Math.floor(colW * 0.7)));
  const parts: preact.JSX.Element[] = [];

  // The best floor reached, its row's label in amber (the dashed line below runs through it); none once cleared.
  const bestRow = floorsBeaten(game, towerId) < floors ? (hero(game).towers[towerId]?.best ?? 0) : 0;
  // Background: the tower's floors, or value lines.
  if (metric === 'floor') {
    const rowH = ph / floors;
    const every = Math.max(1, Math.ceil(13 / rowH));
    // The boss's row and the best floor's are labelled first, then every `every`th, skipping one that would touch a
    // label already placed (playtest round 3, Ada: F12 over F11 in a chart squeezed by the welcome card).
    const labelled: number[] = [];
    for (const f of [floors - 1, bestRow - 1, ...Array.from({ length: floors }, (_, i) => i).filter((i) => i % every === 0)]) {
      if (f >= 0 && labelled.every((k) => Math.abs(k - f) * rowH >= 12)) labelled.push(f);
    }
    for (let f = 0; f < floors; f++) {
      const boss = f === floors - 1;
      parts.push(<rect key={`r${f}`} x={L} y={y(f + 1)} width={pw} height={rowH + 0.5} fill={boss ? COLOR.boss : f % 2 ? COLOR.rowAlt : COLOR.row} />);
      if (labelled.includes(f))
        parts.push(
          <text key={`l${f}`} x={L - 5} y={y(f + 0.5) + 4} text-anchor="end" class="pc-axis" fill={f + 1 === bestRow ? COLOR.amber : boss ? COLOR.bossLabel : COLOR.label}>
            F{f + 1}
          </text>,
        );
    }
  } else {
    parts.push(<rect key="bg" x={L} y={T} width={pw} height={ph} fill={COLOR.row} />);
    const step = niceStep(top, 3);
    for (let v = step; v <= top + 1e-9; v += step) {
      parts.push(<rect key={`g${v}`} x={L} y={Math.round(y(v))} width={pw} height={1} fill={COLOR.rowAlt} />);
      parts.push(
        <text key={`gl${v}`} x={L - 5} y={y(v) + 4} text-anchor="end" class="pc-axis" fill={COLOR.label}>
          {short(v)}
        </text>,
      );
    }
  }

  // The forecast's column.
  if (next !== null) parts.push(<rect key="fc" x={x(cols - 1) - colW / 2} y={T} width={colW} height={ph} fill={COLOR.amber} opacity={0.07} />);

  // Where the build changed and where a level was gained.
  let lastLabel = -Infinity;
  shown.forEach((r, i) => {
    const prev = all[start + i - 1];
    if (!prev) return;
    if (r.build !== prev.build) parts.push(<rect key={`b${i}`} x={Math.round(x(i) - colW / 2)} y={T} width={2} height={ph} fill={COLOR.build} opacity={0.4} />);
    if (r.level > prev.level) {
      parts.push(<rect key={`t${i}`} x={Math.round(x(i)) - 1} y={T + ph} width={2} height={4} fill={COLOR.level} />);
      if (x(i) - lastLabel >= 30) {
        lastLabel = x(i);
        parts.push(
          <text key={`tl${i}`} x={x(i)} y={height - 1} text-anchor="middle" class="pc-axis" fill={COLOR.level}>
            LV{r.level}
          </text>,
        );
      }
    }
  });

  // The personal best: the floor reached, as the header and the Best tile count it, through the middle of its row
  // with its label in the floor column, where no climb's square can sit on it (playtest round 3: a floor low).
  if (metric === 'floor') {
    const best = hero(game).towers[towerId]?.best ?? 0;
    if (best > 0 && floorsBeaten(game, towerId) < floors)
      parts.push(<line key="best" x1={L} x2={L + pw} y1={Math.round(y(best - 0.5))} y2={Math.round(y(best - 0.5))} stroke={COLOR.amber} stroke-width={2} stroke-dasharray="5 4" opacity={0.6} />);
  }

  // The rolling average, over earlier climbs too, so its first points are not a guess. A closed climb is left out
  // (R2 ux T2); where none counts yet there is no average, and the line starts later (round 3: it drew NaN).
  const avg = rollingAverages(values, all.map(counted), shown.length, AVERAGE_OF);
  const lastAvg = avg[avg.length - 1] ?? null;
  if (shown.length > 1) parts.push(<path key="avg" d={brokenPath(avg.map((a, i) => [x(i), a === null ? null : y(a)] as const))} fill="none" stroke={COLOR.amber} stroke-width={3} stroke-linejoin="round" shape-rendering="auto" />);
  if (next !== null && shown.length > 0 && lastAvg !== null)
    parts.push(<line key="toNext" x1={x(shown.length - 1)} y1={y(lastAvg)} x2={x(cols - 1)} y2={y(next)} stroke={COLOR.amber} stroke-width={2} stroke-dasharray="3 3" shape-rendering="auto" />);

  // One square a climb.
  shown.forEach((r, i) => {
    const fill = r.outcome === 'cleared' ? COLOR.clear : r.newBest ? COLOR.best : COLOR.climb;
    // A closed climb is hollow, a climb made while away dimmer: neither is a climb watched to its end.
    const closed = r.ended === 'closed';
    parts.push(<rect key={`d${i}`} x={Math.round(x(i) - dot / 2)} y={Math.round(y(values[start + i]) - dot / 2)} width={dot} height={dot} fill={closed ? 'none' : fill} stroke={closed ? COLOR.climb : COLOR.edge} stroke-width={1} opacity={r.ended === 'away' ? 0.55 : 1} />);
  });
  // A tower that most simulated climbs clear has no floor to mark: its square sat on the chart's top edge (docs/ui-audit.md, E12).
  // Nor on an empty chart, where it sat on the caption (ux T14e).
  const marked = next !== null && shown.length > 0 && !(metric === 'floor' && forecast && forecast.clears * 2 >= forecast.climbs);
  if (marked && next !== null) {
    const s = Math.max(dot, 8);
    parts.push(<rect key="next" x={Math.round(x(cols - 1) - s / 2)} y={Math.round(y(next) - s / 2)} width={s} height={s} fill={COLOR.row} stroke={COLOR.amber} stroke-width={2} />);
  }

  // Hover (or tap) a column to read its climb.
  const unit = (v: number) => (metric === 'floor' ? floorText(towerId, v) : `${fmt(v)} ${metric === 'gold' ? 'gold' : 'XP'} a minute`);
  shown.forEach((r, i) => {
    const notes = [r.newBest && r.outcome !== 'cleared' ? 'A new best.' : '', i > 0 && r.build !== all[start + i - 1]?.build ? 'A new build.' : ''].filter(Boolean).join(' ');
    parts.push(<rect key={`h${i}`} class="pc-hit" x={x(i) - colW / 2} y={T} width={colW} height={ph} {...tipProps(`Climb ${r.n} · level ${r.level}`, `${metric === 'floor' ? '' : `${unit(values[start + i])}. `}${climbText(r)}${notes ? ` ${notes}` : ''}`)} />);
  });
  if (next !== null && forecast)
    parts.push(<rect key="hn" class="pc-hit" x={x(cols - 1) - colW / 2} y={T} width={colW} height={ph} {...tipProps('Next climb, forecast', `${unit(next)}: the average of ${forecast.climbs} simulated climbs with the build you have now.`)} />);

  return (
    <svg class="pc-svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`} shape-rendering="crispEdges" role="img" aria-label={shown.length === 0 ? 'Chart of your climbs, none yet' : shown.length === 1 ? 'Chart of your last climb' : `Chart of your last ${shown.length} climbs`}>
      {parts}
    </svg>
  );
}

/** The chart, sized to the room its box is given (the panel's height varies with the window). */
function ChartBox(props: Omit<ChartProps, 'width' | 'height'> & { empty: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      // The box is in design pixels inside a scaled stage: read its layout size, not its screen size.
      const w = el.clientWidth;
      const h = el.clientHeight;
      setSize((s) => (s && s.w === w && s.h === h ? s : { w, h }));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return (
    <div class="pc-box" ref={box}>
      {size && size.h > 40 && <Chart {...props} width={size.w} height={size.h} />}
      {props.empty && <EmptyNote towerId={props.towerId} forecast={props.forecast} />}
    </div>
  );
}

/**
 * A tower with no climbs yet (round 4 ux T8: an empty chart at every new tower): where the next climb should end,
 * and how the tower before went, over the empty plot.
 */
function EmptyNote({ towerId, forecast }: { towerId: string; forecast: Forecast | null }) {
  const c = hero(game);
  const before = TOWER_ORDER[TOWER_ORDER.indexOf(towerId) - 1];
  const past = before ? climbsOf(game.save, c.classId, before) : [];
  const first = past.find((r) => r.outcome === 'cleared');
  return (
    <div class="pc-empty">
      {forecast && <div class="pc-empty-next">Next climb: {reachText(forecast)}</div>}
      {first && <div>{TOWERS[before].name} fell on climb {first.n}.</div>}
      <div>Your climbs show up here as you make them.</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The blocks                                                          */
/* ------------------------------------------------------------------ */

function ProgressBody({ forecast }: { forecast: Forecast | null }) {
  const c = hero(game);
  const towerId = shownTower();
  const all = climbsOf(game.save, c.classId, towerId);
  const size = ui.progressWindow;
  const count = size > 0 ? Math.min(size, all.length) : all.length;
  const shown = all.slice(all.length - count);
  const before = size > 0 ? all.slice(Math.max(0, all.length - 2 * count), all.length - count) : [];
  const windowText = count === 1 ? 'last climb' : `last ${count} climbs`;
  const tiles = tilesFor(towerId, shown, before, windowText);
  const metric = ui.progressMetric;
  // Towers this class has climbs in, to look back at; only shown once there is more than one.
  const towers = TOWER_ORDER.filter((id) => id === towerId || game.save.climbs.some((r) => r.classId === c.classId && r.towerId === id));
  const here = game.run?.towerId ?? hero(game).towerId;
  return (
    <section class="block progress">
      <div class="row-between">
        <h2>Progress</h2>
        <div class="row8">
          {towers.length > 1 && (
            <div class="seg pc-seg" role="group" aria-label="Tower">
              {towers.map((id) => (
                <button key={id} type="button" class={id === towerId ? 'on' : ''} aria-pressed={id === towerId} onClick={() => look(() => { ui.progressTower = id === here ? null : id; })} {...tipProps(TOWERS[id].name, `Show your climbs in ${TOWERS[id].name}.`)}>
                  {TOWERS[id].numeral}
                </button>
              ))}
            </div>
          )}
          <div class="seg pc-seg" role="group" aria-label="How many climbs to show">
            {WINDOWS.map((n) => (
              <button key={n} type="button" class={size === n ? 'on' : ''} aria-pressed={size === n} onClick={() => look(() => { ui.progressWindow = n; })}>
                {n === 0 ? 'All' : n}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div class="pc-tiles">
        {tiles.map((t) => (
          // The tile charted says so (playtest round 3: a stray click switched the chart to XP/min, with no word why).
          <button key={t.label} type="button" class={`pc-tile ${t.metric === metric && t.label !== 'Best' ? 'on' : ''}`} aria-pressed={t.label === 'Best' ? undefined : t.metric === metric} onClick={() => t.metric && look(() => { ui.progressMetric = t.metric!; })} {...tipProps(t.tip[0], `${t.tip[1]}${t.label === 'Best' ? '' : t.metric === metric ? ' The chart shows it.' : ' Click to chart it.'}`)}>
            <b class={t.label === 'Best' ? 'amber' : ''}>{t.value}</b>
            <span>
              {t.label}
              {t.metric === metric && t.label !== 'Best' && <i class="pc-charted"> ▾</i>}
              {t.diff && <i class={`pc-diff ${t.diff.tone}`}>{t.diff.text}</i>}
            </span>
          </button>
        ))}
      </div>
      <ChartBox towerId={towerId} metric={metric} all={all} count={count} forecast={forecast && forecast.towerId === towerId ? forecast : null} empty={all.length === 0} />
      {/* The key waits for something to explain: an empty chart needs none (docs/ui-audit.md, B6). */}
      {all.length > 0 && <div class="pc-legend" aria-hidden="true">
        <span><i class="climb" />A climb</span>
        {/* A climb the game closed under is a hollow square too: named, so it is not read as the forecast (playtest Blood Moon round 2). */}
        {all.some((r) => r.ended === 'closed') && <span><i class="closed" />Game closed</span>}
        <span><i class="best" />New best</span>
        <span><i class="avg" />Average of {Math.min(AVERAGE_OF, all.length)}</span>
        {shown.some((r) => r.outcome === 'cleared') && <span><i class="clear" />Cleared</span>}
        {metric === 'floor' && floorsBeaten(game, towerId) < TOWERS[towerId].floors.length && <span><i class="line" />Best</span>}
        <span><i class="next" />Forecast</span>
        <span><i class="lv" />Level up</span>
        <span><i class="build" />New build</span>
      </div>}
    </section>
  );
}

/** How many climbs the list shows: three, and more in a taller window. */
function listLength(): number {
  return Math.max(3, Math.min(7, 3 + Math.floor(ui.layout.extra / 45)));
}

function LastClimbs() {
  const c = hero(game);
  const towerId = shownTower();
  const all = climbsOf(game.save, c.classId, towerId);
  const newest = all.slice(-listLength()).reverse();
  return (
    <section class="block last-climbs">
      <div class="row-between">
        <h2>Last climbs</h2>
        <span class="muted fs14">{all.length > 0 ? `${all.length} kept in ${TOWERS[towerId].name}` : TOWERS[towerId].name}</span>
      </div>
      {newest.length === 0 && <div class="muted fs14">None yet.</div>}
      {newest.map((r, i) => {
        const prev = all[all.length - 1 - i - 1];
        const tag = r.outcome === 'cleared' ? ['cleared', 'Cleared'] : r.newBest ? ['best', 'New best'] : prev && r.build !== prev.build ? ['build', 'New build'] : prev && r.level > prev.level ? ['level', `Level ${r.level}`] : null;
        const where = r.ended === 'closed' ? `${r.roomName} · game closed` : r.outcome === 'cleared' ? 'The top' : `${r.roomName}${r.foe ? ` · ${r.foe}` : r.outcome === 'retreated' ? ' · walked back' : ''}`;
        return (
          <div key={r.n} class={`lc-row ${r.ended ?? ''}`} {...tipProps(`Climb ${r.n} · level ${r.level}`, climbText(r))}>
            <span class="lc-n">#{r.n}</span>
            <b class={`lc-f ${r.newBest || r.outcome === 'cleared' ? 'amber' : ''}`}>F{r.floor}</b>
            <span class="lc-where clip">
              {where}
              {r.ended === 'away' && <i class="lc-tag away"> · while away</i>}
              {tag && <i class={`lc-tag ${tag[0]}`}> · {tag[1]}</i>}
            </span>
            <span class="lc-gold">
              +{fmt(r.gold)}g · {clock(r.time)}
            </span>
          </div>
        );
      })}
    </section>
  );
}

/**
 * The progress chart and the last climbs, redrawn only when a climb ends, a floor is beaten, a forecast arrives or the
 * player changes something: keyed on the save as a whole, it was drawn again at every kill. (The final boss's card
 * shows more of the climber: during an attempt it still follows all of it.)
 */
export function ProgressView() {
  const available = forecastsAvailable();
  const forecast = available ? forecastForBuild().value ?? null : null;
  const attempt = isAttempt(game.run);
  const towerId = shownTower();
  const record = hero(game).towers[towerId];
  const climbs = game.save.climbs;
  return (
    <Keep deps={[changeCount(), attempt && saveShown(), climbs[climbs.length - 1], towerId, record?.best, record?.cleared, floorsBeaten(game, towerId), forecast, ui.layout.extra, ui.layout.panel]}>
      {/* During an attempt the panel shows the summit, not the chart of the tower the climber goes back to (round 4 ux T8, Leo). */}
      {attempt ? (
        <section class="block progress">
          <h2>The summit</h2>
          <FinalCard inPanel summit={game.run!.towerId} />
        </section>
      ) : (
        <ProgressBody forecast={forecast} />
      )}
      <LastClimbs />
    </Keep>
  );
}

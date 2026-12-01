import { differs, placeAt } from '../game/forecast';
import type { Forecast } from '../game/forecast';
import { forecastForBuild, forecastsAvailable } from '../forecasting';
import { game, openPlanner, tipProps } from '../store';

type Tone = 'up' | 'down' | '';

export interface Reading {
  id: 'reach' | 'time' | 'gold';
  label: string;
  value: string;
  /** Change against the forecast it is compared with, if any. */
  diff?: string;
  tone: Tone;
  hint: string;
}

function fmt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

function minutes(seconds: number): string {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function signed(n: number, text: string): string {
  return `${n > 0 ? '+' : '−'}${text}`;
}

/** Share of climbs that clear the tower, to the nearest 5%, never shown as 0 or 100 while it is neither. */
function clearShare(f: Forecast): number {
  return Math.min(95, Math.max(5, Math.round((f.clears / f.climbs) * 20) * 5));
}

function reachText(f: Forecast): string {
  if (f.clears === f.climbs) return `Clears with ${Math.round((f.depth - f.totalRooms) * 100)}% health`;
  if (f.clears > 0) return `Clears ${clearShare(f)}% of climbs`;
  const at = placeAt(f.towerId, f.depth);
  return `F${at.floor} · ${at.roomName} ${Math.round(at.done * 100)}%`;
}

/** The diff shown when two forecasts are too close for the difference to mean anything. */
const SAME: { diff: string; tone: Tone } = { diff: '≈', tone: '' };

function reachDiff(f: Forecast, than: Forecast): { diff: string; tone: Tone } {
  const d = f.depth - than.depth;
  if (d === 0) return { diff: '=', tone: '' };
  if (!differs(f.depth, than.depth, f.depthError, than.depthError)) return SAME;
  const tone: Tone = d > 0 ? 'up' : 'down';
  const points = (n: number) => (Math.round(Math.abs(n) * 100) === 0 ? SAME : { diff: signed(d, `${Math.round(Math.abs(n) * 100)}%`), tone });
  const fClears = f.clears / f.climbs;
  const thanClears = than.clears / than.climbs;
  // Both always clear: compare the health they finish with.
  if (fClears === 1 && thanClears === 1) return points(d);
  if (fClears > 0 || thanClears > 0) {
    // At least one of them clears some of the time: compare how often.
    const share = fClears - thanClears;
    if (share * d > 0 && Math.abs(share) >= 0.01) return points(share);
    return { diff: d > 0 ? 'better' : 'worse', tone };
  }
  return depthDiff(f, than);
}

/** The average end of a build's runs as a place in the tower, or as health left once the average run beats the boss. */
export function averageEnd(f: Forecast): string {
  if (f.depth >= f.totalRooms) return `Beats the boss · ${Math.round((f.depth - f.totalRooms) * 100)}% health`;
  const at = placeAt(f.towerId, f.depth);
  return `F${at.floor} · ${at.roomName} ${Math.round(at.done * 100)}%`;
}

/** How much deeper one build's average run gets than another's. */
export function depthDiff(f: Forecast, than: Forecast): { diff: string; tone: Tone } {
  const d = f.depth - than.depth;
  if (d === 0) return { diff: '=', tone: '' };
  if (!differs(f.depth, than.depth, f.depthError, than.depthError)) return SAME;
  const tone: Tone = d > 0 ? 'up' : 'down';
  // Under one room the change reads best as a share of a room, even across a doorway.
  if (Math.abs(d) < 0.95) return Math.round(Math.abs(d) * 100) === 0 ? SAME : { diff: signed(d, `${Math.round(Math.abs(d) * 100)}%`), tone };
  const rooms = Math.abs(d).toFixed(1);
  return { diff: signed(d, `${rooms} ${rooms === '1.0' ? 'room' : 'rooms'}`), tone };
}

/** How much more often one build clears the tower than another, in percentage points. */
export function clearDiff(f: Forecast, than: Forecast): { diff: string; tone: Tone } {
  const a = f.clears / f.climbs;
  const b = than.clears / than.climbs;
  if (a === b) return { diff: '=', tone: '' };
  const errorOf = (p: number, n: number) => Math.sqrt((p * (1 - p)) / n);
  const points = Math.round(Math.abs(a - b) * 100);
  if (points === 0 || !differs(a, b, errorOf(a, f.climbs), errorOf(b, than.climbs))) return SAME;
  return { diff: signed(a - b, `${points}%`), tone: a > b ? 'up' : 'down' };
}

/** Turn a forecast into the lines the UI shows, compared with another forecast if given. */
export function readings(f: Forecast, than?: Forecast): Reading[] {
  // Rates are shown per real minute, so they match the gold counter at the current speed.
  const speed = game.save.speed;
  const gold = (): { diff?: string; tone: Tone } => {
    if (!than) return { tone: '' };
    const d = Math.round(f.goldPerMinute * speed) - Math.round(than.goldPerMinute * speed);
    if (f.goldPerMinute === than.goldPerMinute) return { diff: '=', tone: '' };
    if (d === 0 || !differs(f.goldPerMinute, than.goldPerMinute, f.goldError, than.goldError)) return SAME;
    return { diff: signed(d, fmt(Math.abs(d))), tone: d > 0 ? 'up' : 'down' };
  };
  const time = (): { diff?: string; tone: Tone } => {
    if (!than) return { tone: '' };
    const d = Math.round(f.seconds) - Math.round(than.seconds);
    if (f.seconds === than.seconds) return { diff: '=', tone: '' };
    if (d === 0 || !differs(f.seconds, than.seconds, f.secondsError, than.secondsError)) return SAME;
    // A shorter climb is only plainly better when both builds always make it to the top.
    const bothClear = f.clears === f.climbs && than.clears === than.climbs;
    return { diff: signed(d, `${Math.abs(d)}s`), tone: bothClear ? (d < 0 ? 'up' : 'down') : '' };
  };
  const sometimes = f.clears > 0 && f.clears < f.climbs ? ` ${f.clears} of the ${f.climbs} simulated climbs cleared the tower.` : '';
  const close = than ? ' ≈ means the change is smaller than the luck between one climb and the next.' : '';
  return [
    {
      id: 'reach',
      label: 'Reaches',
      value: reachText(f),
      ...(than ? reachDiff(f, than) : { tone: '' as Tone }),
      hint: `Where your next climb is likely to end: the average of ${f.climbs} simulated climbs with exactly this build. For a room, the percentage is how much of it gets beaten.${sometimes}${close}`,
    },
    {
      id: 'time',
      label: 'Time',
      value: minutes(f.seconds),
      ...time(),
      hint: `How long a climb lasts at 1x speed. Shorter is not always better: a climber who falls early is quick too.${close}`,
    },
    {
      id: 'gold',
      label: 'Gold/min',
      value: fmt(f.goldPerMinute * speed),
      ...gold(),
      hint: `Gold earned per minute at the current game speed, with the climb reward and the wait at the gate counted in.${close}`,
    },
  ];
}

export function Diff({ r }: { r: { diff?: string; tone: string } }) {
  if (r.diff === undefined) return null;
  return <span class={`diff ${r.tone}`}>{r.diff}</span>;
}

/** Always-visible forecast for the build as it stands, compared with the build before the last change. */
export function BuildForecastStrip() {
  if (!forecastsAvailable()) return null;
  const { value, before, updating } = forecastForBuild();
  if (!value) {
    return (
      <div class="forecast pending" role="status">
        <span class="forecast-tag">Forecast</span>
        <span class="muted">Working out your next climb…</span>
      </div>
    );
  }
  const compared = before ? ' The small figure is the change since you last altered your build.' : '';
  return (
    <div class={`forecast ${updating ? 'updating' : ''}`} role="group" aria-label="Forecast for your next climb">
      <span class="forecast-tag">Forecast</span>
      {readings(value, before).map((r) => (
        <span class={`forecast-part ${r.id}`} key={r.id} tabIndex={0} {...tipProps(`Forecast: ${r.label.toLowerCase()}`, r.hint + compared)}>
          <b class="clip">{r.value}</b>
          {r.id === 'time' && <span class="muted">climb</span>}
          {r.id === 'gold' && <span class="muted">gold/min</span>}
          <Diff r={r} />
        </span>
      ))}
      <button type="button" class="forecast-plan" onClick={openPlanner} {...tipProps('Build planner', 'Try other stat points, skills and items on a copy of your climber and compare the forecast, without changing anything.')}>
        Plan
      </button>
    </div>
  );
}

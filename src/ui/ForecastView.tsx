import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { differs, placeAt } from '../game/forecast';
import type { Forecast } from '../game/forecast';
import { forecastForBuild, forecastsAvailable } from '../forecasting';
import { game, openPlanner, tipProps, ui } from '../store';
import { fmt } from './common';
import { Hold } from './Hold';
import { Sprite } from './sprites';

type Tone = 'up' | 'down' | '';

export interface Reading {
  id: 'reach' | 'time' | 'gold' | 'xp';
  label: string;
  value: string;
  /** Change against the forecast it is compared with, if any. */
  diff?: string;
  /** Rounder spellings of the value and the change, for where room is short. */
  short?: string;
  shortDiff?: string;
  tone: Tone;
  hint: string;
}

/** A large number to three figures: 20,349 as 20.3k. */
function compact(n: number): string {
  const a = Math.abs(Math.round(n));
  if (a < 10000) return fmt(a);
  if (a < 99950) return `${(a / 1000).toFixed(1)}k`;
  if (a < 999500) return `${Math.round(a / 1000)}k`;
  return `${(a / 1e6).toFixed(1)}M`;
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
  const rate = (a: number, b: number, errorA: number, errorB: number): { diff?: string; shortDiff?: string; tone: Tone } => {
    if (!than) return { tone: '' };
    const d = Math.round(a * speed) - Math.round(b * speed);
    if (a === b) return { diff: '=', tone: '' };
    if (d === 0 || !differs(a, b, errorA, errorB)) return SAME;
    return { diff: signed(d, fmt(Math.abs(d))), shortDiff: signed(d, compact(d)), tone: d > 0 ? 'up' : 'down' };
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
      short: compact(f.goldPerMinute * speed),
      ...rate(f.goldPerMinute, than?.goldPerMinute ?? 0, f.goldError, than?.goldError ?? 0),
      hint: `Gold earned per minute at the current game speed, with the climb reward and the wait at the gate counted in.${close}`,
    },
    {
      id: 'xp',
      label: 'XP/min',
      value: fmt(f.xpPerMinute * speed),
      short: compact(f.xpPerMinute * speed),
      ...rate(f.xpPerMinute, than?.xpPerMinute ?? 0, f.xpError, than?.xpError ?? 0),
      hint: `Experience earned per minute at the current game speed, with the wait at the gate counted in.${close}`,
    },
  ];
}

export function Diff({ r }: { r: { diff?: string; tone: string } }) {
  if (r.diff === undefined) return null;
  return <span class={`diff ${r.tone}`}>{r.diff}</span>;
}

/**
 * The strip is a single line in a narrow panel, and a comparison adds three
 * more figures to it. When they do not all fit, it gets denser one step at a
 * time until they do, so the main reading is never the thing that gets cut:
 * 1 rounder gold and XP figures and tighter gaps, 2 no "Forecast" tag, 3 a
 * coin and a star for the unit words and tighter gaps again, 4 no change
 * shown for gold and XP.
 */
const DENSEST = 4;

/**
 * True when an element's text is wider than the element. scrollWidth and
 * clientWidth are whole pixels, so text a fraction of a pixel too wide passes
 * them yet still gets cut off with an ellipsis; measure the text itself.
 */
function overflows(el: Element): boolean {
  const text = document.createRange();
  text.selectNodeContents(el);
  return text.getBoundingClientRect().width > el.getBoundingClientRect().width + 0.01;
}

/** The density at which the strip's readings fit, found by measuring it; starts over whenever `key` changes. */
function useDensity(key: string) {
  const strip = useRef<HTMLDivElement>(null);
  const state = useRef({ key, level: 0, settled: false });
  if (state.current.key !== key) state.current = { key, level: 0, settled: false };
  const [, redraw] = useState(0);
  useLayoutEffect(() => {
    const s = state.current;
    if (s.settled || !strip.current) return;
    const cut = [...strip.current.querySelectorAll('.forecast-part b')].some(overflows);
    if (cut && s.level < DENSEST) {
      s.level += 1;
      redraw((n) => n + 1);
    } else s.settled = true;
  });
  return { strip, level: state.current.level };
}

function ForecastStrip({ value, before, updating }: { value: Forecast; before?: Forecast; updating: boolean }) {
  // The climb's length is left to the build planner, to make room for gold and XP.
  const shown = readings(value, before).filter((r) => r.id !== 'time');
  // Measure again when the text, the panel or the font it is set in changes.
  const fonts = typeof document !== 'undefined' && document.fonts ? document.fonts.status : '';
  const { strip, level } = useDensity(`${shown.map((r) => `${r.value} ${r.diff ?? ''}`).join('|')}|${ui.layout.panel}|${fonts}`);
  const compared = before ? ' The small figure is the change since you last altered your build.' : '';
  return (
    <div ref={strip} class={`forecast ${updating ? 'updating' : ''} ${level >= 1 ? 'dense' : ''} ${level >= 3 ? 'denser' : ''}`} role="group" aria-label="Forecast for your next climb">
      {level < 2 && <span class="forecast-tag">Forecast</span>}
      {shown.map((r) => {
        const main = r.id === 'reach';
        return (
          <span class={`forecast-part ${r.id}`} key={r.id} tabIndex={0} {...tipProps(`Forecast: ${r.label.toLowerCase()}`, r.hint + compared)}>
            {r.id === 'gold' && level >= 3 && <Sprite name="coin" size={14} />}
            {r.id === 'xp' && level >= 3 && <Sprite name="star" size={14} />}
            <b class="clip">{level >= 1 ? r.short ?? r.value : r.value}</b>
            {r.id === 'gold' && <span class="muted">{level < 3 ? 'gold/min' : '/min'}</span>}
            {r.id === 'xp' && <span class="muted">{level < 3 ? 'xp/min' : '/min'}</span>}
            {(main || level < 4) && <Diff r={level >= 1 && r.shortDiff ? { ...r, diff: r.shortDiff } : r} />}
          </span>
        );
      })}
      <button type="button" class="forecast-plan" onClick={openPlanner} {...tipProps('Build planner', 'Try other stat points, skills and items on a copy of your climber and compare the forecast, without changing anything. The gate shop is in here too.')}>
        Plan
      </button>
    </div>
  );
}

/** Always-visible forecast for the build as it stands, compared with the build before the last change. */
export function BuildForecastStrip() {
  // Hooks before any early return, so every render calls them in the same order.
  const shown = useRef<unknown[]>([]);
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
  // The strip only changes with the forecasts, the game speed (gold and XP are per real
  // minute), the panel width and the font, so other frames leave it as it is.
  const fonts = typeof document !== 'undefined' && document.fonts ? document.fonts.status : '';
  const inputs = [value, before, updating, game.save.speed, ui.layout.panel, fonts];
  const same = inputs.every((x, i) => x === shown.current[i]);
  shown.current = inputs;
  return (
    <Hold hold={same}>
      <ForecastStrip value={value} before={before} updating={updating} />
    </Hold>
  );
}

/**
 * The build bar: the next climb's forecast, how it reads against another, and the
 * Upgrades button with the chores waiting.
 */

import { useRef } from 'preact/hooks';
import { SUMMIT } from '../game/data';
import { changed, compareOver, differs, placeAt } from '../game/forecast';
import type { Change, Compared, Forecast } from '../game/forecast';
import { forecastFor, forecastForBuild, forecastsAvailable } from '../forecasting';
import { hero } from '../game/sim';
import { changeCount, game, lastUpgradesPage, saveShown, tipProps, ui } from '../store';
import { menuButton } from './Menu';
import { choreCount, chores } from './chores';
import { compact, fmt } from './common';
import { Hold } from './Hold';

type Tone = 'up' | 'down' | '';

export interface Reading {
  id: 'reach' | 'time' | 'gold' | 'xp';
  label: string;
  value: string;
  /** Change against the forecast it is compared with, if any. */
  diff?: string;
  /** Rounder spellings of the value and the change, for where room is short. */
  short?: string;
  /** For a climb that ends in a room: the share of that room beaten; for a sure clear, the health it keeps (`health`). */
  bar?: number;
  health?: boolean;
  /** The headline is the forecast before the change, kept while the new one is still weighed. */
  dim?: boolean;
  shortDiff?: string;
  tone: Tone;
  hint: string;
}

function minutes(seconds: number): string {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function signed(n: number, text: string): string {
  return `${n > 0 ? '+' : '−'}${text}`;
}

/**
 * The least share of climbs that clear before the headline speaks in clears: under it the headline stays a place
 * (round 4: "Clears 5%" was 1 climb in 50, and the next buy flipped it back to "F11 +79% of a room").
 */
export const CLEARS_SHOWN = 0.1;

/** Clears a forecast needs, short of `COMPARE_CLIMBS` climbs, before its headline speaks in clears. */
const CLEARS_FIRST = 3;

/**
 * Whether a forecast's headline is the share of climbs that clear (`CLEARS_SHOWN`), once it has played enough climbs
 * for that share to hold (`COMPARE_CLIMBS`, or `CLEARS_FIRST` clears): one clear in the first ten read "Clears 10%",
 * then fell back to a floor (playtest Blood Moon round 2).
 */
export function clearsShown(f: Forecast): boolean {
  return f.clears / f.climbs >= CLEARS_SHOWN && (f.climbs >= COMPARE_CLIMBS || f.clears >= CLEARS_FIRST);
}

/** Share of climbs that clear the tower, to the nearest 5%, never shown as under 10 or as 100 while it is not. */
export function clearShare(f: Forecast): number {
  return Math.min(95, Math.max(10, Math.round((f.clears / f.climbs) * 20) * 5));
}

/** Where a forecast's climbs end, in words: a floor and its room, how often it clears, or the boss's health taken. */
export function reachText(f: Forecast): string {
  // An attempt on the final boss has no floors: its depth is the summit's one room plus the share of the boss's health taken.
  if (f.towerId === SUMMIT.id) return f.clears > 0 ? `Wins ${clearShare(f)}% of attempts` : `Takes ${Math.floor(Math.min(1, Math.max(0, f.depth - 1)) * 100)}% of its health`;
  // The health a sure clear keeps is the thin bar under it (`roomShare`) and its tip: in words it ran under Upgrades (round 4).
  if (f.clears === f.climbs) return 'Clears every climb';
  if (clearsShown(f)) return `Clears ${clearShare(f)}% of climbs`;
  const at = placeAt(f.towerId, f.depth);
  return `F${at.floor} · ${at.roomName}`;
}

/**
 * How much of the room a climb ends in gets beaten, 0 to 1: drawn as a small bar, since a percentage there read as
 * a chance (docs/ui-audit.md, E11); for a sure clear, the health it ends with on average (a green bar). Nothing when
 * the headline is a share of clears.
 */
export function roomShare(f: Forecast): number | undefined {
  if (f.towerId === SUMMIT.id) return undefined;
  if (f.clears === f.climbs) return Math.max(0, Math.min(1, f.depth - f.totalRooms));
  if (clearsShown(f)) return undefined;
  return placeAt(f.towerId, f.depth).done;
}

/** The health a sure clear ends with, in words for a tip; '' otherwise. */
export function healthLeft(f: Forecast): string {
  return f.towerId !== SUMMIT.id && f.clears === f.climbs ? `Ends with ${Math.round(Math.max(0, f.depth - f.totalRooms) * 100)}% health on average.` : '';
}

/** The diff shown when two forecasts are too close for the difference to mean anything. */
const SAME: { diff: string; tone: Tone } = { diff: '≈', tone: '' };

/**
 * Climbs a new forecast plays before it is set beside the one it replaced (or all the earlier one has, if fewer):
 * judged on its first ten, a clear share swung by fifteen points and read as a drop (balance B4).
 */
export const COMPARE_CLIMBS = 30;

/** The diff shown while the new forecast has not yet played enough of the old one's climbs. */
const WEIGHING: { diff: string; tone: Tone } = { diff: '…', tone: '' };

/** Two forecasts over the same climbs, 'weighing' while too few are shared, or null when they cannot be paired (then they are compared as two averages). */
function paired(f: Forecast, than: Forecast): Compared | 'weighing' | null {
  const c = compareOver(f, than);
  if (!c) return null;
  return c.climbs < Math.min(COMPARE_CLIMBS, than.climbs) ? 'weighing' : c;
}

export function reachDiff(f: Forecast, than: Forecast): { diff: string; tone: Tone } {
  const c = paired(f, than);
  if (c === 'weighing') return WEIGHING;
  if (!c) return reachDiffApart(f, than);
  const d = c.depth.gain;
  if (d === 0 && c.depth.error === 0) return { diff: '=', tone: '' };
  const points = (n: number, tone: Tone, unit = '%') => (Math.round(Math.abs(n) * 100) === 0 ? SAME : { diff: signed(n, `${Math.round(Math.abs(n) * 100)}${unit}`), tone });
  // Both always clear: compare the health they finish with.
  if (c.clears.now === 1 && c.clears.before === 1) return changed(c.depth) ? points(d, d > 0 ? 'up' : 'down') : SAME;
  if (c.clears.now >= CLEARS_SHOWN || c.clears.before >= CLEARS_SHOWN) {
    // At least one of them clears often enough to be the headline: how often is the headline, and a lower share is never shown as better.
    const share = c.clears.gain;
    // In percentage points of the climbs that clear, not a percent of the share (playtest Blood Moon round 1: "+45%"
    // beside "Clears 60%" read either way).
    if (changed(c.clears)) return points(share, share > 0 ? 'up' : 'down', CLEAR_POINTS);
    if (changed(c.depth) && share * d >= 0) return tenths(d);
    return SAME;
  }
  if (!changed(c.depth)) return SAME;
  return roomsDiff(d);
}

/** The unit of a change in the share of climbs that clear: percentage points. */
const CLEAR_POINTS = ' pts';

/** How a forecast reads against another when they share no climbs: two averages, each with its own luck. */
function reachDiffApart(f: Forecast, than: Forecast): { diff: string; tone: Tone } {
  const d = f.depth - than.depth;
  if (d === 0) return { diff: '=', tone: '' };
  if (!differs(f.depth, than.depth, f.depthError, than.depthError)) return SAME;
  const points = (n: number, unit = '%') => (Math.round(Math.abs(n) * 100) === 0 ? SAME : { diff: signed(n, `${Math.round(Math.abs(n) * 100)}${unit}`), tone: n > 0 ? 'up' : 'down' as Tone });
  const fClears = f.clears / f.climbs;
  const thanClears = than.clears / than.climbs;
  // Both always clear: compare the health they finish with.
  if (fClears === 1 && thanClears === 1) return points(d);
  if (fClears >= CLEARS_SHOWN || thanClears >= CLEARS_SHOWN) {
    // At least one of them clears often enough to be the headline: compare how often, and never call a lower share better.
    const share = fClears - thanClears;
    if (share * d > 0 && Math.abs(share) >= 0.01) return points(share, CLEAR_POINTS);
    return share * d < 0 ? SAME : tenths(d);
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
  return roomsDiff(d);
}

/**
 * A change in depth beside a share of clears that held still, in rooms to a tenth: "+0.4 rooms" (the bare words
 * "better" and "worse" were a third format beside "+18 pts" and "+2.2 rooms": playtest Blood Moon round 2).
 */
function tenths(d: number): { diff: string; tone: Tone } {
  const rooms = Math.abs(d).toFixed(1);
  if (rooms === '0.0') return SAME;
  return { diff: signed(d, `${rooms} ${rooms === '1.0' ? 'room' : 'rooms'}`), tone: d > 0 ? 'up' : 'down' };
}

/** A change in depth in words: a share of a room under one room, rooms above. */
function roomsDiff(d: number): { diff: string; tone: Tone } {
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
  // Over the same climbs where both have them (balance B4), else as two averages.
  const c = than ? paired(f, than) : null;
  const rate = (a: number, b: number, errorA: number, errorB: number, change?: Change): { diff?: string; shortDiff?: string; tone: Tone } => {
    if (!than) return { tone: '' };
    if (c === 'weighing') return WEIGHING;
    const d = change ? Math.round(change.gain * speed) : Math.round(a * speed) - Math.round(b * speed);
    if (change ? change.gain === 0 && change.error === 0 : a === b) return { diff: '=', tone: '' };
    if (d === 0 || !(change ? changed(change) : differs(a, b, errorA, errorB))) return SAME;
    return { diff: signed(d, fmt(Math.abs(d))), shortDiff: signed(d, compact(d)), tone: d > 0 ? 'up' : 'down' };
  };
  const time = (): { diff?: string; tone: Tone } => {
    if (!than) return { tone: '' };
    if (c === 'weighing') return WEIGHING;
    const d = c ? Math.round(c.seconds.gain) : Math.round(f.seconds) - Math.round(than.seconds);
    if (c ? c.seconds.gain === 0 && c.seconds.error === 0 : f.seconds === than.seconds) return { diff: '=', tone: '' };
    if (d === 0 || !(c ? changed(c.seconds) : differs(f.seconds, than.seconds, f.secondsError, than.secondsError))) return SAME;
    // A shorter climb is only plainly better when both builds always make it to the top.
    const bothClear = f.clears === f.climbs && than.clears === than.climbs;
    return { diff: signed(d, `${Math.abs(d)}s`), tone: bothClear ? (d < 0 ? 'up' : 'down') : '' };
  };
  const sometimes = f.clears > 0 && f.clears < f.climbs ? ` ${f.clears} of the ${f.climbs} simulated climbs cleared the tower${clearsShown(f) ? ': the share is shown to the nearest 5%, and a change in it in pts, percentage points of the climbs that clear' : ''}.` : '';
  const close = than ? ' The change is measured on the same simulated climbs before and after; ≈ means it is smaller than luck could make it, … that it is still being weighed.' : '';
  // While the new forecast is still weighed its first few climbs are luck: the headline stays the one before, dimmed
  // (round 4: "Clears 50%" fell to "25% · weighing" for a moment after a raise).
  const head = c === 'weighing' && than ? than : f;
  const reach: { diff?: string; tone: Tone } = than ? reachDiff(f, than) : { tone: '' };
  return [
    {
      id: 'reach',
      label: 'Reaches',
      value: reachText(head),
      bar: roomShare(head),
      health: head.clears === head.climbs,
      dim: head !== f,
      ...reach,
      hint: `${diffSentence(reach.diff, f, than)}Where your next climb is likely to end: the average of ${f.climbs} simulated climbs with exactly this build. For a room, the small bar is how much of it gets beaten.${f.clears === f.climbs ? ` Every simulated climb cleared the tower; the green bar is the health left after the boss. ${healthLeft(f)}` : ''}${sometimes}${close}`,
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
      ...rate(f.goldPerMinute, than?.goldPerMinute ?? 0, f.goldError, than?.goldError ?? 0, c && c !== 'weighing' ? c.gold : undefined),
      hint: `Gold earned per real minute at the current game speed${speed > 1 ? ` (${speed}x: ${fmt(f.goldPerMinute)} a minute of game time, as Meditation and the chart count it)` : ''}, with the climb reward and the wait at the gate counted in.${close}`,
    },
    {
      id: 'xp',
      label: 'XP/min',
      value: fmt(f.xpPerMinute * speed),
      short: compact(f.xpPerMinute * speed),
      ...rate(f.xpPerMinute, than?.xpPerMinute ?? 0, f.xpError, than?.xpError ?? 0, c && c !== 'weighing' ? c.xp : undefined),
      hint: `Experience earned per real minute at the current game speed${speed > 1 ? ` (${speed}x: ${fmt(f.xpPerMinute)} a minute of game time, as Meditation and the chart count it)` : ''}, with the wait at the gate counted in.${close}`,
    },
  ];
}

/** The change beside the headline in a sentence, naming its unit and its baseline (the build before the last change). */
export function diffSentence(diff: string | undefined, f: Forecast, than: Forecast | undefined): string {
  if (!diff || !than || diff === '=' || diff === '≈' || diff === '…') return '';
  const unit = diff.endsWith(CLEAR_POINTS)
    ? ' percentage points of the climbs that clear'
    : diff.endsWith('%')
      ? f.clears === f.climbs && than.clears === than.climbs
        ? ' of health left after the boss'
        : ' of a room'
      : ' on average';
  return `${diff}${unit}, since your last change. `;
}

/** The last rates a forecast gave, per real minute at the speed then: a price's wait is read from them while a new build's forecast is worked out. */
let pace: { xp: number; gold: number } | null = null;

/**
 * How long a price takes to earn at the climber's pace (the forecast's XP and gold a minute, at the game's speed),
 * in a few words: "~16 min", "~3 h". Null when it can be paid now or there is no forecast yet (balance B11: a big
 * number read as a wall when it was a quarter of an hour).
 */
export function paceWait(xp: number, gold = 0): string | null {
  const c = hero(game);
  const f = forecastFor(null);
  if (f && f.towerId !== SUMMIT.id) pace = { xp: f.xpPerMinute * game.save.speed, gold: f.goldPerMinute * game.save.speed };
  if (!pace) return null;
  const short = (need: number, have: number, rate: number) => (need > have ? (rate > 0 ? (need - have) / rate : Infinity) : 0);
  const minutes = Math.max(short(xp, c.xp, pace.xp), short(gold, c.gold, pace.gold));
  if (minutes <= 0) return null;
  if (!Number.isFinite(minutes)) return null;
  if (minutes < 1) return '~1 min';
  if (minutes < 90) return `~${Math.round(minutes)} min`;
  if (minutes < 48 * 60) return `~${Math.round(minutes / 60)} h`;
  return `~${Math.round(minutes / 1440)} days`;
}

export function Diff({ r }: { r: { diff?: string; tone: string } }) {
  if (r.diff === undefined) return null;
  return <span class={`diff ${r.tone}`}>{r.diff}</span>;
}

/**
 * The build bar, at the top of the panel: where the next climb is likely to
 * end and what it earns, and the way into the Upgrades window, which is where
 * every change to the build is made. The Upgrades button counts what is waiting
 * there (a level or training to buy, points to place, skill points to spend, gear to raise).
 */
function BuildBarBody({ value, before, updating, pending }: { value?: Forecast; before?: Forecast; updating: boolean; pending: boolean }) {
  const todo = chores();
  // The button opens the menu where one is being tried; the tab bar needs no button at all.
  const way = menuButton();
  const shown = value ? readings(value, before) : null;
  const read = (id: Reading['id']) => shown!.find((r) => r.id === id)!;
  const compared = before ? ' The small figure is the change since you last altered your build.' : '';
  return (
    <div class="build-bar" role="group" aria-label="Your next climb">
      <div class={`bb-forecast ${updating ? 'updating' : ''}`}>
        <span class="forecast-tag">Next climb · forecast</span>
        {shown ? (
          <>
            {/* The place in full, with the room's share as a thin bar under its name; the diff goes to a line of its own when it does not fit (ux T5). */}
            <span class="bb-reach" tabIndex={0} {...tipProps(`Forecast: ${read('reach').value}`, read('reach').hint + compared)}>
              <b class={`bb-name ${read('reach').dim ? 'dim' : ''}`}>
                {read('reach').value}
                {/* Under a twentieth of the room it read as a stray mark (playtest round 3). */}
                {(read('reach').bar ?? 0) >= 0.05 && (
                  <i class={`bb-room ${read('reach').health ? 'health' : ''}`}>
                    <i style={{ transform: `scaleX(${read('reach').bar})` }} />
                  </i>
                )}
              </b>
              <Diff r={read('reach')} />
            </span>
            <span class="bb-rates">
              {(['gold', 'xp'] as const).map((id) => {
                const r = read(id);
                return (
                  <span key={id} class="bb-rate" tabIndex={0} {...tipProps(`Forecast: ${r.label.toLowerCase()}`, r.hint + compared)}>
                    <b>{r.short ?? r.value}</b>
                    {/* During a warp the rate is per real minute and says so (R2-B9): Meditation and the chart count game minutes, as at 1x. */}
                    <span class="muted">{id === 'gold' ? 'gold/min' : 'xp/min'}</span>
                    <Diff r={r.shortDiff ? { ...r, diff: r.shortDiff } : r} />
                  </span>
                );
              })}
              {/* Once for both rates, not on each (playtest round 3: it pushed the gain under Upgrades). */}
              {game.save.speed > 1 && <span class="muted">at {game.save.speed}x</span>}
            </span>
          </>
        ) : (
          <span class="muted">{pending ? 'Working out your next climb…' : 'This browser cannot run forecasts.'}</span>
        )}
      </div>
      <div class="bb-plan">
        {way && (
          <button type="button" class="btn primary bb-btn" data-track={way.label === 'Menu' ? 'menu-open' : undefined} onClick={() => way.open(todo.length && !todo.some((t) => t.page === lastUpgradesPage()) ? todo[0].page : undefined)} {...tipProps('Upgrades', `Where your climber grows: buy levels and place stat points, train and rank up skills, raise your gear. Bought on the spot; the climb keeps going.${todo.length ? ` Ready now: ${todo.map((t) => t.short).join(', ')}.` : ''}`)}>
            {way.label}
            {todo.length > 0 && <span class="badge">{choreCount(todo)}</span>}
          </button>
        )}
      </div>
    </div>
  );
}

/** The build bar, redrawn only when the forecasts, the game speed, the save or the layout change. */
export function BuildBar() {
  // Hooks before any early return, so every render calls them in the same order.
  const shown = useRef<unknown[]>([]);
  const available = forecastsAvailable();
  const { value, before, updating } = available ? forecastForBuild() : { value: undefined, before: undefined, updating: false };
  const inputs = [value, before, updating, game.save.speed, ui.layout.panel, saveShown(), changeCount()];
  const same = inputs.every((x, i) => x === shown.current[i]);
  shown.current = inputs;
  return (
    <Hold hold={same}>
      <BuildBarBody value={value ?? undefined} before={before ?? undefined} updating={updating} pending={available} />
    </Hold>
  );
}

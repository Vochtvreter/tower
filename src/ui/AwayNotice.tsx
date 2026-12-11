/**
 * The notice on coming back after a long absence (docs/specs/idle.md, A6):
 * how long the player was away and what the climber earned meanwhile, and
 * that earnings fade after the full window. It does not block play, closes
 * with its button and goes by itself after a few seconds.
 */

import { MAT_NAME, TOWERS, TROPHIES } from '../game/data';
import type { EnemyType } from '../game/data';
import { closeAway, tipProps, ui } from '../store';
import { CoinGlyph, XpGlyph, fmt } from './common';
import { MatIcon } from './UpgradesGear';
import { nextTowerOf } from './gate';

/** Materials shown by name before the rest are counted. */
const MATS_SHOWN = 5;

/** A stretch of time in hours and minutes: 5 h 12 min, 40 min. */
export function awayTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const h = Math.floor(m / 60);
  if (!h) return `${m} min`;
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
}

export function AwayNotice() {
  const a = ui.away;
  if (!a) return null;
  const faded = a.seconds > a.full;
  // "the last 0 min brought nothing" said nothing: only a minute or more past the cap is worth saying (ux T8a).
  const stopped = a.seconds - a.cap >= 60;
  const rest = a.mats.length - MATS_SHOWN;
  return (
    <div class="away-notice" key={a.id} role="status">
      <div class="away-head">
        <span class="away-title">Welcome back</span>
        <span class="away-time">away {awayTime(a.seconds)}</span>
        <button type="button" class="away-close" aria-label="Close" data-track="away-close" onClick={closeAway}>
          ×
        </button>
      </div>
      <div class="away-earned">
        <span>
          <XpGlyph />+{fmt(a.xp)} XP
        </span>
        <span>
          <CoinGlyph />+{fmt(a.gold)}
        </span>
        {a.climbs > 0 && (
          <span class="away-climbs">
            {a.climbs} climb{a.climbs === 1 ? '' : 's'}
          </span>
        )}
      </div>
      {(a.cleared.length > 0 || a.best) && (
        <div class="away-progress">
          {a.cleared.map((id) => (
            <span key={id} class="away-cleared">
              Cleared {TOWERS[id].name}
              {nextTowerOf(id) ? ` · ${TOWERS[nextTowerOf(id)!].name} is open` : ''}
            </span>
          ))}
          {a.best && <span>New best: floor {a.best.floor}</span>}
        </div>
      )}
      {a.mats.length > 0 && (
        <div class="away-mats">
          {a.mats.slice(0, MATS_SHOWN).map(([m, n]) => (
            <span key={m} {...tipProps(MAT_NAME[m], `${fmt(n)} ${MAT_NAME[m]} dropped while you were away.`)}>
              <MatIcon mat={m} size={20} />
              {fmt(n)}
            </span>
          ))}
          {rest > 0 && <span class="away-more">+{rest} more</span>}
        </div>
      )}
      {a.trophies.length > 0 && (
        <div class="away-trophies">
          {a.trophies.map(([type, n]) => (
            <span key={type} {...tipProps(TROPHIES[type as EnemyType], `${fmt(n)} ${TROPHIES[type as EnemyType]} from the hunt while you were away.`)}>
              {fmt(n)} {TROPHIES[type as EnemyType]}
            </span>
          ))}
        </div>
      )}
      {faded && (
        <div class="away-fade">
          {stopped
            ? `Earnings fade after ${awayTime(a.full)} away and stop at ${awayTime(a.cap)}: the last ${awayTime(a.seconds - a.cap)} brought nothing.`
            : `Earnings fade after ${awayTime(a.full)} away and stop at ${awayTime(a.cap)}.`}
        </div>
      )}
    </div>
  );
}

/**
 * The notice on coming back after a long absence (docs/specs/idle.md, A6):
 * how long the player was away and what the climber earned meanwhile, and
 * that earnings fade after the full window. It does not block play, closes
 * with its button and goes by itself after a few seconds.
 */

import { MAT_NAME } from '../game/data';
import { closeAway, tipProps, ui } from '../store';
import { CoinGlyph, XpGlyph, fmt } from './common';
import { MatIcon } from './UpgradesGear';
import { itemName, itemText, parseItem } from '../game/sim';
import { ITEM_ICON, RARITY_COLOR } from './itemArt';
import { Sprite } from './Sprite';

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
  const stopped = a.seconds >= a.cap;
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
      {a.items.length > 0 && (
        <div class="away-mats">
          {a.items.map(([k, n]) => (
            <span key={k} style={{ color: RARITY_COLOR[parseItem(k)?.rarity ?? 'common'] }} {...tipProps(itemName(k), `Found while you were away: ${itemText(k)} while its buff runs.`)}>
              <Sprite name={ITEM_ICON[parseItem(k)?.id ?? 'ember']} size={20} />
              {n > 1 ? `${fmt(n)} ` : ''}
              {itemName(k)}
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

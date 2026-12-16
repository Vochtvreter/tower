/**
 * The end screen: what a climber's whole climb came to, shown over the ending of the game as it stands (the fall of
 * the last summit's boss, `LAST_SUMMIT`). The time climbed, power and level; the road, a bar of the time each tower
 * and final boss took; and the climber's deeds. It knows nothing of the act it closes, so a new ending shows it too.
 */

import { LAST_SUMMIT, SUMMITS, TOWERS, finalOf } from '../game/data';
import type { TowerTheme } from '../game/data';
import { hero } from '../game/sim';
import { counters, powerOf, roadOf, span } from '../endStats';
import type { Leg } from '../endStats';
import { anotherClimber, game, passEnding, tipProps } from '../store';
import { compact, fmt } from './common';
import { css } from './css';

/** Each tower theme's colour on the road, under the pale moon and under the red one. */
const ROAD_INK: Record<TowerTheme, [pale: string, blood: string]> = {
  spire: ['#8a8fb0', '#b0626e'],
  fangs: ['#6fae6a', '#a8503c'],
  beacon: ['#4fa3c8', '#c0405a'],
  ziggurat: ['#d9a441', '#d06a3a'],
  needle: ['#8f7be0', '#e8283c'],
};
/** A final boss's colour, by its summit's place in `SUMMITS`; the last repeats for summits to come. */
const SUMMIT_INK = ['#e8e4ff', '#ff9a8a'];

function inkOf(leg: Leg): string {
  const summit = SUMMITS.findIndex((s) => s.id === leg.id);
  if (summit >= 0) return SUMMIT_INK[Math.min(summit, SUMMIT_INK.length - 1)];
  const tower = TOWERS[leg.id];
  return tower ? ROAD_INK[tower.theme][tower.moon ? 1 : 0] : '#4a4470';
}

function Road({ legs, total }: { legs: Leg[]; total: number }) {
  return (
    <div class="end-box end-road">
      <div class="end-cap">
        <span>The road here</span>
        <span>{span(total)} of climbing</span>
      </div>
      <div class="end-bar" aria-hidden="true">
        {legs
          .filter((l) => l.seconds > 0)
          .map((l) => (
            <i key={l.id} style={css({ flexGrow: l.seconds, background: inkOf(l) })} />
          ))}
      </div>
      <ol class="end-legs">
        {legs.map((l) => (
          <li key={l.id} style={css({ borderColor: inkOf(l) })}>
            <span>{l.name.replace(/^The /, '')}</span>
            <b>{l.id === 'before' || l.seconds > 0 ? span(l.seconds) : '-'}</b>
            <em>{l.tries ? `${fmt(l.tries)} ${l.tries === 1 ? 'try' : 'tries'}` : l.level ? `level ${l.level}` : ' '}</em>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function EndScreen() {
  const c = hero(game);
  const legs = roadOf(c);
  const total = c.climbed ?? 0;
  const rows = counters(c);
  const since = c.deeds?.since ?? 0;
  const boss = finalOf(LAST_SUMMIT.id)!.boss.name;
  return (
    <div class="end-screen">
      <div class="end-col">
        <div class="end-head">
          <div class="end-title">
            <span class="eyebrow">{boss.toUpperCase()} HAS FALLEN</span>
            <h1>{c.name}'s climb</h1>
          </div>
          <div class="end-tiles">
            <div class="end-box">
              <b>{span(total)}</b>
              <span>Time climbed</span>
            </div>
            <div class="end-box">
              <b>{compact(powerOf(c))}</b>
              <span>Power</span>
            </div>
            <div class="end-box">
              <b>{c.level}</b>
              <span>Level</span>
            </div>
          </div>
        </div>
        {legs.length > 0 && <Road legs={legs} total={total} />}
        <div class="end-low">
          <div class="end-box end-deeds">
            {since >= 60 && (
              <div class="end-cap">
                <span>Deeds</span>
                <span tabIndex={0} {...tipProps('Deeds', `These are counted since the record was first kept, ${span(since)} into this climb. What came before is not in them.`)}>
                  from {span(since)} in
                </span>
              </div>
            )}
            <dl>
              {rows.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{typeof value === 'number' ? compact(value) : value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div class="end-side">
            <p>This is the top, for now. New towers will rise, and {c.name} keeps everything.</p>
            <div class="end-btns">
              <button type="button" class="btn primary" data-track="ending-continue" onClick={passEnding} ref={(el) => el?.focus({ preventScroll: true })}>
                Keep climbing
              </button>
              <button type="button" class="btn" data-track="ending-another" onClick={anotherClimber}>
                Another climber
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * The notice on coming back after a long absence (docs/specs/idle.md, A6):
 * how long the player was away and what the climber earned meanwhile, and
 * that earnings fade after the full window. It does not block play. It stays
 * until closed or until the player has moved on: travelling, or a climb begun
 * after it opened ending a minute or more later (R2 ux T8: it went by itself
 * before its icons could be read; round 3: it then lingered for hours).
 * While the climbs of a long absence are still being counted
 * (`ui.counting`), a line fills in its place.
 */

import { useRef } from 'preact/hooks';
import { AWAY_SHARE, MAT_NAME, POUCH_CAP, TOWERS, TROPHIES } from '../game/data';
import type { EnemyType } from '../game/data';
import { closeAway, game, look, tipProps, ui, useFrame } from '../store';
import { gearNeeds, hero, isAttempt, matInfo, spareOf } from '../game/sim';
import { Bar, CoinGlyph, XpGlyph, fmt } from './common';
import { MatIcon } from './UpgradesGear';
import { ClearNews, clearShown, nextTowerOf } from './gate';

/** Materials shown by name before the rest are counted. */
const MATS_SHOWN = 4;

/** A stretch of time in hours and minutes: 5 h 12 min, 40 min. */
export function awayTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const h = Math.floor(m / 60);
  if (!h) return `${m} min`;
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
}

/** How scarce a material is, for the order the card lists them in: boss drops, then rares, then the rest. */
function scarce(mat: string): number {
  const kind = matInfo(mat)?.kind;
  return kind === 'boss' ? 3 : kind === 'rare' ? 2 : kind === 'chest' ? 1 : 0;
}

/**
 * A boss drop that came home beyond what the pieces still need (T6: 101 Weeping Glyphs for 2 needed read as the game
 * overpaying): how many are needed, for its line, or null when every one of them is wanted.
 */
function bossBeyond(mat: string): number | null {
  if (matInfo(mat)?.kind !== 'boss') return null;
  const c = hero(game);
  const needs = gearNeeds(c);
  return spareOf(c, mat, needs) > 0 ? (needs[mat] ?? 0) : null;
}

/** How far the counting has come, followed in every drawn frame. */
function CountLine() {
  const box = useRef<HTMLDivElement>(null);
  useFrame(box);
  const share = ui.counting?.share ?? 1;
  return (
    <div ref={box} class="away-count" role="progressbar" aria-label="Counting the climbs you missed" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)}>
      Counting your climbs
      <Bar value={share} max={1} color="var(--green)" ghost />
    </div>
  );
}

export function AwayNotice() {
  const c = ui.counting;
  // The notice of what they brought takes its place, under the same key, so it does not slide in twice.
  if (c?.shown) {
    return (
      <div class="away-notice" key={c.id} role="status">
        <div class="away-head">
          <span class="away-title">Welcome back</span>
          <span class="away-time">away {awayTime(c.seconds)}</span>
        </div>
        <CountLine />
      </div>
    );
  }
  const a = ui.away;
  // Out of the way of an attempt on the final boss; it is back at the gate (Leo, playtest round 3).
  if (!a || isAttempt(game.run)) return null;
  const faded = a.seconds > a.full;
  const share = `${Math.round(AWAY_SHARE * 100)}%`;
  // "the last 0 min brought nothing" said nothing: only a minute or more past the cap is worth saying (ux T8a).
  const stopped = a.seconds - a.cap >= 60;
  // Boss drops first, then rares: the scarce ones (Mia's "29 Crown Shard" hid behind "+4 more").
  const mats = [...a.mats].sort(([x], [y]) => scarce(y) - scarce(x));
  const shown = a.allMats ? mats : mats.slice(0, MATS_SHOWN);
  const rest = mats.length - shown.length;
  return (
    <div class="away-notice" key={a.id} role="status" onPointerEnter={() => (a.hover = true)} onPointerLeave={() => (a.hover = false)}>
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
          {/* A first clear not yet answered is the moment itself, with its way on (R2 ux T1); one answered is a line. */}
          {a.cleared.map((id) =>
            hero(game).newClear === id && game.run && !clearShown() ? (
              <ClearNews key={id} id={id} panel />
            ) : (
              <span key={id} class="away-cleared">
                Cleared {TOWERS[id].name}
                {nextTowerOf(id) ? ` · ${TOWERS[nextTowerOf(id)!].name} is open` : ''}
              </span>
            ),
          )}
          {a.best && <span>New best: floor {a.best.floor}</span>}
        </div>
      )}
      {a.mats.length > 0 && (
        <div class="away-mats">
          {shown.map(([m, n]) => {
            const need = bossBeyond(m);
            const spare = need === null ? '' : ` Your pieces need ${need ? `only ${fmt(need)} more of them` : 'none of them now'}: the rest are spare, and the Timewarp's rift takes spare drops.`;
            return (
              <span key={m} {...tipProps(MAT_NAME[m], `${fmt(n)} ${MAT_NAME[m]} dropped while you were away.${spare}`)}>
                <MatIcon mat={m} size={20} />
                {fmt(n)} <span class="away-matname">{MAT_NAME[m]}</span>
                {need !== null && <span class="away-spare"> ({need ? `${fmt(need)} needed` : 'none needed'})</span>}
              </span>
            );
          })}
          {/* A button, so a tap lands on it and not on the × (round 3: "+1 more" closed the card on a phone). */}
          {rest > 0 && (
            <button type="button" class="away-more" data-track="away-more" onClick={() => look(() => (a.allMats = true))} {...tipProps(`${rest} more`, mats.slice(MATS_SHOWN).map(([m, n]) => `${fmt(n)} ${MAT_NAME[m] ?? m}`).join(', '))}>
              +{rest} more
            </button>
          )}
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
      {(a.stones ?? 0) > 0 && (
        <div class="away-trophies">
          <span {...tipProps('Stones', `Found for the Pentagram while you were away. The pouch holds ${POUCH_CAP}: with it full, a spare stone is ground to dust to make room for a better one, else the one found.${hero(game).penta?.auto ? ' Spare stones are ground as they drop (the pouch\'s switch).' : ''}`)}>
            {a.stones === 1 ? '1 stone' : `${fmt(a.stones!)} stones`} for the Pentagram
            {(a.ground ?? 0) > 0 && ` (${a.ground === 1 ? '1 spare stone' : `${fmt(a.ground!)} spare stones`} ground to dust${hero(game).penta?.auto ? '' : ': the pouch was full'})`}
          </span>
        </div>
      )}
      {(a.chisels ?? 0) > 0 && (
        <div class="away-trophies">
          <span {...tipProps('Moon Chisel', 'A rare find in a chest of the blood towers. It carves one shard of a stone on the Pentagram to the colour you pick.')}>{a.chisels === 1 ? 'A Moon Chisel' : `${fmt(a.chisels!)} Moon Chisels`} from the chests</span>
        </div>
      )}
      <div class="away-fade">
        {`Alone, a climber earns ${share} of what it does with you there.`}
        {faded && (stopped ? ` That fades after ${awayTime(a.full)} away and stops at ${awayTime(a.cap)}: the last ${awayTime(a.seconds - a.cap)} brought nothing.` : ` That fades after ${awayTime(a.full)} away and stops at ${awayTime(a.cap)}.`)}
      </div>
    </div>
  );
}

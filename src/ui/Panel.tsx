/**
 * The management panel: the climber, the build bar (ForecastView.tsx) and the progress
 * chart (Progress.tsx).
 */

import { shownAmount, shownTotal } from '../game/sim';
import { lens } from './lens';
import { AwayNotice } from './AwayNotice';
import { CLASSES, MEND_KILL, CRIT_MULT, MAX_CRIT, POTIONS, POTION_IDS, STAT_INFO, TOWERS, TOWER_RULES, WEIGH, blockShare, statText, swingOf, xpToNext, REAL_DAMAGE } from '../game/data';
import { hero, hitHere, potionShare, levelCap, moonTiers, weighedStats, wornOf } from '../game/sim';
import { moonRimFilter } from './gearArt';
import { climberLook } from './lantern';
import type { BonusStat, HeroStats, StatId } from '../game/types';
import type { PotionId } from '../game/data';
import { useRef } from 'preact/hooks';
import { BONUS_STATS } from '../game/types';
import { changeCount, game, useFrame, heroStatsNow, saveShown, tipProps } from '../store';
import { Bar, compact, fmt } from './common';
import { Keep } from './Hold';
import { BuildBar, paceWait } from './ForecastView';
import { ProgressView } from './Progress';
import { PanelClear } from './gate';
import { Sprite } from './Sprite';

/* ------------------------------------------------------------------ */
/* Always-visible header: who you are and how you are doing            */
/* ------------------------------------------------------------------ */

function HeroHeader() {
  const run = game.run!;
  // Nothing here moves with the climb: it shows the save (and the floor, for the armor tip), so it
  // is kept as it is between those changes. The climber's health is shown over its figure in the
  // room; a bar here as well changed every frame on the far side of the window from the room, so
  // each frame the browser had most of the window to put together again (docs/graphics-performance.md).
  return (
    <div class="hero-head">
      <Keep deps={[saveShown(), run.towerId, run.floor, changeCount()]}>
        <HeroId />
        <StatChips />
      </Keep>
      <PotionsWorking />
    </div>
  );
}

const POTION_ICON: Record<PotionId, string> = { vigor: 'potionVigor', fury: 'potionFury', shell: 'potionShell', sun: 'potionSun', void: 'potionVoid', plenty: 'potionPlenty', sage: 'potionSage', gilt: 'potionGilt', seeker: 'potionSeeker' };

/**
 * The alchemist's potions working now, each with the minutes it has left (docs/specs/alchemy.md). Its own small part
 * redrawn with the climb (`useFrame`): the figures change once a minute, so the page is never redrawn for them.
 */
function PotionsWorking() {
  const box = useRef<HTMLDivElement>(null);
  useFrame(box);
  const a = hero(game).alchemy;
  const on = POTION_IDS.filter((id) => (a?.active[id] ?? 0) > 0);
  return (
    <div ref={box} class="potions-on">
      {on.map((id) => {
        const left = a!.active[id];
        const more = a!.keep[id] ? (a!.shelf[id] ?? 0) : 0;
        return (
          <span key={id} class="potion-on" tabIndex={0} {...tipProps(POTIONS[id].name, `+${Math.round(potionShare(hero(game), id) * 1000) / 10}% ${POTIONS[id].gives === 'skills' ? 'skill damage' : POTIONS[id].gives === 'stones' ? 'stones from kills' : POTIONS[id].gives} while it works: ${Math.ceil(left / 60)} more minutes of climbing${more ? `, then ${more} more from the shelf (kept up)` : ''}. The Alchemist is in Upgrades.`)}>
            <Sprite name={POTION_ICON[id]} size={18} />
            <b>{Math.ceil(left / 60)} min</b>
            {more > 0 && <i>+{more}</i>}
          </span>
        );
      })}
    </div>
  );
}

/** Who the climber is and how far to the next level. */
function HeroId() {
  const c = hero(game);
  const cls = CLASSES[c.classId];
  const need = xpToNext(c.level);
  // Name what the next level brings, so the bar is a reason to keep climbing.
  const nextLevel = c.level + 1;
  // A level is bought in the Upgrades window, so once the experience is there the bar says so.
  const ready = c.level < levelCap(c) && c.xp >= need;
  // How long the rest takes at the climber's pace: a big number read as a wall (balance B11).
  const wait = ready || c.level >= levelCap(c) ? null : paceWait(need);
  const nextUp =
    c.level >= levelCap(c)
      ? 'Highest level'
      : ready
        ? `Level ${nextLevel} ready · ${fmt(need)} XP`
        : `Level ${nextLevel} at ${fmt(need)} XP${wait ? ` · ${wait}` : ''}`;
  const big = ready;
  return (
    <div class="hero-row">
      <div class="portrait">
        <Sprite name={climberLook(c.classId, { weapon: wornOf(c, 'weapon'), offhand: wornOf(c, 'offhand'), armor: wornOf(c, 'armor') })} size={64} label={cls.name} style={moonTiers(c) ? { filter: moonRimFilter(moonTiers(c)) } : undefined} />
      </div>
      <div class="hero-id">
        <div class="row-between">
          <span class="name">{c.name}</span>
          <span class="muted">
            {cls.name} · Level {c.level}
          </span>
        </div>
        <Bar value={Math.min(c.xp, need)} max={need} color={ready ? '#ffb84a' : '#8be05c'} class={`thin ${ready ? 'xp-ready' : ''}`} />
        <div class="row-between muted small">
          <span {...tipProps('Experience', 'Kept until you spend it: on levels, or on training for skill points, in Upgrades.')}>
            <span class="text">{fmt(c.xp)} XP</span> banked
          </span>
          <span class={big ? 'next-up big' : 'next-up'} {...tipProps(`Level ${nextLevel}`, 'A level gives growth in every stat and a stat point. It is bought with banked experience, in Upgrades.')}>{nextUp}</span>
        </div>
      </div>
    </div>
  );
}

/** The climber's stats, each with what it does in numbers. */
function StatChips() {
  const stats = heroStatsNow();
  // Health, power and armor are shown on the climber's scale (`shown.ts`); regen is health a second, so on health's.
  const by = lens();
  const values: Record<BonusStat, number> = { health: shownTotal('health', stats.maxHp), armor: shownTotal('armor', stats.armor), power: shownTotal('power', stats.power, stats.dmgScale), speed: stats.speed, crit: stats.crit, regen: stats.regen * by.hp };
  const detail: Record<BonusStat, string> = {
    health: `${fmt(values.health)} health. ${STAT_INFO.health.hint}`,
    armor: armorText(stats.armor),
    power: `Each hit deals about ${fmt(shownAmount(stats.power * swingOf(stats.speed).heft, REAL_DAMAGE ? by.power : by.dmg))} damage before the enemy's armor. Big hits lose less to armor than small ones.`,
    speed: speedText(stats),
    crit: stats.critOver > 0
      ? `${statText('crit', stats.crit)} of hits are crits, the most there can be; the crit past it makes them deal ${Math.round((CRIT_MULT + stats.critOver) * 100) / 100} times a hit (more against the tainted with Killing Blow).`
      : `${statText('crit', stats.crit)} of hits deal double damage, up to ${MAX_CRIT}%. Crit past that makes crits hit harder. Raise it with your gear.`,
    regen: `Restores ${values.regen.toFixed(1)} health per second while climbing${MEND_KILL > 0 ? ` and ${fmt(Math.round(values.regen * MEND_KILL))} on every kill` : ''}. Comes from your gear.`,
  };
  // The Weighing marks its heavy and light stats here too, as the Character page does (R2 ux T11).
  const scales = TOWERS[game.run?.towerId ?? hero(game).towerId]?.rule === 'weighing' ? weighedStats(hero(game).points) : null;
  const weighed = (stat: BonusStat) => (scales?.heavy === stat ? 1 : scales?.light.includes(stat as StatId) ? -1 : 0);
  return (
    <div class="chips">
      {BONUS_STATS.map((stat) => (
        <div class={`chip ${weighed(stat) > 0 ? 'heavy' : weighed(stat) < 0 ? 'light' : ''}`} key={stat} tabIndex={0} {...tipProps(STAT_INFO[stat].name, weighed(stat) ? `${detail[stat]} ${TOWER_RULES.weighing.name}: it counts ${Math.round(WEIGH * 100)}% ${weighed(stat) > 0 ? 'more' : 'less'} here (the line under it).` : detail[stat])}>
          <Sprite name={stat} size={20} />
          <b>{chipText(stat, values[stat])}</b>
          <span>{STAT_INFO[stat].name}</span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* What the stat chips say                                             */
/* ------------------------------------------------------------------ */

/**
 * A stat as its chip shows it: from six figures on, to three (442k, 1.2M), or it runs into the next chip (Blood Moon
 * round 1: "44250" for 442,502); the tip has it whole.
 */
function chipText(stat: BonusStat, value: number): string {
  return value >= 100000 ? compact(value) : statText(stat, value);
}

/** What armor does against small, usual and big hits, in numbers. */
function armorText(armor: number): string {
  const at = (size: number) => `${Math.round(blockShare(armor, size) * 100)}%`;
  const usual = hitHere(game);
  return `${statText('armor', shownTotal('armor', armor))} armor blocks ${at(usual)} of a usual hit for the floor, ${at(usual / 2)} of a bite half that size and ${at(usual * 2)} of a slam twice as big.`;
}

function speedText(stats: HeroStats): string {
  const faster = Math.round((stats.tempo - 1) * 100);
  const skills = faster > 0 ? `skills come back ${faster}% faster than at your class's base speed` : faster < 0 ? `skills come back ${-faster}% slower than at your class's base speed` : "skills come back at your class's usual pace";
  // Past the knee, speed makes each swing heavier rather than sooner (`swingOf`): say both.
  const { rate, heft } = swingOf(stats.speed);
  const hits = heft > 1.005 ? `${rate.toFixed(2)} hits per second, each ${heft.toFixed(heft < 10 ? 1 : 0)} times as heavy (${stats.speed.toFixed(2)} hits' worth a second)` : `${stats.speed.toFixed(2)} hits per second`;
  return `${hits}; ${skills}.`;
}

export function Panel() {
  return (
    <aside class="panel">
      <HeroHeader />
      <BuildBar />
      {/* In the panel's flow, so it covers nothing; the chart gives it room while it is up (ux T2). */}
      <AwayNotice />
      <PanelClear />
      <ProgressView />
    </aside>
  );
}

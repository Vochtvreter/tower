// The endgame grind measured, for scripts/hunt.cjs: the balance bot clears the five towers, then hunts the tainted,
// buys the Hunt's perks and tries the final boss (`autohunt`), and this reports when each thing was bought or
// reached, against the grind rule (docs/specs/pacing.md, L4; docs/specs/perks.md): something to buy or reach
// about every 20 minutes, a boss phase about every 5 hours, about 25 earning hours in all.
import { applyTuning, type Tuning } from '../src/game/tuning';
import { SET_ONE_ORDER, TROPHIES } from '../src/game/data';
import { chooseClass, hero, newGame } from '../src/game/sim';
import { autohunt, autoplay } from '../src/game/bot';
import type { HuntEvent } from '../src/game/bot';
import type { ClassId } from '../src/game/types';

const SEED_STEP = 7919;
const GIVE_UP = 60 * 3600;
const hours = (s: number) => (s / 3600).toFixed(1);

/** The report for one class and seed. `list` adds every event in order. */
export function huntReport(set: Tuning, classId: ClassId, seed: number, budgetHours: number, list: boolean): string {
  applyTuning(set);
  const g = newGame(seed * SEED_STEP);
  chooseClass(g, classId);
  for (const id of SET_ONE_ORDER) autoplay(g, GIVE_UP, id);
  if (!hero(g).towers[SET_ONE_ORDER[SET_ONE_ORDER.length - 1]].cleared) return `${classId}, seed ${seed}: did not clear the towers`;
  const level = hero(g).level;
  const r = autohunt(g, budgetHours * 3600);
  const ev = r.events;
  const count = (kind: HuntEvent['kind']) => ev.filter((e) => e.kind === kind).length;
  // Gaps between moments when something was bought or reached (things bought at one gate count as one moment).
  const moments = [0, ...new Set(ev.map((e) => Math.round(e.t))), Math.round(r.seconds)];
  const gaps = moments.slice(1).map((t, i) => (t - moments[i]) / 60).sort((a, b) => a - b);
  const at = (q: number) => (gaps.length ? gaps[Math.min(gaps.length - 1, Math.floor(q * gaps.length))].toFixed(0) : '-');
  const over = gaps.filter((x) => x > 20).length;
  const lines = [
    `### ${classId}, seed ${seed}: ${r.won ? `the boss falls after ${hours(r.seconds)} h` : `not won in ${hours(r.seconds)} h (phase ${r.phase})`}`,
    `Level ${level} as the Needle falls, ${hero(g).level} at the end. ${r.attempts} attempts. Bought: ${count('perk')} perk ranks, ${count('gear')} gear ranks, ${count('level')} levels, ${count('training')} skill points.`,
    `Minutes between moments with something bought or reached: median ${at(0.5)}, nine in ten under ${at(0.9)}, longest ${at(0.999)}; ${over} of ${gaps.length} waits over 20 minutes.`,
    `Phases first reached (h): ${ev.filter((e) => e.kind === 'phase' || e.kind === 'won').map((e) => `${e.what.split(',')[0]} ${hours(e.t)}`).join(', ') || 'none past the first'}.`,
    `Keystones and capstones (h): ${ev.filter((e) => e.kind === 'perk' && e.what.includes('(')).map((e) => `${e.what.replace(/ 1 \(.*/, '')} ${hours(e.t)}`).join(', ') || 'none'}.`,
    `Hunts cleared (h): ${ev.filter((e) => e.kind === 'cleared').map((e) => `${e.what.replace('a hunt through ', '')} ${hours(e.t)}`).join(', ') || 'none'}.`,
    `Hunt climbs: ${Object.entries(r.climbs).map(([id, n]) => `${id} ${n}`).join(', ')}. Trophies: ${Object.values(r.trophies).reduce((a, b) => a + b, 0)} (${(Object.values(r.trophies).reduce((a, b) => a + b, 0) / (r.seconds / 3600)).toFixed(1)} an hour): ${Object.entries(r.trophies).map(([type, n]) => `${TROPHIES[type as keyof typeof TROPHIES] ?? type} ${n}`).join(', ')}.`,
    `Left: ${Math.round(hero(g).gold).toLocaleString('en-US')} gold.`,
  ];
  if (list) for (const e of ev) lines.push(`- ${hours(e.t)} h: ${e.kind} ${e.what}`);
  return lines.join('\n');
}

// The final boss measured, for scripts/final.cjs: the balance bot plays each
// class through the five towers, and the climber it ends with is forecast
// against the boss as it is, fully geared, with the Hunt's whole tree, and
// with each keystone left out (docs/specs/final-boss.md, F16).
import { applyTuning, type Tuning } from '../src/game/tuning';
import { GEAR_LINES, PERKS, PERK_IDS, SUMMIT, SET_ONE_ORDER } from '../src/game/data';
import { simulate } from '../src/game/forecast';
import { chooseClass, hero, maxRank, newGame, tiersOf } from '../src/game/sim';
import { autohunt, autoplay } from '../src/game/bot';
import type { ClassId, Save } from '../src/game/types';
import { PIECES } from '../src/game/types';

const SEED_STEP = 7919;
const GIVE_UP = 60 * 3600;

/** Attempts won and the usual share of the boss's health taken, over `n` attempts. */
function attempt(save: Save, n: number): { win: number; share: number } {
  const t = simulate(save, { towerId: SUMMIT.id, climbs: n });
  return { win: t.clears / t.climbs, share: Math.min(1, Math.max(0, t.depth[0] / t.climbs - 1)) };
}

const copy = (save: Save): Save => JSON.parse(JSON.stringify(save)) as Save;

/** The report for one class: a table of cases, each averaged over the seeds' climbers. */
export function finalReport(set: Tuning, classId: ClassId, seeds: number, attempts: number): string {
  applyTuning(set);
  const cases: Record<string, { win: number; share: number }[]> = {};
  const note = (name: string, save: Save) => (cases[name] ??= []).push(attempt(save, attempts));
  let level = 0;
  for (let s = 1; s <= seeds; s++) {
    const g = newGame(s * SEED_STEP);
    chooseClass(g, classId);
    for (const id of SET_ONE_ORDER) autoplay(g, GIVE_UP, id);
    if (!hero(g).towers[SET_ONE_ORDER[SET_ONE_ORDER.length - 1]].cleared) return `${classId}: seed ${s} did not clear the towers`;
    level += hero(g).level / seeds;
    note('as the Needle falls, no perks', g.save);
    // Fully geared: every piece at its last tier and every line at its last rank.
    const geared = copy(g.save);
    const c = geared.chars[classId];
    for (const p of PIECES) c.tiers[p] = tiersOf();
    for (const line of GEAR_LINES[classId]) c.ranks[line.id] = maxRank();
    note('fully geared, no perks', geared);
    const full = copy(geared);
    full.chars[classId].perks = Object.fromEntries(PERK_IDS.map((id) => [id, PERKS[id].max]));
    note('fully geared, the whole tree', full);
    const keys = copy(geared);
    keys.chars[classId].perks = Object.fromEntries(PERK_IDS.filter((id) => PERKS[id].kind === 'keystone').map((id) => [id, 1]));
    note('fully geared, the five keystones only', keys);
    const rest = copy(full);
    rest.chars[classId].perks = Object.fromEntries(PERK_IDS.filter((id) => PERKS[id].kind !== 'keystone').map((id) => [id, PERKS[id].max]));
    note('fully geared, the tree without keystones', rest);
    for (const id of PERK_IDS.filter((k) => PERKS[k].kind === 'keystone')) {
      const without = copy(full);
      const perks = { ...without.chars[classId].perks };
      delete perks[id];
      without.chars[classId].perks = perks;
      note(`the whole tree but ${PERKS[id].name} (phase ${PERKS[id].phase})`, without);
    }
  }
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const lines = [`${classId}: ${seeds} seeds, ${attempts} attempts each, level ${Math.round(level)} as the Needle falls`, '| Case | Attempts won | Usual share of its health |', '| --- | --- | --- |'];
  for (const [name, xs] of Object.entries(cases)) lines.push(`| ${name} | ${(100 * mean(xs.map((x) => x.win))).toFixed(0)}% | ${(100 * mean(xs.map((x) => x.share))).toFixed(0)}% |`);
  return lines.join('\n');
}

/**
 * The ladder (F16): a climber who has hunted for `hours` after the Needle, with the perks the bot bought by then but
 * only the first k keystones, for k from none to all five. A rung holds when k keystones end most attempts in phase
 * k + 1 (a share of its health near k fifths and up to a fifth more) and all five win.
 */
export function ladderReport(set: Tuning, classId: ClassId, seeds: number, attempts: number, hours: number): string {
  applyTuning(set);
  const keys = PERK_IDS.filter((id) => PERKS[id].kind === 'keystone').sort((a, b) => PERKS[a].phase! - PERKS[b].phase!);
  const rows: { win: number; share: number }[][] = keys.map(() => []);
  rows.push([]);
  for (let s = 1; s <= seeds; s++) {
    const g = newGame(s * SEED_STEP);
    chooseClass(g, classId);
    for (const id of SET_ONE_ORDER) autoplay(g, GIVE_UP, id);
    autohunt(g, hours * 3600, false);
    for (let k = 0; k <= keys.length; k++) {
      const save = copy(g.save);
      const perks: Record<string, number> = { ...save.chars[classId].perks };
      keys.forEach((id, i) => {
        if (i < k) perks[id] = 1;
        else delete perks[id];
      });
      save.chars[classId].perks = perks;
      rows[k].push(attempt(save, attempts));
    }
  }
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const lines = [`${classId} after ${hours} h of hunting: ${seeds} seeds, ${attempts} attempts each`, '| Keystones held | Attempts won | Usual share of its health | Wanted |', '| --- | --- | --- | --- |'];
  rows.forEach((xs, k) => lines.push(`| ${k === 0 ? 'none' : `the first ${k}`} | ${(100 * mean(xs.map((x) => x.win))).toFixed(0)}% | ${(100 * mean(xs.map((x) => x.share))).toFixed(0)}% | ${k === keys.length ? 'wins' : `${k * 20} to ${k * 20 + 20}%`} |`));
  return lines.join('\n');
}

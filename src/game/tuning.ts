/**
 * The tuning suite's dials: every tuning number in the game by a dotted id,
 * with its default, and `applyTuning` to lay a tuning set (plain JSON) over
 * the defaults for an experiment. The game itself never calls it; the
 * balance scripts do (docs/tuning-suite.md).
 *
 * Applying a set first puts every dial back to its default, so sets never
 * stack and a script can apply one before every journey. Ids may use `*`
 * (`enemy.*.hp`), and a value is a number (set it), `{ "x": f }` (its default
 * times f) or `{ "add": d }` (its default plus d).
 */

import {
  CLASSES,
  CLASS_IDS,
  BAND_GOLD,
  BAND_RANKS,
  RARE_EVERY,
  BAND_SIZE,
  ENEMIES,
  MOON_MOVES,
  GEAR_LINES,
  MAT_YIELD,
  SCALAR_DIALS,
  SKILLS,
  STAT_CURVE,
  REAL_HEALTH,
  REAL_POWER,
  TIER_SCALE,
  TIER_SCALE_SOFT,
  FIRST_RANKS,
  TROPHY_WEIGHT,
  TOWERS,
  TOWER_ORDER,
  TOWER_TUNE,
  PERKS,
  PERK_IDS,
  FINAL_BOSS,
  BLOOD_FINAL_BOSS,
  FINAL_PHASES,
  retuned,
} from './data';
import { skillNumbers } from './skills';
import { STAT_IDS } from './types';

export interface Dial {
  id: string;
  /** What it is part of: levels, stats, enemy, rule, gold, gear, pace, class, skill, tower. */
  family: string;
  /** Its value in the game. */
  def: number;
  get: () => number;
  set: (v: number) => void;
}

/** A value in a tuning set: a number, a multiple of the default, or an amount added to it. */
export type TuningValue = number | { x: number } | { add: number };
/** A tuning set: dial ids (or patterns with `*`) to values. */
export type Tuning = Record<string, TuningValue>;

/** A dial on a field of an object. */
function field<T extends object>(id: string, family: string, obj: T, key: keyof T & (string | number)): Dial {
  const o = obj as Record<string | number, number>;
  return { id, family, def: o[key], get: () => o[key], set: (v) => (o[key] = v) };
}

function build(): Dial[] {
  const out: Dial[] = [];
  for (const [name, d] of Object.entries(SCALAR_DIALS)) out.push({ id: name, family: d.family, def: d.get(), get: d.get, set: d.set });

  for (const c of CLASS_IDS) for (const s of STAT_IDS) out.push(field(`class.${c}.base.${s}`, 'class', CLASSES[c].base, s));
  for (const c of CLASS_IDS) for (const s of STAT_IDS) out.push(field(`class.${c}.growth.${s}`, 'class', CLASSES[c].growth, s));
  for (const c of CLASS_IDS) out.push(field(`realhealth.${c}.scale`, 'stats', REAL_HEALTH[c], 'scale'));
  for (const c of CLASS_IDS) out.push(field(`realpower.${c}.scale`, 'stats', REAL_POWER[c], 'scale'));
  for (const c of CLASS_IDS) for (const s of STAT_IDS) if (CLASSES[c].pointShare?.[s] !== undefined) out.push(field(`class.${c}.pointShare.${s}`, 'class', CLASSES[c].pointShare!, s));
  for (const s of STAT_IDS) {
    out.push(field(`curve.${s}.knee`, 'stats', STAT_CURVE[s], 'knee'));
    out.push(field(`curve.${s}.falloff`, 'stats', STAT_CURVE[s], 'falloff'));
  }

  for (const [id, e] of Object.entries(ENEMIES)) {
    for (const k of ['hp', 'power', 'interval', 'xp'] as const) out.push(field(`enemy.${id}.${k}`, 'enemy', e, k));
    out.push(field(`enemy.${id}.armor.flat`, 'enemy', e.armor, 0));
    out.push(field(`enemy.${id}.armor.depth`, 'enemy', e.armor, 1));
  }

  for (const [type, move] of Object.entries(MOON_MOVES)) for (const k of Object.keys(move.n)) out.push(field(`moon.${type}.${k}`, 'enemy', move.n, k));

  for (const id of TOWER_ORDER) {
    out.push(field(`tower.${id}.baseDepth`, 'tower', TOWERS[id], 'baseDepth'));
    for (const k of ['hp', 'power', 'xp', 'gold', 'elite', 'rise', 'open', 'blow', 'blowTop', 'taintBlow', 'life', 'lifeTop', 'taintLife'] as const) out.push(field(`tower.${id}.${k}`, 'tower', TOWER_TUNE[id], k));
  }

  const numbers = skillNumbers() as Record<string, number>;
  for (const k of Object.keys(numbers)) out.push(field(`skillnum.${k}`, 'skill', numbers, k));
  for (const [id, s] of Object.entries(SKILLS)) {
    if (s.cooldown !== undefined) out.push(field(`skill.${id}.cooldown`, 'skill', s, 'cooldown'));
    if (s.cooldownRank !== undefined) out.push(field(`skill.${id}.cooldownRank`, 'skill', s, 'cooldownRank'));
    if (s.cost !== undefined) out.push(field(`skill.${id}.cost`, 'skill', s, 'cost'));
    if (s.nth !== undefined) out.push(field(`skill.${id}.nth`, 'skill', s, 'nth'));
  }

  for (const c of CLASS_IDS) {
    for (const line of GEAR_LINES[c]) {
      for (const stat of Object.keys(line.stats ?? {})) out.push(field(`line.${c}.${line.id}`, 'gear', line.stats!, stat as keyof NonNullable<typeof line.stats>));
      if (line.fx) out.push(field(`line.${c}.${line.id}`, 'gear', line.fx, 'value'));
      out.push(field(`line.${c}.${line.id}.price`, 'gear', line, 'price'));
    }
    BAND_SIZE[c].forEach((_, i) => out.push(field(`band.${c}.size.${i}`, 'gear', BAND_SIZE[c], i)));
    for (const m of Object.keys(MAT_YIELD[c])) out.push(field(`yield.${c}.${m}`, 'gear', MAT_YIELD[c], m));
    BAND_GOLD[c].forEach((_, i) => out.push(field(`band.${c}.gold.${i}`, 'gold', BAND_GOLD[c], i)));
  }
  for (const type of Object.keys(RARE_EVERY)) out.push(field(`rare.${type}`, 'gear', RARE_EVERY, type as keyof typeof RARE_EVERY));
  BAND_RANKS.forEach((_, i) => out.push(field(`band.ranks.${i}`, 'gear', BAND_RANKS, i)));
  for (const id of PERK_IDS) out.push(field(`perk.${id}`, 'perk', PERKS[id], 'step'));
  for (const type of Object.keys(TROPHY_WEIGHT)) out.push(field(`trophy.${type}`, 'perk', TROPHY_WEIGHT, type as keyof typeof TROPHY_WEIGHT));
  for (const k of ['hp', 'power', 'interval'] as const) out.push(field(`final.boss.${k}`, 'final', FINAL_BOSS, k));
  out.push(field('final.boss.armor', 'final', FINAL_BOSS.armor, 0));
  for (const k of ['hp', 'power', 'interval'] as const) out.push(field(`final.blood.${k}`, 'final', BLOOD_FINAL_BOSS, k));
  out.push(field('final.blood.armor', 'final', BLOOD_FINAL_BOSS.armor, 0));
  for (const phase of FINAL_PHASES) for (const k of ['guard', 'tough', 'blow'] as const) out.push(field(`final.phase.${phase.id}.${k}`, 'final', phase, k));
  TIER_SCALE.forEach((_, i) => out.push(field(`tier.scale.${i}`, 'gear', TIER_SCALE, i)));
  TIER_SCALE_SOFT.forEach((_, i) => out.push(field(`tier.soft.${i}`, 'gear', TIER_SCALE_SOFT, i)));
  FIRST_RANKS.forEach((_, i) => out.push(field(`first.rank.${i + 1}`, 'gear', FIRST_RANKS, i)));
  return out;
}

/** Every dial, with the game's values as defaults (read when this module first loads, before anything is tuned). Setting one notes the change (`retuned`), so figures kept from the old values are worked out again. */
export const DIALS: Dial[] = build().map((d) => ({
  ...d,
  set: (v: number) => {
    d.set(v);
    retuned();
  },
}));
const BY_ID = new Map(DIALS.map((d) => [d.id, d]));

/** The dials whose id matches a pattern (`*` matches any run of characters, dots included). */
export function matchDials(pattern: string): Dial[] {
  if (!pattern.includes('*')) {
    const d = BY_ID.get(pattern);
    return d ? [d] : [];
  }
  const re = new RegExp(`^${pattern.split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
  return DIALS.filter((d) => re.test(d.id));
}

function valueFor(d: Dial, v: TuningValue): number {
  if (typeof v === 'number') return v;
  if ('x' in v) return d.def * v.x;
  return d.def + v.add;
}

/** Put every dial back to the game's value. */
export function resetTuning() {
  for (const d of DIALS) d.set(d.def);
}

/**
 * Put every dial back to the game's value, then lay the set over it (in the
 * set's order, so a later key can refine an earlier pattern). Returns the ids
 * set; an id or pattern that matches no dial is an error, to catch typos.
 */
export function applyTuning(t: Tuning = {}): string[] {
  resetTuning();
  const set: string[] = [];
  for (const [key, v] of Object.entries(t)) {
    const ds = matchDials(key);
    if (!ds.length) throw new Error(`No dial matches "${key}"`);
    for (const d of ds) {
      d.set(valueFor(d, v));
      set.push(d.id);
    }
  }
  return set;
}

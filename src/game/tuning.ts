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
  ENEMIES,
  ITEM_KINDS,
  POINT_VALUE,
  RARITY_MULT,
  RARITY_VALUE,
  RARITY_WEIGHTS,
  SCALAR_DIALS,
  SKILLS,
  SKILL_ROWS,
  STAT_CURVE,
  TIER_GOLD,
  TIER_SCALE,
  TIER_SCALE_SOFT,
  TOWERS,
  TOWER_ORDER,
  TOWER_TUNE,
} from './data';
import { skillNumbers } from './skills';
import { STAT_IDS } from './types';

export interface Dial {
  id: string;
  /** What it is part of: levels, stats, enemy, rule, gold, items, pace, class, skill, tower. */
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
  for (const s of STAT_IDS) out.push(field(`point.${s}`, 'stats', POINT_VALUE, s));
  for (const s of STAT_IDS) {
    out.push(field(`curve.${s}.knee`, 'stats', STAT_CURVE[s], 'knee'));
    out.push(field(`curve.${s}.falloff`, 'stats', STAT_CURVE[s], 'falloff'));
  }

  for (const [id, e] of Object.entries(ENEMIES)) {
    for (const k of ['hp', 'power', 'interval', 'xp'] as const) out.push(field(`enemy.${id}.${k}`, 'enemy', e, k));
    out.push(field(`enemy.${id}.armor.flat`, 'enemy', e.armor, 0));
    out.push(field(`enemy.${id}.armor.depth`, 'enemy', e.armor, 1));
  }

  for (const id of TOWER_ORDER) {
    out.push(field(`tower.${id}.baseDepth`, 'tower', TOWERS[id], 'baseDepth'));
    for (const k of ['hp', 'power', 'xp', 'gold'] as const) out.push(field(`tower.${id}.${k}`, 'tower', TOWER_TUNE[id], k));
  }

  const numbers = skillNumbers() as Record<string, number>;
  for (const k of Object.keys(numbers)) out.push(field(`skillnum.${k}`, 'skill', numbers, k));
  for (const [id, s] of Object.entries(SKILLS)) {
    if (s.cooldown !== undefined) out.push(field(`skill.${id}.cooldown`, 'skill', s, 'cooldown'));
    if (s.nth !== undefined) out.push(field(`skill.${id}.nth`, 'skill', s, 'nth'));
  }
  for (const c of CLASS_IDS) SKILL_ROWS[c].forEach((row, i) => out.push(field(`row.${c}.${i}.level`, 'skill', row, 'level')));

  for (const [id, k] of Object.entries(ITEM_KINDS)) {
    for (const s of Object.keys(k.stats)) out.push(field(`item.${id}.stat.${s}`, 'items', k.stats, s as keyof typeof k.stats));
    if (k.effect) out.push(field(`item.${id}.effect`, 'items', k.effect, 'value'));
    out.push(field(`item.${id}.cost`, 'items', k.cost, 'share'));
  }
  TIER_SCALE.forEach((_, i) => out.push(field(`tier.scale.${i}`, 'items', TIER_SCALE, i)));
  TIER_SCALE_SOFT.forEach((_, i) => out.push(field(`tier.soft.${i}`, 'items', TIER_SCALE_SOFT, i)));
  TIER_GOLD.forEach((_, i) => out.push(field(`tier.gold.${i}`, 'gold', TIER_GOLD, i)));
  for (const r of Object.keys(RARITY_MULT) as (keyof typeof RARITY_MULT)[]) {
    out.push(field(`rarity.mult.${r}`, 'items', RARITY_MULT, r));
    out.push(field(`rarity.value.${r}`, 'gold', RARITY_VALUE, r));
  }
  for (const [src, table] of Object.entries(RARITY_WEIGHTS))
    for (const [r, pair] of Object.entries(table)) {
      out.push(field(`rarity.weight.${src}.${r}.bottom`, 'items', pair, 0));
      out.push(field(`rarity.weight.${src}.${r}.top`, 'items', pair, 1));
    }
  return out;
}

/** Every dial, with the game's values as defaults (read when this module first loads, before anything is tuned). */
export const DIALS: Dial[] = build();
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

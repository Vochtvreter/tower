/**
 * What the tuning suite needs from every data module: the shape of a
 * single-number dial (`ScalarDial`), the order its families are listed in,
 * and the count of tuning changes that caches key on (`tuningChanges`).
 */

/** One single-number tuning constant: the family it is listed under, and how to read and set it. */
export interface ScalarDial {
  family: string;
  get: () => number;
  set: (v: number) => void;
}

/** The families in the order the tuning suite and the dials page list them. */
const FAMILIES = ['levels', 'skills', 'stats', 'enemy', 'rule', 'gold', 'gear', 'pace', 'rift', 'away', 'perk', 'final', 'moon', 'alchemy', 'chest', 'merchant', 'plan'];

/** The dials of every module in one table, family by family, each family in the modules' order. */
export function inFamilyOrder(tables: Record<string, ScalarDial>[]): Record<string, ScalarDial> {
  const all = tables.flatMap((t) => Object.entries(t));
  const rank = (family: string) => (FAMILIES.includes(family) ? FAMILIES.indexOf(family) : FAMILIES.length);
  // A stable sort keeps the modules' order inside a family.
  return Object.fromEntries(all.sort(([, a], [, b]) => rank(a.family) - rank(b.family)));
}

let tuningVersion = 0;

/**
 * Counts every change to a tuning number (`retuned`, called by each dial's
 * setter in `tuning.ts`), so a figure worked out from them can be kept until
 * one changes (`heroStats` does).
 */
export function tuningChanges(): number {
  return tuningVersion;
}

/** Note that a tuning number changed. */
export function retuned() {
  tuningVersion++;
}

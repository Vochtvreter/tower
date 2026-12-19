/**
 * DESIGN MOCK ONLY (not for main): a stand-in model of the merchant's market for the design mockups, so the
 * offers shown are priced from the game's own gear prices for this climber. The real rules go in src/game/ later.
 */

import type { Character } from '../game/types';
import { GEAR_LINES, TOWER_MATS, TOWER_ORDER, TOWERS, type MatKind } from '../game/data';
import { bandStart, bandTop, matInfo, rankCost } from '../game/gear';

/** What one of a material is usually worth in gold: the gold a mid-band rank of its role asks per material it asks. */
export function usual(c: Character, mat: string): number {
  const info = matInfo(mat);
  if (!info) return 0;
  const k = TOWER_ORDER.indexOf(info.towerId) + 1;
  const role: MatKind = info.kind === 'rare' || info.kind === 'boss' || info.kind === 'chest' ? 'offense' : info.kind;
  const line = GEAR_LINES[c.classId].find((l) => l.role === role) ?? GEAR_LINES[c.classId][0];
  const mid = Math.round((bandStart(k) + bandTop(k)) / 2);
  const r = rankCost(c.classId, line, mid);
  const per = r.gold / Math.max(1, r.n);
  const mult = { rare: 14, boss: 45, chest: 5 }[info.kind as string] ?? 1;
  // A tower left behind: its goods are worth less the further back it lies from the climber's frontier.
  const behind = Math.max(0, towersDealt(c).length - k);
  return Math.max(1, Math.round(per * mult * 0.35 ** behind));
}

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];

export type Side = { mat: string | 'gold'; n: number };
export interface Offer {
  id: string;
  kind: 'buys' | 'sells' | 'swap' | 'deal' | 'clear';
  give: Side[];
  get: Side[];
  /** The market's mood for the material that moves the price: 1 is usual. */
  vs: number;
  /** Lots left at this visit. */
  left: number;
  /** The next lot's price moves this much once one is traded (supply and demand). */
  step: number;
  why: string;
  short?: boolean;
}

const roundNice = (x: number) => {
  if (x < 20) return Math.round(x);
  const p = 10 ** Math.floor(Math.log10(x) - 1);
  return Math.round(x / p) * p;
};

/** The towers whose materials he deals in: those the climber has set foot in. */
export function towersDealt(c: Character): string[] {
  return TOWER_ORDER.filter((t) => (c.towers[t]?.best ?? 0) > 0);
}

/** A visit's offers for the mockups, made the same way every time. */
export function offersFor(c: Character): Offer[] {
  seed = 7;
  const towers = towersDealt(c);
  const here = towers[towers.length - 1] ?? 'crooked';
  const commons = (t: string) => [...new Set(['offense', 'defense', 'swift', 'arcane'].map((k) => TOWER_MATS[t][k as MatKind]))];
  const held = (m: string) => c.mats[m] ?? 0;
  const old = towers.slice(0, -1).flatMap(commons).sort((a, b) => held(b) * usual(c, b) - held(a) * usual(c, a));
  const herec = commons(here);
  const out: Offer[] = [];
  const g = (n: number) => roundNice(n);
  // He buys what you hold plenty of.
  const sellA = old[0] ?? herec[0];
  const dA = 1.45;
  out.push({ id: 'b1', kind: 'buys', give: [{ mat: sellA, n: 10 }], get: [{ mat: 'gold', n: g(10 * usual(c, sellA) * 0.55 * dA) }], vs: dA, left: 4, step: -0.08, why: `${TOWERS[matInfo(sellA)!.towerId].name.replace(/^The /, '')} has run dry of it: he pays well.` });
  const sellB = TOWER_MATS[towers[0] ?? 'crooked'].chest;
  const dB = 0.7;
  out.push({ id: 'b2', kind: 'buys', give: [{ mat: sellB, n: 5 }], get: [{ mat: 'gold', n: g(5 * usual(c, sellB) * 0.55 * dB) }], vs: dB, left: 6, step: -0.08, why: 'Everyone sells him this: he pays little.' });
  // He sells what the climber's tower drops, dear.
  const buyA = herec[1] ?? herec[0];
  const dC = 1.2;
  out.push({ id: 's1', kind: 'sells', give: [{ mat: 'gold', n: g(10 * usual(c, buyA) * 1.5 * dC) }], get: [{ mat: buyA, n: 10 }], vs: dC, left: 3, step: 0.1, why: 'Climbers up there want it too.', short: held(buyA) < 20 });
  const buyB = herec[0];
  const dD = 0.85;
  out.push({ id: 's2', kind: 'sells', give: [{ mat: 'gold', n: g(10 * usual(c, buyB) * 1.5 * dD) }], get: [{ mat: buyB, n: 10 }], vs: dD, left: 2, step: 0.1, why: 'A caravan came in: cheap this visit.' });
  // A swap: an old tower's surplus for one of this tower's.
  const swapGive = old[1] ?? old[0] ?? herec[2];
  const swapGet = herec[2] ?? herec[0];
  const ratio = (usual(c, swapGet) * 1.35) / Math.max(1, usual(c, swapGive));
  out.push({ id: 'w1', kind: 'swap', give: [{ mat: swapGive, n: Math.max(2, Math.round(5 * ratio)) }], get: [{ mat: swapGet, n: 5 }], vs: 1, left: 3, step: 0.08, why: 'A straight swap, no gold.' });
  // A rare deal: the tower's rare for a lot of gold.
  const rare = TOWER_MATS[here].rare;
  out.push({ id: 'd1', kind: 'deal', give: [{ mat: 'gold', n: g(usual(c, rare) * 1.6) }], get: [{ mat: rare, n: 1 }], vs: 1.6, left: 1, step: 0, why: 'He found one. Only one.', short: held(rare) < 2 });
  // Gold and a material for a boss drop.
  const boss = TOWER_MATS[towers[Math.max(0, towers.length - 2)] ?? 'crooked'].boss;
  out.push({ id: 'd2', kind: 'deal', give: [{ mat: 'gold', n: g(usual(c, boss) * 0.9) }, { mat: old[2] ?? sellA, n: 25 }], get: [{ mat: boss, n: 1 }], vs: 1.1, left: 1, step: 0, why: 'He wants a load of it with the gold.' });
  // Clears old stock.
  const clear = old.slice(0, 3).filter((m) => held(m) > 0);
  if (clear.length) {
    const n = clear.reduce((s, m) => s + held(m), 0);
    const gold = g(clear.reduce((s, m) => s + held(m) * usual(c, m) * 0.35, 0));
    out.push({ id: 'c1', kind: 'clear', give: clear.map((m) => ({ mat: m, n: held(m) })), get: [{ mat: 'gold', n: gold }], vs: 0.65, left: 1, step: 0, why: `Takes all ${n} off your hands at once, cheap.` });
  }
  void pick;
  return out;
}

/** Every material of the towers dealt in, for the price board: what he pays and asks today. */
export function board(c: Character) {
  seed = 11;
  return towersDealt(c).map((t) => ({
    tower: t,
    rows: (['offense', 'defense', 'swift', 'chest', 'rare', 'boss'] as MatKind[])
      .map((k) => TOWER_MATS[t][k])
      .filter((m, i, a) => a.indexOf(m) === i)
      .map((m) => {
        const vs = Math.round((0.6 + rnd() * 1.1) * 100) / 100;
        const u = usual(c, m);
        return { mat: m, held: c.mats[m] ?? 0, pays: roundNice(u * 0.55 * vs), asks: roundNice(u * 1.5 * vs), vs, stock: Math.round(4 + rnd() * 30) };
      }),
  }));
}

/**
 * Time the game did not play through (docs/specs/idle.md, A10): the page was
 * closed, or the browser had frozen it. The climber is paid for it as time
 * away, by the same rule as a tab left open (`earningSeconds`), from what
 * climbs played now bring, and is credited the floors, the clear and the boss
 * drops the stretch's climbs would bring, as a tab left open would.
 */

import { TOWERS, isSummit } from './data';
import type { Tally } from './forecast';
import type { Character, Game, Save } from './types';
import { climbedBefore, enterTower } from './run';
import { countPlan, heldOf, planStep } from './plan';
import { merge, placeAt, simulate } from './forecast';
import { bonusesAway, deedsOf, dropsOf, potionPowers, stills, alchemyBusy, tickAlchemy, tickFinds, tickPotions, earningSeconds, floorsBeaten, hero, matInfo, noteReached, rand, rareDraws, restRift, stonesAway, tickMerchant, totalRooms, towerOpen } from './sim';

/** Climbs played to see what the climber earns in a second, and how far its climbs reach. */
const SAMPLE_CLIMBS = 8;
/**
 * Climbs played at most, when the stretch holds more than the first sample: the deepest of them sets the
 * best floor, and their clears the boss's rate (playtest round 4: eight climbs at a 10% clear left a closed
 * tab without its clear 43% of the time, where an open tab's 41 climbs cleared 99% of the time).
 */
const SAMPLE_MAX = 32;

/** What a stretch the game did not play through brought the climber. */
export interface AbsencePay {
  /** Seconds of full earnings the stretch was worth. */
  earning: number;
  xp: number;
  gold: number;
  mats: Record<string, number>;
  /** Trophies of the Hunt, when the climber was hunting: the sample's hunts paid by the same rule as the rest. */
  trophies: Record<string, number>;
  /** Potions and Moon Chisels the chests' bonuses held (`bonusesAway`). */
  potions?: number;
  chisels?: number;
  /** Stones for the Pentagram found in a blood tower (`stonesAway`). */
  stones?: number;
  /** How many stones were ground to dust to make room, the pouch being full (spare ones first, `findStone`). */
  ground?: number;
  /** Climbs the climber would have made in the whole stretch. */
  climbs: number;
  /** The new best floor its climbs reached, if they beat the old one. */
  reached?: number;
  /** Its climbs cleared the tower for the first time. */
  cleared?: boolean;
  /** The climbs the progress was credited from (the first of the stretch, at most the sample): the history records them. */
  played: { depth: number; xp: number; gold: number; seconds: number }[];
  /** The tower they climbed. */
  towerId: string;
  /** A farming plan's legs, each in its own tower, when the absence followed one (`payPlanned`); the rest sums them. */
  legs?: AbsencePay[];
}

/** A whole number from a share of one: the part is a chance of one more. */
function whole(g: Game, exact: number): number {
  return Math.floor(exact) + (rand(g) < exact - Math.floor(exact) ? 1 : 0);
}

/** How many of `n` tries, each a `p` chance, come off: one draw a try (a stretch holds a few hundred climbs at most). */
function binomial(g: Game, n: number, p: number): number {
  if (p <= 0 || n <= 0) return 0;
  if (p >= 1) return n;
  let k = 0;
  for (let i = 0; i < n; i++) if (rand(g) < p) k++;
  return k;
}

/**
 * Pay the climber for the stretch from `from` to `to` seconds away that the
 * game did not play: experience, gold and drops at the rate its climbs earn
 * them here (a few played on a copy of the save, as a forecast does), for as
 * many seconds as the away rule counts. Rares come from the kills the
 * stretch is worth, at each kill's chance and with the pity counter running
 * on, as in a live climb (`rareDraws`), not in lumps of whatever the sample
 * met. Progress counts as with the tab open: the deepest of the first climbs
 * the stretch holds (at most `SAMPLE_MAX`) sets the best floor and may clear
 * the tower (`noteReached`); a tab left open plays all of them and keeps the
 * best. The climbs past those clear at the sample's rate (`clearRate`), so a
 * stretch of many climbs at a small chance clears as often as an open tab
 * would, and the boss drops one drop a kill, kill by kill over the climbs the
 * stretch pays for, not in lumps of what the sample met (a kill is a clear). A climber out hunting brings its trophies home
 * at the same rate as the rest. The rift's places rest through all of it.
 * Null when no climber was climbing (none chosen, or one that never set out).
 */
export function payAbsence(g: Game, from: number, to: number): AbsencePay | null {
  const pay = g.save.classId && planStep(hero(g)) ? payPlanned(g, from, to) : payClimbs(g, from, to);
  // Work at the gate continues even before the first climb.
  if (!pay && g.save.classId && to > from && alchemyBusy(hero(g))) tickAlchemy(hero(g), to - from);
  // The merchant's time ran too: back after any absence, with one new stall.
  if (g.save.classId && to > from) tickMerchant(hero(g), to - from);
  return pay;
}

/** The steps of a plan an absence can work through: at most one a slot, and a leg each. */
const PLAN_LEGS_MAX = 12;
/** A leg is never shorter than this, so a step nearly done does not cost a sample for a few seconds. */
const PLAN_LEG_MIN = 60;

/**
 * An absence while a farming plan is followed (docs/specs/plan.md): the climber farms where the first step asks, and
 * when the step would be done part way, the stretch is split there and the rest goes to the next step, in its tower.
 * Where a step ends is found on a copy (the stretch played whole, its gain of the step's thing measured), so the real
 * legs are paid once each, by the same rule as any absence. Paid as one: the legs are kept for the climb history.
 */
function payPlanned(g: Game, from: number, to: number): AbsencePay | null {
  const legs: AbsencePay[] = [];
  let at = from;
  for (let i = 0; i < PLAN_LEGS_MAX && at < to; i++) {
    const c = hero(g);
    const step = planStep(c);
    if (!step) {
      const pay = payClimbs(g, at, to);
      if (pay) legs.push(pay);
      break;
    }
    // The climber goes where the step farms, unless it waits on a summit's fight.
    const here = g.run?.towerId ?? c.towerId;
    if (step.tower !== here && !isSummit(here) && towerOpen(g, step.tower)) enterTower(g, step.tower);
    const need = step.n - step.got;
    const trial: Game = { ...g, save: structuredClone(g.save), run: structuredClone(g.run) };
    const had = heldOf(hero(trial), step.what);
    if (!payClimbs(trial, at, to)) break;
    const gain = heldOf(hero(trial), step.what) - had;
    const end = gain > need ? Math.min(to, at + Math.max(PLAN_LEG_MIN, ((to - at) * need) / gain)) : to;
    const before = heldOf(c, step.what);
    const pay = payClimbs(g, at, end);
    if (!pay) break;
    legs.push(pay);
    countPlan(hero(g), step.what, before);
    at = end;
  }
  if (!legs.length) return null;
  if (legs.length === 1) return legs[0];
  const out: AbsencePay = { ...legs[legs.length - 1], earning: 0, xp: 0, gold: 0, mats: {}, trophies: {}, climbs: 0, played: [], legs };
  for (const leg of legs) {
    out.earning += leg.earning;
    out.xp += leg.xp;
    out.gold += leg.gold;
    out.climbs += leg.climbs;
    out.played.push(...leg.played);
    for (const [m, n] of Object.entries(leg.mats)) out.mats[m] = (out.mats[m] ?? 0) + n;
    for (const [t, n] of Object.entries(leg.trophies)) out.trophies[t] = (out.trophies[t] ?? 0) + n;
    for (const k of ['potions', 'chisels', 'stones', 'ground'] as const) if (leg[k]) out[k] = (out[k] ?? 0) + leg[k]!;
    if (leg.reached !== undefined) out.reached = Math.max(out.reached ?? 0, leg.reached);
    if (leg.cleared) out.cleared = true;
  }
  return out;
}

function payClimbs(g: Game, from: number, to: number): AbsencePay | null {
  // A climber who has never set out does not climb alone.
  if (!g.save.classId || !(to > from) || g.save.runCount === 0) return null;
  const c = hero(g);
  if (!climbedBefore(c)) return null;
  // A suspended summit is still one manual fight. Only the return tower can be farmed.
  const towerId = g.run && isSummit(g.run.towerId) ? g.run.backTo ?? c.towerId : g.run?.towerId ?? c.towerId;
  if (isSummit(towerId) || !TOWERS[towerId] || !towerOpen(g, towerId)) return null;
  restRift(c, to - from);
  // The climber climbs through all of it (the act's ending counts it, blood-moon.md B22).
  c.climbed = (c.climbed ?? 0) + (to - from);
  // Before any clear is credited: the window grows with the towers cleared, and this stretch began before.
  const earning = earningSeconds(g.save, from, to);
  let sample = simulate(g.save, { towerId, climbs: SAMPLE_CLIMBS, from: g.save.runCount });
  const climbs = Math.round(((to - from) * sample.climbs) / sample.elapsed);
  // A long stretch plays more of its climbs, so that how far they reach and how often they clear is the stretch's
  // (not when every one cleared: nothing more to learn, and it keeps a farm's return quick).
  const more = Math.min(climbs, SAMPLE_MAX) - SAMPLE_CLIMBS;
  if (more > 0 && sample.clears < sample.climbs) sample = merge(sample, simulate(g.save, { towerId, climbs: more, from: g.save.runCount + SAMPLE_CLIMBS }));
  const rewards = rewardIntervals(g, from, to, sample);
  const pay: AbsencePay = { earning, xp: 0, gold: 0, mats: {}, trophies: {}, climbs, played: [], towerId };
  // The alchemist's finds come with the time the stretch earns for (given here; `pay.mats` only tells of them).
  const finds = tickFinds(c, towerId, earning);
  const rooms = totalRooms(towerId);
  const rate = clearRate(sample.clears, sample.climbs, sample.each ?? [], rooms, climbs);
  // How far the climbs reach counts past the cap too: the climber keeps climbing (A2).
  const first = (sample.each ?? []).slice(0, Math.min(pay.climbs, sample.climbs));
  pay.played = first.map(([, depth, xp, gold, seconds]) => ({ depth, xp, gold, seconds }));
  const reach = first.reduce((most, e) => Math.max(most, e[1]), -1);
  // The boss drops one a kill (`dropMaterials`): its kills over the climbs the stretch pays for, each at the rate.
  // Drawn before the clear, since a boss kill is a clear (playtest Blood Moon round 1: a Burnt Crown came home
  // from a tower still not cleared).
  const share = earning > 0 ? earning / sample.elapsed : 0;
  const boss = TOWERS[towerId].boss;
  const bossMat = dropsOf(towerId, boss)[0];
  const paid = Math.round(sample.climbs * share);
  let kills = bossMat && reach >= 0 ? binomial(g, paid, rate) : 0;
  if (reach >= 0) {
    // The climbs past those played clear at the sample's rate: the chance that one of them does.
    const rest = Math.max(0, climbs - first.length);
    const cleared = reach >= rooms || kills > 0 || (rest > 0 && rand(g) < 1 - (1 - rate) ** rest);
    const news = noteReached(g, towerId, placeAt(towerId, reach).floor, cleared);
    if (news === 'cleared') {
      pay.cleared = true;
      // The gate shows it until the player has seen it, as after a live first clear.
      hero(g).newClear = towerId;
      // The first clear is claimed here, as a live one claims it, or the next clear seen live is called the first
      // (playtest round 3: "First tower cleared" on the Fangs).
      const c = hero(g);
      if (!(c.firsts ?? []).includes('cleared')) c.firsts = [...(c.firsts ?? []), 'cleared'];
    }
    if (news) pay.reached = hero(g).towers[towerId].best;
    // The climb underway knows it too: the map's best flag stands where the header's best is, and a clear made away is
    // never played again as a first clear (Blood Moon round 2, Ada: BEST at F4 under "Best: floor 8").
    if (news && g.run?.towerId === towerId) g.run.beatenBefore = Math.max(g.run.beatenBefore, floorsBeaten(g, towerId));
  }
  // The climber's deeds (the end screen) count the whole stretch, as an open tab's climbs would: at the sample's
  // rates, with no luck drawn.
  const deeds = deedsOf(c);
  const per = sample.climbs > 0 ? climbs / sample.climbs : 0;
  const won = Math.round(sample.clears * per);
  deeds.climbs += climbs;
  deeds.kills += Math.round((sample.kills ?? 0) * per);
  deeds.chests += Math.round((sample.chests ?? 0) * per);
  deeds.bosses += won;
  deeds.falls += Math.max(0, climbs - won);
  if (earning <= 0) return pay;
  const weighted = (read: (t: Tally) => number) => rewards.reduce((sum, { tally, seconds }) => sum + read(tally) * seconds / tally.elapsed, 0);
  pay.xp = Math.round(weighted(t => t.xp[0]));
  pay.gold = Math.round(weighted(t => t.gold[0]));
  for (const m of new Set(rewards.flatMap(r => Object.keys(r.tally.mats)))) {
    const kind = matInfo(m)?.kind;
    if (kind === 'rare' || kind === 'boss') continue;
    const k = whole(g, weighted(t => t.mats[m] ?? 0));
    if (k > 0) pay.mats[m] = k;
  }
  // A hunt's trophies, as a hunt left open would bring them (a live kill keeps its trophy at the away rate, `keep`).
  for (const [type, n] of Object.entries(sample.trophies ?? {})) {
    const k = whole(g, n * share);
    if (k > 0) pay.trophies[type] = k;
  }
  // A clear credited from this stretch dropped its boss's drop, as a live one does.
  if (pay.cleared && kills === 0 && paid > 0) kills = 1;
  if (bossMat && kills > 0) pay.mats[bossMat] = kills;
  c.xp += pay.xp;
  hero(g).gold += pay.gold;
  deeds.gold += pay.gold;
  for (const [m, n] of Object.entries(pay.mats)) c.mats[m] = (c.mats[m] ?? 0) + n;
  for (const [m, n] of Object.entries(finds ?? {})) pay.mats[m] = (pay.mats[m] ?? 0) + n;
  for (const [type, n] of Object.entries(pay.trophies)) c.trophies[type] = (c.trophies[type] ?? 0) + n;
  for (const [type, [kills, chance]] of Object.entries(sample.odds ?? {})) {
    const k = whole(g, kills * share);
    const rare = rareDraws(g, type, k, kills > 0 ? chance / kills : 0, towerId);
    const m = dropsOf(towerId, type)[1];
    if (rare > 0 && m) pay.mats[m] = (pay.mats[m] ?? 0) + rare;
  }
  // In a blood tower the kills find stones and soul for the Pentagram at the chances the sample's kills had (every
  // kill, elites counted: playtest Blood Moon round 1 found none in the Blood Spire, whose first floors carry no rare).
  const { found: stones, ground } = stonesAway(c, towerId, whole(g, (sample.stones ?? 0) * share), Math.round((sample.soul ?? 0) * share), bossMat ? (pay.mats[bossMat] ?? 0) : 0);
  // The chests' bonuses, drawn from the chances the sample's chests had (chests.md, C10). A jackpot's gold is in
  // the sample's gold already; a rare, a potion or a chisel is given as a live chest gives it.
  const bonuses = whole(g, (sample.bonus ?? 0) * share);
  if (bonuses > 0) {
    const got = bonusesAway(c, towerId, bonuses, () => rand(g));
    for (const [m, n] of Object.entries(got.mats)) pay.mats[m] = (pay.mats[m] ?? 0) + n;
    if (got.potions > 0) pay.potions = got.potions;
    if (got.chisels > 0) pay.chisels = got.chisels;
  }
  if (stones > 0) pay.stones = stones;
  if (ground > 0) pay.ground = ground;
  return pay;
}

/** Sample the current effects at a steady rate. The outer clock handles their expiration. */
function steadyEffects(save: Save, c: Character): Save {
  const a = structuredClone(c.alchemy!);
  for (const id in a.active) a.active[id] = Number.MAX_SAFE_INTEGER;
  for (const on of Object.values(a.plusActive ?? {})) {
    for (const mat in on) on[mat] = Number.MAX_SAFE_INTEGER;
  }
  a.still = [];
  delete a.research;
  return { ...save, chars: { ...save.chars, [c.classId]: { ...c, alchemy: a } } };
}

/** Advance through changes of effect, weighting each by the earnings window before any new clear.
 * The common case without potions reuses the ordinary sample. No simulation runs for unpaid intervals.
 */
function rewardIntervals(g: Game, from: number, to: number, sample: Tally) {
  const c = hero(g);
  const a = c.alchemy;
  if (!a || !Object.keys(a.active).length) {
    if (alchemyBusy(c)) tickAlchemy(c, to - from);
    return [{ tally: sample, seconds: earningSeconds(g.save, from, to) }];
  }
  const intervals = new Map<string, { tally: Tally; seconds: number }>();
  let elapsed = 0;
  while (elapsed < to - from) {
    const timers = [
      ...Object.values(a.active),
      ...Object.values(a.plusActive ?? {}).flatMap(on => Object.values(on)),
      ...a.still.slice(0, stills(c)).map(b => b.left),
      a.research?.left ?? 0,
    ];
    const dt = Math.min(to - from - elapsed, ...timers.filter(t => t > 0));
    const seconds = earningSeconds(g.save, from + elapsed, from + elapsed + dt);
    if (seconds > 0) {
      const key = JSON.stringify([potionPowers(c), a.boons]);
      const known = intervals.get(key);
      if (known) known.seconds += seconds;
      else {
        const tally = simulate(steadyEffects(g.save, c), { towerId: sample.towerId, climbs: SAMPLE_CLIMBS, from: g.save.runCount });
        intervals.set(key, { tally, seconds });
      }
    }
    // A brew finishing exactly at expiry can supply the next bottle.
    if (alchemyBusy(c)) tickAlchemy(c, dt);
    tickPotions(c, dt);
    elapsed += dt;
  }
  return [...intervals.values()];
}

/**
 * The chance a climb clears, from a sample of `n` climbs that cleared `clears` times. When none cleared but
 * some reached the boss, the boss is not out of reach: half a kill over the stretch's `climbs` at least, as a
 * live stretch of that many climbs would now and then take it.
 */
function clearRate(clears: number, n: number, each: readonly (readonly number[])[], rooms: number, climbs: number): number {
  if (n <= 0) return 0;
  if (clears > 0) return clears / n;
  const reachedBoss = each.some((e) => e[1] >= rooms - 1);
  return reachedBoss && climbs > 0 ? Math.min(1, 0.5 / climbs) : 0;
}

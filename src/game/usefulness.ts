/**
 * The usefulness suite (`npm run usefulness`, docs/specs/usefulness.md): does
 * everything a climber can buy have a use somewhere? Weighs every upgrade, a
 * stat's points and every skill and gear line, in many situations (a climber
 * along the bot's journeys, leaning their points different ways, climbing for
 * depth, experience or gold), and finds what has a use in none of them.
 */

import { CLASSES, GEAR_LINES, SKILLS, SKILL_MAX_RANK, TOWERS, TOWER_ORDER, alterationsOf, CLASS_SKILLS } from './data';
import { merge, simulate, summarize } from './forecast';
import type { Tally } from './forecast';
import { gainOver, goalFigure, incomeOf, searchIds } from './optimize';
import type { Goal } from './optimize';
import { bandOf, bandsOpen, costOf, holdings, imagine, lineOf, nextRank, pieceCap, rankOf, skillPoints, skillPointsInAll, tidySkills, tierOf, tiersOf, waitFor } from './sim';
import type { Cost, Upgrade } from './sim';
import type { Character, ClassId, PointId, Save, StatId } from './types';
import { PIECES, STAT_IDS } from './types';

/**
 * Balance here is not everything being worth the same. It is everything having
 * a use: some situation, however rare, in which buying it is a sound choice. A
 * player will meet only some of those situations, and an upgrade that is
 * sound in one they never meet is still not redundant, just not good for them.
 * What fails is an upgrade with a use nowhere: in every situation something of
 * its own kind is both surely better and no harder to get, or it does nothing
 * at all.
 *
 * The maths is meditation's (`optimize.ts`): every option is imagined bought
 * and played on the same dice as the climber without it, so the gain is the
 * upgrade's and not luck's (`gainOver`), and what it costs becomes a wait at
 * the climb's income (`waitFor`). On top of that, two options of a kind are set
 * beside each other on the same dice, which is what can say one is surely
 * better than the other.
 *
 * An option has a use in a situation when it gains surely more than nothing
 * and nothing of its kind dominates it (surely more gain for no more wait): it
 * is on the front of gain against wait, where some player wanting the most, the
 * soonest or the best value would pick it. Options are compared within their
 * kind, the things bought with the same resource: stat points (where a level's
 * point goes), skill points (ranks and alterations), gear (lines, paid in gold
 * and materials) and tiers (boss drops).
 *
 * A single rank or point is too small to tell from luck in one situation, so
 * each option is a step big enough to be measured and alike in size within its
 * kind: a few points in a stat, skill ranks up to what the dearest alteration
 * costs, a line raised to the top of its band, a piece's next tier.
 *
 * A use that rests on a few situations may be luck: an option that does nothing
 * still looks surely better than nothing in about one situation in 40. So every
 * use of an option with few uses is weighed again on fresh dice (climbs it has
 * never been played on, `checksWanted`), and an option none of whose uses hold
 * there is `unconfirmed`, not useful.
 *
 * A run can be narrowed to a few options (`only`): each is weighed beside the
 * options of its kind it could lose to, the ones ready no later, which on the
 * same dice gives the same answer as weighing everything, in far less time.
 *
 * Nothing here is pacing: how fast a climber climbs is `npm run balance`.
 */

/** Re-exported for scripts/usefulness.cjs. */
export { TOWER_ORDER };

/** What an option is bought with, and so what it is compared against. */
export type UseKind = 'points' | 'skills' | 'gear' | 'tier';
export const USE_KINDS: UseKind[] = ['points', 'skills', 'gear', 'tier'];

/** How the climber's stat points lean in a situation: as the bot played them, or half of them in one stat. */
export type Lean = 'played' | StatId;
export const LEANS: Lean[] = ['played', ...STAT_IDS];

/** The lines the suite draws. */
export const USEFUL = {
  /** Standard errors a difference must clear to be sure (one situation; the paired climbs make it steady). */
  sure: 2,
  /** An option luck cannot yet call more than nothing is played again, up to this many times its first climbs. */
  rounds: 3,
  /** An option must have been weighed in this many situations before it can be called redundant. */
  minWeighed: 4,
  /** Fewer stat points than this cannot lean (half of them in one stat means little). */
  leanMin: 8,
  /** A step of points: this share of the points the climber holds, and at least `pointMin`. */
  pointShare: 0.15,
  pointMin: 2,
  /** An option with at most this many uses, or this share of the situations it was weighed in, has each use weighed again on fresh dice. */
  thinMin: 10,
  thinShare: 0.05,
  /** The first climb of the fresh dice: far past any the suite plays otherwise. */
  fresh: 100_000,
};

/**
 * One situation: a climber at a checkpoint of a journey, leaning their points
 * one way, climbing for a goal. With `bare`, the climber's skill points are
 * unspent (every skill at rank 1, no alteration learned, the points in hand):
 * whatever the bot buys first is never weighed on its path, so this weighs
 * every skill against every other from scratch.
 */
export interface Situation {
  classId: ClassId;
  seed: number;
  towerId: string;
  floor: number;
  lean: Lean;
  goal: Goal;
  bare: boolean;
  /** The save at the checkpoint, as JSON (as a journey's `Checkpoint`). */
  save: string;
}

/** An option weighed in a situation. */
export interface OptionRow {
  /** What it is: `point:<stat>`, `skill:<id>`, `alter:<id>`, `rank:<line>`, `tier:<piece>`. */
  key: string;
  kind: UseKind;
  /** How big the step was: points, skill points (ranks, or an alteration's cost), gear ranks or tiers. */
  size: number;
  /** What it gains on the goal over the climber without it, and the standard error; also as a share of the climber. */
  gain: number;
  error: number;
  share: number;
  shareError: number;
  /** Minutes of climbing until it is paid for; worth is gain a minute of that plus a climb. */
  wait: number;
  worth: number;
  /** It gains surely more than nothing. */
  positive: boolean;
  /** The options of its kind that surely gain more for no more wait. */
  dominatedBy: string[];
  /** Why it is on the front, when it is: the best value of its kind, the biggest gain, the soonest had, or a trade between them. */
  reasons: ('value' | 'biggest' | 'soonest' | 'trade')[];
}

/** A situation weighed. */
export interface Weighing {
  classId: ClassId;
  seed: number;
  towerId: string;
  floor: number;
  lean: Lean;
  goal: Goal;
  bare: boolean;
  level: number;
  /** The climber without anything bought: the goal's figure. */
  start: number;
  climbs: number;
  /** The first climb played (0, or `USEFUL.fresh` for fresh dice), and the options asked for, if not all. */
  from: number;
  only?: string[];
  rows: OptionRow[];
  /** Options a climb here never pays for (a material that does not drop, a boss not beaten). */
  out: string[];
}

/** How to weigh a situation. */
export interface WeighOptions {
  /** The first climb's number: 0 for the suite's own dice, `USEFUL.fresh` for fresh ones. */
  from?: number;
  /**
   * Weigh only these options, each, where it gains something, beside the
   * options of its kind ready no later (the only ones that can beat it).
   * Where it gains something its row is what weighing everything gives,
   * apart from `reasons`, which are left empty (those also need the options
   * that come later); where it does not, `dominatedBy` is left empty too.
   */
  only?: string[];
}

/** A run of the suite: its weighings, the checks on fresh dice (`checksWanted`), and the options it was narrowed to. */
export interface UseRun {
  weighings: Weighing[];
  checks: Weighing[];
  only?: string[];
}

/** An option to weigh: how it changes the climber, and what that costs. */
interface Option {
  key: string;
  kind: UseKind;
  size: number;
  apply: (save: Save) => void;
  cost: Cost;
}

const char = (save: Save) => save.chars[save.classId!];
const fighting = (c: Character) => STAT_IDS.reduce((n, s) => n + (c.points[s] ?? 0), 0);

/** The climber's stat points leaned: half of the fighting points in one stat and the rest shared evenly, or as played. */
export function leanPoints(points: Record<PointId, number>, lean: Lean): Record<PointId, number> {
  if (lean === 'played') return { ...points };
  const total = STAT_IDS.reduce((n, s) => n + (points[s] ?? 0), 0);
  const out = { ...points };
  const half = Math.round(total / 2);
  const others = STAT_IDS.filter((s) => s !== lean);
  out[lean] = half;
  others.forEach((s, i) => (out[s] = Math.floor((total - half) / others.length) + (i < (total - half) % others.length ? 1 : 0)));
  return out;
}

/** Add one cost to another (materials of the same kind, band and material together, so what is held counts once). */
function addCost(a: Cost, b: Cost): Cost {
  const mats = [...a.mats];
  for (const m of b.mats) {
    const had = mats.find((x) => x.kind === m.kind && x.band === m.band && x.mat === m.mat);
    if (had) had.n += m.n;
    else mats.push({ ...m });
  }
  return { xp: a.xp + b.xp, gold: a.gold + b.gold, mats: mats.map((m) => ({ ...m })), trains: a.trains + b.trains };
}

/** Buy `ups` one after another on a copy of the save, imagined: what they cost together, and the change as a function. */
function stepOf(save: Save, ups: Upgrade[]): { cost: Cost; apply: (s: Save) => void } {
  const copy = JSON.parse(JSON.stringify(save)) as Save;
  let cost: Cost = { xp: 0, gold: 0, mats: [], trains: 0 };
  for (const up of ups) {
    cost = addCost(cost, costOf(up, char(copy)));
    imagine(copy, up);
  }
  return { cost, apply: (s) => ups.forEach((up) => imagine(s, up)) };
}

/** Everything there is to weigh for a climber and goal, each a step big enough to measure (see the comment at the top). */
export function optionsOf(save: Save, goal: Goal): Option[] {
  const c = char(save);
  const out: Option[] = [];
  const none: Cost = { xp: 0, gold: 0, mats: [], trains: 0 };

  // Points: a few more in each stat the goal can use. They come with levels, so they cost the same whatever they go in.
  const step = Math.max(USEFUL.pointMin, Math.round(fighting(c) * USEFUL.pointShare));
  for (const id of searchIds(goal)) out.push({ key: `point:${id}`, kind: 'points', size: step, cost: none, apply: (s) => (char(s).points = { ...char(s).points, [id]: (char(s).points[id] ?? 0) + step }) });

  // Skills: ranks up to what the dearest alteration costs, and each alteration not learned, if training can still reach it.
  const dearest = Math.max(1, ...CLASS_SKILLS[c.classId].flatMap((id) => alterationsOf(id).map((a) => a.cost ?? 1)));
  const trainable = skillPointsInAll(c.classId) - (c.trained ?? 0) + skillPoints(c);
  for (const id of CLASS_SKILLS[c.classId]) {
    const ranks = Math.min(dearest, SKILL_MAX_RANK - rankOf(c.skillRanks, id), trainable);
    if (ranks > 0) out.push({ key: `skill:${id}`, kind: 'skills', size: ranks, ...stepOf(save, Array.from({ length: ranks }, (): Upgrade => ({ kind: 'skill', skill: id }))) });
    for (const alt of alterationsOf(id))
      if (!c.skills.includes(alt.id) && (alt.cost ?? 0) <= trainable) out.push({ key: `alter:${alt.id}`, kind: 'skills', size: alt.cost ?? 1, ...stepOf(save, [{ kind: 'alter', skill: alt.id }]) });
  }

  // Gear: each line raised to the top of the band its next rank is in, as far as its piece's tier and the open bands allow.
  const open = bandsOpen(save);
  for (const line of GEAR_LINES[c.classId]) {
    const next = nextRank(c, line.id);
    if (!next || next.band > open || next.rank > pieceCap(c, line.piece)) continue;
    let ranks = 0;
    for (let r = next.rank; r <= pieceCap(c, line.piece) && bandOf(r) === next.band; r++) ranks++;
    out.push({ key: `rank:${line.id}`, kind: 'gear', size: ranks, ...stepOf(save, Array.from({ length: ranks }, (): Upgrade => ({ kind: 'rank', line: line.id }))) });
  }

  // Tiers: each piece's next.
  for (const piece of PIECES) {
    const tier = tierOf(c, piece) + 1;
    if (tier <= tiersOf() && tier <= open) out.push({ key: `tier:${piece}`, kind: 'tier', size: 1, ...stepOf(save, [{ kind: 'tier', piece }]) });
  }
  return out;
}

/**
 * Every situation along some journeys: each checkpoint given, in each lean the
 * climber's points allow, for each goal; and, with `bare`, each checkpoint with
 * its skill points unspent (points as played), if any were spent.
 */
export function situationsOf(
  points: { classId: ClassId; seed: number; towerId: string; floor: number; save: string }[],
  leans: Lean[] = LEANS,
  goals: Goal[] = ['depth', 'xp', 'gold'],
  bare = true,
): Situation[] {
  return points.flatMap((p) => {
    const c = char(JSON.parse(p.save) as Save);
    const can = leans.filter((l) => l === 'played' || fighting(c) >= USEFUL.leanMin);
    const out: Situation[] = can.flatMap((lean) => goals.map((goal) => ({ ...p, lean, goal, bare: false })));
    if (bare && (c.trained ?? 0) > skillPoints(c)) out.push(...goals.map((goal) => ({ ...p, lean: 'played' as Lean, goal, bare: true })));
    return out;
  });
}

/** The climber with their skill points unspent: every skill at rank 1, no alteration, the points trained in hand. */
export function unspendSkills(c: Character): void {
  c.skills = tidySkills(c.classId, []);
  c.skillRanks = {};
}

/**
 * Weigh every option in a situation (or those in `only`): the climber as they
 * are and with each option bought, `climbs` climbs each on the same dice, then
 * each option set beside the others of its kind on those dice. An option that
 * luck cannot yet call more than nothing, but might be, is played again on
 * more dice (with the climber), up to `USEFUL.rounds` times as many, so a
 * small real gain is not lost to too few climbs. Whether an option is played
 * again depends only on it and the climber, so narrowing to `only` changes no
 * row it keeps.
 */
export function weigh(s: Situation, climbs: number, { from = 0, only }: WeighOptions = {}): Weighing {
  const save = JSON.parse(s.save) as Save;
  const c = char(save);
  c.points = leanPoints(c.points, s.lean);
  if (s.bare) unspendSkills(c);
  const options = optionsOf(save, s.goal);
  const weighing = (start: number, rows: OptionRow[], out: string[]): Weighing => ({
    classId: s.classId, seed: s.seed, towerId: s.towerId, floor: s.floor, lean: s.lean, goal: s.goal, bare: s.bare, level: c.level, start, climbs, from, ...(only ? { only } : {}), rows, out,
  });
  // Narrowed to options the climber cannot buy here: nothing to play.
  if (only && !options.some((o) => only.includes(o.key))) return weighing(0, [], []);

  const play = (x: Save, at: number) => simulate(x, { towerId: s.towerId, climbs, from: from + at });
  let start = play(save, 0);
  const income = incomeOf(start);
  const perClimb = start.elapsed / start.climbs / 60;
  const have = holdings(save);

  const waits = options.map((o) => ({ o, wait: waitFor(o.cost, have, income) }));
  const asked = waits.filter((x) => !only || only.includes(x.o.key));
  const out = asked.filter((x) => x.wait === null).map((x) => x.o.key);
  const ready = asked.filter((x) => x.wait !== null);

  type Played = { o: Option; tally: Tally; wait: number; save: Save };
  const played: Played[] = [];
  const unsure = (p: Played) => {
    const g = gainOver(p.tally, start, s.goal);
    return g.gain - USEFUL.sure * g.error <= 0 && g.gain + USEFUL.sure * g.error > 0;
  };
  // Play options, then each luck cannot yet call more than nothing again on more dice. Whether one is played again
  // depends only on it and the climber, so playing them in groups gives each the tally playing all at once would.
  const playAll = (xs: typeof waits) => {
    const group = xs.map(({ o, wait }): Played => {
      const copy = JSON.parse(JSON.stringify(save)) as Save;
      o.apply(copy);
      return { o, tally: play(copy, 0), wait: wait!, save: copy };
    });
    for (let round = 1; round < USEFUL.rounds; round++) {
      const unsettled = group.filter(unsure);
      if (!unsettled.length) break;
      if (start.climbs < (round + 1) * climbs) start = merge(start, play(save, round * climbs));
      for (const p of unsettled) p.tally = merge(p.tally, play(p.save, round * climbs));
    }
    played.push(...group);
  };
  playAll(ready);
  // Narrowed: an option that gains nothing surely has no use whatever else does, so only where one asked for gains
  // something are the options of its kind ready no later played, which are all that can beat it.
  if (only) {
    const gaining = played.filter((p) => {
      const g = gainOver(p.tally, start, s.goal);
      return g.gain - USEFUL.sure * g.error > 0;
    });
    playAll(waits.filter((x) => x.wait !== null && !ready.includes(x) && gaining.some((t) => t.o.kind === x.o.kind && x.wait! <= t.wait)));
  }
  const [startFigure] = goalFigure(summarize(start), s.goal);
  const of = Math.max(1e-9, Math.abs(startFigure));

  const rows = played.map(({ o, tally, wait }): OptionRow => {
    const g = gainOver(tally, start, s.goal);
    return {
      key: o.key,
      kind: o.kind,
      size: o.size,
      gain: g.gain,
      error: g.error,
      share: g.gain / of,
      shareError: g.error / of,
      wait,
      worth: g.gain / (wait + perClimb),
      positive: g.gain - USEFUL.sure * g.error > 0,
      dominatedBy: [],
      reasons: [],
    };
  });

  // Within each kind: who surely gains more for no more wait, and why each of the rest is on the front.
  for (const kind of USE_KINDS) {
    const mine = rows.map((r, i) => ({ r, t: played[i].tally })).filter((x) => x.r.kind === kind);
    const surelyMore = (a: Tally, b: Tally) => {
      const d = gainOver(a, b, s.goal);
      return d.gain - USEFUL.sure * d.error > 0;
    };
    for (const u of mine) u.r.dominatedBy = mine.filter((v) => v !== u && v.r.wait <= u.r.wait && surelyMore(v.t, u.t)).map((v) => v.r.key);
    if (only) continue;
    const front = mine.filter((x) => x.r.positive && !x.r.dominatedBy.length);
    if (!front.length) continue;
    const bestWorth = Math.max(...front.map((x) => x.r.worth));
    const soonest = Math.min(...front.map((x) => x.r.wait));
    for (const u of front) {
      if (u.r.worth === bestWorth) u.r.reasons.push('value');
      if (!mine.some((v) => v !== u && surelyMore(v.t, u.t))) u.r.reasons.push('biggest');
      if (u.r.wait === soonest) u.r.reasons.push('soonest');
      if (!u.r.reasons.length) u.r.reasons.push('trade');
    }
  }
  // Narrowed, the options played only to judge those asked for are not reported: their own rows lack rivals.
  return weighing(startFigure, only ? rows.filter((r) => only.includes(r.key)) : rows, out);
}

/* ------------------------------------------------------------------ */
/* Over every situation                                                */
/* ------------------------------------------------------------------ */

/**
 * Whether an option has a use somewhere: `useful`, `unconfirmed` (it had a
 * use in a few situations, but none held on fresh dice: luck), `redundant`
 * (dominated wherever it does anything), `inert` (does nothing anywhere it was
 * weighed), `few` (weighed in too few situations to say) or `unseen` (never
 * weighed: always out of reach or already bought).
 */
export type UseVerdict = 'useful' | 'unconfirmed' | 'redundant' | 'inert' | 'few' | 'unseen';

/** One option of a class over every situation it was weighed in. */
export interface UseTally {
  key: string;
  kind: UseKind;
  weighed: number;
  out: number;
  /** Situations where it gained surely more than nothing, and where it had a use (on the front, and held on fresh dice where checked). */
  positive: number;
  useful: number;
  /** Uses weighed again on fresh dice, and how many of them did not hold there. */
  checked: number;
  luck: number;
  /** Situations where it was on the front for each reason. */
  value: number;
  biggest: number;
  soonest: number;
  /** Its gain as a share of the climber: the median, and the mean over every situation with its standard error. */
  median: number;
  mean: number;
  error: number;
  /** Where it had a use: the towers, leans and goals of those situations, and whether only with the skill points unspent. */
  where: { towers: string[]; leans: Lean[]; goals: Goal[]; bareOnly: boolean };
  /** What dominated it most often where it gained something, and in how many of those situations. */
  dominator: { key: string; times: number; of: number } | null;
  verdict: UseVerdict;
}

const median = (xs: number[]) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Every option a class could have been offered, by key, in the order the report lists them. */
export function everyOption(classId: ClassId): { key: string; kind: UseKind }[] {
  return [
    ...[...STAT_IDS, 'wisdom', 'luck'].map((id) => ({ key: `point:${id}`, kind: 'points' as const })),
    ...CLASS_SKILLS[classId].flatMap((id) => [{ key: `skill:${id}`, kind: 'skills' as const }, ...alterationsOf(id).map((a) => ({ key: `alter:${a.id}`, kind: 'skills' as const }))]),
    ...GEAR_LINES[classId].map((l) => ({ key: `rank:${l.id}`, kind: 'gear' as const })),
    ...PIECES.map((p) => ({ key: `tier:${p}`, kind: 'tier' as const })),
  ];
}

const sameSituation = (a: Weighing, b: Weighing) =>
  a.classId === b.classId && a.seed === b.seed && a.towerId === b.towerId && a.floor === b.floor && a.lean === b.lean && a.goal === b.goal && a.bare === b.bare;
const isUse = (r: OptionRow) => r.positive && !r.dominatedBy.length;

/** Tally a class's weighings by option and give each its verdict. A use checked on fresh dice counts only if it held there. */
export function tallyUses(classId: ClassId, run: UseRun): UseTally[] {
  const mine = run.weighings.filter((w) => w.classId === classId);
  const checks = run.checks.filter((w) => w.classId === classId);
  return everyOption(classId).filter(({ key }) => !run.only || run.only.includes(key)).map(({ key, kind }) => {
    const rows = mine.flatMap((w) => w.rows.filter((r) => r.key === key).map((r) => ({ w, r })));
    const firstUses = rows.filter(({ r }) => isUse(r));
    const checkOf = (w: Weighing) => checks.find((x) => sameSituation(x, w))?.rows.find((r) => r.key === key);
    const checked = firstUses.filter(({ w }) => checkOf(w));
    const used = firstUses.filter(({ w }) => !checkOf(w) || isUse(checkOf(w)!));
    const shares = rows.map(({ r }) => r.share);
    const mean = shares.length ? shares.reduce((a, b) => a + b, 0) / shares.length : NaN;
    const error = shares.length ? Math.sqrt(rows.reduce((a, { r }) => a + r.shareError ** 2, 0)) / shares.length : NaN;
    const beaten = new Map<string, number>();
    const gaining = rows.filter(({ r }) => r.positive);
    for (const { r } of gaining) for (const d of r.dominatedBy) beaten.set(d, (beaten.get(d) ?? 0) + 1);
    const top = [...beaten].sort((a, b) => b[1] - a[1])[0];
    const uniq = <T>(xs: T[], order: T[]) => order.filter((x) => xs.includes(x));
    const positive = rows.filter(({ r }) => r.positive).length;
    const verdict: UseVerdict = !rows.length
      ? 'unseen'
      : used.length
        ? 'useful'
        : firstUses.length
          ? 'unconfirmed'
          : rows.length < USEFUL.minWeighed
            ? 'few'
            : positive === 0 && mean - USEFUL.sure * error <= 0
              ? 'inert'
              : 'redundant';
    return {
      key,
      kind,
      weighed: rows.length,
      out: mine.filter((w) => w.out.includes(key)).length,
      positive,
      useful: used.length,
      checked: checked.length,
      luck: firstUses.length - used.length,
      value: used.filter(({ r }) => r.reasons.includes('value')).length,
      biggest: used.filter(({ r }) => r.reasons.includes('biggest')).length,
      soonest: used.filter(({ r }) => r.reasons.includes('soonest')).length,
      median: median(shares),
      mean,
      error,
      where: {
        towers: uniq(used.map(({ w }) => w.towerId), TOWER_ORDER),
        leans: uniq(used.map(({ w }) => w.lean), LEANS),
        goals: uniq(used.map(({ w }) => w.goal), ['depth', 'xp', 'gold'] as Goal[]),
        bareOnly: used.length > 0 && used.every(({ w }) => w.bare),
      },
      dominator: top ? { key: top[0], times: top[1], of: gaining.length } : null,
      verdict,
    };
  });
}

/** Whether an option's uses are few enough that each should be weighed again on fresh dice before it counts. */
export function isThin(t: Pick<UseTally, 'useful' | 'weighed'>): boolean {
  return t.useful > 0 && t.useful <= Math.max(USEFUL.thinMin, USEFUL.thinShare * t.weighed);
}

/**
 * The situations to weigh again on fresh dice: every use of every option whose
 * uses are thin (`isThin`), by the weighing's place in `weighings` and with the
 * options to weigh there (as `only`, with `from: USEFUL.fresh`).
 */
export function checksWanted(run: Pick<UseRun, 'weighings' | 'only'>): { at: number; only: string[] }[] {
  const wanted = new Map<number, string[]>();
  for (const classId of [...new Set(run.weighings.map((w) => w.classId))])
    for (const t of tallyUses(classId, { weighings: run.weighings, checks: [], only: run.only }))
      if (isThin(t))
        run.weighings.forEach((w, at) => {
          if (w.classId === classId && w.rows.some((r) => r.key === t.key && isUse(r))) wanted.set(at, [...(wanted.get(at) ?? []), t.key]);
        });
  return [...wanted].sort((a, b) => a[0] - b[0]).map(([at, only]) => ({ at, only }));
}

/* ------------------------------------------------------------------ */
/* In words                                                            */
/* ------------------------------------------------------------------ */

/** An option by its key, in words: "3 points in power", "Shield Bash ranks", "Unbroken (alters Second Wind)", "Edge (sword)". */
export function optionName(classId: ClassId, key: string): string {
  const [kind, id] = key.split(':');
  if (kind === 'point') return `Points in ${id}`;
  if (kind === 'skill') return `${SKILLS[id]?.name ?? id} ranks`;
  if (kind === 'alter') return `${SKILLS[id]?.name ?? id}${SKILLS[id]?.alters ? ` (alters ${SKILLS[SKILLS[id].alters!]?.name})` : ''}`;
  if (kind === 'rank') {
    const line = lineOf(classId, id);
    return line ? `${line.name} (${CLASSES[classId].pieces[line.piece].short})` : id;
  }
  return `${CLASSES[classId].pieces[id as (typeof PIECES)[number]]?.short ?? id}, next tier`;
}

const LEAN_NAME: Record<Lean, string> = { played: 'as played', health: 'health lean', armor: 'armor lean', power: 'power lean', speed: 'speed lean' };
const GOAL_NAME: Record<Goal, string> = { depth: 'depth', xp: 'XP', gold: 'gold' };
const KIND_NAME: Record<UseKind, string> = { points: 'Points', skills: 'Skills', gear: 'Gear', tier: 'Tiers' };
const pct = (x: number, digits = 1) => (Number.isNaN(x) ? '-' : `${x >= 0 ? '+' : ''}${(x * 100).toFixed(digits)}%`);

/** What is wrong, as a line each: the options a class has no use for. */
export function usefulnessFindings(run: UseRun): { classId: ClassId; key: string; verdict: UseVerdict; text: string }[] {
  const out: { classId: ClassId; key: string; verdict: UseVerdict; text: string }[] = [];
  for (const classId of [...new Set(run.weighings.map((w) => w.classId))]) {
    for (const t of tallyUses(classId, run)) {
      const name = `${CLASSES[classId].name}: ${optionName(classId, t.key)}`;
      if (t.verdict === 'inert')
        out.push({ classId, key: t.key, verdict: t.verdict, text: `${name} does nothing measurable in any of ${t.weighed} situations (gain ${pct(t.mean)} ± ${(t.error * 100).toFixed(1)}% of the climber on average).` });
      else if (t.verdict === 'redundant') {
        const by = t.dominator ? `; ${optionName(classId, t.dominator.key)} beat it for no more wait in ${t.dominator.times} of the ${t.dominator.of} where it gained something` : '';
        out.push({ classId, key: t.key, verdict: t.verdict, text: `${name} is never the right buy in any of ${t.weighed} situations: it gained something in ${t.positive}, and in each something of its kind gained surely more for no more wait${by}.` });
      } else if (t.verdict === 'unconfirmed')
        out.push({ classId, key: t.key, verdict: t.verdict, text: `${name} looked like the right buy in ${t.luck} of ${t.weighed} situations, but none of them held on fresh dice: luck, most likely (gain ${pct(t.median)} median).` });
    }
  }
  return out;
}

function table(head: string[], rows: (string | number)[][]): string {
  return [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
}

/** The report: what has no use, then every option of every class with where it has one. */
export function usefulnessReport(run: UseRun): string {
  const { weighings, checks, only } = run;
  const findings = usefulnessFindings(run);
  const classes = [...new Set(weighings.map((w) => w.classId))];
  const out: string[] = ['# Usefulness report', ''];
  const seeds = [...new Set(weighings.map((w) => w.seed))];
  const offered = weighings.filter((w) => w.rows.length || w.out.length).length;
  out.push(
    `${offered} situations: the bot's climber at checkpoints of ${seeds.length} journey${seeds.length > 1 ? 's' : ''} a class, leaning their points different ways, climbing for different goals, and with their skill points unspent. An option has a use in a situation when it gains surely more than nothing and nothing of its kind gains surely more for no more wait.`,
    '',
    `Every use of an option with few uses (at most ${USEFUL.thinMin}, or ${USEFUL.thinShare * 100}% of the situations it was weighed in) was weighed again on fresh dice${checks.length ? ` (${checks.length} situations)` : ' (none were run)'}, and counts only if it held there.`,
    '',
    ...(only
      ? [`Narrowed to ${only.join(', ')}: each weighed beside the options of its kind ready no later, the only ones that can beat it, so the verdicts are those of a full run; why each use is on the front is not worked out.`, '']
      : []),
    `## Findings: ${findings.length} with no use`,
    '',
    ...(findings.length ? findings.map((f) => `- **${f.verdict}** ${f.text}`) : ['Everything has a use somewhere.']),
    '',
  );
  for (const classId of classes) {
    const tallies = tallyUses(classId, run);
    out.push(
      `## ${CLASSES[classId].name}`,
      '',
      'Weighed: situations it could be bought in (and, in brackets, ones where a climb never pays for it). Use: situations where it is on the front (and, in brackets, uses that did not hold on fresh dice), and why: best value of its kind, biggest gain, soonest had, or a trade between them. Gain: a share of the climber, median and mean ± error over every situation.',
      '',
      table(
        ['Kind', 'Option', 'Weighed', 'Gains', 'Use', 'Value / biggest / soonest', 'Gain', 'Where it has a use', 'Verdict'],
        tallies.map((t) => [
          KIND_NAME[t.kind],
          optionName(classId, t.key),
          `${t.weighed}${t.out ? ` (+${t.out})` : ''}`,
          t.positive,
          `${t.useful}${t.luck ? ` (−${t.luck})` : ''}`,
          `${t.value} / ${t.biggest} / ${t.soonest}`,
          t.weighed ? `${pct(t.median)}, ${pct(t.mean)} ± ${(t.error * 100).toFixed(1)}%` : '-',
          t.useful
            ? `${t.where.towers.map((id) => TOWERS[id].numeral).join(' ')}; ${t.where.leans.map((l) => LEAN_NAME[l]).join(', ')}; ${t.where.goals.map((g) => GOAL_NAME[g]).join(', ')}${t.where.bareOnly ? '; only with skill points unspent' : ''}`
            : t.dominator
              ? `beaten by ${optionName(classId, t.dominator.key)} (${t.dominator.times}/${t.dominator.of})`
              : '-',
          t.verdict,
        ]),
      ),
      '',
    );
  }
  return out.join('\n');
}

/** How the verdicts moved since an earlier run, option by option (those the later run weighed). */
export function compareUses(before: UseRun, after: UseRun): string {
  const out: string[] = ['## Against the earlier run', ''];
  const rows: (string | number)[][] = [];
  for (const classId of [...new Set(after.weighings.map((w) => w.classId))]) {
    const was = new Map(tallyUses(classId, before).map((t) => [t.key, t]));
    for (const t of tallyUses(classId, after)) {
      const o = was.get(t.key);
      if (!o || (o.verdict === t.verdict && o.useful === t.useful)) continue;
      rows.push([CLASSES[classId].name, optionName(classId, t.key), `${o.verdict} → ${t.verdict}`, `${o.useful}/${o.weighed} → ${t.useful}/${t.weighed}`, `${pct(o.median)} → ${pct(t.median)}`]);
    }
  }
  if (!rows.length) out.push('- Every option has the same verdict and the same number of uses as before.');
  else out.push(table(['Class', 'Option', 'Verdict', 'Use (of weighed)', 'Median gain'], rows));
  return out.join('\n');
}

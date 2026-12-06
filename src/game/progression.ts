import { autoplay, botGaps } from './bot';
import { CLASSES, CLASS_IDS, SKILLS, SKILL_ROWS, TOWERS, TOWER_ORDER } from './data';
import { simulate, summarize } from './forecast';
import { canUse, chooseClass, enterTower, hero, heroStats, itemRank, newGame } from './sim';
import type { Build, ClassId, Game, Rarity, Save, StatId } from './types';
import { RARITIES, STAT_IDS } from './types';

/**
 * Progression checks: does every class climb every tower at a sensible pace,
 * and does every class's build choice still matter as it grows?
 *
 * Two measurements, both played by the balance bot (`bot.ts`):
 *
 * - Journeys. A fresh climber of each class plays every tower in
 *   `TOWER_ORDER`, one after another, on many seeds. Each tower gives a curve:
 *   the run, minute and level at which every floor was first reached.
 * - Split sweeps. At checkpoints along a journey (two thirds of the way up a
 *   tower and its top floor), the climber's points are spread in every split
 *   in quarters and each split is forecast. This is how stat changes are
 *   judged (CLAUDE.md, "Stats").
 * - Skill-row sweeps. At the same checkpoints, the other skill of every row of
 *   the tree the bot has chosen in is tried in place of its choice. Judged by
 *   depth and by XP per minute together, since depth alone undervalues offense
 *   (faster kills level faster).
 *
 * `progressionChecks` turns both into findings against `RULES`. Everything
 * here is plain data and DOM-free, so the test, the CLI
 * (`scripts/balance.mjs`) and its workers all share it. Classes and towers
 * come from the data, so a new one is covered without touching this file.
 */

/** Re-exported for `scripts/balance.mjs`, which reads it from this module. */
export { CLASS_IDS };

/** Game time a tower may take before a journey gives up on it. */
export const TOWER_BUDGET_HOURS = 12;

/** The fastest game speed a player can pick (the 1x/2x/4x buttons): real time is game time over this. */
export const TOP_SPEED = 4;

/** Seed of the nth journey. The first matches the pacing test's seed. */
export function journeySeed(n: number): number {
  return (n + 1) * 7919;
}

/**
 * The lines the checks hold the curves to. Shapes and ratios, not absolute
 * minutes: those are pinned per tower in `balance.test.ts`.
 */
export const RULES = {
  /** No floor (the boss included) may take this share of a tower's climb on a typical seed... */
  wallShare: 0.4,
  /** ...and on most seeds it should not either. More seeds over the line than this share is a warning. */
  wallSeeds: 0.25,
  /** The slowest class's typical clear may take this many times the fastest's before it fails... */
  parityFail: 1.5,
  /** ...and this many times before it is worth a look. */
  parityWarn: 1.25,
  /** Luck between seeds: the slow tenth of clears against the fast tenth. */
  spread: 2,
  /** The first tower's first climbs should still be learning: a typical climber needs at least this many to reach its middle floor. */
  earlyRuns: 4,
  /** A tower after the first should start quickly: a typical first climb gets at least this many floors up. */
  handoffFloor: 3,
  /** Fewer points than this cannot be split in quarters in any way that means something, so the split rules skip such checkpoints. */
  splitMinPoints: 8,
  /** A build choice "matters" when the best split beats the even one by at least this many rooms. */
  choiceRooms: 1,
  /** Depth (rooms) a split or skill must lead by to count as better, rather than luck between forecasts. */
  noise: 0.3,
  /** The same for XP per minute, as a share. */
  xpNoise: 0.03,
  /**
   * Pacing. On a typical seed, the longest stretch of a tower with nothing new for the player
   * (no new floor, level, gear change, or new or better item they can use) may last this many
   * game minutes, and the longest without a new floor this many...
   */
  quietMinutes: 15,
  dryMinutes: 60,
  /** ...and every tower should take at least this many times as long as the one before it. */
  towerGrowth: 1.1,
  /**
   * How long each tower should take the bot, in game hours at 1x, in `TOWER_ORDER`: the first
   * within a few hours, all five over a few days of play that is not all active. Players are
   * slower than the bot, which knows what it wants, so these are for an efficient player.
   * Towers past the end of the list are held to the growth rule only.
   */
  towerHours: [
    [1.5, 3],
    [2, 4.5],
    [3, 7],
    [4.5, 10],
    [6, 14],
  ] as [number, number][],
  /** Gold should have a use: over a whole journey, at least this share of the gold earned gets spent. */
  goldUse: 0.25,
  /**
   * No one system carries a tower: of what a tower's levels and gear add together (forecast depth
   * at its top against the climber as it entered), neither may account for more than this share.
   */
  powerShareMax: 0.65,
  /**
   * Luck helps but is never needed: a climber who never keeps anything above `rareCap` must
   * clear every tower on every seed, in at most this many times the typical time.
   */
  rareCap: 'rare' as Rarity,
  rareSlack: 1.5,
  /**
   * What one skill swap at one checkpoint must gain, in rooms and XP per minute, to count as
   * better than the bot's skills. Replayed on other dice, a swap's figures move by about 0.2
   * rooms and 2% (up to 0.8 and 10%), so a single checkpoint needs a clear margin. "Never
   * worth a slot" asks less of each checkpoint (`noise`, `xpNoise`) but needs all of them.
   */
  swapRooms: 0.5,
  swapXp: 0.06,
};

/* ------------------------------------------------------------------ */
/* Journeys                                                            */
/* ------------------------------------------------------------------ */

export interface FloorMark {
  run: number;
  minutes: number;
  level: number;
}

export interface TowerLeg {
  towerId: string;
  cleared: boolean;
  minutes: number;
  runs: number;
  /** Level and stats when the leg ended. */
  level: number;
  stats: Record<StatId, number>;
  /** When each floor was first reached. */
  reached: Record<number, FloorMark>;
  /** Share of the leg's minutes spent between first reaching each floor and the next one (or the clear). Index 0 is floor 1. */
  steps: number[];
  /** Level when the leg began. */
  levelStart: number;
  /** Longest stretch, in game minutes, with nothing new for the player, and with no new floor. */
  quiet: number;
  dry: number;
  /** Gold held when the leg began and ended, and what was earned and spent along the way. */
  gold: { start: number; earned: number; spent: number; end: number };
}

/** The longest gap between moments, counting from 0 and up to `end`. */
function longestGap(moments: number[], end: number): number {
  let last = 0;
  let gap = 0;
  for (const m of [...moments].sort((a, b) => a - b).concat(end)) {
    gap = Math.max(gap, m - last);
    last = Math.max(last, m);
  }
  return gap;
}

/** The save at a point along a journey, kept as JSON so it travels to a worker as it is. */
export interface Checkpoint {
  classId: ClassId;
  seed: number;
  towerId: string;
  floor: number;
  save: string;
}

export interface Journey {
  classId: ClassId;
  seed: number;
  /** One per tower played, in order. A journey stops at the first tower it cannot clear. */
  legs: TowerLeg[];
  checkpoints: Checkpoint[];
  /** The save as each tower began (floor 0). */
  entries: Checkpoint[];
  /** Set when the journey never kept anything rarer than this. */
  capped?: Rarity;
}

/** Bring every item the game holds down to `cap` at most: a climber who never got luckier than that. */
function capRarity(g: Game, cap: Rarity) {
  const top = RARITIES.indexOf(cap);
  const clamp = (item: { rarity: Rarity }) => {
    if (RARITIES.indexOf(item.rarity) > top) item.rarity = cap;
  };
  g.save.collection.forEach(clamp);
  for (const c of Object.values(g.save.chars)) for (const item of Object.values(c.equipment)) if (item) clamp(item);
}

/** The floors a split sweep looks at in a tower: two thirds of the way up, and the top. */
export function checkpointFloors(towerId: string): number[] {
  const floors = TOWERS[towerId].floors.length;
  return [Math.ceil((floors * 2) / 3), floors];
}

function steps(reached: Record<number, FloorMark>, floors: number, total: number): number[] {
  const out: number[] = [];
  for (let f = 1; f <= floors; f++) {
    const from = reached[f]?.minutes ?? total;
    const to = f === floors ? total : (reached[f + 1]?.minutes ?? total);
    out.push(total > 0 ? (to - from) / total : 0);
  }
  return out;
}

/** A fresh climber of one class plays every tower in order. */
export function playJourney(classId: ClassId, seed: number, towers: string[] = TOWER_ORDER, options: { rarityCap?: Rarity } = {}): Journey {
  const g = newGame(seed);
  chooseClass(g, classId);
  enterTower(g);
  const cap = options.rarityCap;
  const journey: Journey = { classId, seed, legs: [], checkpoints: [], entries: [], ...(cap ? { capped: cap } : {}) };
  // What the player can see change: their level, what they wear, and the best item of each kind they can use.
  const worn = () => JSON.stringify(hero(g).equipment);
  const owned = () => Object.fromEntries(g.save.collection.filter((i) => canUse(i, classId)).map((i) => [i.base, itemRank(i)]));
  for (const towerId of towers) {
    const marks = checkpointFloors(towerId);
    const news: number[] = [];
    const levelStart = hero(g).level;
    const gold = { start: g.save.gold, earned: 0, spent: 0, end: 0 };
    let level = levelStart;
    let kit = owned();
    let wearing = worn();
    let goldIn = 0;
    journey.entries.push({ classId, seed, towerId, floor: 0, save: JSON.stringify(g.save) });
    const r = autoplay(
      g,
      TOWER_BUDGET_HOURS * 3600,
      towerId,
      (floor, at) => {
        if (cap) capRarity(at, cap);
        if (marks.includes(floor)) journey.checkpoints.push({ classId, seed, towerId, floor, save: JSON.stringify(at.save) });
      },
      (at, seconds, moment) => {
        const minute = seconds / 60;
        // Finds rarer than the cap are brought down before the climber gets any use of them at the gate.
        if (cap) capRarity(at, cap);
        if (moment === 'arrive') {
          goldIn = at.save.gold;
          const now = owned();
          if (hero(at).level > level || Object.entries(now).some(([k, rank]) => kit[k] === undefined || rank > kit[k])) news.push(minute);
          level = hero(at).level;
          kit = now;
        } else {
          gold.spent += Math.max(0, goldIn - at.save.gold);
          kit = owned();
          if (worn() !== wearing) news.push(minute);
          wearing = worn();
        }
      },
    );
    const s = heroStats(hero(g));
    const minutes = r.seconds / 60;
    const floorsAt = Object.entries(r.reached).filter(([f]) => +f > 1).map(([, m]) => m.minutes);
    gold.end = g.save.gold;
    gold.earned = gold.end - gold.start + gold.spent;
    journey.legs.push({
      towerId,
      cleared: r.cleared,
      minutes,
      runs: r.runs,
      level: r.level,
      stats: { health: s.maxHp, armor: s.armor, power: s.power, speed: s.speed },
      reached: r.reached,
      steps: steps(r.reached, TOWERS[towerId].floors.length, minutes),
      levelStart,
      quiet: longestGap([...news, ...floorsAt], minutes),
      dry: longestGap(floorsAt, minutes),
      gold,
    });
    if (!r.cleared) break;
  }
  return journey;
}

/* ------------------------------------------------------------------ */
/* Split sweeps                                                        */
/* ------------------------------------------------------------------ */

/** Quarters of the points for health, armor, power and speed, summing to 4. */
export type Split = [number, number, number, number];

export function splitName(split: Split): string {
  return split.join('');
}

/** Every way to share the points out in quarters: 35 splits, 4000 to 0004. */
export function quarterSplits(): Split[] {
  const out: Split[] = [];
  for (let h = 4; h >= 0; h--) for (let a = 4 - h; a >= 0; a--) for (let p = 4 - h - a; p >= 0; p--) out.push([h, a, p, 4 - h - a - p]);
  return out;
}

/** The splits that put everything in one stat. */
export function dumpSplits(): Split[] {
  return STAT_IDS.map((_, i) => STAT_IDS.map((__, j) => (i === j ? 4 : 0)) as Split);
}

/** Points for a split of `total`, rounded so they add up to `total` exactly. */
export function splitPoints(total: number, split: Split): Record<StatId, number> {
  const exact = split.map((q) => (total * q) / 4);
  const whole = exact.map(Math.floor);
  let left = total - whole.reduce((a, b) => a + b, 0);
  // Hand what rounding left over to the biggest remainders, first stat first on a tie.
  const order = exact.map((x, i) => [x - whole[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) if (left-- > 0) whole[i]++;
  return { health: whole[0], armor: whole[1], power: whole[2], speed: whole[3] };
}

/** The split in quarters nearest to a set of points. */
export function nearestSplit(points: Record<StatId, number>): Split {
  const total = STAT_IDS.reduce((n, s) => n + points[s], 0);
  if (total === 0) return [1, 1, 1, 1];
  let best: Split = [1, 1, 1, 1];
  let gap = Infinity;
  for (const split of quarterSplits()) {
    const d = STAT_IDS.reduce((n, s, i) => n + Math.abs(points[s] / total - split[i] / 4), 0);
    if (d < gap - 1e-9) [best, gap] = [split, d];
  }
  return best;
}

export interface SplitResult {
  split: string;
  /** Average forecast depth in rooms, and its standard error. */
  depth: number;
  error: number;
  clears: number;
}

export interface Sweep {
  classId: ClassId;
  seed: number;
  towerId: string;
  floor: number;
  level: number;
  climbs: number;
  /** Rooms in the tower. */
  rooms: number;
  /** The bot's own points, forecast the same way, and the quarter split nearest to them. */
  bot: SplitResult & { points: Record<StatId, number>; nearest: string };
  rows: SplitResult[];
}

function forecastPoints(save: Save, towerId: string, points: Record<StatId, number>, climbs: number) {
  const c = save.chars[save.classId!];
  const build: Build = { points, skills: c.skills, equipment: c.equipment };
  // Every split plays the same dice (forecast climbs are seeded by index), so the differences are mostly the build's.
  return summarize(simulate(save, { towerId, climbs, build }));
}

/** Forecast every split (or the ones given) of the climber's points at a checkpoint. */
export function sweepSplits(cp: Checkpoint, climbs: number, splits: Split[] = quarterSplits()): Sweep {
  const save = JSON.parse(cp.save) as Save;
  const c = save.chars[save.classId!];
  // The points the climber climbs with. Levels gained during the climb are only spent at the
  // gate, and a forecast starts from the gate without spending them, so they are left out of
  // every split just as they are from the bot's own.
  const total = STAT_IDS.reduce((n, s) => n + c.points[s], 0);
  const row = (split: string, points: Record<StatId, number>): SplitResult => {
    const f = forecastPoints(save, cp.towerId, points, climbs);
    return { split, depth: f.depth, error: f.depthError, clears: f.clears };
  };
  // Under the Weighing, rounding an even split would make a stat or two heaviest and dock the
  // rest, so there the even split leaves the one to three spare points unspent and stays even.
  const weighing = TOWERS[cp.towerId].rule === 'weighing';
  const pointsFor = (s: Split) => (weighing && s.every((q) => q === s[0]) ? splitPoints(total - (total % 4), s) : splitPoints(total, s));
  const rows = splits.map((s) => row(splitName(s), pointsFor(s)));
  const own = { ...c.points };
  return {
    classId: cp.classId,
    seed: cp.seed,
    towerId: cp.towerId,
    floor: cp.floor,
    level: c.level,
    climbs,
    rooms: TOWERS[cp.towerId].floors.reduce((n, f) => n + f.rooms.length, 0),
    bot: { ...row('bot', own), points: own, nearest: splitName(nearestSplit(own)) },
    rows,
  };
}

/* ------------------------------------------------------------------ */
/* Skill sweeps                                                        */
/* ------------------------------------------------------------------ */

export interface SkillResult {
  /** Average forecast depth in rooms, and XP earned per minute of play. */
  depth: number;
  xpPerMinute: number;
}

export interface SkillSwap extends SkillResult {
  /** The skill tried, and the bot's choice in its row that it replaced. */
  skill: string;
  out: string;
}

export interface SkillSweep {
  classId: ClassId;
  seed: number;
  towerId: string;
  floor: number;
  level: number;
  climbs: number;
  /** The bot's skills at the checkpoint, and how they forecast. */
  skills: string[];
  base: SkillResult & { error: number; xpError: number };
  /** For every open row of two, its other skill in place of the bot's choice. */
  swaps: SkillSwap[];
}

/** The skills in the rows of a class's tree that are open at a level. */
export function skillCandidates(classId: ClassId, level: number): string[] {
  return SKILL_ROWS[classId].filter((r) => level >= r.level).flatMap((r) => r.skills);
}

/**
 * Forecast the other choice in every row of the tree the climber has chosen in.
 * The tree binds a choice until a paid reset, so the question each row asks is
 * whether its other skill would have done better, all else kept.
 */
export function sweepSkills(cp: Checkpoint, climbs: number): SkillSweep {
  const save = JSON.parse(cp.save) as Save;
  const c = save.chars[save.classId!];
  const result = (skills: string[]) => {
    const f = summarize(simulate(save, { towerId: cp.towerId, climbs, build: { points: c.points, skills, equipment: c.equipment } }));
    return { depth: f.depth, xpPerMinute: f.xpPerMinute, error: f.depthError, xpError: f.xpError };
  };
  const swaps: SkillSwap[] = [];
  for (const row of SKILL_ROWS[cp.classId]) {
    if (row.skills.length < 2 || c.level < row.level) continue;
    const out = row.skills.find((id) => c.skills.includes(id));
    if (!out) continue;
    for (const skill of row.skills.filter((id) => id !== out)) {
      const { depth, xpPerMinute } = result(c.skills.map((s) => (s === out ? skill : s)));
      swaps.push({ skill, out, depth, xpPerMinute });
    }
  }
  return { classId: cp.classId, seed: cp.seed, towerId: cp.towerId, floor: cp.floor, level: c.level, climbs, skills: [...c.skills], base: result(c.skills), swaps };
}

/** How a swap compares with the bot's skills: depth in rooms, XP per minute as a share. */
export function swapGain(sw: SkillSweep, swap: SkillResult): { depth: number; xp: number } {
  return { depth: swap.depth - sw.base.depth, xp: sw.base.xpPerMinute > 0 ? swap.xpPerMinute / sw.base.xpPerMinute - 1 : 0 };
}

/** A skill's best showing at a checkpoint: the swap that does most for depth and XP together. */
export function bestSwap(sw: SkillSweep, skill: string): SkillSwap | null {
  const score = (s: SkillSwap) => {
    const g = swapGain(sw, s);
    return g.depth / RULES.noise + g.xp / RULES.xpNoise;
  };
  return sw.swaps.filter((s) => s.skill === skill).reduce<SkillSwap | null>((a, b) => (!a || score(b) > score(a) ? b : a), null);
}

/* ------------------------------------------------------------------ */
/* Where the power comes from                                          */
/* ------------------------------------------------------------------ */

export interface PowerSweep {
  classId: ClassId;
  seed: number;
  towerId: string;
  /** Forecast depth at the tower's top floor as the climber stands there, then with what they had entering the tower put back: levels (points, level and skills), gear, or both. */
  now: number;
  noLevels: number;
  noGear: number;
  neither: number;
}

/**
 * How much of a tower's progress came from the levels gained in it and how much
 * from the gear: forecast the climber at the tower's top with each put back to
 * how it was when they entered.
 */
export function sweepPower(entry: Checkpoint, top: Checkpoint, climbs: number): PowerSweep {
  const before = (JSON.parse(entry.save) as Save).chars[entry.classId];
  const depth = (levels: boolean, gear: boolean) => {
    const save = JSON.parse(top.save) as Save;
    const c = save.chars[top.classId];
    if (levels) Object.assign(c, { level: before.level, xp: before.xp, points: { ...before.points }, skills: [...before.skills] });
    if (gear) c.equipment = JSON.parse(JSON.stringify(before.equipment));
    return summarize(simulate(save, { towerId: top.towerId, climbs })).depth;
  };
  return { classId: top.classId, seed: top.seed, towerId: top.towerId, now: depth(false, false), noLevels: depth(true, false), noGear: depth(false, true), neither: depth(true, true) };
}

/** The shares of a tower's progress that its levels and its gear account for. */
export function powerShares(p: PowerSweep): { levels: number; gear: number } {
  const gained = p.now - p.neither;
  if (gained <= 0) return { levels: NaN, gear: NaN };
  return { levels: (p.now - p.noLevels) / gained, gear: (p.now - p.noGear) / gained };
}

/* ------------------------------------------------------------------ */
/* Summaries                                                           */
/* ------------------------------------------------------------------ */

/** The q-quantile of some numbers (0.5 is the median), by linear interpolation. */
export function quantile(values: number[], q: number): number {
  if (!values.length) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const at = (sorted.length - 1) * q;
  const lo = Math.floor(at);
  const hi = Math.ceil(at);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (at - lo);
}

const median = (values: number[]) => quantile(values, 0.5);

export interface FloorSummary {
  floor: number;
  /** Medians over the seeds that reached the floor. */
  run: number;
  minutes: number;
  level: number;
  /** Share of the climb spent on this floor: median and worst seed. */
  share: number;
  worstShare: number;
}

export interface LegSummary {
  classId: ClassId;
  towerId: string;
  seeds: number;
  /** Seeds that got this far (cleared every tower before this one). */
  played: number;
  cleared: number;
  minutes: { p10: number; median: number; p90: number };
  runs: number;
  level: number;
  stats: Record<StatId, number>;
  /** Highest floor the first climb reached, median over seeds. */
  firstClimb: number;
  /** The floor that takes the biggest share of the climb on each seed. */
  walls: { seed: number; floor: number; share: number }[];
  /** Levels gained in the tower, median. */
  levelsGained: number;
  /** Longest stretch with nothing new, and with no new floor, in game minutes: median and worst seed. */
  quiet: { median: number; worst: number };
  dry: { median: number; worst: number };
  /** Gold earned and spent in the tower, and held at its end: medians. */
  gold: { earned: number; spent: number; held: number };
  floors: FloorSummary[];
}

export function summarizeLegs(journeys: Journey[]): LegSummary[] {
  const out: LegSummary[] = [];
  const classes = [...new Set(journeys.map((j) => j.classId))];
  for (const classId of classes) {
    const mine = journeys.filter((j) => j.classId === classId);
    for (const towerId of TOWER_ORDER) {
      const legs = mine.flatMap((j) => j.legs.filter((l) => l.towerId === towerId).map((l) => ({ seed: j.seed, leg: l })));
      if (!legs.length) continue;
      const floors = TOWERS[towerId].floors.length;
      const cleared = legs.filter((l) => l.leg.cleared);
      const done = cleared.length ? cleared : legs;
      const minutes = done.map((l) => l.leg.minutes);
      out.push({
        classId,
        towerId,
        seeds: mine.length,
        played: legs.length,
        cleared: cleared.length,
        minutes: { p10: quantile(minutes, 0.1), median: median(minutes), p90: quantile(minutes, 0.9) },
        runs: median(done.map((l) => l.leg.runs)),
        level: median(done.map((l) => l.leg.level)),
        stats: Object.fromEntries(STAT_IDS.map((s) => [s, median(done.map((l) => l.leg.stats[s]))])) as Record<StatId, number>,
        levelsGained: median(done.map((l) => l.leg.level - l.leg.levelStart)),
        quiet: { median: median(done.map((l) => l.leg.quiet)), worst: Math.max(...done.map((l) => l.leg.quiet)) },
        dry: { median: median(done.map((l) => l.leg.dry)), worst: Math.max(...done.map((l) => l.leg.dry)) },
        gold: { earned: median(done.map((l) => l.leg.gold.earned)), spent: median(done.map((l) => l.leg.gold.spent)), held: median(done.map((l) => l.leg.gold.end)) },
        firstClimb: median(legs.map(({ leg }) => Math.max(...Object.entries(leg.reached).filter(([, m]) => m.run <= 1).map(([f]) => +f), 0))),
        walls: cleared.map(({ seed, leg }) => {
          const share = Math.max(...leg.steps);
          return { seed, floor: leg.steps.indexOf(share) + 1, share };
        }),
        floors: Array.from({ length: floors }, (_, i) => {
          const f = i + 1;
          const marks = legs.map((l) => l.leg.reached[f]).filter((m): m is FloorMark => !!m);
          const shares = cleared.map((l) => l.leg.steps[i]);
          return {
            floor: f,
            run: median(marks.map((m) => m.run)),
            minutes: median(marks.map((m) => m.minutes)),
            level: median(marks.map((m) => m.level)),
            share: median(shares),
            worstShare: shares.length ? Math.max(...shares) : NaN,
          };
        }),
      });
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Checks                                                              */
/* ------------------------------------------------------------------ */

export interface Finding {
  /** A fail breaks a rule outright; a warn is worth a look; info is context. */
  level: 'fail' | 'warn' | 'info';
  topic: 'bot' | 'clear' | 'wall' | 'parity' | 'luck' | 'rarity' | 'pace' | 'gold' | 'power' | 'build' | 'skill';
  classId?: ClassId;
  towerId?: string;
  text: string;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const towerName = (id: string) => TOWERS[id].name;
const className = (id: ClassId) => CLASSES[id].name;

/** Rule by rule, what is wrong with the curves and the sweeps. */
/** Measurements beyond the journeys and sweeps: where the power comes from, and journeys with no luck. */
export interface Extras {
  power?: PowerSweep[];
  capped?: Journey[];
}

export function progressionChecks(journeys: Journey[], sweeps: Sweep[] = [], classIds: ClassId[] = CLASS_IDS, skillSweeps: SkillSweep[] = [], extras: Extras = {}): Finding[] {
  const found: Finding[] = [];
  const add = (f: Finding) => found.push(f);

  for (const classId of classIds) {
    const gaps = botGaps(classId);
    if (gaps.length) add({ level: 'fail', topic: 'bot', classId, text: `The balance bot cannot play the ${className(classId)} properly: ${gaps.join('; ')}.` });
    if (!journeys.some((j) => j.classId === classId)) add({ level: 'fail', topic: 'bot', classId, text: `No journeys were played for the ${className(classId)}.` });
  }

  const legs = summarizeLegs(journeys);
  for (const leg of legs) {
    const who = `${className(leg.classId)}, ${towerName(leg.towerId)}`;
    const base = { classId: leg.classId, towerId: leg.towerId };
    // Every seed must get through: a tower one seed cannot clear in its budget is a wall for some player.
    if (leg.cleared < leg.played)
      add({ ...base, level: 'fail', topic: 'clear', text: `${who}: ${leg.played - leg.cleared} of ${leg.played} seeds did not clear in ${TOWER_BUDGET_HOURS}h of play.` });
    if (leg.played < leg.seeds) add({ ...base, level: 'fail', topic: 'clear', text: `${who}: ${leg.seeds - leg.played} of ${leg.seeds} seeds never got here.` });

    // Walls: a typical seed spending too much of a tower on one floor fails; too many unlucky seeds warn.
    if (leg.walls.length) {
      const typical = median(leg.walls.map((w) => w.share));
      const over = leg.walls.filter((w) => w.share >= RULES.wallShare);
      const floorsOver = [...new Set(over.map((w) => w.floor))].sort((a, b) => a - b);
      if (typical >= RULES.wallShare) add({ ...base, level: 'fail', topic: 'wall', text: `${who}: on a typical seed one floor takes ${pct(typical)} of the climb (line: ${pct(RULES.wallShare)}). Floors: ${floorsOver.join(', ')}.` });
      else if (over.length / leg.walls.length > RULES.wallSeeds)
        add({ ...base, level: 'warn', topic: 'wall', text: `${who}: ${over.length} of ${leg.walls.length} seeds spend ${pct(RULES.wallShare)}+ of the climb on one floor (floor ${floorsOver.join(', ')}; worst ${pct(Math.max(...over.map((w) => w.share)))}).` });
    }

    // Luck: the same build should not finish a tower in wildly different times.
    if (leg.cleared >= 4 && leg.minutes.p90 / leg.minutes.p10 > RULES.spread)
      add({ ...base, level: 'warn', topic: 'luck', text: `${who}: the slow tenth of seeds takes ${(leg.minutes.p90 / leg.minutes.p10).toFixed(1)}x as long as the fast tenth (${leg.minutes.p10.toFixed(0)} to ${leg.minutes.p90.toFixed(0)} min; line ${RULES.spread}x).` });

    // Pace: the first tower should not be rushed, later towers should not start at a standstill.
    const first = leg.towerId === TOWER_ORDER[0];
    if (first) {
      const middle = leg.floors[Math.floor(leg.floors.length / 2) - 1];
      if (middle && middle.run < RULES.earlyRuns)
        add({ ...base, level: 'warn', topic: 'pace', text: `${who}: floor ${middle.floor} is reached on climb ${middle.run} on a typical seed; the early game is over before it starts (line: climb ${RULES.earlyRuns}).` });
    } else if (leg.firstClimb < RULES.handoffFloor) {
      add({ ...base, level: 'warn', topic: 'pace', text: `${who}: the first climb typically ends on floor ${leg.firstClimb}; a new tower should open with a quick few floors (line: ${RULES.handoffFloor}).` });
    }
    // Levels should keep coming all the way up, or late floors are a gear lottery.
    const levels = leg.floors.map((f) => f.level).filter((l) => !Number.isNaN(l));
    if (levels.length > 1 && levels[levels.length - 1] <= levels[0])
      add({ ...base, level: 'warn', topic: 'pace', text: `${who}: the climber gains no levels between floor 1 and the top (level ${levels[0]}).` });
  }

  // Parity: every class should take about as long as the others for the same tower.
  for (const towerId of TOWER_ORDER) {
    const here = legs.filter((l) => l.towerId === towerId && l.cleared > 0);
    if (here.length < 2) continue;
    const slow = here.reduce((a, b) => (b.minutes.median > a.minutes.median ? b : a));
    const fast = here.reduce((a, b) => (b.minutes.median < a.minutes.median ? b : a));
    const ratio = slow.minutes.median / fast.minutes.median;
    const text = `${towerName(towerId)}: the ${className(slow.classId)} takes ${ratio.toFixed(2)}x as long as the ${className(fast.classId)} (${slow.minutes.median.toFixed(0)} against ${fast.minutes.median.toFixed(0)} min, medians)`;
    if (ratio > RULES.parityFail) add({ level: 'fail', topic: 'parity', towerId, classId: slow.classId, text: `${text}; line ${RULES.parityFail}x.` });
    else if (ratio > RULES.parityWarn) add({ level: 'warn', topic: 'parity', towerId, classId: slow.classId, text: `${text}; worth a look past ${RULES.parityWarn}x.` });
  }

  // Pacing: no long stretch with nothing new, no long wait for a floor, and no tower quicker than the one before.
  for (const leg of legs) {
    const who = `${className(leg.classId)}, ${towerName(leg.towerId)}`;
    const base = { classId: leg.classId, towerId: leg.towerId };
    if (leg.quiet.median > RULES.quietMinutes)
      add({ ...base, level: 'warn', topic: 'pace', text: `${who}: on a typical seed nothing new happens for ${leg.quiet.median.toFixed(0)} game minutes at a stretch (worst ${leg.quiet.worst.toFixed(0)}; line ${RULES.quietMinutes}): no floor, level, gear change or better item.` });
    if (leg.dry.median > RULES.dryMinutes)
      add({ ...base, level: 'warn', topic: 'pace', text: `${who}: on a typical seed the longest wait for a new floor is ${leg.dry.median.toFixed(0)} game minutes (worst ${leg.dry.worst.toFixed(0)}; line ${RULES.dryMinutes}).` });
  }
  for (const classId of classIds) {
    const mine = TOWER_ORDER.map((t) => legs.find((l) => l.classId === classId && l.towerId === t)).filter((l): l is LegSummary => !!l && l.cleared > 0);
    for (const leg of mine) {
      const band = RULES.towerHours[TOWER_ORDER.indexOf(leg.towerId)];
      const hours = leg.minutes.median / 60;
      if (band && (hours < band[0] || hours > band[1]))
        add({ level: 'warn', topic: 'pace', classId, towerId: leg.towerId, text: `${className(classId)}: ${towerName(leg.towerId)} takes ${hours.toFixed(1)} game hours at 1x (${(hours / TOP_SPEED).toFixed(1)} at ${TOP_SPEED}x); the target is ${band[0]} to ${band[1]}. ${hours < band[0] ? 'Too quick: it can be blasted through.' : 'Too slow: it will drag.'}` });
    }
    for (let i = 1; i < mine.length; i++) {
      const [before, now] = [mine[i - 1], mine[i]];
      if (now.minutes.median < before.minutes.median * RULES.towerGrowth)
        add({ level: 'warn', topic: 'pace', classId, towerId: now.towerId, text: `${className(classId)}: ${towerName(now.towerId)} takes ${now.minutes.median.toFixed(0)} game minutes, under ${RULES.towerGrowth}x ${towerName(before.towerId)} before it (${before.minutes.median.toFixed(0)}). Each tower should take clearly longer than the last.` });
    }
    // Gold: over the whole journey, a fair share of what is earned should find a use.
    const earned = mine.reduce((n, l) => n + l.gold.earned, 0);
    const spent = mine.reduce((n, l) => n + l.gold.spent, 0);
    if (mine.length && earned > 0 && spent / earned < RULES.goldUse)
      add({ level: 'warn', topic: 'gold', classId, text: `${className(classId)}: only ${pct(spent / earned)} of the gold earned gets spent (${Math.round(spent).toLocaleString('en')} of ${Math.round(earned).toLocaleString('en')}, medians over the towers; line ${pct(RULES.goldUse)}). Gold piles up with nothing to buy.` });
  }

  // Power: a tower's progress should not rest on one system.
  for (const classId of classIds) {
    for (const towerId of TOWER_ORDER) {
      const here = (extras.power ?? []).filter((p) => p.classId === classId && p.towerId === towerId).map(powerShares).filter((s) => !Number.isNaN(s.levels));
      if (!here.length) continue;
      const levels = median(here.map((s) => s.levels));
      const gear = median(here.map((s) => s.gear));
      for (const [name, share] of [['levels', levels], ['gear', gear]] as const)
        if (share > RULES.powerShareMax)
          add({ level: 'warn', topic: 'power', classId, towerId, text: `${className(classId)}, ${towerName(towerId)}: its ${name} carry ${pct(share)} of the tower's progress (levels ${pct(levels)}, gear ${pct(gear)}; line ${pct(RULES.powerShareMax)}). One system is doing the work of all.` });
    }
  }

  // Luck: a climber who never keeps anything above the cap must still get through, not much slower.
  if (extras.capped?.length) {
    const capped = summarizeLegs(extras.capped);
    for (const lean of capped) {
      const full = legs.find((l) => l.classId === lean.classId && l.towerId === lean.towerId);
      const who = `${className(lean.classId)}, ${towerName(lean.towerId)}`;
      const base = { classId: lean.classId, towerId: lean.towerId };
      if (lean.cleared < lean.seeds)
        add({ ...base, level: 'fail', topic: 'rarity', text: `${who}: with nothing above ${RULES.rareCap} kept, ${lean.seeds - lean.cleared} of ${lean.seeds} seeds do not clear in ${TOWER_BUDGET_HOURS}h. A tower must not need a lucky find.` });
      else if (full && lean.minutes.median > full.minutes.median * RULES.rareSlack)
        add({ ...base, level: 'warn', topic: 'rarity', text: `${who}: with nothing above ${RULES.rareCap} kept it takes ${(lean.minutes.median / full.minutes.median).toFixed(2)}x as long (${lean.minutes.median.toFixed(0)} against ${full.minutes.median.toFixed(0)} min; line ${RULES.rareSlack}x). Rare finds matter too much.` });
    }
  }

  // Builds: each stat keeps its own job, so dumping everything in one stat must never be best,
  // and how the points are spent should matter.
  for (const sw of sweeps) {
    if (STAT_IDS.reduce((n, st) => n + sw.bot.points[st], 0) < RULES.splitMinPoints) continue;
    const where = `${className(sw.classId)}, ${towerName(sw.towerId)} F${sw.floor} (level ${sw.level})`;
    const base = { classId: sw.classId, towerId: sw.towerId };
    const best = sw.rows.reduce((a, b) => (b.depth > a.depth ? b : a));
    const even = sw.rows.find((r) => r.split === '1111');
    const dumps = dumpSplits().map(splitName);
    const bestDump = sw.rows.filter((r) => dumps.includes(r.split)).reduce<SplitResult | null>((a, b) => (!a || b.depth > a.depth ? b : a), null);
    if (bestDump && even && bestDump.depth > even.depth + RULES.noise)
      add({ ...base, level: 'fail', topic: 'build', text: `${where}: putting every point in ${STAT_IDS[bestDump.split.indexOf('4')]} (${bestDump.depth.toFixed(1)} rooms) beats an even split (${even.depth.toFixed(1)}). One stat is doing every job.` });
    if (even && sw.rows.length > dumps.length + 1 && best.depth - even.depth < RULES.choiceRooms) {
      const how = best === even ? `the even split is the best one (${even.depth.toFixed(1)} rooms)` : `an even split is within ${(best.depth - even.depth).toFixed(1)} rooms of the best (${best.split}: ${best.depth.toFixed(1)})`;
      add({ ...base, level: 'warn', topic: 'build', text: `${where}: ${how}, so the point split barely matters (line: ${RULES.choiceRooms} room).` });
    }
    if (sw.rows.length > dumps.length + 1 && best.depth - sw.bot.depth > RULES.choiceRooms)
      add({ ...base, level: 'info', topic: 'build', text: `${where}: the bot's points (${STAT_IDS.map((s) => sw.bot.points[s]).join('/')}, nearest split ${sw.bot.nearest}) leave ${(best.depth - sw.bot.depth).toFixed(1)} rooms on the table against ${best.split}.` });
  }

  // Skills: both skills of a row should be worth choosing somewhere. One that loses on depth
  // and on XP rate against its partner at every checkpoint is dead weight in the tree.
  const gain = (sw: SkillSweep, s: SkillSwap) => swapGain(sw, s);
  const fmtGain = (g: { depth: number; xp: number }) => `${g.depth >= 0 ? '+' : ''}${g.depth.toFixed(1)} rooms, ${g.xp >= 0 ? '+' : ''}${Math.round(g.xp * 100)}% XP/min`;
  for (const classId of [...new Set(skillSweeps.map((s) => s.classId))]) {
    const mine = skillSweeps.filter((s) => s.classId === classId);
    const tried = [...new Set(mine.flatMap((s) => s.swaps.map((w) => w.skill)))];
    for (const skill of tried) {
      // Checkpoints where the bot already chooses it count in its favour.
      const where = mine.filter((sw) => sw.skills.includes(skill) || sw.swaps.some((w) => w.skill === skill));
      const worse = where.filter((sw) => {
        if (sw.skills.includes(skill)) return false;
        const g = gain(sw, bestSwap(sw, skill)!);
        return g.depth < -RULES.noise && g.xp < -RULES.xpNoise;
      });
      if (where.length >= 2 && worse.length === where.length) {
        const showings = worse.map((sw) => `${TOWERS[sw.towerId].numeral} F${sw.floor} ${fmtGain(gain(sw, bestSwap(sw, skill)!))}`).join('; ');
        add({ level: 'warn', topic: 'skill', classId, text: `${className(classId)}: ${SKILLS[skill].name} is never worth choosing over ${SKILLS[bestSwap(worse[0], skill)!.out].name}. In its place it loses on depth and XP rate at every checkpoint: ${showings}.` });
      }
    }
    // A row's other skill beating the bot's choice on both counts, at a checkpoint: BOT_PICKS could be better.
    for (const sw of mine) {
      for (const skill of [...new Set(sw.swaps.map((w) => w.skill))]) {
        const b = bestSwap(sw, skill)!;
        const g = gain(sw, b);
        if (g.depth > RULES.swapRooms && g.xp > RULES.swapXp)
          add({ level: 'info', topic: 'skill', classId, towerId: sw.towerId, text: `${className(classId)}, ${towerName(sw.towerId)} F${sw.floor} (level ${sw.level}): ${SKILLS[skill].name} in place of ${SKILLS[b.out].name} beats the bot's choice (${fmtGain(g)}).` });
      }
    }
  }
  return found;
}

/* ------------------------------------------------------------------ */
/* Report                                                              */
/* ------------------------------------------------------------------ */

const fmt = (x: number, digits = 0) => (Number.isNaN(x) ? '-' : x.toFixed(digits));

function table(head: string[], rows: (string | number)[][]): string {
  return [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
}

/** The whole report as Markdown: findings first, then the curves, then the sweeps. */
export function progressionReport(journeys: Journey[], sweeps: Sweep[], findings: Finding[], skillSweeps: SkillSweep[] = [], extras: Extras = {}): string {
  const out: string[] = [];
  const seeds = [...new Set(journeys.map((j) => j.seed))];
  out.push(`# Progression report`, '', `${seeds.length} seeds per class (${seeds.slice(0, 4).join(', ')}${seeds.length > 4 ? ', ...' : ''}), every tower in order, played by the balance bot.`, '');

  const fails = findings.filter((f) => f.level === 'fail');
  const warns = findings.filter((f) => f.level === 'warn');
  out.push(`## Findings: ${fails.length} failed, ${warns.length} to look at`, '');
  if (!findings.length) out.push('Nothing to report.');
  for (const f of [...fails, ...warns, ...findings.filter((f) => f.level === 'info')]) out.push(`- **${f.level}** (${f.topic}) ${f.text}`);
  out.push('');

  const legs = summarizeLegs(journeys);
  out.push('## Towers', '');
  out.push(
    table(
      ['Tower', 'Class', 'Cleared', 'Minutes p10 / median / p90', 'Climbs', 'Level', 'Health / armor / power / speed', 'First climb', 'Biggest floor (median, worst)'],
      legs.map((l) => {
        const shares = l.walls.map((w) => w.share);
        const worst = l.walls.reduce<(typeof l.walls)[number] | null>((a, b) => (!a || b.share > a.share ? b : a), null);
        return [
          TOWERS[l.towerId].numeral,
          className(l.classId),
          `${l.cleared}/${l.seeds}`,
          `${fmt(l.minutes.p10)} / ${fmt(l.minutes.median)} / ${fmt(l.minutes.p90)}`,
          fmt(l.runs),
          fmt(l.level),
          STAT_IDS.map((s) => fmt(l.stats[s], s === 'speed' ? 2 : 0)).join(' / '),
          `F${fmt(l.firstClimb)}`,
          worst ? `${pct(median(shares))}, ${pct(worst.share)} on F${worst.floor}` : '-',
        ];
      }),
    ),
    '',
  );

  out.push(
    '## Pacing and gold',
    '',
    `Medians over seeds, in game minutes; real time at the top speed (${TOP_SPEED}x) in brackets. "Nothing new" is the longest stretch without a new floor, level, gear change, or new or better item the climber can use.`,
    '',
    table(
      ['Tower', 'Class', 'Minutes', 'Levels gained', 'Nothing new (median, worst)', 'No new floor (median, worst)', 'Gold earned', 'Gold spent', 'Gold held at the end'],
      legs.map((l) => [
        TOWERS[l.towerId].numeral,
        className(l.classId),
        `${fmt(l.minutes.median)} (${fmt(l.minutes.median / TOP_SPEED)})`,
        fmt(l.levelsGained),
        `${fmt(l.quiet.median)}, ${fmt(l.quiet.worst)}`,
        `${fmt(l.dry.median)}, ${fmt(l.dry.worst)}`,
        Math.round(l.gold.earned).toLocaleString('en'),
        `${Math.round(l.gold.spent).toLocaleString('en')} (${l.gold.earned > 0 ? pct(l.gold.spent / l.gold.earned) : '-'})`,
        Math.round(l.gold.held).toLocaleString('en'),
      ]),
    ),
    '',
  );
  for (const classId of [...new Set(legs.map((l) => l.classId))]) {
    const total = legs.filter((l) => l.classId === classId).reduce((n, l) => n + l.minutes.median, 0);
    const targets = RULES.towerHours.slice(0, TOWER_ORDER.length);
    out.push(
      `- ${className(classId)}, every tower: ${fmt(total)} game minutes (${fmt(total / 60, 1)} h), ${fmt(total / TOP_SPEED)} minutes at ${TOP_SPEED}x. Target for these ${targets.length}: ${fmt(targets.reduce((n, b) => n + b[0], 0), 1)} to ${fmt(targets.reduce((n, b) => n + b[1], 0), 1)} h; for all five planned: ${fmt(RULES.towerHours.reduce((n, b) => n + b[0], 0))} to ${fmt(RULES.towerHours.reduce((n, b) => n + b[1], 0))} h.`,
    );
  }
  out.push('');

  if (extras.power?.length || extras.capped?.length) {
    out.push(
      '## Where the power comes from',
      '',
      `Forecast depth at each tower's top floor, then with the levels or the gear gained in that tower put back as they were on entering it (rooms; medians over the first seeds). The shares are how much of the tower's progress each one carries. "Nothing above ${RULES.rareCap}" is the same journeys keeping no find rarer than that: the clear time without luck.`,
      '',
    );
    const capped = extras.capped?.length ? summarizeLegs(extras.capped) : [];
    out.push(
      table(
        ['Tower', 'Class', 'At the top', 'Without its levels', 'Without its gear', 'Without both', 'Levels share', 'Gear share', `Nothing above ${RULES.rareCap}: minutes, cleared`],
        legs.map((l) => {
          const ps = (extras.power ?? []).filter((p) => p.classId === l.classId && p.towerId === l.towerId);
          const m = (f: (p: PowerSweep) => number) => (ps.length ? fmt(median(ps.map(f)), 1) : '-');
          const shares = ps.map(powerShares).filter((s) => !Number.isNaN(s.levels));
          const c = capped.find((x) => x.classId === l.classId && x.towerId === l.towerId);
          return [
            TOWERS[l.towerId].numeral,
            className(l.classId),
            m((p) => p.now),
            m((p) => p.noLevels),
            m((p) => p.noGear),
            m((p) => p.neither),
            shares.length ? pct(median(shares.map((s) => s.levels))) : '-',
            shares.length ? pct(median(shares.map((s) => s.gear))) : '-',
            c ? `${fmt(c.minutes.median)} (${(c.minutes.median / l.minutes.median).toFixed(2)}x), ${c.cleared}/${c.seeds}` : '-',
          ];
        }),
      ),
      '',
    );
  }

  for (const towerId of TOWER_ORDER) {
    const here = legs.filter((l) => l.towerId === towerId);
    if (!here.length) continue;
    out.push(`## ${towerName(towerId)}: floor by floor`, '', 'When each floor is first reached (medians over seeds), and the share of the climb spent on it (median, worst seed).', '');
    const head = ['Floor', ...here.flatMap((l) => [`${className(l.classId)} climb`, 'min', 'level', 'share'])];
    const rows = here[0].floors.map((_, i) => [
      `F${i + 1}`,
      ...here.flatMap((l) => {
        const f = l.floors[i];
        const flag = f.worstShare >= RULES.wallShare ? ' !' : '';
        return [fmt(f.run), fmt(f.minutes), fmt(f.level), `${pct(f.share)} (${pct(f.worstShare)})${flag}`];
      }),
    ]);
    out.push(table(head, rows), '');
  }

  if (sweeps.length) {
    out.push('## Point splits', '', 'Forecast depth in rooms for splits of the points in quarters (health/armor/power/speed), at checkpoints of one seed. "bot" is the bot\'s own spread.', '');
    const named = ['best', '1111', ...dumpSplits().map(splitName)];
    out.push(
      table(
        ['Checkpoint', 'Level', 'Rooms', 'Best', 'Even 1111', 'All health', 'All armor', 'All power', 'All speed', 'Bot'],
        sweeps.map((sw) => {
          const best = sw.rows.reduce((a, b) => (b.depth > a.depth ? b : a));
          const at = (name: string) => sw.rows.find((r) => r.split === name);
          const cell = (r?: SplitResult) => (r ? fmt(r.depth, 1) : '-');
          return [
            `${className(sw.classId)}, ${TOWERS[sw.towerId].numeral} F${sw.floor}`,
            sw.level,
            sw.rooms,
            `${best.split}: ${fmt(best.depth, 1)}`,
            ...named.slice(1).map((n) => cell(at(n))),
            `~${sw.bot.nearest}: ${fmt(sw.bot.depth, 1)}`,
          ];
        }),
      ),
      '',
    );
    const full = sweeps.filter((sw) => sw.rows.length > named.length);
    for (const sw of full) {
      const top = [...sw.rows].sort((a, b) => b.depth - a.depth).slice(0, 5);
      out.push(`- ${className(sw.classId)}, ${TOWERS[sw.towerId].numeral} F${sw.floor}, top five: ${top.map((r) => `${r.split} ${fmt(r.depth, 1)}`).join(', ')} (±${fmt(top[0].error, 1)})`);
    }
    if (full.length) out.push('');
  }

  for (const classId of [...new Set(skillSweeps.map((s) => s.classId))]) {
    const mine = skillSweeps.filter((s) => s.classId === classId);
    out.push(
      `## Skill rows: ${className(classId)}`,
      '',
      "Each row's other skill in place of the bot's choice, at each checkpoint of one seed: change in forecast depth (rooms) and XP per minute. \"chosen\" is the bot's pick; a row not open yet is blank.",
      '',
    );
    const skills = skillCandidates(classId, Infinity);
    out.push(
      table(
        ['Skill', ...mine.map((sw) => `${TOWERS[sw.towerId].numeral} F${sw.floor} (L${sw.level})`)],
        skills.map((skill) => [
          SKILLS[skill].name,
          ...mine.map((sw) => {
            if (sw.skills.includes(skill)) return 'chosen';
            const b = bestSwap(sw, skill);
            if (!b) return '-';
            const g = swapGain(sw, b);
            return `${g.depth >= 0 ? '+' : ''}${fmt(g.depth, 1)} / ${g.xp >= 0 ? '+' : ''}${fmt(g.xp * 100)}%`;
          }),
        ]),
      ),
      '',
      `Forecast error of the bot's skills: up to ±${fmt(Math.max(...mine.map((sw) => sw.base.error)), 1)} rooms and ±${fmt(Math.max(...mine.map((sw) => sw.base.xpError / sw.base.xpPerMinute)) * 100)}% XP/min. Swaps share their dice, so differences between them are steadier, but a single cell can still be off by half a room or several percent: look for patterns across checkpoints.`,
      '',
    );
  }
  return out.join('\n');
}

/** Everything the checks need, played in one go. The CLI does the same in parallel. */
export function checkProgression(options: { seeds: number; classIds?: ClassId[]; sweepClimbs?: number; splits?: Split[]; skillClimbs?: number; powerClimbs?: number; powerSeeds?: number; rareCheck?: boolean }) {
  const classIds = options.classIds ?? CLASS_IDS;
  const journeys = classIds.flatMap((classId) => Array.from({ length: options.seeds }, (_, n) => playJourney(classId, journeySeed(n))));
  // Sweeps use the first seed's checkpoints, like the hand-made tables in ISSUES.md.
  const first = journeys.filter((j) => j.seed === journeySeed(0));
  const sweeps = options.sweepClimbs ? first.flatMap((j) => j.checkpoints.map((cp) => sweepSplits(cp, options.sweepClimbs!, options.splits))) : [];
  const skillSweeps = options.skillClimbs ? first.flatMap((j) => j.checkpoints.map((cp) => sweepSkills(cp, options.skillClimbs!))) : [];
  const extras: Extras = {
    power: options.powerClimbs ? powerJobs(journeys, options.powerSeeds ?? 3).map(([entry, top]) => sweepPower(entry, top, options.powerClimbs!)) : [],
    capped: options.rareCheck ? classIds.flatMap((classId) => Array.from({ length: options.seeds }, (_, n) => playJourney(classId, journeySeed(n), TOWER_ORDER, { rarityCap: RULES.rareCap }))) : [],
  };
  return { journeys, sweeps, skillSweeps, extras, findings: progressionChecks(journeys, sweeps, classIds, skillSweeps, extras) };
}

/** For the first `seeds` journeys of each class: every tower's entry and its top-floor checkpoint, paired for `sweepPower`. */
export function powerJobs(journeys: Journey[], seeds: number): [Checkpoint, Checkpoint][] {
  const firstSeeds = Array.from({ length: seeds }, (_, n) => journeySeed(n));
  return journeys
    .filter((j) => firstSeeds.includes(j.seed))
    .flatMap((j) =>
      j.entries.flatMap((entry) => {
        const top = j.checkpoints.find((cp) => cp.towerId === entry.towerId && cp.floor === TOWERS[entry.towerId].floors.length);
        return top ? [[entry, top] as [Checkpoint, Checkpoint]] : [];
      }),
    );
}

/* ------------------------------------------------------------------ */
/* Before and after                                                    */
/* ------------------------------------------------------------------ */

/** What the CLI keeps of a report so a later run can compare against it. */
export interface ReportData {
  legs: LegSummary[];
  sweeps: Sweep[];
  /** Missing from reports saved before these were measured. */
  power?: PowerSweep[];
  cappedLegs?: LegSummary[];
  /** Missing from reports saved before skill sweeps existed. */
  skillSweeps?: SkillSweep[];
  findings: Finding[];
}

export function reportData(journeys: Journey[], sweeps: Sweep[], findings: Finding[], skillSweeps: SkillSweep[] = [], extras: Extras = {}): ReportData {
  return { legs: summarizeLegs(journeys), sweeps, skillSweeps, power: extras.power ?? [], cappedLegs: extras.capped?.length ? summarizeLegs(extras.capped) : [], findings };
}

/** How a report moved since an earlier one: typical clear times, and the sweeps' best and even splits. */
export function compareReports(before: ReportData, after: ReportData): string {
  const out: string[] = ['## Against the earlier report', ''];
  const sign = (x: number, digits = 0) => `${x >= 0 ? '+' : ''}${x.toFixed(digits)}`;
  out.push(
    table(
      ['Tower', 'Class', 'Median minutes', 'Climbs', 'Level', 'Cleared'],
      after.legs.map((l) => {
        const o = before.legs.find((b) => b.classId === l.classId && b.towerId === l.towerId);
        if (!o) return [TOWERS[l.towerId].numeral, className(l.classId), `${fmt(l.minutes.median)} (new)`, fmt(l.runs), fmt(l.level), `${l.cleared}/${l.seeds}`];
        return [
          TOWERS[l.towerId].numeral,
          className(l.classId),
          `${fmt(o.minutes.median)} → ${fmt(l.minutes.median)} (${sign(((l.minutes.median - o.minutes.median) / o.minutes.median) * 100)}%)`,
          `${fmt(o.runs)} → ${fmt(l.runs)}`,
          `${fmt(o.level)} → ${fmt(l.level)}`,
          `${o.cleared}/${o.seeds} → ${l.cleared}/${l.seeds}`,
        ];
      }),
    ),
    '',
  );
  const paced = after.legs
    .map((l) => ({ l, o: before.legs.find((b) => b.classId === l.classId && b.towerId === l.towerId) }))
    .filter((p): p is { l: LegSummary; o: LegSummary } => !!p.o?.quiet && !!p.o?.gold);
  if (paced.length) {
    const share = (x: LegSummary) => (x.gold.earned > 0 ? pct(x.gold.spent / x.gold.earned) : '-');
    out.push(
      table(
        ['Tower', 'Class', 'Nothing new (median)', 'No new floor (median)', 'Gold spent', 'Gold held'],
        paced.map(({ l, o }) => [
          TOWERS[l.towerId].numeral,
          className(l.classId),
          `${fmt(o.quiet.median)} → ${fmt(l.quiet.median)}`,
          `${fmt(o.dry.median)} → ${fmt(l.dry.median)}`,
          `${share(o)} → ${share(l)}`,
          `${Math.round(o.gold.held).toLocaleString('en')} → ${Math.round(l.gold.held).toLocaleString('en')}`,
        ]),
      ),
      '',
    );
  }
  const pairs = after.sweeps
    .map((s) => ({ s, o: before.sweeps.find((b) => b.classId === s.classId && b.towerId === s.towerId && b.floor === s.floor) }))
    .filter((p): p is { s: Sweep; o: Sweep } => !!p.o);
  if (pairs.length) {
    const best = (sw: Sweep) => sw.rows.reduce((a, b) => (b.depth > a.depth ? b : a));
    const even = (sw: Sweep) => sw.rows.find((r) => r.split === '1111')?.depth ?? NaN;
    out.push(
      table(
        ['Checkpoint', 'Best split', 'Even', 'Best minus even'],
        pairs.map(({ s, o }) => [
          `${className(s.classId)}, ${TOWERS[s.towerId].numeral} F${s.floor}`,
          `${best(o).split} ${fmt(best(o).depth, 1)} → ${best(s).split} ${fmt(best(s).depth, 1)}`,
          `${fmt(even(o), 1)} → ${fmt(even(s), 1)}`,
          `${fmt(best(o).depth - even(o), 1)} → ${fmt(best(s).depth - even(s), 1)}`,
        ]),
      ),
      '',
    );
  }
  const key = (f: Finding) => `${f.level}|${f.topic}|${f.classId}|${f.towerId}`;
  // A run without sweeps has nothing to say about builds or skills, so their findings have not gone anywhere.
  const measured = (f: Finding) =>
    f.topic === 'build' ? after.sweeps.length > 0 : f.topic === 'skill' ? (after.skillSweeps?.length ?? 0) > 0 : f.topic === 'power' ? (after.power?.length ?? 0) > 0 : f.topic === 'rarity' ? (after.cappedLegs?.length ?? 0) > 0 : true;
  const gone = before.findings.filter((f) => f.level !== 'info' && measured(f) && !after.findings.some((a) => key(a) === key(f)));
  const fresh = after.findings.filter((f) => f.level !== 'info' && !before.findings.some((b) => key(b) === key(f)));
  for (const f of fresh) out.push(`- new **${f.level}**: ${f.text}`);
  for (const f of gone) out.push(`- gone **${f.level}**: ${f.text}`);
  if (!fresh.length && !gone.length) out.push('- The same findings as before.');
  return out.join('\n');
}

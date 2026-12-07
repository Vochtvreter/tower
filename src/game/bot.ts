/**
 * The balance bot: plays a climber by its own rules of thumb (points by `ORDER`,
 * skills by `BOT_SKILLS`, gear by `shop`, the rift by `feedRift`) for the balance and
 * progression checks.
 * Nothing in the UI may use it.
 */

import { CLASS_SKILLS, GEAR_LINES, LEVEL_CAP, SKILLS, TOWER_ORDER, alterationsOf, trainCost, xpToNext } from './data';
import type { SkillId } from './data';
import {
  activateWarp,
  allocate,
  beginClimb,
  buyRank,
  cravingProblem,
  enterTower,
  feedCraving,
  hero,
  heldFor,
  isLocked,
  learn,
  levelUp,
  matInfo,
  pointsOwned,
  rankUp,
  riftMats,
  soothe,
  sootheCost,
  sootheProblem,
  skillPoints,
  skillPointsInAll,
  skillRankProblem,
  spendWarp,
  step,
  tierOf,
  tierUp,
  topUpCravings,
  train,
  unspentPoints,
} from './sim';
import type { BoonId, Character, ClassId, Game, StatId } from './types';
import { PIECES, POINT_IDS } from './types';

/**
 * How the bot spreads its points, round and round, by tower (towers it does not
 * name use the first tower's). Checked against forecasts of every split in
 * quarters: the knight does best spread evenly, the spellwright leaning on
 * power with some speed for her spells. In the Ziggurat the scales reward a
 * lean, so there each class leans on one stat and gives one up (checked by
 * playing the tower with each lean: the right one beats an even split by
 * about a third, the wrong one takes three times as long).
 */
const ORDER: Record<ClassId, Record<string, StatId[]>> = {
  knight: {
    crooked: ['health', 'power', 'armor', 'speed', 'health', 'power'],
    // Even: with speed shortening cooldowns less, the Beacon's and the Needle's best splits are even (tried from their doors).
    beacon: ['health', 'armor', 'power', 'speed'],
    // Armor up, power given up: giving up speed instead costs him most of his hits and the climb.
    ziggurat: ['armor', 'health', 'speed', 'armor', 'health', 'speed', 'armor', 'armor'],
    needle: ['health', 'armor', 'power', 'speed'],
  },
  spellwright: {
    crooked: ['power', 'health', 'speed', 'power', 'health', 'armor'],
    // Speed up, armor given up: her spells come round fast enough to end fights before they turn.
    ziggurat: ['speed', 'power', 'health', 'speed', 'power', 'speed'],
  },
};

/** The first tower: what a tower not named in `ORDER` falls back to. */
const FIRST = TOWER_ORDER[0];

/** Point orders laid over `ORDER` while measuring (the tuning suite's lens; never set by the game). */
let orderOverride: Partial<Record<ClassId, Record<string, StatId[]>>> = {};
export function overrideBotOrder(o: Partial<Record<ClassId, Record<string, StatId[]>>> | null) {
  orderOverride = o ?? {};
}

/** A skill order laid over `BOT_SKILLS` while measuring (the tuning suite's lens; never set by the game). */
let skillsOverride: Partial<Record<ClassId, SkillId[]>> = {};
export function overrideBotSkills(o: Partial<Record<ClassId, SkillId[]>> | null) {
  skillsOverride = o ?? {};
}

/**
 * Shares of its points the bot puts in wisdom and luck while measuring what
 * they do to the pacing (`npm run balance -- --bot-boons`; never set by the
 * game). The game's own pacing is tuned with none (docs/wisdom-luck.md).
 */
let boonShares: Record<BoonId, number> = { wisdom: 0, luck: 0 };
export function overrideBotBoons(o: Partial<Record<BoonId, number>> | null) {
  boonShares = { wisdom: 0, luck: 0, ...o };
}

function orderFor(classId: ClassId, towerId: string): StatId[] {
  return orderOverride[classId]?.[towerId] ?? ORDER[classId][towerId] ?? ORDER[classId][FIRST];
}

/** Points the order hands each stat out of `total`. */
function spreadOf(order: StatId[], total: number): Record<StatId, number> {
  const out: Record<StatId, number> = { health: 0, armor: 0, power: 0, speed: 0 };
  for (let i = 0; i < total; i++) out[order[i % order.length]]++;
  return out;
}

/**
 * What the bot spends its skill points on, in this order: one of the class's
 * five is a rank in it, an alteration is learning it. It keeps its points for
 * the next entry, and past the end of the list it levels its skills evenly
 * and then learns what is left. A rule of thumb, to be
 * checked against journeys, not worked out.
 */
export const BOT_SKILLS: Record<ClassId, SkillId[]> = {
  knight: ['rend', 'cleave', 'secondwind', 'bulwark', 'bash', 'warcry', 'ironwill', 'cleave', 'secondwind', 'riposte', 'bulwark', 'cleave', 'executioner'],
  spellwright: ['siphon', 'ember', 'tomb', 'meteor', 'lifebind', 'storm', 'wildfire', 'ember', 'meteor', 'quicken'],
};

/**
 * How the bot shares its experience between levels and training: it trains
 * when the next training costs no more than this many times the next level,
 * and waits for whichever it is after.
 */
const TRAIN_BIAS = 1;

/** What the bot would need to play a class well: an empty list means it knows the class. */
export function botGaps(classId: ClassId): string[] {
  const gaps: string[] = [];
  if (!ORDER[classId]?.[FIRST]?.length) gaps.push('no point order in ORDER');
  const order = BOT_SKILLS[classId];
  if (!order?.length) gaps.push('no skill order in BOT_SKILLS');
  for (const id of order ?? []) if (SKILLS[id]?.classId !== classId) gaps.push(`BOT_SKILLS names ${id}, which is not one of the class's skills`);
  return gaps;
}

/** Spend the banked experience: levels and trainings, the cheaper first (`TRAIN_BIAS`). */
function spendXp(g: Game) {
  const c = hero(g);
  for (;;) {
    const level = c.level >= LEVEL_CAP ? Infinity : xpToNext(c.level);
    const next = trainCost(c.trained);
    // A training the gold cannot pay for does not hold the levels up.
    const training = c.trained < skillPointsInAll(c.classId) && g.save.gold >= next.gold ? next.xp : Infinity;
    if (level === Infinity && training === Infinity) return;
    if (training <= level * TRAIN_BIAS ? train(g) : levelUp(g)) return;
  }
}

/** What the next skill point goes to: the next entry of the order not yet bought, then the lowest rank, then any alteration left. */
function nextSkill(c: Character): SkillId | null {
  const order = skillsOverride[c.classId] ?? BOT_SKILLS[c.classId];
  // Walk the list, counting what the climber already has: the nth mention of a skill is its rank n + 1.
  const seen: Record<string, number> = {};
  for (const id of order) {
    if (SKILLS[id].alters) {
      if (!c.skills.includes(id)) return id;
    } else {
      seen[id] = (seen[id] ?? 1) + 1;
      if ((c.skillRanks[id] ?? 1) < seen[id] && !skillRankProblem({ ...c, trained: Infinity }, id)) return id;
    }
  }
  const five = [...CLASS_SKILLS[c.classId]].sort((a, b) => (c.skillRanks[a] ?? 1) - (c.skillRanks[b] ?? 1));
  const low = five.find((id) => !skillRankProblem({ ...c, trained: Infinity }, id));
  if (low) return low;
  return (CLASS_SKILLS[c.classId].flatMap((id) => alterationsOf(id)).find((a) => !c.skills.includes(a.id))?.id as SkillId | undefined) ?? null;
}

/** Spend skill points down the order; a point short of the next entry is kept for it. */
function spendSkillPoints(g: Game) {
  const c = hero(g);
  while (skillPoints(c) > 0) {
    const id = nextSkill(c);
    if (!id) return;
    if (SKILLS[id].alters ? learn(g, id) : rankUp(g, id)) return;
  }
}

/**
 * Spend materials and gold as a sensible player would: every tier the boss
 * drops pay for (it opens ranks), then the lowest line first, so the gear
 * rises evenly. Returns how many things were bought.
 */
export function shop(g: Game): number {
  const c = hero(g);
  let bought = 0;
  for (const piece of PIECES) {
    while (tierUp(g, piece)) bought++;
  }
  for (let again = true; again; ) {
    again = false;
    const lines = [...GEAR_LINES[c.classId]].sort((a, b) => (c.ranks[a.id] ?? 0) - (c.ranks[b.id] ?? 0));
    for (const line of lines) {
      if (buyRank(g, line.id)) {
        bought++;
        again = true;
        break;
      }
    }
  }
  return bought;
}

/** What the rift has taken from the bot and given it, tallied as it plays (`feedRift`, `autoplay`). */
export interface RiftTally {
  /** Warps readied and started. */
  warps: number;
  /** Gold and each material fed to it. */
  gold: number;
  mats: Record<string, number>;
}

/**
 * Whether the bot feeds the rift (`feedRift`). Off by default: the game's
 * pacing is pinned and tuned in game time without it, as feeding takes
 * materials the gear could still use. The balance report turns it on for
 * the journeys that measure the rift (docs/specs/time-magic.md, R17). A
 * warp held is started either way; that changes only the real time.
 */
let feedsRift = false;
export function botFeedsRift(on: boolean) {
  feedsRift = on;
}

export function newRiftTally(): RiftTally {
  return { warps: 0, gold: 0, mats: {} };
}

/**
 * Feed the rift as a sensible player would, after the gear is bought: rares
 * and boss drops are locked (the gear's capstones and tiers need every one),
 * and gold is kept for the gear and training. A craving is fed only in
 * full: an easy one (a share of a big stack) always, a hunger only for the
 * materials of a tower behind the one being climbed (whose band is done),
 * round and round. When nothing can be fed and every craving is stuck, it
 * soothes the top one (once a visit). Returns what was fed and paid.
 */
export function feedRift(g: Game, tally: RiftTally = newRiftTally()): RiftTally {
  const c = hero(g);
  for (const m of riftMats()) {
    const kind = matInfo(m)?.kind;
    if ((kind === 'rare' || kind === 'boss') && !isLocked(c, m)) c.matLocks = [...c.matLocks, m];
  }
  topUpCravings(g.save, c);
  const here = TOWER_ORDER.indexOf(g.run?.towerId ?? g.save.towerId);
  const spare = (k: { id: string; kind: string }) => k.id !== 'gold' && (k.kind === 'easy' || TOWER_ORDER.indexOf(matInfo(k.id)?.towerId ?? '') < here);
  const feedable = (i: number) => {
    const k = c.rift.cravings[i];
    return spare(k) && !cravingProblem(g.save, c, i) && heldFor(g.save, c, k.id) >= k.want - k.fed;
  };
  let fed = false;
  for (let again = true; again; ) {
    again = false;
    for (let i = 0; i < c.rift.cravings.length; i++) {
      if (!feedable(i)) continue;
      const id = c.rift.cravings[i].id;
      const given = feedCraving(g.save, c, i);
      if (id === 'gold') tally.gold += given;
      else tally.mats[id] = (tally.mats[id] ?? 0) + given;
      fed ||= given > 0;
      again = given > 0;
      if (again) break;
    }
  }
  // Every craving stuck on something it will not give: soothe the top one, once a visit, as a player would.
  if (!fed && c.rift.cravings.length && !c.rift.cravings.some((_, i) => feedable(i)) && !sootheProblem(g.save, c)) {
    tally.gold += sootheCost(g.save);
    soothe(g.save, c);
  }
  return tally;
}

/** What a sensible player does at the gate: buy levels and training, spend skill and stat points, buy what the materials allow. */
export function manage(g: Game) {
  const c = hero(g);
  spendXp(g);
  spendSkillPoints(g);
  // Spread every point the way this tower's order says (points move freely). Wisdom and luck
  // get none unless measuring (`overrideBotBoons`): the pacing is tuned without them.
  const total = pointsOwned(c);
  const wisdom = Math.floor(boonShares.wisdom * total);
  const luck = Math.floor(boonShares.luck * total);
  const target = { ...spreadOf(orderFor(c.classId, g.run?.towerId ?? g.save.towerId), total - wisdom - luck), wisdom, luck };
  for (const stat of POINT_IDS) while (c.points[stat] > target[stat] && allocate(g, stat, -1));
  for (const stat of POINT_IDS) while (c.points[stat] < target[stat] && unspentPoints(c) > 0 && allocate(g, stat, 1));
  shop(g);
}

export interface BotResult {
  cleared: boolean;
  /** Seconds spent climbing (time waiting at the gate is not counted), the boss farm included. */
  seconds: number;
  /** Of those, the seconds spent farming the cleared tower's boss for tiers. */
  farmSeconds: number;
  /** Real seconds those took with the rift's warps run at 4x as soon as they were ready (`seconds` is game time). */
  realSeconds: number;
  /** What the rift took and gave in this tower. */
  rift: RiftTally;
  runs: number;
  level: number;
  best: number;
  /** Run number, minutes played and level when each floor was first reached. */
  reached: Record<number, { run: number; minutes: number; level: number }>;
}

/**
 * The longest the bot farms a cleared tower's boss for the tiers its drops
 * buy, in seconds of climbing.
 */
export const FARM_SECONDS = 4 * 3600;

/** Whether every piece has the tier the tower at `index` (from 0) pays for: what the bot farms its boss for. */
function tiered(c: Character, index: number): boolean {
  return PIECES.every((p) => tierOf(c, p) > index);
}

/**
 * Play one tower until it is cleared or the time budget runs out, then (but
 * in the last tower) keep climbing it until every piece has been raised to
 * the tier its boss's drops buy, as a player must before the next tower's
 * ranks open (at most `FARM_SECONDS`). `onReach` is
 * called the moment a floor is first reached, with the game as it stands;
 * `onGate` at every visit to the gate, on arrival (before the bot manages
 * anything) and on leaving, with the seconds played in this tower so far.
 */
export function autoplay(
  g: Game,
  maxSeconds: number,
  towerId = g.save.towerId,
  onReach?: (floor: number, g: Game) => void,
  onGate?: (g: Game, seconds: number, moment: 'arrive' | 'leave') => void,
): BotResult {
  const dt = 0.05;
  let t = 0;
  const startRuns = g.save.runCount;
  if (!g.run || g.run.towerId !== towerId) enterTower(g, towerId);
  const progress = g.save.towers[towerId];
  const reached: BotResult['reached'] = {};
  const index = TOWER_ORDER.indexOf(towerId);
  const farm = index < TOWER_ORDER.length - 1;
  let clearedAt = progress.cleared ? 0 : Infinity;
  const done = () => progress.cleared && (!farm || tiered(hero(g), index) || t - clearedAt >= FARM_SECONDS);
  const rift = newRiftTally();
  let real = 0;
  while (t < maxSeconds && !done()) {
    if (g.run!.phase === 'gate') {
      onGate?.(g, t, 'arrive');
      manage(g);
      if (feedsRift) feedRift(g, rift);
      if (activateWarp(g.save, hero(g))) rift.warps++;
      onGate?.(g, t, 'leave');
      // A farm ends at the gate, once the boss drops have paid for the tiers.
      if (done()) break;
      beginClimb(g);
    }
    step(g, dt);
    t += dt;
    // Speed changes no outcome: the climb is the same, only the real time it takes is shorter.
    real += dt / g.save.speed;
    spendWarp(g.save, hero(g), dt);
    if (progress.cleared && clearedAt === Infinity) clearedAt = t;
    if (reached[progress.best] === undefined) {
      reached[progress.best] = { run: g.save.runCount - startRuns, minutes: t / 60, level: hero(g).level };
      onReach?.(progress.best, g);
    }
  }
  const farmSeconds = progress.cleared ? t - Math.min(t, clearedAt) : 0;
  return { cleared: progress.cleared, seconds: t, farmSeconds, realSeconds: real, rift, runs: g.save.runCount - startRuns, level: hero(g).level, best: progress.best, reached };
}

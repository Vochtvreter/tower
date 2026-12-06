/**
 * The balance bot: plays a climber by its own rules of thumb (points by `ORDER`,
 * skills by `BOT_SKILLS`, gear by `buildWorth`) for the balance and progression checks.
 * Nothing in the UI may use it.
 */

import { CLASS_SKILLS, GEAR_LINES, LEVEL_CAP, SKILLS, TOWERS, TOWER_ORDER, alterationsOf, blockShare, floorDepth, formsOf, hitSize, trainCost, xpToNext } from './data';
import type { CooldownSkillId, SkillId, TowerRule } from './data';
import { allocate, beginClimb, buyRank, buySig, cleaveEvery, enterTower, hero, heroStats, learn, levelUp, rankUp, ranked, reforge, setForm, skillCooldown, skillNumbers, skillPoints, skillPointsInAll, skillRankProblem, step, train, unspentPoints, uses } from './sim';
import type { Character, ClassId, Game, StatId } from './types';
import { PIECES, STAT_IDS } from './types';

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

function orderFor(classId: ClassId, towerId: string): StatId[] {
  return orderOverride[classId]?.[towerId] ?? ORDER[classId][towerId] ?? ORDER[classId][FIRST];
}

/** Points the order hands each stat out of `total`. */
function spreadOf(order: StatId[], total: number): Record<StatId, number> {
  const out: Record<StatId, number> = { health: 0, armor: 0, power: 0, speed: 0 };
  for (let i = 0; i < total; i++) out[order[i % order.length]]++;
  return out;
}

/** Damage of the timed skills at a climber's ranks, as a multiple of power (0 for those that do not hit). Keyed by skill, so a new one needs an entry. */
function spellHits(ranks: Record<string, number>): Record<CooldownSkillId, number> {
  return { bash: skillNumbers().bash, ember: ranked(ranks, 'ember'), frost: ranked(ranks, 'frost'), meteor: ranked(ranks, 'meteor'), ward: 0, secondwind: 0, bulwark: 0 };
}

/**
 * What the bot spends its skill points on, in this order: one of the class's
 * five is a rank in it, an alteration is learning it. It keeps its points for
 * the next entry, and past the end of the list it levels its skills evenly
 * and then learns what is left. A rule of thumb like `buildWorth`, to be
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
 * A rough worth of a whole build: how fast it kills times how much it can take.
 * The bot has no other way to tell forms apart, since no form is simply
 * "better". It is a rule of thumb for a sensible player, not something the
 * game shows anyone.
 */
export function buildWorth(c: Character, heft?: number, rule?: TowerRule): number {
  const s = heroStats(c, rule);
  let hits = s.speed * (1 + (s.crit / 100) * (1 + s.fx.critDamage));
  if (uses(c, 'cleave')) hits *= (cleaveEvery(s) - 1 + ranked(s.ranks, 'cleave')) / cleaveEvery(s);
  if (uses(c, 'storm')) hits *= 1 + ranked(s.ranks, 'storm') / SKILLS.storm.nth!;
  let spells = 0;
  const hit: Partial<Record<string, number>> = spellHits(s.ranks);
  for (const id of c.skills) if (hit[id]) spells += (hit[id] * (1 + s.fx.spellPower)) / skillCooldown(s, id);
  const blocked = blockShare(s.armor, heft);
  // Fury is worth about a third of its top value over a fight; reflect pays out on what armor stops.
  const offense = s.power * (hits + spells) * (1 + s.fx.fury * 0.35) * (1 + s.fx.reflect * blocked * 0.4);
  const life = s.maxHp * (1 + s.fx.roomWard * 2) + s.regen * 30 + offense * s.fx.leech * 20;
  const defense = life / ((1 - blocked) * (1 - s.fx.avoid));
  return offense * defense;
}

function ruleOfTower(g: Game): TowerRule | undefined {
  return TOWERS[g.run?.towerId ?? g.save.towerId].rule;
}

/** How big the usual hit counts against armor around the middle of the tower the bot is climbing. */
function heftOf(g: Game): number {
  return hitSize(floorDepth(TOWERS[g.run?.towerId ?? g.save.towerId], 7));
}

/**
 * Spend materials and gold as a sensible player would: the lowest line first,
 * so the gear rises evenly, then signature steps and reforges. Returns how
 * many things were bought.
 */
export function shop(g: Game): number {
  const c = hero(g);
  let bought = 0;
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
  for (const piece of PIECES) {
    while (buySig(g, piece)) bought++;
    while (reforge(g, piece)) bought++;
  }
  return bought;
}

/** Put each piece in the form that makes the build worth most, trying every combination (a mace wants armor, so pieces are not judged alone). */
export function chooseForms(g: Game) {
  const c = hero(g);
  let best = { ...c.form };
  let worth = buildWorth(c, heftOf(g), ruleOfTower(g));
  for (const weapon of formsOf(c.classId, 'weapon')) {
    for (const offhand of formsOf(c.classId, 'offhand')) {
      for (const armor of formsOf(c.classId, 'armor')) {
        const form = { weapon: weapon.id, offhand: offhand.id, armor: armor.id };
        const w = buildWorth({ ...c, form }, heftOf(g), ruleOfTower(g));
        if (w > worth * 1.001) {
          best = form;
          worth = w;
        }
      }
    }
  }
  for (const piece of PIECES) if (c.form[piece] !== best[piece]) setForm(g, piece, best[piece]);
}

/** What a sensible player does at the gate: buy levels and training, spend skill and stat points, buy what the materials allow, take the forms that suit. */
export function manage(g: Game) {
  const c = hero(g);
  spendXp(g);
  spendSkillPoints(g);
  // Spread every point the way this tower's order says (points move freely).
  const total = c.points.health + c.points.armor + c.points.power + c.points.speed + unspentPoints(c);
  const target = spreadOf(orderFor(c.classId, g.run?.towerId ?? g.save.towerId), total);
  for (const stat of STAT_IDS) while (c.points[stat] > target[stat] && allocate(g, stat, -1));
  for (const stat of STAT_IDS) while (c.points[stat] < target[stat] && unspentPoints(c) > 0 && allocate(g, stat, 1));
  shop(g);
  chooseForms(g);
}

export interface BotResult {
  cleared: boolean;
  /** Seconds spent climbing (time waiting at the gate is not counted). */
  seconds: number;
  runs: number;
  level: number;
  best: number;
  /** Run number, minutes played and level when each floor was first reached. */
  reached: Record<number, { run: number; minutes: number; level: number }>;
}

/**
 * Play one tower until it is cleared or the time budget runs out. `onReach` is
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
  while (t < maxSeconds && !progress.cleared) {
    if (g.run!.phase === 'gate') {
      onGate?.(g, t, 'arrive');
      manage(g);
      onGate?.(g, t, 'leave');
      beginClimb(g);
    }
    step(g, dt);
    t += dt;
    if (reached[progress.best] === undefined) {
      reached[progress.best] = { run: g.save.runCount - startRuns, minutes: t / 60, level: hero(g).level };
      onReach?.(progress.best, g);
    }
  }
  return { cleared: progress.cleared, seconds: t, runs: g.save.runCount - startRuns, level: hero(g).level, best: progress.best, reached };
}

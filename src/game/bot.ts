/**
 * The balance bot: plays a climber by its own rules of thumb (points by `ORDER`,
 * skills by `BOT_PICKS`, gear by `buildWorth`) for the balance and progression checks.
 * Nothing in the UI may use it.
 */

import { GEAR_LINES, SKILLS, SKILL_ROWS, TOWERS, TOWER_ORDER, blockShare, floorDepth, formsOf, hitSize } from './data';
import type { CooldownSkillId, SkillId, TowerRule } from './data';
import { allocate, beginClimb, buyRank, buySig, resetTree, cleaveEvery, enterTower, hero, heroStats, levelUp, reforge, setForm, skillCooldown, tidySkills, skillNumbers, step, unspentPoints, uses } from './sim';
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

/** The first tower: what a tower not named in `ORDER` or `BOT_PICKS` falls back to. */
const FIRST = TOWER_ORDER[0];

/** Point orders laid over `ORDER` while measuring (the tuning suite's lens; never set by the game). */
let orderOverride: Partial<Record<ClassId, Record<string, StatId[]>>> = {};
export function overrideBotOrder(o: Partial<Record<ClassId, Record<string, StatId[]>>> | null) {
  orderOverride = o ?? {};
}

/** Skill picks laid over `BOT_PICKS` while measuring, per tower or `*` for every tower (the tuning suite's lens; never set by the game). */
let picksOverride: Partial<Record<ClassId, Record<string, SkillId[]>>> = {};
export function overrideBotPicks(o: Partial<Record<ClassId, Record<string, SkillId[]>>> | null) {
  picksOverride = o ?? {};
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

/** Damage of the timed skills, as a multiple of power (0 for those that do not hit). Keyed by skill, so a new one needs an entry. */
function spellHits(n: ReturnType<typeof skillNumbers>): Record<CooldownSkillId, number> {
  return { bash: n.bash, ember: n.ember, frost: n.frost, rend: n.rendCut, meteor: n.meteor, tomb: n.tomb, warcry: 0, ward: 0, secondwind: 0, bulwark: 0 };
}

/**
 * Which skill the bot chooses in each row of the tree, by tower: the first of
 * a row's skills listed here wins. A rule of thumb like buildWorth, checked
 * against forecasts of each row's two skills rather than worked out.
 */
export const BOT_PICKS: Record<ClassId, Record<string, SkillId[]>> = {
  knight: {
    crooked: ['bash', 'ironwill', 'secondwind', 'bulwark', 'rend'],
    fangs: ['bash', 'ironwill', 'secondwind', 'bulwark', 'rend'],
  },
  spellwright: {
    // Glacial Tomb over Frost Script: freezing the Bell Warden keeps the Spire's boss from becoming a wall.
    crooked: ['siphon', 'tomb', 'storm', 'lifebind', 'quicken'],
    fangs: ['siphon', 'tomb', 'storm', 'lifebind', 'quicken'],
    // The sea mends unless the enemy burns: Wildfire's burns hold it off.
    beacon: ['siphon', 'tomb', 'storm', 'lifebind', 'wildfire'],
    // The Needle's echoes lift every row; forecasts still put Siphon Verse (echoed hits leech too) and Storm Canto ahead.
  },
};

/** What the bot would need to play a class well: an empty list means it knows the class. */
export function botGaps(classId: ClassId): string[] {
  const gaps: string[] = [];
  if (!ORDER[classId]?.[FIRST]?.length) gaps.push('no point order in ORDER');
  const picks = BOT_PICKS[classId];
  if (!picks || !Object.keys(picks).length) gaps.push('no skill picks in BOT_PICKS');
  for (const id of Object.values(picks ?? {}).flat()) if (!SKILL_ROWS[classId].some((r) => r.skills.includes(id))) gaps.push(`BOT_PICKS names ${id}, which is not in the tree`);
  return gaps;
}

/**
 * Choose a skill in every open row of the tree that has none yet. A tower that
 * wants other picks than the ones made is worth a tree reset, as a sensible
 * player would pay for one on arriving there.
 */
function fillTree(g: Game) {
  const c = hero(g);
  const towerId = g.run?.towerId ?? g.save.towerId;
  const over = picksOverride[c.classId];
  const wanted = over?.[towerId] ?? over?.['*'] ?? BOT_PICKS[c.classId][towerId] ?? BOT_PICKS[c.classId][FIRST];
  const differs = c.skills.some((id) => SKILL_ROWS[c.classId].some((r, i) => i > 0 && r.skills.includes(id) && wanted.find((w) => r.skills.includes(w)) !== id));
  if (differs) resetTree(g);
  // What is chosen stays (the bot never pays for a reset); a row the list does not name gets its first skill.
  const rest = SKILL_ROWS[c.classId].map((r) => r.skills[0]);
  c.skills = tidySkills(c.classId, c.level, [...c.skills, ...wanted, ...rest]);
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
  if (uses(c, 'cleave')) hits *= (cleaveEvery(s) - 1 + skillNumbers().cleave) / cleaveEvery(s);
  if (uses(c, 'storm')) hits *= 1 + skillNumbers().storm / SKILLS.storm.nth!;
  let spells = 0;
  const hit: Partial<Record<string, number>> = spellHits(skillNumbers());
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

/** What a sensible player does at the gate: buy levels, spend points, buy what the materials allow, take the forms that suit. */
export function manage(g: Game) {
  const c = hero(g);
  // Every level the banked experience buys (a level is never worth holding back from).
  while (!levelUp(g));
  fillTree(g);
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
  /** Called after every step (the tuning suite's fight probe watches combat through it). */
  onStep?: (g: Game) => void,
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
    onStep?.(g);
    t += dt;
    if (reached[progress.best] === undefined) {
      reached[progress.best] = { run: g.save.runCount - startRuns, minutes: t / 60, level: hero(g).level };
      onReach?.(progress.best, g);
    }
  }
  return { cleared: progress.cleared, seconds: t, runs: g.save.runCount - startRuns, level: hero(g).level, best: progress.best, reached };
}

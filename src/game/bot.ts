/**
 * The balance bot: plays a climber by its own rules of thumb (points by `ORDER`,
 * skills by `BOT_SKILLS`, gear by `shop`, the rift by `feedRift`) for the balance and
 * progression checks, and after the last tower hunts the tainted, buys the Hunt's perks by
 * `BOT_PERKS` and tries the final boss (`autohunt`).
 * Nothing in the UI may use it.
 */

import { CLASS_SKILLS, FINAL_PHASES, ITEMS, RARITIES, GEAR_LINES, LEVEL_CAP, PERKS, PERK_IDS, SKILLS, SUMMIT, TOWERS, TOWER_ORDER, alterationsOf, trainCost, xpToNext } from './data';
import type { ItemEffect, ItemId, PerkId, SkillId } from './data';
import {
  activateWarp,
  allocate,
  attemptFinal,
  beginClimb,
  buyPerk,
  buyRank,
  enterTower,
  feedCraving,
  hero,
  buffedIds,
  itemKey,
  itemSlots,
  learn,
  parseItem,
  levelUp,
  perkPrice,
  perkRank,
  pointsOwned,
  rankUp,
  skillPoints,
  skillPointsInAll,
  skillRankProblem,
  restRift,
  setHunt,
  spendWarp,
  step,
  tierOf,
  tierUp,
  topUpCravings,
  train,
  trophyHome,
  unspentPoints,
  consumeItem,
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
    // Health up, armor given up: his armor is the least of what he has, and health keeps him through the long fights.
    ziggurat: ['health', 'power', 'speed', 'health', 'power', 'speed', 'health', 'health'],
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
    const training = c.trained < skillPointsInAll(c.classId) && hero(g).gold >= next.gold ? next.xp : Infinity;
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
  /** Each material fed to it. */
  mats: Record<string, number>;
}

/**
 * Whether the bot feeds the rift (`feedRift`). Off by default: the game's
 * pacing is pinned and tuned in game time without it (what it takes is
 * spare, but a spare material of an earlier tower could still have paid for
 * a later band). The balance report turns it on for the journeys that
 * measure the rift (docs/specs/time-magic.md, R17). A warp held is started
 * either way; that changes only the real time.
 */
let feedsRift = false;
export function botFeedsRift(on: boolean) {
  feedsRift = on;
}

/**
 * Whether the bot uses the items it finds (`consumeItems`). Off by default, like
 * the rift: the pacing is pinned and tuned without items, and
 * `scripts/items.cjs` plays journeys with it on to measure what they bring
 * (docs/specs/items.md).
 */
let usesItems = false;
export function botUsesItems(on: boolean) {
  usesItems = on;
}

/** The bot's rule of thumb for an item's worth when climbing deeper: a stat a little more than experience, and nothing for what only farms. */
const ITEM_WORTH: Record<ItemEffect, number> = { health: 1, armor: 0.8, power: 1, speed: 1.3, xp: 0.5, gold: 0.2, mats: 0.1, find: 0.05, taint: 0 };

/**
 * Keep the best items' buffs going, by `ITEM_WORTH`, as many as there are
 * places: the items it picks are set to auto-use, so the next one starts as
 * one runs out, and one is used now where none runs.
 */
export function consumeItems(g: Game) {
  const c = hero(g);
  const worth = (id: ItemId) => ITEMS[id].step * ITEM_WORTH[ITEMS[id].effect];
  const have = new Set<ItemId>([...buffedIds(c)]);
  for (const key of Object.keys(c.items.held)) {
    const id = parseItem(key)?.id;
    if (id) have.add(id);
  }
  const running = buffedIds(c);
  const free = itemSlots(c) - running.length;
  const picks = [...have].filter((id) => !running.includes(id) && worth(id) > 0).sort((a, b) => worth(b) - worth(a)).slice(0, Math.max(0, free));
  c.items.auto = [...running, ...picks];
  for (const id of picks) {
    const key = RARITIES.map((r) => itemKey(id, r)).reverse().find((k) => (c.items.held[k] ?? 0) > 0);
    if (key) consumeItem(c, key);
  }
}

export function newRiftTally(): RiftTally {
  return { warps: 0, mats: {} };
}

/**
 * Feed the rift as a player would, after the gear is bought: every craving
 * it shows, since it only craves what the gear can spare. Returns what was
 * fed.
 */
export function feedRift(g: Game, tally: RiftTally = newRiftTally()): RiftTally {
  const c = hero(g);
  topUpCravings(c);
  while (c.rift.cravings.length) {
    const id = c.rift.cravings[0].id;
    const given = feedCraving(c, 0);
    if (given <= 0) break;
    tally.mats[id] = (tally.mats[id] ?? 0) + given;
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
  const target = { ...spreadOf(orderFor(c.classId, g.run?.towerId ?? hero(g).towerId), total - wisdom - luck), wisdom, luck };
  for (const stat of POINT_IDS) while (c.points[stat] > target[stat] && allocate(g, stat, -1));
  for (const stat of POINT_IDS) while (c.points[stat] < target[stat] && unspentPoints(c) > 0 && allocate(g, stat, 1));
  shop(g);
  if (usesItems) consumeItems(g);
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
 * anything) and on leaving, with the seconds played in this tower so far;
 * `onStep` after every tick (the tuning suite's fight probe watches there).
 */
export function autoplay(
  g: Game,
  maxSeconds: number,
  towerId = hero(g).towerId,
  onReach?: (floor: number, g: Game) => void,
  onGate?: (g: Game, seconds: number, moment: 'arrive' | 'leave') => void,
  onStep?: (g: Game) => void,
): BotResult {
  const dt = 0.05;
  let t = 0;
  const startRuns = g.save.runCount;
  if (!g.run || g.run.towerId !== towerId) enterTower(g, towerId);
  const progress = hero(g).towers[towerId];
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
    onStep?.(g);
    t += dt;
    // Speed changes no outcome: the climb is the same, only the real time it takes is shorter.
    real += dt / g.save.speed;
    spendWarp(g.save, hero(g), dt);
    restRift(hero(g), dt);
    if (progress.cleared && clearedAt === Infinity) clearedAt = t;
    if (reached[progress.best] === undefined) {
      reached[progress.best] = { run: g.save.runCount - startRuns, minutes: t / 60, level: hero(g).level };
      onReach?.(progress.best, g);
    }
  }
  const farmSeconds = progress.cleared ? t - Math.min(t, clearedAt) : 0;
  return { cleared: progress.cleared, seconds: t, farmSeconds, realSeconds: real, rift, runs: g.save.runCount - startRuns, level: hero(g).level, best: progress.best, reached };
}

/**
 * The order the bot buys the Hunt's perks in: the nth mention of a perk is its rank n. Each keystone in the order of
 * the phase it answers, with the ranks it stands on and a little of everything between; past the list, whatever it
 * can pay for. A rule of thumb, like `ORDER`: check it before blaming the prices.
 */
export const BOT_PERKS: PerkId[] = [
  'eye', 'warding', 'bane', 'unshaken',
  'bane', 'thick', 'patience', 'thick', 'clean',
  'warding', 'sundering', 'bane', 'sundering', 'rending',
  'patience', 'steady', 'hexbreaker', 'steady', 'unweighed',
  'breath', 'warding', 'breath', 'bane', 'stillness',
];

/** What the bot wants next from the Hunt, in order: every listed rank not yet held, then every rank left of every perk. */
function perkWants(c: Character): PerkId[] {
  const wants: PerkId[] = [];
  const seen: Partial<Record<PerkId, number>> = {};
  for (const id of BOT_PERKS) {
    seen[id] = (seen[id] ?? 0) + 1;
    if (perkRank(c, id) < seen[id]! && !wants.includes(id)) wants.push(id);
  }
  for (const id of PERK_IDS) if (perkRank(c, id) < PERKS[id].max && !wants.includes(id)) wants.push(id);
  return wants;
}

/** One thing that happened on a hunt: something bought or something reached, and when. */
export interface HuntEvent {
  /** Seconds of climbing since the hunt began. */
  t: number;
  kind: 'level' | 'training' | 'gear' | 'perk' | 'phase' | 'cleared' | 'won';
  what: string;
}

export interface HuntResult {
  won: boolean;
  /** Seconds of climbing, attempts included. */
  seconds: number;
  events: HuntEvent[];
  /** The furthest phase of the final boss reached (0 before any attempt). */
  phase: number;
  attempts: number;
  /** Trophies gathered, by monster kind. */
  trophies: Record<string, number>;
  /** Hunt climbs by tower. */
  climbs: Record<string, number>;
}

/** Seconds of climbing between the bot's attempts on the final boss when nothing new was bought for it. */
const ATTEMPT_EVERY = 3600;
/** Every this many climbs the bot climbs the last tower without hunting, for the materials its last gear ranks take. */
const PLAIN_EVERY = 3;

/**
 * Play the endgame from a save with every tower cleared, as a player after the final boss would: hunt the tainted
 * in the tower that holds the trophies the next perk takes, buy perks by `BOT_PERKS` and everything else as
 * `manage` does, climb the last tower plainly now and then for its materials, and try the boss after every perk
 * bought for it (and at least every `ATTEMPT_EVERY`; never with `tries` off, to measure a climber at a given hour).
 * Ends with the boss's fall or the budget.
 */
export function autohunt(g: Game, maxSeconds: number, tries = true): HuntResult {
  const dt = 0.05;
  const c = hero(g);
  const last = TOWER_ORDER[TOWER_ORDER.length - 1];
  const events: HuntEvent[] = [];
  const trophies: Record<string, number> = {};
  const climbs: Record<string, number> = {};
  const huntsCleared = new Set<string>();
  let t = 0;
  let phase = 0;
  let attempts = 0;
  let lastAttempt = -Infinity;
  let fresh = true;
  let n = 0;
  let won = !!hero(g).towers[SUMMIT.id]?.cleared;
  const note = (kind: HuntEvent['kind'], what: string) => events.push({ t, kind, what });
  const gearRanks = () => GEAR_LINES[c.classId].reduce((sum, line) => sum + (c.ranks[line.id] ?? 0), 0) + PIECES.reduce((sum, p) => sum + tierOf(c, p), 0);
  /** Play until the climber stands at a gate again. */
  const playOut = () => {
    while (g.run!.phase !== 'gate' && t < maxSeconds) {
      step(g, dt);
      t += dt;
      restRift(c, dt);
    }
  };
  if (!g.run || g.run.phase !== 'gate') enterTower(g, last);
  while (t < maxSeconds && !won) {
    // What the last climb brought.
    const r = g.run!.result;
    if (r && !r.final) {
      for (const [type, count] of Object.entries(r.trophies ?? {})) trophies[type] = (trophies[type] ?? 0) + count;
      if (r.outcome === 'cleared' && hero(g).hunt?.[r.towerId] && !huntsCleared.has(r.towerId)) {
        huntsCleared.add(r.towerId);
        note('cleared', `a hunt through ${TOWERS[r.towerId].name}`);
      }
    }
    // Buy what there is to buy, and note each thing.
    const before = { level: c.level, trained: c.trained, gear: gearRanks() };
    manage(g);
    for (let i = before.level; i < c.level; i++) note('level', `level ${i + 1}`);
    for (let i = before.trained; i < c.trained; i++) note('training', 'a skill point');
    for (let i = before.gear; i < gearRanks(); i++) note('gear', 'a gear rank');
    for (let again = true; again; ) {
      again = false;
      for (const id of perkWants(c)) {
        if (!buyPerk(g, id)) continue;
        note('perk', `${PERKS[id].name} ${perkRank(c, id)}${PERKS[id].kind === 'rank' ? '' : ` (${PERKS[id].kind})`}`);
        fresh = true;
        again = true;
        break;
      }
    }
    // Try the boss when something new was bought for it, or it has been a while.
    if (tries && (fresh || t - lastAttempt >= ATTEMPT_EVERY)) {
      fresh = false;
      lastAttempt = t;
      if (attemptFinal(g)) {
        attempts++;
        playOut();
        const record = hero(g).towers[SUMMIT.id];
        const reached = record?.cleared ? FINAL_PHASES.length + 1 : (record?.phase ?? 1);
        for (let p = Math.max(phase, 1) + 1; p <= Math.min(reached, FINAL_PHASES.length); p++) note('phase', `phase ${p}, ${FINAL_PHASES[p - 1].name}`);
        phase = Math.max(phase, Math.min(reached, FINAL_PHASES.length));
        if (record?.cleared) {
          won = true;
          note('won', 'the final boss');
          break;
        }
        continue;
      }
    }
    // Where to climb next: the last tower plainly now and then, otherwise where the next perk's trophies are.
    n++;
    let towerId = last;
    let hunt = true;
    if (n % PLAIN_EVERY === 0) hunt = false;
    else {
      // The tower holding what the next perk is shortest of. (Working on two perks at once, every other hunt, was
      // tried: the keystones then came out of order and one seed stood still, so the bot keeps to one.)
      const want = perkWants(c)[0];
      const short =
        want &&
        perkPrice(want, perkRank(c, want) + 1)
          .trophies.map(([type, need]) => ({ type, short: (need - (c.trophies?.[type] ?? 0)) / need }))
          .filter((x) => x.short > 0)
          .sort((x, y) => y.short - x.short)[0];
      if (short) towerId = trophyHome(short.type)?.towerId ?? last;
      else if (g.run!.towerId !== SUMMIT.id) towerId = g.run!.towerId;
    }
    if (g.run!.towerId !== towerId) enterTower(g, towerId);
    setHunt(g, towerId, hunt);
    if (hunt) climbs[towerId] = (climbs[towerId] ?? 0) + 1;
    manage(g);
    beginClimb(g);
    playOut();
  }
  for (const id of TOWER_ORDER) setHunt(g, id, false);
  return { won, seconds: t, events, phase, attempts, trophies, climbs };
}

/**
 * The balance bot: plays a climber by its own rules of thumb (points by `ORDER`,
 * skills by `BOT_SKILLS`, gear by `shop`, the rift by `feedRift`) for the balance and
 * progression checks, and after the last tower hunts the tainted, buys the Hunt's perks by
 * `BOT_PERKS` and tries the final boss (`autohunt`).
 * Nothing in the UI may use it.
 */

import { BLOOD_SUMMIT, CLASS_SKILLS, FINAL_PHASES, GEAR_LINES, PERKS, PERK_IDS, SKILLS, SUMMIT, TOWERS, TOWER_ORDER, SET_ONE_ORDER, alterationsOf, trainCost, xpToNext } from './data';
import type { PactId, PerkId, PotionId, SkillId } from './data';
import { POTIONS, POTION_IDS, RESEARCH_BATCH } from './data';
import {
  activateWarp,
  allocate,
  bandsOpen,
  canPay,
  attemptFinal,
  towerOpen,
  beginClimb,
  buyPerk,
  buyRank,
  enterTower,
  feedCraving,
  hero,
  learn,
  levelUp,
  nextRank,
  perkPrice,
  perkRank,
  pieceCap,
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
  tierWaitsOn,
  topUpCravings,
  train,
  trophyHome,
  unspentPoints,
  levelCap,
  botPenta,
  bind,
  bindProblem,
  charOf,
  alchemyOpen,
  discoveries,
  research,
  researchTier,
  passesTo,
  passesOf,
  brew,
  brewCost,
  brewProblem,
  brewing,
  condense,
  condensable,
  gearNeeds,
  goldNeeds,
  knowPrice,
  setKeep,
  tickMerchant,
  moonRisen,
  huntShown,
  trade,
  tradeProblem,
  offerSides,
  sendAway,
} from './sim';
import type { BoonId, Character, ClassId, Game, Penta, Save, StatId } from './types';
import { simulate } from './forecast';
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
  // Armor given up: he has little of it (checked with `scripts/tune.cjs leans`). Power first in the Spire, speed
  // from the Fangs on, where his skills coming round sooner beat a bigger shot.
  hunter: {
    crooked: ['power', 'health', 'speed', 'power'],
    fangs: ['speed', 'power', 'health', 'speed'],
    beacon: ['speed', 'power', 'health', 'speed'],
    ziggurat: ['speed', 'power', 'health', 'speed'],
    needle: ['speed', 'power', 'health', 'speed'],
  },
  // Close to even: played from the Beacon's door, no lean moved him by more than luck does (`scripts/tune.cjs leans`).
  clown: {
    crooked: ['power', 'health', 'speed', 'armor'],
    ziggurat: ['speed', 'power', 'health', 'speed'],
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
  hunter: ['tithe', 'hallowed', 'volley', 'flash', 'beads', 'hallowed', 'tumble', 'volley', 'ground', 'heartseeker', 'lastrites'],
  // Rubber Bones before the Fangs' venom. Of six orders played through the first five towers none was quicker by more
  // than luck; with Clown Car or Take a Bow early, or Pratfall, he was slower.
  clown: ['applause', 'custard', 'rubber', 'encore', 'cannon', 'seltzer', 'pratfall', 'custard', 'clowncar', 'cannon', 'cushion', 'peel'],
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
    const level = c.level >= levelCap(c) ? Infinity : xpToNext(c.level);
    const next = trainCost(c.trained, c.level);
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
 * rises evenly. A line that waits only on gold or on its material keeps
 * them: the soft lines are cheaper (`LineDef.price`), and buying past it
 * would let them run ahead of the big stats on what the big stats were
 * waiting for (a cheap Point took every Black Glass Edge was saving for).
 * Returns how many things were bought.
 */
export function shop(g: Game): number {
  const c = hero(g);
  let bought = 0;
  for (const piece of PIECES) {
    while (tierUp(g, piece)) bought++;
  }
  for (let again = true; again; ) {
    again = false;
    // The lowest first; at the same rank the dearer line (the big stats) first.
    const lines = [...GEAR_LINES[c.classId]].sort((a, b) => (c.ranks[a.id] ?? 0) - (c.ranks[b.id] ?? 0) || b.price - a.price);
    const kept = new Set<string>();
    for (const line of lines) {
      const next = nextRank(c, line.id);
      if (next && kept.has(next.mat)) continue;
      if (buyRank(g, line.id)) {
        bought++;
        again = true;
        break;
      }
      const wait = waitsOn(c, line.id);
      if (wait === 'gold') break;
      if (wait) kept.add(wait);
    }
  }
  return bought;
}

/** What a line's next rank waits on when nothing else stands in its way: its gold, its material (by id), or null. */
function waitsOn(c: Character, lineId: string): string | null {
  const next = nextRank(c, lineId);
  const line = GEAR_LINES[c.classId].find((l) => l.id === lineId);
  if (!next || !line || next.band > bandsOpen(c) || next.rank > pieceCap(c, line.piece)) return null;
  if (next.rares > 0 && canPay(c, next.band, 'rare') < next.rares) return null;
  if (canPay(c, next.band, line.role) < next.n) return next.mat;
  return c.gold < next.gold ? 'gold' : null;
}

/**
 * Whether the bot deals with the merchant (`botMerchant`). Off unless a script asks, to measure him: he is an
 * active mechanic, and the pacing is held for the mostly idle player (the owner's call, 2026-12-20).
 */
let usesMerchant = false;
export function botUsesMerchant(on: boolean) {
  usesMerchant = on;
}

/** How often the bot looks in at the stall, in minutes of climbing: a player who plays on does not meet every visit. */
const BOT_LOOK_MINUTES = 60;
/** While hunting, the bot meets every visit: the hunt's gold has little else to go to. */
const BOT_HUNT_LOOK_MINUTES = 30;
const sinceLook = new WeakMap<Character, number>();

/**
 * The bot at the merchant's stall, as a player who looks in about once an hour (`BOT_LOOK_MINUTES`): his clock runs for the game seconds
 * since the last look (`tickMerchant`, on his own luck, so no climb's dice move); it sells him what the gear
 * will never want (held beyond `gearNeeds`), then takes his offers of what a line's next rank is short of while
 * the gold that rank asks stays in hand, and, when he was here, sends him away for a new stall.
 */
export function botMerchant(c: Character, seconds: number, every = BOT_LOOK_MINUTES) {
  if (!usesMerchant) return;
  tickMerchant(c, seconds);
  const m = c.merchant;
  const since = (sinceLook.get(c) ?? Infinity) + seconds;
  sinceLook.set(c, since);
  if (!m || m.away > 0 || since < every * 60 || moonRisen(c)) return;
  sinceLook.set(c, 0);
  const needs = gearNeeds(c);
  const spare = (mat: string, n: number) => mat !== 'gold' && (c.mats[mat] ?? 0) - n >= (needs[mat] ?? 0);
  for (const o of m.offers) {
    if (o.kind !== 'buys' && o.kind !== 'clear') continue;
    while (!tradeProblem(c, o.id) && offerSides(c, o).give.every((s) => spare(s.mat, s.n))) trade(c, o.id);
  }
  // What the next ranks wait on: the material short, and the gold its rank asks.
  const short = new Map<string, { n: number; gold: number }>();
  for (const line of GEAR_LINES[c.classId]) {
    const next = nextRank(c, line.id);
    if (!next || next.band > bandsOpen(c) || next.rank > pieceCap(c, line.piece)) continue;
    const want = (mat: string, n: number) => {
      if ((c.mats[mat] ?? 0) >= n) return;
      const was = short.get(mat);
      short.set(mat, { n: Math.max(n, was?.n ?? 0), gold: Math.max(next.gold, was?.gold ?? 0) });
    };
    want(next.mat, next.n);
    if (next.rares > 0) want(next.rare, next.rares);
  }
  // While the Hunt is on, the gold of the next perks it wants stays in hand too.
  const perkGold = !huntShown(c) ? 0 : perkWants(c).slice(0, 3).reduce((sum, id) => sum + perkPrice(id, perkRank(c, id) + 1).gold, 0);
  for (const o of m.offers) {
    if (o.kind !== 'sells' && o.kind !== 'swap' && o.kind !== 'find') continue;
    const need = short.get(o.mat);
    if (!need) continue;
    while ((c.mats[o.mat] ?? 0) < need.n && !tradeProblem(c, o.id)) {
      const give = offerSides(c, o).give;
      const gold = give.find((s) => s.mat === 'gold')?.n ?? 0;
      if (c.gold - gold < need.gold + perkGold || !give.every((s) => s.mat === 'gold' || spare(s.mat, s.n))) break;
      trade(c, o.id);
    }
  }
  sendAway(c);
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
export function manage(g: Game, pact = true) {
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
  brewSpare(c);
  if (c.penta) {
    botPenta(c.penta);
    if (pact) pickPact(g);
  }
}

/** The recipes the bot researches and brews: those that fight (`brewSpare`), pale only (set two's pins count no moon form). */
const BOT_BREWS = POTION_IDS.filter((id) => !POTIONS[id].pale && !['drops', 'gold', 'xp'].includes(POTIONS[id].gives));
/** Potions the bot keeps on the shelf of each recipe, those brewing counted, before it stops brewing it. */
const BOT_SHELF = 4;
/** The share of its gold the bot spends on knowledge at the cap. */
const BOT_ALCHEMY_GOLD = 0.25;

/**
 * The bot's alchemy (docs/specs/alchemy.md): it brews only from what nothing else of its wants: experience once every
 * level and training is bought, gold beyond what the gear and training still take (`goldNeeds`), and materials
 * beyond what the gear still takes (`gearNeeds`). In the first set that is nothing, so its pacing is as before; at
 * the moon's cap it is the pile. It keeps every recipe it has up until its shelf runs dry; from then on it leaves that
 * one be, where a player's climber drinks again (`keepUp`, the game's own: the pacing was fitted without it).
 */
function brewSpare(c: Character) {
  if (!alchemyOpen(c)) return;
  const xpLeft = c.level < levelCap(c) || c.trained < skillPointsInAll(c.classId);
  const price = knowPrice(c);
  // At the cap the bot is short of gold for the gear far ahead (`goldNeeds` counts it all), as a player is not: it
  // gives the alchemist a quarter of its gold, or what the gear does not want, whichever is more.
  const gold = Math.max(c.gold - goldNeeds(c), c.gold * BOT_ALCHEMY_GOLD);
  if (!xpLeft) {
    const n = Math.min(condensable(c), Math.floor(Math.max(0, gold) / price.gold));
    if (n > 0) condense(c, n);
  }
  const needs = gearNeeds(c);
  const spare = (m: string) => (c.mats[m] ?? 0) - (needs[m] ?? 0);
  // The bot reads the book's table (a player researches by guess and hint): it researches each recipe it lacks
  // once that recipe's reagents are spare, one research at a time. It leaves the drinks for drops, gold and
  // experience alone: they speed what a climber earns rather than how it fights, and the pacing is tuned without
  // them (with them the Hunter's all-speed split beat an even one, splits.test.ts).
  if (!c.alchemy?.research) {
    const known = c.alchemy?.known ?? [];
    // A recipe is taught once each reagent's first tier is full: the bot researches those of a recipe it lacks that
    // are not there yet, a pass at a time, and goes no further (the tiers past the first are a player's choice).
    // It puts in every pass the first tier still takes at once, as a player with Repeat on does.
    const lacking = (id: PotionId) => Object.keys(POTIONS[id].mats).filter((m) => researchTier(c, m) < 1);
    const left = (id: PotionId) => Math.max(...lacking(id).map((m) => passesTo(m, 1) - passesOf(c, m)));
    const next = BOT_BREWS.find((id) => discoveries(known, Object.keys(POTIONS[id].mats)).includes(id) && lacking(id).every((m) => spare(m) >= RESEARCH_BATCH * left(id)));
    if (next) research(c, lacking(next).filter((m) => passesTo(m, 1) - passesOf(c, m) === left(next)), left(next));
  }
  for (const id of BOT_BREWS) {
    const cost = brewCost(id);
    const enough = () => Object.entries(cost.mats).every(([m, n]) => spare(m) >= n);
    while ((c.alchemy?.shelf[id] ?? 0) + brewing(c, id) < BOT_SHELF && enough() && !brewProblem(c, id)) brew(c, id);
    if ((c.alchemy?.shelf[id] ?? 0) > 0 && !c.alchemy?.keep[id]) setKeep(c, id, true);
  }
}

/**
 * The pacts the bot tries, in this order (a later one must beat the one before by `PACT_MARGIN`). Measured (Blood
 * Moon round 2, QA balance T4) as rooms gained over no pact, each alone at its middle roll, 48 paired climbs from
 * each class's doors of the Blood Fangs to the Blood Needle: Dread +0.7, Tidebound +0.7, Balance +0.6, Covenant +0.6,
 * Bloodthorn +0.45, Snare +0.45, Pressure +0.4, Requiem +0.3, Judgement +0.3, then about nothing (Noon, the old
 * second, +0.01). A pact's roll and the tower move these by a room either way, so the bot weighs what it is offered.
 */
const BOT_PACTS: PactId[] = ['dread', 'tidebound', 'balance', 'covenant', 'bloodthorn', 'snare', 'pressure', 'requiem', 'judgement', 'hunger', 'dirge', 'noon', 'stillness', 'undertow', 'tithe'];
/** Climbs each offered pact is forecast on when the bot weighs them (`pickPact`). */
const PACT_CLIMBS = 24;
/** Rooms a pact must add over the one before it in `BOT_PACTS`' order (or the one bound) to be bound instead: luck and soul. */
const PACT_MARGIN = 0.15;
/** What the bot last weighed for each board: the tower and the pacts offered (a new answer or a new tower weighs again). */
const pactsWeighed = new WeakMap<Penta, string>();

/**
 * Bind the pact that takes the climber deepest here, of those offered: each is forecast on the same climbs in the
 * tower the climber stands at (QA balance T4: a fixed order bound Noon at the Needle's door, worth nothing in its
 * halls). Only when a demon answers or the climber moves on, so it costs little.
 */
function pickPact(g: Game) {
  const c = hero(g);
  const p = c.penta;
  if (!p?.pacts?.length) return;
  const towerId = g.run?.towerId ?? c.towerId;
  const key = `${towerId} ${JSON.stringify(p.pacts)}`;
  if (pactsWeighed.get(p) === key) return;
  pactsWeighed.set(p, key);
  const depthWith = (id: PactId): number => {
    const save = JSON.parse(JSON.stringify(g.save)) as Save;
    const q = charOf(save)!.penta!;
    q.bound = id;
    q.rev += 1;
    const t = simulate(save, { towerId, climbs: PACT_CLIMBS });
    return t.depth[0] / t.climbs;
  };
  const offered = BOT_PACTS.filter((id) => p.pacts!.some((x) => x.id === id));
  let best = p.bound && offered.includes(p.bound) ? p.bound : undefined;
  let bestDepth = best ? depthWith(best) : -Infinity;
  for (const id of offered) {
    if (id === best || bindProblem(p, id)) continue;
    const depth = depthWith(id);
    if (depth > bestDepth + (best ? PACT_MARGIN : 0)) {
      best = id;
      bestDepth = depth;
    }
  }
  if (best && best !== p.bound) bind(p, best);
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
 * The earlier tower a climber standing at tower `index` (from 0) should go back to: a piece with every line at its
 * tier's top waits on that tower's boss drop (`tierWaitsOn`), so nothing more of it can be bought until the boss
 * falls again. What a player is told on the Gear page ("Go there"). Null when nothing waits on an earlier tower.
 */
export function goBackFor(c: Character, index: number): string | null {
  for (const piece of PIECES) {
    const id = tierWaitsOn(c, piece);
    if (!id || TOWER_ORDER.indexOf(id) >= index) continue;
    if (GEAR_LINES[c.classId].filter((l) => l.piece === piece).every((l) => (c.ranks[l.id] ?? 0) >= pieceCap(c, piece))) return id;
  }
  return null;
}

/**
 * At the gate, go back to an earlier tower for a tier a piece waits on (`goBackFor`), and come home once it is
 * bought. The climb is the same bot either way; only the tower changes.
 */
export function wayBack(g: Game, home: string) {
  const back = goBackFor(hero(g), TOWER_ORDER.indexOf(home));
  const want = back ?? home;
  if (g.run?.towerId !== want) enterTower(g, want);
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
  // The last tower of a set farms no tiers: the next set opens with the final boss, not with this boss's drops.
  const farm = TOWERS[TOWER_ORDER[index + 1]]?.requires === towerId;
  let clearedAt = progress.cleared ? 0 : Infinity;
  const done = () => progress.cleared && (!farm || tiered(hero(g), index) || t - clearedAt >= FARM_SECONDS);
  const rift = newRiftTally();
  let real = 0;
  let lastLook = 0;
  while (t < maxSeconds && !done()) {
    if (g.run!.phase === 'gate') {
      onGate?.(g, t, 'arrive');
      botMerchant(hero(g), t - lastLook);
      lastLook = t;
      manage(g);
      wayBack(g, towerId);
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

/** What the bot's grind for the Blood Moon's final boss came to (`autofinal`). */
export interface FinalResult {
  won: boolean;
  /** Seconds of climbing, attempts included. */
  seconds: number;
  attempts: number;
  /** Each attempt: the seconds of climbing before it and the share of the boss's health it took. */
  tries: { t: number; share: number }[];
}

/**
 * Play from the Blood Needle's clear to the fall of the Blood Moon's final boss: climb the Blood Needle, buying
 * as `manage` does (levels, gear, the Pentagram's stones and its pact), and try the boss at the start and every
 * `every` seconds of climbing after. `onGate` is called at each visit to a gate, before and after the bot manages
 * (a measurement may hold the Pentagram back there). Ends with the boss's fall or the budget.
 */
export function autofinal(g: Game, maxSeconds: number, every = ATTEMPT_EVERY, onGate?: (g: Game) => void): FinalResult {
  const dt = 0.05;
  const summit = BLOOD_SUMMIT.id;
  const home = BLOOD_SUMMIT.requires!;
  const tries: FinalResult['tries'] = [];
  let t = 0;
  let lastAttempt = -Infinity;
  const playOut = () => {
    while (g.run!.phase !== 'gate' && t < maxSeconds) {
      step(g, dt);
      t += dt;
      restRift(hero(g), dt);
    }
  };
  // At a gate: buy what there is to buy. The pact is weighed at the summit's gate alone, against this fight, and
  // kept while farming: a player bound for the boss does not rebind for every climb between.
  const atGate = (pact: boolean) => {
    onGate?.(g);
    manage(g, pact);
    onGate?.(g);
  };
  if (!towerOpen(g, summit)) return { won: false, seconds: 0, attempts: 0, tries };
  while (t < maxSeconds && !hero(g).towers[summit]?.cleared) {
    if (t - lastAttempt >= every) {
      lastAttempt = t;
      if (!enterTower(g, summit)) break;
      atGate(true);
      beginClimb(g);
      playOut();
      tries.push({ t, share: g.run!.result?.final?.share ?? 0 });
      continue;
    }
    if (g.run?.towerId !== home || g.run.phase !== 'gate') enterTower(g, home);
    atGate(false);
    beginClimb(g);
    playOut();
  }
  return { won: !!hero(g).towers[summit]?.cleared, seconds: t, attempts: tries.length, tries };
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
  const last = SUMMIT.requires!;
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
  let lastLook = 0;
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
    botMerchant(c, t - lastLook, BOT_HUNT_LOOK_MINUTES);
    lastLook = t;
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
  for (const id of SET_ONE_ORDER) setHunt(g, id, false);
  return { won, seconds: t, events, phase, attempts, trophies, climbs };
}

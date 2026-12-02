import { SKILLS, TOWERS, blockShare, classTree, rankCost, skillSlots } from './data';
import { allocate, beginClimb, buyItem, buyPrice, buyRank, canUse, cleaveEvery, enterTower, equipItem, hero, heroStats, itemSlot, rankProblem, skillChoices, skillKnown, skillCooldown, skillNumbers, step, unspentPoints } from './sim';
import type { Character, ClassId, Game, Item, StatId } from './types';
import { SLOTS } from './types';

/**
 * How the bot spreads its points, round and round. Checked against forecasts of
 * every split in quarters: the knight does best spread evenly, the spellwright
 * leaning on power with some speed for her spells.
 */
const ORDER: Record<string, StatId[]> = {
  knight: ['health', 'power', 'armor', 'speed', 'health', 'power'],
  spellwright: ['power', 'health', 'speed', 'power', 'health', 'armor'],
};

/** Damage of the timed skills, as a multiple of power, with the tree counted. */
function spellHits(n: ReturnType<typeof skillNumbers>): Record<string, number> {
  return { bash: n.bash, ember: n.ember, frost: n.frost, rend: n.rendCut, meteor: n.meteor, tomb: n.tomb };
}

/**
 * Which skills the bot keeps in its slots, best first. A rule of thumb like
 * buildWorth, checked against the pacing test rather than worked out.
 */
const SKILL_ORDER: Record<string, string[]> = {
  knight: ['cleave', 'bash', 'ironwill', 'secondwind', 'unbroken', 'bulwark', 'laststand', 'warcry', 'rend', 'executioner', 'riposte'],
  spellwright: ['ember', 'ward', 'frost', 'siphon', 'storm', 'lifebind', 'tomb', 'quicken', 'meteor', 'wildfire', 'mirror'],
};

/** What the bot would need to play a class well: an empty list means it knows the class. */
export function botGaps(classId: ClassId): string[] {
  const gaps: string[] = [];
  if (!ORDER[classId]?.length) gaps.push('no point order');
  const order = SKILL_ORDER[classId] ?? [];
  for (const skill of Object.values(SKILLS)) if (skill.classId === classId && !order.includes(skill.id)) gaps.push(`skill ${skill.id} is not in SKILL_ORDER`);
  return gaps;
}

/** Spend skill points and tree XP, then fill the skill slots in the bot's order. */
function useTree(g: Game) {
  const c = hero(g);
  const nodes = classTree(c.classId);
  // Skill points go to the open skill the bot rates highest; XP to the cheapest rank on offer.
  const rated = nodes.filter((n) => n.kind === 'skill').sort((a, b) => SKILL_ORDER[c.classId].indexOf(a.id) - SKILL_ORDER[c.classId].indexOf(b.id));
  for (let guard = 0; guard < 100; guard++) {
    const skill = rated.find((n) => !rankProblem(c, n.id));
    if (skill) {
      buyRank(g, skill.id);
      continue;
    }
    // The cheapest rank on offer, so XP is spread over the tree rather than hoarded.
    const minors = nodes.filter((n) => n.kind === 'minor' && !rankProblem(c, n.id));
    if (!minors.length) break;
    minors.sort((a, b) => rankCost(a, c.tree[a.id] ?? 0) - rankCost(b, c.tree[b.id] ?? 0));
    buyRank(g, minors[0].id);
  }
  const known = skillChoices(c);
  c.skills = SKILL_ORDER[c.classId].filter((id) => known.includes(id) && skillKnown(c, id)).slice(0, skillSlots(c.level));
}

/**
 * A rough worth of a whole build: how fast it kills times how much it can take.
 * The bot has no other way to tell item kinds apart, since no item is simply
 * "better". It is a rule of thumb for a sensible player, not something the
 * game shows anyone.
 */
export function buildWorth(c: Character, venom: boolean): number {
  const s = heroStats(c);
  let hits = s.speed * (1 + (s.crit / 100) * (1 + s.fx.critDamage));
  if (c.skills.includes('cleave')) hits *= (cleaveEvery(s) - 1 + skillNumbers(s).cleave) / cleaveEvery(s);
  if (c.skills.includes('storm')) hits *= 1 + skillNumbers(s).storm / 5;
  let spells = 0;
  const hit = spellHits(skillNumbers(s));
  for (const id of c.skills) if (hit[id]) spells += (hit[id] * (1 + s.fx.spellPower)) / skillCooldown(s, id);
  const blocked = blockShare(s.armor);
  // Fury is worth about a third of its top value over a fight; reflect pays out on what armor stops.
  const offense = s.power * (hits + spells) * (1 + s.fx.fury * 0.35) * (1 + s.fx.reflect * blocked * 0.4);
  const life = s.maxHp * (1 + s.fx.roomWard * 2) + s.regen * 30 + offense * s.fx.leech * 20;
  const defense = (life / ((1 - blocked) * (1 - s.fx.avoid))) * (venom ? 1 + 0.15 * s.fx.antivenom : 1);
  return offense * defense;
}

function venomous(g: Game): boolean {
  return TOWERS[g.run?.towerId ?? g.save.towerId].theme === 'fangs';
}

/** The build's worth with `item` worn in its slot. */
function worthWith(g: Game, item: Item): number {
  const c = hero(g);
  return buildWorth({ ...c, equipment: { ...c.equipment, [itemSlot(item)]: item } }, venomous(g));
}

/** Put on whatever in the collection makes the build worth most, slot by slot. */
function wearWhatSuits(g: Game) {
  const c = hero(g);
  // Twice over, because the best pick for one slot can depend on another (a mace wants armor).
  for (let pass = 0; pass < 2; pass++) {
    for (const slot of SLOTS) {
      let best: Item | null = null;
      let worth = buildWorth(c, venomous(g));
      for (const item of g.save.collection) {
        if (itemSlot(item) !== slot || !canUse(item, c.classId)) continue;
        const w = worthWith(g, item);
        if (w > worth * 1.001) {
          best = item;
          worth = w;
        }
      }
      if (best) equipItem(g, best.id);
    }
  }
}

/** What a sensible player does at the gate: spend points, wear what suits, shop. */
export function manage(g: Game) {
  const c = hero(g);
  useTree(g);
  let n = c.points.health + c.points.armor + c.points.power + c.points.speed;
  while (unspentPoints(c) > 0) {
    const order = ORDER[c.classId];
    allocate(g, order[n % order.length], 1);
    n++;
  }
  wearWhatSuits(g);
  // Buy the offers that lift the build most for their price, as long as one clearly does.
  for (let guard = 0; guard < 6; guard++) {
    const now = buildWorth(c, venomous(g));
    const offers = g.save.shop
      .filter((item) => canUse(item, c.classId) && buyPrice(item) <= g.save.gold)
      .map((item) => ({ item, gain: worthWith(g, item) / now - 1 }))
      .filter((o) => o.gain > 0.03)
      .sort((a, b) => b.gain / buyPrice(b.item) - a.gain / buyPrice(a.item));
    if (!offers.length || !buyItem(g, offers[0].item.id)) break;
    wearWhatSuits(g);
  }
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
 * called the moment a floor is first reached, with the game as it stands.
 */
export function autoplay(g: Game, maxSeconds: number, towerId = g.save.towerId, onReach?: (floor: number, g: Game) => void): BotResult {
  const dt = 0.05;
  let t = 0;
  const startRuns = g.save.runCount;
  if (!g.run || g.run.towerId !== towerId) enterTower(g, towerId);
  const progress = g.save.towers[towerId];
  const reached: BotResult['reached'] = {};
  while (t < maxSeconds && !progress.cleared) {
    if (g.run!.phase === 'gate') {
      manage(g);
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

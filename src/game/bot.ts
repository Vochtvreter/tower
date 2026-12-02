import { SKILL_ROWS, TOWERS, blockShare } from './data';
import { allocate, beginClimb, buyItem, buyPrice, canUse, temperItem, temperPrice, tempered, cleaveEvery, enterTower, equipItem, hero, heroStats, itemSlot, skillCooldown, tidySkills, skillNumbers, step, unspentPoints } from './sim';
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

/** Damage of the timed skills, as a multiple of power. */
function spellHits(n: ReturnType<typeof skillNumbers>): Record<string, number> {
  return { bash: n.bash, ember: n.ember, frost: n.frost, rend: n.rendCut, meteor: n.meteor, tomb: n.tomb };
}

/**
 * Which skill the bot chooses in each row of the tree, by tower: the first of
 * a row's skills listed here wins. A rule of thumb like buildWorth, checked
 * against forecasts of each row's two skills rather than worked out.
 */
export const BOT_PICKS: Record<string, Record<string, string[]>> = {
  knight: {
    crooked: ['bash', 'ironwill', 'secondwind', 'bulwark', 'rend'],
    fangs: ['bash', 'ironwill', 'secondwind', 'bulwark', 'rend'],
  },
  spellwright: {
    // Glacial Tomb over Frost Script: freezing the Bell Warden keeps the Spire's boss from becoming a wall.
    crooked: ['siphon', 'tomb', 'storm', 'lifebind', 'quicken'],
    fangs: ['siphon', 'tomb', 'storm', 'lifebind', 'quicken'],
  },
};

/** What the bot would need to play a class well: an empty list means it knows the class. */
export function botGaps(classId: ClassId): string[] {
  const gaps: string[] = [];
  if (!ORDER[classId]?.length) gaps.push('no point order in ORDER');
  const picks = BOT_PICKS[classId];
  if (!picks || !Object.keys(picks).length) gaps.push('no skill picks in BOT_PICKS');
  for (const id of Object.values(picks ?? {}).flat()) if (!SKILL_ROWS[classId].some((r) => r.skills.includes(id))) gaps.push(`BOT_PICKS names ${id}, which is not in the tree`);
  return gaps;
}

/** Choose a skill in every open row of the tree that has none yet. */
function useTree(g: Game) {
  const c = hero(g);
  const towerId = g.run?.towerId ?? g.save.towerId;
  const wanted = BOT_PICKS[c.classId][towerId] ?? BOT_PICKS[c.classId].crooked;
  // What is chosen stays (the bot never pays for a reset); a row the list does not name gets its first skill.
  const rest = SKILL_ROWS[c.classId].map((r) => r.skills[0]);
  c.skills = tidySkills(c.classId, c.level, [...c.skills, ...wanted, ...rest]);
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
  if (c.skills.includes('cleave')) hits *= (cleaveEvery(s) - 1 + skillNumbers().cleave) / cleaveEvery(s);
  if (c.skills.includes('storm')) hits *= 1 + skillNumbers().storm / 5;
  let spells = 0;
  const hit = spellHits(skillNumbers());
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
  // Then temper what it wears, the step that lifts the build most for its price first.
  for (let guard = 0; guard < 12; guard++) {
    const now = buildWorth(c, venomous(g));
    const steps = SLOTS.map((slot) => c.equipment[slot])
      .filter((item): item is Item => !!item)
      .map((item) => ({ item, price: temperPrice(item) }))
      .filter((s): s is { item: Item; price: number } => s.price !== null && s.price <= g.save.gold)
      .map((s) => ({ ...s, gain: worthWith(g, tempered(s.item)) / now - 1 }))
      .filter((s) => s.gain > 0.01)
      .sort((a, b) => b.gain / b.price - a.gain / a.price);
    if (!steps.length || !temperItem(g, steps[0].item.id)) break;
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

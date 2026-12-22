/**
 * The climber's stats, with the gear and the tower's rule, and what they
 * make of each skill (timings and the descriptions the UI shows).
 */

import { BASE_CRIT, CLASSES, CRIT_OVER, HASTE_OVER, GEAR_LINES, HASTE_CAP, tuningChanges, MAX_CRIT, pointShareOf, growthAt, SKILLS, SKILL_MAX_RANK, HIT_SIZE, STAT_CURVE, TEMPO_POWER, REAL_ARMOR, realArmor, weightOf, realHealth, dmgScaleOf, moonMeasure, moonSlowOf, MOON_FROM, blockShare, WEIGH, WEIGH_GEAR } from './data';
import type { LineDef, SkillId, TowerRule } from './data';
import type { Character, Game, HeroStats, Piece, StatId } from './types';
import { PIECES, STAT_IDS } from './types';
import { rankOf, ranked, skillNumbers, unhandled, wardGrowth } from './skills';
import { buyRank, gearTotals, nextRank, rankProblem, tierProblem, tierUp } from './gear';
import { leastStat, pactPowers, stonePowers } from './pentagram';
import { potionPowers } from './alchemy';
import { hero, moonRisen } from './character';

/**
 * The Weighing (the Ziggurat's rule): the stat with the most points, if one
 * has more than every other, and every stat that shares the fewest. An even
 * split tips nothing; leaning on one stat means giving another up, since
 * spreading the rest evenly only weighs them all down.
 */
export function weighedStats(points: Record<StatId, number>): { heavy: StatId | null; light: StatId[] } {
  const most = Math.max(...STAT_IDS.map((s) => points[s]));
  const least = Math.min(...STAT_IDS.map((s) => points[s]));
  if (most === least) return { heavy: null, light: [] };
  const top = STAT_IDS.filter((s) => points[s] === most);
  return { heavy: top.length === 1 ? top[0] : null, light: STAT_IDS.filter((s) => points[s] === least) };
}

/**
 * Diminishing returns on a stat's total (`STAT_CURVE`, off in the game): above
 * `knee` times the class's base the excess grows at the power `falloff`, with
 * slope 1 at the knee.
 */
function curved(stat: StatId, total: number, base: number): number {
  const { knee, falloff } = STAT_CURVE[stat];
  if (knee <= 0 || falloff === 1 || base <= 0) return total;
  const r = total / base;
  if (r <= knee) return total;
  return base * (knee + (knee * (Math.pow(1 + (r - knee) / knee, falloff) - 1)) / falloff);
}

/**
 * The climber's stats, gear included; `rule` is the tower's, for rules that
 * change stats (the Weighing). A climb asks for them every tick, but they
 * change only when the climber does (a level, a point, a gear rank or
 * tier, another skill rank set) or a tuning number does, so the last
 * answer for each climber under each rule is kept and given again until
 * then. The answer is shared: read it, never change it.
 */
export function heroStats(c: Character, rule?: TowerRule): HeroStats {
  let all = KEPT.get(c);
  if (!all) KEPT.set(c, (all = new Map()));
  const kept = all.get(rule);
  if (kept && kept.ranks === c.skillRanks && sameInputs(kept.inputs, c)) return kept.stats;
  const stats = workOutStats(c, rule);
  all.set(rule, { inputs: inputsOf(c), ranks: c.skillRanks, stats });
  return stats;
}

/**
 * The last stats worked out for each climber, with what they were worked out from: one answer a rule, since the final
 * boss's Weighing asks for the plain stats and the weighed ones in turn (with one kept in all, each asking worked
 * both out again, and an attempt took five times as long to forecast).
 */
const KEPT = new WeakMap<Character, Map<TowerRule | undefined, { inputs: number[]; ranks: Character['skillRanks']; stats: HeroStats }>>();

/** Where the Blood Moon's slowing starts for a climber: its class's measure, or its own at the win if that was more. */
function moonFromOf(c: Character): number {
  return Math.max(MOON_FROM[c.classId], c.moonFrom ?? 0);
}

/**
 * A climber's measure as the Blood Moon's slowing reads it, for a climber whose moon has not risen: `noteReached`
 * keeps it on the climber at the win when it is over its class's (`moonFrom`).
 */
export function moonMeasureOf(c: Character): number {
  const s = heroStats(c);
  return moonMeasure(s.power, s.speed, s.crit, s.critOver, s.dmgScale ?? 1);
}

/** Everything `workOutStats` reads that can change, as numbers in a fixed order (the class's lines, then the pieces). */
function inputsOf(c: Character): number[] {
  const out = [tuningChanges(), c.level];
  for (const stat of STAT_IDS) out.push(c.points[stat]);
  for (const line of GEAR_LINES[c.classId]) out.push(c.ranks[line.id] ?? 0);
  for (const piece of PIECES) out.push(c.tiers[piece] ?? 0);
  out.push(c.penta?.rev ?? 0);
  out.push(c.alchemy?.rev ?? 0);
  out.push(moonRisen(c) ? moonFromOf(c) : 0);
  return out;
}

/** Whether a climber's inputs are still those kept, without building them anew. */
function sameInputs(kept: number[], c: Character): boolean {
  if (kept[0] !== tuningChanges() || kept[1] !== c.level) return false;
  let i = 2;
  for (const stat of STAT_IDS) if (kept[i++] !== c.points[stat]) return false;
  const lines = GEAR_LINES[c.classId];
  if (kept.length !== i + lines.length + PIECES.length + 3) return false;
  for (const line of lines) if (kept[i++] !== (c.ranks[line.id] ?? 0)) return false;
  for (const piece of PIECES) if (kept[i++] !== (c.tiers[piece] ?? 0)) return false;
  return kept[i] === (c.penta?.rev ?? 0) && kept[i + 1] === (c.alchemy?.rev ?? 0) && kept[i + 2] === (moonRisen(c) ? moonFromOf(c) : 0);
}

/** The climber's stats worked out from scratch (`heroStats` keeps them). */
function workOutStats(c: Character, rule?: TowerRule): HeroStats {
  const cls = CLASSES[c.classId];
  // What the class starts with, what its levels have grown and what the gear gives; each point then adds a share of the lot.
  const grown = growthAt(c.classId, c.level);
  const gear = gearTotals(c);
  const pointed = (stat: StatId) => 1 + pointShareOf(c.classId, stat) * c.points[stat];
  // What the fights' health scale reads: the health of the class, its levels and its gear, before points or anything laid over it.
  const core = cls.base.health + grown.health + gear.stats.health;
  let health = core * pointed('health');
  let armor = (cls.base.armor + grown.armor + gear.stats.armor) * pointed('armor');
  // What the fights' damage scale reads, as `core` is for health: the power and the speed of the class, its levels and its gear.
  const corePower = cls.base.power + grown.power + gear.stats.power;
  let power = corePower * pointed('power');
  const coreSpeed = cls.base.speed + grown.speed + gear.stats.speed;
  let speed = coreSpeed * pointed('speed');
  const crit = BASE_CRIT + gear.stats.crit + stonePowers(c).crit;
  const regen = gear.stats.regen;
  const { fx } = gear;
  // The Weighing: the heaviest stat counts more and the lightest less, gear and all.
  const weigh = (stat: StatId) => {
    if (rule !== 'weighing') return 1;
    const w = weighedStats(c.points);
    return w.heavy === stat ? 1 + WEIGH : w.light.includes(stat) ? 1 - WEIGH : 1;
  };
  if (WEIGH_GEAR === 1) {
    health *= weigh('health');
    armor *= weigh('armor');
    power *= weigh('power');
    speed *= weigh('speed');
  } else {
    // Weigh the points in full and only `WEIGH_GEAR` of the rest (a tuning dial; the game weighs all of it).
    const part = (stat: StatId, total: number) => {
      const pts = total - total / pointed(stat);
      return total * (1 + (weigh(stat) - 1) * (total > 0 ? (pts + WEIGH_GEAR * (total - pts)) / total : 0));
    };
    health = part('health', health);
    armor = part('armor', armor);
    power = part('power', power);
    speed = part('speed', speed);
  }
  health = curved('health', health, cls.base.health);
  armor = curved('armor', armor, cls.base.armor);
  power = curved('power', power, cls.base.power);
  speed = curved('speed', speed, cls.base.speed);
  // The Pentagram's small stones: a share of each stat on top of the rest, and crit in points.
  const stones = stonePowers(c);
  health *= 1 + stones.health;
  armor *= 1 + stones.armor;
  power *= 1 + stones.power;
  speed *= 1 + stones.speed;
  // The potions working now: a share of what each gives, like the stones.
  const brews = potionPowers(c);
  health *= 1 + brews.health;
  armor *= 1 + brews.armor;
  power *= 1 + brews.power;
  speed *= 1 + brews.speed;
  // Balance: the stat given the fewest points is raised.
  const balance = pactPowers(c).balance;
  if (balance > 0) {
    const low = leastStat(c.points);
    if (low === 'health') health *= 1 + balance;
    else if (low === 'armor') armor *= 1 + balance;
    else if (low === 'power') power *= 1 + balance;
    else speed *= 1 + balance;
  }
  // Past their caps, crit makes crits harder and haste makes skills hit harder (owner's call, Blood Moon options).
  const haste = fx.haste + brews.haste;
  const fxOut = { ...fx, haste: Math.min(HASTE_CAP, haste), spellPower: fx.spellPower + brews.skills + Math.max(0, haste - HASTE_CAP) * HASTE_OVER };
  // The fights' health scale: the health of the class, its levels and its gear is put on it, and what is laid over
  // that in shares (stat points, the Weighing, stones, potions, a pact) and what is counted in health (regen) keep
  // their share of it. So a point in health is worth what it was beside a point in anything else.
  const hpScale = core > 0 ? realHealth(core, c.classId) / core : 1;
  const regenOut = regen * hpScale;
  health *= hpScale;
  const critAll = Math.round((crit + brews.crit * 100) * 10) / 10;
  speed = Math.round(speed * 100) / 100;
  const critOver = Math.round(Math.max(0, critAll - MAX_CRIT) * CRIT_OVER * 1000) / 1000;
  // The fights' damage scale, and under the Blood Moon its slower growth (`MOON_SLOW`).
  let dmgScale = dmgScaleOf(corePower, coreSpeed, c.classId);
  if (moonRisen(c)) dmgScale *= moonSlowOf(moonMeasure(Math.round(power * 10) / 10, speed, critAll, critOver, dmgScale), c.classId, moonFromOf(c));
  return {
    maxHp: Math.round(health),
    // The armor the climber has (small, on its curve) and what it weighs against a hit (the plain total).
    armor: REAL_ARMOR ? Math.round(realArmor(Math.round(armor)) * 10) / 10 : Math.round(armor),
    armorWeight: Math.round(armor),
    power: Math.round(power * 10) / 10,
    speed,
    // Skills feel speed much less than hits do (a root of how much faster the hits come), so a speed build cannot keep Bulwark up nonstop.
    tempo: TEMPO_POWER === 0.5 ? Math.sqrt(speed / cls.base.speed) : Math.pow(speed / cls.base.speed, TEMPO_POWER),
    crit: Math.min(MAX_CRIT, critAll),
    critOver,
    hpScale,
    dmgScale,
    regen: Math.round(regenOut * 10) / 10,
    fx: fxOut,
    ranks: c.skillRanks ?? {},
  };
}

/**
 * A gear line whose stat already stands at its cap (crit at `MAX_CRIT`, cooldowns at `HASTE_CAP`), counted before
 * the cap: its next rank goes past the cap, into crit damage (`CRIT_OVER`) or skill damage (`HASTE_OVER`). The cap
 * and what it caps, or null for a line still under it. Nothing past a cap is wasted, so this only changes words.
 */
export function pastCap(c: Character, line: LineDef): { what: 'crit' | 'haste'; cap: number } | null {
  if (line.stats?.crit !== undefined) {
    const crit = BASE_CRIT + gearTotals(c).stats.crit + stonePowers(c).crit;
    return crit >= MAX_CRIT ? { what: 'crit', cap: MAX_CRIT } : null;
  }
  if (line.fx?.id === 'haste') return gearTotals(c).fx.haste >= HASTE_CAP ? { what: 'haste', cap: HASTE_CAP } : null;
  return null;
}

/**
 * How many upgrades can be paid for together right now, by piece: each line's next rank and each piece's next tier,
 * tried one after another on a copy of the climber from the cheapest in gold, each paid before the next is tried, so
 * a shared material or rare counts once (R2 ux T6: tested alone against one purse, "7 ready" was 3 buys), across the
 * pieces too, so the tabs' counts add up to the whole (playtest round 3: a rare promised on two tabs). A count,
 * ordered by price only: it never weighs one upgrade against another.
 */
function readyTogether(g: Game): Record<Piece, number> {
  const c = hero(g);
  const out = Object.fromEntries(PIECES.map((p) => [p, 0])) as Record<Piece, number>;
  const lines = GEAR_LINES[c.classId].filter((l) => !rankProblem(g, l.id));
  const pieces = PIECES.filter((p) => !tierProblem(g, p));
  if (lines.length + pieces.length === 0) return out;
  // Buying touches only the climber: a copy of it alone will do.
  const id = g.save.classId ?? c.classId;
  const copy: Game = { ...g, save: { ...g.save, chars: { ...g.save.chars, [id]: structuredClone(c) } } };
  const gold = (l: LineDef) => nextRank(c, l.id)?.gold ?? 0;
  for (const p of pieces) if (tierUp(copy, p)) out[p]++;
  for (const l of [...lines].sort((a, b) => gold(a) - gold(b))) if (!rankProblem(copy, l.id) && buyRank(copy, l.id)) out[l.piece]++;
  return out;
}

/** How many upgrades the climber can pay for together right now: ranks and tiers. */
export function upgradesReady(g: Game): number {
  const by = readyTogether(g);
  return PIECES.reduce((n, p) => n + by[p], 0);
}

/** How many of the upgrades `upgradesReady` counts are this piece's: the tabs' counts add up to it. */
export function pieceUpgradesReady(g: Game, piece: Piece): number {
  return readyTogether(g)[piece];
}

/** How many hits apart Cleave swings. */
export function cleaveEvery(): number {
  return Math.max(2, SKILLS.cleave.nth!);
}

/** How many hits apart a skill that fires every so many hits fires. */
export function skillEvery(skillId: string): number {
  return skillId === 'cleave' ? cleaveEvery() : (SKILLS[skillId].nth ?? 0);
}

/** A timed skill's cooldown in seconds at the climber's rank in it, with speed and what is worn (`rank` to ask about another rank). */
export function skillCooldown(stats: HeroStats, skillId: string, rank = rankOf(stats.ranks, skillId)): number {
  const skill = SKILLS[skillId];
  const base = Math.max(0.5, (skill.cooldown ?? 0) - (skill.cooldownRank ?? 0) * (rank - 1));
  return (base * (1 - stats.fx.haste)) / Math.max(0.1, stats.tempo);
}

const ordinal = (n: number) => `${n}${n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const pct = (x: number) => `${Math.round(x * 100)}%`;
/** A share of health as words: "half" for one half, a percentage otherwise. */
const share = (x: number) => (x === 0.5 ? 'half' : pct(x));
const sec = (x: number) => `${Math.round(x * 10) / 10}s`;
/** Bulwark's blows a raise as words: "the next hit", "the next 2 hits", or "the next 2 or 3 hits (2.5 on average)". */
function blows(x: number): string {
  const whole = Math.floor(x + 0.05);
  if (Math.abs(x - whole) < 0.05) return whole === 1 ? 'the next hit' : `the next ${whole} hits`;
  return `the next ${whole} or ${whole + 1} hits (${Math.round(x * 10) / 10} on average)`;
}

/**
 * What the next rank of one of the five changes, in a few words ("260% power
 * (now 240%), every 5.5s (now 5.9s)"), or '' at the top rank or for an
 * alteration. Speed and gear are counted in, as in `skillText`.
 */
export function rankGain(c: Character, skillId: string, stats: HeroStats = heroStats(c), heft = HIT_SIZE): string {
  const skill = SKILLS[skillId];
  const rank = rankOf(stats.ranks, skillId);
  if (!skill || skill.alters || rank >= SKILL_MAX_RANK) return '';
  const step = (name: Parameters<typeof ranked>[1], show: (x: number) => string, what: string, value: (x: number) => number = (x) => x) => {
    const now = show(value(ranked(stats.ranks, name, rank)));
    const next = show(value(ranked(stats.ranks, name, rank + 1)));
    return now === next ? '' : `${next} ${what} (now ${now})`;
  };
  const parts: string[] = [];
  switch (skillId) {
    case 'cleave': parts.push(step('cleave', pct, 'power')); break;
    case 'bash': parts.push(step('bashStun', sec, 'stun')); break;
    case 'ironwill':
      parts.push(step('ironwillMaxHit', pct, 'of every hit blocked at least', (x) => blockShare(weightOf(stats), heft * x)), step('ironwill', pct, 'armor while hurt'));
      break;
    case 'secondwind': parts.push(step('secondwind', pct, 'of your health healed')); break;
    case 'ember': parts.push(step('ember', pct, 'power')); break;
    // The Wards gear counted in, as the Now box counts it (round 5: Nora read 30% there and "now 19%" here).
    case 'ward': parts.push(step('ward', pct, 'of your health absorbed', (x) => x + stats.fx.wardBoost), `every other ward of yours ${pct(skillNumbers().wardRank)} of your health bigger`); break;
    case 'frost': parts.push(step('frost', pct, 'power')); break;
    case 'storm': parts.push(step('storm', pct, 'power')); break;
    case 'meteor': parts.push(step('meteor', pct, 'power')); break;
    case 'hallowed': parts.push(step('hallowed', pct, 'power')); break;
    case 'pin': parts.push(step('pinTime', sec, 'slow')); break;
    case 'ground': parts.push(step('ground', pct, 'less damage taken')); break;
    case 'volley': parts.push(step('volley', pct, 'power a bolt')); break;
    case 'beads': parts.push(step('beads', pct, 'of your health healed')); break;
    case 'custard': parts.push(step('custard', pct, 'power')); break;
    case 'peel': parts.push(step('peelStun', sec, 'stun')); break;
    case 'pratfall': parts.push(step('pratfall', (x) => `one in ${Math.round(10 / x) / 10}`, 'of the blows that would land misses')); break;
    case 'bow': parts.push(step('bow', pct, 'of your health healed')); break;
    case 'cannon': parts.push(step('cannon', pct, 'power')); break;
  }
  if (skill.cooldownRank) {
    const now = sec(skillCooldown(stats, skillId, rank));
    const next = sec(skillCooldown(stats, skillId, rank + 1));
    if (now !== next) parts.push(`every ${next} (now ${now})`);
  }
  return parts.filter(Boolean).join(', ');
}

/**
 * A skill's description with its rank, speed and gear counted in. `rank` asks
 * about another rank of one of the five (the next one, for the button that
 * buys it); an alteration has no ranks.
 */
export function skillText(c: Character, skillId: string, stats: HeroStats = heroStats(c), heft = HIT_SIZE, rank = rankOf(stats.ranks, skillId)): string {
  const text = skillWords(skillId, stats, heft, rank);
  // Under the Blood Moon, monsters come in packs: a skill that reaches past the one in front says so (QA systems 2.7),
  // and so does one that counts a pack's members apart.
  const pack = moonRisen(c) ? packReach(skillId) || packShare(skillId) : '';
  return pack ? `${text} ${pack}` : text;
}

/** What one of a pack is worth to a skill that counts the fallen, in a sentence; empty for one that does not (`packReach` names those that strike the pack). */
function packShare(skillId: string): string {
  return skillId === 'applause' ? 'One of a pack heals you for its part of that, and one that was summoned not at all.' : '';
}

/** How a skill reaches the pack behind the enemy in front (blood-moon.md, B9), in a sentence; empty for one that does not. */
export function packReach(skillId: string): string {
  const n = skillNumbers();
  const id = skillId as SkillId;
  switch (id) {
    case 'cleave':
      return `In a pack, the swing also hits every one behind for ${pct(n.cleaveReach)} of it.`;
    case 'ember':
      return `In a pack, the glyph also burns every one behind for ${pct(n.emberReach)} of it.`;
    case 'meteor':
      return `In a pack, the star also hits every one behind for ${pct(n.meteorReach)} of it.`;
    case 'storm':
      return `In a pack, the echo also chains to the nearest one behind for ${pct(n.stormReach)} of it.`;
    case 'hallowed':
      return `In a pack, a blessed shot also hits every one behind for ${pct(n.hallowedReach)} of it.`;
    case 'cannon':
      return `In a pack, you also bowl over every one behind for ${pct(n.cannonReach)} of it.`;
    case 'wildfire':
      return 'In a pack, a burning enemy that falls passes its fire to the next one up.';
    default:
      return '';
  }
}

function skillWords(skillId: string, stats: HeroStats, heft: number, rank: number): string {
  const n = skillNumbers();
  const cd = sec(skillCooldown(stats, skillId, rank));
  const at = (name: Parameters<typeof ranked>[1]) => ranked(stats.ranks, name, rank);
  const id = skillId as SkillId;
  switch (id) {
    case 'cleave':
      {
        const every = Math.round(cleaveEvery() * 10) / 10;
        // A tuned Cleave can come round every part of a hit: then it comes round that often on average.
        return `${Number.isInteger(every) ? `Every ${ordinal(every)} hit swings` : `One hit in ${every} swings`} wide for ${pct(at('cleave'))} power.`;
      }
    case 'bash':
      return `Every ${cd}: hit for ${pct(n.bash)} power, stun the enemy for ${sec(at('bashStun'))} and knock the fury out of it: its fury starts over (the enrage does not). The stun does not land on an enemy still stunned or just out of a stun.`;
    case 'ironwill':
      return `Your armor holds against big hits: it blocks at least ${pct(blockShare(weightOf(stats), heft * at('ironwillMaxHit')))} of every hit, however big. Poison hurts you ${pct(n.ironwillVenom)} less. While below ${share(n.ironwillBelow)} health, your armor counts ${pct(at('ironwill'))} higher.`;
    case 'secondwind':
      return `When below ${pct(n.secondwindBelow)} health, heal ${pct(at('secondwind'))} of your health. Comes back after ${cd}, or sooner as you are hurt: hits that take ${pct(1 / n.secondwindRecharge)} of your health in all bring it back at once.`;
    case 'bulwark':
      return `Every ${cd}, raise your shield to block ${blows(n.bulwarkBlows)} completely (not the final boss's once it rages, nor a long-enraged enemy's).`;
    case 'rend':
      return `Cleave leaves the wound open: the enemy takes ${pct(n.rendOpen)} more damage for ${sec(n.rendTime)}.`;
    case 'executioner':
      return `Your hits deal ${pct(n.execute)} more damage to enemies below ${share(n.executeBelow)} health.`;
    case 'warcry':
      return `Each bash also roars: the enemy deals ${pct(n.warcry)} less damage for ${sec(n.warcryTime)}.`;
    case 'riposte':
      return `${pct(n.riposteChance)} of enemy hits are parried: you take ${pct(n.riposteSoften)} less from them and strike back for ${pct(n.riposte)} power.`;
    case 'laststand':
      return `Once per floor, a blow that would fell you leaves you standing with ${pct(n.laststand)} of your health.`;
    case 'unbroken':
      return `While below ${share(n.unbrokenBelow)} health, regain ${Math.round(n.unbroken * 1000) / 10}% of your health every second.`;
    case 'ember':
      return `Every ${cd}: burn the enemy for ${pct(at('ember'))} power.`;
    case 'wildfire':
      return `Embers catch: the enemy burns for another ${pct(n.wildfire)} of the hit over 3s. Burning ignores armor.`;
    case 'ward':
      return `Every ${cd}: a ward absorbs damage equal to ${pct(at('ward') + stats.fx.wardBoost)} of your health${stats.fx.wardBoost > 0 ? ' (your Wards gear included)' : ''}. Poison hurts you ${pct(n.wardVenom)} less, and a ward soaks up the rest while it holds. Each rank makes every ward of yours that much bigger.`;
    case 'mirror':
      return `Enter every room behind a ward worth ${pct(n.mirrorWard + wardGrowth(stats.ranks) + stats.fx.wardBoost)} of your health (more with Ward Page's rank and your Wards gear). Whenever one of your wards breaks, it bursts against the attacker for ${pct(n.mirror)} power.`;
    case 'lifebind':
      return `Healing you receive is ${pct(n.lifebindHeal)} stronger, and healing past full health becomes a ward of up to ${pct(n.lifebind + wardGrowth(stats.ranks) + stats.fx.wardBoost)} of your health (more with Ward Page's rank and your Wards gear).`;
    case 'frost':
      return `Every ${cd}: hit for ${pct(at('frost'))} power and slow the enemy by ${pct(n.frostSlow)} for ${sec(n.frostTime)}.`;
    case 'tomb':
      return `Frost Script freezes the enemy solid for ${sec(n.tombStun)} instead of slowing it. An enemy still stunned or just out of a stun is slowed as before.`;
    case 'storm':
      return `Every ${ordinal(SKILLS.storm.nth!)} hit echoes for another ${pct(at('storm'))} power.`;
    case 'siphon':
      return `Heal for ${Math.round(n.siphon * 1000) / 10}% of all damage you deal.`;
    case 'meteor':
      return `Every ${cd}: call down a falling star for ${pct(at('meteor'))} power.`;
    case 'quicken':
      return `After each star falls, your other spells come back ${pct(n.quicken)} sooner for ${sec(n.quickenTime)}.`;
    case 'hallowed':
      return `Every ${ordinal(SKILLS.hallowed.nth!)} shot is blessed for ${pct(at('hallowed'))} power, ${pct(n.hallowedHoly)} more against the unholy: the tainted, the moon-touched, and elites and bosses until your own Blood Moon has risen. Its holy fire sears: an enemy that mends cannot, for a while.`;
    case 'lastrites':
      return `A blessed bolt fells an enemy below ${pct(n.ritesBelow)} of its health outright. A boss below it takes ${n.ritesBoss} times the bolt instead.`;
    case 'pin':
      return `Every ${cd}: a bolt for ${pct(n.pin)} power pins the enemy, slowing it by ${pct(n.frostSlow)} for ${sec(at('pinTime'))}.`;
    case 'flash':
      return `Pinning Bolt flashes with the Cross: it stuns the enemy for ${sec(n.flashStun)} instead of slowing it. An enemy still stunned or just out of a stun is slowed as before.`;
    case 'ground':
      return `Every ${cd}: hallow the ground for ${sec(n.groundTime)}. While it lasts you take ${pct(at('ground'))} less from every blow.`;
    case 'tumble':
      return `On hallowed ground, ${pct(n.tumble)} of blows miss you entirely (not a long-enraged enemy's).`;
    case 'volley':
      return `Every ${cd}: loose ${n.volleyBolts} bolts, each for ${pct(at('volley'))} power. Each can crit.`;
    case 'heartseeker':
      return `Volley looses one bolt instead, for ${pct(at('volley') * n.volleyBolts * n.heartseeker)} power: big enough to punch through armor, and a sure crit against elites and bosses.`;
    case 'beads':
      return `When below ${pct(n.beadsBelow)} health, heal ${pct(at('beads'))} of your health. Comes back after ${cd}.`;
    case 'tithe':
      return `Heal for ${Math.round(n.tithe * 1000) / 10}% of the damage you deal, ${Math.round(n.titheHoly * 1000) / 10}% against the unholy (as Hallowed Bolt counts them).`;
    case 'custard':
      return `Every ${cd}: a pie in the face for ${pct(at('custard'))} power. With custard in its eyes, the enemy's next blow misses you (never two in a row, nor a long-enraged enemy's), and an enemy that mends cannot, for a while.`;
    case 'encore':
      return `They want more: a second pie follows ${sec(n.encoreDelay)} after the first, for ${pct(n.encore)} of it.`;
    case 'peel':
      return `Every ${cd}: the enemy slips on a banana peel for ${pct(n.peel)} power and lies stunned for ${sec(at('peelStun'))}. While it is down it takes ${pct(n.peelDown)} more from everything. The slip does not hold an enemy still stunned or just out of a stun.`;
    case 'seltzer':
      return `Banana Peel comes with a squirt of seltzer: the enemy gets up soaked, slowed by ${pct(n.frostSlow)} for ${sec(n.seltzerTime)}. One the slip does not hold is soaked at once.`;
    case 'pratfall':
      return `One in ${Math.round(10 / at('pratfall')) / 10} of the blows that would land sails over you as you trip over your own shoes (not a long-enraged enemy's). After a pratfall, your next gag that hits is a sure crit.`;
    case 'rubber':
      return `Heavy blows bounce off you: they land no harder than any other. Poison wears off ${n.rubberVenom === 1 ? 'twice' : `${Math.round((1 + n.rubberVenom) * 10) / 10} times`} as fast.`;
    case 'bow':
      return `When below ${pct(n.bowBelow)} health, take a bow: even the enemy claps. Heal ${pct(at('bow'))} of your health, and the enemy's fury starts over (the enrage does not). Comes back after ${cd}.`;
    case 'applause':
      return `Every enemy that falls heals you for ${Math.round(n.applause * 1000) / 10}% of your health, an elite or a boss for ${pct(n.applauseBig)}.`;
    case 'clowncar':
      return `Once per floor, the blow that would fell you is the clown car's cue: you pile back out with ${pct(n.clowncar)} of your health, the poison shaken off, and the enemy stares, stunned for ${sec(n.clowncarStun)}.`;
    case 'cannon':
      return `Every ${cd}: fire yourself from a cannon for ${pct(at('cannon'))} power.`;
    case 'cushion':
      return `You land on a whoopee cushion: the next blow of the fight lands on it, at ${n.cushion === 0.5 ? 'half' : pct(n.cushion)} strength, and the noise stuns the enemy for ${sec(n.cushionStun)}.`;
    default:
      // Every skill needs a case above: a new one left out does not compile.
      return unhandled(id, '');
  }
}

/**
 * The figures the dials make, for the dials page: what each level and each
 * training costs, how strong an ordinary enemy is on every floor of every
 * tower and what it pays, what a gear rank is worth and costs, every rank of
 * the Hunt's perks with its price, and the final boss's phases. Read from
 * the game's own formulas each time, so they follow a dial changed on the page.
 */

import {
  BOSS_GOLD,
  CLASSES,
  CLASS_IDS,
  ELITE_GOLD,
  ELITE_POWER,
  ELITE_XP,
  ENEMIES,
  FINAL_BOSS,
  FINAL_DEPTH,
  FINAL_ENRAGE,
  FINAL_PHASES,
  FLOOR_GOLD_BASE,
  FLOOR_GOLD_GROWTH,
  FLOOR_HP_BASE,
  FLOOR_HP_GROWTH,
  FLOOR_POWER_BASE,
  FLOOR_POWER_GROWTH,
  FLOOR_XP_BASE,
  FLOOR_XP_GROWTH,
  GEAR_LINES,
  GOLD_ROLL_MIN,
  GOLD_ROLL_SPAN,
  LEVEL_CAP,
  MOON_LEVEL_CAP,
  MAT_NAME,
  PERKS,
  PERK_BRANCHES,
  PERK_IDS,
  TAINT_DEPTH,
  TAINT_EVERY,
  TROPHIES,
  TOWERS,
  TOWER_ORDER,
  TOWER_TUNE,
  eliteHp,
  enemySteps,
  floorDepth,
  floorEnemyPool,
  hitSize,
  rewardSteps,
  trainCost,
  xpToNext,
} from '../game/data';
import { bandOf, maxRank, perkPrice, perkText, rankCost, scaleAt, taintChance } from '../game/sim';
import { num } from './sheet';

export interface Figure {
  id: string;
  title: string;
  note: string;
  cols: string[];
  rows: (string | number)[][];
}

const round = Math.round;

/** Experience for each level, and what reaching it has cost in all. */
function levels(): Figure {
  const rows: (string | number)[][] = [];
  let total = 0;
  for (let lv = 1; lv < Math.max(LEVEL_CAP, MOON_LEVEL_CAP); lv++) {
    const next = xpToNext(lv);
    total += next;
    rows.push([`${lv} → ${lv + 1}`, next, total]);
  }
  return {
    id: 'f-levels',
    title: 'Level prices',
    note: '`xpToNext`: the experience the next level costs, and all of it from level 1.',
    cols: ['Level', 'XP', 'XP in all'],
    rows,
  };
}

function training(): Figure {
  const rows: (string | number)[][] = [];
  let xp = 0;
  let gold = 0;
  for (let n = 0; n < 20; n++) {
    const c = trainCost(n, 1);
    xp += c.xp;
    gold += c.gold;
    rows.push([n + 1, c.xp, c.gold, xp, gold]);
  }
  return {
    id: 'f-training',
    title: 'Training prices',
    note: '`trainCost`: each skill point bought with training, in experience and gold, for a climber of level 1 (the experience falls with the level, `xpWorth`).',
    cols: ['Point', 'XP', 'Gold', 'XP in all', 'Gold in all'],
    rows,
  };
}

/** An ordinary enemy of weight 1 on every floor of a tower, before its own multipliers and the luck of the roll. */
function tower(id: string): Figure {
  const t = TOWERS[id];
  const tune = TOWER_TUNE[id] ?? { hp: 1, power: 1, xp: 1, gold: 1, elite: 1, rise: 0, open: 0 };
  const goldRoll = GOLD_ROLL_MIN + GOLD_ROLL_SPAN / 2;
  const rows = t.floors.map((_, i) => {
    const floor = i + 1;
    const depth = floorDepth(t, floor);
    const steps = enemySteps(t, floor);
    const rs = rewardSteps(depth);
    const hp = FLOOR_HP_BASE * Math.pow(FLOOR_HP_GROWTH, steps) * tune.hp;
    const power = FLOOR_POWER_BASE * Math.pow(FLOOR_POWER_GROWTH, steps) * tune.power;
    const xp = FLOOR_XP_BASE * Math.pow(FLOOR_XP_GROWTH, rs) * tune.xp;
    const gold = FLOOR_GOLD_BASE * Math.pow(FLOOR_GOLD_GROWTH, rs) * goldRoll * tune.gold;
    const pool = floorEnemyPool(t, floor)
      .map((e) => ENEMIES[e]?.name ?? e)
      .join(', ');
    return [floor, depth, steps, round(hp), power, round(hitSize(depth)), xp, gold, eliteHp(depth), pool];
  });
  const boss = ENEMIES[t.boss];
  return {
    id: `f-tower-${id}`,
    title: `${t.numeral} ${t.name}`,
    note:
      `Base depth ${t.baseDepth}. An enemy of weight 1 on each floor, with the tower's tune (hp ×${num(tune.hp)}, power ×${num(tune.power)}, xp ×${num(tune.xp)}, gold ×${num(tune.gold)}), ` +
      `before each monster's own multipliers and the spread. Gold is the middle of the roll. ` +
      `Elites: health × the column, power ×${num(ELITE_POWER)}, XP ×${num(ELITE_XP)}, gold ×${num(ELITE_GOLD)}; the boss (${boss?.name ?? t.boss}) gold ×${num(BOSS_GOLD)}.`,
    cols: ['Floor', 'Depth', 'Steps', 'Health', 'Power', 'Hit size', 'XP', 'Gold', 'Elite hp ×', 'Monsters'],
    rows,
  };
}

/** Every rank of a class's lines: its size as a multiple of a first-band top, and what each line's rank costs. */
function gear(classId: (typeof CLASS_IDS)[number]): Figure {
  const lines = GEAR_LINES[classId];
  const rows: (string | number)[][] = [];
  for (let r = 1; r <= maxRank(); r++) {
    const costs = lines.map((l) => rankCost(classId, l, r));
    rows.push([r, bandOf(r), scaleAt(classId, r, false), scaleAt(classId, r, true), costs[0].gold, ...costs.map((c) => `${c.n} ${MAT_NAME[c.mat] ?? c.mat}`)]);
  }
  return {
    id: `f-gear-${classId}`,
    title: `${CLASSES[classId].name}: gear ranks`,
    note: '`scaleAt` (big stats, and the soft curve for speed, crit and skill lines) and `rankCost` for each line. Ranks past the last band are the ascended ones.',
    cols: ['Rank', 'Band', 'Scale', 'Soft scale', 'Gold', ...lines.map((l) => l.name)],
    rows,
  };
}

/** Every rank of every perk of the Hunt: what it does at that rank, and what the rank costs. */
function perks(): Figure {
  const rows: (string | number)[][] = [];
  const total = { gold: 0, trophies: {} as Record<string, number> };
  for (const id of PERK_IDS) {
    const def = PERKS[id];
    for (let r = 1; r <= def.max; r++) {
      const price = perkPrice(id, r);
      total.gold += price.gold;
      for (const [type, n] of price.trophies) total.trophies[type] = (total.trophies[type] ?? 0) + n;
      rows.push([def.name, PERK_BRANCHES[def.branch], def.kind === 'rank' ? `${r} of ${def.max}` : def.kind, perkText(id, r), ...price.trophies.map(([type, n]) => `${n} ${TROPHIES[type]}`), price.gold]);
    }
  }
  const most = Object.entries(total.trophies)
    .sort((a, b) => b[1] - a[1])
    .map(([type, n]) => `${n} ${TROPHIES[type as keyof typeof TROPHIES]}`)
    .join(', ');
  return {
    id: 'f-perks',
    title: 'The Hunt: perk ranks',
    note: `\`perkPrice\` and \`perkText\`: each rank of each perk, against the tainted only. The whole tree is ${rows.length} purchases and ${round(total.gold).toLocaleString('en-US')} gold, and takes in all: ${most}.`,
    cols: ['Perk', 'Branch', 'Rank', 'What it does', 'Trophy', 'Trophy', 'Gold'],
    rows,
  };
}

/** How often a monster on a hunt comes up tainted, floor by floor. */
function taint(): Figure {
  const floors = Math.max(...TOWER_ORDER.map((id) => TOWERS[id].floors.length));
  const pct = (x: number) => `${round(x * 100)}%`;
  const rows: (string | number)[][] = [];
  for (let f = 0; f < floors; f++) rows.push([f + 1, pct(taintChance(f, false, false)), pct(taintChance(f, true, false))]);
  return {
    id: 'f-taint',
    title: 'The Hunt: the tainted',
    note: `\`taintChance\`: the chance a monster met on a hunt is tainted, on each floor of a cleared tower. A warden is tainted in ${pct(taintChance(0, false, true))} of hunts. After ${TAINT_EVERY} of a kind with none tainted the next one is, and a tainted monster fights and pays as one ${TAINT_DEPTH} depths deeper.`,
    cols: ['Floor', 'A monster', 'An elite'],
    rows,
  };
}

/** The final boss: its five phases, where each starts and the keystone that answers it. */
function finalBoss(): Figure {
  const n = FINAL_PHASES.length;
  const rows = FINAL_PHASES.map((p, i) => [i + 1, p.name, `${round(100 - (100 * i) / n)}% to ${round(100 - (100 * (i + 1)) / n)}%`, TOWERS[p.tower]?.name ?? p.tower, p.text, PERKS[p.keystone].name, perkText(p.keystone, 1)]);
  return {
    id: 'f-final',
    title: `The final boss: ${FINAL_BOSS.name}`,
    note: `Fought at depth ${FINAL_DEPTH} (a usual hit there is ${round(hitSize(FINAL_DEPTH))}), with health ×${num(FINAL_BOSS.hp)}, power ×${num(FINAL_BOSS.power)} and a blow every ${num(FINAL_BOSS.interval)} s before its phases. It enrages after ${num(FINAL_ENRAGE)} s. Each phase lasts an even share of its health; its numbers are the dials of family \`final\`.`,
    cols: ['Phase', 'Name', 'Its health', 'Echoes', 'What it does', 'Keystone', 'The keystone'],
    rows,
  };
}

/** Every figure, in the order the page shows them. */
export function figures(): Figure[] {
  return [levels(), training(), ...TOWER_ORDER.map(tower), ...CLASS_IDS.map(gear), perks(), taint(), finalBoss()];
}

/**
 * The figures the dials make, for the dials page: what each level and each
 * training costs, how strong an ordinary enemy is on every floor of every
 * tower and what it pays, and what a gear rank is worth and costs. Read from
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
  MAT_NAME,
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
import { bandOf, maxRank, rankCost, scaleAt } from '../game/sim';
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
  for (let lv = 1; lv < LEVEL_CAP; lv++) {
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
    const c = trainCost(n);
    xp += c.xp;
    gold += c.gold;
    rows.push([n + 1, c.xp, c.gold, xp, gold]);
  }
  return {
    id: 'f-training',
    title: 'Training prices',
    note: '`trainCost`: each skill point bought with training, in experience and gold.',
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

/** Every figure, in the order the page shows them. */
export function figures(): Figure[] {
  return [levels(), training(), ...TOWER_ORDER.map(tower), ...CLASS_IDS.map(gear)];
}

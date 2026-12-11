// Items measured, for scripts/items.cjs (docs/specs/items.md): the balance bot plays every tower, once
// leaving the items it finds in the bag (the game's pinned pacing) and once using the best of them for
// their buffs and keeping those going (`botUsesItems`), and this reports how many of each rarity a
// climber finds in each tower, what share of climbers has found one by then, and how much sooner the
// towers fall with items used.
import { applyTuning, type Tuning } from '../src/game/tuning';
import { RARITIES, RARITY, TOWER_ORDER, TOWERS } from '../src/game/data';
import type { Rarity } from '../src/game/data';
import { chooseClass, enterTower, hero, newGame, parseItem } from '../src/game/sim';
import { autohunt, botUsesItems } from '../src/game/bot';
import { journeyFrom } from '../src/game/progression';
import type { ClassId, Game } from '../src/game/types';

/** The balance report's seeds: seed `n` of a class is `n * SEED_STEP`. */
const SEED_STEP = 7919;

/** Items held by rarity. */
function byRarity(held: Record<string, number>): Record<Rarity, number> {
  const out = Object.fromEntries(RARITIES.map((r) => [r, 0])) as Record<Rarity, number>;
  for (const [key, n] of Object.entries(held)) {
    const it = parseItem(key);
    if (it) out[it.rarity] += n;
  }
  return out;
}

interface Run {
  /** Game minutes in each tower. */
  minutes: number[];
  /** Items held by rarity when each tower was done (counted from the start). */
  found: Record<Rarity, number>[];
  /** Items found in the hunting hours after the towers, by rarity. */
  hunt: Record<Rarity, number>;
  /** The buffs running at the end, with minutes left. */
  worn: string[];
}

function play(classId: ClassId, seed: number, used: boolean, huntHours: number): Run {
  botUsesItems(used);
  try {
    const g: Game = newGame(seed * SEED_STEP);
    chooseClass(g, classId);
    enterTower(g);
    const found: Record<Rarity, number>[] = [];
    const j = journeyFrom(g, classId, seed * SEED_STEP, TOWER_ORDER);
    // The save at each tower's door holds what was found before it; the game now, what was found in all.
    for (let i = 1; i < j.entries.length; i++) found.push(byRarity((JSON.parse(j.entries[i].save) as Game['save']).chars[classId].items.held));
    found.push(byRarity(hero(g).items.held));
    const before = byRarity(hero(g).items.held);
    if (huntHours > 0) autohunt(g, huntHours * 3600);
    const after = byRarity(hero(g).items.held);
    const hunt = Object.fromEntries(RARITIES.map((r) => [r, after[r] - before[r]])) as Record<Rarity, number>;
    return { minutes: j.legs.map((l) => l.minutes), found, hunt, worn: Object.entries(hero(g).items.buffs).map(([k, t]) => `${k} ${Math.round(t / 60)}m`) };
  } finally {
    botUsesItems(false);
  }
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const f1 = (x: number) => (Math.round(x * 10) / 10).toString();

/** The report for `classes` over `seeds` journeys each, as Markdown. */
export function itemsReport(set: Tuning, classes: ClassId[], seeds: number, huntHours: number): string {
  applyTuning(set);
  const lines: string[] = [];
  lines.push(`# Items: ${classes.join(', ')}, ${seeds} seeds each${huntHours ? `, then ${huntHours} hours of hunting` : ''}`, '');
  const plain: Run[] = [];
  const worn: Run[] = [];
  for (const classId of classes) {
    for (let s = 1; s <= seeds; s++) {
      plain.push(play(classId, s, false, huntHours));
      worn.push(play(classId, s, true, 0));
    }
  }
  lines.push('## Items found by the end of each tower (mean a climber; share with at least one)', '');
  lines.push(`| Tower | ${RARITIES.map((r) => RARITY[r].name).join(' | ')} | Any | Has one |`);
  lines.push(`|---|${RARITIES.map(() => '---').join('|')}|---|---|`);
  TOWER_ORDER.forEach((t, i) => {
    const rows = plain.filter((p) => p.found[i]);
    const per = RARITIES.map((r) => mean(rows.map((p) => p.found[i][r])));
    const any = rows.map((p) => RARITIES.reduce((n, r) => n + p.found[i][r], 0));
    lines.push(`| ${TOWERS[t].name} | ${per.map(f1).join(' | ')} | ${f1(mean(any))} | ${Math.round((any.filter((n) => n > 0).length / Math.max(1, rows.length)) * 100)}% |`);
  });
  if (huntHours) {
    lines.push('', `## Found in ${huntHours} hours of hunting after the towers (mean a climber)`, '');
    lines.push(`| ${RARITIES.map((r) => RARITY[r].name).join(' | ')} |`, `|${RARITIES.map(() => '---').join('|')}|`);
    lines.push(`| ${RARITIES.map((r) => f1(mean(plain.map((p) => p.hunt[r])))).join(' | ')} |`);
  }
  lines.push('', '## Game hours a tower takes, items in the bag and items used by the bot', '');
  lines.push('| Tower | In the bag | Used | Change |', '|---|---|---|---|');
  TOWER_ORDER.forEach((t, i) => {
    const a = mean(plain.map((p) => p.minutes[i] ?? NaN).filter(Number.isFinite)) / 60;
    const b = mean(worn.map((p) => p.minutes[i] ?? NaN).filter(Number.isFinite)) / 60;
    lines.push(`| ${TOWERS[t].name} | ${a.toFixed(2)} | ${b.toFixed(2)} | ${a > 0 ? `${Math.round(((b - a) / a) * 1000) / 10}%` : ''} |`);
  });
  const total = (rs: Run[]) => mean(rs.map((p) => p.minutes.reduce((x, y) => x + y, 0))) / 60;
  lines.push(`| All | ${total(plain).toFixed(2)} | ${total(worn).toFixed(2)} | ${Math.round(((total(worn) - total(plain)) / total(plain)) * 1000) / 10}% |`);
  lines.push('', '## Buffs running at the end (items-used journeys)', '');
  for (const w of worn) lines.push(`- ${w.worn.join(', ') || '(nothing)'}`);
  return lines.join('\n');
}

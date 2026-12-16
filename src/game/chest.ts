/**
 * The treasure room's chest (docs/specs/chests.md): what one holds, rolled on its loot table (`CHEST_TABLE`) as a
 * monster's drops are: gold, a handful of its tower's commons, the material only its tower's chests hold, sometimes
 * a stone of power under the Blood Moon, and now and then a bonus. The one owner of these rules, live and for time away.
 */

import { CHEST_BONUSES, CHEST_COMMON_KILLS, CHEST_GOLD, CHEST_JACKPOT, CHEST_ONLY_DRY, CHEST_TABLE, DROP_COMMON, FLOOR_GOLD_BASE, FLOOR_GOLD_GROWTH, TOWERS, TOWER_MATS, floorDepth, rewardSteps } from './data';
import { MAT_NAME, POTIONS, STONES } from './data';
import type { ChestBonus, PotionId } from './data';
import type { Character, ChestLoot, Game, Run } from './types';
import { rand } from './random';
import { boonOf, deedsOf, hero } from './character';
import { earn, keep } from './away';
import { knownRecipes, potionPowers, stock } from './alchemy';
import { dropWeight } from './gear';
import { dropStone } from './pentagram';

/** The tower's commons a chest may hold: each of its roles' materials once. */
export function chestCommons(towerId: string): string[] {
  const mats = TOWER_MATS[towerId];
  return mats ? [...new Set([mats.offense, mats.defense, mats.swift, mats.arcane])] : [];
}

/** The gold a chest on a floor of a tower holds, before the away rate. */
export function chestGoldAt(towerId: string, floor: number): number {
  return Math.round(FLOOR_GOLD_BASE * Math.pow(FLOOR_GOLD_GROWTH, rewardSteps(floorDepth(TOWERS[towerId], floor + 1))) * CHEST_GOLD);
}

/** The key the chests of a tower keep their dry count under, beside the monsters' (`c.dry`). */
const dryKey = (towerId: string) => `chest:${towerId}`;

/** The bonuses a chest of this tower can give this climber now: a potion needs a recipe known, a chisel the Pentagram. */
export function bonusesFor(c: Character, towerId: string): { gives: ChestBonus; weight: number }[] {
  const moon = !!TOWERS[towerId]?.moon;
  return CHEST_BONUSES.filter((b) => (!b.moon || (moon && !!c.penta)) && (b.gives !== 'potion' || knownRecipes(c).length > 0));
}

/**
 * Give a chest's bonus, drawn on `roll` and `pick` (each 0 to 1): the tower's rare, a potion of a known recipe put
 * on the shelf (a jackpot if the shelf is full), a Moon Chisel, or the chest's gold `CHEST_JACKPOT` times over
 * (`gold`, which the caller pays: time away has it in its climbs' gold already and passes 0).
 */
export function giveBonus(c: Character, towerId: string, roll: number, pick: number, gold: number): { bonus: ChestBonus; potion?: string; jackpot?: number; mats: Record<string, number> } {
  const table = bonusesFor(c, towerId);
  let at = roll * table.reduce((n, b) => n + b.weight, 0);
  const row = table.find((b) => (at -= b.weight) < 0) ?? table[0];
  if (row.gives === 'rare') {
    const rare = TOWER_MATS[towerId].rare;
    c.mats[rare] = (c.mats[rare] ?? 0) + 1;
    return { bonus: 'rare', mats: { [rare]: 1 } };
  }
  if (row.gives === 'chisel' && c.penta) {
    c.penta.chisels = (c.penta.chisels ?? 0) + 1;
    return { bonus: 'chisel', mats: {} };
  }
  if (row.gives === 'potion') {
    const known = knownRecipes(c);
    const id = known[Math.min(known.length - 1, Math.floor(pick * known.length))];
    if (id && stock(c, id)) return { bonus: 'potion', potion: id, mats: {} };
  }
  return { bonus: 'jackpot', jackpot: gold * CHEST_JACKPOT, mats: {} };
}

/**
 * Open the chest of the room the climb stands in: roll its table, give the climber what it holds, and leave it on
 * the run (`run.chest`) for the room to show. Everything is kept at the away rate (`earn`, `keep`). Its luck is the
 * room's own, drawn after the room's fights, so no fight moves with it.
 */
export function openChest(g: Game, run: Run): ChestLoot {
  const c = hero(g);
  const towerId = run.towerId;
  const loot: ChestLoot = { gold: 0, mats: {} };
  deedsOf(c).chests++;
  const give = (m: string, k: number) => {
    const n = keep(g, k);
    if (n <= 0) return;
    loot.mats[m] = (loot.mats[m] ?? 0) + n;
    c.mats[m] = (c.mats[m] ?? 0) + n;
    run.mats[m] = (run.mats[m] ?? 0) + n;
  };
  for (const row of CHEST_TABLE) {
    if (row.moon && !TOWERS[towerId].moon) continue;
    const chance = row.chance();
    switch (row.gives) {
      case 'gold':
        loot.gold = earn(g, chestGoldAt(towerId, run.floor));
        break;
      case 'commons': {
        // A hunt brings trophies in place of commons (perks.md, P11): its chests hold none either.
        const from = chestCommons(towerId);
        const pick = rand(g);
        const more = rand(g);
        if (run.hunt || !from.length) break;
        // As kills drop them: a count past a whole number is a chance of one more, so a chest low in a tower, where
        // little drops, often holds none (a common in every chest was a third more of them in the Needle, whose
        // chests every short climb opens: its hours fell a tenth).
        const count = (chance * CHEST_COMMON_KILLS * dropWeight(c, run) * (1 + potionPowers(c).drops)) / DROP_COMMON;
        const n = Math.floor(count) + (more < count % 1 ? 1 : 0);
        if (n > 0) give(from[Math.min(from.length - 1, Math.floor(pick * from.length))], n);
        break;
      }
      case 'only': {
        const key = dryKey(towerId);
        const dry = c.dry[key] ?? 0;
        if (rand(g) < chance * (1 + boonOf(c, 'luck')) || dry >= CHEST_ONLY_DRY) {
          give(TOWER_MATS[towerId].chest, 1);
          delete c.dry[key];
        } else c.dry[key] = dry + 1;
        break;
      }
      case 'stone': {
        // Found as a kill's stone is, on the Pentagram's own luck, at the chance of `chance` kills.
        const found = dropStone(g, run, false, false, chance);
        if (found) loot.stone = { kind: found.kind, tier: found.tier };
        break;
      }
      case 'bonus': {
        const roll = rand(g);
        const which = rand(g);
        const pick = rand(g);
        // Time away draws its bonuses from the sum of the chances (`Run.bonusChance`, `bonusesAway`).
        run.bonusChance = (run.bonusChance ?? 0) + chance;
        if (roll >= chance || !keep(g, 1)) break;
        const got = giveBonus(c, towerId, which, pick, loot.gold);
        Object.assign(loot, { bonus: got.bonus, potion: got.potion });
        for (const [m, n] of Object.entries(got.mats)) {
          loot.mats[m] = (loot.mats[m] ?? 0) + n;
          run.mats[m] = (run.mats[m] ?? 0) + n;
        }
        if (got.jackpot) loot.gold += got.jackpot;
        break;
      }
    }
  }
  c.gold += loot.gold;
  run.gold += loot.gold;
  run.chest = loot;
  return loot;
}

/**
 * The bonuses of `n` chests for time the game did not play (`payAbsence`): each given as a live one, drawn on
 * `luck`. A jackpot adds nothing here: the climbs the stretch is paid from already hold their chests' gold.
 * Returns what came, for the notice.
 */
export function bonusesAway(c: Character, towerId: string, n: number, luck: () => number): { mats: Record<string, number>; potions: number; chisels: number } {
  const out = { mats: {} as Record<string, number>, potions: 0, chisels: 0 };
  for (let i = 0; i < n; i++) {
    const got = giveBonus(c, towerId, luck(), luck(), 0);
    for (const [m, k] of Object.entries(got.mats)) out.mats[m] = (out.mats[m] ?? 0) + k;
    if (got.bonus === 'potion') out.potions++;
    if (got.bonus === 'chisel') out.chisels++;
  }
  return out;
}

/** What a chest held, in words for the climb's log: "214 gold, 3 Hide, a Sealing Wax and a Heart Shard". */
export function chestWords(loot: ChestLoot): string {
  const parts = [`${loot.gold.toLocaleString('en-US')} gold`];
  for (const [m, n] of Object.entries(loot.mats)) parts.push(`${n} ${MAT_NAME[m] ?? m}`);
  if (loot.stone) parts.push(`a ${STONES[loot.stone.kind].name}`);
  if (loot.potion) parts.push(`a ${POTIONS[loot.potion as PotionId]?.name ?? 'potion'}`);
  if (loot.bonus === 'chisel') parts.push('a Moon Chisel');
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
}

/**
 * The alchemist (docs/specs/alchemy.md): experience and gold condensed into knowledge, knowledge and a first-set
 * tower's materials brewed into potions from the recipes research has found (each condensing and each brew takes time) kept on a shelf, and a potion drunk strengthening the climber for a while of
 * climbing. A brew takes time at the still, one at a time in order. Brewing a recipe masters it, a step at a
 * time. The one owner of these rules.
 */

import {
  BAND_GOLD, BELLOWS_CHEST, BELLOWS_GOLD, BELLOWS_STEP, STILLS, BREW_QUEUE, BREW_SECONDS, BREW_SPEED, BREW_STILLS, CONDENSE_SECONDS, FLOOR_GOLD_BASE, FLOOR_GOLD_GROWTH, FLOOR_XP_BASE, FLOOR_XP_GROWTH, GOLD_ROLL_MIN, GOLD_ROLL_SPAN, KNOW_GOLD_KILLS, KNOW_KILLS,
  KNOW_SHELF, MOON_POTENCY, STEEP_SHARE, STEEP_TIME, SET_TWO_ORDER, moonOf, paleOf, MAT_NAME, BOONS, BOON_BELLOWS, BOON_LASTS, BOON_POTENCY, BOON_THRIFT, BOON_MOONBREW, BOON_SHELF, BOON_STEEP, BOON_MASTERY, BOON_CONDENSE, ofTheMoon, FINDS, FIND_BATCH, FIND_EPIC_HOURS, FIND_IDS, FIND_LEGEND_HOURS, FIND_RARE_HOURS, FIND_SPREAD, ADDITIONS, ADDITION_IDS, ADD_COST, JOURNAL_KEPT, RESEARCH_BATCH, RESEARCH_SECONDS, RESEARCH_SLOTS, SET_ONE_ORDER, TOWER_MATS, MASTERY_FIRST, MASTERY_MAX, MASTERY_STEP, POTIONS, POTION_IDS, POTION_SECONDS, POTION_SHELF, REAGENT_MULT, SUMMIT, RESEARCH_PASSES, RESEARCH_PASSES_STEP, RESEARCH_TIERS, RESEARCH_TIER_POTENCY,
  TOWERS, TOWER_ORDER, TOWER_TUNE, an, floorDepth, rewardSteps, tuningChanges,
} from './data';
import type { BoonKind, MoonId, PaleId, PotionDef, PotionGives, PotionId } from './data';
import { randOf } from './random';
import type { Alchemy, Character } from './types';

/** A climber's alchemy, made the first time it is needed. */
export function alchemyOf(c: Character): Alchemy {
  const a = (c.alchemy ??= newAlchemy());
  a.still ??= [];
  a.known ??= [];
  return a;
}

export function newAlchemy(): Alchemy {
  return { know: 0, shelf: {}, active: {}, keep: {}, brewed: {}, still: [], known: [], rev: 0 };
}

/** The alchemist sets up at the gate once the climber has cleared its first tower. */
export function alchemyOpen(c: Pick<Character, 'towers'>): boolean {
  return !!c.towers[TOWER_ORDER[0]]?.cleared;
}

/** Whether the climber holds a legendary find's lasting gift. */
export function hasBoon(c: { alchemy?: Alchemy }, kind: BoonKind): boolean {
  return !!c.alchemy?.boons?.some((m) => BOONS[m] === kind);
}

/** Potions of one recipe the shelf keeps for this climber. */
export function shelfMax(c?: { alchemy?: Alchemy }): number {
  return Math.round(POTION_SHELF * (c && hasBoon(c, 'shelf') ? 1 + BOON_SHELF : 1));
}

/** Game seconds of climbing a plain bottle lasts for this climber. */
export function bottleSeconds(c: { alchemy?: Alchemy }): number {
  return POTION_SECONDS * (hasBoon(c, 'lasts') ? 1 + BOON_LASTS : 1);
}

/** What a legendary find's gift does, in words. */
export function boonWords(mat: string): string {
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  switch (BOONS[mat]) {
    case 'still': return 'one more still';
    case 'lasts': return `bottles last ${pct(BOON_LASTS)} longer`;
    case 'bellows': return `the still brews ${pct(BOON_BELLOWS)} faster`;
    case 'potency': return `potions are ${pct(BOON_POTENCY)} stronger`;
    case 'thrift': return `knowledge costs ${pct(BOON_THRIFT)} less`;
    case 'moonbrew': return `the Blood Moon's potions are ${pct(BOON_MOONBREW)} stronger`;
    case 'shelf': return `the shelf keeps ${pct(BOON_SHELF)} more of each`;
    case 'steep': return `steeping takes ${pct(BOON_STEEP)} less, of twins and of time`;
    case 'mastery': return `every brew counts ${BOON_MASTERY}× toward mastery`;
    case 'condense': return `knowledge is made ${pct(BOON_CONDENSE)} faster`;
    default: return '';
  }
}

/* ------------------------------------------------------------------ */
/* The alchemist's finds                                                */
/* ------------------------------------------------------------------ */

const FIND_HOURS = { rare: () => FIND_RARE_HOURS, epic: () => FIND_EPIC_HOURS, legendary: () => FIND_LEGEND_HOURS };

/** Each tower's finds: the climb asks for them in every step. */
const FINDS_OF: Record<string, string[]> = {};
for (const mat of FIND_IDS) (FINDS_OF[FINDS[mat].tower] ??= []).push(mat);

/** Whether a find still comes: a rare always (brews use it up), an epic or a legendary until one is held or studied. */
function findComes(c: Character, mat: string): boolean {
  if (FINDS[mat].rarity === 'rare') return true;
  return !((c.mats[mat] ?? 0) > 0) && !c.alchemy?.studied?.includes(mat);
}

/** Whether the climber has ever held a find (until then the page shows it as "?"). */
export function findSeen(c: Pick<Character, 'alchemy' | 'mats'>, mat: string): boolean {
  return (c.mats[mat] ?? 0) > 0 || !!c.alchemy?.seen?.includes(mat) || !!c.alchemy?.studied?.includes(mat);
}

/**
 * The climber climbs `dt` earning seconds in a tower: each of that tower's finds comes after its own wait, drawn on
 * the alchemy's own luck (so no climb's dice move with it) evenly round its average, never twice it. Returns what
 * was found. Only the first set's towers hold finds, and only once the alchemist has come.
 */
export function tickFinds(c: Character, towerId: string, dt: number): Record<string, number> | null {
  if (!(dt > 0) || !alchemyOpen(c)) return null;
  let out: Record<string, number> | null = null;
  for (const mat of FINDS_OF[towerId] ?? []) {
    if (!findComes(c, mat)) continue;
    const a = alchemyOf(c);
    const f = (a.finds ??= { seed: (Math.imul(c.level + 7, 0x9e3779b1) ^ Math.floor(c.gold)) >>> 0, due: {}, n: 0 });
    if (f.due[mat] > dt) {
      f.due[mat] -= dt;
      continue;
    }
    const wait = () => FIND_HOURS[FINDS[mat].rarity]() * 3600 * (1 + FIND_SPREAD * (2 * randOf(f) - 1));
    let due = (f.due[mat] ?? wait()) - dt;
    while (due <= 0) {
      c.mats[mat] = (c.mats[mat] ?? 0) + 1;
      (out ??= {})[mat] = (out[mat] ?? 0) + 1;
      if (!a.seen?.includes(mat)) (a.seen ??= []).push(mat);
      f.n++;
      f.last = mat;
      if (!findComes(c, mat)) {
        due = Infinity;
        break;
      }
      due += wait();
    }
    if (due === Infinity) delete f.due[mat];
    else f.due[mat] = due;
  }
  return out;
}

/** A recipe can be brewed once research has put it in the climber's book. */
export function recipeOpen(c: Pick<Character, 'towers' | 'alchemy'>, id: PotionId): boolean {
  return alchemyOpen(c) && !!c.alchemy?.known?.includes(id);
}

/** The recipes in the climber's book, in the book's order. */
export function knownRecipes(c: Pick<Character, 'alchemy'>): PotionId[] {
  return POTION_IDS.filter((id) => c.alchemy?.known?.includes(id));
}

let REAGENTS: string[] | null = null;
/** What research takes: every common of the first set's towers, what their chests alone hold and the alchemist's finds there, in tower order. */
export function researchMats(): string[] {
  if (!REAGENTS) {
    const out: string[] = [];
    for (const t of SET_ONE_ORDER) for (const kind of ['offense', 'defense', 'swift', 'arcane', 'chest'] as const) {
      const m = TOWER_MATS[t]?.[kind];
      if (m && !out.includes(m)) out.push(m);
      if (kind === 'chest') out.push(...FIND_IDS.filter((f) => FINDS[f].tower === t));
    }
    // Then the blood towers' twins that a moon form takes (only those: the rest teach nothing).
    // and their own finds.
    const used = new Set(POTION_IDS.flatMap((id) => (ofTheMoon(id) ? Object.keys(POTIONS[id].mats) : [])));
    for (const t of SET_TWO_ORDER) for (const kind of ['offense', 'defense', 'swift', 'arcane', 'chest'] as const) {
      const m = TOWER_MATS[t]?.[kind];
      if (m && used.has(m) && !out.includes(m)) out.push(m);
      if (kind === 'chest') out.push(...FIND_IDS.filter((f) => FINDS[f].tower === t));
    }
    REAGENTS = out;
  }
  return REAGENTS;
}

/** The recipes not in `known` that are made only of `mats` (the materials whose first tier is full): what they teach. */
export function discoveries(known: readonly string[], mats: readonly string[]): PotionId[] {
  const found = POTION_IDS.filter((id) => {
    if (known.includes(id) || POTIONS[id].pale) return false;
    const key = (POTIONS[id] as PotionDef).key;
    // A recipe an epic find teaches is found by the find alone, never by its reagents.
    return key ? mats.includes(key) : Object.keys(POTIONS[id].mats).every((m) => mats.includes(m));
  });
  // A moon form is found by its twins once its pale recipe is in the book (or is found with them).
  const book = [...known, ...found];
  return [...found, ...POTION_IDS.filter((id) => {
    const pale = POTIONS[id].pale;
    return !!pale && !known.includes(id) && book.includes(pale) && Object.keys(POTIONS[id].mats).every((m) => mats.includes(m));
  })];
}

/** The tiers a material's research has: one for an epic or a legendary find (it comes once), `RESEARCH_TIERS` else. */
export function researchTop(mat: string): number {
  const f = FINDS[mat];
  return f && f.rarity !== 'rare' ? 1 : Math.max(1, Math.round(RESEARCH_TIERS));
}

/** Passes that fill tier `tier` (from 1) of a material's gauge: one for a find, `RESEARCH_PASSES` more a step for the rest. */
export function tierPasses(mat: string, tier: number): number {
  return FINDS[mat] ? 1 : Math.max(1, Math.round(RESEARCH_PASSES + (tier - 1) * RESEARCH_PASSES_STEP));
}

/** Passes in all to reach tier `tier`. */
export function passesTo(mat: string, tier: number): number {
  let n = 0;
  for (let t = 1; t <= tier; t++) n += tierPasses(mat, t);
  return n;
}

/** Research passes a material has had. */
export function passesOf(c: Pick<Character, 'alchemy'>, mat: string): number {
  return c.alchemy?.passes?.[mat] ?? 0;
}

/** The tier a material's research has reached (0: its first is not full yet). */
export function researchTier(c: Pick<Character, 'alchemy'>, mat: string): number {
  const n = passesOf(c, mat);
  let t = 0;
  while (t < researchTop(mat) && n >= passesTo(mat, t + 1)) t++;
  return t;
}

/** A material's gauge: its tier, the tiers it has, and the passes made towards the next and that it takes (0 and 0 at the top). */
export function researchGauge(c: Pick<Character, 'alchemy'>, mat: string): { tier: number; top: number; into: number; need: number } {
  const tier = researchTier(c, mat);
  const top = researchTop(mat);
  if (tier >= top) return { tier, top, into: 0, need: 0 };
  return { tier, top, into: passesOf(c, mat) - passesTo(mat, tier), need: tierPasses(mat, tier + 1) };
}

/** The materials whose first tier is full: what the alchemist knows to teach from. */
export function researchedMats(c: Pick<Character, 'alchemy'>): string[] {
  return researchMats().filter((m) => researchTier(c, m) >= 1);
}

/** How far past its first tier a recipe's research is: the tiers past the first of its reagents, on average (0 to 2). */
export function recipeDepth(c: Pick<Character, 'alchemy'>, id: PotionId): number {
  const mats = Object.keys(POTIONS[id].mats);
  return mats.reduce((s, m) => s + Math.max(0, researchTier(c, m) - 1), 0) / mats.length;
}

/** What research adds to a recipe's potion: a multiple, 1 at the first tier. */
export function researchBonus(c: Pick<Character, 'alchemy'>, id: PotionId): number {
  return 1 + RESEARCH_TIER_POTENCY * recipeDepth(c, id);
}

/** An addition's size for this alchemist: its own, made larger by the tiers past the first of its material's research. */
export function additionSize(c: Pick<Character, 'alchemy'> | undefined, mat: string): number {
  const def = ADDITIONS[mat];
  if (!def) return 0;
  return def.size() * (c ? 1 + RESEARCH_TIER_POTENCY * Math.max(0, researchTier(c, mat) - 1) : 1);
}

/** How many of a material one research takes: a batch, or one of a find. */
export function batchOf(mat: string): number {
  return FINDS[mat] ? FIND_BATCH : RESEARCH_BATCH;
}

/** Game seconds a research of `batches` batches takes. */
export function researchSeconds(batches: number): number {
  return Math.max(1, RESEARCH_SECONDS) * Math.max(1, batches);
}

export function researchProblem(c: Character, mats: readonly string[], times = 1): string | null {
  if (!alchemyOpen(c)) return 'The alchemist comes once the first tower is cleared.';
  if (c.alchemy?.research) return 'The alchemist is researching already.';
  const set = [...new Set(mats)];
  if (!set.length) return 'Choose the materials to research first.';
  if (set.length > RESEARCH_SLOTS) return `Research takes ${RESEARCH_SLOTS} batches at most.`;
  for (const m of set) {
    if (!researchMats().includes(m)) return `${MAT_NAME[m] ?? m} is no reagent: research takes the towers' common materials.`;
    if (researchTier(c, m) >= researchTop(m)) return `${MAT_NAME[m] ?? m} is researched in full.`;
    if (passesOf(c, m) + times > passesTo(m, researchTop(m))) return `${MAT_NAME[m] ?? m} takes fewer passes to finish.`;
    if ((c.mats[m] ?? 0) < batchOf(m) * times) return FINDS[m] ? `You hold no ${MAT_NAME[m] ?? m}.` : `A batch is ${RESEARCH_BATCH} ${MAT_NAME[m] ?? m}.`;
  }
  return null;
}

/**
 * Put a batch of each of `mats` into research for `times` passes in a row: paid now, each pass ends in turn
 * (`tickResearch`) and the book learns what they make as tiers fill.
 */
export function research(c: Character, mats: readonly string[], times = 1): boolean {
  times = Math.max(1, Math.floor(times));
  if (researchProblem(c, mats, times)) return false;
  const set = [...new Set(mats)];
  const a = alchemyOf(c);
  for (const m of set) c.mats[m] -= batchOf(m) * times;
  a.research = { mats: set, left: researchSeconds(set.length), ...(times > 1 ? { more: times - 1 } : {}) };
  delete a.found;
  return true;
}

/**
 * Research goes on for `dt` game seconds; once done, each material studied has had one more pass, and what every
 * material whose first tier is full teaches is learned: every recipe made only of them, a chest find's or a rare
 * find's addition, an epic find's recipe, a legendary find's gift. With `repeat` on, the same materials go in again
 * at once, those held and not yet researched in full.
 */
export function tickResearch(c: Character, dt: number) {
  const a = c.alchemy;
  if (!a?.research) return;
  a.research.left -= dt;
  if (a.research.left > 0) return;
  const over = -a.research.left;
  const mats = a.research.mats;
  const passes = (a.passes ??= {});
  const up: Record<string, number> = {};
  for (const m of mats) {
    const was = researchTier(c, m);
    passes[m] = (passes[m] ?? 0) + 1;
    const now = researchTier(c, m);
    if (now > was) up[m] = now;
  }
  // A tier past the first makes potions and additions stronger.
  if (Object.keys(up).length) a.rev++;
  const known = (a.known ??= []);
  const ready = researchedMats(c);
  const found = discoveries(known, ready);
  known.push(...found);
  a.found = found;
  // A chest material or a rare find teaches its addition once its first tier is full, whatever it was studied with.
  const adds = ready.filter((m) => ADDITIONS[m] && !a.adds?.includes(m));
  if (adds.length) (a.adds ??= []).push(...adds);
  // A legendary find studied gives its lasting gift.
  const boons = ready.filter((m) => BOONS[m] && !a.boons?.includes(m));
  if (boons.length) {
    (a.boons ??= []).push(...boons);
    a.rev++;
  }
  const studied = (a.studied ??= []);
  for (const m of mats) if (!studied.includes(m)) studied.push(m);
  (a.journal ??= []).unshift({ mats: [...mats], found: [...found], adds: [...adds, ...boons], ...(Object.keys(up).length ? { up } : {}) });
  a.journal.length = Math.min(a.journal.length, JOURNAL_KEPT);
  const more = a.research.more ?? 0;
  delete a.research;
  if (more > 0) {
    // A pass paid for already goes in at once.
    a.research = { mats: [...mats], left: researchSeconds(mats.length), ...(more > 1 ? { more: more - 1 } : {}) };
    if (over > 0) tickResearch(c, over);
  } else if (a.repeat) {
    const again = mats.filter((m) => researchTier(c, m) < researchTop(m) && (c.mats[m] ?? 0) >= batchOf(m));
    if (again.length && research(c, again)) {
      a.found = found;
      // The time past the end goes into the next research (time away comes in large steps).
      if (over > 0) tickResearch(c, over);
    }
  }
}

/** Research the same materials again each time a research ends (live, at the gate and away). */
export function setRepeat(c: Character, on: boolean) {
  const a = alchemyOf(c);
  if (on) a.repeat = true;
  else delete a.repeat;
}

/**
 * The climber's frontier: the deepest floor of the last tower in `TOWER_ORDER` it has entered (the summit aside).
 * Knowledge is priced from an ordinary kill there, so its price follows what the climber earns where it climbs
 * now, and farming an old tower does not make it cheaper.
 */
export function frontierKill(c: Pick<Character, 'towers'>): { xp: number; gold: number } {
  let tower = TOWERS[TOWER_ORDER[0]];
  for (const id of TOWER_ORDER) if (id !== SUMMIT.id && (c.towers[id]?.best ?? 0) > 0) tower = TOWERS[id];
  const depth = floorDepth(tower, Math.max(1, c.towers[tower.id]?.best ?? 1));
  const tune = TOWER_TUNE[tower.id];
  const steps = rewardSteps(depth);
  return {
    xp: FLOOR_XP_BASE * Math.pow(FLOOR_XP_GROWTH, steps) * (tune?.xp ?? 1),
    gold: FLOOR_GOLD_BASE * Math.pow(FLOOR_GOLD_GROWTH, steps) * (GOLD_ROLL_MIN + GOLD_ROLL_SPAN / 2) * (tune?.gold ?? 1),
  };
}

/** What condensing one knowledge costs now. */
export function knowPrice(c: Pick<Character, 'towers'> & { alchemy?: Alchemy }): { xp: number; gold: number } {
  const kill = frontierKill(c);
  const share = hasBoon(c, 'thrift') ? 1 - BOON_THRIFT : 1;
  return { xp: Math.max(1, Math.round(kill.xp * KNOW_KILLS * share)), gold: Math.max(1, Math.round(kill.gold * KNOW_GOLD_KILLS * share)) };
}

/** Game seconds condensing one knowledge takes. */
export function condenseSeconds(c?: { alchemy?: Alchemy }): number {
  return Math.max(1, CONDENSE_SECONDS / (c && hasBoon(c, 'condense') ? 1 + BOON_CONDENSE : 1));
}

/** Knowledge paid for and still condensing. */
export function condensing(c: Pick<Character, 'alchemy'>): number {
  return c.alchemy?.condensing ?? 0;
}

/** Game seconds until everything condensing is done. */
export function condenseLeft(c: Pick<Character, 'alchemy'>): number {
  const n = condensing(c);
  return n > 0 ? (c.alchemy?.condenseLeft ?? condenseSeconds(c)) + (n - 1) * condenseSeconds(c) : 0;
}

/** How many knowledge the climber could condense now: what its experience, gold and the shelf allow. */
export function condensable(c: Character): number {
  if (!alchemyOpen(c)) return 0;
  const p = knowPrice(c);
  const room = KNOW_SHELF - (c.alchemy?.know ?? 0) - condensing(c);
  return Math.max(0, Math.min(room, Math.floor(c.xp / p.xp), Math.floor(c.gold / p.gold)));
}

export function condenseProblem(c: Character, n = 1): string | null {
  if (!alchemyOpen(c)) return 'The alchemist comes once the first tower is cleared.';
  if ((c.alchemy?.know ?? 0) + condensing(c) + n > KNOW_SHELF) return `Knowledge keeps ${KNOW_SHELF} at most, what is being made counted.`;
  const p = knowPrice(c);
  if (c.xp < p.xp * n) return `Making knowledge takes ${fmtN(p.xp * n)} experience.`;
  if (c.gold < p.gold * n) return `Making knowledge takes ${fmtN(p.gold * n)} gold.`;
  return null;
}

/** Set `n` knowledge condensing from experience and gold: paid now, held once condensed (`tickCondense`). */
export function condense(c: Character, n = 1): boolean {
  if (n < 1 || condenseProblem(c, n)) return false;
  const p = knowPrice(c);
  c.xp -= p.xp * n;
  c.gold -= p.gold * n;
  const a = alchemyOf(c);
  if (!(a.condensing! > 0)) a.condenseLeft = condenseSeconds(c);
  a.condensing = (a.condensing ?? 0) + n;
  return true;
}

/** Condensing goes on for `dt` game seconds, one knowledge at a time; a long stretch finishes several. */
export function tickCondense(c: Character, dt: number) {
  const a = c.alchemy;
  if (!a || !(a.condensing! > 0)) return;
  let left = (a.condenseLeft ?? condenseSeconds(c)) - dt;
  while (left <= 0 && a.condensing! > 0) {
    a.condensing!--;
    a.know++;
    left += condenseSeconds(c);
  }
  if (a.condensing! > 0) a.condenseLeft = left;
  else {
    delete a.condensing;
    delete a.condenseLeft;
  }
}

/** The alchemist works on for `dt` game seconds: condensing and the still. */
export function tickAlchemy(c: Character, dt: number) {
  tickResearch(c, dt);
  tickCondense(c, dt);
  tickBrews(c, dt);
}

/** A count that rises whenever the alchemist finishes something (a knowledge condensed, a brew done), for the UI. */
export function alchemyMade(c: Pick<Character, 'alchemy'>): number {
  const a = c.alchemy;
  if (!a) return 0;
  let n = a.know + (a.known?.length ?? 0) * 1e6 + (a.research ? 0.5 : 0);
  for (const id in a.brewed) n += a.brewed[id];
  return n;
}

/** Whether the alchemist has anything under way. */
export function alchemyBusy(c: Pick<Character, 'alchemy'>): boolean {
  return condensing(c) > 0 || !!c.alchemy?.still?.length || !!c.alchemy?.research;
}

/** What a brew of a recipe takes: a knowledge and its reagents. */
export function brewCost(id: PotionId): { know: number; mats: Record<string, number> } {
  const mats: Record<string, number> = {};
  for (const [m, n] of Object.entries(POTIONS[id].mats)) mats[m] = Math.max(1, Math.round(n * REAGENT_MULT));
  return { know: 1, mats };
}

/** Game seconds one brew takes: the still's own time, shorter with each level of the climber's bellows (`BELLOWS_STEP`). */
export function brewSeconds(c?: Pick<Character, 'alchemy'>): number {
  return BREW_SECONDS / Math.max(0.01, BREW_SPEED * (1 + BELLOWS_STEP * (c?.alchemy?.bellows ?? 0)) * (c && hasBoon(c, 'bellows') ? 1 + BOON_BELLOWS : 1));
}

/** Brews of a recipe waiting at the still (the one brewing included). */
export function brewing(c: Pick<Character, 'alchemy'>, id?: PotionId): number {
  const still = c.alchemy?.still ?? [];
  return id ? still.filter((b) => b.id === id).length : still.length;
}

/** How many brews are made at the same time (the first that many waiting). */
export function stills(c?: Pick<Character, 'alchemy'>): number {
  return Math.max(1, Math.floor(BREW_STILLS)) + (c?.alchemy?.stills ?? 0) + (c && hasBoon(c, 'still') ? 1 : 0);
}

/* ------------------------------------------------------------------ */
/* The alchemist's upgrades (chests.md, C7)                             */
/* ------------------------------------------------------------------ */

/** The alchemist's two upgrades: bellows (a faster still, a level a pale tower) and more stills. */
export type AlchemyUpgrade = 'bellows' | 'stills';

/** How many levels each upgrade has. */
export function upgradeMax(what: AlchemyUpgrade): number {
  return what === 'bellows' ? SET_ONE_ORDER.length : STILLS.length;
}

/** The levels of an upgrade the climber has. */
export function upgradeLevel(c: Pick<Character, 'alchemy'>, what: AlchemyUpgrade): number {
  return c.alchemy?.[what] ?? 0;
}

/**
 * What the next level of an upgrade costs, or null at its top: a pale tower's chest material (the kth bellows the
 * kth tower's) and gold as a share of that tower's band of gear for the climber's class.
 */
export function upgradeCost(c: Pick<Character, 'alchemy' | 'classId'>, what: AlchemyUpgrade): { mat: string; n: number; gold: number } | null {
  const level = upgradeLevel(c, what);
  if (level >= upgradeMax(what)) return null;
  const tower = what === 'bellows' ? SET_ONE_ORDER[level] : STILLS[level].tower;
  const band = BAND_GOLD[c.classId][TOWER_ORDER.indexOf(tower)] ?? 0;
  const n = what === 'bellows' ? Math.max(1, Math.round(BELLOWS_CHEST)) : STILLS[level].n;
  return { mat: TOWER_MATS[tower].chest, n, gold: Math.round(band * (what === 'bellows' ? BELLOWS_GOLD : STILLS[level].gold)) };
}

export function upgradeProblem(c: Character, what: AlchemyUpgrade): string | null {
  if (!alchemyOpen(c)) return 'The alchemist comes once the first tower is cleared.';
  const cost = upgradeCost(c, what);
  if (!cost) return what === 'bellows' ? 'The bellows are as good as they get.' : 'There is no room for another still.';
  if ((c.mats[cost.mat] ?? 0) < cost.n) return `Takes ${cost.n} ${MAT_NAME[cost.mat] ?? cost.mat}, found in the chests of ${TOWERS[matTower(cost.mat)].name}.`;
  if (c.gold < cost.gold) return `Takes ${cost.gold.toLocaleString('en-US')} gold.`;
  return null;
}

const matTower = (mat: string) => SET_ONE_ORDER.find((t) => TOWER_MATS[t].chest === mat) ?? SET_ONE_ORDER[0];

/** Buy the next level of an upgrade. The brews under way keep the time they had. */
export function buyUpgrade(c: Character, what: AlchemyUpgrade): boolean {
  if (upgradeProblem(c, what)) return false;
  const cost = upgradeCost(c, what)!;
  const a = alchemyOf(c);
  c.mats[cost.mat] -= cost.n;
  c.gold -= cost.gold;
  a[what] = upgradeLevel(c, what) + 1;
  return true;
}

/** Put a finished potion on the shelf (a chest's bonus), if the shelf has room for it. No brew is counted. */
export function stock(c: Character, id: PotionId): boolean {
  const a = alchemyOf(c);
  if ((a.shelf[id] ?? 0) + brewing(c, id) >= shelfMax(c)) return false;
  a.shelf[id] = (a.shelf[id] ?? 0) + 1;
  return true;
}

/** Game seconds until the still is done with everything waiting at it. */
export function stillLeft(c: Pick<Character, 'alchemy'>): number {
  const still = c.alchemy?.still ?? [];
  // Each slot takes the next brew as it frees: play it out on the slots' times.
  const slots = still.slice(0, stills(c)).map((b) => b.left);
  for (let k = stills(c); k < still.length; k++) {
    const i = slots.indexOf(Math.min(...slots));
    slots[i] += still[k].left;
  }
  return slots.length ? Math.max(...slots) : 0;
}

export function brewProblem(c: Character, id: PotionId): string | null {
  if (!recipeOpen(c, id)) return !alchemyOpen(c) ? 'The alchemist comes once the first tower is cleared.' : POTIONS[id].pale ? `Not in your book: research the blood twins of its reagents, with ${POTIONS[paleOf(id)].name} in the book.` : 'Not in your book: research its materials to discover it.';
  const a = c.alchemy;
  if ((a?.shelf[id] ?? 0) + brewing(c, id) >= shelfMax(c)) return `The shelf keeps ${shelfMax(c)} of each, those brewing counted.`;
  if (brewing(c) >= BREW_QUEUE) return `The still takes ${BREW_QUEUE} brews at a time.`;
  const cost = brewCost(id);
  if ((a?.know ?? 0) < cost.know) return 'Brewing takes a knowledge: make some first.';
  for (const [m, n] of Object.entries(cost.mats)) if ((c.mats[m] ?? 0) < n) return `Brewing takes ${n} ${MAT_NAME[m] ?? m}.`;
  const plus = additionOf(c, id);
  // The addition's own material on top of what the recipe takes of it (the Seeker's Philter and the Moon Prism).
  if (plus && (c.mats[plus] ?? 0) < ADD_COST + (cost.mats[plus] ?? 0)) return `Its addition takes ${ADD_COST} ${MAT_NAME[plus] ?? plus}${cost.mats[plus] ? ' more' : ''}.`;
  return null;
}

/** The additions the climber knows, in tower order. */
export function knownAdditions(c: Pick<Character, 'alchemy'>): string[] {
  return ADDITION_IDS.filter((m) => c.alchemy?.adds?.includes(m));
}

/** The addition set on a recipe (a known one), or null. */
export function additionOf(c: Pick<Character, 'alchemy'>, id: PotionId): string | null {
  const m = c.alchemy?.plus?.[id];
  return m && c.alchemy?.adds?.includes(m) ? m : null;
}

/** Set, or with null take off, the addition every next brew of a recipe gets. Bottles already made keep theirs. */
export function setAddition(c: Character, id: PotionId, mat: string | null): boolean {
  const a = alchemyOf(c);
  if (mat === null) {
    if (a.plus) delete a.plus[id];
    return true;
  }
  if (!ADDITIONS[mat] || !a.adds?.includes(mat) || !recipeOpen(c, id)) return false;
  (a.plus ??= {})[id] = mat;
  return true;
}

/** Bottles of a recipe on the shelf that carry an addition. */
export function infusedOf(c: Pick<Character, 'alchemy'>, id: PotionId): number {
  return Object.values(c.alchemy?.infused?.[id] ?? {}).reduce((s, n) => s + n, 0);
}

/** The additions working in a recipe's potion now. */
export function additionsWorking(c: Pick<Character, 'alchemy'>, id: PotionId): string[] {
  const t = c.alchemy?.plusActive?.[id];
  return t ? ADDITION_IDS.filter((m) => (t[m] ?? 0) > 0) : [];
}

/** Set a brew at the still: paid now, on the shelf once it has brewed (`tickBrews`). */
export function brew(c: Character, id: PotionId): boolean {
  if (brewProblem(c, id)) return false;
  const a = alchemyOf(c);
  const cost = brewCost(id);
  a.know -= cost.know;
  for (const [m, n] of Object.entries(cost.mats)) c.mats[m] -= n;
  const plus = additionOf(c, id);
  if (plus) c.mats[plus] -= ADD_COST;
  a.still.push(plus ? { id, left: brewSeconds(c), plus } : { id, left: brewSeconds(c) });
  return true;
}

/* ------------------------------------------------------------------ */
/* Steeping a pale bottle into its moon form                            */
/* ------------------------------------------------------------------ */

/** What steeping one pale bottle into a moon form takes: the bottle, and a share of a moon brew's reagents. */
export function steepCost(id: MoonId, c?: { alchemy?: Alchemy }): { bottle: PaleId; mats: Record<string, number> } {
  const mats: Record<string, number> = {};
  const share = STEEP_SHARE * (c && hasBoon(c, 'steep') ? 1 - BOON_STEEP : 1);
  for (const [m, n] of Object.entries(brewCost(id).mats)) mats[m] = Math.max(1, Math.ceil(n * share));
  return { bottle: paleOf(id), mats };
}

/** Game seconds a steeping takes at the still. */
export function steepSeconds(c?: Pick<Character, 'alchemy'>): number {
  return brewSeconds(c) * STEEP_TIME * (c && hasBoon(c, 'steep') ? 1 - BOON_STEEP : 1);
}

export function steepProblem(c: Character, id: PotionId): string | null {
  if (!POTIONS[id]?.pale) return 'Only a moon form is steeped.';
  if (!recipeOpen(c, id)) return brewProblem(c, id);
  const a = c.alchemy;
  const cost = steepCost(id as MoonId, c);
  if ((a?.shelf[cost.bottle] ?? 0) < 1) return `Steeping takes ${an(POTIONS[cost.bottle].name)} from the shelf.`;
  if ((a?.shelf[id] ?? 0) + brewing(c, id) >= shelfMax(c)) return `The shelf keeps ${shelfMax(c)} of each, those brewing counted.`;
  if (brewing(c) >= BREW_QUEUE) return `The still takes ${BREW_QUEUE} brews at a time.`;
  for (const [m, n] of Object.entries(cost.mats)) if ((c.mats[m] ?? 0) < n) return `Steeping takes ${n} ${MAT_NAME[m] ?? m}.`;
  return null;
}

/**
 * Steep a pale bottle from the shelf into its moon form: the bottle and the twins are paid now, and it waits at the
 * still like a brew, for a share of a brew's time. A plain bottle is taken first; one that carries an addition keeps it.
 */
export function steep(c: Character, id: PotionId): boolean {
  if (steepProblem(c, id)) return false;
  const a = alchemyOf(c);
  const cost = steepCost(id as MoonId, c);
  for (const [m, n] of Object.entries(cost.mats)) c.mats[m] -= n;
  const pale = cost.bottle;
  a.shelf[pale]--;
  const t = a.infused?.[pale];
  let plus: string | undefined;
  if (t && infusedOf(c, pale) > a.shelf[pale]) {
    plus = ADDITION_IDS.find((m) => (t[m] ?? 0) > 0);
    if (plus && --t[plus] <= 0) delete t[plus];
  }
  a.still.push({ id, left: steepSeconds(c), ...(plus ? { plus } : {}), steep: true });
  return true;
}

/** A brew done: onto the shelf, counted toward its recipe's mastery. */
function brewed(c: Character, id: PotionId, plus?: string, steeped?: boolean) {
  const a = alchemyOf(c);
  if (plus && ADDITIONS[plus]) {
    const t = ((a.infused ??= {})[id] ??= {});
    t[plus] = (t[plus] ?? 0) + 1;
  }
  const before = masteryOf(c, id);
  a.shelf[id] = (a.shelf[id] ?? 0) + 1;
  // A steeped bottle was counted when it was brewed pale.
  if (!steeped) a.brewed[id] = (a.brewed[id] ?? 0) + 1;
  if (masteryOf(c, id) !== before) a.rev++;
}

/**
 * The still works on for `dt` game seconds: live in every step (at the gate too) and for the whole of a time away,
 * which is no earning (what it brews was paid for). A long stretch finishes several in turn.
 */
export function tickBrews(c: Character, dt: number) {
  const still = c.alchemy?.still;
  if (!still?.length) return;
  let time = dt;
  while (still.length && time > 0) {
    // The brews under way are the first `stills()`; the soonest done decides the step.
    const working = still.slice(0, stills(c));
    const soonest = Math.min(...working.map((b) => b.left));
    const passed = Math.min(time, soonest);
    for (const b of working) b.left -= passed;
    time -= passed;
    if (passed < soonest) return;
    for (let i = 0; i < Math.min(stills(c), still.length); ) {
      if (still[i].left <= 0) {
        const done = still.splice(i, 1)[0];
        brewed(c, done.id as PotionId, done.plus, done.steep);
      }
      else i++;
    }
  }
}

/** How many brews a recipe's mastery `level` takes in all: 4, 12, 28, 60... (each level twice the last's brews). */
export function masteryBrews(level: number): number {
  return MASTERY_FIRST * (Math.pow(2, level) - 1);
}

/** The brews that count to a recipe's mastery: both its forms', each for two with the gift that says so. */
export function brewsOf(c: Pick<Character, 'alchemy'>, id: PotionId): number {
  const pale = paleOf(id);
  return ((c.alchemy?.brewed[pale] ?? 0) + (c.alchemy?.brewed[moonOf(pale)] ?? 0)) * (hasBoon(c, 'mastery') ? BOON_MASTERY : 1);
}

/** A recipe's mastery: how many of its levels the climber's brews have reached. */
export function masteryOf(c: Pick<Character, 'alchemy'>, id: PotionId): number {
  const n = brewsOf(c, id);
  let level = 0;
  while (level < MASTERY_MAX && n >= masteryBrews(level + 1)) level++;
  return level;
}

/** What a potion of a recipe adds at the climber's mastery: a share of what it gives. */
export function potionShare(c: Pick<Character, 'alchemy'>, id: PotionId): number {
  return POTIONS[id].share * (POTIONS[id].pale ? MOON_POTENCY : 1) * (1 + MASTERY_STEP * masteryOf(c, id)) * researchBonus(c, id) * (hasBoon(c, 'potency') ? 1 + BOON_POTENCY : 1) * (ofTheMoon(id) && hasBoon(c, 'moonbrew') ? 1 + BOON_MOONBREW : 1);
}

export function drinkProblem(c: Character, id: PotionId): string | null {
  if ((c.alchemy?.shelf[id] ?? 0) < 1) return 'None on the shelf: brew one first.';
  return null;
}

/** Drink a potion: it works for `POTION_SECONDS` of climbing more (drunk while one works, the time adds up). */
export function drink(c: Character, id: PotionId): boolean {
  if (drinkProblem(c, id)) return false;
  const a = alchemyOf(c);
  if (!(a.active[id] > 0)) a.rev++;
  a.active[id] = (a.active[id] ?? 0) + uncork(a, id);
  return true;
}

/**
 * Take a bottle of a recipe off the shelf (there is one) and say how many seconds of climbing it adds. One that
 * carries an addition is taken first, the recipe's set addition before another: Sealing Wax makes it last longer,
 * any other addition works for the bottle's time.
 */
function uncork(a: Alchemy, id: string): number {
  const POTION_SECONDS = bottleSeconds({ alchemy: a });
  a.shelf[id]--;
  const t = a.infused?.[id];
  const set = a.plus?.[id];
  const plus = t && (set && (t[set] ?? 0) > 0 ? set : ADDITION_IDS.find((m) => (t[m] ?? 0) > 0));
  if (!t || !plus) return POTION_SECONDS;
  if (--t[plus] <= 0) delete t[plus];
  const def = ADDITIONS[plus];
  if (def.gives === 'lasts') return POTION_SECONDS * (1 + additionSize({ alchemy: a }, plus));
  const on = ((a.plusActive ??= {})[id] ??= {});
  if (!((on[plus] ?? 0) > 0)) a.rev++;
  on[plus] = (on[plus] ?? 0) + POTION_SECONDS;
  return POTION_SECONDS;
}

/** Whether a recipe is kept up: when its potion runs out the climber drinks the next from the shelf, live and away. */
export function setKeep(c: Character, id: PotionId, on: boolean) {
  const a = alchemyOf(c);
  if (on) a.keep[id] = true;
  else delete a.keep[id];
  // Kept up with none working: one is drunk now.
  if (on && !(a.active[id] > 0)) drink(c, id);
}

/** Game seconds of climbing a recipe's potions will still work: what runs now, and the shelf when it is kept up. */
export function potionCover(c: Pick<Character, 'alchemy'>, id: PotionId): number {
  const a = c.alchemy;
  if (!a) return 0;
  const lasts = Object.entries(a.infused?.[id] ?? {}).reduce((s, [m, n]) => s + (ADDITIONS[m]?.gives === 'lasts' ? n * additionSize(c, m) : 0), 0);
  return (a.active[id] ?? 0) + (a.keep[id] ? ((a.shelf[id] ?? 0) + lasts) * bottleSeconds(c) : 0);
}

/** The potions working now run on for `dt` seconds of climbing; one that runs out is followed by the next if kept up. */
export function tickPotions(c: Character, dt: number) {
  const a = c.alchemy;
  if (!a) return;
  for (const id in a.active) {
    // A pale potion waits while its moon form works: the two never stack, and the pale one is not wasted.
    if (waiting(a, id)) continue;
    let remaining = dt;
    while (remaining > 0) {
      // Only spend time on effects that were active during this bottle.
      const spent = Math.min(remaining, a.active[id]);
      a.active[id] -= spent;
      remaining -= spent;
      const on = a.plusActive?.[id];
      if (on) {
        for (const m in on) {
          on[m] -= spent;
          if (on[m] <= 0 || a.active[id] <= 0) {
            delete on[m];
            a.rev++;
          }
        }
        if (!Object.keys(on).length) delete a.plusActive![id];
      }
      if (a.active[id] > 0) break;
      if (a.keep[id] && (a.shelf[id] ?? 0) > 0) a.active[id] = uncork(a, id);
      else {
        delete a.active[id];
        a.rev++;
        break;
      }
    }
  }
}

/**
 * A recipe kept up with none at work drinks again once a bottle stands on the shelf that had run dry. Asked in the game
 * itself (`step` with `g.away` set) and for time away, never in a forecast or for the bot, whose climbs stay as they were.
 */
export function keepUp(c: Character) {
  const a = c.alchemy;
  if (!a) return;
  for (const id in a.keep) if (!((a.active[id] ?? 0) > 0) && !waiting(a, id)) drink(c, id as PotionId);
}

/** Whether a pale recipe's potion waits because its moon form works. */
function waiting(a: Alchemy, id: string): boolean {
  return !POTIONS[id as PotionId]?.pale && (a.active[moonOf(id as PaleId)] ?? 0) > 0;
}

/** Whether a working potion is held back by its moon form (for the page's words). */
export function potionWaits(c: Pick<Character, 'alchemy'>, id: PotionId): boolean {
  return !!c.alchemy && (c.alchemy.active[id] ?? 0) > 0 && waiting(c.alchemy, id);
}

/** What the potions working now give: a share of each stat, of skill damage, and of drops, gold and experience. All 0 with none. */
export type PotionPowers = Record<PotionGives, number>;
export const NO_POTIONS: PotionPowers = { health: 0, armor: 0, power: 0, speed: 0, skills: 0, drops: 0, gold: 0, xp: 0, stones: 0, crit: 0, haste: 0 };
const KEPT = new WeakMap<Alchemy, { rev: number; tuning: number; powers: PotionPowers }>();

/** The working potions' powers, kept until a potion starts or ends, a mastery is reached or a dial changes. */
export function potionPowers(c: Pick<Character, 'alchemy'>): PotionPowers {
  const a = c.alchemy;
  if (!a) return NO_POTIONS;
  const kept = KEPT.get(a);
  if (kept && kept.rev === a.rev && kept.tuning === tuningChanges()) return kept.powers;
  const powers = { ...NO_POTIONS };
  const plus = new Set<string>();
  for (const id of POTION_IDS) {
    if (!((a.active[id] ?? 0) > 0) || waiting(a, id)) continue;
    const def: PotionDef = POTIONS[id];
    powers[def.gives] += potionShare(c, id);
    if (def.also) powers[def.also] += potionShare(c, id);
    // What was added to the bottles working: each addition counts once however many potions carry it.
    for (const m in a.plusActive?.[id] ?? {}) if ((a.plusActive![id][m] ?? 0) > 0) plus.add(m);
  }
  for (const m of plus) {
    const def = ADDITIONS[m];
    if (def && def.gives !== 'lasts') powers[def.gives] += additionSize(c, m);
  }
  KEPT.set(a, { rev: a.rev, tuning: tuningChanges(), powers });
  return powers;
}

const GIVES_WORDS: Record<PotionGives, string> = { health: 'health', armor: 'armor', power: 'power', speed: 'speed', skills: 'skill damage', drops: 'material drops', gold: 'gold', xp: 'experience', stones: 'stones from kills', crit: 'crit chance', haste: 'skill haste' };

/** What an addition does, in words: "+5% crit chance", "lasts 50% longer". */
export function additionWords(mat: string, c?: Pick<Character, 'alchemy'>): string {
  const def = ADDITIONS[mat];
  if (!def) return '';
  const pct = `${Math.round(additionSize(c, mat) * 1000) / 10}%`;
  return def.gives === 'lasts' ? `lasts ${pct} longer` : `+${pct} ${GIVES_WORDS[def.gives]}`;
}

/**
 * What a potion strengthens, in words for this climber, after its share ("+50% ..."). A drink for drops and stones
 * says nothing of stones until the climber has a Pentagram to set them in (the owner's call: what does not exist
 * yet is not mentioned).
 */
export function potionWords(c: Pick<Character, 'penta'>, id: PotionId): string {
  const def: PotionDef = POTIONS[id];
  if (def.gives === 'stones' && def.also) return c.penta ? `${GIVES_WORDS[def.also]}, stones from kills too` : GIVES_WORDS[def.also];
  return def.also ? `${GIVES_WORDS[def.gives]} and ${GIVES_WORDS[def.also]}` : GIVES_WORDS[def.gives];
}

/** Put right a stored alchemy: whole numbers, known recipes only, nothing below zero. */
export function repairAlchemy(c: Character) {
  const a = c.alchemy as unknown;
  if (a === undefined) return;
  if (!a || typeof a !== 'object') {
    delete c.alchemy;
    return;
  }
  const raw = a as Partial<Alchemy>;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
  const table = (t: unknown, whole: boolean) => {
    const out: Record<string, number> = {};
    if (t && typeof t === 'object') for (const id of POTION_IDS) {
      const v = num((t as Record<string, unknown>)[id]);
      if (v > 0) out[id] = whole ? Math.floor(v) : v;
    }
    return out;
  };
  const keep: Record<string, boolean> = {};
  if (raw.keep && typeof raw.keep === 'object') for (const id of POTION_IDS) if ((raw.keep as Record<string, unknown>)[id] === true) keep[id] = true;
  const still: Alchemy['still'] = [];
  if (Array.isArray(raw.still))
    for (const b of raw.still as unknown[]) {
      const id = (b as { id?: unknown })?.id;
      if (typeof id === 'string' && (POTION_IDS as readonly string[]).includes(id)) {
        const plus = (b as { plus?: unknown }).plus;
        const left = Math.min(brewSeconds(), num((b as { left?: unknown }).left) || brewSeconds());
        const steep = (b as { steep?: unknown }).steep === true && !!POTIONS[id as PotionId].pale;
        still.push({ id, left: steep ? Math.min(left, steepSeconds()) : left, ...(typeof plus === 'string' && ADDITIONS[plus] ? { plus } : {}), ...(steep ? { steep } : {}) });
      }
    }
  // The book: a save from before it (no `known`) keeps every recipe it could brew then, the first five whose tower
  // it had reached; the recipes added with the book are researched like any (alchemy.md, A19).
  const known = Array.isArray(raw.known)
    ? POTION_IDS.filter((id) => (raw.known as unknown[]).includes(id))
    : OLD_BOOK.filter((id) => (c.towers[POTIONS[id].tower]?.best ?? 0) > 0);
  let researching: Alchemy['research'];
  const r = raw.research as { mats?: unknown; left?: unknown } | undefined;
  if (r && Array.isArray(r.mats)) {
    const mats = (r.mats as unknown[]).filter((m): m is string => typeof m === 'string' && researchMats().includes(m)).slice(0, RESEARCH_SLOTS);
    const more = Math.min(passesTo('', RESEARCH_TIERS), Math.floor(num((r as { more?: unknown }).more)));
    if (mats.length) researching = { mats, left: Math.min(researchSeconds(mats.length), num(r.left) || researchSeconds(mats.length)), ...(more > 0 ? { more } : {}) };
  }
  const found = Array.isArray(raw.found) ? POTION_IDS.filter((id) => (raw.found as unknown[]).includes(id)) : undefined;
  // What research has been through. A save from before the journal says only what is known: the materials of the
  // recipes in its book were studied, and nothing more can be told.
  const strings = (v: unknown, ok: (m: string) => boolean) => (Array.isArray(v) ? [...new Set((v as unknown[]).filter((m): m is string => typeof m === 'string' && ok(m)))] : []);
  const isMat = (m: string) => researchMats().includes(m);
  const studied = Array.isArray(raw.studied) ? strings(raw.studied, isMat) : researchMats().filter((m) => known.some((id) => m in POTIONS[id].mats));
  const adds = strings(raw.adds, (m) => !!ADDITIONS[m]);
  for (const m of adds) if (!studied.includes(m)) studied.push(m);
  const journal: NonNullable<Alchemy['journal']> = [];
  if (Array.isArray(raw.journal))
    for (const e of (raw.journal as unknown[]).slice(0, JOURNAL_KEPT)) {
      const r = e as { mats?: unknown; found?: unknown; adds?: unknown; up?: unknown } | null;
      const mats = strings(r?.mats, isMat);
      const up: Record<string, number> = {};
      if (r?.up && typeof r.up === 'object') for (const m of mats) {
        const t = Math.min(researchTop(m), Math.floor(num((r.up as Record<string, unknown>)[m])));
        if (t > 0) up[m] = t;
      }
      if (mats.length) journal.push({ mats, found: strings(r?.found, (m) => (POTION_IDS as readonly string[]).includes(m)), adds: strings(r?.adds, (m) => !!ADDITIONS[m] || !!BOONS[m]), ...(Object.keys(up).length ? { up } : {}) });
    }
  const plus: Record<string, string> = {};
  if (raw.plus && typeof raw.plus === 'object') for (const id of known) {
    const m = (raw.plus as Record<string, unknown>)[id];
    if (typeof m === 'string' && adds.includes(m)) plus[id] = m;
  }
  const shelf = table(raw.shelf, true);
  const active = table(raw.active, false);
  // Bottles with an addition: never more than the shelf holds; an addition works no longer than its potion.
  const nested = (t: unknown, cap: (id: string) => number, whole: boolean) => {
    const out: Record<string, Record<string, number>> = {};
    if (t && typeof t === 'object') for (const id of POTION_IDS) {
      const row = (t as Record<string, unknown>)[id];
      let room = cap(id);
      if (!row || typeof row !== 'object' || !(room > 0)) continue;
      for (const m of ADDITION_IDS) {
        const v = Math.min(whole ? room : cap(id), whole ? Math.floor(num((row as Record<string, unknown>)[m])) : num((row as Record<string, unknown>)[m]));
        if (!(v > 0)) continue;
        (out[id] ??= {})[m] = v;
        if (whole) room -= v;
      }
    }
    return out;
  };
  const infused = nested(raw.infused, (id) => shelf[id] ?? 0, true);
  const plusActive = nested(raw.plusActive, (id) => active[id] ?? 0, false);
  const some = (t: object) => Object.keys(t).length > 0;
  const boons = strings(raw.boons, (m) => !!BOONS[m]);
  for (const m of boons) if (!studied.includes(m)) studied.push(m);
  // Research passes. A save from before the tiers had each material it studied researched once, which then taught
  // all it could: those, and the reagents of the recipes it knows, start with their first tier full.
  const passes: Record<string, number> = {};
  if (raw.passes && typeof raw.passes === 'object') for (const m of researchMats()) {
    const n = Math.min(passesTo(m, researchTop(m)), Math.floor(num((raw.passes as Record<string, unknown>)[m])));
    if (n > 0) passes[m] = n;
  }
  const taught = new Set<string>([...studied, ...adds, ...boons]);
  for (const id of known) {
    const key = (POTIONS[id] as PotionDef).key;
    if (key) taught.add(key);
    else for (const m of Object.keys(POTIONS[id].mats)) taught.add(m);
  }
  if (!(raw.passes && typeof raw.passes === 'object')) for (const m of taught) if (isMat(m)) passes[m] = Math.max(passes[m] ?? 0, passesTo(m, 1));
  // A recipe is in the book once each of its reagents' first tier is full, studied together or not.
  known.push(...discoveries(known, researchMats().filter((m) => (passes[m] ?? 0) >= passesTo(m, 1))));
  const seen = strings(raw.seen, (m) => !!FINDS[m]);
  let finds: Alchemy['finds'];
  const rf = raw.finds as { seed?: unknown; due?: unknown; n?: unknown; last?: unknown } | undefined;
  if (rf && typeof rf === 'object' && typeof rf.seed === 'number' && Number.isFinite(rf.seed)) {
    const due: Record<string, number> = {};
    if (rf.due && typeof rf.due === 'object') for (const m of FIND_IDS) {
      const v = (rf.due as Record<string, unknown>)[m];
      if (typeof v === 'number' && Number.isFinite(v)) due[m] = Math.min(v, FIND_HOURS[FINDS[m].rarity]() * 3600 * 2);
    }
    finds = { seed: rf.seed >>> 0, due, n: Math.floor(num(rf.n)), ...(typeof rf.last === 'string' && FINDS[rf.last] ? { last: rf.last } : {}) };
  }
  const cond = Math.floor(num(raw.condensing));
  const condenseLeft = Math.min(condenseSeconds(), num(raw.condenseLeft) || condenseSeconds());
  const level = (v: unknown, max: number) => Math.min(max, Math.floor(num(v)));
  const bellows = level(raw.bellows, upgradeMax('bellows'));
  const more = level(raw.stills, upgradeMax('stills'));
  c.alchemy = { ...(bellows > 0 ? { bellows } : {}), ...(more > 0 ? { stills: more } : {}), ...(cond > 0 ? { condensing: cond, condenseLeft } : {}), ...(researching ? { research: researching } : {}), ...(found ? { found } : {}), ...(studied.length ? { studied } : {}), ...(adds.length ? { adds } : {}), ...(journal.length ? { journal } : {}), ...(some(plus) ? { plus } : {}), ...(some(infused) ? { infused } : {}), ...(some(plusActive) ? { plusActive } : {}), ...(boons.length ? { boons } : {}), ...(some(passes) ? { passes } : {}), ...(raw.repeat === true ? { repeat: true } : {}), ...(seen.length ? { seen } : {}), ...(finds ? { finds } : {}), known, know: Math.min(KNOW_SHELF, Math.floor(num(raw.know))), shelf, active, keep, brewed: table(raw.brewed, true), still: still.slice(0, Math.max(BREW_QUEUE, 1)), rev: Math.floor(num(raw.rev)) };
}

/** The recipes there were before the book: a save from then knows those whose tower it had reached. */
const OLD_BOOK: PotionId[] = ['vigor', 'fury', 'shell', 'sun', 'void'];

function fmtN(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

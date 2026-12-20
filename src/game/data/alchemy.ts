/**
 * The alchemist's numbers (docs/specs/alchemy.md): what condensing experience and gold into knowledge costs, the
 * potions brewed from knowledge and a first-set tower's materials, how long one lasts, how many are kept, how
 * brewing masters a recipe, and how a warp in the past multiplies its drops. The rules are in `alchemy.ts` one
 * level up.
 */

import type { ScalarDial } from './dials';
import { TWINS } from './gear';

/**
 * What a potion strengthens: a stat by a share of it, skill damage (`spellPower`), or what the climb brings: the
 * chance of a common drop (`drops`), the gold of kills and floors (`gold`), the experience gained (`xp`), the
 * chance a kill under the Blood Moon drops a stone of power (`stones`).
 */
/** What a potion, or an addition to one, strengthens. `crit` (a share of a hit's chance, 0.05 = five points) and `haste` (skills come sooner) come only from additions. */
export type PotionGives = 'health' | 'armor' | 'power' | 'speed' | 'skills' | 'drops' | 'gold' | 'xp' | 'stones' | 'crit' | 'haste';

/** What the recipe book calls a drink (the owner's words): only its name, each works the same way. */
export type PotionKind = 'potion' | 'tincture' | 'elixir';

/** A recipe: its name, what it strengthens and by how much at its first mastery, and its reagents from the first set. */
export interface PotionDef {
  name: string;
  /** Short, for chips and buttons. */
  short: string;
  kind: PotionKind;
  gives: PotionGives;
  /** The share it adds to what it gives, before mastery. */
  share: number;
  /** A second thing it strengthens by the same share (the Seeker's Philter: every drop, the stones with them). */
  also?: PotionGives;
  /** The first-set tower its reagents drop in (a hint in the book). */
  tower: string;
  /** Its reagents and how many of each a brew takes (times `REAGENT_MULT`). Researching all of them discovers it. */
  mats: Record<string, number>;
  /** Its colour on the page and in the panel. */
  color: string;
  /** An epic find (`FINDS`) that alone teaches it: researching its reagents does not, researching the find does. */
  key?: string;
  /** A moon form's pale recipe (`MOON_FORMS`): it is the same drink made stronger, from the blood twins of its reagents. */
  pale?: PaleId;
}

/**
 * The recipe book: one drink a first-set tower from one of its commons, and three from two commons of one tower,
 * each a twentieth or so of what the bot's climb up that tower brings (`MAT_YIELD`). The reagents are the pale
 * towers' on purpose (the owner's call): under the Blood Moon the climber goes back to the first set to gather them.
 * None is known at first: researching batches of materials discovers every recipe made of them (`research`).
 */
const PALE_POTIONS = {
  vigor: { name: 'Draught of Vigor', short: 'Vigor', kind: 'potion', gives: 'health', share: 0.12, tower: 'crooked', mats: { hide: 7 }, color: '#e0584f' },
  fury: { name: 'Fang Tonic', short: 'Fury', kind: 'potion', gives: 'power', share: 0.1, tower: 'fangs', mats: { fang: 9 }, color: '#f0a040' },
  shell: { name: 'Pearlshell Tincture', short: 'Shell', kind: 'tincture', gives: 'armor', share: 0.15, tower: 'beacon', mats: { shell: 4 }, color: '#6fb6e0' },
  sun: { name: 'Sunfire Elixir', short: 'Haste', kind: 'elixir', gives: 'speed', share: 0.06, tower: 'ziggurat', mats: { sunstone: 6 }, color: '#f2d45c' },
  void: { name: 'Starless Philter', short: 'Arcana', kind: 'potion', gives: 'skills', share: 0.15, tower: 'needle', mats: { voidsilk: 9 }, color: '#b07ef0' },
  // Three that strengthen what a climb brings, not the climber (the owner's ask, 2026-12-13), each from two commons.
  // They do not make a pile: a knowledge costs about a third of the experience and gold a potion's half hour brings,
  // so the insight tincture turns gold into experience and the gilt elixir experience into gold, a little ahead of
  // even, more with mastery. Plenty is commons only (rares stay rare).
  plenty: { name: 'Gatherer’s Elixir', short: 'Plenty', kind: 'elixir', gives: 'drops', share: 0.3, tower: 'crooked', mats: { wick: 3, gel: 3 }, color: '#7fd06a' },
  sage: { name: 'Tincture of Insight', short: 'Insight', kind: 'tincture', gives: 'xp', share: 0.3, tower: 'beacon', mats: { pearl: 2, stormgel: 2 }, color: '#4fd6c4' },
  gilt: { name: 'Scarab Gilt Elixir', short: 'Gilt', kind: 'elixir', gives: 'gold', share: 0.3, tower: 'ziggurat', mats: { scarab: 5, linen: 5 }, color: '#c99a2e' },
  // From what only the Needle's chests hold (chests.md, C8): drops come more often, the stones of power with them
  // (the owner's call, 2026-12-16: it is a drink for drops, stones included, so it works before the moon too, and
  // says nothing of stones until there are any). Commons as the Gatherer's Elixir, and kills under the Blood Moon
  // drop stones more often (not chests or bosses, which always hold one).
  seeker: { name: 'Seeker’s Philter', short: 'Seeker', kind: 'potion', gives: 'stones', also: 'drops', share: 0.5, tower: 'needle', mats: { prism: 2, glass: 6 }, color: '#e06a8c' },
  // Five that only an epic find teaches (the owner's call, 2026-12-16), brewed from their tower's commons like any.
  keen: { name: 'Bellfounder’s Draught', short: 'Keen', kind: 'potion', gives: 'crit', share: 0.08, tower: 'crooked', mats: { iron: 6, wick: 3 }, color: '#9fc4ff', key: 'bellheart' },
  quick: { name: 'Brood Draught', short: 'Quick', kind: 'potion', gives: 'haste', share: 0.08, tower: 'fangs', mats: { sinew: 6, granite: 6 }, color: '#b4e36a', key: 'queenegg' },
  bulwark: { name: 'Siren’s Tonic', short: 'Bulwark', kind: 'tincture', gives: 'health', also: 'armor', share: 0.08, tower: 'beacon', mats: { shell: 3, pearl: 2 }, color: '#3fd0d8', key: 'sirenscale' },
  fortune: { name: 'Pharaoh’s Cordial', short: 'Fortune', kind: 'elixir', gives: 'gold', also: 'xp', share: 0.2, tower: 'ziggurat', mats: { scarab: 4, sunstone: 4 }, color: '#ffd166', key: 'pharaohseal' },
  eclipse: { name: 'Eclipse Elixir', short: 'Eclipse', kind: 'elixir', gives: 'power', also: 'skills', share: 0.07, tower: 'needle', mats: { glass: 6, stariron: 6 }, color: '#d0d0e8', key: 'voidheart' },
} as const satisfies Record<string, PotionDef>;

/** A recipe of the first set's book. */
export type PaleId = keyof typeof PALE_POTIONS;
export const PALE_IDS = Object.keys(PALE_POTIONS) as PaleId[];
/** A moon form's id: `bloodVigor` for `vigor`. */
export type MoonId = `blood${Capitalize<PaleId>}`;
export const moonOf = (id: PaleId): MoonId => `blood${id[0].toUpperCase()}${id.slice(1)}` as MoonId;

/**
 * The moon forms (the owner's call, 2026-12-20): under the Blood Moon every recipe has a stronger form, brewed from
 * the blood twins of its reagents (`TWINS`), `MOON_POTENCY` times as strong; and a pale bottle on the shelf can be
 * steeped into one with `STEEP_SHARE` of those twins (`steep` in `alchemy.ts`). A moon form is in the book once its
 * pale recipe is and its twins are researched; the two forms of a recipe share their mastery, and while the moon
 * form works the pale one waits, so they never stack.
 */
function moonForm(id: PaleId): PotionDef {
  const def: PotionDef = PALE_POTIONS[id];
  const mats: Record<string, number> = {};
  for (const [m, n] of Object.entries(def.mats)) mats[TWINS[m] ?? m] = n;
  // The pale colour run toward blood red.
  const hex = (k: number) => parseInt(def.color.slice(1 + 2 * k, 3 + 2 * k), 16);
  const mix = [0xc8, 0x1e, 0x2e].map((r, k) => Math.round(hex(k) * 0.55 + r * 0.45).toString(16).padStart(2, '0')).join('');
  const { key: _key, ...rest } = def;
  return { ...rest, name: `Blood ${def.name.replace(/^The /, '')}`, share: def.share, mats, color: `#${mix}`, pale: id, tower: def.tower === 'crooked' ? 'bloodspire' : `blood${def.tower}` };
}

/**
 * The recipes only the blood towers' epic finds teach (the owner's ask, 2026-12-20; alchemy.md A27): each strengthens
 * two things, brewed from its blood tower's commons. They have no moon form (they are of the moon already).
 */
const BLOOD_POTIONS = {
  ruin: { name: 'Toll of Ruin', short: 'Ruin', kind: 'potion', gives: 'power', also: 'crit', share: 0.08, tower: 'bloodspire', mats: { bloodiron: 6, redwick: 4 }, color: '#e8556a', key: 'ruinbell' },
  brood: { name: 'Brood Sight', short: 'Sight', kind: 'tincture', gives: 'speed', also: 'haste', share: 0.06, tower: 'bloodfangs', mats: { blacksinew: 6, thornfang: 5 }, color: '#b8d050', key: 'broodeye' },
  drowned: { name: 'Drowned King’s Draught', short: 'King', kind: 'potion', gives: 'health', also: 'skills', share: 0.1, tower: 'bloodbeacon', mats: { barnacle: 3, tidegel: 3 }, color: '#40b8b0', key: 'drownedcrown' },
  umbra: { name: 'Umbral Cordial', short: 'Umbra', kind: 'elixir', gives: 'xp', also: 'stones', share: 0.25, tower: 'bloodziggurat', mats: { redgold: 5, eclipsestone: 4 }, color: '#d8a040', key: 'eclipsemask' },
  moonheart: { name: 'Moonheart Elixir', short: 'Heart', kind: 'elixir', gives: 'power', also: 'armor', share: 0.12, tower: 'bloodneedle', mats: { redglass: 6, moonsteel: 6 }, color: '#f07890', key: 'moonheart' },
} as const satisfies Record<string, PotionDef>;
export type BloodId = keyof typeof BLOOD_POTIONS;
export const BLOOD_IDS = Object.keys(BLOOD_POTIONS) as BloodId[];
export type PotionId = PaleId | MoonId | BloodId;

/** Every recipe: the first set's, their moon forms in the same order, then the blood towers' own. */
export const POTIONS = { ...PALE_POTIONS, ...Object.fromEntries(PALE_IDS.map((id) => [moonOf(id), moonForm(id)])), ...BLOOD_POTIONS } as unknown as Record<PotionId, PotionDef>;
export const POTION_IDS = Object.keys(POTIONS) as PotionId[];
export const MOON_IDS = POTION_IDS.filter((id) => POTIONS[id].pale) as MoonId[];
/** The pale recipe of a moon form, or the recipe itself. */
export const paleOf = (id: PotionId): PaleId => (POTIONS[id].pale ?? id) as PaleId;
/** Whether a recipe is of the Blood Moon (a moon form, or a blood tower's own): what the Red Flame strengthens. */
export const ofTheMoon = (id: PotionId): boolean => !!POTIONS[id].pale || id in BLOOD_POTIONS;
/** A moon form is this many times as strong as its pale recipe. */
export let MOON_POTENCY = 1.5;
/** Steeping a pale bottle into its moon form takes this share of a moon brew's reagents (rounded up) and no knowledge. */
export let STEEP_SHARE = 0.35;
/** And this share of a brew's time at the still. */
export let STEEP_TIME = 0.25;

/**
 * Condensing one knowledge costs the experience of this many ordinary kills at the climber's frontier (its deepest
 * floor in the newest tower it has entered), so its price follows what the climber earns, in every set, and farming
 * an old tower does not make it cheaper. Keeping one potion up takes about a third of the experience a climb brings
 * (15% to 50% by tower, measured with the bot): a choice beside levels and training in the first set, and
 * where the pile goes once they are bought.
 */
export let KNOW_KILLS = 30;
/** And the gold of this many ordinary kills there (the pile of gold goes the same way). */
export let KNOW_GOLD_KILLS = 30;
/** Game seconds of climbing a potion lasts (it runs only while the climber climbs, live or away, never at the gate). */
export let POTION_SECONDS = 1800;
/** Potions of one recipe kept on the shelf at most: twelve hours of one kept up, about an away window. */
export let POTION_SHELF = 24;
/**
 * Game seconds the alchemist takes over one brew: an hour (the owner's call, 2026-12-13; faster brewing and
 * brewing several at once are for upgrades to come). Twice a potion's working time, so the still alone keeps
 * no recipe up for good: the shelf is what was brewed while the climber was not drinking. It runs live, at
 * the gate and away.
 */
export let BREW_SECONDS = 3600;
/** Brews waiting at the still at most, those brewing among them (a day's work). */
export let BREW_QUEUE = 24;
/** A multiple on the alchemist's speed (upgrades to come raise it). */
export let BREW_SPEED = 1;
/** Brews made at the same time, the first ones waiting (upgrades to come raise it). */
export let BREW_STILLS = 1;
/**
 * Game seconds condensing one knowledge takes (the owner's call, 2026-12-13: 20 minutes). Paid when set, made one
 * at a time, live, at the gate and away, like the still's brews.
 */
export let CONDENSE_SECONDS = 1200;
/**
 * Research (the owner's call, 2026-12-13): the alchemist knows no recipe at first. Batches of materials put into
 * research, `RESEARCH_BATCH` of one material each and `RESEARCH_SLOTS` at most, are studied for `RESEARCH_SECONDS`
 * a batch, and every recipe made only of the materials studied together is then known. Spent whether or not it finds
 * anything: what to put in is the player's guess, and the book's hints (each unknown recipe's kind and tower) help.
 */
export let RESEARCH_BATCH = 3;
export let RESEARCH_SLOTS = 3;
export let RESEARCH_SECONDS = 600;
/**
 * Research tiers (the owner's ask, 2026-12-19): each material has a research gauge, filled a pass at a time (one
 * research with it in), in `RESEARCH_TIERS` tiers. The first tier takes `RESEARCH_PASSES` passes and each later one
 * `RESEARCH_PASSES_STEP` more (3, 4, 5); what a material teaches (its recipes, its addition, a find's gift) comes
 * when its first tier is full. A rare find fills a tier a pass (one comes every two hours or so); an epic or a
 * legendary find, which comes once, has one tier and one pass.
 */
export let RESEARCH_TIERS = 3;
export let RESEARCH_PASSES = 3;
export let RESEARCH_PASSES_STEP = 1;
/**
 * Each tier past the first of a recipe's reagents (counted on average over them) makes its potion this share
 * stronger, and an addition's tier its addition: slightly, so tier III of every reagent is +15%, under two masteries.
 */
export let RESEARCH_TIER_POTENCY = 0.075;
/** Condensed knowledge kept at most (what is condensing counted). */
export let KNOW_SHELF = 60;
/** A multiple on every recipe's reagent count. */
export let REAGENT_MULT = 1;
/**
 * Mastery: a recipe's next mastery comes after twice the brews of the last (`MASTERY_FIRST`, then 3x, 7x, 15x
 * it...), each adding `MASTERY_STEP` of the potion's first strength, up to `MASTERY_MAX`. Small steps that keep
 * coming, slower and slower, in both sets.
 */
export let MASTERY_FIRST = 4;
export let MASTERY_STEP = 0.1;
export let MASTERY_MAX = 10;

/**
 * Additions (the owner's call, 2026-12-16: chest finds keep a use once the alchemist's upgrades are bought): what a
 * first-set tower's chests alone hold can be researched, and is then added to any brew for `ADD_COST` of it more.
 * The bottle carries a second, small effect while it works. Sized well under a potion: a potion's own share is 6
 * to 15%.
 */
export let ADD_COST = 1;
/** Sealing Wax: the bottle lasts this share longer. */
export let ADD_LASTS = 0.5;
export let ADD_HEALTH = 0.05;
export let ADD_CRIT = 0.05;
export let ADD_HASTE = 0.05;
export let ADD_GOLD = 0.1;
/** A rare find as an addition is about a potion's worth (a potion's own first share), one find a brew. */
export let ADD_RARE_XP = 0.12;
export let ADD_RARE_POWER = 0.1;
export let ADD_RARE_ARMOR = 0.15;
export let ADD_RARE_SPEED = 0.06;
export let ADD_RARE_SKILLS = 0.15;
/** A blood tower's rare find as an addition: its pale twin's kind, this many times as large. */
export let ADD_BLOOD_RARE = 1.5;
/**
 * How long a find takes (the owner's pick, 2026-12-16, "Scarce"): game hours of climbing in its tower on average,
 * each wait drawn evenly within `FIND_SPREAD` of that either way, so it never takes twice the average. Never shown
 * on the alchemist's page. Time away counts at what it earns (`earnRate`).
 */
export let FIND_RARE_HOURS = 2;
export let FIND_EPIC_HOURS = 12;
export let FIND_LEGEND_HOURS = 72;
export let FIND_SPREAD = 0.9;
/** How many of a find research takes (a batch of anything else is `RESEARCH_BATCH`). */
export const FIND_BATCH = 1;
/**
 * What researching a legendary find gives, for good: another still, bottles that last longer, a faster still,
 * stronger potions, cheaper knowledge.
 */
export type BoonKind = 'still' | 'lasts' | 'bellows' | 'potency' | 'thrift' | 'moonbrew' | 'shelf' | 'steep' | 'mastery' | 'condense';
export let BOON_LASTS = 0.25;
export let BOON_BELLOWS = 0.25;
export let BOON_POTENCY = 0.1;
export let BOON_THRIFT = 0.5;
/**
 * The blood towers' legendary finds give what the Blood Moon's alchemy wants: moon forms and the blood recipes
 * stronger, a bigger shelf, steeping at half the twins and half the time, brews counted twice toward mastery, and
 * knowledge made twice as fast.
 */
export let BOON_MOONBREW = 0.2;
export let BOON_SHELF = 0.5;
export let BOON_STEEP = 0.5;
export let BOON_MASTERY = 2;
export let BOON_CONDENSE = 1;
export const BOONS: Record<string, BoonKind> = {
  firstflame: 'still', worldfang: 'lasts', abysspearl: 'bellows', suntear: 'potency', eclipseshard: 'thrift',
  redflame: 'moonbrew', bloodmaw: 'shelf', tideheart: 'steep', deadsun: 'mastery', lastlight: 'condense',
};
/** What an addition does: `lasts` lengthens the bottle, anything else is a share of that power while the bottle works. */
export interface AdditionDef {
  gives: PotionGives | 'lasts';
  size: () => number;
}
/** The additions, by the material that makes them: what the first set's chests hold (`TOWER_MATS[tower].chest`), then its rare finds (`FINDS`). */
export const ADDITIONS: Record<string, AdditionDef> = {
  wax: { gives: 'lasts', size: () => ADD_LASTS },
  antivenom: { gives: 'health', size: () => ADD_HEALTH },
  whaleoil: { gives: 'crit', size: () => ADD_CRIT },
  myrrh: { gives: 'haste', size: () => ADD_HASTE },
  prism: { gives: 'gold', size: () => ADD_GOLD },
  gravedust: { gives: 'xp', size: () => ADD_RARE_XP },
  kingvenom: { gives: 'power', size: () => ADD_RARE_POWER },
  ambergris: { gives: 'armor', size: () => ADD_RARE_ARMOR },
  sunresin: { gives: 'speed', size: () => ADD_RARE_SPEED },
  stardust: { gives: 'skills', size: () => ADD_RARE_SKILLS },
  // The blood towers' rare finds: the pale rares' kinds, `ADD_BLOOD_RARE` as large.
  weepash: { gives: 'xp', size: () => ADD_RARE_XP * ADD_BLOOD_RARE },
  thornvenom: { gives: 'power', size: () => ADD_RARE_POWER * ADD_BLOOD_RARE },
  redamber: { gives: 'armor', size: () => ADD_RARE_ARMOR * ADD_BLOOD_RARE },
  blackresin: { gives: 'speed', size: () => ADD_RARE_SPEED * ADD_BLOOD_RARE },
  reddust: { gives: 'skills', size: () => ADD_RARE_SKILLS * ADD_BLOOD_RARE },
};
export const ADDITION_IDS = Object.keys(ADDITIONS);
/** Researches kept in the alchemist's journal. */
export const JOURNAL_KEPT = 24;

/** This module's single-number tuning constants, for `SCALAR_DIALS` (only the module that declares one can set it). */
export const ALCHEMY_DIALS: Record<string, ScalarDial> = {
  KNOW_KILLS: { family: 'alchemy', get: () => KNOW_KILLS, set: (v) => (KNOW_KILLS = v) },
  KNOW_GOLD_KILLS: { family: 'alchemy', get: () => KNOW_GOLD_KILLS, set: (v) => (KNOW_GOLD_KILLS = v) },
  POTION_SECONDS: { family: 'alchemy', get: () => POTION_SECONDS, set: (v) => (POTION_SECONDS = v) },
  POTION_SHELF: { family: 'alchemy', get: () => POTION_SHELF, set: (v) => (POTION_SHELF = v) },
  CONDENSE_SECONDS: { family: 'alchemy', get: () => CONDENSE_SECONDS, set: (v) => (CONDENSE_SECONDS = v) },
  RESEARCH_BATCH: { family: 'alchemy', get: () => RESEARCH_BATCH, set: (v) => (RESEARCH_BATCH = v) },
  RESEARCH_SLOTS: { family: 'alchemy', get: () => RESEARCH_SLOTS, set: (v) => (RESEARCH_SLOTS = v) },
  RESEARCH_SECONDS: { family: 'alchemy', get: () => RESEARCH_SECONDS, set: (v) => (RESEARCH_SECONDS = v) },
  RESEARCH_TIERS: { family: 'alchemy', get: () => RESEARCH_TIERS, set: (v) => (RESEARCH_TIERS = v) },
  RESEARCH_PASSES: { family: 'alchemy', get: () => RESEARCH_PASSES, set: (v) => (RESEARCH_PASSES = v) },
  RESEARCH_PASSES_STEP: { family: 'alchemy', get: () => RESEARCH_PASSES_STEP, set: (v) => (RESEARCH_PASSES_STEP = v) },
  RESEARCH_TIER_POTENCY: { family: 'alchemy', get: () => RESEARCH_TIER_POTENCY, set: (v) => (RESEARCH_TIER_POTENCY = v) },
  KNOW_SHELF: { family: 'alchemy', get: () => KNOW_SHELF, set: (v) => (KNOW_SHELF = v) },
  REAGENT_MULT: { family: 'alchemy', get: () => REAGENT_MULT, set: (v) => (REAGENT_MULT = v) },
  MASTERY_FIRST: { family: 'alchemy', get: () => MASTERY_FIRST, set: (v) => (MASTERY_FIRST = v) },
  MASTERY_STEP: { family: 'alchemy', get: () => MASTERY_STEP, set: (v) => (MASTERY_STEP = v) },
  MASTERY_MAX: { family: 'alchemy', get: () => MASTERY_MAX, set: (v) => (MASTERY_MAX = v) },
  BREW_SECONDS: { family: 'alchemy', get: () => BREW_SECONDS, set: (v) => (BREW_SECONDS = v) },
  BREW_QUEUE: { family: 'alchemy', get: () => BREW_QUEUE, set: (v) => (BREW_QUEUE = v) },
  BREW_SPEED: { family: 'alchemy', get: () => BREW_SPEED, set: (v) => (BREW_SPEED = v) },
  BREW_STILLS: { family: 'alchemy', get: () => BREW_STILLS, set: (v) => (BREW_STILLS = v) },
  ADD_COST: { family: 'alchemy', get: () => ADD_COST, set: (v) => (ADD_COST = v) },
  ADD_LASTS: { family: 'alchemy', get: () => ADD_LASTS, set: (v) => (ADD_LASTS = v) },
  ADD_HEALTH: { family: 'alchemy', get: () => ADD_HEALTH, set: (v) => (ADD_HEALTH = v) },
  ADD_CRIT: { family: 'alchemy', get: () => ADD_CRIT, set: (v) => (ADD_CRIT = v) },
  ADD_HASTE: { family: 'alchemy', get: () => ADD_HASTE, set: (v) => (ADD_HASTE = v) },
  ADD_GOLD: { family: 'alchemy', get: () => ADD_GOLD, set: (v) => (ADD_GOLD = v) },
  ADD_RARE_XP: { family: 'alchemy', get: () => ADD_RARE_XP, set: (v) => (ADD_RARE_XP = v) },
  ADD_RARE_POWER: { family: 'alchemy', get: () => ADD_RARE_POWER, set: (v) => (ADD_RARE_POWER = v) },
  ADD_RARE_ARMOR: { family: 'alchemy', get: () => ADD_RARE_ARMOR, set: (v) => (ADD_RARE_ARMOR = v) },
  ADD_RARE_SPEED: { family: 'alchemy', get: () => ADD_RARE_SPEED, set: (v) => (ADD_RARE_SPEED = v) },
  ADD_RARE_SKILLS: { family: 'alchemy', get: () => ADD_RARE_SKILLS, set: (v) => (ADD_RARE_SKILLS = v) },
  FIND_RARE_HOURS: { family: 'alchemy', get: () => FIND_RARE_HOURS, set: (v) => (FIND_RARE_HOURS = v) },
  FIND_EPIC_HOURS: { family: 'alchemy', get: () => FIND_EPIC_HOURS, set: (v) => (FIND_EPIC_HOURS = v) },
  FIND_LEGEND_HOURS: { family: 'alchemy', get: () => FIND_LEGEND_HOURS, set: (v) => (FIND_LEGEND_HOURS = v) },
  FIND_SPREAD: { family: 'alchemy', get: () => FIND_SPREAD, set: (v) => (FIND_SPREAD = v) },
  BOON_LASTS: { family: 'alchemy', get: () => BOON_LASTS, set: (v) => (BOON_LASTS = v) },
  BOON_BELLOWS: { family: 'alchemy', get: () => BOON_BELLOWS, set: (v) => (BOON_BELLOWS = v) },
  BOON_POTENCY: { family: 'alchemy', get: () => BOON_POTENCY, set: (v) => (BOON_POTENCY = v) },
  BOON_THRIFT: { family: 'alchemy', get: () => BOON_THRIFT, set: (v) => (BOON_THRIFT = v) },
  ADD_BLOOD_RARE: { family: 'alchemy', get: () => ADD_BLOOD_RARE, set: (v) => (ADD_BLOOD_RARE = v) },
  BOON_MOONBREW: { family: 'alchemy', get: () => BOON_MOONBREW, set: (v) => (BOON_MOONBREW = v) },
  BOON_SHELF: { family: 'alchemy', get: () => BOON_SHELF, set: (v) => (BOON_SHELF = v) },
  BOON_STEEP: { family: 'alchemy', get: () => BOON_STEEP, set: (v) => (BOON_STEEP = v) },
  BOON_MASTERY: { family: 'alchemy', get: () => BOON_MASTERY, set: (v) => (BOON_MASTERY = v) },
  BOON_CONDENSE: { family: 'alchemy', get: () => BOON_CONDENSE, set: (v) => (BOON_CONDENSE = v) },
  MOON_POTENCY: { family: 'alchemy', get: () => MOON_POTENCY, set: (v) => (MOON_POTENCY = v) },
  STEEP_SHARE: { family: 'alchemy', get: () => STEEP_SHARE, set: (v) => (STEEP_SHARE = v) },
  STEEP_TIME: { family: 'alchemy', get: () => STEEP_TIME, set: (v) => (STEEP_TIME = v) },
};

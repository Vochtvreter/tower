/**
 * The gear tables: each class's pieces and seven lines, the bands of ranks
 * and their sizes, gold and materials per tower, what each monster drops and
 * how often, and the tiers a piece is raised through. The rules that use them
 * are in `gear.ts` one level up.
 */

import type { BonusStat, ClassId, EffectId, Piece } from '../types';
import type { EnemyType } from './enemies';
import type { ScalarDial } from './dials';

/*
 * A climber owns three pieces of gear (weapon, off hand, armor) for good.
 * Nothing is found: monsters drop materials, and materials and gold raise
 * the pieces' lines, rank by rank. `gear.ts` holds the rules; the numbers
 * and tables are here. docs/material-rework.md has the reasons.
 */

/**
 * One of a class's three pieces of gear. Its tier is its look (`looks`, after
 * a plain start), on the Upgrades screen and on the climber: each tier is
 * bought with a tower's boss drops and opens the next band of its lines' ranks.
 */
export interface PieceDef {
  name: string;
  /** A word for it in a sentence ("the sword"). */
  short: string;
  /** Its looks after the plain one, in order. */
  looks: string[];
  /** Its small icon in `sprites.ts`. */
  icon: string;
}

/** The names of a piece's tiers past Ascended: one for each tower of the Blood Moon whose boss raises it. */
export const MOON_TIERS = ['Moonlit', 'Thorned', 'Tidewrought', 'Sun-eaten', 'Moonsworn'];

/** Roman numerals for towers and their bands of ranks. */
export const TIER_NAME = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
/**
 * How big gear is at the top of each tower's band (index 0 is the first
 * tower's), before the class's `BAND_SIZE`. Speed, crit and the lines that
 * strengthen skills multiply everything else, so they grow on the gentler
 * scale.
 */
export const TIER_SCALE = [1, 1.85, 3.42, 6.33, 11.7, 30, 55, 100, 185, 340];
/**
 * Every soft band ends `BAND_GROWTH_MIN_SOFT` times the one before: at [1, 1.25, 1.55, 1.9, 2.3] the late bands
 * grew 1.21x and a late soft rank changed no climb at all (Sigil and Wards, playtest round 3, B2). A late rank
 * is now about 40% bigger; growing them faster still (1.3x a band) took 11% off the Spellwright's Needle.
 */
export const TIER_SCALE_SOFT = [1, 1.25, 1.6, 2.05, 2.6, 6, 7.6, 9.6, 12.2, 15.4];
export const BAND_GROWTH_MIN_SOFT = 1.25;

/** What a material is for. Every tower has one material for each. */
export type MatRole = 'offense' | 'defense' | 'swift' | 'arcane';
/** A material's place in its tower: a common for one or two roles, the rare, the boss's, or the one only its chests hold. */
export type MatKind = MatRole | 'rare' | 'boss' | 'chest';

/**
 * Each tower's materials by what they buy. Commons raise the lines of their
 * role, the rare pays for each line's last rank of the band (its capstone)
 * and the boss's raise a piece to its next tier, with a few of the tower's
 * chest material (`chest`: only its treasure chests hold it, `chest.ts`;
 * the alchemist's upgrades take it too). The first
 * tower has a material for speed and another for skills (it has four
 * monsters, and it is where the roles are learned); later towers have one
 * for both.
 */
export const TOWER_MATS: Record<string, Record<MatKind, string>> = {
  crooked: { offense: 'iron', defense: 'hide', swift: 'gel', arcane: 'wick', rare: 'lantern', boss: 'glyph', chest: 'wax' },
  fangs: { offense: 'fang', defense: 'granite', swift: 'sinew', arcane: 'sinew', rare: 'heartstone', boss: 'broodsilk', chest: 'antivenom' },
  beacon: { offense: 'pearl', defense: 'shell', swift: 'stormgel', arcane: 'stormgel', rare: 'locket', boss: 'lens', chest: 'whaleoil' },
  ziggurat: { offense: 'scarab', defense: 'linen', swift: 'sunstone', arcane: 'sunstone', rare: 'sundisc', boss: 'crown', chest: 'myrrh' },
  needle: { offense: 'glass', defense: 'stariron', swift: 'voidsilk', arcane: 'voidsilk', rare: 'fallenstar', boss: 'ember', chest: 'prism' },
};

/**
 * Every material's twin under the Blood Moon (docs/specs/blood-moon.md, B10): in a blood tower a monster drops the
 * twin of what it drops in a pale one, so each blood tower's band is paid in its own materials, as in the first set.
 */
export const TWINS: Record<string, string> = {
  iron: 'bloodiron', hide: 'nighthide', gel: 'clotgel', wick: 'redwick', lantern: 'moonlantern', glyph: 'weepglyph',
  wax: 'blackwax', antivenom: 'bloodserum', whaleoil: 'redoil', myrrh: 'bittermyrrh', prism: 'bloodprism',
  fang: 'thornfang', granite: 'veingranite', sinew: 'blacksinew', heartstone: 'bloodheart', broodsilk: 'eggsilk',
  pearl: 'redpearl', shell: 'barnacle', stormgel: 'tidegel', locket: 'moonlocket', lens: 'eyelens',
  scarab: 'redgold', linen: 'stainlinen', sunstone: 'eclipsestone', sundisc: 'blackdisc', crown: 'burntcrown',
  glass: 'redglass', stariron: 'moonsteel', voidsilk: 'bloodsilk', fallenstar: 'bloodstar', ember: 'moonember',
};
for (const [blood, pale] of [['bloodspire', 'crooked'], ['bloodfangs', 'fangs'], ['bloodbeacon', 'beacon'], ['bloodziggurat', 'ziggurat'], ['bloodneedle', 'needle']] as const) {
  TOWER_MATS[blood] = Object.fromEntries(Object.entries(TOWER_MATS[pale]).map(([kind, mat]) => [kind, TWINS[mat]])) as Record<MatKind, string>;
}

/**
 * How rare a material is (the owner's call, 2026-12-16: every drop wears its rarity, and more kinds can be added):
 * a tower's commons, what only its chests hold, its rare, its boss's drop, and the alchemist's finds (`FINDS`), which
 * say their own. A new kind of drop is an entry in `KIND_RARITY`; the UI's colours are keyed by `Rarity`.
 */
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
export const RARITY_NAME: Record<Rarity, string> = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' };
export const KIND_RARITY: Record<MatKind, Rarity> = { offense: 'common', defense: 'common', swift: 'common', arcane: 'common', chest: 'uncommon', rare: 'rare', boss: 'epic' };
let RARITY_OF: Record<string, Rarity> | null = null;
/** A material's rarity, from its place in its tower (`TOWER_MATS`); common for anything unknown. */
export function rarityOf(mat: string): Rarity {
  if (!RARITY_OF) {
    RARITY_OF = {};
    for (const mats of Object.values(TOWER_MATS)) for (const [kind, m] of Object.entries(mats)) RARITY_OF[m] = KIND_RARITY[kind as MatKind];
    for (const [m, def] of Object.entries(FINDS)) RARITY_OF[m] = def.rarity;
  }
  return RARITY_OF[mat] ?? 'common';
}

/**
 * The alchemist's finds (the owner's call, 2026-12-16: rarer drops made for the alchemist, so that the gear's rares
 * and boss drops keep their rates): a rare, an epic and a legendary one a first-set tower, found while climbing
 * there (`tickFinds` in `alchemy.ts`; how long a find takes is in `data/alchemy.ts` and never shown), and the same in
 * each blood tower. They pay for nothing in the gear and are no part of `TOWER_MATS`.
 */
export interface FindDef {
  tower: string;
  rarity: 'rare' | 'epic' | 'legendary';
}
export const FINDS: Record<string, FindDef> = {
  gravedust: { tower: 'crooked', rarity: 'rare' }, bellheart: { tower: 'crooked', rarity: 'epic' }, firstflame: { tower: 'crooked', rarity: 'legendary' },
  kingvenom: { tower: 'fangs', rarity: 'rare' }, queenegg: { tower: 'fangs', rarity: 'epic' }, worldfang: { tower: 'fangs', rarity: 'legendary' },
  ambergris: { tower: 'beacon', rarity: 'rare' }, sirenscale: { tower: 'beacon', rarity: 'epic' }, abysspearl: { tower: 'beacon', rarity: 'legendary' },
  sunresin: { tower: 'ziggurat', rarity: 'rare' }, pharaohseal: { tower: 'ziggurat', rarity: 'epic' }, suntear: { tower: 'ziggurat', rarity: 'legendary' },
  stardust: { tower: 'needle', rarity: 'rare' }, voidheart: { tower: 'needle', rarity: 'epic' }, eclipseshard: { tower: 'needle', rarity: 'legendary' },
  // The blood towers' own (the owner's ask, 2026-12-20; alchemy.md A27): a rare, an epic and a legendary each too.
  weepash: { tower: 'bloodspire', rarity: 'rare' }, ruinbell: { tower: 'bloodspire', rarity: 'epic' }, redflame: { tower: 'bloodspire', rarity: 'legendary' },
  thornvenom: { tower: 'bloodfangs', rarity: 'rare' }, broodeye: { tower: 'bloodfangs', rarity: 'epic' }, bloodmaw: { tower: 'bloodfangs', rarity: 'legendary' },
  redamber: { tower: 'bloodbeacon', rarity: 'rare' }, drownedcrown: { tower: 'bloodbeacon', rarity: 'epic' }, tideheart: { tower: 'bloodbeacon', rarity: 'legendary' },
  blackresin: { tower: 'bloodziggurat', rarity: 'rare' }, eclipsemask: { tower: 'bloodziggurat', rarity: 'epic' }, deadsun: { tower: 'bloodziggurat', rarity: 'legendary' },
  reddust: { tower: 'bloodneedle', rarity: 'rare' }, moonheart: { tower: 'bloodneedle', rarity: 'epic' }, lastlight: { tower: 'bloodneedle', rarity: 'legendary' },
};
export const FIND_IDS = Object.keys(FINDS);

export const MAT_NAME: Record<string, string> = {
  gravedust: 'Grave Dust', bellheart: 'Bell Heart', firstflame: 'First Flame', kingvenom: 'King’s Venom', queenegg: 'Queen’s Egg', worldfang: 'World Fang',
  ambergris: 'Ambergris', sirenscale: 'Siren Scale', abysspearl: 'Abyssal Pearl', sunresin: 'Sun Resin', pharaohseal: 'Pharaoh’s Seal', suntear: 'Tear of the Sun',
  stardust: 'Stardust', voidheart: 'Void Heart', eclipseshard: 'Eclipse Shard',
  weepash: 'Weeping Ash', ruinbell: 'Bell of Ruin', redflame: 'Red Flame', thornvenom: 'Thorn Venom', broodeye: 'Brood Eye', bloodmaw: 'Blood Maw',
  redamber: 'Red Amber', drownedcrown: 'Drowned Crown', tideheart: 'Heart of the Tide', blackresin: 'Black Resin', eclipsemask: 'Eclipse Mask', deadsun: 'Dead Sun',
  reddust: 'Red Stardust', moonheart: 'Moon Heart', lastlight: 'Last Light',
  iron: 'Iron', hide: 'Hide', gel: 'Gloom Gel', wick: 'Ghost Wick', lantern: 'Wraith Lantern', glyph: 'Bell Glyph',
  fang: 'Fang', granite: 'Granite Chip', sinew: 'Sinew', heartstone: 'Heartstone', broodsilk: 'Brood Silk',
  pearl: 'Pearl', shell: 'Shell', stormgel: 'Storm Gel', locket: 'Drowned Locket', lens: 'Beacon Lens',
  scarab: 'Scarab Gold', linen: 'Grave Linen', sunstone: 'Sunstone', sundisc: 'Sun Disc', crown: 'Crown Shard',
  glass: 'Black Glass', stariron: 'Star Iron', voidsilk: 'Void Silk', fallenstar: 'Fallen Star', ember: 'Corona Ember',
  wax: 'Sealing Wax', antivenom: 'Antivenom', whaleoil: 'Whale Oil', myrrh: 'Myrrh', prism: 'Moon Prism',
  blackwax: 'Black Wax', bloodserum: 'Blood Serum', redoil: 'Red Oil', bittermyrrh: 'Bitter Myrrh', bloodprism: 'Blood Prism',
  bloodiron: 'Blood Iron', nighthide: 'Night Hide', clotgel: 'Clot Gel', redwick: 'Red Wick', moonlantern: 'Moon Lantern', weepglyph: 'Weeping Glyph',
  thornfang: 'Thorn Fang', veingranite: 'Veined Granite', blacksinew: 'Black Sinew', bloodheart: 'Bloodheart', eggsilk: 'Egg-sac Silk',
  redpearl: 'Red Pearl', barnacle: 'Barnacle', tidegel: 'Tide Gel', moonlocket: 'Moonlit Locket', eyelens: 'Beacon Eye',
  redgold: 'Red Gold', stainlinen: 'Stained Linen', eclipsestone: 'Eclipse Stone', blackdisc: 'Black Disc', burntcrown: 'Burnt Crown',
  redglass: 'Red Glass', moonsteel: 'Moonsteel', bloodsilk: 'Blood Silk', bloodstar: 'Blood Star', moonember: 'Moon Ember',
};

/** One of a material with its article: "a Bell Heart", "an Eclipse Shard". */
export const aMat = (mat: string): string => `${/^[AEIOU]/.test(MAT_NAME[mat]) ? 'an' : 'a'} ${MAT_NAME[mat]}`;

/** What every monster drops: its common, and its rare if it has one. A boss always drops its own. */
export const DROPS: Record<EnemyType, [common: string, rare?: string]> = {
  slime: ['gel'], bat: ['hide'], bones: ['iron'], wraith: ['wick', 'lantern'], warden: ['glyph'],
  spider: ['fang'], serpent: ['sinew'], gargoyle: ['granite', 'heartstone'], matriarch: ['broodsilk'],
  jelly: ['stormgel'], crab: ['shell'], drowned: ['pearl', 'locket'], keeper: ['lens'],
  scarab: ['scarab'], mummy: ['linen'], priest: ['sunstone', 'sundisc'], king: ['crown'],
  glass: ['glass'], eye: ['voidsilk'], herald: ['stariron', 'fallenstar'], eclipse: ['ember'],
};

/** A line of a piece: one stat (or one thing skills do) that ranks raise. */
export interface LineDef {
  id: string;
  name: string;
  piece: Piece;
  role: MatRole;
  /** What the line gives at the size of a first-tower band's top (times `scaleAt`). */
  stats?: Partial<Record<BonusStat, number>>;
  fx?: { id: EffectId; value: number };
  /**
   * Its share of a band's price beside the class's other lines (`rankCost`; 1 for the big stats): a band's gold and
   * each material still cost what they did, split by these. The soft lines (speed, crit, the skill lines) grow
   * 1.25x a band where the big stats grow about 2x, so at an even price a whole band of them was worth 3 to 30
   * times less a gold (playtest round 4, T3: "+0.03 speed for 6,129 gold").
   */
  price: number;
}

/** The price weight of a soft line (`LineDef.price`). */
const SOFT_PRICE = 0.4;

/** Speed and the skill lines are worth this much more than their plain size, so the materials for them buy something that counts. */
const SWIFT_WORTH = 1.75;
/**
 * The speed lines are worth this much: at `SWIFT_WORTH` a whole speed line was about a tenth of the climber's
 * speed and a rank +0.01 for up to 200k gold, a third of a power line's worth (balance B3). Now a speed line is
 * worth a half to three quarters of the power line on its piece.
 */
const SPEED_WORTH = 2.8;
/** Each class's seven lines over its three pieces. */
export const GEAR_LINES: Record<ClassId, LineDef[]> = {
  // The knight's damage is in his blade (Edge) and his shield and mending are modest, for the same reason his
  // armor grows slowly (`CLASSES`): he should be worn down by a floor's fights, not only timed out by its boss.
  // Point and Mending are priced lower still (`price`): a whole band of Point was worth a third of Edge's a gold,
  // and Mending's a tenth of Padding's in the Needle, where a bigger Mending changed nothing either (round 4, T3).
  knight: [
    { id: 'edge', name: 'Edge', piece: 'weapon', role: 'offense', stats: { power: 22.2 }, price: 1 },
    { id: 'balance', name: 'Balance', piece: 'weapon', role: 'swift', stats: { speed: 0.11 * SPEED_WORTH }, price: SOFT_PRICE },
    { id: 'point', name: 'Point', piece: 'weapon', role: 'offense', stats: { crit: 5 }, price: 0.3 },
    { id: 'facing', name: 'Facing', piece: 'offhand', role: 'defense', stats: { armor: 12 }, price: 1 },
    { id: 'sigil', name: 'Sigil', piece: 'offhand', role: 'arcane', fx: { id: 'haste', value: 0.025 * SWIFT_WORTH }, price: SOFT_PRICE },
    { id: 'padding', name: 'Padding', piece: 'armor', role: 'defense', stats: { health: 80 }, price: 1 },
    { id: 'mending', name: 'Mending', piece: 'armor', role: 'defense', stats: { regen: 0.56 }, price: 0.6 },
  ],
  // Wards makes every ward of hers bigger (`wardBoost`: Ward Page's, Mirror Page's, Lifebind's). It once put up a ward
  // of its own at the door, which only stood in for Ward Page's cast and was worth 0.04 to 0.2 rooms for the whole
  // line; now 0.5 to 1.2, about Margins (playtest round 2). Twice that since round 4 (T3): a whole band of it was
  // still worth a fifth of Seals' at the Needle's door.
  spellwright: [
    { id: 'ink', name: 'Ink', piece: 'weapon', role: 'offense', stats: { power: 15 }, price: 1 },
    { id: 'binding', name: 'Binding', piece: 'weapon', role: 'swift', stats: { speed: 0.14 * SPEED_WORTH }, price: SOFT_PRICE },
    { id: 'margins', name: 'Margins', piece: 'weapon', role: 'offense', stats: { crit: 6 }, price: SOFT_PRICE },
    { id: 'wards', name: 'Wards', piece: 'offhand', role: 'arcane', fx: { id: 'wardBoost', value: 0.05 * SWIFT_WORTH }, price: SOFT_PRICE },
    { id: 'seals', name: 'Seals', piece: 'offhand', role: 'arcane', fx: { id: 'spellPower', value: 0.06 * SWIFT_WORTH }, price: SOFT_PRICE },
    { id: 'lining', name: 'Lining', piece: 'armor', role: 'defense', stats: { health: 64 }, price: 1 },
    { id: 'weave', name: 'Weave', piece: 'armor', role: 'defense', stats: { armor: 14 }, price: 1 },
  ],
  // The Demon Hunter's damage is in his string and his speed; his Cross makes his skills bite and come round sooner.
  hunter: [
    { id: 'draw', name: 'Draw', piece: 'weapon', role: 'offense', stats: { power: 18 }, price: 1 },
    { id: 'trigger', name: 'Trigger', piece: 'weapon', role: 'swift', stats: { speed: 0.13 * SPEED_WORTH }, price: SOFT_PRICE },
    { id: 'sights', name: 'Sights', piece: 'weapon', role: 'offense', stats: { crit: 6 }, price: SOFT_PRICE },
    { id: 'relic', name: 'Relic', piece: 'offhand', role: 'arcane', fx: { id: 'spellPower', value: 0.06 * SWIFT_WORTH }, price: SOFT_PRICE },
    { id: 'rosary', name: 'Rosary', piece: 'offhand', role: 'arcane', fx: { id: 'haste', value: 0.025 * SWIFT_WORTH }, price: SOFT_PRICE },
    { id: 'leather', name: 'Leather', piece: 'armor', role: 'defense', stats: { health: 72 }, price: 1 },
    { id: 'studs', name: 'Studs', piece: 'armor', role: 'defense', stats: { armor: 13 }, price: 1 },
  ],
  // The Clown's are the Demon Hunter's in kind, sized between his and the Knight's: his gags are in the horn.
  clown: [
    { id: 'bonk', name: 'Bonk', piece: 'weapon', role: 'offense', stats: { power: 22 }, price: 1 },
    { id: 'bounce', name: 'Bounce', piece: 'weapon', role: 'swift', stats: { speed: 0.12 * SPEED_WORTH }, price: SOFT_PRICE },
    { id: 'punchline', name: 'Punchline', piece: 'weapon', role: 'offense', stats: { crit: 6 }, price: SOFT_PRICE },
    { id: 'honk', name: 'Honk', piece: 'offhand', role: 'arcane', fx: { id: 'spellPower', value: 0.06 * SWIFT_WORTH }, price: SOFT_PRICE },
    { id: 'timing', name: 'Timing', piece: 'offhand', role: 'arcane', fx: { id: 'haste', value: 0.025 * SWIFT_WORTH }, price: SOFT_PRICE },
    { id: 'stuffing', name: 'Stuffing', piece: 'armor', role: 'defense', stats: { health: 74 }, price: 1 },
    { id: 'patches', name: 'Patches', piece: 'armor', role: 'defense', stats: { armor: 13 }, price: 1 },
  ],
};

/**
 * Ranks in each tower's band, a line. The long towers have more, smaller
 * ranks: with five, a band was bought up well before its tower's top and
 * the Ziggurat and the Needle went an hour with nothing new.
 */
export const BAND_RANKS: number[] = [5, 5, 6, 8, 10, 10, 10, 12, 14, 16];
/** A band's last rank costs this many times its first, however many ranks it has. */
export let BAND_RISE = 1.81;
/** The ranks past the last band come in stretches of this many, each ending in a capstone, and are priced as a band this long that keeps rising. */
export let ASCEND_BAND = 5;
/** A band's ranks cost this share of what the class gathers of the material on the way up its tower (`MAT_YIELD`). */
export let BAND_SHARE = 0.9;
/**
 * The same share for the first set's bands after the first and its Ascended stretch. Lower since the owner's call
 * of 2026-12-19, when a band came to be paid in its own tower's materials alone: earlier, later towers' commons paid
 * for it one for one and earlier ones ten for one, and at 0.9 alone set one ran up to 18% slow (the Spellwright's
 * Ziggurat 36%). The merchant is not part of the pacing (the owner: an active mechanic), so the bands carry it.
 */
export let BAND_SHARE_LATER = 0.7;

/**
 * A line's first ranks cost these shares of their price (materials and
 * gold), so a new climber meets the gear in the first minutes: at the full
 * price the first rank came after ten. The rest of the first band pays for
 * them (`rankCost`), so the band costs what it would without. Rank 1 alone
 * at a quarter made rank 2 five times its price for the same gain (208 then
 * 1,087 gold: playtest round 4, T6); a ramp keeps each step near twice.
 */
export const FIRST_RANKS = [0.25, 0.5, 0.75];
/** The top of every band for speed, crit and the skill lines, as a multiple of `TIER_SCALE_SOFT`: one rising curve for both classes. */
export let BAND_SIZE_SOFT = 1.4;
/**
 * The top of each tower's band for the big stats, per class, as a multiple of
 * `TIER_SCALE`. Set so the two classes keep pace tower by tower
 * (docs/material-rework.md): they kill at very different rates. Each band
 * must end at least `BAND_GROWTH_MIN` times the one before it (size x tier):
 * the Knight's Beacon band grew 1.37x and the Spellwright's Ziggurat band
 * 1.25x, so their ranks were a few points each and levels carried those
 * towers (balance B3; a test checks).
 */
export const BAND_GROWTH_MIN = 1.4;
export const BAND_SIZE: Record<ClassId, number[]> = {
  // Round 3 (B2): her Fangs band was 2.3, so it ended 1.70x her Spire band and its ranks were smaller than the
  // Spire's; both classes' Fangs bands now end about twice their Spire's (the Knight's Beacon band follows for
  // `BAND_GROWTH_MIN`), and her Needle band is smaller for her bigger soft lines and ranks.
  knight: [2.73, 3.5, 2.66, 2.5, 2.85, 3.0, 3.0, 3.0, 3.0, 3.0],
  spellwright: [2.5, 2.65, 3.7, 2.88, 3.6, 3.6, 3.6, 3.6, 3.6, 3.6],
  hunter: [2.6, 3.4, 3.2, 2.7, 2.85, 3.0, 3.0, 3.0, 3.0, 3.0],
  // The Clown starts frail, so his first bands are big, and his Needle's is small: every one of his timed gags echoes
  // there. His blood bands (VI to X) grow from that small one, so they are bigger than the others': at 2.8 to 3.0 the
  // Blood Ziggurat took him 42 hours and a third of his climbs never finished the act (what is still off is in ISSUES.md).
  clown: [3.6, 4.4, 3.75, 2.84, 2.16, 3.5, 3.6, 3.7, 4.0, 3.3],
};
/**
 * Gold all the ranks of a tower's band cost together, per class: sized from
 * what each class earns in the tower (they earn at very different rates), so
 * that gold runs short somewhere in every tower and the player weighs gear
 * against training. A band takes what the tower pays, less its trainings:
 * the gold of the boss farm before it is carried in, so a band sized from
 * the climb alone leaves a pile that grows tower by tower (the Ziggurat's
 * and the Needle's were half this, and the next rank never once waited on
 * gold there).
 */
export const BAND_GOLD: Record<ClassId, number[]> = {
  // Shrunk with the gold a kill pays (docs/specs/retune.md, T4): each band is what it was times what gold is worth in
  // its tower (`GOLD_SHRINK` in save.ts: 0.40 in the Spire down to 0.008 in the Blood Needle), so it takes as long
  // to pay for. The Beacon's band costs less than the Fangs': it always cost less of what its tower pays.
  // The last band is 15% under that and the Blood Ziggurat's 27%: at the measured worth the Ziggurat ran a sixth slow.
  // The Blood Moon's bands (VI to X): sized with scripts/blood.cjs so that each runs short somewhere in its tower
  // (the Knight ran out in the Blood Ziggurat, the Spellwright in the Beacon), one seed each (blood-moon.md, B12).
  // Doubled since (the owner's call, 2026-12-13): sized from the bot, which never leaves, they ran short only for a
  // player at the game all day. One who checks in spends two to five times the game hours in a tower, so owned
  // every band and still held up to 2.7 times its gold (scripts/calendar.cjs --towers); doubled, that is 0.55.
  // The Spellwright's Needle band is 15% under its measured worth since the old pay in other towers' materials went
  // (2026-12-19): without it her Needle ran 13% slow on gold.
  knight: [16e3, 51.5e3, 44.6e3, 159e3, 307e3, 670e3, 1.11e6, 1.76e6, 1.8e6, 3.3e6],
  spellwright: [18.4e3, 47.2e3, 58.4e3, 244e3, 350e3, 670e3, 1.11e6, 1.76e6, 1.95e6, 3.6e6],
  hunter: [17.2e3, 49.3e3, 51.5e3, 201e3, 359e3, 670e3, 1.11e6, 1.76e6, 1.87e6, 3.45e6],
  clown: [16.6e3, 50.4e3, 48e3, 150e3, 333e3, 670e3, 1.11e6, 1.76e6, 1.84e6, 3.38e6],
};
/**
 * What each class gathers of every common on the way up through its tower
 * (measured with the bot, at the pace the tower is meant to take). Rank
 * prices are sized from these, per class. Size them from a climb that went
 * faster than meant and the band comes cheap, which makes the climb faster
 * still.
 */
export const MAT_YIELD: Record<ClassId, Record<string, number>> = {
  // Granite, Pearl, Sunstone and Star Iron drop from floor 3 since round 4 (T4), so the climb brings more of them:
  // remeasured with the bot (8 seeds a class, the climbs up to each tower's clear).
  knight: {
    iron: 135, hide: 140, gel: 62, wick: 78, fang: 191, sinew: 208, granite: 167, pearl: 37,
    shell: 62, stormgel: 40, scarab: 140, linen: 145, sunstone: 118, glass: 225, voidsilk: 195, stariron: 218,
  },
  spellwright: {
    iron: 151, hide: 143, gel: 66, wick: 93, fang: 182, sinew: 169, granite: 135, pearl: 85,
    shell: 74, stormgel: 50, scarab: 250, linen: 230, sunstone: 235, glass: 336, voidsilk: 258, stariron: 340,
  },
  // A first guess between the two until the bot measures him.
  hunter: {
    iron: 143, hide: 141, gel: 64, wick: 85, fang: 186, sinew: 188, granite: 151, pearl: 61,
    shell: 68, stormgel: 45, scarab: 195, linen: 188, sunstone: 176, glass: 280, voidsilk: 226, stariron: 279,
  },
  // Fitted with the bot, not measured from what he gathers: between the Knight's and the Demon Hunter's, with Iron, Hide
  // and Storm Gel a tenth under that (the Spire's boss farm waited on them) and the Needle's 30% over it (all his timed
  // gags echo there, and at the middle its climb ran a quarter quick).
  clown: {
    iron: 125, hide: 126, gel: 63, wick: 82, fang: 188, sinew: 198, granite: 159, pearl: 49,
    shell: 65, stormgel: 36, scarab: 168, linen: 166, sunstone: 147, glass: 330, voidsilk: 275, stariron: 325,
  },
};
/** A first guess for the twins until the bot measures the blood towers: a third more than the pale material (each blood tower is longer). */
export const TWIN_YIELD = 1.3;
for (const yields of Object.values(MAT_YIELD)) for (const [pale, n] of Object.entries({ ...yields })) yields[TWINS[pale]] ??= Math.round(n * TWIN_YIELD);
/**
 * Ranks past the last band of a set (the Needle's, and the Blood Needle's), each this much bigger than the one
 * before, paid in that tower's materials. The first set's stretch stays where it was: the Blood Moon's bands come
 * after it (docs/specs/blood-moon.md, B11), so a rank a climber owns keeps its size.
 */
export let ASCEND_RANKS = 15;
export let ASCEND_STEP = 0.04;
/**
 * The rares a line's capstone takes: its last rank in a band (and every
 * `ASCEND_BAND`th rank past the last band) costs this many
 * of that band's rare on top of its material and gold.
 */
export let CAP_RARES = 1;
/**
 * A piece's lines stop at the top of its tier's band: a plain piece's at the
 * first tower's, and each tier (one a tower, bought with that tower's boss
 * drops) opens the next band, the last the ranks past every band. A tier
 * costs this many boss drops: one, so the clear itself raises a piece and
 * the boss is beaten twice more before all three move on. At two the farm
 * was five more kills of one fight, up to two hours of it in the Ziggurat.
 */
export let TIER_BOSS = 1;
/**
 * And this many of that tower's chest material (the owner's call, 2026-12-13: chest-only materials are needed in
 * small quantities for upgrades). Six a tower for the three pieces; a chest holds one about every other time
 * (`CHEST_ONLY` in data/chests.ts), and a climber passes its tower's chests dozens of times before the clear.
 */
export let TIER_CHEST = 2;
/** Each tier makes the piece's lines this much bigger. */
export let TIER_BONUS = 0.1;
/**
 * A monster drops its common on 1 kill in this many. It was 4 until the chests held commons too (chests.md, C3):
 * kills gave up the share the chests now carry, so a tower's commons in all are about what they were.
 */
export let DROP_COMMON = 4.6;
/**
 * A monster that carries a rare drops it on 1 kill in this many (always by
 * the this-many-th kill without one). Each is set from how many of the
 * monster a climber meets on the way up its tower, so that the climb brings
 * a little under the rares its band's last ranks take (one per line): the
 * rest is farmed. Every monster with a rare in `DROPS` needs one (a test
 * checks).
 */
export const RARE_EVERY: Partial<Record<EnemyType, number>> = { wraith: 32, gargoyle: 65, drowned: 45, priest: 55, herald: 70 };
/** An elite drops this many commons, and its rare this many times as often. */
export let ELITE_COMMONS = 3;
export let ELITE_RARE = 5;
/** Drops grow with the floor: this many times as likely on a tower's first floor, rising evenly to `DROP_TOP` at its top. */
export let DROP_BOTTOM = 0.4;
export let DROP_TOP = 1.6;

/**
 * Regen (the Knight's Mending) also heals on a kill: this many seconds' worth of regen at once (the owner's call,
 * 2026-12-13). As a trickle alone it was worth about nothing from the Ziggurat on: late climbs end struck down
 * from four fifths of health in seconds, and a flat trickle, however big, changes none of them. At 0 a kill heals
 * nothing. 12 is the most the pacing pins take (`npm run pacing`): at 20 the Knight's Beacon is 13% quicker and at
 * 30, the owner's first figure, 22%, with every other tower inside its band.
 */
export let MEND_KILL = 12;

/** This module's single-number tuning constants, for `SCALAR_DIALS` (only the module that declares one can set it). */
export const GEAR_DIALS: Record<string, ScalarDial> = {
  BAND_RISE: { family: 'gear', get: () => BAND_RISE, set: (v) => (BAND_RISE = v) },
  ASCEND_BAND: { family: 'gear', get: () => ASCEND_BAND, set: (v) => (ASCEND_BAND = v) },
  BAND_SHARE: { family: 'gear', get: () => BAND_SHARE, set: (v) => (BAND_SHARE = v) },
  BAND_SHARE_LATER: { family: 'gear', get: () => BAND_SHARE_LATER, set: (v) => (BAND_SHARE_LATER = v) },
  BAND_SIZE_SOFT: { family: 'gear', get: () => BAND_SIZE_SOFT, set: (v) => (BAND_SIZE_SOFT = v) },
  ASCEND_RANKS: { family: 'gear', get: () => ASCEND_RANKS, set: (v) => (ASCEND_RANKS = v) },
  ASCEND_STEP: { family: 'gear', get: () => ASCEND_STEP, set: (v) => (ASCEND_STEP = v) },
  TIER_CHEST: { family: 'gear', get: () => TIER_CHEST, set: (v) => (TIER_CHEST = v) },
  MEND_KILL: { family: 'gear', get: () => MEND_KILL, set: (v) => (MEND_KILL = v) },
  CAP_RARES: { family: 'gear', get: () => CAP_RARES, set: (v) => (CAP_RARES = v) },
  TIER_BOSS: { family: 'gear', get: () => TIER_BOSS, set: (v) => (TIER_BOSS = v) },
  TIER_BONUS: { family: 'gear', get: () => TIER_BONUS, set: (v) => (TIER_BONUS = v) },
  DROP_COMMON: { family: 'gear', get: () => DROP_COMMON, set: (v) => (DROP_COMMON = v) },
  ELITE_COMMONS: { family: 'gear', get: () => ELITE_COMMONS, set: (v) => (ELITE_COMMONS = v) },
  ELITE_RARE: { family: 'gear', get: () => ELITE_RARE, set: (v) => (ELITE_RARE = v) },
  DROP_BOTTOM: { family: 'gear', get: () => DROP_BOTTOM, set: (v) => (DROP_BOTTOM = v) },
  DROP_TOP: { family: 'gear', get: () => DROP_TOP, set: (v) => (DROP_TOP = v) },
};

/**
 * The towers as data, the first set and the Blood Moon's (floors, rooms in
 * walking order, scenery, enemy pools, boss, theme, rule), how a floor maps to a depth, the per-tower
 * multipliers on enemies, the climb's phase timings and its end-of-climb gold.
 */

import type { Outcome, RoomType } from '../types';
import type { TowerRule } from './rules';
import type { ScalarDial } from './dials';
import { REAL_DAMAGE, REAL_FIGHTS } from './classes';

export interface RoomDef {
  name: string;
  type: RoomType;
  /** First and last grid column the room spans, inclusive (1-based). */
  cols: [number, number];
}

/** Solid masonry that is part of the tower's shape but cannot be entered. */
export interface SceneryDef {
  cols: [number, number];
  /** Finish this block with a pointed roof. */
  roof?: boolean;
}

export interface FloorDef {
  /** Rooms in the order the climber walks through them. */
  rooms: RoomDef[];
  /** Column of the ladder up to the next floor. */
  ladder?: number;
  scenery?: SceneryDef[];
}

/** How a tower looks: its map roof, room styles, banner and tune are all keyed by this. */
export type TowerTheme = 'spire' | 'fangs' | 'beacon' | 'ziggurat' | 'needle';

export interface TowerDef {
  id: string;
  numeral: string;
  name: string;
  /** One line shown at the gate. */
  blurb: string;
  theme: TowerTheme;
  columns: number;
  /** Depth added to every floor: floor 1 of this tower is as hard as depth `baseDepth + 1`. */
  baseDepth: number;
  boss: string;
  /** Enemy types by floor: the last entry whose `from` is not above the floor applies. */
  pools: { from: number; types: string[] }[];
  /** The tower that must be cleared before this one opens. */
  requires?: string;
  /** The tower's own rule (TOWER_RULES), if it has one. The first tower has none. */
  rule?: TowerRule;
  /** Floors from the ground up. */
  floors: FloorDef[];
  /**
   * A tower of the Blood Moon (docs/specs/blood-moon.md): the tower it is built on (`pale`), whose floors,
   * monsters, boss, rule and theme it keeps. Its monsters are moon-touched and drop the twins of their materials.
   */
  moon?: { pale: string };
}

export const CROOKED_SPIRE: TowerDef = {
  id: 'crooked',
  numeral: 'I',
  name: 'The Crooked Spire',
  blurb: 'A teetering stack of halls under a red roof, with a bell at the top.',
  theme: 'spire',
  columns: 9,
  baseDepth: 0,
  boss: 'warden',
  pools: [
    { from: 1, types: ['slime'] },
    { from: 2, types: ['slime', 'bat'] },
    { from: 3, types: ['slime', 'bat', 'bones'] },
    { from: 5, types: ['bat', 'bones'] },
    { from: 7, types: ['bones', 'wraith', 'bat'] },
    { from: 9, types: ['bones', 'wraith'] },
  ],
  floors: [
    { ladder: 8, rooms: [{ name: 'The Gate', type: 'gate', cols: [1, 3] }, { name: 'Entry Passage', type: 'corridor', cols: [4, 6] }, { name: 'Guard Room', type: 'combat', cols: [7, 9] }] },
    { ladder: 3, rooms: [{ name: 'Barracks', type: 'combat', cols: [7, 9] }, { name: 'Low Passage', type: 'corridor', cols: [5, 6] }, { name: 'Armory', type: 'combat', cols: [3, 4] }] },
    { ladder: 6, rooms: [{ name: 'Mess Hall', type: 'combat', cols: [2, 4] }, { name: 'Larder', type: 'combat', cols: [5, 6] }] },
    { ladder: 3, rooms: [{ name: 'Chapel', type: 'combat', cols: [5, 7] }, { name: 'Vestry', type: 'combat', cols: [3, 4] }] },
    { ladder: 5, rooms: [{ name: 'Vault', type: 'treasure', cols: [1, 2] }, { name: 'Great Hall', type: 'combat', cols: [3, 5] }] },
    { ladder: 7, rooms: [{ name: 'Library', type: 'combat', cols: [4, 5] }, { name: 'Reading Room', type: 'combat', cols: [6, 7] }] },
    { ladder: 5, rooms: [{ name: 'Bone Gallery', type: 'combat', cols: [7, 8] }, { name: 'Ossuary', type: 'combat', cols: [5, 6] }] },
    { ladder: 7, rooms: [{ name: 'The Narrows', type: 'elite', cols: [5, 7] }] },
    { ladder: 5, rooms: [{ name: 'Overlook', type: 'treasure', cols: [7, 9] }, { name: 'Wind Hall', type: 'combat', cols: [4, 6] }] },
    { ladder: 6, rooms: [{ name: 'Clockworks', type: 'combat', cols: [4, 5] }, { name: 'Gear Loft', type: 'combat', cols: [6, 7] }] },
    { ladder: 6, rooms: [{ name: 'Antechamber', type: 'elite', cols: [5, 6] }] },
    { rooms: [{ name: 'The Belfry', type: 'boss', cols: [4, 7] }] },
  ],
};

/**
 * Two thin spires joined by bridges. The climb goes up the east fang, crosses
 * to the west one, crosses back higher up and ends at the east fang's point.
 */
export const TWIN_FANGS: TowerDef = {
  id: 'fangs',
  rule: 'stacking',
  numeral: 'II',
  name: 'The Twin Fangs',
  blurb: 'Two thin spires joined by rope bridges. Its dwellers bite, and the bites are poisoned.',
  theme: 'fangs',
  columns: 9,
  baseDepth: 8,
  boss: 'matriarch',
  requires: 'crooked',
  pools: [
    { from: 1, types: ['spider', 'bat'] },
    { from: 3, types: ['spider', 'serpent', 'gargoyle'] },
    { from: 8, types: ['serpent', 'gargoyle', 'wraith'] },
    { from: 10, types: ['serpent', 'gargoyle'] },
  ],
  floors: [
    { ladder: 8, rooms: [{ name: 'The Gate', type: 'gate', cols: [1, 2] }, { name: 'Root Hall', type: 'combat', cols: [3, 5] }, { name: 'East Cellar', type: 'combat', cols: [6, 9] }] },
    { ladder: 6, scenery: [{ cols: [1, 4] }], rooms: [{ name: 'Fang Stair', type: 'combat', cols: [8, 9] }, { name: 'Rookery', type: 'combat', cols: [6, 7] }] },
    { ladder: 8, scenery: [{ cols: [1, 4] }], rooms: [{ name: 'Web Loft', type: 'combat', cols: [6, 7] }, { name: 'Silk Hoard', type: 'treasure', cols: [8, 9] }] },
    { ladder: 2, rooms: [{ name: 'East Landing', type: 'combat', cols: [6, 9] }, { name: 'Low Bridge', type: 'bridge', cols: [5, 5] }, { name: 'West Landing', type: 'combat', cols: [1, 4] }] },
    { ladder: 4, scenery: [{ cols: [6, 9] }], rooms: [{ name: 'Hatchery', type: 'combat', cols: [1, 2] }, { name: 'Shed Skins', type: 'combat', cols: [3, 4] }] },
    { ladder: 2, scenery: [{ cols: [6, 9] }], rooms: [{ name: 'Statue Row', type: 'combat', cols: [3, 4] }, { name: 'Sculptor Cell', type: 'combat', cols: [1, 2] }] },
    { ladder: 3, scenery: [{ cols: [7, 8] }], rooms: [{ name: 'The Pinch', type: 'elite', cols: [2, 3] }] },
    { ladder: 2, scenery: [{ cols: [6, 9] }], rooms: [{ name: 'Venom Still', type: 'combat', cols: [3, 4] }, { name: 'Antidote Store', type: 'treasure', cols: [1, 2] }] },
    { ladder: 8, rooms: [{ name: 'West Landing', type: 'combat', cols: [1, 4] }, { name: 'High Bridge', type: 'bridge', cols: [5, 5] }, { name: 'East Landing', type: 'combat', cols: [6, 9] }] },
    { ladder: 7, scenery: [{ cols: [2, 3], roof: true }], rooms: [{ name: 'Perch', type: 'combat', cols: [8, 9] }, { name: 'Brood Hall', type: 'combat', cols: [6, 7] }] },
    { ladder: 7, rooms: [{ name: 'Fang Root', type: 'elite', cols: [7, 8] }] },
    { rooms: [{ name: 'The Point', type: 'boss', cols: [7, 8] }] },
  ],
};

/**
 * A lighthouse half sunk in the sea: a wide, flooded base on the rocks, a
 * narrow shaft, the gallery that runs round the outside, and the lamp.
 */
export const DROWNED_BEACON: TowerDef = {
  id: 'beacon',
  rule: 'mending',
  numeral: 'III',
  name: 'The Drowned Beacon',
  blurb: 'A lighthouse half sunk in a stormy sea. Its lamp still burns, and something still keeps it.',
  theme: 'beacon',
  columns: 9,
  baseDepth: 18,
  boss: 'keeper',
  requires: 'fangs',
  pools: [
    { from: 1, types: ['jelly', 'crab'] },
    { from: 3, types: ['crab', 'drowned', 'jelly'] },
    { from: 10, types: ['drowned', 'crab'] },
  ],
  floors: [
    { ladder: 8, rooms: [{ name: 'The Gate', type: 'gate', cols: [1, 2] }, { name: 'Jetty', type: 'bridge', cols: [3, 3] }, { name: 'Boathouse', type: 'combat', cols: [4, 6] }, { name: 'Net Loft', type: 'combat', cols: [7, 9] }] },
    { ladder: 2, rooms: [{ name: 'Tide Pools', type: 'combat', cols: [7, 9] }, { name: 'Flooded Hall', type: 'combat', cols: [4, 6] }, { name: 'Cistern', type: 'combat', cols: [1, 3] }] },
    { ladder: 6, scenery: [{ cols: [7, 9] }], rooms: [{ name: 'Salt Store', type: 'combat', cols: [1, 3] }, { name: 'Bilge Stair', type: 'combat', cols: [4, 6] }] },
    { ladder: 4, rooms: [{ name: 'Oil Room', type: 'combat', cols: [5, 7] }, { name: 'Wick Store', type: 'treasure', cols: [3, 4] }] },
    { ladder: 6, rooms: [{ name: 'Spiral Stair', type: 'corridor', cols: [3, 4] }, { name: 'Barnacle Hall', type: 'combat', cols: [5, 7] }] },
    { ladder: 3, rooms: [{ name: 'Drowned Chapel', type: 'combat', cols: [5, 7] }, { name: 'Bell Buoy', type: 'combat', cols: [3, 4] }] },
    { ladder: 6, rooms: [{ name: 'Chart Room', type: 'combat', cols: [3, 4] }, { name: 'Logbook Hall', type: 'combat', cols: [5, 7] }] },
    { ladder: 4, rooms: [{ name: 'The Undertow', type: 'elite', cols: [4, 7] }] },
    { ladder: 6, rooms: [{ name: 'Lens Store', type: 'treasure', cols: [3, 4] }, { name: 'Weather Room', type: 'combat', cols: [5, 7] }] },
    { ladder: 3, rooms: [{ name: 'East Gallery', type: 'combat', cols: [6, 8] }, { name: 'Storm Walk', type: 'bridge', cols: [5, 5] }, { name: 'West Gallery', type: 'combat', cols: [2, 4] }] },
    { ladder: 5, rooms: [{ name: 'Watch Room', type: 'elite', cols: [3, 6] }] },
    { rooms: [{ name: 'The Lamp', type: 'boss', cols: [4, 6] }] },
  ],
};

/**
 * An upside-down stepped pyramid hung from chains over the desert: it is
 * entered at its point, and every few floors it grows a step wider, up to
 * the throne that spans the whole top.
 */
export const HANGING_ZIGGURAT: TowerDef = {
  id: 'ziggurat',
  rule: 'weighing',
  numeral: 'IV',
  name: 'The Hanging Ziggurat',
  blurb: 'An upside-down pyramid hung from chains over the desert. You enter at its point; its king waits at the wide top.',
  theme: 'ziggurat',
  columns: 9,
  baseDepth: 30,
  boss: 'king',
  requires: 'beacon',
  pools: [
    { from: 1, types: ['scarab', 'bat'] },
    { from: 3, types: ['scarab', 'mummy', 'priest'] },
    { from: 8, types: ['mummy', 'priest', 'gargoyle'] },
    { from: 10, types: ['mummy', 'priest', 'scarab'] },
  ],
  floors: [
    { ladder: 6, rooms: [{ name: 'The Gate', type: 'gate', cols: [4, 5] }, { name: 'Tip Shrine', type: 'corridor', cols: [6, 6] }] },
    { ladder: 4, rooms: [{ name: 'Scarab Pit', type: 'combat', cols: [5, 6] }, { name: 'Dust Stair', type: 'corridor', cols: [4, 4] }] },
    { ladder: 7, rooms: [{ name: 'Low Vault', type: 'combat', cols: [3, 4] }, { name: 'Weighing Hall', type: 'combat', cols: [5, 7] }] },
    { ladder: 3, rooms: [{ name: 'Embalmers', type: 'combat', cols: [6, 7] }, { name: 'Canopic Store', type: 'treasure', cols: [3, 5] }] },
    { ladder: 7, rooms: [{ name: 'Hall of Chains', type: 'combat', cols: [3, 5] }, { name: 'Jade Steps', type: 'combat', cols: [6, 7] }] },
    { ladder: 2, rooms: [{ name: 'Sun Court', type: 'combat', cols: [6, 8] }, { name: 'Glyph Hall', type: 'combat', cols: [4, 5] }, { name: 'Priest Cells', type: 'combat', cols: [2, 3] }] },
    { ladder: 7, rooms: [{ name: 'Mirror Hall', type: 'combat', cols: [2, 4] }, { name: 'Incense Walk', type: 'corridor', cols: [5, 6] }, { name: 'Gold Store', type: 'treasure', cols: [7, 8] }] },
    { ladder: 4, scenery: [{ cols: [2, 3] }], rooms: [{ name: 'The Weighing', type: 'elite', cols: [4, 8] }] },
    { ladder: 8, scenery: [{ cols: [1, 2] }], rooms: [{ name: 'Star Chart', type: 'combat', cols: [3, 5] }, { name: 'Lamp Hall', type: 'combat', cols: [6, 9] }] },
    { ladder: 2, rooms: [{ name: 'Sky Court', type: 'combat', cols: [7, 9] }, { name: 'Chain Bridge', type: 'bridge', cols: [6, 6] }, { name: 'Throne Walk', type: 'combat', cols: [3, 5] }, { name: 'Hanging Garden', type: 'treasure', cols: [1, 2] }] },
    { ladder: 4, scenery: [{ cols: [6, 9] }], rooms: [{ name: 'Antechamber', type: 'elite', cols: [1, 5] }] },
    { rooms: [{ name: 'The Sun Throne', type: 'boss', cols: [1, 9] }] },
  ],
};

/**
 * A needle of black glass, three columns wide, with islands of glass that
 * float beside it and are reached on bridges of starlight.
 */
export const STARLESS_NEEDLE: TowerDef = {
  id: 'needle',
  rule: 'echoes',
  numeral: 'V',
  name: 'The Starless Needle',
  blurb: 'A needle of black glass that drank the stars. The last one is caged at its tip.',
  theme: 'needle',
  columns: 9,
  baseDepth: 43,
  boss: 'eclipse',
  requires: 'ziggurat',
  pools: [
    { from: 1, types: ['glass', 'wraith'] },
    { from: 3, types: ['glass', 'eye', 'herald'] },
    { from: 8, types: ['herald', 'eye', 'glass'] },
    { from: 10, types: ['herald', 'glass'] },
  ],
  floors: [
    { ladder: 5, rooms: [{ name: 'The Gate', type: 'gate', cols: [1, 2] }, { name: 'Starwalk', type: 'bridge', cols: [3, 3] }, { name: 'Needle Foot', type: 'combat', cols: [4, 6] }] },
    { ladder: 4, rooms: [{ name: 'Glass Stair', type: 'combat', cols: [5, 6] }, { name: 'Echo Cell', type: 'corridor', cols: [4, 4] }] },
    { ladder: 9, rooms: [{ name: 'Prism Hall', type: 'combat', cols: [4, 6] }, { name: 'East Span', type: 'bridge', cols: [7, 7] }, { name: 'Shard Isle', type: 'treasure', cols: [8, 9] }] },
    { ladder: 4, rooms: [{ name: 'Isle Crown', type: 'combat', cols: [8, 9] }, { name: 'High Span', type: 'bridge', cols: [7, 7] }, { name: 'Hollow Hall', type: 'combat', cols: [4, 6] }] },
    { ladder: 6, scenery: [{ cols: [1, 2], roof: true }], rooms: [{ name: 'Black Choir', type: 'combat', cols: [4, 5] }, { name: 'Lens Cell', type: 'corridor', cols: [6, 6] }] },
    { ladder: 2, rooms: [{ name: 'Orrery', type: 'combat', cols: [4, 6] }, { name: 'West Span', type: 'bridge', cols: [3, 3] }, { name: 'Comet Isle', type: 'combat', cols: [1, 2] }] },
    { ladder: 5, rooms: [{ name: 'Moon Isle', type: 'treasure', cols: [1, 2] }, { name: 'Low Span', type: 'bridge', cols: [3, 3] }, { name: 'Hall of Echoes', type: 'combat', cols: [4, 6] }] },
    { ladder: 5, scenery: [{ cols: [8, 9], roof: true }], rooms: [{ name: 'The Gaze', type: 'elite', cols: [4, 6] }] },
    { ladder: 8, rooms: [{ name: 'Star Vault', type: 'combat', cols: [4, 6] }, { name: 'Far Span', type: 'bridge', cols: [7, 7] }, { name: 'Nova Isle', type: 'combat', cols: [8, 9] }] },
    { ladder: 5, rooms: [{ name: 'Nova Rise', type: 'combat', cols: [8, 9] }, { name: 'Thin Span', type: 'bridge', cols: [7, 7] }, { name: 'Needle Eye', type: 'combat', cols: [4, 6] }] },
    { ladder: 5, scenery: [{ cols: [1, 2], roof: true }], rooms: [{ name: 'The Last Hall', type: 'elite', cols: [4, 6] }] },
    { rooms: [{ name: 'The Cage', type: 'boss', cols: [4, 6] }] },
  ],
};

/**
 * The Needle's summit, where the final boss is fought (docs/specs/final-boss.md).
 * It is not a sixth tower: it has no place in `TOWER_ORDER`, no gear band,
 * no materials and no pools. It is a place of one room, so a run, the room
 * view and a forecast can stand on it like on any tower (`TOWERS` knows it).
 * GUESS: it wears the Needle's theme until its own arena is painted (F25).
 */
export const SUMMIT: TowerDef = {
  id: 'summit',
  numeral: '',
  name: 'The Summit',
  blurb: 'The tip of the Needle, under a pale moon. Something is rising through the glass.',
  theme: 'needle',
  columns: 9,
  // Unused: the final boss sets its own depth (`FINAL_DEPTH` in data/final.ts).
  baseDepth: 0,
  boss: 'eclipse',
  requires: 'needle',
  pools: [{ from: 1, types: [] }],
  floors: [{ rooms: [{ name: 'The Broken Cage', type: 'gate', cols: [1, 3] }, { name: 'The Summit', type: 'boss', cols: [4, 6] }] }],
};

/** The first set of towers, I to V: the summit's final boss stands on the last. */
const SET_ONE: TowerDef[] = [CROOKED_SPIRE, TWIN_FANGS, DROWNED_BEACON, HANGING_ZIGGURAT, STARLESS_NEEDLE];

/**
 * A tower of the Blood Moon, built on a tower of the first set (docs/specs/blood-moon.md, B1): the same floors,
 * rooms, monsters, boss, rule and theme, under the red moon, deeper.
 */
function bloodTower(pale: TowerDef, own: Pick<TowerDef, 'id' | 'numeral' | 'name' | 'blurb' | 'baseDepth' | 'requires'>): TowerDef {
  return { ...pale, ...own, moon: { pale: pale.id } };
}

/**
 * The second set, VI to X (docs/specs/blood-moon.md): the first set rebuilt by the red moon. The Blood Spire opens
 * when the final boss falls (it requires the summit, `bloodMoon`), and each starts about where the one before ended.
 */
const SET_TWO: TowerDef[] = [
  bloodTower(CROOKED_SPIRE, {
    id: 'bloodspire',
    numeral: 'VI',
    name: 'The Blood Spire',
    blurb: 'The Crooked Spire, split by cracks of red light. An eye has opened in its wall and follows the climb.',
    baseDepth: 52,
    requires: SUMMIT.id,
  }),
  bloodTower(TWIN_FANGS, {
    id: 'bloodfangs',
    numeral: 'VII',
    name: 'The Blood Fangs',
    blurb: 'Thorns have grown out of both spires, and a web has eaten the bridges. Blood runs off the roofs.',
    baseDepth: 62,
    requires: 'bloodspire',
  }),
  bloodTower(DROWNED_BEACON, {
    id: 'bloodbeacon',
    numeral: 'VIII',
    name: 'The Blood Beacon',
    blurb: 'A lighthouse in a red sea. Its lamp has become an eye, and something wraps the tower.',
    baseDepth: 72,
    requires: 'bloodfangs',
  }),
  bloodTower(HANGING_ZIGGURAT, {
    id: 'bloodziggurat',
    numeral: 'IX',
    name: 'The Blood Ziggurat',
    blurb: 'Split into three by seams of red light, its pieces drifting apart. The throne burns.',
    baseDepth: 84,
    requires: 'bloodbeacon',
  }),
  bloodTower(STARLESS_NEEDLE, {
    id: 'bloodneedle',
    numeral: 'X',
    name: 'The Blood Needle',
    blurb: 'The Needle broken into floating pieces, red crystal in every break, a ring of shards at its tip.',
    baseDepth: 96,
    requires: 'bloodziggurat',
  }),
];

/**
 * The Blood Needle's summit, where the Blood Moon's final boss is fought (docs/specs/blood-final.md): the summit
 * again, under the red moon. Like the first it is a place of one room and no tower: no band, no materials, no pools.
 */
export const BLOOD_SUMMIT: TowerDef = {
  ...SUMMIT,
  id: 'bloodsummit',
  name: 'The Blood Summit',
  blurb: 'The tip of the Blood Needle, inside its ring of shards. The red moon is coming down.',
  requires: 'bloodneedle',
  moon: { pale: SUMMIT.id },
  floors: [{ rooms: [{ name: 'The Ring of Shards', type: 'gate', cols: [1, 3] }, { name: 'The Blood Summit', type: 'boss', cols: [4, 6] }] }],
};

/** The summits, in the order they open: each closes a set of towers with its final boss (`finalOf` in `final.ts`). */
export const SUMMITS: TowerDef[] = [SUMMIT, BLOOD_SUMMIT];

/** The last summit: the end of the game as it stands. The ending and the end screen follow it, so a new set's summit takes them with it. */
export const LAST_SUMMIT: TowerDef = SUMMITS[SUMMITS.length - 1];

/** Whether a place is a summit: one fight with a final boss, not a tower to climb. */
export function isSummit(towerId: string | undefined): boolean {
  return SUMMITS.some((s) => s.id === towerId);
}

/** A set of towers climbed one after another: the Towers screen shows one set at a time, and the gear ladder has a stretch after each. */
export interface TowerSetDef {
  id: string;
  /** What the Towers screen's switch calls it, before its numerals. */
  name: string;
  /** Its towers' ids, in the order they are climbed. */
  towers: string[];
  /** The style its switch wears (`.btn.<style>`). */
  style?: string;
}

/**
 * The sets of towers, in the order they open. A new set is one entry here (and its towers' own data); `TOWERS`,
 * `TOWER_ORDER`, the Towers screen's switch and the gear ladder's stretches follow.
 */
const SET_LIST: (Omit<TowerSetDef, 'towers'> & { defs: TowerDef[] })[] = [
  { id: 'pale', name: 'Towers', defs: SET_ONE },
  { id: 'blood', name: 'Blood Moon', defs: SET_TWO, style: 'blood' },
];
export const TOWER_SETS: TowerSetDef[] = SET_LIST.map(({ defs, ...set }) => ({ ...set, towers: defs.map((t) => t.id) }));

/** Every tower, in the order they are climbed. A new tower goes in its set once; `TOWERS` and `TOWER_ORDER` follow. */
const TOWER_LIST: TowerDef[] = SET_LIST.flatMap((s) => s.defs);
/** The first set's towers, in order: the climb up to the final boss. Tools that play set one (the pacing test, the balance report, the final boss's scripts) play these. */
export const SET_ONE_ORDER: string[] = TOWER_SETS[0].towers;
/** The Blood Moon's towers, in order (docs/specs/blood-moon.md). */
export const SET_TWO_ORDER: string[] = TOWER_SETS[1].towers;
/** Every place a run can stand on, by id: the towers, and the summits (which `TOWER_ORDER` leaves out). */
export const TOWERS: Record<string, TowerDef> = Object.fromEntries([...TOWER_LIST, ...SUMMITS].map((t) => [t.id, t]));
export const TOWER_ORDER: string[] = TOWER_LIST.map((t) => t.id);
/** Everything a climber keeps progress in (`c.towers`) and the account record counts (`save.cleared`): the towers, then the summits. */
export const STAGES: string[] = [...TOWER_ORDER, ...SUMMITS.map((s) => s.id)];

/** Only ordinary climbs can resume. Saved indices must identify a room in the current tower data. */
export function canResumeRoom(towerId?: string, floor?: number, room?: number): boolean {
  if (typeof towerId !== 'string' || !TOWER_ORDER.includes(towerId)) return false;
  if (floor === undefined || room === undefined || !Number.isInteger(floor) || !Number.isInteger(room)) return false;
  return !!TOWERS[towerId].floors[floor]?.rooms[room];
}

/** Which set a tower is in, from 0 (`TOWER_SETS`); a summit stands with the set it closes. */
export function setOf(towerId: string): number {
  const id = SUMMITS.find((s) => s.id === towerId)?.requires ?? towerId;
  return Math.max(0, TOWER_SETS.findIndex((s) => s.towers.includes(id)));
}

/** A tower's place in the order, from 1: its band of ranks. */
export function towerTier(tower: TowerDef): number {
  return Math.max(1, TOWER_ORDER.indexOf(tower.id) + 1);
}

/** How hard a floor is, counted across towers. Floor is 1-based. */
export function floorDepth(tower: TowerDef, floor: number): number {
  return tower.baseDepth + floor;
}

/** Which enemy types roam a floor (1-based) of a tower. */
export function floorEnemyPool(tower: TowerDef, floor: number): string[] {
  let types = tower.pools[0].types;
  for (const pool of tower.pools) if (pool.from <= floor) types = pool.types;
  return types;
}

/** Leftmost and rightmost column a floor's rooms occupy. */
export function floorExtent(floor: FloorDef): [number, number] {
  let a = Infinity;
  let b = -Infinity;
  for (const r of floor.rooms) {
    a = Math.min(a, r.cols[0]);
    b = Math.max(b, r.cols[1]);
  }
  return [a, b];
}

/*
 * Floor shapes are worked out once per floor: the tower map and the minimap
 * ask for them on every frame, and towers never change shape.
 */
const columnsOf = new WeakMap<FloorDef, ReadonlySet<number>>();
const runsOf = new WeakMap<FloorDef, readonly (readonly [number, number])[]>();
const NO_COLUMNS: ReadonlySet<number> = new Set();

/** Columns of a floor that hold masonry: rooms and scenery, but not open-air bridges. */
export function floorColumns(floor: FloorDef | undefined): ReadonlySet<number> {
  if (!floor) return NO_COLUMNS;
  let cols = columnsOf.get(floor);
  if (!cols) {
    const out = new Set<number>();
    for (const r of floor.rooms) {
      if (r.type === 'bridge') continue;
      for (let c = r.cols[0]; c <= r.cols[1]; c++) out.add(c);
    }
    for (const s of floor.scenery ?? []) for (let c = s.cols[0]; c <= s.cols[1]; c++) out.add(c);
    columnsOf.set(floor, (cols = out));
  }
  return cols;
}

/** Every stretch of a floor that shows on a map (rooms, bridges and scenery), merged into runs. */
export function floorRuns(floor: FloorDef): readonly (readonly [number, number])[] {
  let runs = runsOf.get(floor);
  if (!runs) {
    const cols = new Set(floorColumns(floor));
    for (const r of floor.rooms) for (let c = r.cols[0]; c <= r.cols[1]; c++) cols.add(c);
    const sorted = [...cols].sort((a, b) => a - b);
    const out: [number, number][] = [];
    for (const c of sorted) {
      const last = out[out.length - 1];
      if (last && last[1] === c - 1) last[1] = c;
      else out.push([c, c]);
    }
    runsOf.set(floor, (runs = out));
  }
  return runs;
}

/* Phase durations in seconds. */
/**
 * The rest at the gate before the next climb sets off by itself: real seconds at every speed (the game loop steps
 * it so). Short: climbs loop, and the rest is only there for the last climb's result to be seen.
 */
export let T_GATE = 4;
export let T_INTRO = 1.4;
export let T_WALK = 1.2;
export let T_CLIMB = 1.5;
export let T_LOOT = 1.4;
export let T_NEXT_ENEMY = 0.7;
export let T_DEAD = 1.8;
export let T_VICTORY = 3.2;
export let ROOM_HEAL = 0.1;

/**
 * Bonus gold paid when a climb ends. It grows with the depth reached and is
 * nothing for a tower's first floor, so retreating at once earns nothing.
 */
export function climbReward(tower: TowerDef, floor: number, outcome: Outcome): number {
  const worth = (depth: number) => 10 * (depth - 1) * depth;
  const base = worth(floorDepth(tower, floor)) - worth(floorDepth(tower, 1));
  return Math.round(outcome === 'cleared' ? base * 1.5 + 300 : base);
}

/** Chance that a combat room holds three enemies instead of two. */
export let ROOM_THREE_CHANCE = 0.45;
/**
 * A tower's own tuning: multipliers on its enemies' health and power, on the
 * XP and gold they give and on how hard its elites hit, and `rise`, the
 * growth steps each floor adds on top of its depth's (over zero for a tower
 * that starts gently and ends hard, under zero for a flatter one), and
 * `open`, growth steps taken off its first floor, half as many off its second
 * and a quarter off its third: a way in that runs out a floor at a time,
 * so no floor gets the end of the ease and a new monster at once (the
 * Spire's third floor, where the Bone Guard arrives, held 16% of the
 * Knight's deaths when the ease stopped short of it; playtest round 2).
 */
export interface TowerTune {
  hp: number;
  power: number;
  xp: number;
  gold: number;
  elite: number;
  rise: number;
  open: number;
  /** What its monsters' blows are times on the fights' health scale, at its first floor (`blowAt`). */
  blow: number;
  /** The same at its last floor; the floors between go evenly from one to the other. */
  blowTop: number;
  /** The same for a tainted monster on a hunt there: it is met by a climber from past the last pale tower. */
  taintBlow: number;
  /** What its monsters' health is times on the fights' damage scale, on its first two floors (`lifeAt`). */
  life: number;
  /** The same at its last floor. */
  lifeTop: number;
  /** The same for a tainted monster on a hunt there. */
  taintLife: number;
}
/**
 * Each tower's tuning; 1 (and no rise) unless named here. They set how long a
 * tower takes (docs/specs/pacing.md: about 2, 3, 5, 10 and 15 game hours)
 * and the shape of its fights.
 *
 * Power down in the last three, and health up in the last two: past the
 * second tower enemy power outgrows a climber's health, and left alone a
 * usual hit took a third to half of it. A climber then lives by stunning and
 * blocking and dies to two blows in a row, and only health is worth a point.
 * At these numbers a usual hit takes about a quarter after armor, fights are
 * long enough for how fast a climber kills to count, and a spread of points
 * beats every single stat (measured with the bot, both classes).
 *
 * Less XP in the last three stretches them without making a fight harder.
 * `elite` softens the elites of the Beacon and the Needle, whose burst
 * stopped the Spellwright where ordinary fights stopped the Knight.
 *
 * The Beacon is flat: its `rise` is under zero and takes back a third of
 * what each depth adds, and its enemies start with more than twice the
 * health. Its first floor is below the Fangs' top, so with a gentle start a
 * climber walked eight floors in twenty minutes and then stood at one of
 * the last four for most of the tower (the Knight for 43% of it). Now every
 * floor from the third up takes its share, and `open` lets the first climb
 * still reach the third floor (without it the Spellwright's ended on the
 * first, at the Brine Crabs).
 *
 * The Spire is flat too, with its top left about where it was (`rise` takes
 * a fifth of each floor's step back; `hp` and `power` give most of it back
 * at floor 12): its last four floors were three quarters of the climb and
 * floor 11, the second elite, a third of it, with 40% or more of the climb
 * on one floor on 12 and 20 seeds of 48 (Knight, Spellwright). Now the first
 * eight floors take a third, floor 11 a fifth to a quarter, and 5 seeds of
 * 48 have such a floor; the tower takes two game hours, which is its target
 * (it was 1.7). `open` keeps the first two floors, where a new player's
 * first minutes are spent, easier than the rest: without it the first gear
 * rank came later.
 *
 * The Beacon's `open` is 3 and the Needle has one too, with a little more
 * experience, since a tier costs one boss drop: the boss farm before a
 * tower is short now, so climbers arrive weaker than these towers were
 * sized for. The Needle's enemies keep their health: with less of it, every
 * point in health beat an even split for the Knight.
 */
const TOWER_TUNE_SET: Record<string, Partial<TowerTune>> = {
  crooked: { hp: 1.75, power: 1.55, rise: -0.2, open: 3 },
  fangs: { hp: 0.93, open: 1 },
  // Round 4 (T8): the Beacon hits harder and has less health. The Knight's Beacon was 267 game minutes, under 1.4x
  // his Fangs, and power moves his climb two to three times as much as hers; `open` keeps its first floors.
  beacon: { hp: 2.1, power: 1.42, xp: 0.78, elite: 0.72, rise: -0.11, open: 3.5 },
  // Round 4 (T4): each tower's floor-5 common comes from floor 3, which made the Ziggurat quicker and the Needle's
  // floors 3 to 6 harder; their health follows.
  ziggurat: { hp: 1.25, power: 0.95, xp: 0.65 },
  needle: { hp: 1.52, power: 0.7, xp: 0.37, elite: 0.72, rise: 0.03, open: 1.5 },
  // The Blood Moon's towers (docs/specs/blood-moon.md, B3, B4): sized with the bot from a climber who has beaten
  // the final boss (`scripts/blood.cjs`; blood-moon.md, "Pacing"). Their monsters are the pale towers' own,
  // weaker kinds at depth, so they carry more health and power; experience is held back so that the cap under
  // the moon (`MOON_LEVEL_CAP`) comes in the last towers, not the first. Packs (B9) land more blows a second, so
  // the first two hit softer than they did when monsters came alone (the Blood Spire took both classes 10 to 12
  // hours with packs at the old power), and with moon moves (B8) they have less health too: the Knight's Blood Spire
  // and Fangs were 13 hours each on three seeds. Health went up a fifth with the Pentagram (B16). With every system
  // of set two in (packs, moon moves, the Pentagram, the pacts, the Demon Hunter), set two ran 24 to 38 hours and
  // shrank tower by tower (the Blood Spire the longest, the Needle 2 to 9 hours: the level cap comes in the
  // Ziggurat and the board's stones keep growing). The pacing pass (2026-12-12; three classes, three seeds each) put
  // the length in the last two: the first three have less health, the Ziggurat more health and softer blows (its
  // health alone walled the Knight, who lives by blocks there), the Needle much more health. The towers now take
  // about 4, 6, 7.5, 10 and 23 hours on average, 50 in all (target 52.5). When the shards came to light all they can
  // (an exact settle, QA systems 2.1) the boards lit about three lines more and the last two towers fell to 9 and 20
  // hours; the Ziggurat and the Needle took a tenth more health back: 4.3, 5.3, 7.4, 11.2 and 22.9, 51 in all.
  // Playtest Blood Moon round 1 (balance T2, T7): a blood tower does not take its pale tower's `open`, and the
  // Blood Spire opened as a wall for a player away straight after the win (climbs at the door end on F2 for the
  // Knight, and a climber away buys nothing). Its `open` is the pale Spire's: the first forecast goes from about
  // 3 rooms to 6.3 for the Knight and the tower keeps its hours (4.1 on average, then 4.0). The Blood Needle's
  // halls (packs from F3, a blow at the door 30 to 65% of the Hunter's health) were the wall for the Hunter and the
  // Spellwright: `open` 2, softer blows (1.2 to 1.05) and more health (11 to 12.5) take their first climb from
  // about 4 rooms to 6 and keep the tower's hours (played from the same doors on three dice each: 18.3 then 18.5
  // hours, the Hunter 15.5 to 14.1, the Spellwright 27.1 to 26.8, the Knight 12.3 to 14.5). The Spire's way in
  // shortened the towers after it (the Beacon 7.5 to 6.2 hours on average): the Beacon's health is 6, was 5.5.
  // Both together (the exact settle and the ways in): the Ziggurat keeps the settle's 7.8, the rest as above.
  // Blood Moon round 2 (balance T1): Last Vigil now forgives the Bloodstone's debt, which had ended nearly every
  // Blood Spire climb "bleeding", and the Spire fell from 3.5 to 1.9 hours on average; its health went back from
  // 2.6 to 3.3 (3.0 hours from the nine saves at the win, the Knight about 4.5, the Hunter about 2). With that, the
  // bot's pacts weighed by forecast (T4) and capped lines left (T3), the Blood Fangs fell from 5.6 to 3.9 hours and
  // the Knight's was shorter than his Spire: its health went from 2.8 to 3.3 (4.8 hours from the same saves).
  bloodspire: { hp: 3.3, power: 1.6, xp: 0.6, open: 3 },
  bloodfangs: { hp: 3.3, power: 2.3, xp: 0.55 },
  // Blood Moon round 2 retune (after the Eclipse's three phases, B21; the same nine saves): set two had fallen to
  // 39 hours, the Needle to 13 and shorter than the Knight's Ziggurat. The Beacon has more health (6 to 6.8), the
  // Ziggurat more health and harder blows (7.8 to 8.5, 0.9 to 1.1) with its king's attendants softer (`moon.king`:
  // they had held the Knight 6 to 16 hours at its top), and the Needle's halls much more health with softer
  // blows (12.5 to 17, 1.05 to 0.95; the Spellwright's weakest door walled at 18.5) while the Eclipse keeps its
  // health (`moon.eclipse.hp` 1.75 to 1.29, the same product). 46.6 hours on average, every seed under 60.
  bloodbeacon: { hp: 6.8, power: 1.8, xp: 0.5 },
  // The gold shrink (docs/specs/retune.md, T4) moved a tenth to a third of the Blood Ziggurat's hours out of the
  // Blood Needle into it for every class (the set's hours held): its gear's gold barely moved that for the Hunter,
  // a little more experience here did (0.45 to 0.47; more, and he leaves it levels over his pin). See ISSUES.md.
  // Under the Blood Moon's slowing (retune.md, T8) the Spellwright cleared it at level 54 for her pin's 57 with its
  // hours held: 0.52 brings her to 56 and leaves the Hunter at 57 for 55, inside his band.
  bloodziggurat: { hp: 8.5, power: 1.1, xp: 0.52 },
  bloodneedle: { hp: 17, power: 0.95, xp: 0.35, open: 2 },
};
/**
 * Each tower's blows on the fights' health scale, first floor and last (`blow`, `blowTop`): what a climber's health
 * is times on that scale when the floor is its frontier, measured on four journeys a class (docs/specs/retune.md, T5).
 */
const TOWER_BLOW: Record<string, [number, number]> = {
  crooked: [0.478, 0.192],
  fangs: [0.238, 0.129],
  beacon: [0.125, 0.0996],
  ziggurat: [0.108, 0.0813],
  needle: [0.0877, 0.0659],
  bloodspire: [0.0561, 0.041],
  bloodfangs: [0.0457, 0.031],
  bloodbeacon: [0.0347, 0.0235],
  bloodziggurat: [0.0275, 0.0179],
  bloodneedle: [0.0185, 0.0128],
};
/** A tainted monster's blows on that scale, in any tower: about the Needle's top, where the Hunt's climbers come from. */
const TAINT_BLOW = 0.066;
/**
 * Each tower's monsters' health on the fights' damage scale, on its first two floors and its last (`life`, `lifeTop`),
 * fitted with the classes' `REAL_POWER` (docs/specs/retune.md, "How the fights' damage scale was measured").
 */
const TOWER_LIFE: Record<string, [number, number]> = {
  crooked: [0.5, 0.181],
  fangs: [0.129, 0.0996],
  beacon: [0.0802, 0.0496],
  ziggurat: [0.0541, 0.0292],
  needle: [0.0329, 0.0189],
  // The blood towers' are fitted to the Blood Moon's slower growth too (`MOON_SLOW` in data/classes.ts).
  bloodspire: [0.0173, 0.00763],
  bloodfangs: [0.00807, 0.002843],
  bloodbeacon: [0.003359, 0.00127],
  bloodziggurat: [0.001019, 0.000819],
  bloodneedle: [0.000709, 0.000322],
};
/** A tainted monster's health on that scale, in any tower: the Needle's top, as its blows are. */
const TAINT_LIFE = 0.0189;
export const TOWER_TUNE: Record<string, TowerTune> = Object.fromEntries(
  TOWER_LIST.map((t) => {
    const [blow, blowTop] = TOWER_BLOW[t.id];
    const [life, lifeTop] = TOWER_LIFE[t.id] ?? [1, 1];
    return [t.id, { hp: 1, power: 1, xp: 1, gold: 1, elite: 1, rise: 0, open: 0, blow, blowTop, taintBlow: TAINT_BLOW, life, lifeTop, taintLife: TAINT_LIFE, ...TOWER_TUNE_SET[t.id] }];
  }),
);
/** What a monster's blow is times on the fights' health scale, on a floor (counted from 1) of a tower. */
export function blowAt(tune: TowerTune, floor: number, floors: number, tainted = false): number {
  if (!REAL_FIGHTS) return 1;
  if (tainted) return tune.taintBlow;
  const share = floors > 1 ? Math.min(1, Math.max(0, (floor - 1) / (floors - 1))) : 1;
  return tune.blow * Math.pow(tune.blowTop / tune.blow, share);
}
/** What a monster's health is times on the fights' damage scale, on a floor (counted from 1) of a tower. */
export function lifeAt(tune: TowerTune, floor: number, floors: number, tainted = false): number {
  if (!REAL_DAMAGE) return 1;
  if (tainted) return tune.taintLife;
  // The first two floors share `life`: a new climber falls on the second, and its fights there are the plain ones.
  const share = floors > 2 ? Math.min(1, Math.max(0, (floor - 2) / (floors - 2))) : 1;
  return tune.life * Math.pow(tune.lifeTop / tune.life, share);
}

/**
 * What a tower left behind pays: once a climber has cleared a tower (and another stands after it), kills in
 * it pay the lowest XP and gold multiple (`xp`, `gold`) of it, the next tower and every later tower entered,
 * and this share of that (`towerPay` in run.ts). Without it, farming the tower just cleared paid two to three times the XP a
 * minute of pushing the new one, more than the new one paid on average over its whole climb, so moving up
 * was a pay cut (balance B8); counted from the entry, not the clear, a night in the tower just cleared still
 * skipped the next one (round 3, B1). Materials and trophies are not touched: farming for them stays worth it.
 */
export let BEHIND_PAY = 0.4;
/**
 * How much less a kill left behind pays for every step of reward its depth lies under the climber's frontier
 * (`payAt` in run.ts): what a step of reward lost when rewards were shrunk (the old growth over the new, 1.36 over
 * `FLOOR_XP_GROWTH` and 1.3 over `FLOOR_GOLD_GROWTH`), so a tower left behind pays against the frontier what it
 * did before. Change them with the growths.
 */
export let BEHIND_XP_STEP = 1.166;
export let BEHIND_GOLD_STEP = 1.14;

/** This module's single-number tuning constants, for `SCALAR_DIALS` (only the module that declares one can set it). */
export const TOWER_DIALS: Record<string, ScalarDial> = {
  ROOM_HEAL: { family: 'stats', get: () => ROOM_HEAL, set: (v) => (ROOM_HEAL = v) },
  BEHIND_PAY: { family: 'tower', get: () => BEHIND_PAY, set: (v) => (BEHIND_PAY = v) },
  BEHIND_XP_STEP: { family: 'tower', get: () => BEHIND_XP_STEP, set: (v) => (BEHIND_XP_STEP = v) },
  BEHIND_GOLD_STEP: { family: 'tower', get: () => BEHIND_GOLD_STEP, set: (v) => (BEHIND_GOLD_STEP = v) },

  ROOM_THREE_CHANCE: { family: 'enemy', get: () => ROOM_THREE_CHANCE, set: (v) => (ROOM_THREE_CHANCE = v) },

  T_GATE: { family: 'pace', get: () => T_GATE, set: (v) => (T_GATE = v) },
  T_INTRO: { family: 'pace', get: () => T_INTRO, set: (v) => (T_INTRO = v) },
  T_WALK: { family: 'pace', get: () => T_WALK, set: (v) => (T_WALK = v) },
  T_CLIMB: { family: 'pace', get: () => T_CLIMB, set: (v) => (T_CLIMB = v) },
  T_LOOT: { family: 'pace', get: () => T_LOOT, set: (v) => (T_LOOT = v) },
  T_NEXT_ENEMY: { family: 'pace', get: () => T_NEXT_ENEMY, set: (v) => (T_NEXT_ENEMY = v) },
  T_DEAD: { family: 'pace', get: () => T_DEAD, set: (v) => (T_DEAD = v) },
  T_VICTORY: { family: 'pace', get: () => T_VICTORY, set: (v) => (T_VICTORY = v) },
};

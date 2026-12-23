/**
 * How each tower dresses its rooms (`ROOM_SETS`): the pieces on the wall and the
 * lights, per room kind, placed by RoomView.
 */

import type { TowerDef } from '../../game/data';

/**
 * What stands in each tower's rooms: the pieces on the back wall and how the
 * rooms are lit. Each tower is built its own way (a castle hall, an
 * overgrown ruin, a lighthouse, a sun temple, a spire of black glass), so a
 * room's dressing is data here, and its pictures are painted from the
 * tower's materials (`pics` in themes.ts, the painters in `towers/`).
 *
 * Places and sizes are in design pixels of the 840x440 room: the ceiling's
 * underside is near the top, the floor's top at 380. A piece's size is three
 * design pixels to each of its picture's pixels (a test checks this), so
 * every pixel stays square. The climber stands at about 250-346 and the enemy
 * at 416-608, in front of all of it. Their names and health stand over them, the
 * climber's at about 236-360 by 247-274 and the enemy's at 449-573 by 219-242
 * (a flyer's 45 higher): keep bright and busy pieces out from behind those.
 */

/** A picture on the wall: `pic` is its scenery name (`--sc-<pic>`). */
export interface Prop {
  pic: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Drawn mirrored. */
  flip?: boolean;
  /** Repeated across the box, each copy this size (a frieze). */
  tile?: [number, number];
  /** The tower's sign hangs in it, this far from its top. */
  sign?: number;
}

/** Where a light hangs: its fixture's top left corner. A lantern's chain comes down from `from`. */
export interface LightAt {
  x: number;
  y: number;
  from?: number;
}

export interface RoomDress {
  props: Prop[];
  lights: LightAt[];
  /** The Crooked Spire's boss hall has its bell. */
  bell?: boolean;
  /** What the Blood Moon added to a rebuilt room (`MOON_SETS`): pieces lying on the floor, and what moves on the canvas. */
  moon?: MoonDress;
}

/**
 * A blood tower's room beyond its wall pieces (the owner's design page "The Blood Moon": a room keeps its own
 * stone and lights, and red comes in only through the window, the cracks, the rune circle and the drips). What moves
 * is painted on the room's canvas, over the name plates: what hangs keeps clear of where they stand, in the room and
 * in its mirror (left of x 185 or right of 655; a test checks).
 */
export interface MoonDress {
  /** The window the moonlight falls through: its left, right and the height its shaft starts at; `left` when the shaft falls to the left (a mirrored room). */
  window: { x0: number; x1: number; y: number; left?: boolean };
  /** Pieces on the floor itself, under the fight (a rune circle). */
  ground: Prop[];
  /** Cages on chains from the ceiling, swinging: where each hangs and its chain's length. */
  cages: { x: number; len: number }[];
  /** Where blood drips from the ceiling. */
  drips: number[];
  /** Cocoons hanging on a thread from the ceiling, swaying: where each hangs and its thread's length. */
  cocoons?: { x: number; len: number }[];
  /** Egg sacs on the wall that pulse: the top left corner of each (its picture is `eggs`). */
  eggs?: { x: number; y: number; flip?: boolean }[];
  /** A tentacle reaching in through a stove-in porthole, swaying: where it comes out of the wall and how far it hangs. */
  tentacles?: { x: number; y: number; len: number; flip?: boolean }[];
  /** Blocks of stone hanging in the air, bobbing: the top left corner of each. */
  floats?: { x: number; y: number }[];
  /** Shards circling the room in a slow ring: its middle and its half width and half height. */
  orbit?: { cx: number; cy: number; rx: number; ry: number };
  /** The cages' metal, where it is not the Spire's iron (the Blood Ziggurat's bronze). */
  metal?: string;
  /** What drips, where it is not blood (the Blood Beacon's sea water). */
  drip?: string;
  /** The ceiling's underside, where it hangs lower than a hall's (a corridor). */
  top?: number;
}

/** How a tower lights its rooms: torches on the wall, lanterns on chains, braziers on the floor, floating crystals. */
export type LightKind = 'torch' | 'lantern' | 'brazier' | 'crystal';

/** Each light's pictures and their size in the room. */
export const LIGHT_PICS: Record<LightKind, { pic: string; w: number; h: number }> = {
  torch: { pic: 'sconce', w: 24, h: 27 },
  lantern: { pic: 'lantern', w: 30, h: 48 },
  brazier: { pic: 'brazier', w: 36, h: 90 },
  crystal: { pic: 'crystal', w: 24, h: 42 },
};
/** A lantern's chain, repeated down from the ceiling. */
export const CHAIN = { pic: 'chain', w: 9, h: 12 };

export interface TowerSet {
  light: LightKind;
  /** The sprite of the tower's sign, where a piece carries it. */
  sign: string;
  /** Combat, elite, treasure and gate rooms. */
  hall: RoomDress;
  /** Other ways a hall is dressed, from the same pieces: a room picks one (or the first) by its name, mirrored or not (`dressFor`). */
  more: RoomDress[];
  /** Pieces a room of this name has over its hall's (a net in the Net Loft, barrels in the Salt Store), in place of any they cover. */
  named?: Record<string, Prop[]>;
  boss: RoomDress;
  corridor: RoomDress;
}

const p = (pic: string, x: number, y: number, w: number, h: number, more: Partial<Prop> = {}): Prop => ({ pic, x, y, w, h, ...more });

export const ROOM_SETS: Record<TowerDef['theme'], TowerSet> = {
  /** A castle hall: pointed windows, a banner, iron torches. */
  spire: {
    light: 'torch',
    sign: 'logo',
    hall: {
      props: [p('window', 210, 84, 72, 138), p('window-moon', 558, 84, 72, 138), p('banner', 391, 64, 57, 120, { sign: 24 }), p('rod', 387, 58, 66, 9)],
      lights: [{ x: 340, y: 150 }, { x: 480, y: 150 }],
    },
    more: [
      {
        // two banners on rods either side of a moonlit window
        props: [p('banner', 236, 64, 57, 120, { sign: 24 }), p('rod', 232, 58, 66, 9), p('window-moon', 384, 84, 72, 138), p('banner', 547, 64, 57, 120), p('rod', 543, 58, 66, 9)],
        lights: [{ x: 330, y: 150 }, { x: 486, y: 150 }],
      },
      {
        // three tall windows, the moon in the middle one
        props: [p('window', 150, 84, 72, 138), p('window-moon', 384, 84, 72, 138), p('window', 618, 84, 72, 138)],
        lights: [{ x: 290, y: 150 }, { x: 534, y: 150 }],
      },
      {
        // one great banner between windows set wide apart
        props: [p('window', 120, 84, 72, 138), p('banner', 391, 64, 57, 120, { sign: 24 }), p('rod', 387, 58, 66, 9), p('window-moon', 648, 84, 72, 138)],
        lights: [{ x: 300, y: 150 }, { x: 520, y: 150 }],
      },
    ],
    boss: {
      props: [p('window', 210, 84, 72, 138), p('window', 558, 84, 72, 138)],
      lights: [{ x: 148, y: 150 }, { x: 668, y: 150 }],
      bell: true,
    },
    corridor: { props: [], lights: [{ x: 410, y: 190 }] },
  },

  /** A ruin gone back to the mountain: rough stone, rock teeth overhead, a wall broken open on the night, ivy, a torn rag on a branch. */
  fangs: {
    light: 'torch',
    sign: 'fang',
    hall: {
      props: [
        p('breach', 165, 78, 150, 132),
        p('slit', 606, 96, 24, 90),
        p('vine', 96, 18, 36, 138),
        p('vine-short', 546, 18, 30, 102),
        p('vine', 690, 18, 36, 138, { flip: true }),
        p('rag', 391, 66, 57, 120, { sign: 24 }),
        p('branch', 384, 54, 72, 18),
        p('rubble', 120, 356, 60, 24),
        p('rubble', 650, 356, 60, 24, { flip: true }),
      ],
      lights: [{ x: 340, y: 150 }, { x: 484, y: 156 }],
    },
    more: [
      {
        // the wall broken open in the middle, slits either side
        props: [
          p('slit', 222, 96, 24, 90),
          p('breach', 345, 70, 150, 132),
          p('slit', 594, 96, 24, 90),
          p('vine', 150, 18, 36, 138),
          p('vine-short', 640, 18, 30, 102, { flip: true }),
          p('rubble', 680, 356, 60, 24),
        ],
        lights: [{ x: 270, y: 150 }, { x: 548, y: 150 }],
      },
      {
        // broken open twice, the rag hung between
        props: [
          p('breach', 100, 78, 150, 132),
          p('breach', 590, 78, 150, 132, { flip: true }),
          p('rag', 391, 66, 57, 120, { sign: 24 }),
          p('branch', 384, 54, 72, 18),
          p('vine', 40, 18, 36, 138),
          p('vine-short', 770, 18, 30, 102, { flip: true }),
          p('rubble', 260, 356, 60, 24),
          p('rubble', 520, 356, 60, 24, { flip: true }),
        ],
        lights: [{ x: 300, y: 150 }, { x: 540, y: 150 }],
      },
      {
        // whole walls, arrow slits and ivy, the rag off to one side
        props: [
          p('slit', 168, 96, 24, 90),
          p('slit', 648, 96, 24, 90),
          p('rag', 470, 66, 57, 120),
          p('branch', 463, 54, 72, 18),
          p('vine', 270, 18, 36, 138),
          p('vine-short', 560, 18, 30, 102, { flip: true }),
          p('vine', 730, 18, 36, 138, { flip: true }),
          p('rubble', 120, 356, 60, 24),
        ],
        lights: [{ x: 360, y: 150 }, { x: 600, y: 156 }],
      },
    ],
    boss: {
      props: [
        p('breach', 198, 70, 150, 132),
        p('slit', 600, 96, 24, 90),
        p('vine', 96, 18, 36, 138),
        p('vine-short', 520, 18, 30, 102),
        p('vine', 720, 18, 36, 138, { flip: true }),
        p('rubble', 560, 356, 60, 24),
      ],
      lights: [{ x: 148, y: 150 }, { x: 668, y: 156 }],
    },
    corridor: {
      props: [p('vine-short', 280, 120, 30, 102), p('vine', 560, 120, 36, 138, { flip: true }), p('rubble', 150, 356, 60, 24)],
      lights: [{ x: 410, y: 190 }],
    },
  },

  /** Inside a lighthouse: wet brick under timber beams, portholes on the sea, ship's lanterns on chains, nets and floats. */
  beacon: {
    light: 'lantern',
    sign: 'waveSign',
    hall: {
      props: [
        p('porthole', 198, 120, 66, 66),
        p('porthole-moon', 576, 120, 66, 66),
        p('net', 360, 27, 120, 48),
        p('ring', 393, 112, 54, 54),
        p('barrel', 128, 332, 36, 48),
        p('coil', 166, 362, 42, 18),
        p('crate', 672, 338, 42, 42),
      ],
      lights: [{ x: 300, y: 104 }, { x: 510, y: 104 }],
    },
    more: [
      {
        // a store: one porthole, nets drying overhead, crates stacked by the door
        props: [
          p('porthole-moon', 387, 110, 66, 66),
          p('net', 160, 27, 120, 48),
          p('net', 560, 27, 120, 48),
          p('ring', 230, 140, 54, 54),
          p('crate', 128, 338, 42, 42),
          p('crate', 140, 296, 42, 42),
          p('barrel', 680, 332, 36, 48),
          p('coil', 636, 362, 42, 18),
        ],
        lights: [{ x: 300, y: 104 }, { x: 520, y: 104 }],
      },
      {
        // a row of portholes on the sea, the moon in the middle one
        props: [
          p('porthole', 150, 120, 66, 66),
          p('porthole-moon', 387, 120, 66, 66),
          p('porthole', 624, 120, 66, 66),
          p('barrel', 128, 332, 36, 48),
          p('crate', 680, 338, 42, 42),
          p('coil', 636, 362, 42, 18),
        ],
        lights: [{ x: 280, y: 104 }, { x: 530, y: 104 }],
      },
      {
        // nets everywhere overhead, a float on the wall, barrels by the door
        props: [
          p('net', 90, 27, 120, 48),
          p('net', 360, 27, 120, 48),
          p('net', 630, 27, 120, 48),
          p('porthole', 186, 126, 66, 66),
          p('ring', 588, 130, 54, 54),
          p('barrel', 660, 332, 36, 48),
          p('barrel', 700, 332, 36, 48),
          p('coil', 128, 362, 42, 18),
        ],
        lights: [{ x: 300, y: 104 }, { x: 520, y: 104 }],
      },
    ],
    named: {
      'Net Loft': [p('net', 150, 27, 120, 48), p('net', 570, 27, 120, 48)],
      'Salt Store': [p('barrel', 210, 332, 36, 48), p('crate', 630, 338, 42, 42)],
      'Oil Room': [p('barrel', 210, 332, 36, 48), p('barrel', 636, 332, 36, 48)],
      Boathouse: [p('coil', 620, 362, 42, 18), p('net', 570, 27, 120, 48)],
    },
    boss: {
      props: [p('porthole', 222, 120, 66, 66), p('porthole', 552, 120, 66, 66), p('net', 360, 27, 120, 48), p('barrel', 128, 332, 36, 48), p('coil', 166, 362, 42, 18)],
      lights: [{ x: 150, y: 96 }, { x: 660, y: 96 }],
    },
    corridor: {
      // clear of the name plates, where its moonlit twin has its own
      props: [p('porthole', 134, 190, 66, 66), p('barrel', 560, 332, 36, 48), p('coil', 598, 362, 42, 18)],
      lights: [{ x: 405, y: 170, from: 132 }],
    },
  },

  /** A temple of the setting sun: huge blocks under a stepped frieze, stepped windows full of dusk, braziers, hanging gardens. */
  ziggurat: {
    light: 'brazier',
    sign: 'sunSign',
    hall: {
      props: [
        p('frieze', 0, 30, 840, 30, { tile: [120, 30] }),
        p('window', 210, 90, 72, 120),
        p('window-sun', 558, 90, 72, 120),
        p('sunbeam', 216, 204, 102, 174),
        p('sunbeam', 564, 204, 102, 174),
        p('sundisk', 381, 96, 78, 78),
        p('garden', 118, 54, 42, 120),
        p('garden-short', 320, 54, 30, 84),
        p('garden', 482, 54, 42, 120, { flip: true }),
        p('garden-short', 700, 54, 30, 84, { flip: true }),
      ],
      lights: [{ x: 150, y: 290 }, { x: 654, y: 290 }],
    },
    more: [
      {
        // one great window of the setting sun, its beam on the floor, two discs and the gardens round them
        props: [
          p('frieze', 0, 30, 840, 30, { tile: [120, 30] }),
          p('window-sun', 384, 90, 72, 120),
          p('sunbeam', 390, 204, 102, 174),
          p('sundisk', 200, 96, 78, 78),
          p('sundisk', 562, 96, 78, 78),
          p('garden', 300, 54, 42, 120),
          p('garden', 498, 54, 42, 120, { flip: true }),
          p('garden-short', 130, 54, 30, 84),
          p('garden-short', 680, 54, 30, 84, { flip: true }),
        ],
        lights: [{ x: 150, y: 290 }, { x: 654, y: 290 }],
      },
      {
        // the gardens hang in the middle, the windows wide apart
        props: [
          p('frieze', 0, 30, 840, 30, { tile: [120, 30] }),
          p('window-sun', 150, 90, 72, 120),
          p('window', 618, 90, 72, 120),
          p('sunbeam', 156, 204, 102, 174),
          p('sunbeam', 624, 204, 102, 174),
          p('garden', 330, 54, 42, 120),
          p('garden-short', 405, 54, 30, 84),
          p('garden', 468, 54, 42, 120, { flip: true }),
        ],
        lights: [{ x: 150, y: 290 }, { x: 654, y: 290 }],
      },
      {
        // three sun discs under the frieze, no window
        props: [
          p('frieze', 0, 30, 840, 30, { tile: [120, 30] }),
          p('sundisk', 150, 96, 78, 78),
          p('sundisk', 381, 96, 78, 78),
          p('sundisk', 612, 96, 78, 78),
          p('garden', 270, 54, 42, 120),
          p('garden', 528, 54, 42, 120, { flip: true }),
          p('garden-short', 60, 54, 30, 84),
          p('garden-short', 750, 54, 30, 84, { flip: true }),
        ],
        lights: [{ x: 150, y: 290 }, { x: 654, y: 290 }],
      },
    ],
    boss: {
      props: [
        p('frieze', 0, 30, 840, 30, { tile: [120, 30] }),
        p('window', 210, 90, 72, 120),
        p('window', 558, 90, 72, 120),
        p('sunbeam', 216, 204, 102, 174),
        p('sunbeam', 564, 204, 102, 174),
        p('sundisk', 381, 96, 78, 78),
        p('garden', 118, 54, 42, 120),
        p('garden-short', 700, 54, 30, 84, { flip: true }),
      ],
      lights: [{ x: 150, y: 290 }, { x: 654, y: 290 }],
    },
    corridor: {
      props: [p('frieze', 0, 132, 840, 30, { tile: [120, 30] }), p('garden-short', 300, 156, 30, 84), p('garden-short', 520, 156, 30, 84, { flip: true })],
      lights: [{ x: 402, y: 290 }],
    },
  },

  /** A spire of black glass: tall slabs, rifts into the void, crystals floating for light, a ring of runes. */
  needle: {
    light: 'crystal',
    sign: 'starSign',
    hall: {
      props: [
        p('rift', 225, 84, 42, 132),
        p('rift-eye', 573, 84, 48, 132),
        p('sigil', 384, 92, 72, 72, { sign: 20 }),
        p('shard', 150, 120, 12, 21),
        p('shard', 300, 72, 12, 21, { flip: true }),
        p('shard', 524, 108, 12, 21),
        p('shard', 690, 150, 12, 21, { flip: true }),
        p('shard', 466, 60, 12, 21),
      ],
      lights: [{ x: 330, y: 140 }, { x: 486, y: 140 }],
    },
    more: [
      {
        // the eye in the middle, the ring of runes off to one side
        props: [
          p('sigil', 200, 100, 72, 72, { sign: 20 }),
          p('rift-eye', 396, 84, 48, 132),
          p('rift', 600, 84, 42, 132, { flip: true }),
          p('shard', 330, 90, 12, 21),
          p('shard', 500, 130, 12, 21, { flip: true }),
          p('shard', 690, 70, 12, 21),
          p('shard', 150, 180, 12, 21, { flip: true }),
        ],
        lights: [{ x: 300, y: 140 }, { x: 520, y: 140 }],
      },
      {
        // two eyes watching either side of a rift
        props: [
          p('rift-eye', 180, 84, 48, 132),
          p('rift', 399, 84, 42, 132),
          p('rift-eye', 612, 84, 48, 132, { flip: true }),
          p('shard', 300, 80, 12, 21),
          p('shard', 520, 120, 12, 21, { flip: true }),
          p('shard', 110, 150, 12, 21),
          p('shard', 720, 100, 12, 21, { flip: true }),
        ],
        lights: [{ x: 300, y: 140 }, { x: 516, y: 140 }],
      },
      {
        // two rings of runes, the rift between them
        props: [
          p('sigil', 150, 100, 72, 72, { sign: 20 }),
          p('sigil', 618, 100, 72, 72, { sign: 20 }),
          p('rift', 399, 84, 42, 132),
          p('shard', 300, 160, 12, 21),
          p('shard', 520, 70, 12, 21, { flip: true }),
          p('shard', 470, 190, 12, 21),
        ],
        lights: [{ x: 320, y: 140 }, { x: 500, y: 140 }],
      },
    ],
    named: {
      'Prism Hall': [p('shard', 200, 200, 12, 21), p('shard', 620, 200, 12, 21, { flip: true }), p('shard', 420, 200, 12, 21)],
      'Shard Isle': [p('shard', 200, 200, 12, 21), p('shard', 620, 200, 12, 21, { flip: true }), p('shard', 420, 200, 12, 21)],
    },
    boss: {
      props: [p('rift', 225, 84, 42, 132), p('rift', 573, 84, 42, 132, { flip: true }), p('sigil', 120, 96, 72, 72, { sign: 20 }), p('shard', 300, 72, 12, 21), p('shard', 524, 60, 12, 21, { flip: true })],
      lights: [{ x: 144, y: 186 }, { x: 668, y: 140 }],
    },
    corridor: {
      props: [p('shard', 300, 200, 12, 21), p('shard', 540, 230, 12, 21, { flip: true })],
      lights: [{ x: 408, y: 190 }],
    },
  },
};

/** The room's width, for mirroring a dressing. */
const ROOM_WIDTH = 840;

/** A dressing seen in a mirror: every piece and light on the other side, the pieces turned (a sign keeps its way round). */
function mirrored(d: RoomDress, light: LightKind): RoomDress {
  const lw = LIGHT_PICS[light].w;
  return {
    ...d,
    moon: d.moon && {
      ...d.moon,
      window: { x0: ROOM_WIDTH - d.moon.window.x1, x1: ROOM_WIDTH - d.moon.window.x0, y: d.moon.window.y, left: !d.moon.window.left },
      ground: d.moon.ground.map((q) => ({ ...q, x: ROOM_WIDTH - q.x - q.w })),
      cages: d.moon.cages.map((c) => ({ ...c, x: ROOM_WIDTH - c.x })),
      drips: d.moon.drips.map((x) => ROOM_WIDTH - x),
      cocoons: d.moon.cocoons?.map((c) => ({ ...c, x: ROOM_WIDTH - c.x })),
      eggs: d.moon.eggs?.map((e) => ({ ...e, x: ROOM_WIDTH - e.x - EGGS_W, flip: !e.flip })),
      floats: d.moon.floats?.map((e) => ({ ...e, x: ROOM_WIDTH - e.x - FLOAT_W })),
      orbit: d.moon.orbit && { ...d.moon.orbit, cx: ROOM_WIDTH - d.moon.orbit.cx },
      tentacles: d.moon.tentacles?.map((e) => ({ ...e, x: ROOM_WIDTH - e.x, flip: !e.flip })),
    },
    props: d.props.map((q) => ({ ...q, x: ROOM_WIDTH - q.x - q.w, flip: q.sign !== undefined ? q.flip : !q.flip })),
    lights: d.lights.map((l) => ({ ...l, x: ROOM_WIDTH - l.x - lw })),
  };
}

/** A number from a room's name, the same on every visit (FNV-1a). */
function nameHash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const dressed = new Map<string, RoomDress>();

/** Two pieces cover each other. */
const overlaps = (a: Prop, b: Prop) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** An egg sac's width in the room. */
export const EGGS_W = 60;
/** The floor's top in the room, in design pixels. */
export const FLOOR_Y = 380;
/** Where a window's shaft of moonlight lands on the floor: it falls to the right and spreads (to the left in a mirrored room). */
export function shaftFloor(w: MoonDress['window']): { f0: number; f1: number } {
  if (w.left) return { f0: Math.max(w.x0 - 330, 12), f1: Math.max(w.x1 - 66, 140) };
  return { f0: Math.min(w.x0 + 66, 700), f1: Math.min(w.x1 + 330, 828) };
}
/** The window's place in a blood hall, for its moonlight. */
const win = (x: number, y = 84): MoonDress['window'] => ({ x0: x + 12, x1: x + 60, y: y + 30 });
/** The breach's place in a blood hall of the Fangs, for its moonlight. */
const breachWin = (x: number, y: number): MoonDress['window'] => ({ x0: x + 30, x1: x + 120, y: y + 36 });
/** The glass of a porthole at (x, y), for the shaft. */
const portWin = (x: number, y: number): MoonDress['window'] => ({ x0: x + 12, x1: x + 54, y: y + 36 });
/** A stove-in porthole at (x, y): the hole, the wet under it, and the tentacle that reaches through. */
const burst = (x: number, y: number): Prop[] => [p('stain', x + 15, y + 54, 36, 120), p('porthole-burst', x, y, 66, 66)];
const arm = (x: number, y: number, len = 150) => ({ x: x + 33, y: y + 42, len });
const SEA = '#3a6a70';
/** A floating block's width. */
export const FLOAT_W = 42;
const BRONZE = '#7a5a2a';
/** The torn rift at x: the opening the moon shines through, and the moon mirrored in the floor under it. */
const riftWin = (x: number): MoonDress['window'] => ({ x0: x + 30, x1: x + 102, y: 120 });
const GLASS = (x: number): Prop => p('moonglass', x, 398, 90, 24);
const GROW = (x: number, flip = false): Prop => p('growth', x, 296, 42, 84, { flip });
const GROW_S = (x: number, flip = false): Prop => p('growth-small', x, 338, 30, 42, { flip });
/** The shards' ring in the boss's hall, whose plate hangs over it, and in the other halls, where it goes round over the plates. */
const BOSS_RING = { cx: 420, cy: 168, rx: 330, ry: 42 };
const RING = { ...BOSS_RING, cy: 120 };
const FRIEZE = p('frieze', 0, 30, 840, 30, { tile: [120, 30] });
/** A plinth at x and the block torn from it, hanging over it. */
const torn = (x: number): Prop => p('plinth', x, 341, 54, 39);
const block = (x: number) => ({ x: x + 6, y: 290 });
const FCRACK = (x: number, flip = false): Prop => p('floor-crack', x, 392, 192, 18, { flip });
const RUNE = (x: number): Prop => p('rune', x, 380, 312, 60);

/**
 * The blood towers that are rebuilt, not tinted (the owner's design page "The Blood Moon"): each keeps its pale
 * tower's stone, floor and lights and has pieces of its own. A blood tower without an entry here still wears its
 * pale rooms stained red (`moonSceneryCss`).
 */
export const MOON_SETS: Partial<Record<TowerDef['theme'], TowerSet>> = {
  /** The Crooked Spire's hall, broken open: a shattered window on the bleeding moon, glowing cracks, the banner in shreds, cages, bones and candles, a rune circle. */
  spire: {
    light: 'torch',
    sign: 'logo',
    hall: {
      props: [
        p('crack-a', 66, 21, 120, 138),
        p('crack-b', 696, 21, 102, 120, { flip: true }),
        p('crack-up', 250, 302, 90, 78),
        p('hole', 150, 219, 60, 30),
        p('hole', 606, 99, 60, 30, { flip: true }),
        p('window-broken', 384, 84, 72, 138),
        p('banner-torn', 262, 64, 57, 120),
        p('rod', 258, 58, 66, 9),
        p('bones', 150, 368, 42, 12),
        p('candles', 198, 350, 48, 30),
        p('candles-few', 702, 350, 36, 30),
      ],
      lights: [{ x: 200, y: 150 }, { x: 620, y: 150 }],
      moon: { window: win(384), ground: [RUNE(444)], cages: [{ x: 132, len: 78 }, { x: 714, len: 102 }], drips: [210, 336, 513, 615, 756] },
    },
    more: [
      {
        // the window off to the left, its light falling across the whole fight; one cage, the cracks either side of the torn banner
        props: [
          p('crack-b', 24, 21, 102, 120),
          p('crack-a', 600, 21, 120, 138, { flip: true }),
          p('crack-up', 520, 302, 90, 78, { flip: true }),
          p('hole', 330, 99, 60, 30),
          p('hole', 690, 249, 60, 30),
          p('window-broken', 180, 84, 72, 138),
          p('banner-torn', 482, 64, 57, 120),
          p('rod', 478, 58, 66, 9),
          p('bones', 770, 368, 42, 12, { flip: true }),
          p('candles', 30, 350, 48, 30),
        ],
        lights: [{ x: 120, y: 150 }, { x: 420, y: 150 }],
        moon: { window: win(180), ground: [RUNE(330)], cages: [{ x: 660, len: 90 }], drips: [150, 300, 444, 570, 708] },
      },
      {
        // two torn banners, the wall split from the floor up, three cages
        props: [
          p('crack-a', 96, 21, 120, 138),
          p('crack-up', 600, 302, 90, 78),
          p('crack-up', 150, 302, 90, 78, { flip: true }),
          p('hole', 48, 192, 60, 30),
          p('window-broken', 384, 84, 72, 138),
          p('banner-torn', 236, 64, 57, 120),
          p('rod', 232, 58, 66, 9),
          p('banner-torn', 547, 64, 57, 120, { flip: true }),
          p('rod', 543, 58, 66, 9),
          p('bones', 46, 368, 42, 12),
          p('candles-few', 700, 350, 36, 30),
          p('candles', 760, 350, 48, 30),
        ],
        lights: [{ x: 330, y: 150 }, { x: 486, y: 150 }],
        moon: { window: win(384), ground: [RUNE(444)], cages: [{ x: 60, len: 66 }, { x: 180, len: 108 }, { x: 760, len: 84 }], drips: [120, 276, 402, 540, 666] },
      },
    ],
    boss: {
      props: [
        p('crack-a', 36, 21, 120, 138),
        p('crack-a', 684, 21, 120, 138, { flip: true }),
        p('crack-up', 330, 302, 90, 78),
        p('window-broken', 210, 84, 72, 138),
        p('window-broken', 558, 84, 72, 138, { flip: true }),
        p('bones', 60, 368, 42, 12),
        p('bones', 720, 368, 42, 12, { flip: true }),
        p('candles', 120, 350, 48, 30),
        p('candles', 660, 350, 48, 30),
      ],
      lights: [{ x: 148, y: 150 }, { x: 668, y: 150 }],
      bell: true,
      moon: { window: win(210), ground: [RUNE(390)], cages: [], drips: [96, 300, 540, 744] },
    },
    corridor: {
      props: [p('crack-b', 150, 132, 102, 120), p('hole', 696, 159, 60, 30), p('bones', 620, 368, 42, 12)],
      lights: [{ x: 410, y: 190 }],
      moon: { window: { x0: 0, x1: 0, y: 0 }, ground: [], cages: [], drips: [300, 520], top: 132 },
    },
  },

  /** The Twin Fangs' ruin, overgrown again: black thorned vines for the ivy, the breach on a red night, webs in the corners, cocoons, an egg sac, thorns through the floor. */
  fangs: {
    light: 'torch',
    sign: 'fang',
    hall: {
      props: [
        p('web', 42, 48, 144, 144),
        p('web', 654, 48, 144, 144, { flip: true }),
        p('breach-red', 345, 70, 150, 132),
        p('slit-red', 222, 96, 24, 90),
        p('thorn', 150, 18, 36, 138),
        p('thorn-short', 540, 18, 30, 102),
        p('thorn', 610, 18, 36, 138, { flip: true }),
        p('eggs', 130, 216, 60, 54),
        p('rubble', 680, 356, 60, 24),
        p('spikes', 150, 353, 42, 27),
        p('spikes', 330, 353, 42, 27, { flip: true }),
        p('spikes', 720, 353, 42, 27),
      ],
      lights: [{ x: 270, y: 150 }, { x: 548, y: 150 }],
      moon: { window: breachWin(345, 70), ground: [], cages: [], drips: [], cocoons: [{ x: 96, len: 60 }, { x: 742, len: 84 }], eggs: [{ x: 130, y: 216 }], top: 48 },
    },
    more: [
      {
        // the breach off to the left, its light across the whole fight; the rag still on its branch, webbed over
        props: [
          p('web', 654, 48, 144, 144, { flip: true }),
          p('breach-red', 165, 78, 150, 132),
          p('slit-red', 606, 96, 24, 90),
          p('thorn', 96, 18, 36, 138),
          p('thorn-short', 546, 18, 30, 102),
          p('thorn', 690, 18, 36, 138, { flip: true }),
          p('rag', 391, 66, 57, 120, { sign: 24 }),
          p('branch', 384, 54, 72, 18),
          p('eggs', 130, 222, 60, 54),
          p('rubble', 120, 356, 60, 24),
          p('spikes', 220, 353, 42, 27),
          p('spikes', 640, 353, 42, 27, { flip: true }),
        ],
        lights: [{ x: 340, y: 150 }, { x: 484, y: 156 }],
        moon: { window: breachWin(165, 78), ground: [], cages: [], drips: [], cocoons: [{ x: 60, len: 72 }, { x: 672, len: 54 }], eggs: [{ x: 130, y: 222 }], top: 48 },
      },
      {
        // whole walls: slits on the red night, three cocoons, the thorns thick
        props: [
          p('web', 42, 48, 144, 144),
          p('slit-red', 168, 96, 24, 90),
          p('slit-red', 408, 96, 24, 90),
          p('slit-red', 648, 96, 24, 90),
          p('thorn', 270, 18, 36, 138),
          p('thorn-short', 330, 18, 30, 102),
          p('thorn-short', 560, 18, 30, 102, { flip: true }),
          p('thorn', 730, 18, 36, 138, { flip: true }),
          p('eggs', 650, 212, 60, 54),
          p('eggs', 130, 222, 60, 54),
          p('spikes', 120, 353, 42, 27),
          p('spikes', 440, 353, 42, 27),
          p('spikes', 700, 353, 42, 27, { flip: true }),
        ],
        lights: [{ x: 300, y: 150 }, { x: 600, y: 156 }],
        moon: { window: { x0: 408, x1: 432, y: 110 }, ground: [], cages: [], drips: [], cocoons: [{ x: 110, len: 96 }, { x: 690, len: 78 }, { x: 786, len: 48 }], eggs: [{ x: 650, y: 212 }, { x: 130, y: 222 }], top: 48 },
      },
    ],
    boss: {
      props: [
        p('web', 42, 48, 144, 144),
        p('web', 654, 48, 144, 144, { flip: true }),
        p('breach-red', 198, 70, 150, 132),
        p('slit-red', 600, 96, 24, 90),
        p('thorn', 96, 18, 36, 138),
        p('thorn-short', 520, 18, 30, 102),
        p('thorn', 720, 18, 36, 138, { flip: true }),
        p('eggs', 420, 200, 60, 54),
        p('eggs', 660, 240, 60, 54),
        p('spikes', 90, 353, 42, 27),
        p('spikes', 560, 353, 42, 27),
        p('spikes', 740, 353, 42, 27, { flip: true }),
      ],
      lights: [{ x: 148, y: 150 }, { x: 668, y: 156 }],
      moon: { window: breachWin(198, 70), ground: [], cages: [], drips: [], cocoons: [{ x: 60, len: 90 }, { x: 366, len: 42 }, { x: 780, len: 72 }], eggs: [{ x: 420, y: 200 }, { x: 660, y: 240 }], top: 48 },
    },
    corridor: {
      props: [p('thorn-short', 280, 120, 30, 102), p('thorn', 560, 120, 36, 138, { flip: true }), p('eggs', 400, 250, 60, 54), p('spikes', 150, 353, 42, 27), p('spikes', 640, 353, 42, 27, { flip: true })],
      lights: [{ x: 410, y: 190 }],
      moon: { window: { x0: 0, x1: 0, y: 0 }, ground: [], cages: [], drips: [], cocoons: [{ x: 170, len: 60 }, { x: 680, len: 84 }], eggs: [{ x: 400, y: 250 }], top: 138 },
    },
  },

  /** The Drowned Beacon, the sea further in: portholes on a red sea, one stove in with something reaching through, barnacles over the brick, weed from the beams, wrack on the planks. */
  beacon: {
    light: 'lantern',
    sign: 'waveSign',
    hall: {
      props: [
        p('barnacles', 60, 206, 132, 60),
        p('barnacles-b', 354, 146, 132, 60),
        p('barnacles', 650, 150, 132, 60, { flip: true }),
        ...burst(138, 120),
        p('porthole-blood', 576, 120, 66, 66),
        p('net', 360, 27, 120, 48),
        p('weed', 110, 24, 36, 102),
        p('weed', 690, 24, 36, 102, { flip: true }),
        p('barrel', 128, 332, 36, 48),
        p('wrack', 176, 362, 60, 18),
        p('wrack', 640, 362, 60, 18, { flip: true }),
      ],
      lights: [{ x: 300, y: 104 }, { x: 510, y: 104 }],
      moon: { window: portWin(576, 120), ground: [], cages: [], drips: [150, 420, 730], drip: SEA, tentacles: [arm(138, 120)] },
    },
    more: [
      {
        // a store: the moon in the one porthole, nets and weed overhead, crates under barnacles
        props: [
          p('barnacles-b', 80, 180, 132, 60),
          p('barnacles', 620, 236, 132, 60),
          p('porthole-blood', 387, 110, 66, 66),
          p('net', 160, 27, 120, 48),
          p('net', 560, 27, 120, 48),
          p('weed', 300, 24, 36, 102),
          p('weed', 500, 24, 36, 102, { flip: true }),
          p('crate', 128, 338, 42, 42),
          p('crate', 140, 296, 42, 42),
          p('barrel', 680, 332, 36, 48),
          p('wrack', 600, 362, 60, 18),
        ],
        lights: [{ x: 250, y: 104 }, { x: 560, y: 104 }],
        moon: { window: portWin(387, 110), ground: [], cages: [], drips: [120, 330, 700], drip: SEA },
      },
      {
        // a row of portholes on the red sea: the moon in the first, the last stove in
        props: [
          p('barnacles', 60, 200, 132, 60),
          p('barnacles-b', 470, 146, 132, 60, { flip: true }),
          p('porthole-blood', 150, 120, 66, 66),
          p('porthole-red', 387, 120, 66, 66),
          ...burst(636, 120),
          p('weed', 320, 24, 36, 102),
          p('barrel', 128, 332, 36, 48),
          p('wrack', 520, 362, 60, 18),
        ],
        lights: [{ x: 280, y: 104 }, { x: 530, y: 104 }],
        moon: { window: portWin(150, 120), ground: [], cages: [], drips: [240, 470], drip: SEA, tentacles: [arm(636, 120, 132)] },
      },
      {
        // nets and weed everywhere overhead, the brick thick with barnacles
        props: [
          p('barnacles', 300, 146, 132, 60),
          p('barnacles-b', 640, 240, 132, 60),
          p('barnacles-b', 90, 250, 132, 60, { flip: true }),
          p('net', 90, 27, 120, 48),
          p('net', 360, 27, 120, 48),
          p('net', 630, 27, 120, 48),
          p('weed', 240, 24, 36, 102),
          p('weed', 520, 24, 36, 102, { flip: true }),
          p('porthole-blood', 186, 126, 66, 66),
          p('porthole-red', 600, 126, 66, 66),
          p('barrel', 660, 332, 36, 48),
          p('wrack', 128, 362, 60, 18),
          p('wrack', 440, 362, 60, 18, { flip: true }),
        ],
        lights: [{ x: 300, y: 104 }, { x: 500, y: 104 }],
        moon: { window: portWin(186, 126), ground: [], cages: [], drips: [330, 480, 720], drip: SEA },
      },
    ],
    named: ROOM_SETS.beacon.named,
    boss: {
      props: [
        p('barnacles', 330, 180, 132, 60),
        p('barnacles-b', 60, 240, 132, 60),
        p('barnacles', 660, 236, 132, 60, { flip: true }),
        p('porthole-blood', 222, 120, 66, 66),
        ...burst(552, 120),
        p('net', 360, 27, 120, 48),
        p('weed', 150, 24, 36, 102),
        p('weed', 480, 24, 36, 102, { flip: true }),
        p('weed', 720, 24, 36, 102),
        p('wrack', 128, 362, 60, 18),
        p('wrack', 600, 362, 60, 18, { flip: true }),
      ],
      lights: [{ x: 150, y: 96 }, { x: 660, y: 96 }],
      moon: { window: portWin(222, 120), ground: [], cages: [], drips: [100, 420, 760], drip: SEA, tentacles: [arm(552, 120, 168)] },
    },
    corridor: {
      props: [p('barnacles', 354, 276, 132, 60), ...burst(134, 190), p('barrel', 560, 332, 36, 48), p('wrack', 600, 362, 60, 18)],
      lights: [{ x: 405, y: 170, from: 132 }],
      moon: { window: { x0: 0, x1: 0, y: 0 }, ground: [], cages: [], drips: [330, 520], drip: SEA, tentacles: [arm(134, 190, 108)], top: 132 },
    },
  },

  /** The Hanging Ziggurat under the eclipse: windows on a red night, the gold suns eclipsed and weeping, dead gardens, glowing cracks, bronze cages, a block torn from its plinth hanging in the air. */
  ziggurat: {
    light: 'brazier',
    sign: 'sunSign',
    hall: {
      props: [
        FRIEZE,
        p('zcrack-a', 60, 66, 120, 138),
        p('zcrack-b', 660, 72, 102, 120, { flip: true }),
        p('window-red', 210, 90, 72, 120),
        p('window-blood', 558, 90, 72, 120),
        p('eclipse', 381, 96, 78, 138),
        p('garden-dead', 118, 54, 42, 120),
        p('garden-dead-short', 320, 54, 30, 84),
        p('garden-dead', 482, 54, 42, 120, { flip: true }),
        torn(192),
      ],
      lights: [{ x: 150, y: 290 }, { x: 654, y: 290 }],
      moon: { window: win(558, 90), ground: [FCRACK(60), FCRACK(470, true)], cages: [{ x: 174, len: 66 }, { x: 690, len: 48 }], drips: [], metal: BRONZE, floats: [block(192)], top: 30 },
    },
    more: [
      {
        // one great window on the bleeding moon, an eclipsed sun either side
        props: [
          FRIEZE,
          p('zcrack-up', 620, 302, 90, 78),
          p('window-blood', 384, 90, 72, 120),
          p('eclipse', 200, 96, 78, 138),
          p('eclipse', 562, 96, 78, 138),
          p('garden-dead', 300, 54, 42, 120),
          p('garden-dead', 498, 54, 42, 120, { flip: true }),
          p('garden-dead-short', 130, 54, 30, 84),
          p('garden-dead-short', 680, 54, 30, 84, { flip: true }),
        ],
        lights: [{ x: 150, y: 290 }, { x: 654, y: 290 }],
        moon: { window: win(384, 90), ground: [FCRACK(120), FCRACK(540, true)], cages: [{ x: 110, len: 54 }, { x: 745, len: 78 }], drips: [], metal: BRONZE, top: 30 },
      },
      {
        // the dead gardens hang in the middle, the windows wide apart, a block in the air between them
        props: [
          FRIEZE,
          p('zcrack-b', 250, 72, 102, 120),
          p('window-blood', 150, 90, 72, 120),
          p('window-red', 618, 90, 72, 120),
          p('garden-dead', 330, 54, 42, 120),
          p('garden-dead-short', 405, 54, 30, 84),
          p('garden-dead', 468, 54, 42, 120, { flip: true }),
          torn(594),
        ],
        lights: [{ x: 150, y: 290 }, { x: 654, y: 290 }],
        moon: { window: win(150, 90), ground: [FCRACK(330)], cages: [{ x: 106, len: 60 }], drips: [], metal: BRONZE, floats: [block(594)], top: 30 },
      },
      {
        // three eclipsed suns under the frieze, no window: the only red is theirs and the cracks'
        props: [
          FRIEZE,
          p('zcrack-a', 250, 66, 120, 138),
          p('eclipse', 150, 96, 78, 138),
          p('eclipse', 381, 96, 78, 138),
          p('eclipse', 612, 96, 78, 138),
          p('garden-dead', 528, 54, 42, 120, { flip: true }),
          p('garden-dead-short', 60, 54, 30, 84),
          p('garden-dead-short', 750, 54, 30, 84, { flip: true }),
          torn(192),
        ],
        lights: [{ x: 150, y: 290 }, { x: 654, y: 290 }],
        moon: { window: { x0: 0, x1: 0, y: 0 }, ground: [FCRACK(100), FCRACK(560, true)], cages: [{ x: 120, len: 72 }], drips: [], metal: BRONZE, floats: [block(192)], top: 30 },
      },
    ],
    boss: {
      props: [
        FRIEZE,
        p('zcrack-a', 90, 66, 120, 138),
        p('zcrack-a', 630, 66, 120, 138, { flip: true }),
        p('window-blood', 384, 84, 72, 120),
        p('eclipse', 230, 96, 78, 138),
        p('eclipse', 532, 96, 78, 138),
        p('garden-dead-short', 330, 54, 30, 84),
        p('garden-dead-short', 480, 54, 30, 84, { flip: true }),
        torn(192),
        torn(700),
      ],
      lights: [{ x: 150, y: 290 }, { x: 654, y: 290 }],
      moon: { window: win(384, 84), ground: [FCRACK(90), FCRACK(324), FCRACK(560, true)], cages: [{ x: 170, len: 84 }, { x: 670, len: 60 }], drips: [], metal: BRONZE, floats: [block(192), block(700)], top: 30 },
    },
    corridor: {
      props: [p('frieze', 0, 132, 840, 30, { tile: [120, 30] }), p('zcrack-b', 160, 170, 102, 120), p('garden-dead-short', 300, 156, 30, 84), p('garden-dead-short', 520, 156, 30, 84, { flip: true }), p('eclipse', 600, 180, 78, 138)],
      lights: [{ x: 402, y: 290 }],
      moon: { window: { x0: 0, x1: 0, y: 0 }, ground: [FCRACK(300)], cages: [{ x: 720, len: 30 }], drips: [], metal: BRONZE, top: 162 },
    },
  },

  /** The Starless Needle torn open: the rift wide on the red night with the bleeding moon in it, red cracks through the glass, crystals grown from the floor, a ring of shards circling the room. */
  needle: {
    light: 'crystal',
    sign: 'starSign',
    hall: {
      props: [
        p('ncrack-a', 96, 60, 120, 138),
        p('ncrack-b', 640, 66, 102, 120, { flip: true }),
        p('rift-blood', 354, 42, 132, 210),
        p('rift-red', 222, 84, 48, 132),
        p('shard', 150, 220, 12, 21),
        p('shard', 690, 210, 12, 21, { flip: true }),
        GROW(124),
        GROW_S(172),
        GROW(674, true),
        GROW_S(636, true),
      ],
      lights: [{ x: 300, y: 140 }, { x: 540, y: 140 }],
      moon: { window: riftWin(354), ground: [GLASS(375)], cages: [], drips: [], orbit: RING },
    },
    more: [
      {
        // the rift off to one side, the ring of runes cracked through
        props: [
          p('ncrack-a', 420, 60, 120, 138),
          p('sigil', 600, 100, 72, 72, { sign: 20 }),
          p('rift-blood', 150, 42, 132, 210),
          p('rift-red', 520, 90, 48, 132, { flip: true }),
          p('shard', 330, 90, 12, 21),
          p('shard', 720, 200, 12, 21, { flip: true }),
          GROW(124),
          GROW_S(636, true),
          GROW(674, true),
        ],
        lights: [{ x: 330, y: 140 }, { x: 560, y: 140 }],
        moon: { window: riftWin(150), ground: [GLASS(171)], cages: [], drips: [], orbit: RING },
      },
      {
        // two small tears either side of the great one, the floor thick with crystal
        props: [
          p('rift-red', 180, 84, 48, 132),
          p('rift-blood', 354, 42, 132, 210),
          p('rift-red', 612, 84, 48, 132, { flip: true }),
          p('ncrack-up', 250, 302, 90, 78),
          p('shard', 110, 150, 12, 21),
          p('shard', 720, 100, 12, 21, { flip: true }),
          GROW(124),
          GROW_S(172),
          GROW_S(600, true),
          GROW(674, true),
          GROW_S(206),
        ],
        lights: [{ x: 290, y: 140 }, { x: 536, y: 140 }],
        moon: { window: riftWin(354), ground: [GLASS(375)], cages: [], drips: [], orbit: RING },
      },
      {
        // no great rift here: the cracks carry the red, two rings of runes between them
        props: [
          p('ncrack-a', 250, 60, 120, 138),
          p('ncrack-b', 480, 66, 102, 120, { flip: true }),
          p('sigil', 120, 100, 72, 72, { sign: 20 }),
          p('sigil', 648, 100, 72, 72, { sign: 20 }),
          p('rift-red', 396, 84, 48, 132),
          p('shard', 300, 220, 12, 21),
          p('shard', 560, 230, 12, 21, { flip: true }),
          GROW(124),
          GROW_S(636, true),
          GROW(674, true),
        ],
        lights: [{ x: 320, y: 140 }, { x: 500, y: 140 }],
        moon: { window: { x0: 0, x1: 0, y: 0 }, ground: [], cages: [], drips: [], orbit: RING },
      },
    ],
    boss: {
      props: [
        p('ncrack-a', 60, 60, 120, 138),
        p('ncrack-a', 660, 60, 120, 138, { flip: true }),
        p('ncrack-up', 560, 302, 90, 78),
        p('rift-red', 210, 84, 48, 132),
        p('rift-blood', 354, 42, 132, 210),
        p('rift-red', 582, 84, 48, 132, { flip: true }),
        GROW(124),
        GROW_S(172),
        GROW(674, true),
        GROW_S(636, true),
      ],
      lights: [{ x: 148, y: 140 }, { x: 668, y: 140 }],
      moon: { window: riftWin(354), ground: [GLASS(375)], cages: [], drips: [], orbit: BOSS_RING },
    },
    corridor: {
      props: [p('ncrack-b', 160, 170, 102, 120), p('rift-red', 560, 180, 48, 132), p('shard', 300, 200, 12, 21), GROW_S(172), GROW_S(636, true)],
      lights: [{ x: 408, y: 190 }],
      moon: { window: { x0: 0, x1: 0, y: 0 }, ground: [], cages: [], drips: [], orbit: { cx: 420, cy: 178, rx: 300, ry: 14 }, top: 150 },
    },
  },
};

/**
 * The dressing for a room of this type and name in this tower. A hall is one
 * of the tower's halls (`hall` and `more`), mirrored or not, picked by its
 * name, so the rooms of a tower differ and each looks the same on every visit;
 * a room with pieces of its own (`named`) has them over its hall; a
 * corridor is mirrored by its name; the boss's hall is always the same.
 */
export function dressFor(theme: TowerDef['theme'], type: string, name = '', moon = false): RoomDress {
  const set = (moon && MOON_SETS[theme]) || ROOM_SETS[theme];
  if (type === 'boss') return set.boss;
  const key = `${moon ? 'moon:' : ''}${theme}|${type === 'corridor' ? 'corridor' : 'hall'}|${name}`;
  const known = dressed.get(key);
  if (known) return known;
  const h = nameHash(`${theme}:${name}`);
  let out: RoomDress;
  if (type === 'corridor') out = h % 2 ? mirrored(set.corridor, set.light) : set.corridor;
  else {
    const halls = [set.hall, ...set.more];
    const pick = halls[(h >>> 1) % halls.length];
    out = h % 2 ? mirrored(pick, set.light) : pick;
    // a room with pieces of its own lays them over its hall, in place of any piece of the hall they would cover
    const own = set.named?.[name];
    if (own) out = { ...out, props: [...out.props.filter((a) => !own.some((b) => overlaps(a, b))), ...own] };
  }
  dressed.set(key, out);
  return out;
}

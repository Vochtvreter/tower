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
 * at 416-608, in front of all of it.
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
    boss: {
      props: [p('porthole', 222, 120, 66, 66), p('porthole', 552, 120, 66, 66), p('net', 360, 27, 120, 48), p('barrel', 128, 332, 36, 48), p('coil', 166, 362, 42, 18)],
      lights: [{ x: 150, y: 96 }, { x: 660, y: 96 }],
    },
    corridor: {
      props: [p('porthole', 240, 190, 66, 66), p('barrel', 560, 332, 36, 48), p('coil', 598, 362, 42, 18)],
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
    boss: {
      props: [p('rift', 225, 84, 42, 132), p('rift', 573, 84, 42, 132, { flip: true }), p('sigil', 384, 76, 72, 72, { sign: 20 }), p('shard', 300, 72, 12, 21), p('shard', 524, 60, 12, 21, { flip: true })],
      lights: [{ x: 148, y: 140 }, { x: 668, y: 140 }],
    },
    corridor: {
      props: [p('shard', 300, 200, 12, 21), p('shard', 540, 230, 12, 21, { flip: true })],
      lights: [{ x: 408, y: 190 }],
    },
  },
};

/** The dressing for a room of this type in this tower. */
export function dressFor(theme: TowerDef['theme'], type: string): RoomDress {
  const set = ROOM_SETS[theme];
  return type === 'boss' ? set.boss : type === 'corridor' ? set.corridor : set.hall;
}

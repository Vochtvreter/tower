/**
 * Every playable room in the approval gallery, read directly from the game.
 * A repeated room name still gets its own approval: identity is its place,
 * floor and walking-order index, never just its label or a shared wall asset.
 * No save, simulation or live gameplay state is imported here.
 */
import { SUMMITS, TOWERS, TOWER_SETS } from './game/data';
import type { RoomDef, TowerDef } from './game/data';
import { MOON_SETS, dressFor } from './ui/scenery/sets';

/** The accepted preview against which this uncommitted candidate is reviewed. */
export const ROOM_REVIEW_BASELINE = '2a633bc82074ed37cc3b327ba8e29fb82223e657';
export const ROOM_REVIEW_SCHEMA = 1;

export interface RoomReview {
  id: string;
  towerId: string;
  name: string;
  tower: TowerDef;
  room: RoomDef;
  /** Native zero-based RoomScenery indexes. */
  floorIndex: number;
  roomIndex: number;
  /** Human-readable numbers in the walking order. */
  floorNumber: number;
  roomNumber: number;
  hasLadder: boolean;
  moon: boolean;
  rebuilt: boolean;
  /** Shared scenery design within this place; approvals remain per-room. */
  designId: string;
  /** Material family only, not a URL or a promise of a distinct texture. */
  materialKey: string;
  baselineHasPaintedWall: boolean;
}

export interface ReviewPlace {
  id: string;
  title: string;
  tower: TowerDef;
  moon: boolean;
  isSummit: boolean;
  rooms: readonly RoomReview[];
  roomCount: number;
  designCount: number;
}

const twoDigits = (n: number) => String(n).padStart(2, '0');

/** Matches the relevant RoomScenery branches, excluding the ladder sign's numeral. */
function designSignature(tower: TowerDef, room: RoomDef, hasLadder: boolean): string {
  if (room.type === 'bridge') return 'bridge';
  const dress = dressFor(tower.theme, room.type, room.name, !!tower.moon);
  return JSON.stringify({
    type: room.type,
    hasLadder,
    dress: {
      ...dress,
      // The native renderer suppresses a web that covers the ladder/sign.
      props: dress.props.filter((p) => !(hasLadder && p.pic === 'web' && p.x + p.w > 640)),
    },
  });
}

/** Each set's summit belongs immediately after its five towers in the review. */
const placeIds = TOWER_SETS.flatMap((set) => [
  ...set.towers,
  ...SUMMITS.filter((summit) => !!summit.requires && set.towers.includes(summit.requires)).map((summit) => summit.id),
]);

export const REVIEW_PLACES: readonly ReviewPlace[] = placeIds.map((id) => {
  const tower = TOWERS[id];
  const moon = !!tower.moon;
  const designs = new Map<string, string>();
  const rooms = tower.floors.flatMap((floor, floorIndex) => floor.rooms.map((room, roomIndex): RoomReview => {
    const hasLadder = roomIndex === floor.rooms.length - 1 && floorIndex < tower.floors.length - 1;
    const signature = designSignature(tower, room, hasLadder);
    let designId = designs.get(signature);
    if (!designId) {
      designId = `${id}-design-${twoDigits(designs.size + 1)}`;
      designs.set(signature, designId);
    }
    return {
      id: `${id}-f${twoDigits(floorIndex + 1)}-r${twoDigits(roomIndex + 1)}`,
      towerId: id,
      name: room.name,
      tower,
      room,
      floorIndex,
      roomIndex,
      floorNumber: floorIndex + 1,
      roomNumber: roomIndex + 1,
      hasLadder,
      moon,
      rebuilt: moon && !!MOON_SETS[tower.theme] && room.type !== 'bridge',
      designId,
      materialKey: room.type === 'bridge' ? `${moon ? 'blood-' : ''}${tower.theme}-sky` : `${tower.theme}-wall`,
      baselineHasPaintedWall: tower.theme === 'spire' && !moon && room.type !== 'bridge',
    };
  }));
  return {
    id,
    title: tower.name,
    tower,
    moon,
    isSummit: SUMMITS.some((summit) => summit.id === id),
    rooms,
    roomCount: rooms.length,
    designCount: designs.size,
  };
});

export const ROOM_REVIEWS: readonly RoomReview[] = REVIEW_PLACES.flatMap((place) => place.rooms);
export const ROOM_REVIEW_BY_ID: ReadonlyMap<string, RoomReview> = new Map(ROOM_REVIEWS.map((room) => [room.id, room]));

export const ROOM_REVIEW_COUNTS = {
  places: REVIEW_PLACES.length,
  rooms: ROOM_REVIEWS.length,
  designs: REVIEW_PLACES.reduce((n, place) => n + place.designCount, 0),
  byType: Object.fromEntries(['gate', 'combat', 'corridor', 'bridge', 'treasure', 'elite', 'boss'].map((type) => [type, ROOM_REVIEWS.filter((entry) => entry.room.type === type).length])),
} as const;

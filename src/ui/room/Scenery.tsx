/**
 * The room's scenery: its walls, floor and ceiling, the pieces on the wall, its
 * lights, doors and ladder, or the bridge. It changes from room to room (and when a
 * chest is opened), never from frame to frame.
 */

import type { RoomDef, TowerDef } from '../../game/data';
import { Sprite } from '../Sprite';
import { css } from '../css';
import { CHEST_BOX } from '../chestArt';
import { CHAIN, LIGHT_PICS, MOON_SETS, ROOM_SETS, dressFor } from '../scenery/sets';
import { FLOOR_Y, shaftFloor } from '../scenery/sets';
import type { LightAt, LightKind, MoonDress, Prop } from '../scenery/sets';

/** A piece of the room's dressing on the wall (scenery/sets.ts), with the tower's sign in it if it carries one. */
function PropView({ p, sign }: { p: Prop; sign: string }) {
  const style = css({
    left: p.x,
    top: p.y,
    width: p.w,
    height: p.h,
    backgroundImage: `var(--sc-${p.pic})`,
    backgroundSize: p.tile ? `${p.tile[0]}px ${p.tile[1]}px` : undefined,
    backgroundRepeat: p.tile ? 'repeat' : undefined,
    paddingTop: p.sign,
  });
  return (
    <div class={p.flip ? 'prop flip' : 'prop'} style={style}>
      {p.sign !== undefined && <Sprite name={sign} size={32} />}
    </div>
  );
}

/**
 * A light: a torch on the wall, a lantern on its chain, a brazier on the
 * floor or a crystal in the air, and the glow it throws. The glow and any
 * flame animate, so each sits in a box that clips it: the browser then knows
 * they cannot cover anything outside that box, and does not lift the rest of
 * the room into layers of its own.
 */
function LightView({ kind, at }: { kind: LightKind; at: LightAt }) {
  const { pic, w, h } = LIGHT_PICS[kind];
  const cx = at.x + w / 2;
  const cy = kind === 'torch' ? at.y + 12 : kind === 'brazier' ? at.y - 8 : at.y + h * 0.55;
  const from = at.from ?? 24;
  return (
    <>
      <div class="glow-box" style={css({ left: cx - 120, top: cy - 120 })}>
        <div class="glow" />
      </div>
      {kind === 'lantern' && <div class="lamp-chain" style={css({ left: at.x + 9, top: from, width: CHAIN.w, height: at.y - from })} />}
      {kind === 'torch' ? (
        <div class="wall-torch" style={css({ left: at.x, top: at.y })}>
          <div class="flame-box">
            <Sprite name="flame" size={32} class="flick" />
          </div>
          <div class="sconce" />
        </div>
      ) : (
        <div class={`fixture light-${kind}`} style={css({ left: at.x, top: at.y, width: w, height: h, backgroundImage: `var(--sc-${pic})` })}>
          {kind === 'brazier' && (
            <div class="flame-box">
              <Sprite name="flame" size={32} class="flick" />
            </div>
          )}
        </div>
      )}
    </>
  );
}

/**
 * The red moonlight through a rebuilt blood room's own window: a still shaft down to the floor and the pool it
 * makes there (the dust turning in it is on the canvas, `moonRoomFx`). It falls to the right, as the light on the
 * figures does, and to the left in a mirrored room.
 */
function MoonShaft({ w }: { w: MoonDress['window'] }) {
  if (w.x1 <= w.x0) return null;
  const { f0, f1 } = shaftFloor(w);
  const poly = `polygon(${w.x0}px ${w.y}px, ${w.x1}px ${w.y}px, ${f1}px ${FLOOR_Y}px, ${f0}px ${FLOOR_Y}px)`;
  return (
    <>
      <div class="moonshaft" style={css({ clipPath: poly })} />
      <div class="moonpool" style={css({ left: f0 - 24, top: FLOOR_Y - 6, width: f1 - f0 + 48, height: 56 })} />
    </>
  );
}

/** A web in the corner would hang over a ladder and its sign: from here right, a room with a ladder has none. */
const LADDER_LEFT = 640;

/** Where a light stands beside a treasure room's chest: a brazier behind it burned out of the chest itself. */
function besideChest(kind: LightKind, at: LightAt): LightAt {
  const behind = kind === 'brazier' && at.x + LIGHT_PICS.brazier.w > CHEST_BOX.left && at.x < CHEST_BOX.left + CHEST_BOX.size;
  return behind ? { ...at, x: CHEST_BOX.left - LIGHT_PICS.brazier.w } : at;
}

interface SceneryProps {
  tower: TowerDef;
  room: RoomDef;
  /** The floor the climber is on, counted from 0. */
  floor: number;
  /** The last room of a floor below the top: a hatch and a ladder up. */
  hasLadder: boolean;
  /** A treasure room's chest is open once its fight is over. */
  chestOpen: boolean;
}

/** Everything in the room that stands still. */
export function RoomScenery({ tower, room, floor, hasLadder, chestOpen }: SceneryProps) {
  if (room.type === 'bridge') {
    return (
      <>
        <div class="bridge-sky" />
        <div class="bridge-spire left" />
        <div class="bridge-spire right" />
        <div class="bridge-rope" />
        <div class="bridge-deck" />
      </>
    );
  }
  const dress = dressFor(tower.theme, room.type, room.name, !!tower.moon);
  const set = (tower.moon && MOON_SETS[tower.theme]) || ROOM_SETS[tower.theme];
  return (
    <>
      <div class="ceiling" />
      <div class="floor" />
      {dress.moon?.ground.map((p, i) => (
        <PropView key={`g${i}`} p={p} sign={set.sign} />
      ))}
      {dress.props.map((p, i) => (hasLadder && p.pic === 'web' && p.x + p.w > LADDER_LEFT ? null : <PropView key={i} p={p} sign={set.sign} />))}
      {dress.lights.map((at, i) => (
        <LightView key={`l${i}`} kind={set.light} at={room.type === 'treasure' ? besideChest(set.light, at) : at} />
      ))}
      {dress.bell && (
        <div class="hung-bell">
          <div class="rope" />
          <Sprite name="bell" size={96} />
        </div>
      )}
      {dress.moon && <MoonShaft w={dress.moon.window} />}
      <div class="pillar left" />
      <div class="pillar right" />
      <div class={`doorway ${room.type === 'gate' ? 'gate' : ''}`} />
      {hasLadder ? (
        <>
          <div class="hatch" />
          <div class="room-ladder" />
          <div class="sign">To floor {floor + 2}</div>
        </>
      ) : (
        room.type !== 'boss' && <div class="doorway exit" />
      )}
      {room.type === 'treasure' && (
        <div class={`big-chest ${chestOpen ? 'open' : ''}`} style={css({ left: CHEST_BOX.left, bottom: CHEST_BOX.bottom })}>
          <Sprite name={chestOpen ? 'bigChestOpen' : 'bigChest'} size={CHEST_BOX.size} />
        </div>
      )}
    </>
  );
}

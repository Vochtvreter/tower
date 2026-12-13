/**
 * The room's scenery: its walls, floor and ceiling, the pieces on the wall, its
 * lights, doors and ladder, or the bridge. It changes from room to room (and when a
 * chest is opened), never from frame to frame.
 */

import type { RoomDef, TowerDef } from '../../game/data';
import { Sprite } from '../Sprite';
import { css } from '../css';
import { CHEST_BOX } from '../chestArt';
import { CHAIN, LIGHT_PICS, ROOM_SETS, dressFor } from '../scenery/sets';
import type { LightAt, LightKind, Prop } from '../scenery/sets';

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
  const dress = dressFor(tower.theme, room.type, room.name);
  const set = ROOM_SETS[tower.theme];
  return (
    <>
      <div class="ceiling" />
      <div class="floor" />
      {dress.props.map((p, i) => (
        <PropView key={i} p={p} sign={set.sign} />
      ))}
      {dress.lights.map((at, i) => (
        <LightView key={`l${i}`} kind={set.light} at={at} />
      ))}
      {dress.bell && (
        <div class="hung-bell">
          <div class="rope" />
          <Sprite name="bell" size={96} />
        </div>
      )}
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

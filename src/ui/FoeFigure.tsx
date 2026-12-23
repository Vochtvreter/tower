/**
 * An enemy in the room: notes when its moves start, joins the room's scene for the
 * canvas to draw, and leaves an empty box for its plate and shadow.
 */

import { useContext, useLayoutEffect, useRef } from 'preact/hooks';
import { game } from '../store';
import { PIE_LANDS } from '../render/effects';
import { newLook, SLIP_LANDS } from '../render/figure';
import type { FoeLook } from '../render/figure';
import { FOE_RIGS } from '../render/foes';
import { moonPose } from '../render/moonPose';
import { ENEMY_MID, HERO_FRONT } from './climbView';
import { STOOD_MS } from '../render/scene';
import type { SceneFigure } from '../render/scene';
import { SceneContext } from './SceneLayer';
import { css } from './css';

/** A frame that comes no later than this after the last one, ms, still shows what stood in the room then. */
const LATE_MS = 1000;

interface FoeFigureProps {
  /** Enemy type id (a key of FOE_RIGS). */
  type: string;
  size: number;
  label?: string;
  /** State words: `windup`, `alt`, `elite`, `tainted`, `dying`, `stunned`, `slowed`, `frozen`, `burning`, `wounded`, the moon's `charging` and `stone`, and the clown's `creamed`, `wide` (its last blow missed through custard), `startled` (it came down on his cushion) and `slipped`. */
  state?: string;
  /** `attack` or `attack-b`; it starts over whenever `actId` changes. */
  act?: string | null;
  actId?: number;
  /** Changes every time the enemy is hurt. */
  hurtId?: number;
  /** Its place in a pack, 0 in front: those behind are drawn behind it, and measured again as they step up. */
  slot?: number;
  /** How many stand in the room: a pack closes up as it grows and spreads as it shrinks, so its members move without changing place. */
  count?: number;
  /** The number of its last moon move (`Run.moonSeq` when the move was its own, else 0): its pose starts when it changes. */
  moonId?: number;
  /** That move was a charged blow landing. */
  moonLanded?: boolean;
  /** It came in while the room was out of sight, and has fought since: it stands there, with no entrance and no old blow. */
  stands?: boolean;
  /** Dying: when it fell, performance.now() ms (`Falls`). */
  fellAt?: number;
}

/**
 * An enemy in the room, drawn on the room's canvas (FxLayer, through
 * SceneLayer) from its rig (render/foes.ts). It leaves an empty box of the
 * figure's size where the enemy stands, so the plate and shadow around it in
 * the room have something to sit on, and it must be inside a SceneLayer.
 *
 * Preact only places the box. The canvas loop paints the figure every frame
 * from what this component noted on its last render: when each move started.
 * A move starts when its counter changes, so the same move can play twice in
 * a row.
 */
export function FoeFigure({ type, size, label, state = '', act = null, actId = 0, hurtId = 0, slot = 0, count = 1, moonId = 0, moonLanded = false, stands = false, fellAt }: FoeFigureProps) {
  const rig = FOE_RIGS[type];
  const scene = useContext(SceneContext);
  const box = useRef<HTMLDivElement>(null);
  // (creamAt: since when it has had custard in its eyes; slipped: whether it was down when last seen; startledAt: when a blow of its own stunned it)
  const seen = useRef<{ fig: SceneFigure; actId: number; hurtId: number; moonId: number; creamAt: number | null; slipped: boolean; startledAt: number | null } | null>(null);
  const now = performance.now();
  // what it did while the room was out of sight is history: noted, not played
  const back = !!scene?.wasAway(now);
  // and what befell it then was over long ago: it lies there already (or is up again), with the custard on its face
  const then = back ? now - STOOD_MS : now;
  const words = state.split(' ');
  const dying = words.includes('dying');

  if (!seen.current) {
    // On arrival, a move already under way plays from the start.
    const look = newLook(rig, size, stands ? now - STOOD_MS : now, type);
    if (act && !stands) look.actAt = now;
    if (hurtId > 0 && !stands) look.hurtAt = now;
    // One that falls goes on from how it stood: lying where it slipped, and with the custard on its face. (How one that
    // fell out of sight stood, nobody saw: what left the room last may be another, from before. A frame that only came
    // late looks like a return as well, but there it is this one.)
    const was = dying && (!back || now - scene!.drawnAt < LATE_MS) ? scene?.stoodAt(type, 1 - slot / 10) : null;
    look.slipAt = was?.slipAt ?? null;
    look.upAt = was?.upAt ?? null;
    seen.current = { fig: { look, x: 0, y: 0, depth: 1 }, actId, hurtId, moonId, creamAt: was?.status.creamed ? 0 : null, slipped: false, startledAt: null };
  }
  const s = seen.current;
  const look: FoeLook = s.fig.look;
  look.rig = rig;
  look.size = size;
  // a fall goes on at the speed it began at (`Falls`)
  if (look.dyingAt === null) look.speed = game.save.speed;
  // a lunge stops where the art (a swinging claw or leg included) meets the climber's front
  look.reach = (HERO_FRONT - (ENEMY_MID - size / 2)) / size;
  // whether something at the figure's own speed has been over for these seconds
  const since = (at: number, seconds: number) => now - at >= (seconds * 1000) / look.speed;
  if (actId !== s.actId) {
    s.actId = actId;
    look.actAt = act && !back ? now : null;
    s.startledAt = look.actAt !== null && words.includes('startled') ? now : null;
    // It wiped its face with a blow that went wide: what is there now is a new pie's.
    if (words.includes('wide')) s.creamAt = null;
  }
  // its moon move: the pose starts when the move's number changes to one of its own
  if (moonId !== s.moonId) {
    s.moonId = moonId;
    look.moonClip = moonPose(type, moonLanded);
    look.moonAt = moonId > 0 && !back ? now : null;
  }
  look.actB = act === 'attack-b';
  look.alt = words.includes('alt');
  if (hurtId !== s.hurtId) {
    s.hurtId = hurtId;
    look.hurtAt = hurtId > 0 && !back ? now : null;
  }
  const windup = words.includes('windup');
  if (windup && look.windupAt === null) look.windupAt = now;
  if (!windup) look.windupAt = null;
  if (dying && look.dyingAt === null) look.dyingAt = fellAt ?? now;
  // the fallen lie behind those who stand, and of a pack each behind the one before it
  s.fig.depth = (dying ? 0 : 1) - slot / 10;
  // stunned by its own blow (it came down on a whoopee cushion), it is back from it before it sees its stars
  const lunge = (act === 'attack-b' && rig.attackB ? rig.attackB : rig.attack)?.dur ?? 0;
  const stunned = words.includes('stunned') && (s.startledAt === null || since(s.startledAt, lunge));
  if (stunned && !look.stunned) look.pausedSince = now;
  if (!stunned && look.stunned && look.pausedSince !== null) {
    look.pausedFor += now - look.pausedSince;
    look.pausedSince = null;
  }
  look.stunned = stunned;
  // slipped: down it goes once the peel is under its feet, and up again as the stun lets go
  const slipped = words.includes('slipped') && !dying;
  if (slipped && !s.slipped) {
    look.slipAt = then;
    look.upAt = null;
  }
  if (!slipped && s.slipped) look.upAt = then;
  s.slipped = slipped;
  // it sees its stars, and wears the custard, only once it has landed, and the pie has
  const landed = slipped && since(look.slipAt!, SLIP_LANDS);
  if (words.includes('creamed')) s.creamAt ??= then;
  else if (!dying) s.creamAt = null;
  const creamed = s.creamAt !== null && since(s.creamAt, PIE_LANDS);
  look.elite = words.includes('elite');
  look.tainted = words.includes('tainted');
  look.moon = words.includes('moon-touched');
  look.behind = slot > 0 && !dying;
  // soaked by the seltzer that comes with its slip, it turns blue once the water is on it
  look.chilled = words.includes('slowed') && (look.chilled || !slipped || landed);
  const frozen = words.includes('frozen');
  if (frozen && !look.status.frozen) look.frozenAt = now;
  look.status = { stunned: stunned && (!slipped || landed), slipped: landed, creamed, frozen, slowed: look.chilled, burning: words.includes('burning'), wounded: words.includes('wounded'), charging: words.includes('charging'), stone: words.includes('stone') };

  // Where the box sits in the scene. It does not move once placed (all motion is drawn),
  // so it is measured when it arrives or changes size, not every frame.
  useLayoutEffect(() => {
    let el: HTMLElement | null = box.current;
    const root = el?.closest('.scene');
    let x = 0;
    let y = 0;
    while (el && el !== root) {
      x += el.offsetLeft;
      y += el.offsetTop;
      el = el.offsetParent as HTMLElement | null;
    }
    s.fig.x = x;
    s.fig.y = y;
  }, [size, slot, count]);

  useLayoutEffect(() => scene?.add(s.fig), [scene]);

  return <div ref={box} class="foe" style={css({ width: size, height: size })} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'} />;
}

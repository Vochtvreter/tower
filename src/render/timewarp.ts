/**
 * The Timewarp scene: the black hole, the hourglass on its aetherial altar,
 * in the rift's four states, painted by scripts/rift-art/timewarp.py into
 * src/ui/timewarp/ and stepped here on one small canvas, frame by frame.
 */

import dormant from '../ui/timewarp/dormant.webp';
import filling from '../ui/timewarp/filling.webp';
import ready from '../ui/timewarp/ready.webp';
import warping from '../ui/timewarp/warping.webp';
import tallDormant from '../ui/timewarp/tall/dormant.webp';
import tallFilling from '../ui/timewarp/tall/filling.webp';
import tallReady from '../ui/timewarp/tall/ready.webp';
import tallWarping from '../ui/timewarp/tall/warping.webp';
import { reducedMotion } from './loop';

/**
 * The rift's state as the scene shows it (docs/specs/time-magic.md, R13b):
 * dormant while the gauge is low, filling as it nears full, ready with a
 * warp held, warping while one runs.
 */
export type RiftScene = 'dormant' | 'filling' | 'ready' | 'warping';

/** The art's own size: 355x200, as the meditation terrace, drawn scaled up without smoothing. */
export const RIFT_W = 355;
export const RIFT_H = 200;
/**
 * The tall scene's height (`RIFT_TALL=1` in the painter): the same scene with more sky over the altar and the black
 * hole higher in it, for a page nearer 4:3 (a tablet on its side), which the wide scene cannot fill without losing
 * the black hole or the hourglass off its sides.
 */
export const RIFT_TALL_H = 266;
/** A page narrower than this for its height is shown the tall scene: halfway between the two scenes' shapes. */
export const RIFT_TALL_UNDER = (RIFT_W / RIFT_H + RIFT_W / RIFT_TALL_H) / 2;
/** Each state is a loop of this many frames, the whole scene each, stacked in a column. */
const FRAMES = 12;
/** Seconds a frame shows: the loop is 1.8 seconds, as on the design canvas. */
const FRAME_S = 0.15;

const SHEETS: Record<RiftScene, string> = { dormant, filling, ready, warping };
const TALL_SHEETS: Record<RiftScene, string> = { dormant: tallDormant, filling: tallFilling, ready: tallReady, warping: tallWarping };
const images = new Map<string, HTMLImageElement>();

function img(src: string): HTMLImageElement | null {
  let im = images.get(src);
  if (!im) {
    im = new Image();
    im.src = src;
    images.set(src, im);
  }
  return im.complete && im.naturalWidth > 0 ? im : null;
}

/** Start loading every state's sheet, so a change of state never shows an empty frame. */
export function preloadRift(tall = false): void {
  for (const src of Object.values(tall ? TALL_SHEETS : SHEETS)) img(src);
}

/** What the canvas shows, so a frame is drawn only when it changes (12 a loop, not 60 a second). */
export interface RiftCanvasState {
  shown: string;
}

/**
 * Paint the scene for `seconds` into its loop, if the frame it shows has
 * changed since `drawn`. With reduced motion the first frame stands still.
 */
export function paintRift(ctx: CanvasRenderingContext2D, scene: RiftScene, seconds: number, drawn: RiftCanvasState, tall = false): void {
  const i = reducedMotion() ? 0 : Math.floor(seconds / FRAME_S) % FRAMES;
  const key = `${scene}:${i}:${tall}`;
  const h = tall ? RIFT_TALL_H : RIFT_H;
  if (drawn.shown === key) return;
  const im = img((tall ? TALL_SHEETS : SHEETS)[scene]);
  if (!im) return;
  drawn.shown = key;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, RIFT_W, h);
  ctx.drawImage(im, 0, h * i, RIFT_W, h, 0, 0, RIFT_W, h);
}

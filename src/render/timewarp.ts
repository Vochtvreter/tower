/**
 * The Timewarp scene: the black hole, the hourglass on its aetherial altar,
 * in the rift's four states, painted by scripts/rift-art/timewarp.py into
 * src/ui/timewarp/ and stepped here on one small canvas, frame by frame.
 */

import dormant from '../ui/timewarp/dormant.webp';
import filling from '../ui/timewarp/filling.webp';
import ready from '../ui/timewarp/ready.webp';
import warping from '../ui/timewarp/warping.webp';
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
/** Each state is a loop of this many frames, the whole scene each, stacked in a column. */
const FRAMES = 12;
/** Seconds a frame shows: the loop is 1.8 seconds, as on the design canvas. */
const FRAME_S = 0.15;

const SHEETS: Record<RiftScene, string> = { dormant, filling, ready, warping };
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
export function preloadRift(): void {
  for (const src of Object.values(SHEETS)) img(src);
}

/** What the canvas shows, so a frame is drawn only when it changes (12 a loop, not 60 a second). */
export interface RiftCanvasState {
  shown: string;
}

/**
 * Paint the scene for `seconds` into its loop, if the frame it shows has
 * changed since `drawn`. With reduced motion the first frame stands still.
 */
export function paintRift(ctx: CanvasRenderingContext2D, scene: RiftScene, seconds: number, drawn: RiftCanvasState): void {
  const i = reducedMotion() ? 0 : Math.floor(seconds / FRAME_S) % FRAMES;
  const key = `${scene}:${i}`;
  if (drawn.shown === key) return;
  const im = img(SHEETS[scene]);
  if (!im) return;
  drawn.shown = key;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, RIFT_W, RIFT_H);
  ctx.drawImage(im, 0, RIFT_H * i, RIFT_W, RIFT_H, 0, 0, RIFT_W, RIFT_H);
}

/**
 * One animation-frame loop for everything drawn on canvases. Canvas figures
 * are not redrawn by Preact: a component registers a painter while it is on
 * the page, and the loop calls every painter once a frame. The loop only runs
 * while something is registered.
 */
import { drawGate } from '../frameRate';

type Painter = (now: number) => void;

const painters = new Set<Painter>();
/** Painters that have thrown, so each error is reported once rather than every frame. */
const failed = new WeakSet<Painter>();
let running = false;

function frame(now: number) {
  if (painters.size === 0) {
    running = false;
    return;
  }
  // The next frame is asked for first, and each painter is on its own: one that
  // throws leaves its canvas as it was, and every other canvas keeps moving.
  requestAnimationFrame(frame);
  // At the setting's rate (60 a second, or 30 with light motion), in step with the game loop (frameRate.ts).
  if (!drawGate.drawsAt(now)) return;
  for (const paint of painters) {
    try {
      paint(now);
    } catch (e) {
      if (!failed.has(paint)) {
        failed.add(paint);
        console.error(e);
      }
    }
  }
}

/** Paint every frame until the returned function is called. */
export function addPainter(paint: Painter): () => void {
  painters.add(paint);
  if (!running) {
    running = true;
    requestAnimationFrame(frame);
  }
  return () => {
    painters.delete(paint);
  };
}

let reduced: MediaQueryList | null = null;

/** The player asked for less motion: idle loops stand still, as in the CSS. */
export function reducedMotion(): boolean {
  if (!reduced && typeof matchMedia === 'function') reduced = matchMedia('(prefers-reduced-motion: reduce)');
  return !!reduced?.matches;
}

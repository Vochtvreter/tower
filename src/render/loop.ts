/**
 * One animation-frame loop for everything drawn on canvases. Canvas figures
 * are not redrawn by Preact: a component registers a painter while it is on
 * the page, and the loop calls every painter once a frame. The loop only runs
 * while something is registered.
 */
type Painter = (now: number) => void;

const painters = new Set<Painter>();
let running = false;

function frame(now: number) {
  if (painters.size === 0) {
    running = false;
    return;
  }
  for (const paint of painters) paint(now);
  requestAnimationFrame(frame);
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

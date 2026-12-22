/**
 * What is painted once and kept (sprites, letters, the Pentagram's stones), when the browser loses its graphics: a
 * driver reset or a graphics process started again hands every canvas back blank. All of it is let go then and painted
 * afresh as it is next drawn; kept, every figure in the room stayed invisible until the page was loaded again.
 */

const caches: (() => void)[] = [];

/** A cache of painted canvases: `forget` lets go of everything in it. */
export function whenGraphicsLost(forget: () => void) {
  caches.push(forget);
}

/** The browser has its graphics back. Every canvas says so in its own time, and what was painted from another goes with it. */
export function graphicsBack() {
  for (const forget of caches) forget();
}

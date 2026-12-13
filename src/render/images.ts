/** Painted images (PNG sheets) for the small pixel canvases: loaded once by address and handed out when ready. */

const images = new Map<string, HTMLImageElement>();

/** The image at `src` once it has loaded, null until then; the first ask starts the load. */
export function img(src: string): HTMLImageElement | null {
  let im = images.get(src);
  if (!im) {
    im = new Image();
    im.src = src;
    images.set(src, im);
  }
  return im.complete && im.naturalWidth > 0 ? im : null;
}

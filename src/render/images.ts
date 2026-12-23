/** Painted images (PNG sheets) for the small pixel canvases: loaded once by address and handed out when ready. */
import { actorSheetUrl } from '../ui/actorSheetRegistry';

const images = new Map<string, HTMLImageElement>();
/** After this long, ms, an image that could not be loaded is asked for again: its painter asks in every frame. */
const ASK_AGAIN_MS = 3000;

/** The image at `src` once it has loaded, null until then; the first ask starts the load. */
export function img(src: string): HTMLImageElement | null {
  src = actorSheetUrl(src);
  let im = images.get(src);
  if (!im) {
    im = new Image();
    // One that did not come (no connection for a moment) is asked for again a little later: its scene stood empty for as long as the page was open.
    im.onerror = () => setTimeout(() => images.delete(src), ASK_AGAIN_MS);
    im.src = src;
    images.set(src, im);
  }
  return im.complete && im.naturalWidth > 0 ? im : null;
}

import { drawFoe } from './figure';
import type { FoeLook } from './figure';

/**
 * Everything one canvas draws for a scene: figures, each with where its box
 * sits in the scene. The canvas covers the whole scene, so a hundred figures
 * cost the browser one layer and one image, not a hundred.
 */
export interface SceneFigure {
  look: FoeLook;
  /** Top-left of the figure's box in the scene, design pixels. */
  x: number;
  y: number;
  /** Drawn back to front by depth: a dying enemy (0) behind the live one (1). */
  depth: number;
}

export class Scene {
  figures = new Set<SceneFigure>();
  /** Set when a figure arrives or leaves, so the canvas knows to repaint even if nothing moves. */
  dirty = true;

  add(f: SceneFigure): () => void {
    this.figures.add(f);
    this.dirty = true;
    return () => {
      this.figures.delete(f);
      this.dirty = true;
    };
  }

  /**
   * Paint every figure. `g` must map one unit to one design pixel of the
   * scene with the origin at its top-left; `px` is device pixels per unit.
   */
  paint(g: CanvasRenderingContext2D, now: number, px: number, still: boolean) {
    const order = [...this.figures].sort((a, b) => a.depth - b.depth);
    for (const f of order) {
      g.save();
      g.translate(f.x, f.y);
      drawFoe(g, f.look, now, px, still);
      g.restore();
    }
    this.dirty = false;
  }
}

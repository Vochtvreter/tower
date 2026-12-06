/** The room's scene: the enemies one canvas draws, each with where its box sits. */

import { drawFoe } from './figure';
import type { FoeLook } from './figure';
import { eliteEmbers, eliteRoar, foeStatusFx } from './effects';
import { drawFx } from './fx';

const NO_TINT = { o: 1, b: 1, glow: 0, gray: 0 };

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
  paint(g: CanvasRenderingContext2D, now: number, px: number, still: boolean, alpha = 1) {
    const base = { ...NO_TINT, o: alpha };
    const order = [...this.figures].sort((a, b) => a.depth - b.depth);
    for (const f of order) {
      const l = f.look;
      const alive = l.dyingAt === null;
      const t = (now - l.enterAt) / 1000;
      g.save();
      g.translate(f.x, f.y);
      // an elite sheds embers behind it, and roars as it arrives
      if (alive && l.elite && !still) drawFx(g, eliteEmbers(l.size), t, 1, px, base, 'plain');
      drawFoe(g, l, now, px, still, alpha);
      if (alive && l.elite) drawFx(g, eliteRoar(l.size), t, 1, px, base, 'plain');
      if (alive) {
        // what is being done to it, in its own space: the box scaled by 2/3 (.enemy-fx)
        const fxs = foeStatusFx(l.status, l.type, l.size * 1.5, still);
        if (fxs.length) {
          g.save();
          g.scale(2 / 3, 2 / 3);
          for (const n of fxs) drawFx(g, n, n.clip && l.frozenAt !== null && n === fxs[0] && l.status.frozen ? (now - l.frozenAt) / 1000 : t, l.speed, (px * 2) / 3, base, 'plain');
          g.restore();
        }
      }
      g.restore();
    }
    this.dirty = false;
  }
}

/** The room's scene: the enemies one canvas draws, each with where its box sits. */

import { drawFoe } from './figure';
import type { FoeLook } from './figure';
import { eliteEmbers, eliteRoar, foeStatusFx } from './effects';
import { drawFx } from './fx';

const NO_TINT = { o: 1, b: 1, glow: 0, gray: 0 };
/** How long a dying enemy takes to fade once the climber walks on, ms. */
const DYING_FADE_MS = 200;
/**
 * The canvas draws the room many times a second: not for this long, ms, and the tab was in the background (JUMP_S in
 * FxLayer is the same rule on the climb's clock).
 */
const AWAY_MS = 500;
/** Longer ago than any entrance lasts, ms: when one that was in the room already is said to have come in. */
export const STOOD_MS = 60_000;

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
  /** Drawn back to front by depth: a dying enemy (0) behind the live one (1), and a pack's members each behind the one before it. */
  depth: number;
}

export class Scene {
  figures = new Set<SceneFigure>();
  /** Set when a figure arrives or leaves, so the canvas knows to repaint even if nothing moves. */
  dirty = true;
  /**
   * When the climber set off walking (performance.now() ms), or null: a dying enemy fades out over DYING_FADE_MS
   * from then, so the climber does not walk through it (playtest round 3: a skeleton drawn inside the climber).
   */
  walkFrom: number | null = null;
  /** The figures that left since the last frame was painted, the newest first (`stoodAt`); a few at most, as nothing is painted out of view. */
  private left: SceneFigure[] = [];
  /** When the canvas last drew the room (performance.now() ms); -Infinity while a window, the map or another screen is up. */
  drawnAt = -Infinity;
  /** The climber came into this room out of sight and stands in its fight: said by its plate (HeroSpot), followed by its figure (FxLayer). */
  heroStood = false;

  /** The room comes into view only now: who fights in it came in unseen, and makes no entrance in the middle of it. */
  wasAway(now: number): boolean {
    return now - this.drawnAt > AWAY_MS;
  }

  add(f: SceneFigure): () => void {
    this.figures.add(f);
    this.dirty = true;
    return () => {
      this.figures.delete(f);
      this.left = [f, ...this.left].slice(0, 4);
      this.dirty = true;
    };
  }

  /**
   * What the enemy that has just fallen looked like where it stood: the page draws its death as a new figure, and may
   * have taken the old one off already. So one that lay on its back goes out lying there, with the custard on its face.
   * Null for one that no frame showed alive (felled as it arrived, with a warp running): it falls from its feet, and not
   * as the last of its kind did.
   */
  stoodAt(type: string, depth: number): FoeLook | null {
    return [...this.left, ...this.figures].find((f) => f.depth === depth && f.look.type === type && f.look.dyingAt === null)?.look ?? null;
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
      // a dying enemy the climber walks past fades out
      const fade = !alive && this.walkFrom !== null ? Math.max(0, 1 - (now - this.walkFrom) / DYING_FADE_MS) : 1;
      if (fade <= 0) continue;
      g.save();
      g.translate(f.x, f.y);
      // an elite sheds embers behind it, and roars as it arrives
      if (alive && l.elite && !still) drawFx(g, eliteEmbers(l.size), t, 1, px, base, 'plain');
      drawFoe(g, l, now, px, still, alpha * fade);
      if (alive && l.elite) drawFx(g, eliteRoar(l.size), t, 1, px, base, 'plain');
      // its stars and frost wait for it to land, as its plate does
      if (alive && (!l.rig.enter || t >= l.rig.enter.dur + l.rig.enter.delay)) {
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
    this.left = [];
  }
}

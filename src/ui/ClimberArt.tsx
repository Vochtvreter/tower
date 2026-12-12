/**
 * The Upgrades window's big climber in what it wears (`wornOf`), each piece in its own moon tier's cast and the
 * whole figure in the rim of its highest (`figureLayers`, `moonRimFilter`), as the room and the panel draw it.
 */

import type { ClassId, Piece } from '../game/types';
import { PIECES } from '../game/types';
import { castCss } from './moonCast';
import { FIGURE_H, FIGURE_W, LAST_LOOK, figureLayers, moonRimFilter } from './gearArt';

interface Props {
  classId: ClassId;
  worn: Record<Piece, number>;
  /** Screen pixels to an art pixel. */
  k: number;
  label?: string;
  class?: string;
  /** Draws this piece alone, brightened: the flash when it was just upgraded. */
  flash?: Piece;
}

export function ClimberArt({ classId, worn, k, label, class: cls = '', flash }: Props) {
  const top = Math.max(...PIECES.map((p) => worn[p] - Math.min(LAST_LOOK, worn[p])));
  const layers = figureLayers(classId, worn, k, flash);
  const flashCast = flash ? castCss(worn[flash] - Math.min(LAST_LOOK, worn[flash])) : '';
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : 'true'}
      class={`climber-art ${cls}`}
      style={{ width: `${FIGURE_W * k}px`, height: `${FIGURE_H * k}px`, ...(!flash && top > 0 ? { filter: moonRimFilter(top) } : {}) }}
    >
      {layers.map((style, i) => (
        <i key={i} class="upg-idle" style={flash ? { ...style, filter: `${flashCast} brightness(2.6) saturate(.5)`.trim() } : style} />
      ))}
    </span>
  );
}

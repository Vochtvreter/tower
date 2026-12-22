/** `css()`: inline style objects with `px` added to numbers (Preact 11 does not). */

import type { CSSProperties } from 'preact';

const UNITLESS = new Set(['opacity', 'zIndex', 'flex', 'flexGrow', 'flexShrink', 'fontWeight', 'lineHeight', 'order']);

/**
 * Build an inline style object, turning bare numbers into pixel lengths.
 * (Preact 11 no longer appends "px" to numeric style values on its own.)
 */
export function css(style: Record<string, string | number | undefined>): CSSProperties {
  const out: Record<string, string | number> = {};
  for (const key in style) {
    const value = style[key];
    if (value === undefined) continue;
    out[key] = typeof value === 'number' && !UNITLESS.has(key) ? `${value}px` : value;
  }
  return out as CSSProperties;
}

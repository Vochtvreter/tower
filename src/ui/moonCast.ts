/**
 * The Blood Moon's gear tiers as a cast of a piece's colours (Moonlit to Moonsworn), written once and used two
 * ways: as a CSS filter on the Upgrades window's painted pieces, and baked into the climber's pixel art (the room,
 * the panel's portrait, the scenes), so a piece looks the same wherever it shows.
 */

/** One step of a cast, as the CSS filter function of the same name takes it (hue-rotate in degrees). */
export type CastOp = readonly ['sepia' | 'saturate' | 'hue-rotate' | 'brightness' | 'contrast', number];

/**
 * Each moon tier's cast, Moonlit first (Blood Moon round 2, R4): cold silver, deep crimson, sea-teal, gold and
 * white-hot.
 */
export const MOON_CASTS: readonly (readonly CastOp[])[] = [
  [['saturate', 0.55], ['hue-rotate', -12], ['brightness', 1.08]],
  [['sepia', 0.45], ['hue-rotate', -38], ['saturate', 1.9], ['brightness', 0.85]],
  [['sepia', 0.3], ['hue-rotate', 140], ['saturate', 1.2]],
  [['sepia', 0.65], ['saturate', 1.8], ['hue-rotate', -8], ['brightness', 1.08]],
  [['brightness', 1.2], ['contrast', 1.15], ['saturate', 0.8]],
];

/** A moon tier's cast (1 to 5) as a CSS filter; '' for none. */
export function castCss(n: number): string {
  const ops = MOON_CASTS[Math.min(n, MOON_CASTS.length) - 1];
  return ops ? ops.map(([f, v]) => `${f}(${f === 'hue-rotate' ? `${v}deg` : v})`).join(' ') : '';
}

type Rgb = [number, number, number];

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const times = (m: number[], [r, g, b]: Rgb): Rgb => [clamp(m[0] * r + m[1] * g + m[2] * b), clamp(m[3] * r + m[4] * g + m[5] * b), clamp(m[6] * r + m[7] * g + m[8] * b)];

/** One filter step on a colour (0 to 1 a channel), by the matrices of the Filter Effects spec, as the browser does it. */
function step(rgb: Rgb, [f, v]: CastOp): Rgb {
  switch (f) {
    case 'sepia': {
      const a = 1 - Math.min(1, v);
      return times([0.393 + 0.607 * a, 0.769 - 0.769 * a, 0.189 - 0.189 * a, 0.349 - 0.349 * a, 0.686 + 0.314 * a, 0.168 - 0.168 * a, 0.272 - 0.272 * a, 0.534 - 0.534 * a, 0.131 + 0.869 * a], rgb);
    }
    case 'saturate':
      return times([0.213 + 0.787 * v, 0.715 - 0.715 * v, 0.072 - 0.072 * v, 0.213 - 0.213 * v, 0.715 + 0.285 * v, 0.072 - 0.072 * v, 0.213 - 0.213 * v, 0.715 - 0.715 * v, 0.072 + 0.928 * v], rgb);
    case 'hue-rotate': {
      const c = Math.cos((v * Math.PI) / 180);
      const s = Math.sin((v * Math.PI) / 180);
      return times(
        [
          0.213 + c * 0.787 - s * 0.213,
          0.715 - c * 0.715 - s * 0.715,
          0.072 - c * 0.072 + s * 0.928,
          0.213 - c * 0.213 + s * 0.143,
          0.715 + c * 0.285 + s * 0.14,
          0.072 - c * 0.072 - s * 0.283,
          0.213 - c * 0.213 - s * 0.787,
          0.715 - c * 0.715 + s * 0.715,
          0.072 + c * 0.928 + s * 0.072,
        ],
        rgb,
      );
    }
    case 'brightness':
      return rgb.map((x) => clamp(x * v)) as Rgb;
    case 'contrast':
      return rgb.map((x) => clamp((x - 0.5) * v + 0.5)) as Rgb;
  }
}

const hex2 = (x: number) => Math.round(x * 255).toString(16).padStart(2, '0');

/** A colour (`#rgb`, `#rrggbb` or `#rrggbbaa`) in a moon tier's cast; anything else, or tier 0, comes back as it was. */
export function castColour(colour: string, n: number): string {
  const ops = MOON_CASTS[Math.min(n, MOON_CASTS.length) - 1];
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(colour);
  if (!ops || !m) return colour;
  const h = m[1].length === 3 ? [...m[1]].map((d) => d + d).join('') : m[1];
  const rgb = ops.reduce(step, [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as Rgb);
  return `#${rgb.map(hex2).join('')}${h.slice(6)}`;
}

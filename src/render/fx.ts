/**
 * Effects as small trees of boxes, written the way the CSS effects were: the node
 * shape (`FxNode`) and drawing a tree on a canvas.
 */

import { playAll, poseAt, still } from './anim';
import type { Clip, Key, Pose } from './anim';
import { toned } from './bitmaps';
import type { Tone } from './bitmaps';
import { apply, drawPart } from './figure';
import type { Tint } from './figure';
import { graphicsBack, whenGraphicsLost } from './kept';

/**
 * Effects drawn on a canvas: slashes, bolts, rings, sparks, numbers. An
 * effect is a small tree of boxes, written the way the CSS effects were
 * written: each node is an absolutely positioned box in its parent's
 * coordinates (design pixels), turns about its own transform-origin, may
 * have a clip (see anim.ts) and paints one thing. Translations in an
 * effect's clips are design pixels, not fractions.
 *
 *   .k-bash .ring { left: -70px; top: -70px; width: 140px; height: 140px; border: 8px solid #dbe4f0;
 *                   animation: kRing .42s ease-out .2s both; }
 *
 * becomes
 *
 *   { box: [-70, -70, 140, 140], paint: { ring: 8, color: '#dbe4f0' }, clip: kRing (delay .2, both) }
 */

/** A CSS linear-gradient: its angle in degrees (90 is left to right, 0 bottom to top) and its stops (0..1). */
export interface Grad {
  angle: number;
  stops: [number, string][];
}

export type Paint =
  /** A sprite filling the box; `ink` stands in for its `currentColor`. */
  | { sprite: string; ink?: string }
  /** A filled box: a colour or gradient, with an inner border, an outer outline, a highlight band along the top and left, and an outer glow. */
  | { fill: string | Grad; inset?: [number, string]; sides?: [number, string]; outline?: [number, string]; shade?: [number, string]; shadow?: [number, string] }
  /** A square border (CSS `border`), or only its top and right sides (a chevron). */
  | { ring: number; color: string; chevron?: boolean }
  /** The box in `color`, and copies of it at offsets (CSS box-shadow copies). */
  | { squares: [number, number, string][] }
  /** Text from the box's top-left (the box's width and height come from the text); `align` 0.5 centres it on the box's left, 1 ends it there. */
  | { text: string; font: string; color: string; shadow?: [number, number, string]; align?: number; halo?: string };

export interface FxNode {
  /** left, top, width, height in the parent's box. Zero-sized boxes are anchors. */
  box?: [number, number, number, number];
  /** transform-origin as a fraction of the box; the centre unless given. */
  origin?: [number, number];
  /** The animation, or several (the last that shows wins). */
  clip?: Clip | Clip[];
  /** Its own transform, opacity or filter when no clip shows (a static CSS rule). */
  rest?: Key;
  paint?: Paint;
  /** A drop-shadow glow on everything inside: colour and radius. */
  glow?: [string, number];
  /** Recolours everything inside (see bitmaps.ts). */
  tone?: Tone;
  kids?: FxNode[];
}

/** One effect playing: its tree and when it started. */
export interface FxRun {
  node: FxNode;
  at: number;
  /** Game speed when it started: moves at the game speed play faster. */
  speed: number;
  /** Seconds it lasts at speed 1, after which nothing in it shows. */
  life: number;
}

const restPoses = new WeakMap<Key, Pose>();
function restPose(k: Key): Pose {
  let p = restPoses.get(k);
  if (!p) {
    p = poseAt(still(k), 0);
    restPoses.set(k, p);
  }
  return p;
}

function gradient(g: CanvasRenderingContext2D, grad: Grad, w: number, h: number, tone: Tone): CanvasGradient {
  // CSS: the gradient line runs through the centre at the angle, long enough to reach the corners.
  const a = (grad.angle * Math.PI) / 180;
  const dx = Math.sin(a);
  const dy = -Math.cos(a);
  const len = Math.abs(w * dx) + Math.abs(h * dy);
  const out = g.createLinearGradient(w / 2 - (dx * len) / 2, h / 2 - (dy * len) / 2, w / 2 + (dx * len) / 2, h / 2 + (dy * len) / 2);
  for (const [at, color] of grad.stops) out.addColorStop(at, toned(color, tone));
  return out;
}

const textWidths = new Map<string, Map<string, number>>();
/** Each text paint's measured width, so a number that floats for a second is measured once, not every frame. */
let paintWidths = new WeakMap<object, number>();

/**
 * Text is stamped from cached glyph images: each character in each style and
 * sharpness is painted once (shadow included), so a stream of new numbers
 * creates no new images. The pixel font has no kerning, so glyphs placed by
 * their own widths line up as the whole string would.
 */
interface Glyph {
  img: HTMLCanvasElement;
  /** Advance width, design pixels. */
  w: number;
}
type TextPaint = Extract<Paint, { text: string }>;
/** The glyphs of each text style (font, colours, tone and sharpness), by character. */
const glyphs = new Map<string, Map<string, Glyph>>();
let glyphCount = 0;
/** A canvas off the page to measure text on: setting a font on one that is in the page has the browser work out the page's styles first. */
let measurer: CanvasRenderingContext2D | null = null;
const measured = (text: string, font: string) => {
  measurer ??= document.createElement('canvas').getContext('2d')!;
  measurer.font = font;
  return measurer.measureText(text).width;
};
/** Each text paint's style as a key, worked out once per paint rather than once per character per frame. */
const styleKeys = new WeakMap<TextPaint, string>();

/** Let every glyph go, its image emptied first (see the cache in bitmaps.ts). */
function dropGlyphs() {
  for (const set of glyphs.values()) for (const old of set.values()) old.img.width = old.img.height = 0;
  glyphs.clear();
  glyphCount = 0;
}
whenGraphicsLost(dropGlyphs);

/**
 * Paint and measure all text afresh: the page's fonts have come in. On a slow connection the first numbers float
 * before that, and their glyphs, painted in the browser's own font, would stand among the right ones from then on.
 */
export function forgetText() {
  dropGlyphs();
  textWidths.clear();
  paintWidths = new WeakMap();
}

/** The glyphs of a text paint's style at a tone and sharpness. */
function glyphsOf(paint: TextPaint, scale: number, tone: Tone): Map<string, Glyph> {
  // A few hundred glyphs cover every number in every style; past that, start again.
  if (glyphCount > 400) dropGlyphs();
  let style = styleKeys.get(paint);
  if (style === undefined) styleKeys.set(paint, (style = `${paint.font}|${paint.color}|${paint.shadow?.join(',')}`));
  const key = `${style}|${tone}|${scale}`;
  let set = glyphs.get(key);
  if (!set) glyphs.set(key, (set = new Map()));
  return set;
}

/** Design pixels of ink round every glyph, and the eight ways it is stamped. */
const INK = 1;
const INK_AROUND: [number, number][] = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

/** A character in a style (from glyphsOf), painted the first time it is asked for. */
function glyph(set: Map<string, Glyph>, ch: string, paint: TextPaint, h: number, scale: number, tone: Tone): Glyph {
  let gl = set.get(ch);
  if (!gl) {
    const w = measured(ch, paint.font);
    const [sx, sy] = paint.shadow ? [paint.shadow[0], paint.shadow[1]] : [0, 0];
    const img = document.createElement('canvas');
    img.width = Math.max(1, Math.ceil((w + sx + 2 + 2 * INK) * scale));
    img.height = Math.ceil((h + sy + 4 + 2 * INK) * scale);
    const c = img.getContext('2d')!;
    c.scale(scale, scale);
    c.translate(INK, INK);
    c.font = paint.font;
    c.textBaseline = 'top';
    // an ink line all round, under the drop shadow, so a number reads on any wall, torch or frieze
    c.fillStyle = toned(paint.shadow?.[2] ?? '#0b0a14', tone);
    for (const [dx, dy] of INK_AROUND) c.fillText(ch, dx * INK, dy * INK);
    if (paint.shadow) {
      c.fillStyle = toned(paint.shadow[2], tone);
      c.fillText(ch, sx, sy);
    }
    c.fillStyle = toned(paint.color, tone);
    c.fillText(ch, 0, 0);
    img.oncontextrestored = graphicsBack;
    gl = { img, w };
    set.set(ch, gl);
    glyphCount++;
  }
  return gl;
}

/** The opacity under which nothing is drawn. */
const UNSEEN = 0.003;

function paintBox(g: CanvasRenderingContext2D, paint: Paint, w: number, h: number, px: number, tint: Tint, tone: Tone) {
  g.globalAlpha = Math.min(1, tint.o);
  const glowing = tint.glow > 0.1 && !!tint.glowColor;
  const glowOn = () => {
    if (!glowing) return;
    // a drop-shadow: twice the radius as shadowBlur (see drawPart); a box-shadow below uses its radius as it is
    const t = g.getTransform();
    g.shadowColor = toned(tint.glowColor!, tone);
    g.shadowBlur = 2 * tint.glow * Math.hypot(t.a, t.b);
  };
  const lit = glowing || ('fill' in paint && !!paint.shadow);
  const glowOff = () => {
    if (!lit) return;
    g.shadowColor = 'transparent';
    g.shadowBlur = 0;
  };
  if ('sprite' in paint) {
    drawPart(g, paint.sprite, w, px, tint, tone, null, paint.ink);
  } else if ('fill' in paint) {
    if (paint.outline) {
      const [ow, oc] = paint.outline;
      g.fillStyle = toned(oc, tone);
      g.fillRect(-ow, -ow, w + 2 * ow, h + 2 * ow);
    }
    if (paint.shadow) {
      const t = g.getTransform();
      g.shadowColor = toned(paint.shadow[1], tone);
      g.shadowBlur = paint.shadow[0] * Math.hypot(t.a, t.b);
    } else glowOn();
    g.fillStyle = typeof paint.fill === 'string' ? toned(paint.fill, tone) : gradient(g, paint.fill, w, h, tone);
    g.fillRect(0, 0, w, h);
    glowOff();
    if (paint.shade) {
      const [s, c] = paint.shade;
      g.fillStyle = toned(c, tone);
      g.fillRect(0, 0, w, s);
      g.fillRect(0, s, s, h - s);
    }
    if (paint.inset) {
      const [s, c] = paint.inset;
      g.strokeStyle = toned(c, tone);
      g.lineWidth = s;
      g.strokeRect(s / 2, s / 2, w - s, h - s);
    }
    if (paint.sides) {
      const [s, c] = paint.sides;
      g.fillStyle = toned(c, tone);
      g.fillRect(0, 0, s, h);
      g.fillRect(w - s, 0, s, h);
    }
  } else if ('ring' in paint) {
    glowOn();
    g.fillStyle = toned(paint.color, tone);
    const b = paint.ring;
    g.fillRect(0, 0, w, b);
    g.fillRect(w - b, b, b, h - b);
    if (!paint.chevron) {
      g.fillRect(0, h - b, w - b, b);
      g.fillRect(0, b, b, h - 2 * b);
    }
    glowOff();
  } else if ('squares' in paint) {
    glowOn();
    for (const [dx, dy, c] of paint.squares) {
      g.fillStyle = toned(c, tone);
      g.fillRect(dx, dy, w, h);
    }
    glowOff();
  } else {
    // Setting a canvas font and drawing text are slow: text is stamped from cached glyphs instead.
    const scale = Math.ceil(px * 1.4 * 2) / 2;
    // A soft dark backing, one rectangle, so a gold number reads over a torch's flame (playtest round 3).
    if (paint.halo) {
      g.fillStyle = paint.halo;
      g.fillRect(-3, -2, w + 6, h + 5);
    }
    let x = 0;
    const set = glyphsOf(paint, scale, tone);
    for (const ch of paint.text) {
      const gl = glyph(set, ch, paint, h, scale, tone);
      g.drawImage(gl.img, x - INK, -INK, gl.img.width / scale, gl.img.height / scale);
      x += gl.w;
    }
  }
  g.globalAlpha = 1;
}

/** The width of a line of text in a font, measured once. */
function textWidth(text: string, font: string): number {
  // Keyed by font, then text: no string is built per call (playtest round 3's profile).
  let byText = textWidths.get(font);
  if (!byText) textWidths.set(font, (byText = new Map()));
  let w = byText.get(text);
  if (w === undefined) {
    // Every number that ever floated would stay here otherwise; past a few hundred, start again.
    if (byText.size > 500) byText.clear();
    w = measured(text, font);
    byText.set(text, w);
  }
  return w;
}

/**
 * Draw an effect tree `t` seconds after it started. The context's origin is
 * the parent box's top-left and one unit is one design pixel. `last` is a box
 * with nothing drawn after it in its parent's place: it leaves the context
 * moved, for the parent's own restore to put back (a save costs as much as a
 * drawn image).
 */
export function drawFx(g: CanvasRenderingContext2D, n: FxNode, t: number, speed: number, px: number, tint: Tint, tone: Tone, last = false) {
  const pose = n.clip ? playAll(n.clip, t, speed) : null;
  const p = pose ?? (n.rest ? restPose(n.rest) : null);
  // Not to be seen (yet, or any more), and nothing inside it either: opacity only ever goes down a tree.
  if (tint.o * (p ? p.o : 1) <= UNSEEN) return;
  let [l, top, w, h] = n.box ?? [0, 0, 0, 0];
  if (n.paint && 'text' in n.paint) {
    let tw = paintWidths.get(n.paint);
    if (tw === undefined) {
      tw = textWidth(n.paint.text, n.paint.font);
      paintWidths.set(n.paint, tw);
    }
    w = tw;
    h = parseFloat(n.paint.font.split(' ')[1]) || 16;
    if (n.paint.align) l -= w * n.paint.align;
  }
  const tn: Tint = { ...tint };
  if (n.glow) {
    tn.glowColor = n.glow[0];
    tn.glow = n.glow[1];
  }
  const toneHere = n.tone ?? tone;
  if (!last) g.save();
  if (l !== 0 || top !== 0) g.translate(l, top);
  const [ox, oy] = n.origin ?? [0.5, 0.5];
  apply(g, p, [ox * w, oy * h], 1, tn);
  if (n.paint) paintBox(g, n.paint, w, h, px, tn, toneHere);
  const kids = n.kids;
  if (kids) for (let i = 0; i < kids.length; i++) drawFx(g, kids[i], t, speed, px, tn, toneHere, i === kids.length - 1);
  if (!last) g.restore();
}

/** Seconds until everything in a tree has finished at speed 1 (loops do not count: something else must end them). */
export function lifeOf(n: FxNode): number {
  let life = 0;
  const clips = n.clip ? (Array.isArray(n.clip) ? n.clip : [n.clip]) : [];
  for (const c of clips) if (!c.loop) life = Math.max(life, c.delay + c.dur);
  for (const k of n.kids ?? []) life = Math.max(life, lifeOf(k));
  return life;
}

/** Start an effect now. */
export function startFx(node: FxNode, now: number, speed: number): FxRun {
  return { node, at: now, speed, life: lifeOf(node) };
}

/** Draw a playing effect; false once it is over and can be dropped. */
export function playFx(g: CanvasRenderingContext2D, f: FxRun, now: number, px: number): boolean {
  const t = (now - f.at) / 1000;
  if (t * f.speed > f.life + 0.05) return false;
  drawFx(g, f.node, t, f.speed, px, { o: 1, b: 1, glow: 0, gray: 0 }, 'plain');
  return true;
}

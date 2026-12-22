/**
 * The face-off before an attempt on the final boss (docs/specs/final-boss.md,
 * F6 to F10, level B): the Needle's summit under the pale moon, the climber
 * walking in as it looks now, the glass cracking, the Unsealed rising, and the
 * split frame with both close up (one over the other on a phone held upright); on
 * the Blood Summit the Reborn's own version: the red moon sends its light down into
 * the ring of shards and the thing rises inside it; and the scene after a first win on the same
 * summit (F22): the thing's power pours into the moon, the moon turns red and
 * the pulse throws the climber off, and the scene follows the fall down the
 * Needle's flank into black (the owner's design page); and the act's ending, after the Blood
 * Needle's first clear (blood-moon.md, B22): the red drains from the moon.
 * Painted on one small canvas in whole art pixels, a frame only when what it
 * shows has changed.
 */

import { artBox, bitmap } from './bitmaps';
import { graphicsBack, whenGraphicsLost } from './kept';

/** The art's own size, as the meditation terrace and the Timewarp: four design pixels to an art pixel at 1420x800. */
export const FACE_W = 355;
export const FACE_H = 200;

/** When each beat starts, in seconds: the story line, the walk in, the climber's card, the cracks and the rise, the name, the split frame. */
export const FACE_BEATS = { line: 0, walk: 2.4, card: 3.6, rise: 5, name: 7.2, vs: 9 } as const;
export type FaceBeat = keyof typeof FACE_BEATS;
const ORDER = Object.keys(FACE_BEATS) as FaceBeat[];

/** The beat that plays at `seconds` into the face-off. */
export function beatAt(seconds: number): FaceBeat {
  let beat: FaceBeat = 'line';
  for (const b of ORDER) if (seconds >= FACE_BEATS[b]) beat = b;
  return beat;
}

/** The scene moves this many times a second: pixel art, stepped. */
const STEP = 12;
/** The summit's floor: the row the figures stand on, and where the glass starts. */
const FLOOR = 158;
/** Where the climber stops and where the boss rises, by the middle of each figure. */
const HERO_X = 96;
const BOSS_X = 250;
const MOON = { x: 250, y: 62, r: 36 };

/** A small repeatable dice for the stars and streaks, so the summit is the same every time. */
function dice(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function disk(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string) {
  g.fillStyle = fill;
  for (let y = -r; y <= r; y++) {
    const half = Math.floor(Math.sqrt(r * r - y * y));
    g.fillRect(cx - half, cy + y, half * 2 + 1, 1);
  }
}

let backdrop: HTMLCanvasElement | null = null;

/** The summit at night, painted once: the sky in bands, far stars, the pale moon, the four other towers far below, the floor of black glass. */
function summit(): HTMLCanvasElement {
  if (backdrop) return backdrop;
  const c = document.createElement('canvas');
  c.width = FACE_W;
  c.height = FACE_H;
  c.oncontextrestored = graphicsBack;
  const g = c.getContext('2d')!;
  const rnd = dice(26);
  const sky = ['#06040e', '#0a0716', '#0f0b1d', '#151027', '#1c1533', '#241b42'];
  sky.forEach((fill, i) => {
    g.fillStyle = fill;
    g.fillRect(0, Math.round((i * FLOOR) / sky.length), FACE_W, Math.ceil(FLOOR / sky.length) + 1);
  });
  // Bands meet in a broken line, so the sky does not read as stripes.
  sky.slice(1).forEach((fill, i) => {
    g.fillStyle = fill;
    const y = Math.round(((i + 1) * FLOOR) / sky.length);
    for (let x = 0; x < FACE_W; x += 2) if (rnd() < 0.5) g.fillRect(x, y - 1, 2, 1);
  });
  for (let i = 0; i < 70; i++) {
    g.fillStyle = rnd() < 0.2 ? '#f6f0ff' : rnd() < 0.5 ? '#8a76d0' : '#45377a';
    g.fillRect(Math.floor(rnd() * FACE_W), Math.floor(rnd() * (FLOOR - 30)), 1, 1);
  }
  disk(g, MOON.x, MOON.y, MOON.r + 6, '#1c1533');
  disk(g, MOON.x, MOON.y, MOON.r + 3, '#2c2250');
  disk(g, MOON.x, MOON.y, MOON.r, '#cfcbee');
  disk(g, MOON.x - 3, MOON.y - 3, MOON.r - 5, '#e8e4ff');
  for (const [x, y, r] of [[-14, -10, 6], [10, 6, 8], [-6, 16, 4], [16, -16, 3], [-22, 8, 3]]) disk(g, MOON.x + x, MOON.y + y, r, '#b3add8');
  // The towers already climbed, far below and far off.
  g.fillStyle = '#0a0716';
  for (const [x, w, h] of [[22, 9, 26], [58, 7, 18], [150, 8, 22], [318, 10, 30]]) {
    g.fillRect(x, FLOOR - h, w, h);
    g.fillRect(x + 2, FLOOR - h - 3, w - 4, 3);
  }
  g.fillRect(0, FLOOR - 6, FACE_W, 6);
  // The summit: black glass, a pale edge, the moon lying in it.
  g.fillStyle = '#0f0b1d';
  g.fillRect(0, FLOOR, FACE_W, FACE_H - FLOOR);
  g.fillStyle = '#6352a8';
  g.fillRect(0, FLOOR, FACE_W, 1);
  g.fillStyle = '#2c2250';
  g.fillRect(0, FLOOR + 1, FACE_W, 1);
  for (let i = 0; i < 46; i++) {
    const y = FLOOR + 3 + Math.floor(rnd() * (FACE_H - FLOOR - 4));
    const near = Math.abs(i % 2 ? rnd() * FACE_W - MOON.x : (rnd() - 0.5) * 50);
    g.fillStyle = near < 30 ? '#8a76d0' : '#2c2250';
    g.fillRect(Math.floor(i % 2 ? rnd() * FACE_W : MOON.x - 25 + rnd() * 50), y, 3 + Math.floor(rnd() * 9), 1);
  }
  backdrop = c;
  return c;
}

/** The cracks, from where the boss rises outward: each a run of short strokes, drawn as far as `share` (0 to 1) has spread. */
const CRACKS: [number, number][][] = [
  [[0, 0], [-9, 3], [-15, 2], [-26, 7], [-38, 6], [-52, 12]],
  [[0, 0], [8, 4], [19, 3], [27, 9], [44, 8], [58, 15]],
  [[0, 0], [-3, 8], [-10, 14], [-8, 24], [-16, 34]],
  [[0, 0], [5, 9], [3, 18], [11, 27], [9, 38]],
  [[0, 0], [-18, 1], [-33, -1], [-47, 2]],
  [[0, 0], [16, 1], [30, -1], [49, 1]],
];

function cracks(g: CanvasRenderingContext2D, share: number, glow: boolean) {
  for (const line of CRACKS) {
    const upto = share * (line.length - 1);
    for (let i = 0; i < line.length - 1 && i < upto; i++) {
      const [x0, y0] = line[i];
      const [x1, y1] = line[i + 1];
      const part = Math.min(1, upto - i);
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
      for (let s = 0; s <= steps * part; s++) {
        const x = Math.round(BOSS_X + x0 + ((x1 - x0) * s) / steps);
        const y = Math.round(FLOOR + 2 + Math.max(0, y0 + ((y1 - y0) * s) / steps));
        if (y >= FACE_H) continue;
        g.fillStyle = glow ? (i === 0 ? '#ffd0b0' : '#d8343f') : '#06040e';
        g.fillRect(x, y, 1, 1);
      }
    }
  }
}

/** What the canvas shows, so a frame is drawn only when it changes. */
export interface FaceCanvasState {
  shown: string;
}

/** Who stands in the scene: the climber's whole-figure art (`climberLook`) and the boss's. */
export interface FaceCast {
  climber: string;
  boss: string;
  /** The Blood Summit's face-off (the Unsealed Reborn): the red moon from the start, the ring of shards, the light coming down. */
  blood?: boolean;
}

let bloodBackdrop: HTMLCanvasElement | null = null;
whenGraphicsLost(() => (backdrop = bloodBackdrop = null));

/** The Blood Needle's summit, painted once: the summit under the red moon, the sky stained with it, the old cracks where the Eclipse fell. */
function bloodSummit(): HTMLCanvasElement {
  if (bloodBackdrop) return bloodBackdrop;
  const c = document.createElement('canvas');
  c.width = FACE_W;
  c.height = FACE_H;
  c.oncontextrestored = graphicsBack;
  const g = c.getContext('2d')!;
  g.drawImage(summit(), 0, 0);
  g.globalAlpha = 0.3;
  g.fillStyle = '#8a2432';
  g.fillRect(0, 0, FACE_W, FLOOR);
  g.globalAlpha = 1;
  disk(g, MOON.x, MOON.y, MOON.r + 6, '#3a1c2a');
  disk(g, MOON.x, MOON.y, MOON.r + 3, '#5a1020');
  disk(g, MOON.x, MOON.y, MOON.r, '#b3262f');
  disk(g, MOON.x - 3, MOON.y - 3, MOON.r - 5, '#d8434a');
  for (const [x, y, r] of [[-14, -10, 6], [10, 6, 8], [-6, 16, 4], [16, -16, 3], [-22, 8, 3]]) disk(g, MOON.x + x, MOON.y + y, r, '#8a2432');
  cracks(g, 1, false);
  bloodBackdrop = c;
  return c;
}

/**
 * The Reborn's coming (the Blood Summit's face-off, under the figure): the ring of shards hanging over the old
 * cracks, the moon's light coming down into it as the glass breaks, the shards flaring while the thing takes shape.
 */
function bloodRise(g: CanvasRenderingContext2D, t: number) {
  const B = FACE_BEATS;
  // The column of light from the moon down to the glass, at its widest while the thing comes up.
  const down = Math.max(0, Math.min(1, (t - B.rise) / 0.8));
  if (down > 0 && t < B.name) {
    const reach = Math.round(MOON.y + (FLOOR - MOON.y) * down);
    const wide = t > B.name - 0.6 ? 3 : 7;
    g.globalAlpha = 0.8;
    g.fillStyle = '#d8343f';
    g.fillRect(BOSS_X - wide, MOON.y, wide * 2, reach - MOON.y);
    g.fillStyle = '#ffd0b0';
    g.fillRect(BOSS_X - Math.ceil(wide / 2), MOON.y, Math.ceil(wide / 2) * 2, reach - MOON.y);
    g.globalAlpha = 1;
  }
  // The shards: hanging and turning slowly, then flaring and shaking as the light reaches them.
  const flare = t >= B.rise + 0.6;
  SHARDS.forEach(([dx, y0], i) => {
    const sway = Math.round(Math.sin(t * 2 + i) * 1.5);
    const shake = flare && t < B.name ? (Math.floor(t * STEP + i) % 2 ? 1 : -1) : 0;
    shard(g, BOSS_X + dx + shake, y0 + sway, flare ? '#ffd0b0' : '#ff8a96', '#d8343f');
  });
}

function playing(g: CanvasRenderingContext2D, cast: FaceCast, t: number) {
  g.drawImage(cast.blood ? bloodSummit() : summit(), 0, 0);
  const B = FACE_BEATS;
  // The moon reddens as the thing comes up under it; on the Blood Summit it is red already and its light comes down.
  const red = cast.blood ? 0 : Math.max(0, Math.min(1, (t - B.rise) / (B.name - B.rise)));
  if (cast.blood) bloodRise(g, t);
  if (red > 0) {
    g.globalAlpha = Math.round(red * 6) / 10;
    disk(g, MOON.x, MOON.y, MOON.r, '#d8343f');
    g.globalAlpha = 1;
  }
  const spread = Math.max(0, Math.min(1, (t - B.rise) / 1));
  if (spread > 0) cracks(g, spread, cast.blood || t > B.rise + 0.6);

  // The boss comes up through the glass: nothing of it shows under the floor's line.
  const up = Math.max(0, Math.min(1, (t - B.rise - 0.9) / 1.2));
  if (up > 0) {
    const im = bitmap(cast.boss, 1);
    const hover = up === 1 ? Math.round(Math.sin(t * 2) * 1.5) : 0;
    const top = FLOOR - 4 - im.height * up + hover;
    g.save();
    g.beginPath();
    g.rect(0, 0, FACE_W, FLOOR);
    g.clip();
    g.drawImage(im, BOSS_X - im.width / 2, Math.round(top));
    g.restore();
  }

  // The climber walks in from the left and stops, a step's bob while it moves.
  if (t >= B.walk) {
    const im = bitmap(cast.climber, 1);
    const walked = Math.min(1, (t - B.walk) / (B.card - B.walk));
    const x = Math.round(-im.width + (HERO_X - im.width / 2 + im.width) * walked);
    const bob = walked < 1 && Math.floor(t * 6) % 2 ? 1 : 0;
    // It starts back as the glass breaks.
    const back = t > B.rise && t < B.rise + 0.5 ? -2 : t >= B.rise + 0.5 ? -4 : 0;
    g.drawImage(im, x + back, FLOOR - im.height - bob);
  }

  // The flash as it breaks free.
  const flash = t - (B.name - 0.25);
  if (flash > 0 && flash < 0.5) {
    g.globalAlpha = flash < 0.15 ? 1 : Math.round((1 - (flash - 0.15) / 0.35) * 5) / 5;
    g.fillStyle = '#fff0e0';
    g.fillRect(0, 0, FACE_W, FACE_H);
    g.globalAlpha = 1;
  }

  // Letterbox.
  g.fillStyle = '#000000';
  g.fillRect(0, 0, FACE_W, 16);
  g.fillRect(0, FACE_H - 16, FACE_W, 16);
}

/** The split frame: the climber and the boss close up, each on its own side of a slash, in the `wide` middle art pixels the window shows (a tablet on its side cuts the frame's sides). */
function versus(g: CanvasRenderingContext2D, cast: FaceCast, t: number, wide: number) {
  const lean = 26;
  const mid = FACE_W / 2;
  const half = Math.min(FACE_W, wide) / 2;
  g.fillStyle = '#10163a';
  g.fillRect(0, 0, FACE_W, FACE_H);
  g.fillStyle = '#2a0a14';
  g.beginPath();
  g.moveTo(mid + lean, 0);
  g.lineTo(FACE_W, 0);
  g.lineTo(FACE_W, FACE_H);
  g.lineTo(mid - lean, FACE_H);
  g.closePath();
  g.fill();
  // Streaks behind each, running the way they face.
  const rnd = dice(7);
  for (let i = 0; i < 40; i++) {
    const y = Math.floor(rnd() * FACE_H);
    const left = i % 2 === 0;
    const edge = mid + lean - (y / FACE_H) * lean * 2;
    const len = 12 + Math.floor(rnd() * 40);
    const x = left ? Math.floor(rnd() * (edge - len - 6)) : Math.floor(edge + 6 + rnd() * (FACE_W - edge - len - 6));
    g.fillStyle = left ? '#1c2a66' : '#5a1020';
    g.fillRect(x, y, len, 1);
  }
  // The slash between them.
  for (let y = 0; y < FACE_H; y++) {
    const x = Math.round(mid + lean - (y / FACE_H) * lean * 2);
    g.fillStyle = '#06040e';
    g.fillRect(x - 3, y, 7, 1);
    g.fillStyle = '#fff0e0';
    g.fillRect(x - 1, y, 3, 1);
  }
  const breath = Math.round(Math.sin(t * 2));
  const hero = bitmap(cast.climber, 3);
  g.drawImage(hero, Math.round(mid - half / 2 - hero.width / 2 - 8), Math.round(FACE_H / 2 - hero.height / 2 + 6 - breath));
  // A half too narrow for the boss at its full size shows it a size smaller, whole.
  const big = Math.min(half < 150 ? 2 : 3, closeUp(cast.boss));
  const boss = bitmap(cast.boss, big);
  g.drawImage(boss, Math.round(mid + half / 2 - boss.width / 2 + (big < 3 ? 2 : 8)), Math.round(FACE_H / 2 - boss.height / 2 + 4 + breath));
}

/** The tallest a boss stands in the split frame, in art pixels: the frame is 200 tall and the figure must not be cut. */
const CLOSE_MAX = 160;

/** How many art pixels to one of the boss's grid in the split frame: three for the Unsealed (48 grid), two for the Reborn (64 grid). */
function closeUp(name: string, most = CLOSE_MAX): number {
  return Math.max(1, Math.min(3, Math.floor(most / artBox(name).h)));
}

/** The tallest a boss stands in the upright split frame: two to a grid for both bosses. */
const TALL_MAX = 132;

/** The split frame on a phone held upright: `FACE_H` wide and `FACE_W` tall, the climber over the slash and the boss under it. */
function versusTall(g: CanvasRenderingContext2D, cast: FaceCast, t: number) {
  const W = FACE_H;
  const H = FACE_W;
  const lean = 16;
  const mid = 150;
  g.fillStyle = '#10163a';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#2a0a14';
  g.beginPath();
  g.moveTo(0, mid + lean);
  g.lineTo(W, mid - lean);
  g.lineTo(W, H);
  g.lineTo(0, H);
  g.closePath();
  g.fill();
  const rnd = dice(7);
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(rnd() * W);
    const top = i % 2 === 0;
    const edge = mid + lean - (x / W) * lean * 2;
    const len = 12 + Math.floor(rnd() * 30);
    const y = top ? Math.floor(rnd() * Math.max(1, edge - len - 6)) : Math.floor(edge + 6 + rnd() * (H - edge - len - 6));
    g.fillStyle = top ? '#1c2a66' : '#5a1020';
    g.fillRect(x, y, 1, len);
  }
  for (let x = 0; x < W; x++) {
    const y = Math.round(mid + lean - (x / W) * lean * 2);
    g.fillStyle = '#06040e';
    g.fillRect(x, y - 3, 1, 7);
    g.fillStyle = '#fff0e0';
    g.fillRect(x, y - 1, 1, 3);
  }
  const breath = Math.round(Math.sin(t * 2));
  // Smaller than side by side: the names stand over the climber and the buttons under the boss.
  const hero = bitmap(cast.climber, 2);
  g.drawImage(hero, Math.round(W * 0.34 - hero.width / 2), 66 - breath);
  const boss = bitmap(cast.boss, closeUp(cast.boss, TALL_MAX));
  g.drawImage(boss, Math.round(W * 0.5 - boss.width / 2), mid + 10 + breath);
}

/**
 * Paint the face-off `seconds` in: the scene while it plays, the split frame
 * once `vs` is set (reached, or skipped to; `tall`: the upright one, on a
 * canvas `FACE_H` wide and `FACE_W` tall; `wide`: how many art pixels across
 * the window shows). Does nothing when the frame it would show is the one
 * already there.
 */
export function paintFaceoff(ctx: CanvasRenderingContext2D, cast: FaceCast, seconds: number, vs: boolean, drawn: FaceCanvasState, tall = false, wide = FACE_W): void {
  const key = `${vs ? (tall ? 'tall' : `vs${wide}`) : 'play'}:${cast.climber}:${cast.boss}:${Math.floor(seconds * STEP)}`;
  if (drawn.shown === key) return;
  drawn.shown = key;
  ctx.imageSmoothingEnabled = false;
  const t = Math.floor(seconds * STEP) / STEP;
  if (vs && tall) versusTall(ctx, cast, t);
  else if (vs) versus(ctx, cast, t, wide);
  else playing(ctx, cast, t);
}

/** When the scene after a win cuts from the summit to the fall: the pulse has thrown the climber out of the frame. */
const FALL_AT = 4.6;
/** The fall, in seconds from `FALL_AT`: when it starts to fade and when all is black. */
const FALL_FADE = [1.7, 2.5] as const;
/** How long the scene after a win plays before it rests on its last frame, in seconds. */
export const MOON_END = FALL_AT + 2.7;

/** How far the camera has dropped `s` seconds into the fall, in art pixels: it follows the climber, faster all the way. */
const dropAt = (s: number) => 120 * s + 110 * s * s;
/** The Needle's flank in the fall's world, `wy` under its summit: its left edge, the glass running on past the frame. */
const flankAt = (wy: number) => 216 - wy * 0.05;
/** Where the summit's top stands in the frame before the camera drops. */
const FALL_TOP = 118;

/** Shards of black glass hanging in the air beside the Needle: place, size, and how fast each passes the camera (over 1 is in front). */
const FALL_SHARDS: [number, number, number, number][] = (() => {
  const r = dice(21);
  return Array.from({ length: 44 }, () => {
    const near = r() < 0.3;
    return [Math.floor(r() * 210), 40 + Math.floor(r() * 700), near ? 8 + Math.floor(r() * 6) : 3 + Math.floor(r() * 5), near ? 1.35 : 0.55 + r() * 0.3] as [number, number, number, number];
  });
})();
/** Veins of red crystal in the flank's glass: how far in, how far down, how long. */
const FALL_VEINS: [number, number, number][] = (() => {
  const r = dice(5);
  return Array.from({ length: 70 }, () => [r(), 14 + Math.floor(r() * 900), 3 + Math.floor(r() * 5)] as [number, number, number]);
})();
const FALL_STARS: [number, number, number][] = (() => {
  const r = dice(7);
  return Array.from({ length: 80 }, () => [Math.floor(r() * FACE_W), Math.floor(r() * 260) - 20, r()] as [number, number, number]);
})();
const FALL_SKY = ['#080204', '#120306', '#1c050a', '#28070e', '#360a12', '#460e18'];

/**
 * The fall (the owner's design page, "The fall" and "Black, mid-fall"), `s` seconds after the cut: the camera
 * follows the climber tumbling down the Needle's flank under the red moon, past its hanging shards toward the
 * clouds, and it fades to black before the climber lands.
 */
function falling(g: CanvasRenderingContext2D, cast: FaceCast, s: number) {
  const cam = dropAt(s);
  const deep = Math.min(1, cam / 700);
  // The red sky in bands, sliding up and darker the further down.
  for (let y = 16; y < FACE_H - 16; y += 2) {
    const f = Math.min(5, Math.floor(Math.min(1, (y + cam * 0.25) / 200) * 5.99));
    g.fillStyle = FALL_SKY[f];
    g.fillRect(0, y, FACE_W, 2);
  }
  if (deep > 0) {
    g.globalAlpha = Math.round(deep * 3) / 10;
    g.fillStyle = '#000000';
    g.fillRect(0, 0, FACE_W, FACE_H);
    g.globalAlpha = 1;
  }
  for (const [x, y, k] of FALL_STARS) {
    const sy = Math.round(y - cam * 0.3);
    if (sy < 16 || sy >= FACE_H - 16) continue;
    g.fillStyle = k > 0.5 ? '#ff6a6a' : '#6a1a24';
    g.fillRect(x, sy, 1, 1);
  }
  // The red moon over the summit, left behind above.
  const my = Math.round(34 - cam * 0.45);
  if (my > -MOON.r - 8) {
    disk(g, 292, my, MOON.r + 6, '#3a1c2a');
    disk(g, 292, my, MOON.r + 3, '#5a1020');
    disk(g, 292, my, MOON.r, '#b3262f');
    disk(g, 289, my - 3, MOON.r - 5, '#d8434a');
    for (const [x, y, r] of [[-14, -10, 6], [10, 6, 8], [-6, 16, 4], [16, -16, 3], [-22, 8, 3]]) disk(g, 292 + x, my + y, r, '#8a2432');
  }
  const shard = (x: number, y: number, size: number, body: string, tip: string) => {
    g.fillStyle = body;
    for (let i = 0; i < size; i++) {
      const half = Math.floor((size - i) / 2);
      g.fillRect(x - half, y + i, half * 2 + 1, 1);
    }
    g.fillStyle = tip;
    g.fillRect(x, y, 1, 1);
  };
  for (const [x, y, size, pace] of FALL_SHARDS) {
    if (pace > 1) continue;
    const sy = Math.round(y - cam * pace);
    if (sy > 4 && sy < FACE_H) shard(x, sy, size, '#2c0c18', '#ff3446');
  }
  // The Needle: black glass with a lit edge, facets and veins, running down out of sight.
  for (let sy = 16; sy < FACE_H - 16; sy++) {
    const wy = sy - FALL_TOP + cam;
    if (wy < 0) continue;
    const l = Math.round(flankAt(wy));
    g.fillStyle = '#12060a';
    g.fillRect(l, sy, FACE_W - l, 1);
    // A lit face along the edge, a darker one past the first facet line.
    g.fillStyle = '#2a0a14';
    g.fillRect(l, sy, 30 + Math.floor(wy * 0.04), 1);
    g.fillStyle = '#5a1422';
    g.fillRect(l, sy, 3, 1);
    g.fillStyle = '#ff4050';
    g.fillRect(l, sy, 1, 1);
    g.fillStyle = '#3a0c18';
    g.fillRect(l + 30 + Math.floor(wy * 0.04), sy, 1, 1);
    g.fillRect(l + 84 - Math.floor(wy * 0.03), sy, 1, 1);
    if ((Math.floor(wy) >> 4) & 1) g.fillRect(l + 12, sy, 1, 1);
    if (Math.floor(wy) % 37 === 0) g.fillRect(l + 3, sy, 27 + Math.floor(wy * 0.04), 1);
  }
  const top = Math.round(FALL_TOP - cam);
  if (top >= 16) {
    g.fillStyle = '#ff4050';
    g.fillRect(flankAt(0), top, FACE_W, 1);
    g.fillStyle = '#3a0c18';
    g.fillRect(flankAt(0) + 2, top + 1, FACE_W, 1);
  }
  for (const [f, wy, size] of FALL_VEINS) {
    const sy = Math.round(FALL_TOP + wy - cam);
    if (sy < 18 || sy >= FACE_H - 16) continue;
    const x = Math.round(flankAt(wy) + 5 + f * 110);
    g.fillStyle = '#ff3446';
    for (let i = 0; i < size; i++) g.fillRect(x + i, sy - i, 1, 1);
    g.fillStyle = '#ffb0a0';
    g.fillRect(x, sy, 1, 1);
  }
  // The climber, tumbling: turned in eighths so its pixels stay whole pixels.
  const im = bitmap(cast.climber, 1);
  // Kept near the middle and by the flank: an upright phone shows only the middle of the scene.
  const hx = Math.round(180 - 30 * (1 - Math.exp(-s * 1.4)));
  const hy = Math.round(78 + 10 * s);
  g.save();
  g.translate(hx, hy);
  g.rotate((-Math.floor(s * 8) * Math.PI) / 4);
  g.drawImage(im, -Math.round(im.width / 2), -Math.round(im.height / 2));
  g.restore();
  // Wind rushing up past the climber.
  if (s > 0.3) {
    const r = dice(31);
    g.globalAlpha = 0.3;
    g.fillStyle = '#ff8a7a';
    for (let i = 0; i < 18; i++) {
      const x = Math.floor(r() * 215);
      const y = ((((r() * 300 - s * 520) % 200) + 200) % 200) - 20;
      g.fillRect(x, Math.round(y), 1, 6 + Math.floor(r() * 10));
    }
    g.globalAlpha = 1;
  }
  for (const [x, y, size, pace] of FALL_SHARDS) {
    if (pace <= 1) continue;
    const sy = Math.round(y + 60 - cam * pace);
    if (sy > 4 && sy < FACE_H) shard(x, sy, size, '#0c0407', '#ff3446');
  }
  // The cloud floor, coming up to meet the fall.
  // Far below, so it rises slowly, and it has not reached the climber when all is black.
  const cloud = FACE_H - 12 - Math.max(0, cam - 330) * 0.1;
  if (cloud < FACE_H) {
    for (let x = 0; x < FACE_W; x += 2) {
      const y = Math.max(16, Math.round(cloud + Math.sin(x * 0.09 + s) * 3 + ((x * 7) % 5)));
      g.fillStyle = '#5a1a24';
      g.fillRect(x, y, 2, 2);
      g.fillStyle = '#2a080e';
      g.fillRect(x, y + 2, 2, FACE_H - y);
    }
  }
  const fade = Math.max(0, Math.min(1, (s - FALL_FADE[0]) / (FALL_FADE[1] - FALL_FADE[0])));
  if (fade > 0) {
    g.globalAlpha = Math.round(fade * 8) / 8;
    g.fillStyle = '#000000';
    g.fillRect(0, 0, FACE_W, FACE_H);
    g.globalAlpha = 1;
  }
  g.fillStyle = '#000000';
  g.fillRect(0, 0, FACE_W, 16);
  g.fillRect(0, FACE_H - 16, FACE_W, 16);
}

/**
 * The scene after a first win (F22), `seconds` in: the boss comes apart into a column of red light that climbs to
 * the moon, the moon turns red, a pulse rolls out from it and throws the climber off the summit; from `FALL_AT` it
 * follows the fall (`falling`). From `MOON_END` (or with `done`, skipped to) it rests on black: nobody sees where
 * the climber lands.
 */
export function paintMoonrise(ctx: CanvasRenderingContext2D, cast: FaceCast, seconds: number, done: boolean, drawn: FaceCanvasState): void {
  const t = done ? MOON_END : Math.min(MOON_END, Math.floor(seconds * STEP) / STEP);
  const key = `moon:${cast.climber}:${t}`;
  if (drawn.shown === key) return;
  drawn.shown = key;
  const g = ctx;
  g.imageSmoothingEnabled = false;
  if (t >= FALL_AT) return falling(g, cast, t - FALL_AT);
  g.drawImage(summit(), 0, 0);
  const red = Math.max(0, Math.min(1, (t - 1.2) / 1.8));
  // The sky takes the moon's colour.
  if (red > 0) {
    g.globalAlpha = Math.round(red * 3) / 10;
    g.fillStyle = '#8a2432';
    g.fillRect(0, 0, FACE_W, FLOOR);
    g.globalAlpha = 1;
    disk(g, MOON.x, MOON.y, MOON.r + 6, '#3a1c2a');
    disk(g, MOON.x, MOON.y, MOON.r + 3, '#5a1020');
    disk(g, MOON.x, MOON.y, MOON.r, '#cfcbee');
    disk(g, MOON.x - 3, MOON.y - 3, MOON.r - 5, '#e8e4ff');
    g.globalAlpha = Math.round(red * 10) / 10;
    disk(g, MOON.x, MOON.y, MOON.r, '#b3262f');
    disk(g, MOON.x - 3, MOON.y - 3, MOON.r - 5, '#d8434a');
    for (const [x, y, r] of [[-14, -10, 6], [10, 6, 8], [-6, 16, 4], [16, -16, 3], [-22, 8, 3]]) disk(g, MOON.x + x, MOON.y + y, r, '#8a2432');
    g.globalAlpha = 1;
  }
  cracks(g, 1, t < 3.2);
  // The boss shudders, then thins away as its light climbs.
  const gone = Math.max(0, Math.min(1, (t - 1.2) / 1.6));
  if (gone < 1) {
    const im = bitmap(cast.boss, 1);
    const shake = t < 1.2 ? (Math.floor(t * STEP) % 2 ? 1 : -1) : 0;
    const w = Math.max(2, Math.round(im.width * (1 - gone)));
    g.globalAlpha = gone > 0.6 ? 0.6 : 1;
    g.drawImage(im, 0, 0, im.width, im.height, BOSS_X - w / 2 + shake, FLOOR - 4 - im.height - Math.round(gone * 20), w, im.height);
    g.globalAlpha = 1;
  }
  // The column of light from where it stood to the moon.
  if (t > 1.2 && t < 3.4) {
    const rise = Math.min(1, (t - 1.2) / 0.8);
    const top = Math.round(FLOOR - (FLOOR - MOON.y) * rise);
    const wide = t > 3 ? 2 : 6;
    g.fillStyle = '#d8343f';
    g.fillRect(BOSS_X - wide, top, wide * 2, FLOOR - top);
    g.fillStyle = '#ffd0b0';
    g.fillRect(BOSS_X - wide / 2, top, wide, FLOOR - top);
  }
  // The pulse: a ring rolling out from the moon.
  const pulse = t - 3.2;
  if (pulse > 0 && pulse < 1.4) {
    const r = Math.round(MOON.r + pulse * 220);
    g.fillStyle = '#ff9a8a';
    for (let a = 0; a < 360; a += 1) {
      const x = Math.round(MOON.x + r * Math.cos((a * Math.PI) / 180));
      const y = Math.round(MOON.y + r * Math.sin((a * Math.PI) / 180));
      if (x >= 0 && x < FACE_W && y >= 16 && y < FACE_H - 16) g.fillRect(x, y, 2, 2);
    }
  }
  // The climber stands, then is thrown back off the summit as the pulse reaches it.
  const thrown = Math.max(0, t - 3.7);
  const im = bitmap(cast.climber, 1);
  const x = Math.round(HERO_X - im.width / 2 - thrown * thrown * 160);
  const y = Math.round(FLOOR - im.height - Math.sin(Math.min(1, thrown / 1.2) * Math.PI) * 26);
  if (x > -im.width) g.drawImage(im, x, y);
  const flash = t - 3.1;
  if (flash > 0 && flash < 0.4) {
    g.globalAlpha = flash < 0.12 ? 1 : Math.round((1 - (flash - 0.12) / 0.28) * 5) / 5;
    g.fillStyle = '#fff0e0';
    g.fillRect(0, 0, FACE_W, FACE_H);
    g.globalAlpha = 1;
  }
  g.fillStyle = '#000000';
  g.fillRect(0, 0, FACE_W, 16);
  g.fillRect(0, FACE_H - 16, FACE_W, 16);
}

/** How long the act's ending plays before it rests on its last frame, in seconds (blood-moon.md, B22). */
export const WANE_END = 6;

/** Where the climber stands in the ending: under the moon, leaving the left of the frame to the words. */
const WANE_X = 206;

/** The ring of shards that hung at the Blood Needle's tip: where each floats, by its place on the ring and its height. */
const SHARDS: [number, number][] = [[-62, 96], [-44, 80], [-20, 72], [8, 70], [34, 76], [56, 88], [70, 104], [-74, 116], [40, 112], [-8, 102]];

/** A shard of red glass: a small upright diamond. */
function shard(g: CanvasRenderingContext2D, x: number, y: number, fill: string, edge: string) {
  g.fillStyle = edge;
  g.fillRect(x, y - 3, 1, 7);
  g.fillRect(x - 1, y - 1, 3, 3);
  g.fillStyle = fill;
  g.fillRect(x, y - 2, 1, 5);
}

/**
 * The act's ending (B22), `seconds` in: on the Blood Needle's broken tip the climber stands where the Eclipse fell; the
 * red drains out of the moon from the right until only a thin rim is left, the sky darkens back to night, and the ring
 * of red shards that hung at the tip loses its light and falls to the glass. From `WANE_END` (or with `done`) it rests:
 * the pale moon with its red rim, the shards dark on the floor, the climber looking up and breathing (`still`: not).
 */
export function paintMoonwane(ctx: CanvasRenderingContext2D, cast: Pick<FaceCast, 'climber'>, seconds: number, done: boolean, drawn: FaceCanvasState, still = false): void {
  const t = done ? WANE_END : Math.min(WANE_END, Math.floor(seconds * STEP) / STEP);
  // At rest the climber still breathes, a step every two thirds of a second (playtest round 3, Nico: "nearly
  // static"); nothing moves with reduced motion. A frame is painted only when a step changes.
  const beat = t >= WANE_END && !still ? Math.floor(seconds * 1.5) % 2 : 0;
  const key = `wane:${cast.climber}:${t}:${beat}`;
  if (drawn.shown === key) return;
  drawn.shown = key;
  const g = ctx;
  g.imageSmoothingEnabled = false;
  g.drawImage(summit(), 0, 0);
  // How much of the moon's red is left: all of it, draining from 1 s to 4 s, down to a rim that stays.
  const drain = Math.max(0, Math.min(1, (t - 1) / 3));
  // The sky's red goes with it, in a few steps.
  const sky = Math.round((1 - drain) * 3) / 10;
  if (sky > 0) {
    g.globalAlpha = sky;
    g.fillStyle = '#8a2432';
    g.fillRect(0, 0, FACE_W, FLOOR);
    g.globalAlpha = 1;
  }
  // The red on the moon: the part outside a pale disk sliding in from the right, so the red wanes like a phase.
  const r = MOON.r;
  const off = Math.round(2 * r * (1 - drain) + 3 * drain);
  for (let y = -r; y <= r; y++) {
    const half = Math.floor(Math.sqrt(r * r - y * y));
    for (let x = -half; x <= half; x++) {
      const dx = x - off;
      if (dx * dx + y * y <= r * r) continue;
      const lit = x + y < -r * 0.6;
      g.fillStyle = lit ? '#d8434a' : '#b3262f';
      g.fillRect(MOON.x + x, MOON.y + y, 1, 1);
    }
  }
  // The broken glass where the Eclipse fell, its glow going out.
  cracks(g, 1, t < 2.4);
  // The shards: hanging red and turning slowly, then dark and falling to the glass, one after another.
  SHARDS.forEach(([dx, y0], i) => {
    const start = 1.4 + i * 0.16;
    const fall = Math.max(0, t - start);
    const sway = fall > 0 ? 0 : Math.round(Math.sin(t * 2 + i) * 1.5);
    const y = Math.min(FLOOR + 2 + (i % 3), Math.round(y0 + sway + fall * fall * 120));
    const dark = fall > 0.3;
    shard(g, BOSS_X + dx, y, dark ? '#8a76d0' : '#ff8a96', dark ? '#2c2250' : '#d8343f');
  });
  // The climber stands where it won, a breath at a time, and looks up once the moon is pale.
  const im = bitmap(cast.climber, 1);
  const breath = t >= WANE_END ? beat : Math.floor(t * 2) % 2;
  g.drawImage(im, Math.round(WANE_X - im.width / 2), FLOOR - im.height + breath);
  g.fillStyle = '#000000';
  g.fillRect(0, 0, FACE_W, 16);
  g.fillRect(0, FACE_H - 16, FACE_W, 16);
}

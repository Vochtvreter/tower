/**
 * What the Blood Moon's monsters' moves look like (blood-moon.md, B8): the effect each moon move plays when it is made
 * (`moonMoveFx`), and the marks those moves leave on the climber while they last (`heroMoonFx`). Positions are design
 * pixels in the room's authored space (1.5x, see .authored).
 */

import type { FxNode } from './fx';
import { at, fx, HERO_X, HERO_Y, IMPACT, loop, streak, wholeRoom } from './fxKit';
import type { Keys } from './fxKit';
import { ECLIPSE } from '../game/data';

const RED = '#d6304a';
const PALE = '#ff8a96';

/** Where a moon move is drawn from: the monster's box in the authored space, as `foeFx` takes it. */
export interface MoonFxParams {
  /** The monster's type: picks the move. */
  type: string;
  /** Its box's left edge, size and the height of its feet above the room's bottom. */
  left: number;
  size: number;
  feet: number;
  /** A charged blow (Anchor Throw, Stare) landing, rather than the move starting. */
  landed: boolean;
  /** The move's name, written over the monster when it stands behind the one in front (the front one's floats as a word). */
  name?: string;
  /** Which of its moves, for a monster with more than one (the Eclipse's phases, `ECLIPSE`); missing for its own move. */
  move?: string;
}

/** The sigil's moonlight and how long it is held: pale on the red walls, long enough to be seen (Blood Moon round 2, R2: "mostly log lines"). */
const SIGIL = '#ffe1e5';
const SIGIL_S = 1.2;

/** How each monster's move shows, beyond the sigil every move raises. */
type Style = 'call' | 'mend' | 'throw' | 'stone' | 'knit' | 'burst' | 'fall' | 'charge' | 'shards';
const STYLE: Record<string, Style> = {
  slime: 'call',
  warden: 'call',
  matriarch: 'call',
  herald: 'call',
  priest: 'mend',
  wraith: 'throw',
  spider: 'throw',
  serpent: 'throw',
  keeper: 'throw',
  mummy: 'throw',
  glass: 'throw',
  gargoyle: 'stone',
  bones: 'knit',
  jelly: 'burst',
  drowned: 'charge',
  eye: 'charge',
};

/** The colour of what a throw carries to the climber. */
const THROWN: Record<string, [string, string]> = {
  wraith: [RED, '#ffd0d6'],
  spider: ['#cfc8e0', '#ffffff'],
  serpent: ['#8a2a3a', PALE],
  keeper: [RED, '#ffe1e5'],
  mummy: ['#b9a77c', '#f3e6c2'],
  glass: ['#9fb6d8', '#ffffff'],
};

/** A square burst of pixels round a point: `[x, y, colour]` offsets, flying outward and fading. */
const BURST: Keys = [[0, { o: 0, s: 0.3 }], [0.2, { o: 1 }], [1, { o: 0, s: 1.6 }]];

/**
 * The effect a moon move plays as it is made, anchored on the climber's middle like an enemy's attack: a red crescent
 * rising over the monster with a ring breaking out round it, and what the move does (a summoning circle, a mending, a
 * throw at the climber, stone dust, bones knitting, a burst, the red moon falling, a charged blow landing).
 */
export function moonMoveFx(p: MoonFxParams): FxNode {
  // the monster's middle and feet, from the climber's middle (y grows downward)
  const mx = p.left + p.size * 0.5 - HERO_X;
  const my = HERO_Y - (p.feet + p.size * 0.5);
  const feet = HERO_Y - p.feet;
  // the ring breaking out round it, about its size
  const ring = p.size * 0.7;
  const style = styleOf(p);
  const kids: FxNode[] = [];
  if (style !== 'fall' && !p.landed) {
    // the sigil: a crescent rising over its head, and a diamond ring breaking out round it
    kids.push(
      at(mx, my - p.size * 0.1, [{ box: [-28, -28, 56, 56], paint: { sprite: 'crescentPale' }, glow: [RED, 6], clip: fx(SIGIL_S, 'ease-out', [[0, { o: 0, y: 20, s: 0.5 }], [0.18, { o: 1, y: 0, s: 1.1 }], [0.8, { o: 1, y: -16, s: 1 }], [1, { o: 0, y: -30, s: 1 }]]) }]),
      at(mx, my, [{ box: [-ring / 2, -ring / 2, ring, ring], paint: { ring: 5, color: SIGIL }, glow: [RED, 4], clip: fx(0.7, 'ease-out', [[0, { o: 0, rot: 45, s: 0.4 }], [0.2, { o: 0.9 }], [1, { o: 0, rot: 45, s: 1.15 }]]) }]),
    );
    if (p.name)
      kids.push(at(mx, my - p.size * 0.1 - 44, [{ box: [0, 0, 0, 0], paint: { text: p.name, font: '700 18px Silkscreen, ui-monospace, monospace', color: SIGIL, shadow: [2, 2, '#5a0c1c'], align: 0.5, halo: 'rgba(7, 6, 13, .55)' }, clip: fx(SIGIL_S, 'ease-out', [[0, { o: 0, y: 10 }], [0.15, { o: 1, y: 0 }], [0.8, { o: 1, y: -12 }], [1, { o: 0, y: -18 }]]) }]));
  }
  switch (style) {
    case 'call':
      // a summoning circle opening on the floor under it
      kids.push(
        at(mx, feet, [
          // a flat diamond on the floor, opening out
          { box: [0, 0, 0, 0], rest: { sy: 0.3 }, kids: [{ box: [-50, -50, 100, 100], paint: { ring: 4, color: RED }, clip: fx(0.8, 'ease-out', [[0, { o: 0, rot: 45, s: 0.2 }], [0.25, { o: 1, rot: 45, s: 1 }], [0.7, { o: 0.8, rot: 45 }], [1, { o: 0, rot: 45, s: 1.2 }]]) }] },
          { box: [-3, -3, 6, 6], paint: { squares: [[0, 0, PALE], [-40, -6, RED], [36, -10, PALE], [-18, -2, RED], [22, 2, RED]] }, clip: fx(0.9, 'ease-out', [[0, { o: 0, y: 0 }], [0.2, { o: 1 }], [1, { o: 0, y: -60 }]], 0.1) },
        ]),
      );
      break;
    case 'mend':
      // red crosses rising off it
      kids.push(at(mx, my, [-30, 0, 28].map((x, i) => ({ box: [x - 4, -4, 8, 8] as [number, number, number, number], paint: { squares: [[0, 0, '#ffffff'], [-8, 0, PALE], [8, 0, PALE], [0, -8, PALE], [0, 8, PALE]] }, clip: fx(0.9, 'ease-out', [[0, { o: 0, y: 20 }], [0.25, { o: 1 }], [1, { o: 0, y: -50 }]], i * 0.1) }))));
      break;
    case 'throw': {
      // a streak from it to the climber, and a red splash where it lands
      const [a, b] = THROWN[p.type] ?? [RED, PALE];
      kids.push(streakTo(mx, my, a, b, 0.1), hit(a, 0.25, 80));
      break;
    }
    case 'stone':
      // grey dust puffing off as it turns to stone
      kids.push(at(mx, my, [{ box: [-4, -4, 8, 8], paint: { squares: [[0, 0, '#c9c3d6'], [-40, -20, '#8f89a3'], [38, -26, '#c9c3d6'], [-30, 30, '#8f89a3'], [44, 24, '#c9c3d6'], [0, -44, '#8f89a3'], [6, 40, '#c9c3d6']] }, clip: fx(0.6, 'ease-out', BURST) }]));
      break;
    case 'knit':
      // its bones fly back together
      kids.push(at(mx, my, [{ box: [-4, -4, 8, 8], paint: { squares: [[0, 0, '#f3ecd8'], [-60, 30, '#d9cfb4'], [58, 20, '#f3ecd8'], [-36, -46, '#d9cfb4'], [40, -40, '#f3ecd8'], [-10, 56, '#d9cfb4']] }, clip: fx(0.5, 'ease-in', [[0, { o: 0, s: 1.6 }], [0.2, { o: 1 }], [0.9, { o: 1, s: 0.2 }], [1, { o: 0, s: 0.1 }]]) }]));
      break;
    case 'burst':
      // it bursts where it stood, and the sting lands on the climber
      kids.push(at(mx, my, [{ box: [-5, -5, 10, 10], paint: { squares: [[0, 0, PALE], [-50, -30, RED], [44, -40, '#c06bff'], [-56, 22, '#c06bff'], [50, 26, RED], [-10, -58, PALE], [8, 50, RED]] }, clip: fx(0.5, 'ease-out', BURST) }]), hit(RED, 0.15, 70));
      break;
    case 'fall':
      // the red moon drops through the room onto the climber, and the room flashes red
      kids.push(
        { box: wholeRoom(HERO_X, 744 - HERO_Y), paint: { fill: 'rgba(214, 48, 70, 0.35)' }, clip: fx(0.9, 'ease-out', [[0, { o: 0 }], [0.35, { o: 0 }], [0.45, { o: 1 }], [1, { o: 0 }]]) },
        { box: [-60, -60, 120, 120], paint: { sprite: 'crescent' }, glow: [RED, 14], clip: fx(0.45, 'ease-in', [[0, { o: 0, y: -460, rot: -30 }], [0.2, { o: 1 }], [0.95, { o: 1, y: 0, rot: 0 }], [1, { o: 0, y: 0, s: 1.3 }]]) },
        hit(RED, 0.4, 150),
        { box: [-110, 52, 220, 30], paint: { ring: 5, color: RED }, clip: fx(0.6, 'ease-out', [[0, { o: 0, s: 0.2 }], [0.15, { o: 1 }], [1, { o: 0, sx: 1.6, sy: 1.2 }]], 0.42) },
      );
      break;
    case 'shards':
      // the Eclipse withdraws (B21): shards of black glass burst out of it and fly to stand before it, with a pale flash
      kids.push(
        at(mx, my, [
          { box: [-5, -5, 10, 10], paint: { squares: [[0, 0, '#ffffff'], [-70, 10, '#9fb6d8'], [-96, -30, '#cfe0f5'], [-58, 44, '#9fb6d8'], [-20, -60, '#cfe0f5'], [30, -50, '#9fb6d8'], [-120, 24, '#ffffff']] }, clip: fx(0.7, 'ease-out', BURST) },
          { box: [-ring / 2, -ring / 2, ring, ring], paint: { ring: 4, color: '#cfe0f5' }, clip: fx(0.6, 'ease-out', [[0, { o: 0, s: 0.3 }], [0.2, { o: 0.9 }], [1, { o: 0, s: 1.3 }]], 0.1) },
        ]),
      );
      break;
    case 'charge':
      // the charged blow lands: a heavy streak and a wide splash
      if (p.landed) kids.push(streakTo(mx, my, RED, '#ffe1e5', 0, 18), hit(RED, 0.15, 130), hit('#ffe1e5', 0.22, 70));
      break;
  }
  return at(HERO_X, 744 - HERO_Y, kids);
}

/** How a move shows: by its monster, and the Eclipse's by which of its moves it is (B21): its call, the moon falling, or its shards. */
function styleOf(p: MoonFxParams): Style | undefined {
  if (p.type !== 'eclipse') return STYLE[p.type];
  if (p.move === ECLIPSE.shards) return 'shards';
  return p.landed ? 'fall' : 'charge';
}

/** A streak flying from the monster's middle to the climber's. */
function streakTo(mx: number, my: number, a: string, b: string, delay: number, h = 10): FxNode {
  const len = Math.hypot(mx, my);
  const rot = (Math.atan2(-my, -mx) * 180) / Math.PI;
  return at(mx, my, [{ box: [0, -h / 2, len, h], origin: [0, 0.5], paint: { fill: streak(a, b, 0.15) }, clip: fx(0.3, 'ease-out', [[0, { o: 0, rot, sx: 0 }], [0.4, { o: 1, rot, sx: 1 }], [1, { o: 0, rot, sx: 1 }]], delay) }]);
}

/** A splash on the climber's middle. */
function hit(color: string, delay: number, size: number): FxNode {
  return { box: [-size / 2, -size / 2, size, size], paint: { sprite: 'impact', ink: color }, clip: fx(0.4, 'ease-out', IMPACT, delay) };
}

/** What the moon's monsters have left on the climber now: Hex Flame's mark, Web, Coil and the Red Beam. */
export interface HeroMoon {
  hex: boolean;
  web: boolean;
  coil: boolean;
  beam: boolean;
}

const built = new Map<string, FxNode[]>();

/**
 * The marks left on the climber, in its box (144 square, feet at the bottom), as `wardAura` is: a red flame over its
 * head while it is marked, strands of web across it, red coils round it, and a red shaft burning down on it.
 */
export function heroMoonFx(m: HeroMoon, still: boolean): FxNode[] {
  const key = `${m.hex}${m.web}${m.coil}${m.beam}${still}`;
  let out = built.get(key);
  if (!out) {
    out = makeHeroMoonFx(m, still);
    built.set(key, out);
  }
  return out;
}

function makeHeroMoonFx(m: HeroMoon, still: boolean): FxNode[] {
  const out: FxNode[] = [];
  const show = (dur = 0.25) => fx(dur, 'ease-out', [[0, { o: 0 }], [1, { o: 1 }]]);
  if (m.beam) {
    out.push({
      box: [42, -220, 60, 364],
      paint: { fill: { angle: 180, stops: [[0, 'rgba(214, 48, 70, 0)'], [0.4, 'rgba(214, 48, 70, 0.35)'], [1, 'rgba(255, 138, 150, 0.55)']] } },
      clip: still ? show() : [show(), loop(0.5, 'ease-in-out', [[0, { o: 1, sx: 1 }], [1, { o: 0.6, sx: 0.8 }]], { alternate: true, delay: 0.25 })],
    });
  }
  if (m.coil) {
    out.push(
      ...[54, 84, 112].map((y, i) => ({
        box: [22, y - 12, 100, 24] as [number, number, number, number],
        paint: { ring: 5, color: '#e0566a' },
        clip: still ? show() : [show(), loop(0.8, 'ease-in-out', [[0, { sx: 1 }], [1, { sx: 0.9 }]], { alternate: true, delay: i * 0.15 })],
      })),
    );
  }
  if (m.web) {
    out.push({
      box: [72, 80, 0, 0],
      rest: { o: 0.75 },
      clip: show(),
      kids: [-35, -10, 15, 40, 90].map((rot) => ({ box: [-62, -1, 124, 2] as [number, number, number, number], paint: { fill: '#eeeaf6' }, rest: { rot } })),
    });
  }
  if (m.hex) {
    out.push({
      box: [56, -30, 32, 32],
      paint: { sprite: 'hexFlame' },
      glow: [RED, 8],
      clip: still ? show() : [show(), loop(0.6, 'ease-in-out', [[0, { sx: 0.9, sy: 0.85, y: 0 }], [1, { sx: 1.05, sy: 1.1, y: -4 }]], { alternate: true, delay: 0.25 })],
    });
  }
  return out;
}

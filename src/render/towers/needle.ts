/** The Starless Needle's enemy rigs and attack effects. */

import { NONE } from "../anim";
import type { FoeRig } from "../figure";
import type { FxNode, Grad } from "../fx";
import {
  at,
  bit,
  clear,
  fx,
  GOO_BURST,
  HERO_X,
  HERO_Y,
  IMPACT,
  streak,
} from "../fxKit";
import type { FoeFxParams, Keys } from "../fxKit";
import { entrance, FLINCH, held, loop, move } from "../rigKit";

/**
 * How the Starless Needle's monsters move (see foes.ts and rigKit.ts), and
 * what their attacks do to the climber (see foeFx in effects.ts). They are
 * black glass lit from inside by stolen starlight: they float, flare and
 * shatter rather than stomp and crumble.
 */

/** Stolen starlight: the colours the figures glow in (see NEEDLE_PALETTE in ui/towers/needle.ts). */
const VIOLET = "#a65bff";
const DEEP = "#5d2bb0";
const MAGENTA = "#ff5ad9";
const PALE = "#cdb4ff";
const WHITE = "#f6f0ff";
const GLASS = "#45377a";
const OBSIDIAN = "#1c1533";

/* ================================================================== */
/* Glass Shard: black crystals adrift round a violet core; they draw     */
/* in, then spear out                                                    */
/* ================================================================== */
const shard: FoeRig = {
  parts: [
    {
      art: "glassShardsBack",
      pivot: [0.53, 0.56],
      // the far crystals turn slowly about the core
      idle: loop(3.6, [
        [0, { rot: -4, y: 0 }],
        [0.5, { rot: 4, y: -0.02 }],
        [1, { rot: -4, y: 0 }],
      ]),
      // they snap in tight, then flare out
      attack: move(0.42, "ease-out", [
        [0, { s: 0.8 }],
        [0.3, { s: 1.18, x: -0.05 }],
        [1, { s: 1, x: 0 }],
      ]),
      windup: held(0.26, "ease-out", [
        [0, { s: 1 }],
        [1, { s: 0.8 }],
      ]),
      // and drift apart when the core goes out
      die: held(0.7, "ease-in", [
        [0, { x: 0, rot: 0 }],
        [1, { x: 0.22, y: 0.3, rot: 40, s: 0.9 }],
      ]),
    },
    {
      art: "glassCore",
      pivot: [0.5, 0.56],
      glow: { color: VIOLET, radius: 6 },
      // a slow pulse
      idle: loop(1.6, [
        [0, { s: 0.9, b: 1 }],
        [0.5, { s: 1.06, b: 1.35 }],
        [1, { s: 0.9, b: 1 }],
      ]),
      attack: move(0.42, "ease-out", [
        [0, { s: 1.25, b: 2, glow: 12 }],
        [0.3, { s: 0.9, b: 2.4, glow: 16 }],
        [1, { s: 1, b: 1, glow: 6 }],
      ]),
      windup: held(0.26, "ease-out", [
        [0, { s: 1, b: 1, glow: 6 }],
        [1, { s: 1.25, b: 2, glow: 12 }],
      ]),
      die: held(0.7, "ease-in", [
        [0, { s: 1, b: 2.4 }],
        [0.3, { s: 1.3, b: 3 }],
        [1, { s: 0.1, b: 0.6, o: 0 }],
      ]),
    },
    {
      art: "glassShardsFront",
      pivot: [0.45, 0.58],
      // the near crystals turn against the far ones
      idle: loop(3.6, [
        [0, { rot: 5, y: 0 }],
        [0.5, { rot: -3, y: 0.02 }],
        [1, { rot: 5, y: 0 }],
      ]),
      // gathered in, then thrown at the climber like spears
      attack: move(0.42, "ease-out", [
        [0, { x: 0.08, s: 0.84 }],
        [0.3, { x: -0.55, s: 1.12 }],
        [0.5, { x: -0.46, s: 1.06 }],
        [1, { x: 0, s: 1 }],
      ]),
      windup: held(0.26, "ease-out", [
        [0, { x: 0, s: 1 }],
        [1, { x: 0.08, s: 0.84 }],
      ]),
      die: held(0.7, "ease-in", [
        [0, { x: 0, rot: 0 }],
        [1, { x: -0.3, y: 0.36, rot: -50, s: 0.9 }],
      ]),
    },
  ],
  pivot: [0.5, 0.56],
  hurtPivot: [0.5, 0.56],
  // floats
  idle: loop(2.4, [
    [0, { y: 0 }],
    [0.5, { y: -0.06 }],
    [1, { y: 0 }],
  ]),
  // the crystals spin together out of the dark
  enter: entrance(0.7, "ease-out", [
    [0, { y: -0.5, s: 0.3, rot: -120, o: 0 }],
    [0.6, { o: 1, y: 0.03, s: 1.08, rot: 6 }],
    [1, { y: 0, s: 1, rot: 0 }],
  ]),
  // drifts in behind its spears
  attack: move(0.42, "ease-out", [
    [0, { x: 0.05 }],
    [0.3, { x: -0.38 }],
    [1, { x: 0 }],
  ]),
  windup: held(0.26, "ease-out", [
    [0, { x: 0 }],
    [1, { x: 0.05, s: 0.96 }],
  ]),
  // heavily armoured: a hit only rings it
  hurt: move(0.32, "steps", [
    [0, { b: 2.6, x: 0.03 }],
    [0.25, { b: 1.8, x: -0.02 }],
    [0.5, { b: 1.3, x: 0.015 }],
    [0.75, { x: -0.005 }],
    [1, { x: 0 }],
  ]),
  // and chips off splinters
  bits: {
    at: [0.55, 0.5],
    size: [3, 6],
    squares: [
      [0, 0, PALE],
      [10, -12, WHITE],
      [21, 4, GLASS],
      [4, -22, PALE],
      [27, -14, GLASS],
    ],
    clip: held(0.4, "ease-out", [
      [0, { o: 1, x: -6, y: 4, s: 0.5, rot: 0 }],
      [1, { o: 0, x: 18, y: -6, s: 1.3, rot: 40 }],
    ]),
  },
  // the core flares and goes out; the crystals fall away
  die: held(0.7, "ease-in", [
    [0, { b: 3, o: 1 }],
    [0.2, { b: 1.2 }],
    [0.75, { o: 1 }],
    [1, { b: 0.7, y: 0.1, o: 0 }],
  ]),
};

/* ================================================================== */
/* Void Eye: an orb of nothing that looks about, stares, and fires     */
/* ================================================================== */
const eye: FoeRig = {
  parts: [
    {
      art: "eyeTendrils",
      pivot: [0.55, 0.6],
      // writhing
      idle: loop(1.4, [
        [0, { skew: -7, sy: 1 }],
        [0.5, { skew: 7, sy: 1.06 }],
        [1, { skew: -7, sy: 1 }],
      ]),
      attack: move(0.4, "ease-out", [
        [0, { sx: 1.15, sy: 0.88 }],
        [0.25, { sx: 0.9, sy: 1.18, skew: 12 }],
        [1, { s: 1, skew: 0 }],
      ]),
      windup: held(0.3, "ease-out", [
        [0, { s: 1 }],
        [1, { sx: 1.15, sy: 0.88 }],
      ]),
      // shrivel up into the orb
      die: held(0.6, "ease-in", [
        [0, { sy: 1, o: 1 }],
        [1, { sy: 0.2, o: 0 }],
      ]),
    },
    { art: "eyeOrb", pivot: [0.55, 0.42] },
    {
      art: "eyeIris",
      pivot: [0.42, 0.44],
      glow: { color: MAGENTA, radius: 5 },
      // looks about, and blinks
      idle: loop(5, [
        [0, { x: 0, y: 0, sy: 1 }],
        [0.3, { x: 0, y: 0, sy: 1 }],
        [0.36, { x: -0.04, y: 0.02, sy: 1 }],
        [0.55, { x: -0.04, y: 0.02, sy: 1 }],
        [0.6, { x: 0.05, y: -0.03, sy: 1 }],
        [0.74, { x: 0.05, y: -0.03, sy: 1 }],
        [0.76, { x: 0.05, y: -0.03, sy: 0.1 }],
        [0.8, { x: 0, y: 0, sy: 1 }],
        [1, { x: 0, y: 0, sy: 1 }],
      ]),
      // the stare swells, and the beam leaves it
      attack: move(0.4, "ease-out", [
        [0, { x: -0.03, s: 1.15, b: 1.6, glow: 12 }],
        [0.2, { x: -0.05, s: 1.25, b: 2.4, glow: 18 }],
        [1, { x: 0, s: 1, b: 1, glow: 5 }],
      ]),
      windup: held(0.3, "ease-out", [
        [0, { x: 0, s: 1, b: 1, glow: 5 }],
        [1, { x: -0.03, s: 1.15, b: 1.6, glow: 12 }],
      ]),
      // and closes for good
      die: held(0.5, "ease-in", [
        [0, { sy: 1, b: 1.6 }],
        [1, { sy: 0.05, b: 0.5, gray: 1 }],
      ]),
    },
  ],
  pivot: [0.5, 0.45],
  hurtPivot: [0.5, 0.45],
  // hovers, rolling a little
  idle: loop(2.2, [
    [0, { y: 0, rot: -2 }],
    [0.5, { y: -0.08, rot: 2 }],
    [1, { y: 0, rot: -2 }],
  ]),
  // opens out of nothing
  enter: entrance(0.7, "ease-out", [
    [0, { s: 0.1, o: 0, rot: -30 }],
    [0.5, { o: 1, s: 1.12, rot: 4 }],
    [0.75, { s: 0.96 }],
    [1, { s: 1, rot: 0 }],
  ]),
  // the beam kicks it back
  attack: move(0.4, "ease-out", [
    [0, { x: -0.02, y: -0.02 }],
    [0.2, { x: 0.1, rot: 5 }],
    [1, { x: 0, rot: 0 }],
  ]),
  // leans in to stare
  windup: held(0.3, "ease-out", [
    [0, { x: 0 }],
    [1, { x: -0.02, y: -0.02, sx: 1.04, sy: 0.97 }],
  ]),
  // fragile: a hit sends it reeling
  hurt: move(0.4, "ease-out", [
    [0, { b: 2.8, x: 0.08, rot: 12 }],
    [0.35, { x: -0.03, rot: -6 }],
    [0.7, { b: 1.2, x: 0.02, rot: 2 }],
    [1, { x: 0, rot: 0 }],
  ]),
  // falls in on itself
  die: held(0.7, "ease-in", [
    [0, { b: 3, s: 1, o: 1 }],
    [0.3, { b: 1.2, s: 1.06 }],
    [1, { b: 0.4, s: 0.15, rot: 180, o: 0 }],
  ]),
};

/* ================================================================== */
/* Star Herald: an empty suit of armour full of night; a quick lunge   */
/* and a curved blade                                                    */
/* ================================================================== */
const herald: FoeRig = {
  parts: [
    { art: "heraldBody", pivot: [0.55, 0.9] },
    {
      art: "heraldStars",
      pivot: [0.55, 0.5],
      glow: { color: PALE, radius: 3 },
      // the stars inside twinkle
      idle: loop(
        1.3,
        [
          [0, { o: 1 }],
          [0.3, { o: 0.5 }],
          [0.45, { o: 1 }],
          [0.75, { o: 0.7 }],
          [1, { o: 1 }],
        ],
        false,
        "steps",
      ),
      // and flare as it strikes
      attack: move(0.34, "ease-out", [
        [0, { b: 1.8, glow: 6 }],
        [1, { b: 1, glow: 3 }],
      ]),
      windup: held(0.22, "ease-out", [
        [0, { b: 1, glow: 3 }],
        [1, { b: 1.8, glow: 6 }],
      ]),
      // and leave it, rising, when it falls
      die: held(0.6, "ease-out", [
        [0, { o: 1, b: 2, y: 0 }],
        [1, { o: 0, b: 2, y: -0.25, s: 1.3 }],
      ]),
    },
    {
      art: "heraldHead",
      pivot: [0.53, 0.31],
      // stands tall, the helm turning a little
      idle: loop(3, [
        [0, { rot: -2, y: 0 }],
        [0.5, { rot: 2, y: -0.01 }],
        [1, { rot: -2, y: 0 }],
      ]),
      attack: move(0.34, "ease-out", [
        [0, { rot: 6 }],
        [0.3, { rot: -8, x: -0.03 }],
        [1, { rot: 0, x: 0 }],
      ]),
      windup: held(0.22, "ease-out", [
        [0, { rot: 0 }],
        [1, { rot: 6 }],
      ]),
      // the empty helm drops and rolls
      die: held(0.6, "linear", [
        [0, { x: 0, y: 0, rot: 0, ease: "ease-in" }],
        [0.55, { x: -0.1, y: 0.58, rot: -60, ease: "ease-out" }],
        [1, { x: -0.22, y: 0.6, rot: -100 }],
      ]),
    },
    {
      art: "heraldBlade",
      pivot: [0.375, 0.36],
      // the blade sways at guard
      idle: loop(2, [
        [0, { rot: -4 }],
        [0.5, { rot: 3 }],
        [1, { rot: -4 }],
      ]),
      // raised back over the shoulder, then brought down across
      attack: move(0.34, "ease-out", [
        [0, { rot: 50 }],
        [0.28, { rot: -78, x: -0.04 }],
        [0.5, { rot: -66, x: -0.03 }],
        [1, { rot: 0, x: 0 }],
      ]),
      windup: held(0.22, "ease-out", [
        [0, { rot: 0 }],
        [1, { rot: 50 }],
      ]),
      die: held(0.55, "ease-in", [
        [0, { rot: 0 }],
        [1, { x: -0.12, y: 0.42, rot: -100 }],
      ]),
    },
  ],
  pivot: [0.5, 1],
  hurtPivot: [0.5, 0.5],
  // breathes, though nothing is in there
  idle: loop(2.6, [
    [0, { s: 1 }],
    [0.5, { sx: 0.99, sy: 1.015 }],
    [1, { s: 1 }],
  ]),
  // steps out of the night
  enter: entrance(0.6, "ease-out", [
    [0, { o: 0, x: 0.4, skew: -14, sx: 0.6 }],
    [0.5, { o: 1, x: -0.05, skew: 4, sx: 1.05 }],
    [1, { x: 0, skew: 0, s: 1 }],
  ]),
  // a fast lunge
  attack: move(0.34, "ease-out", [
    [0, { x: 0.06, rot: 3 }],
    [0.28, { x: -0.85, rot: -6, sx: 1.06, sy: 0.96 }],
    [0.5, { x: -0.78, rot: -3 }],
    [1, { x: 0, rot: 0, s: 1 }],
  ]),
  // draws back, blade high
  windup: held(0.22, "ease-out", [
    [0, { x: 0 }],
    [1, { x: 0.06, rot: 3 }],
  ]),
  hurt: FLINCH,
  // the night goes out of it and it folds
  die: held(0.7, "ease-in", [
    [0, { b: 3, s: 1, o: 1 }],
    [0.2, { b: 1.2, x: 0.02 }],
    [0.35, { x: -0.02 }],
    [0.8, { o: 1 }],
    [1, { b: 0.8, sx: 1.1, sy: 0.5, o: 0 }],
  ]),
};

/* ================================================================== */
/* The Eclipse: a dead sun with one eye; lances of corona, then hands   */
/* of shadow                                                              */
/* ================================================================== */
const eclipse: FoeRig = {
  parts: [
    {
      art: "eclipseCorona",
      pivot: [0.5, 0.427],
      glow: { color: VIOLET, radius: 5 },
      // the blaze breathes and turns
      idle: loop(2.4, [
        [0, { s: 1, rot: -3 }],
        [0.5, { s: 1.05, rot: 3 }],
        [1, { s: 1, rot: -3 }],
      ]),
      // flares and throws its lances
      attack: move(0.56, "ease-out", [
        [0, { s: 1.12, b: 1.25, glow: 9 }],
        [0.25, { s: 1.3, b: 1.5, glow: 12 }],
        [1, { s: 1, b: 1, glow: 5 }],
      ]),
      windup: held(0.32, "ease-out", [
        [0, { s: 1, b: 1, glow: 5 }],
        [1, { s: 1.12, b: 1.25, glow: 9 }],
      ]),
      // dims while the hands reach
      attackB: move(0.62, "ease-in-out", [
        [0, { s: 0.92, b: 0.75 }],
        [0.5, { s: 0.94, b: 0.8 }],
        [1, { s: 1, b: 1 }],
      ]),
      windupB: held(0.32, "ease-out", [
        [0, { s: 1, b: 1 }],
        [1, { s: 0.92, b: 0.75 }],
      ]),
      // swells once, then collapses inward
      die: held(1.3, "ease-in", [
        [0, { s: 1, b: 1.2 }],
        [0.3, { s: 1.15, b: 1.6 }],
        [1, { s: 0.05, b: 2.4, rot: 90, o: 0 }],
      ]),
    },
    {
      art: "eclipseHandBack",
      pivot: [0.66, 0.6],
      // the fingers flex on the floor
      idle: loop(2.8, [
        [0, { rot: -3, y: 0 }],
        [0.5, { rot: 4, y: -0.01 }],
        [1, { rot: -3, y: 0 }],
      ]),
      attackB: move(0.62, "ease-in-out", [
        [0, { x: 0.05, y: -0.06, rot: 10 }],
        [0.35, { x: -0.5, y: 0.02, rot: -12 }],
        [0.5, { x: -0.47, sx: 0.85, sy: 1.1, rot: -10 }],
        [1, { x: 0, y: 0, rot: 0, s: 1 }],
      ]),
      windupB: held(0.32, "ease-out", [
        [0, { rot: 0 }],
        [1, { x: 0.05, y: -0.06, rot: 10 }],
      ]),
      die: held(1.3, "ease-in", [
        [0, { y: 0, sy: 1 }],
        [0.4, { y: 0, sy: 1 }],
        [1, { y: 0.2, sy: 0.2, o: 0 }],
      ]),
    },
    {
      art: "eclipseDisk",
      pivot: [0.5, 0.427],
      // shudders, the fissures blaze, and it goes
      die: held(1.3, "linear", [
        [0, { x: 0, b: 1 }],
        [0.1, { x: 0.01, b: 1.5 }],
        [0.2, { x: -0.01, b: 3 }],
        [0.3, { x: 0.01, b: 1.5 }],
        [0.4, { x: -0.01, b: 4 }],
        [0.5, { x: 0, b: 2, ease: "ease-in" }],
        [1, { b: 5, s: 0.9, o: 0 }],
      ]),
    },
    {
      art: "eclipseEye",
      pivot: [0.45, 0.43],
      glow: { color: MAGENTA, radius: 5 },
      // watches, and now and then blinks
      idle: loop(6, [
        [0, { x: 0, sy: 1 }],
        [0.4, { x: 0, sy: 1 }],
        [0.46, { x: -0.03, sy: 1 }],
        [0.7, { x: -0.03, sy: 1 }],
        [0.72, { x: -0.03, sy: 0.1 }],
        [0.76, { x: 0, sy: 1 }],
        [1, { x: 0, sy: 1 }],
      ]),
      attack: move(0.56, "ease-out", [
        [0, { s: 1.2, b: 1.4, glow: 10 }],
        [0.25, { s: 1.3, b: 1.7, glow: 14 }],
        [1, { s: 1, b: 1, glow: 5 }],
      ]),
      windup: held(0.32, "ease-out", [
        [0, { s: 1, b: 1, glow: 5 }],
        [1, { s: 1.2, b: 1.4, glow: 10 }],
      ]),
      // narrows as the hands close
      attackB: move(0.62, "ease-in-out", [
        [0, { x: -0.03, sy: 0.45, b: 1.5, glow: 10 }],
        [0.5, { x: -0.03, sy: 0.4, b: 2, glow: 14 }],
        [1, { x: 0, sy: 1, b: 1, glow: 5 }],
      ]),
      windupB: held(0.32, "ease-out", [
        [0, { x: 0, sy: 1, b: 1, glow: 5 }],
        [1, { x: -0.03, sy: 0.45, b: 1.5, glow: 10 }],
      ]),
      die: held(1.3, "ease-in", [
        [0, { sy: 1, b: 2 }],
        [0.45, { sy: 1.25, b: 3, glow: 16 }],
        [1, { sy: 0, o: 0 }],
      ]),
    },
    {
      art: "eclipseHandFront",
      pivot: [0.4, 0.6],
      idle: loop(2.8, [
        [0, { rot: 3, y: 0 }],
        [0.5, { rot: -3, y: -0.01 }],
        [1, { rot: 3, y: 0 }],
      ]),
      // rears, then lunges along the floor and closes
      attackB: move(0.62, "ease-in-out", [
        [0, { x: 0.04, y: -0.1, rot: 16 }],
        [0.35, { x: -0.7, y: 0, rot: -10, s: 1.15 }],
        [0.5, { x: -0.66, sx: 0.85, sy: 1.12, rot: -6 }],
        [1, { x: 0, y: 0, rot: 0, s: 1 }],
      ]),
      windupB: held(0.32, "ease-out", [
        [0, { rot: 0 }],
        [1, { x: 0.04, y: -0.1, rot: 16 }],
      ]),
      die: held(1.3, "ease-in", [
        [0, { y: 0, sy: 1 }],
        [0.4, { y: 0, sy: 1 }],
        [1, { y: 0.2, sy: 0.2, o: 0 }],
      ]),
    },
  ],
  pivot: [0.5, 1],
  hurtPivot: [0.5, 0.45],
  // hangs in the air
  idle: loop(3.4, [
    [0, { y: 0 }],
    [0.5, { y: -0.025 }],
    [1, { y: 0 }],
  ]),
  // rises like a black dawn
  enter: entrance(1, "ease-out", [
    [0, { y: 0.5, o: 0, s: 0.7, b: 3 }],
    [0.6, { o: 1, y: -0.03, s: 1.04, b: 1.5 }],
    [1, { y: 0, s: 1, b: 1 }],
  ]),
  // looms forward as the corona flares
  attack: move(0.56, "ease-out", [
    [0, { x: 0.03, y: -0.03 }],
    [0.25, { x: -0.12, s: 1.04 }],
    [1, { x: 0, y: 0, s: 1 }],
  ]),
  // leans after its hands
  attackB: move(0.62, "ease-in-out", [
    [0, { x: 0.02, y: 0.02, rot: 3 }],
    [0.35, { x: -0.16, y: 0.03, rot: -4 }],
    [1, { x: 0, y: 0, rot: 0 }],
  ]),
  windup: held(0.32, "ease-out", [
    [0, { x: 0 }],
    [1, { x: 0.03, y: -0.03 }],
  ]),
  windupB: held(0.32, "ease-out", [
    [0, { x: 0 }],
    [1, { x: 0.02, y: 0.02, rot: 3 }],
  ]),
  // barely moves
  hurt: move(0.32, "ease-out", [
    [0, { b: 2.2, x: 0.02 }],
    [0.4, { x: -0.01 }],
    [1, { x: 0 }],
  ]),
  // shakes as the corona falls in, then it is gone
  die: held(1.3, "linear", [
    [0, { b: 2, x: 0, o: 1 }],
    [0.1, { b: 1, x: 0.02 }],
    [0.2, { x: -0.02 }],
    [0.3, { x: 0.02 }],
    [0.4, { x: -0.01 }],
    [0.5, { x: 0, ease: "ease-in" }],
    [0.85, { o: 1 }],
    [1, { s: 0.95, o: 0 }],
  ]),
};

// the hands stay put while the corona lances
for (const part of eclipse.parts)
  if (part.art.includes("Hand")) part.attack = NONE;

/** How the needle tower's monsters move (see foes.ts and rigKit.ts). */
export const NEEDLE_RIGS: Record<string, FoeRig> = {
  glass: shard,
  eye,
  herald,
  eclipse,
};

/* ================================================================== */
/* Their attacks                                                          */
/* ================================================================== */
type Box = [number, number, number, number];
/** A gradient across a thin box's height: clear at both edges, `b` down the middle. */
const across = (a: string, b: string): Grad => ({
  angle: 180,
  stops: [
    [0, clear(a)],
    [0.3, a],
    [0.5, b],
    [0.7, a],
    [1, clear(a)],
  ],
});

/** Glass Shard: a spray of splinters and a crack of light. */
function shardFx(): FxNode[] {
  const splinters: [number, number, number, string][] = [
    [-100, -66, -30, WHITE],
    [-84, 44, 40, PALE],
    [58, -92, 20, PALE],
    [94, 18, 70, WHITE],
    [-20, -110, -10, VIOLET],
    [12, 96, 15, VIOLET],
    [-124, -6, 85, PALE],
    [100, -50, -45, WHITE],
  ];
  return [
    // the crack: thin bright lines out from the hit
    ...[-35, 20, 75, 130].map((rot, i) =>
      at(
        0,
        0,
        [
          {
            box: [0, -2, 64 - i * 6, 4] as Box,
            origin: [0, 0.5] as [number, number],
            paint: { fill: streak(PALE, WHITE, 0.1) },
            clip: fx(
              0.3,
              "ease-out",
              [
                [0, { o: 0, sx: 0 }],
                [0.3, { o: 1, sx: 1 }],
                [1, { o: 0, sx: 1.05 }],
              ],
              0.15,
            ),
          },
        ],
        { rest: { rot } },
      ),
    ),
    {
      box: [-58, -58, 116, 116],
      glow: [VIOLET, 8],
      paint: { sprite: "impact", ink: PALE },
      clip: fx(0.32, "ease-out", IMPACT, 0.15),
    },
    // the splinters: thin, angular, spinning out
    ...splinters.map(([x, y, rot, color], i) => ({
      box: [-4, -12, 8, 24] as Box,
      paint: { fill: color, outline: [2, "#2c2250"] as [number, string] },
      clip: fx(
        0.44,
        "ease-out",
        [
          [0, { o: 0, x: 0, y: 0, rot, s: 0.4 }],
          [0.15, { o: 1, x: x * 0.25, y: y * 0.25, s: 1 }],
          [1, { o: 0, x, y, rot: rot + (i % 2 ? 120 : -120), s: 0.7 }],
        ],
        0.15,
      ),
    })),
    {
      box: [-3, -3, 6, 6],
      paint: {
        squares: [
          [0, 0, WHITE],
          [-30, -24, PALE],
          [26, -32, WHITE],
          [-40, 14, GLASS],
          [36, 20, PALE],
          [4, 40, GLASS],
        ],
      },
      clip: fx(0.4, "ease-out", GOO_BURST, 0.17),
    },
  ];
}

/** Void Eye: a thin ray from the iris to the climber, and a burst where it lands. */
function eyeFx(p: FoeFxParams): FxNode[] {
  // the iris, from the middle of the climber (y down)
  const dx = p.left + p.size * 0.42 - HERO_X;
  const dy = HERO_Y - (p.feet + p.size * 0.56);
  const len = Math.hypot(dx, dy);
  const rot = (Math.atan2(dy, dx) * 180) / Math.PI;
  return [
    at(
      0,
      0,
      [
        // the ray grows out of the eye toward the climber, then thins away
        {
          box: [0, -9, len, 18],
          origin: [1, 0.5],
          glow: [VIOLET, 8],
          paint: { fill: across(VIOLET, WHITE) },
          clip: fx(
            0.42,
            "ease-out",
            [
              [0, { o: 1, sx: 0, sy: 0.4 }],
              [0.3, { o: 1, sx: 1, sy: 1.2 }],
              [0.65, { o: 0.9, sx: 1, sy: 0.7 }],
              [1, { o: 0, sx: 1, sy: 0.1 }],
            ],
            0.12,
          ),
        },
        {
          box: [0, -3, len, 6],
          origin: [1, 0.5],
          paint: { fill: WHITE },
          clip: fx(
            0.36,
            "ease-out",
            [
              [0, { o: 1, sx: 0 }],
              [0.35, { o: 1, sx: 1 }],
              [1, { o: 0, sx: 1, sy: 0.2 }],
            ],
            0.12,
          ),
        },
      ],
      { rest: { rot } },
    ),
    {
      box: [-62, -62, 124, 124],
      glow: [MAGENTA, 10],
      paint: { sprite: "impact", ink: PALE },
      clip: fx(0.34, "ease-out", IMPACT, 0.2),
    },
    {
      box: [-34, -34, 68, 68],
      paint: { ring: 5, color: VIOLET },
      clip: fx(
        0.4,
        "ease-out",
        [
          [0, { o: 0, rot: 45, s: 0.3 }],
          [0.15, { o: 1 }],
          [1, { o: 0, rot: 45, s: 2.4 }],
        ],
        0.2,
      ),
    },
  ];
}

/** Star Herald: a starlit slash, and stars knocked loose. */
function heraldFx(): FxNode[] {
  const ARC: Keys = [
    [0, { o: 0, x: -30, y: -50, sx: -0.6, sy: 0.6, rot: 20 }],
    [0.25, { o: 1 }],
    [0.6, { o: 1, x: 6, y: 6, sx: -1.1, sy: 1.1, rot: 0 }],
    [1, { o: 0, x: 18, y: 22, sx: -1.15, sy: 1.15, rot: -10 }],
  ];
  const stars: [number, number, number][] = [
    [-50, -40, 0.2],
    [44, -52, 0.23],
    [56, 22, 0.21],
    [-36, 46, 0.25],
    [6, -66, 0.27],
  ];
  return [
    bit("slash", 150, {
      tone: VIOLET,
      glow: [VIOLET, 10],
      clip: fx(0.3, "ease-out", ARC, 0.14),
    }),
    bit("slash", 128, { tone: WHITE, clip: fx(0.3, "ease-out", ARC, 0.15) }),
    ...stars.map(([x, y, d], i) =>
      bit("star", 18 + (i % 2) * 8, {
        tone: i % 2 ? WHITE : PALE,
        glow: [VIOLET, 6],
        clip: fx(
          0.46,
          "ease-out",
          [
            [0, { o: 0, s: 0.2, rot: 0 }],
            [0.25, { o: 1, x: x * 0.6, y: y * 0.6, s: 1.2, rot: 45 }],
            [1, { o: 0, x, y, s: 0.4, rot: 135 }],
          ],
          d,
        ),
      }),
    ),
  ];
}

/** The Eclipse, first form: lances of corona from above, then a starburst. */
function eclipseLances(): FxNode[] {
  const lances: [number, number][] = [
    [-20, 0.12],
    [-42, 0.16],
    [-64, 0.14],
    [4, 0.18],
    [-88, 0.2],
  ];
  return [
    ...lances.map(([rot, d]) =>
      at(
        0,
        0,
        [
          {
            box: [0, -5, 230, 10] as Box,
            origin: [0, 0.5] as [number, number],
            glow: [VIOLET, 8] as [string, number],
            paint: { fill: streak(PALE, WHITE, 0.15) },
            clip: fx(
              0.3,
              "ease-in",
              [
                [0, { o: 0, x: 240, sx: 0.4 }],
                [0.25, { o: 1 }],
                [0.8, { o: 1, x: 0, sx: 1 }],
                [1, { o: 0, x: -10, sx: 0.6 }],
              ],
              d,
            ),
          },
        ],
        { rest: { rot } },
      ),
    ),
    {
      box: [-85, -85, 170, 170],
      glow: [VIOLET, 14],
      paint: { sprite: "impact", ink: WHITE },
      clip: fx(0.4, "ease-out", IMPACT, 0.36),
    },
    {
      box: [-45, -45, 90, 90],
      paint: { ring: 6, color: MAGENTA },
      clip: fx(
        0.46,
        "ease-out",
        [
          [0, { o: 0, rot: 45, s: 0.3 }],
          [0.15, { o: 1 }],
          [1, { o: 0, rot: 45, s: 2.8 }],
        ],
        0.36,
      ),
    },
    {
      box: [-4, -4, 8, 8],
      paint: {
        squares: [
          [0, 0, WHITE],
          [-52, -40, PALE],
          [48, -46, WHITE],
          [-60, 18, VIOLET],
          [56, 26, PALE],
          [-6, 58, MAGENTA],
          [10, -70, WHITE],
        ],
      },
      clip: fx(0.44, "ease-out", GOO_BURST, 0.38),
    },
  ];
}

/** The Eclipse, second form: hands of shadow close on the climber from above and below. */
/** How solid the Eclipse's hands are at their fullest. */
const HAND_O = 0.75;

function eclipseHands(): FxNode[] {
  // a long finger of shadow: fanned out as it comes, curled in as it closes
  const finger = (x: number, up: boolean, d: number): FxNode => {
    const inward = x < 0 === up ? 1 : -1;
    return {
      box: [x - 9, up ? -112 : 0, 18, 112],
      origin: [0.5, up ? 1 : 0],
      paint: {
        fill: {
          angle: up ? 0 : 180,
          stops: [
            [0, "#0f0b1d"],
            [0.7, OBSIDIAN],
            [0.88, DEEP],
            [1, VIOLET],
          ],
        },
        outline: [3, DEEP],
      },
      clip: fx(
        0.5,
        "ease-out",
        [
          [0, { rot: -24 * inward }],
          [0.4, { rot: 4 * inward }],
          [0.7, { rot: 12 * inward }],
          [1, { rot: 12 * inward }],
        ],
        d,
      ),
    };
  };
  // the palm darkest at the wrist, its edge toward the climber lit violet, so it reads as a hand and not a box
  // (playtest round 3: "a big purple barred box over Garrick")
  const palm = (up: boolean): FxNode => ({
    box: [-58, up ? -8 : -40, 116, 48],
    paint: {
      fill: {
        angle: up ? 0 : 180,
        stops: [
          [0, VIOLET],
          [0.25, DEEP],
          [1, "#0f0b1d"],
        ],
      },
      outline: [3, DEEP],
    },
  });
  // the hand slides in from its side, squeezes, and lets go
  // a little see-through, so the climber and its plate show through the grip
  const grip = (y: number): Keys => [
    [0, { o: 0, y: y * 2.4, sy: 1 }],
    [0.3, { o: HAND_O, y, sy: 1 }],
    [0.6, { o: HAND_O, y: y * 0.84, sy: 0.85 }],
    [0.8, { o: HAND_O }],
    [1, { o: 0, y: y * 0.75, sy: 0.8 }],
  ];
  return [
    // the lower hand: fingers up, closing from the floor
    {
      box: [0, 0, 0, 0],
      kids: [
        palm(true),
        ...[-42, -14, 14, 42].map((x) => finger(x, true, 0.16)),
      ],
      clip: fx(0.56, "ease-out", grip(80), 0.14),
    },
    // the upper hand: fingers down, closing from above
    {
      box: [0, 0, 0, 0],
      kids: [
        palm(false),
        ...[-36, -8, 20, 48].map((x) => finger(x, false, 0.16)),
      ],
      // from above the climber's plate, so the plate is not under the palm
      clip: fx(0.56, "ease-out", grip(-120), 0.14),
    },
    // the crush: a dark burst with violet edges
    {
      box: [-60, -60, 120, 120],
      glow: [VIOLET, 10],
      paint: { sprite: "impact", ink: DEEP },
      clip: fx(0.34, "ease-out", IMPACT, 0.36),
    },
    {
      box: [-4, -4, 8, 8],
      paint: {
        squares: [
          [0, 0, VIOLET],
          [-44, -20, DEEP],
          [40, -30, VIOLET],
          [-30, 36, MAGENTA],
          [36, 30, DEEP],
        ],
      },
      clip: fx(0.4, "ease-out", GOO_BURST, 0.38),
    },
  ];
}

/** What each of the needle tower's monsters does to the climber when it attacks (see foeFx in effects.ts). */
export const NEEDLE_FOE_FX: Record<string, (p: FoeFxParams) => FxNode[]> = {
  glass: shardFx,
  eye: eyeFx,
  herald: heraldFx,
  // odd attacks are the corona's lances, even ones the hands (attack / attackB)
  eclipse: (p) => (p.seq % 2 ? eclipseLances() : eclipseHands()),
};

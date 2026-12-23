/**
 * Sound effects synthesized with Web Audio: a recipe of tones and noise for every
 * `Sfx`.
 */

import { liveAudio, noiseBuffer, restAudio, wakeAudio } from './audio';
import type { Sfx } from './soundEvents';

/*
 * Sound effects, synthesized on the spot with the Web Audio API: no audio
 * files to load. Each effect is a short recipe of pitched tones and filtered
 * noise bursts, in the square-and-triangle voice of an old console.
 *
 * They play on the audio context in audio.ts, which only starts after the
 * player has clicked or pressed a key.
 */

interface ToneSpec {
  wave?: OscillatorType;
  /** Pitch in Hz, sliding to `to` if given. */
  f: number;
  to?: number;
  dur: number;
  vol?: number;
  /** Seconds after the start of the effect. */
  at?: number;
  attack?: number;
}

interface NoiseSpec {
  /** Filter kind and its frequency in Hz, sweeping to `to` if given. */
  type?: BiquadFilterType;
  f: number;
  to?: number;
  q?: number;
  dur: number;
  vol?: number;
  at?: number;
  attack?: number;
}

interface Voice {
  tone(spec: ToneSpec): void;
  noise(spec: NoiseSpec): void;
}

/** Play a run of notes of one kind, `step` seconds apart. */
function notes(v: Voice, pitches: number[], step: number, spec: Omit<ToneSpec, 'f'>, from = 0) {
  pitches.forEach((f, i) => v.tone({ ...spec, f, at: from + i * step }));
}

/** One squeeze of a bicycle horn: two reeds not quite in tune, sagging as the bulb empties, and the wheeze as it fills again. */
function squeeze(v: Voice, at: number, dur: number) {
  v.tone({ wave: 'square', f: 415, to: 370, dur, vol: 0.11, at, attack: 0.008 });
  v.tone({ wave: 'sawtooth', f: 523, to: 466, dur, vol: 0.07, at, attack: 0.008 });
  v.noise({ type: 'bandpass', f: 1100, to: 700, q: 2, dur: 0.05, vol: 0.05, at: at + dur });
}

export const RECIPES: Record<Sfx, (v: Voice) => void> = {
  /* ---- the climber's moves ---- */
  swing: (v) => {
    v.noise({ type: 'bandpass', f: 1800, to: 500, q: 1.2, dur: 0.11, vol: 0.34 });
    v.tone({ wave: 'triangle', f: 220, to: 140, dur: 0.06, vol: 0.08, at: 0.05 });
  },
  cast: (v) => {
    v.tone({ wave: 'square', f: 980, to: 420, dur: 0.1, vol: 0.09 });
    v.tone({ wave: 'sine', f: 1960, to: 840, dur: 0.1, vol: 0.06 });
  },
  shoot: (v) => {
    // The crossbow: a dry snap of the string and the bolt's short hiss.
    v.noise({ type: 'highpass', f: 2600, dur: 0.03, vol: 0.2 });
    v.tone({ wave: 'triangle', f: 520, to: 260, dur: 0.06, vol: 0.09 });
    v.noise({ type: 'bandpass', f: 3200, to: 1800, q: 2, dur: 0.1, vol: 0.08, at: 0.02 });
  },
  hallowed: (v) => {
    // The shot, and a bright bell as the blessing breaks on the enemy.
    v.noise({ type: 'highpass', f: 2600, dur: 0.03, vol: 0.2 });
    v.tone({ wave: 'triangle', f: 520, to: 260, dur: 0.06, vol: 0.09 });
    notes(v, [1319, 1976], 0.05, { wave: 'sine', dur: 0.35, vol: 0.07 }, 0.1);
  },
  pin: (v) => {
    // A heavier snap and a thunk into the floor.
    v.noise({ type: 'highpass', f: 2200, dur: 0.04, vol: 0.22 });
    v.tone({ wave: 'square', f: 180, to: 70, dur: 0.1, vol: 0.12, at: 0.12 });
    v.noise({ type: 'lowpass', f: 900, to: 200, dur: 0.1, vol: 0.18, at: 0.12 });
  },
  flash: (v) => {
    // A rising shimmer and a burst of light.
    v.tone({ wave: 'sine', f: 660, to: 1760, dur: 0.18, vol: 0.08 });
    v.noise({ type: 'highpass', f: 5000, dur: 0.25, vol: 0.12, at: 0.15 });
    notes(v, [1760, 2217, 2637], 0.04, { wave: 'triangle', dur: 0.3, vol: 0.05 }, 0.18);
  },
  ground: (v) => {
    // A low hum rising into a chord.
    v.tone({ wave: 'sine', f: 196, to: 262, dur: 0.6, vol: 0.12, attack: 0.1 });
    notes(v, [523, 659, 784], 0.08, { wave: 'sine', dur: 0.5, vol: 0.06 }, 0.15);
  },
  volley: (v) => {
    // Five snaps in a row.
    for (const at of [0, 0.13, 0.26, 0.38, 0.51]) {
      v.noise({ type: 'highpass', f: 2600, dur: 0.03, vol: 0.16, at });
      v.tone({ wave: 'triangle', f: 560, to: 280, dur: 0.05, vol: 0.06, at });
    }
  },
  heartseeker: (v) => {
    // The string creaking back, then one hard crack.
    v.tone({ wave: 'sawtooth', f: 110, to: 180, dur: 0.4, vol: 0.04, attack: 0.1 });
    v.noise({ type: 'highpass', f: 1800, dur: 0.05, vol: 0.3, at: 0.42 });
    v.tone({ wave: 'square', f: 300, to: 80, dur: 0.18, vol: 0.12, at: 0.42 });
  },
  beads: (v) => {
    // Beads clicking, and a soft rising prayer.
    for (const at of [0, 0.06, 0.12, 0.18]) v.noise({ type: 'bandpass', f: 3500, q: 4, dur: 0.02, vol: 0.08, at });
    notes(v, [392, 494, 587], 0.12, { wave: 'sine', dur: 0.35, vol: 0.08 }, 0.2);
  },
  cleave: (v) => {
    v.noise({ type: 'bandpass', f: 2400, to: 300, q: 1, dur: 0.26, vol: 0.3 });
    v.tone({ wave: 'sawtooth', f: 330, to: 110, dur: 0.22, vol: 0.08, at: 0.05 });
    v.tone({ wave: 'triangle', f: 880, to: 660, dur: 0.3, vol: 0.06, at: 0.12 });
  },
  bash: (v) => {
    v.tone({ wave: 'square', f: 150, to: 45, dur: 0.2, vol: 0.2 });
    v.noise({ type: 'lowpass', f: 900, to: 200, dur: 0.16, vol: 0.28 });
    v.tone({ wave: 'triangle', f: 620, dur: 0.12, vol: 0.06, at: 0.02 });
  },
  bulwark: (v) => {
    v.tone({ wave: 'triangle', f: 330, to: 660, dur: 0.22, vol: 0.12 });
    v.tone({ wave: 'sine', f: 990, dur: 0.3, vol: 0.05, at: 0.1 });
  },
  block: (v) => {
    v.noise({ type: 'highpass', f: 3000, dur: 0.05, vol: 0.15 });
    v.tone({ wave: 'square', f: 820, dur: 0.16, vol: 0.08 });
    v.tone({ wave: 'square', f: 1215, dur: 0.22, vol: 0.06 });
    v.tone({ wave: 'triangle', f: 2430, to: 2200, dur: 0.3, vol: 0.04 });
  },
  secondwind: (v) => {
    v.noise({ type: 'bandpass', f: 400, to: 1400, q: 1, dur: 0.5, vol: 0.1, attack: 0.2 });
    notes(v, [392, 523, 659], 0.12, { wave: 'sine', dur: 0.3, vol: 0.09 });
  },
  ember: (v) => {
    v.noise({ type: 'lowpass', f: 300, to: 1800, dur: 0.45, vol: 0.22, attack: 0.08 });
    v.tone({ wave: 'sawtooth', f: 90, to: 180, dur: 0.4, vol: 0.07 });
    for (const at of [0.15, 0.24, 0.33]) v.noise({ type: 'highpass', f: 4000, dur: 0.03, vol: 0.1, at });
  },
  ward: (v) => {
    v.tone({ wave: 'sine', f: 523, dur: 0.6, vol: 0.09, attack: 0.05 });
    v.tone({ wave: 'sine', f: 784, dur: 0.6, vol: 0.07, at: 0.06, attack: 0.05 });
    v.tone({ wave: 'sine', f: 1047, dur: 0.5, vol: 0.04, at: 0.12 });
  },
  frost: (v) => {
    notes(v, [2093, 2637, 1760], 0.05, { wave: 'sine', dur: 0.12, vol: 0.08 });
    v.tone({ wave: 'sine', f: 3136, dur: 0.2, vol: 0.05, at: 0.16 });
    v.noise({ type: 'highpass', f: 6000, dur: 0.2, vol: 0.05 });
  },
  storm: (v) => {
    v.tone({ wave: 'square', f: 1400, to: 80, dur: 0.12, vol: 0.11 });
    v.noise({ type: 'lowpass', f: 2600, to: 120, dur: 0.6, vol: 0.4 });
    v.tone({ wave: 'sawtooth', f: 70, to: 40, dur: 0.5, vol: 0.1, at: 0.05 });
  },
  rend: (v) => {
    // Two quick cuts, the second one tearing.
    v.noise({ type: 'bandpass', f: 1800, to: 5000, q: 1.5, dur: 0.09, vol: 0.22 });
    v.noise({ type: 'bandpass', f: 2400, to: 900, q: 1.2, dur: 0.14, vol: 0.24, at: 0.11 });
    v.tone({ wave: 'sawtooth', f: 180, to: 90, dur: 0.12, vol: 0.06, at: 0.12 });
  },
  warcry: (v) => {
    // A roar: a growling low voice with a rasp on top.
    v.tone({ wave: 'sawtooth', f: 120, to: 150, dur: 0.3, vol: 0.12, attack: 0.04 });
    v.tone({ wave: 'sawtooth', f: 150, to: 95, dur: 0.35, vol: 0.12, at: 0.28 });
    v.tone({ wave: 'square', f: 240, to: 190, dur: 0.5, vol: 0.04, attack: 0.05 });
    v.noise({ type: 'bandpass', f: 900, q: 1.5, dur: 0.6, vol: 0.12, attack: 0.08 });
  },
  meteor: (v) => {
    // A falling whistle, then the impact.
    v.tone({ wave: 'sine', f: 1900, to: 280, dur: 0.32, vol: 0.07 });
    v.noise({ type: 'highpass', f: 3000, dur: 0.06, vol: 0.12, at: 0.3 });
    v.tone({ wave: 'sine', f: 110, to: 35, dur: 0.6, vol: 0.3, at: 0.3 });
    v.noise({ type: 'lowpass', f: 1400, to: 90, dur: 0.6, vol: 0.38, at: 0.3 });
  },
  tomb: (v) => {
    // Ice closing in: a run of cracks, a thud and a cold ring.
    for (const at of [0, 0.05, 0.09, 0.14, 0.2]) v.noise({ type: 'highpass', f: 5000, dur: 0.025, vol: 0.14, at });
    v.tone({ wave: 'triangle', f: 160, to: 70, dur: 0.22, vol: 0.16, at: 0.22 });
    notes(v, [1568, 2093], 0.08, { wave: 'sine', dur: 0.5, vol: 0.05 }, 0.24);
  },
  bonk: (v) => {
    // A rubber mallet: a hollow knock, and the squeak of it going flat and coming back.
    v.tone({ wave: 'triangle', f: 230, to: 95, dur: 0.09, vol: 0.18, at: 0.06 });
    v.tone({ wave: 'square', f: 1050, to: 1900, dur: 0.05, vol: 0.05, at: 0.07 });
    v.tone({ wave: 'square', f: 1750, to: 1150, dur: 0.07, vol: 0.04, at: 0.14 });
  },
  custard: (v) => {
    // The throw, a wet splat at 0.36s, and the tin coming off and wobbling on the floor.
    v.noise({ type: 'bandpass', f: 500, to: 1900, q: 1.2, dur: 0.17, vol: 0.12, at: 0.18, attack: 0.05 });
    v.noise({ type: 'lowpass', f: 1500, to: 180, dur: 0.24, vol: 0.4, at: 0.35 });
    v.tone({ wave: 'sine', f: 300, to: 60, dur: 0.18, vol: 0.22, at: 0.35 });
    v.tone({ wave: 'sine', f: 150, to: 420, dur: 0.07, vol: 0.09, at: 0.5 });
    [0.98, 1.09, 1.17, 1.23, 1.27].forEach((at, i) => v.tone({ wave: 'triangle', f: 1480 + (i % 2) * 180, dur: 0.07, vol: 0.05 - i * 0.008, at }));
  },
  peel: (v) => {
    // Along the floor with a squeak, a slide whistle up and all the way down, and the bump.
    v.noise({ type: 'bandpass', f: 900, to: 2200, q: 2, dur: 0.12, vol: 0.09, at: 0.15 });
    v.tone({ wave: 'sine', f: 760, to: 1720, dur: 0.1, vol: 0.09, at: 0.23, attack: 0.02 });
    v.tone({ wave: 'sine', f: 1720, to: 250, dur: 0.21, vol: 0.12, at: 0.31, attack: 0.01 });
    v.tone({ wave: 'sine', f: 130, to: 42, dur: 0.24, vol: 0.32, at: 0.48 });
    v.noise({ type: 'lowpass', f: 700, to: 150, dur: 0.14, vol: 0.24, at: 0.48 });
    // and the birds it sees
    [0.68, 0.78, 0.94, 1.04].forEach((at, i) => v.tone({ wave: 'sine', f: i % 2 ? 2350 : 2790, to: i % 2 ? 2790 : 3140, dur: 0.06, vol: 0.035, at }));
  },
  seltzer: (v) => {
    // The squeeze, a long fizzing squirt that sputters out, and the splash as it sits down in it.
    v.tone({ wave: 'square', f: 640, to: 980, dur: 0.05, vol: 0.05 });
    v.noise({ type: 'highpass', f: 2600, to: 4800, dur: 0.44, vol: 0.2, at: 0.08, attack: 0.03 });
    v.noise({ type: 'bandpass', f: 1300, to: 800, q: 3, dur: 0.36, vol: 0.12, at: 0.14, attack: 0.03 });
    for (const at of [0.54, 0.61, 0.7]) v.noise({ type: 'highpass', f: 3000, dur: 0.04, vol: 0.12, at });
    v.tone({ wave: 'sine', f: 130, to: 42, dur: 0.22, vol: 0.28, at: 0.48 });
    v.noise({ type: 'lowpass', f: 1800, to: 350, dur: 0.3, vol: 0.2, at: 0.48 });
  },
  pratfall: (v) => {
    // Feet up with a whoop, then the drummer has his say: down, bounce, and the cymbal as he springs up.
    v.tone({ wave: 'sine', f: 480, to: 1500, dur: 0.14, vol: 0.09, attack: 0.02 });
    v.tone({ wave: 'sine', f: 170, to: 62, dur: 0.16, vol: 0.32, at: 0.17 });
    v.noise({ type: 'lowpass', f: 1000, to: 220, dur: 0.1, vol: 0.2, at: 0.17 });
    v.tone({ wave: 'sine', f: 235, to: 95, dur: 0.12, vol: 0.24, at: 0.29 });
    v.noise({ type: 'bandpass', f: 1500, q: 1, dur: 0.05, vol: 0.12, at: 0.29 });
    v.noise({ type: 'highpass', f: 6500, dur: 0.6, vol: 0.17, at: 0.43 });
    v.tone({ wave: 'sine', f: 120, to: 55, dur: 0.12, vol: 0.2, at: 0.43 });
  },
  bow: (v) => {
    // Ta-daa, and the whole house claps: the hands near by one at a time, no two of them together, over all the rest.
    for (const f of [523, 659]) v.tone({ wave: 'square', f, dur: 0.09, vol: 0.05 });
    for (const f of [698, 880, 1047]) v.tone({ wave: 'square', f, dur: 0.42, vol: 0.04, at: 0.15 });
    v.noise({ type: 'bandpass', f: 1500, to: 1900, q: 0.8, dur: 1.15, vol: 0.09, at: 0.25, attack: 0.3 });
    for (let i = 0; i < 18; i++) v.noise({ type: 'bandpass', f: 1150 + ((i * 5) % 7) * 220, q: 2, dur: 0.04, vol: 0.3 - Math.max(0, i - 10) * 0.025, at: 0.26 + i * 0.058 + ((i * 7) % 5) * 0.009 });
  },
  cannon: (v) => {
    // The fuse, the boom, a whistle across the room, and the crash; he comes home on a spring.
    v.noise({ type: 'highpass', f: 5000, dur: 0.1, vol: 0.08 });
    v.tone({ wave: 'sine', f: 105, to: 32, dur: 0.42, vol: 0.34, at: 0.12 });
    v.noise({ type: 'lowpass', f: 1800, to: 110, dur: 0.36, vol: 0.36, at: 0.12 });
    v.tone({ wave: 'sine', f: 700, to: 2000, dur: 0.12, vol: 0.09, at: 0.14 });
    v.noise({ type: 'bandpass', f: 1900, to: 500, q: 1, dur: 0.14, vol: 0.3, at: 0.25 });
    v.tone({ wave: 'square', f: 420, to: 110, dur: 0.1, vol: 0.08, at: 0.25 });
    for (let i = 0; i < 5; i++) v.tone({ wave: 'triangle', f: i % 2 ? 300 - i * 12 : 200, to: i % 2 ? 200 : 300 - i * 12, dur: 0.05, vol: 0.1 - i * 0.014, at: 0.42 + i * 0.05 });
  },
  cushion: (v) => {
    // The longest one he knows, from the monster's landing at 0.16s: a low buzz that starts well, thinks about it, sinks, and signs off with a squeak.
    for (const [f, to, at, dur, vol] of [[104, 82, 0.15, 0.24, 0.17], [88, 112, 0.35, 0.18, 0.15], [106, 62, 0.51, 0.34, 0.17], [66, 38, 0.81, 0.38, 0.17]]) v.tone({ wave: 'sawtooth', f, to, at, dur, vol, attack: 0.02 });
    // the flapping, slower and slower
    let at = 0.15;
    for (let i = 0; i < 22; i++) {
      v.noise({ type: 'bandpass', f: 640 - i * 14, q: 1.4, dur: 0.026, vol: 0.3 - i * 0.008, at });
      at += 0.024 + i * 0.0019;
    }
    v.tone({ wave: 'square', f: 310, to: 680, dur: 0.07, vol: 0.05, at: 1.25 });
  },
  clowncar: (v) => {
    // Sputtering in, a skid, honk honk, up he pops, and off it goes with a bang.
    for (let i = 0; i < 5; i++) {
      v.noise({ type: 'lowpass', f: 380, dur: 0.03, vol: 0.24, at: i * 0.036 });
      v.tone({ wave: 'sawtooth', f: 92, to: 60, dur: 0.03, vol: 0.1, at: i * 0.036 });
    }
    v.tone({ wave: 'sawtooth', f: 1500, to: 1150, dur: 0.07, vol: 0.03, at: 0.15 });
    squeeze(v, 0.22, 0.09);
    squeeze(v, 0.34, 0.15);
    v.tone({ wave: 'sine', f: 260, to: 1100, dur: 0.12, vol: 0.13, at: 0.4 });
    for (let i = 0; i < 8; i++) {
      v.noise({ type: 'lowpass', f: 420, dur: 0.03, vol: 0.24 - i * 0.02, at: 0.58 + i * 0.05 });
      v.tone({ wave: 'sawtooth', f: 78 + i * 3, to: 58, dur: 0.03, vol: 0.09 - i * 0.008, at: 0.58 + i * 0.05 });
    }
    v.noise({ type: 'lowpass', f: 1500, to: 200, dur: 0.12, vol: 0.26, at: 1.02 });
    v.tone({ wave: 'sine', f: 150, to: 50, dur: 0.12, vol: 0.2, at: 1.02 });
  },
  laststand: (v) => {
    v.tone({ wave: 'square', f: 98, to: 196, dur: 0.3, vol: 0.12 });
    notes(v, [392, 494, 587, 784], 0.08, { wave: 'triangle', dur: 0.3, vol: 0.09 }, 0.1);
  },

  /* ---- enemy attacks ---- */
  squelch: (v) => {
    v.tone({ wave: 'sine', f: 240, to: 70, dur: 0.16, vol: 0.2 });
    v.noise({ type: 'lowpass', f: 700, dur: 0.1, vol: 0.14, at: 0.05 });
    v.tone({ wave: 'sine', f: 130, to: 260, dur: 0.07, vol: 0.08, at: 0.14 });
  },
  screech: (v) => {
    v.tone({ wave: 'square', f: 1500, to: 2100, dur: 0.06, vol: 0.09 });
    v.tone({ wave: 'square', f: 1900, to: 1300, dur: 0.08, vol: 0.09, at: 0.07 });
  },
  clack: (v) => {
    v.noise({ type: 'bandpass', f: 2200, q: 3, dur: 0.03, vol: 0.4 });
    v.noise({ type: 'bandpass', f: 1500, q: 3, dur: 0.03, vol: 0.32, at: 0.07 });
    v.tone({ wave: 'triangle', f: 300, to: 200, dur: 0.08, vol: 0.1, at: 0.08 });
  },
  wisp: (v) => {
    v.noise({ type: 'bandpass', f: 500, to: 1600, q: 2, dur: 0.28, vol: 0.14, attack: 0.05 });
    v.tone({ wave: 'sine', f: 420, to: 700, dur: 0.25, vol: 0.08 });
    v.tone({ wave: 'sine', f: 427, to: 715, dur: 0.25, vol: 0.06 });
  },
  slam: (v) => {
    v.noise({ type: 'highpass', f: 2500, dur: 0.06, vol: 0.1 });
    v.tone({ wave: 'sine', f: 95, to: 38, dur: 0.45, vol: 0.3 });
    v.noise({ type: 'lowpass', f: 500, to: 80, dur: 0.4, vol: 0.3 });
  },
  toll: (v) => {
    v.noise({ type: 'bandpass', f: 1200, q: 2, dur: 0.04, vol: 0.15 });
    v.tone({ wave: 'sine', f: 196, dur: 1.4, vol: 0.16 });
    v.tone({ wave: 'sine', f: 392, dur: 1.1, vol: 0.1 });
    v.tone({ wave: 'sine', f: 470, dur: 0.9, vol: 0.08 });
    v.tone({ wave: 'sine', f: 588, dur: 0.8, vol: 0.06 });
    v.tone({ wave: 'sine', f: 823, dur: 0.5, vol: 0.04 });
  },
  bite: (v) => {
    v.noise({ type: 'highpass', f: 2500, dur: 0.05, vol: 0.2 });
    v.tone({ wave: 'square', f: 700, to: 300, dur: 0.07, vol: 0.09, at: 0.02 });
    v.noise({ type: 'highpass', f: 2500, dur: 0.04, vol: 0.12, at: 0.06 });
  },
  hiss: (v) => {
    v.noise({ type: 'highpass', f: 3500, to: 6000, dur: 0.3, vol: 0.13, attack: 0.04 });
    v.tone({ wave: 'sawtooth', f: 200, to: 120, dur: 0.1, vol: 0.05, at: 0.18 });
  },
  // the later towers
  snip: (v) => {
    v.noise({ type: 'bandpass', f: 3200, q: 4, dur: 0.025, vol: 0.35 });
    v.tone({ wave: 'square', f: 900, to: 500, dur: 0.04, vol: 0.07 });
    v.noise({ type: 'bandpass', f: 2600, q: 4, dur: 0.03, vol: 0.3, at: 0.08 });
  },
  zap: (v) => {
    v.tone({ wave: 'sawtooth', f: 1800, to: 300, dur: 0.12, vol: 0.06 });
    v.noise({ type: 'highpass', f: 4000, dur: 0.1, vol: 0.12 });
    v.tone({ wave: 'square', f: 2400, to: 900, dur: 0.06, vol: 0.04, at: 0.06 });
  },
  splash: (v) => {
    v.noise({ type: 'lowpass', f: 2400, to: 300, dur: 0.45, vol: 0.28, attack: 0.02 });
    v.tone({ wave: 'sine', f: 120, to: 50, dur: 0.3, vol: 0.2 });
    v.noise({ type: 'highpass', f: 3000, dur: 0.25, vol: 0.08, at: 0.12 });
  },
  chain: (v) => {
    for (const at of [0, 0.05, 0.1, 0.15]) v.noise({ type: 'bandpass', f: 3600 - at * 4000, q: 6, dur: 0.03, vol: 0.22, at });
    v.tone({ wave: 'triangle', f: 220, to: 110, dur: 0.12, vol: 0.12, at: 0.18 });
  },
  beam: (v) => {
    v.tone({ wave: 'sine', f: 660, to: 990, dur: 0.3, vol: 0.09, attack: 0.04 });
    v.tone({ wave: 'sine', f: 667, to: 1000, dur: 0.3, vol: 0.07, attack: 0.04 });
    v.noise({ type: 'bandpass', f: 1800, to: 3600, q: 2, dur: 0.3, vol: 0.1, attack: 0.05 });
  },
  moon: (v) => {
    // A low, falling howl under a red ring: a moon move.
    v.tone({ wave: 'sawtooth', f: 220, to: 110, dur: 0.45, vol: 0.06, attack: 0.03 });
    v.tone({ wave: 'sine', f: 330, to: 311, dur: 0.6, vol: 0.07, attack: 0.05 });
    v.noise({ type: 'bandpass', f: 900, to: 400, q: 3, dur: 0.35, vol: 0.06, at: 0.05 });
  },
  moonCall: (v) => {
    // A summons: a low horn swelling upward, and a flutter of something answering.
    v.tone({ wave: 'sawtooth', f: 98, to: 147, dur: 0.5, vol: 0.07, attack: 0.08 });
    v.tone({ wave: 'triangle', f: 196, to: 294, dur: 0.5, vol: 0.06, attack: 0.08 });
    for (const at of [0.3, 0.36, 0.42, 0.48]) v.noise({ type: 'bandpass', f: 1400 + at * 2000, q: 4, dur: 0.04, vol: 0.07, at });
  },
  moonMend: (v) => {
    // A mending: a wet draw and two soft notes rising.
    v.noise({ type: 'bandpass', f: 500, to: 1100, q: 2, dur: 0.3, vol: 0.08, attack: 0.05 });
    v.tone({ wave: 'sine', f: 311, dur: 0.18, vol: 0.08, attack: 0.02, at: 0.08 });
    v.tone({ wave: 'sine', f: 415, dur: 0.3, vol: 0.08, attack: 0.02, at: 0.22 });
  },
  moonHex: (v) => {
    // A curse: two notes a half step apart sliding down, with breath over them.
    v.tone({ wave: 'sine', f: 622, to: 466, dur: 0.5, vol: 0.06, attack: 0.04 });
    v.tone({ wave: 'sine', f: 659, to: 494, dur: 0.5, vol: 0.06, attack: 0.04 });
    v.noise({ type: 'highpass', f: 2400, dur: 0.4, vol: 0.04, attack: 0.1 });
  },
  moonSnare: (v) => {
    // A snare: something whips out, pulls tight and creaks.
    v.noise({ type: 'bandpass', f: 800, to: 3800, q: 3, dur: 0.12, vol: 0.14 });
    v.tone({ wave: 'triangle', f: 180, to: 320, dur: 0.1, vol: 0.1, at: 0.12 });
    v.tone({ wave: 'square', f: 90, to: 82, dur: 0.22, vol: 0.04, at: 0.2 });
  },
  moonStone: (v) => {
    // Stone: a grind, then it sets with a dull knock.
    v.noise({ type: 'lowpass', f: 420, to: 180, dur: 0.35, vol: 0.2, attack: 0.04 });
    v.tone({ wave: 'sine', f: 110, to: 60, dur: 0.16, vol: 0.2, at: 0.32 });
    v.noise({ type: 'bandpass', f: 1200, q: 2, dur: 0.04, vol: 0.1, at: 0.32 });
  },
  moonKnit: (v) => {
    // Bones knitting: dry clicks climbing, quicker and quicker.
    [0, 0.1, 0.18, 0.24, 0.29, 0.33].forEach((at, i) => {
      v.noise({ type: 'highpass', f: 2200, dur: 0.02, vol: 0.14, at });
      v.tone({ wave: 'triangle', f: 300 + i * 70, dur: 0.04, vol: 0.07, at });
    });
  },
  moonBurst: (v) => {
    // A burst: a wet pop and what it throws pattering down.
    v.noise({ type: 'bandpass', f: 1500, to: 300, q: 1.2, dur: 0.16, vol: 0.3 });
    v.tone({ wave: 'sine', f: 240, to: 70, dur: 0.14, vol: 0.14 });
    for (const at of [0.18, 0.24, 0.31]) v.noise({ type: 'bandpass', f: 900, q: 5, dur: 0.03, vol: 0.08, at });
  },
  moonBeam: (v) => {
    // A beam: a thin note searing upward, a little out of tune with itself.
    v.tone({ wave: 'sawtooth', f: 440, to: 880, dur: 0.4, vol: 0.05, attack: 0.03 });
    v.tone({ wave: 'sine', f: 447, to: 905, dur: 0.4, vol: 0.07, attack: 0.03 });
    v.noise({ type: 'bandpass', f: 2600, to: 5200, q: 3, dur: 0.4, vol: 0.06, attack: 0.05 });
  },
  moonHeavy: (v) => {
    // A charged blow lands: a rush of air, then iron and a boom under it.
    v.noise({ type: 'bandpass', f: 600, to: 2400, q: 1.5, dur: 0.14, vol: 0.16 });
    v.tone({ wave: 'sine', f: 120, to: 40, dur: 0.4, vol: 0.3, at: 0.12 });
    v.noise({ type: 'lowpass', f: 1200, to: 200, dur: 0.3, vol: 0.24, at: 0.12 });
    v.tone({ wave: 'square', f: 740, to: 700, dur: 0.25, vol: 0.04, at: 0.12 });
  },
  moonfall: (v) => {
    // The red moon falls: a howl dropping into a deep boom, and the room ringing after it.
    v.tone({ wave: 'sawtooth', f: 440, to: 90, dur: 0.4, vol: 0.07, attack: 0.02 });
    v.tone({ wave: 'sine', f: 90, to: 32, dur: 0.7, vol: 0.32, at: 0.36 });
    v.noise({ type: 'lowpass', f: 900, to: 120, dur: 0.6, vol: 0.3, at: 0.36 });
    v.tone({ wave: 'triangle', f: 311, to: 294, dur: 0.9, vol: 0.05, attack: 0.1, at: 0.45 });
  },
  shatter: (v) => {
    v.noise({ type: 'highpass', f: 5000, dur: 0.18, vol: 0.18 });
    for (const [f, at] of [[2637, 0], [3136, 0.04], [2349, 0.08]]) v.tone({ wave: 'triangle', f, dur: 0.12, vol: 0.05, at });
  },
  thump: (v) => {
    v.tone({ wave: 'sine', f: 140, to: 60, dur: 0.14, vol: 0.25 });
    v.noise({ type: 'lowpass', f: 600, dur: 0.08, vol: 0.15 });
  },

  /* ---- blows landing ---- */
  hit: (v) => {
    v.tone({ wave: 'square', f: 260, to: 120, dur: 0.06, vol: 0.09 });
    v.noise({ type: 'bandpass', f: 1400, q: 1, dur: 0.04, vol: 0.14 });
  },
  crit: (v) => {
    v.tone({ wave: 'square', f: 520, to: 160, dur: 0.09, vol: 0.11 });
    v.noise({ type: 'bandpass', f: 1800, q: 1, dur: 0.05, vol: 0.16 });
    v.tone({ wave: 'triangle', f: 1320, to: 1760, dur: 0.12, vol: 0.1, at: 0.01 });
  },
  hurt: (v) => {
    v.tone({ wave: 'triangle', f: 180, to: 70, dur: 0.14, vol: 0.22 });
    v.noise({ type: 'lowpass', f: 800, dur: 0.07, vol: 0.16 });
  },
  kill: (v) => {
    v.tone({ wave: 'square', f: 420, to: 90, dur: 0.2, vol: 0.09 });
    // the gold it drops
    v.tone({ wave: 'sine', f: 1568, dur: 0.08, vol: 0.07, at: 0.1 });
    v.tone({ wave: 'sine', f: 2093, dur: 0.12, vol: 0.07, at: 0.16 });
  },
  bosskill: (v) => {
    v.noise({ type: 'lowpass', f: 1200, to: 60, dur: 1.1, vol: 0.3 });
    v.tone({ wave: 'sine', f: 110, to: 30, dur: 1, vol: 0.24 });
    v.tone({ wave: 'sine', f: 392, to: 196, dur: 0.8, vol: 0.12, at: 0.3 });
    notes(v, [1568, 1865, 2093], 0.1, { wave: 'sine', dur: 0.12, vol: 0.07 }, 0.7);
  },

  /* ---- the climb ---- */
  start: (v) => {
    v.noise({ type: 'lowpass', f: 400, dur: 0.2, vol: 0.1 });
    notes(v, [196, 294], 0.12, { wave: 'triangle', dur: 0.16, vol: 0.12 });
    v.tone({ wave: 'triangle', f: 392, dur: 0.3, vol: 0.12, at: 0.24 });
  },
  boss: (v) => {
    v.tone({ wave: 'sawtooth', f: 73, dur: 0.9, vol: 0.12, attack: 0.1 });
    v.tone({ wave: 'sawtooth', f: 77.8, dur: 0.9, vol: 0.09, attack: 0.1 });
    v.tone({ wave: 'sine', f: 146, to: 138, dur: 0.8, vol: 0.1, at: 0.2 });
  },
  // Three rising brass stabs: a tower's boss stands between the climber and its first clear.
  bossRoom: (v) => {
    notes(v, [196, 262, 392], 0.16, { wave: 'square', dur: 0.14, vol: 0.06 }, 0);
    v.tone({ wave: 'sawtooth', f: 392, to: 415, dur: 0.6, vol: 0.05, at: 0.48, attack: 0.02 });
  },
  chest: (v) => {
    v.noise({ type: 'bandpass', f: 600, to: 1200, q: 4, dur: 0.18, vol: 0.12 });
    notes(v, [1047, 1319, 1568, 2093], 0.06, { wave: 'sine', dur: 0.15, vol: 0.07 }, 0.15);
  },
  loot: (v) => notes(v, [784, 1175, 1568], 0.07, { wave: 'triangle', dur: 0.14, vol: 0.09 }),
  ladder: (v) => {
    notes(v, [330, 392, 494, 587], 0.13, { wave: 'triangle', dur: 0.08, vol: 0.07 });
    for (let i = 0; i < 4; i++) v.noise({ type: 'lowpass', f: 500, dur: 0.04, vol: 0.08, at: i * 0.13 });
  },
  levelup: (v) => {
    notes(v, [523, 659, 784, 1047], 0.09, { wave: 'square', dur: 0.14, vol: 0.07 });
    v.tone({ wave: 'square', f: 1047, dur: 0.4, vol: 0.05, at: 0.36 });
    v.tone({ wave: 'square', f: 1319, dur: 0.4, vol: 0.05, at: 0.36 });
  },
  defeat: (v) => {
    notes(v, [392, 349, 294, 220], 0.2, { wave: 'triangle', dur: 0.28, vol: 0.12 });
    v.tone({ wave: 'sine', f: 110, to: 55, dur: 0.7, vol: 0.15, at: 0.8 });
  },
  victory: (v) => {
    notes(v, [523, 523, 523, 659, 784], 0.13, { wave: 'square', dur: 0.12, vol: 0.07 });
    v.tone({ wave: 'square', f: 1047, dur: 0.8, vol: 0.07, at: 0.68 });
    v.tone({ wave: 'triangle', f: 784, dur: 0.8, vol: 0.07, at: 0.68 });
    v.tone({ wave: 'triangle', f: 523, dur: 0.8, vol: 0.07, at: 0.68 });
  },
  best: (v) => notes(v, [880, 1109, 1319, 1760], 0.08, { wave: 'sine', dur: 0.2, vol: 0.07 }),
  honk: (v) => {
    // Honk, honk, and the circus is in town.
    squeeze(v, 0, 0.14);
    squeeze(v, 0.22, 0.2);
    notes(v, [523, 659, 784, 1047], 0.07, { wave: 'triangle', dur: 0.16, vol: 0.07 }, 0.52);
  },

  /* ---- the interface ---- */
  click: (v) => v.tone({ wave: 'square', f: 700, dur: 0.025, vol: 0.04 }),
  good: (v) => {
    v.tone({ wave: 'triangle', f: 880, dur: 0.07, vol: 0.07 });
    v.tone({ wave: 'triangle', f: 1319, dur: 0.12, vol: 0.07, at: 0.06 });
  },
  bad: (v) => {
    v.tone({ wave: 'square', f: 180, dur: 0.09, vol: 0.07 });
    v.tone({ wave: 'square', f: 150, dur: 0.12, vol: 0.07, at: 0.09 });
  },
};

/** How long after its marked end a part takes to fade to nothing. */
const TAIL = 0.015;

/** Fade a gain in over `attack`, let it ring down until `end`, then close it. */
function envelope(ac: BaseAudioContext, vol: number, start: number, attack: number, end: number): GainNode {
  const gain = ac.createGain();
  // Shut until the part starts. A gain is wide open by default, and a part
  // that starts a hair before its first automation point would click.
  gain.gain.value = 0.0001;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + attack);
  gain.gain.exponentialRampToValueAtTime(vol * 0.02, end);
  gain.gain.linearRampToValueAtTime(0, end + TAIL);
  return gain;
}

/**
 * Schedule one effect on any audio context, starting at `t0`. `rate` above 1
 * plays it shorter, for faster game speeds. Works on an offline context too,
 * which is how the effects are checked without a speaker.
 */
export function render(name: Sfx, ac: BaseAudioContext, out: AudioNode, t0: number, rate = 1): void {
  const voice: Voice = {
    tone({ wave = 'square', f, to, dur, vol = 0.1, at = 0, attack = 0.004 }) {
      const start = t0 + at / rate;
      const end = start + dur / rate;
      const osc = ac.createOscillator();
      osc.type = wave;
      osc.frequency.setValueAtTime(f, start);
      if (to) osc.frequency.exponentialRampToValueAtTime(to, end);
      const gain = envelope(ac, vol, start, Math.min(attack, dur / 2) / rate, end);
      osc.connect(gain).connect(out);
      osc.start(start);
      osc.stop(end + TAIL + 0.005);
    },
    noise({ type = 'lowpass', f, to, q = 0.7, dur, vol = 0.1, at = 0, attack = 0.004 }) {
      const start = t0 + at / rate;
      const end = start + dur / rate;
      const src = ac.createBufferSource();
      src.buffer = noiseBuffer(ac);
      src.loop = true;
      const filter = ac.createBiquadFilter();
      filter.type = type;
      filter.Q.value = q;
      filter.frequency.setValueAtTime(f, start);
      if (to) filter.frequency.exponentialRampToValueAtTime(to, end);
      const gain = envelope(ac, vol, start, Math.min(attack, dur / 2) / rate, end);
      src.connect(filter).connect(gain).connect(out);
      src.start(start);
      src.stop(end + TAIL + 0.005);
    },
  };
  RECIPES[name](voice);
}

/* ------------------------------------------------------------------ */
/* Live playback                                                       */
/* ------------------------------------------------------------------ */

/** The same effect is not started again within this many milliseconds. */
const MIN_GAP = 45;
/**
 * At 4x, each sound at most once in FAST_GAP ms and no more than FAST_VOICES started in VOICE_MS: hits there come
 * too thick to hear apart, and building a fresh synth voice for each cost about 25 ms of every second on a throttled
 * laptop (playtest round 3's profile).
 */
const FAST_GAP = 80;
const FAST_VOICES = 8;
const VOICE_MS = 250;
const recent: number[] = [];

let enabled = true;
const lastPlayed = new Map<Sfx, number>();
const buses = new Map<number, GainNode>();

/** A quieter way into the effects volume, shared by every effect played at that level. */
function quietBus(ac: AudioContext, into: AudioNode, level: number): GainNode {
  let bus = buses.get(level);
  if (!bus) {
    bus = ac.createGain();
    bus.gain.value = level;
    bus.connect(into);
    buses.set(level, bus);
  }
  return bus;
}

/** Turn sound effects on or off. Turning them on from a click also wakes the audio. */
export function setSoundEnabled(on: boolean) {
  enabled = on;
  if (on) wakeAudio();
  else restAudio();
}

/** Play an effect now. `speed` is the game speed: faster games get shorter, quieter effects. */
export function play(name: Sfx, speed = 1) {
  const live = enabled && !document.hidden ? liveAudio() : null;
  if (!live) return;
  const now = performance.now();
  if (now - (lastPlayed.get(name) ?? -1e9) < (speed >= 4 ? FAST_GAP : MIN_GAP)) return;
  if (speed >= 4) {
    while (recent.length && now - recent[0] > VOICE_MS) recent.shift();
    if (recent.length >= FAST_VOICES) return;
    recent.push(now);
  }
  lastPlayed.set(name, now);
  const { ctx, sfx } = live;
  if (speed <= 1) render(name, ctx, sfx, ctx.currentTime + 0.005);
  else render(name, ctx, quietBus(ctx, sfx, speed >= 4 ? 0.6 : 0.8), ctx.currentTime + 0.005, Math.sqrt(speed));
}

/** Tick on every button press. */
export function initSound(on: boolean) {
  enabled = on;
  document.addEventListener(
    'click',
    (e) => {
      const el = e.target instanceof Element ? e.target.closest('button, [role="tab"], [role="button"]') : null;
      if (el && !(el as HTMLButtonElement).disabled) play('click');
    },
    true,
  );
}

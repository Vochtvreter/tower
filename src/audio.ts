/*
 * The one audio context the game uses, shared by the sound effects (sound.ts)
 * and the music (music.ts), each on its own volume.
 *
 * Browsers only allow sound after the player has clicked or pressed a key, so
 * the context is made on the first such gesture, and only if something wants
 * to be heard. With effects and music both off it is put to sleep.
 */

export interface LiveAudio {
  ctx: AudioContext;
  /** Where sound effects go. */
  sfx: GainNode;
  /** Where music goes; its gain is the music volume. */
  music: GainNode;
}

let ctx: AudioContext | null = null;
let sfx: GainNode | null = null;
let music: GainNode | null = null;
let wanted: () => boolean = () => true;

/** Make the context if there is none yet, and wake it. Only works from inside a click or key press. */
export function wakeAudio() {
  if (!wanted()) return;
  try {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      ctx = new Ctor();
      // A limiter, so a pile-up of effects over the music never clips.
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.ratio.value = 8;
      limiter.connect(ctx.destination);
      sfx = ctx.createGain();
      sfx.gain.value = 0.7;
      sfx.connect(limiter);
      music = ctx.createGain();
      music.gain.value = 0;
      music.connect(limiter);
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    /* no audio on this device: the game is simply silent */
  }
}

/** Put the context to sleep if nothing wants to be heard any more. */
export function restAudio() {
  if (ctx && ctx.state === 'running' && !wanted()) void ctx.suspend();
}

/** The audio system, or null while it is asleep or not yet allowed to play. */
export function liveAudio(): LiveAudio | null {
  return ctx && sfx && music && ctx.state === 'running' ? { ctx, sfx, music } : null;
}

/** Wake the audio on the player's first gesture. `want` says whether anything is switched on. */
export function initAudio(want: () => boolean) {
  wanted = want;
  document.addEventListener('pointerdown', wakeAudio, true);
  document.addEventListener('keydown', wakeAudio, true);
}

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

/** One second of white noise, made once per context. The values are fixed, not random, so renders repeat. */
export function noiseBuffer(ac: BaseAudioContext): AudioBuffer {
  let buffer = noiseBuffers.get(ac);
  if (!buffer) {
    buffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 22222;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 16807) % 2147483647;
      data[i] = (seed / 2147483647) * 2 - 1;
    }
    noiseBuffers.set(ac, buffer);
  }
  return buffer;
}

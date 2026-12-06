/**
 * Plays the tunes in tunes.ts: schedules notes ahead of time on the music bus and
 * fades between tunes.
 */

import { liveAudio, noiseBuffer, restAudio, wakeAudio } from './audio';
import { TUNES, frequency, musicGain, stepSeconds, tuneSteps } from './tunes';
import type { NoteEvent, Tune, TuneId } from './tunes';

/*
 * Plays the tunes in tunes.ts on the shared audio context, in the same
 * square-and-triangle voice as the sound effects. Notes are scheduled a
 * little ahead of time from a timer, the usual way to keep Web Audio in step;
 * changing tune fades the old one out as the new one starts.
 */

/** Fade a note in fast, let it settle, and close it at `end`. */
function shape(ac: BaseAudioContext, vol: number, start: number, end: number, sustain: number): GainNode {
  const gain = ac.createGain();
  gain.gain.value = 0;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(vol, start + 0.006);
  gain.gain.exponentialRampToValueAtTime(Math.max(vol * sustain, 0.0001), Math.max(start + 0.007, end - 0.03));
  gain.gain.linearRampToValueAtTime(0, end);
  return gain;
}

function tone(ac: BaseAudioContext, out: AudioNode, wave: OscillatorType, hz: number, vol: number, start: number, end: number, sustain: number, glideTo?: number) {
  const osc = ac.createOscillator();
  osc.type = wave;
  osc.frequency.setValueAtTime(hz, start);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, end);
  osc.connect(shape(ac, vol, start, end, sustain)).connect(out);
  osc.start(start);
  osc.stop(end + 0.01);
}

function hiss(ac: BaseAudioContext, out: AudioNode, type: BiquadFilterType, hz: number, vol: number, start: number, end: number) {
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac);
  src.loop = true;
  const filter = ac.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = hz;
  src.connect(filter).connect(shape(ac, vol, start, end, 0.05)).connect(out);
  src.start(start);
  src.stop(end + 0.01);
}

/** Schedule everything that starts on one step. */
function playStep(ac: BaseAudioContext, out: AudioNode, tune: Tune, events: NoteEvent[], at: number, step: number) {
  for (const e of events) {
    const hz = frequency(e.midi);
    const length = e.steps * step;
    switch (e.voice) {
      case 'lead':
        // The gap before the next note keeps repeated notes apart.
        tone(ac, out, tune.leadWave, hz, tune.leadVol, at, at + Math.max(length - 0.02, length * 0.85), 0.45);
        break;
      case 'bass':
        tone(ac, out, 'triangle', hz, 0.2, at, at + length * 0.92, 0.6);
        break;
      case 'arp':
        tone(ac, out, 'triangle', hz, 0.07, at, at + Math.min(step * 1.6, 0.22), 0.12);
        break;
      case 'kick':
        tone(ac, out, 'sine', 130, 0.26, at, at + 0.12, 0.08, 45);
        break;
      case 'snare':
        hiss(ac, out, 'bandpass', 1900, 0.11, at, at + 0.1);
        break;
      case 'hat':
        hiss(ac, out, 'highpass', 7000, 0.045, at, at + 0.035);
        break;
    }
  }
}

/** Schedule `bars` bars of a tune from `t0` on any context: how the tunes are checked without a speaker. */
export function renderTune(id: TuneId, ac: BaseAudioContext, out: AudioNode, t0: number, bars: number) {
  const tune = TUNES[id];
  const steps = tuneSteps(tune);
  const step = stepSeconds(tune);
  for (let i = 0; i < bars * 16; i++) playStep(ac, out, tune, steps[i % steps.length], t0 + i * step, step);
}

/* ------------------------------------------------------------------ */
/* Live playback                                                       */
/* ------------------------------------------------------------------ */

/** How far ahead notes are scheduled, and how often the schedule is topped up. */
const AHEAD = 0.3;
const EVERY_MS = 80;
const FADE = 0.6;

interface Playing {
  id: TuneId;
  tune: Tune;
  steps: NoteEvent[][];
  /** This tune's own fader, into the music volume. */
  out: GainNode;
  /** The next step to schedule, and when it falls. */
  next: number;
  at: number;
}

let wantedTune: TuneId | null = null;
let on = true;
let volume = 50;
let playing: Playing | null = null;

function stop(ctx: AudioContext) {
  if (!playing) return;
  const { out } = playing;
  out.gain.cancelScheduledValues(ctx.currentTime);
  out.gain.setValueAtTime(out.gain.value, ctx.currentTime);
  out.gain.linearRampToValueAtTime(0, ctx.currentTime + FADE);
  // Notes already scheduled ring out under the fade; then the fader is dropped.
  setTimeout(() => out.disconnect(), (FADE + AHEAD + 0.2) * 1000);
  playing = null;
}

function start(ctx: AudioContext, into: AudioNode, id: TuneId) {
  const tune = TUNES[id];
  const out = ctx.createGain();
  out.gain.value = 0;
  out.gain.setValueAtTime(0, ctx.currentTime);
  out.gain.linearRampToValueAtTime(1, ctx.currentTime + FADE);
  out.connect(into);
  playing = { id, tune, steps: tuneSteps(tune), out, next: 0, at: ctx.currentTime + 0.08 };
}

/** Keep the right tune playing and its next notes scheduled. Runs on a timer. */
function tick() {
  const live = liveAudio();
  if (!live) return;
  const { ctx, music } = live;
  const gain = musicGain(on, volume);
  music.gain.setTargetAtTime(gain, ctx.currentTime, 0.05);
  // Nothing plays in a background tab: timers are too coarse there to keep time.
  const want = gain > 0 && !document.hidden ? wantedTune : null;
  if (playing && playing.id !== want) stop(ctx);
  if (!playing && want) start(ctx, music, want);
  if (!playing) return;
  const step = stepSeconds(playing.tune);
  // After a stall, pick up from now rather than rushing through what was missed.
  if (playing.at < ctx.currentTime) playing.at = ctx.currentTime + 0.05;
  while (playing.at < ctx.currentTime + AHEAD) {
    playStep(ctx, playing.out, playing.tune, playing.steps[playing.next], playing.at, step);
    playing.next = (playing.next + 1) % playing.steps.length;
    playing.at += step;
  }
}

/** The tune that is playing right now, if any. */
export function nowPlaying(): TuneId | null {
  return playing ? playing.id : null;
}

/** Say which tune should be playing, or null for none. Cheap to call every frame. */
export function setTune(id: TuneId | null) {
  wantedTune = id;
}

/** Apply the music settings. Turning music on from a click also wakes the audio. */
export function setMusic(isOn: boolean, level: number) {
  on = isOn;
  volume = level;
  if (musicGain(on, volume) > 0) wakeAudio();
  else restAudio();
  tick();
}

export function initMusic(isOn: boolean, level: number) {
  on = isOn;
  volume = level;
  setInterval(tick, EVERY_MS);
  document.addEventListener('visibilitychange', tick);
}

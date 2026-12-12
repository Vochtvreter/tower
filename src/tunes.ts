/**
 * The music as data: a chord per bar, melodies on a 16-step grid, bass, arpeggio and
 * drum patterns, and which tune fits the moment (`tuneFor`).
 */

import { TOWERS } from './game/data';
import type { Run } from './game/types';
import type { TowerTheme } from './game/data';

/*
 * The background music, written out as data: a chord for every bar, a melody
 * as notes on a grid of sixteen steps to the bar, and one-bar patterns for the
 * bass, the arpeggio and the drums that follow the chords. music.ts plays it.
 *
 * Nobody can listen to this in a test, so the rules of thumb that keep a tune
 * from sounding wrong are checked instead (tunes.test.ts): melodies stay in
 * their key, and land on a note of the chord on the strong beats.
 */

/** A tune for the gate, one per tower theme (so a new theme without a tune does not compile), the boss fight and meditating. */
export type TuneId = 'gate' | TowerTheme | 'boss' | 'meditation' | MoonTuneId;
/** A blood tower's tune, and the boss's under the Blood Moon: the pale tune a step lower and slower (`moonTune`). */
export type MoonTuneId = `moon-${TowerTheme | 'boss'}`;

export const STEPS = 16;

export interface Tune {
  /** Beats (quarter notes) per minute; a beat is four steps. */
  bpm: number;
  /** Notes the melody may use besides those of the bar's chord. */
  scale: string;
  /** One chord per bar. The tune loops after the last. */
  chords: string[];
  /** The melody, a bar per line: a note starts, `-` holds it, `.` is silence. */
  lead: string[];
  leadWave: OscillatorType;
  leadVol: number;
  /** One bar of bass: `R` the chord's root, `r` the root an octave up, `5` its fifth, `-` hold, `.` silence. */
  bass: string;
  /** One bar of arpeggio: `1` `3` `5` the notes of the chord, `8` the root an octave up, `.` silence. */
  arp: string;
  /** One bar of drums: `k` kick, `s` snare, `h` hat, `.` nothing. */
  drums: string;
}

const PALE_TUNES: Record<Exclude<TuneId, MoonTuneId>, Tune> = {
  // At the gate and on the menus: slow and settled, no drums.
  gate: {
    bpm: 84,
    scale: 'A B C D E F G',
    chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'Am'],
    lead: [
      'E5 - - - C5 - - - A4 - - - - - - -',
      'A4 - - - C5 - - - F5 - - - - - C5 -',
      'G5 - - - E5 - - - C5 - - - - - - -',
      'D5 - - - B4 - - - G4 - - - - - B4 -',
      'C5 - - - E5 - - - A5 - - - - - G5 -',
      'F5 - - - - - E5 - C5 - - - - - - -',
      'D5 - - - - - E5 - D5 - - - B4 - - -',
      'A4 - - - - - - - - - - - . . . .',
    ],
    leadWave: 'triangle',
    leadVol: 0.12,
    bass: 'R---------------',
    arp: '1.3.5.3.8.5.3.5.',
    drums: '................',
  },
  // Climbing the Crooked Spire: a marching minor tune.
  spire: {
    bpm: 112,
    scale: 'A B C D E F G',
    chords: ['Am', 'Am', 'F', 'G', 'Am', 'C', 'F', 'E'],
    lead: [
      'E5 - - D5 C5 - A4 - C5 - - D5 E5 - - -',
      'A5 - - G5 E5 - C5 - E5 - - - - - D5 C5',
      'A4 - - C5 F5 - - E5 F5 - A5 - - - G5 F5',
      'D5 - - B4 G4 - B4 - D5 - - - G5 - - -',
      'E5 - - D5 C5 - A4 - C5 - - D5 E5 - - -',
      'G5 - - E5 C5 - E5 - G5 - - - C6 - - B5',
      'A5 - - G5 F5 - - E5 F5 - C5 - - - A4 -',
      'B4 - - - E5 - - - G#5 - - - B5 - - -',
    ],
    leadWave: 'square',
    leadVol: 0.085,
    bass: 'R.R.r.R.R.R.r.5.',
    arp: '1.5.3.5.8.5.3.5.',
    drums: 'k.h.s.h.k.h.s.h.',
  },
  // Climbing the second tower: lower, slower, uneasy.
  fangs: {
    bpm: 100,
    scale: 'D E F G A Bb C',
    chords: ['Dm', 'Dm', 'Bb', 'A', 'Dm', 'Gm', 'Bb', 'A'],
    lead: [
      'D5 - - - F5 - E5 - D5 - - - A4 - - -',
      'D5 - E5 - F5 - - - A5 - - - - - G5 -',
      'F5 - - - D5 - - - Bb4 - - - D5 - F5 -',
      'E5 - - - C#5 - - - A4 - - - C#5 - E5 -',
      'F5 - - - A5 - G5 - F5 - - - D5 - - -',
      'G5 - - - Bb5 - A5 - G5 - - - D5 - - -',
      'F5 - - - D5 - - - F5 - - - Bb5 - - A5',
      'A5 - - - E5 - - - C#5 - - - E5 - - -',
    ],
    leadWave: 'square',
    leadVol: 0.08,
    bass: 'R-----R.r-----5.',
    arp: '1.3.5.8.5.3.1.3.',
    drums: 'k.....h.s.....h.',
  },
  // The Drowned Beacon: a rolling sea song in E minor, swaying on the bass.
  beacon: {
    bpm: 96,
    scale: 'E F# G A B C D',
    chords: ['Em', 'C', 'G', 'D', 'Em', 'Am', 'B', 'Em'],
    lead: [
      'E5 - - B4 G4 - B4 - E5 - - F#5 G5 - F#5 E5',
      'E5 - - D5 C5 - - - G4 - - A4 B4 - C5 -',
      'D5 - - - B4 - G4 - B4 - - - D5 - G5 -',
      'F#5 - - E5 D5 - - - A4 - - - F#4 - A4 -',
      'G5 - - F#5 E5 - - - B4 - - - E5 - G5 -',
      'A5 - - G5 E5 - - - C5 - - - E5 - D5 C5',
      'B4 - - - D#5 - - - F#5 - - - D#5 - B4 -',
      'E5 - - - - - - - B4 - - - G4 - - -',
    ],
    leadWave: 'triangle',
    leadVol: 0.12,
    bass: 'R--5--R--5--R-5-',
    arp: '1..5..8..5..3.5.',
    drums: 'k.....h.k.s...h.',
  },
  // The Hanging Ziggurat: a desert mode, the raised third over E and the half step above it.
  ziggurat: {
    bpm: 104,
    scale: 'E F G# A B C D',
    chords: ['E', 'F', 'E', 'Dm', 'Am', 'Dm', 'F', 'E'],
    lead: [
      'E5 - F5 - G#5 - - F5 E5 - - - B4 - - -',
      'F5 - - E5 F5 - A5 - C6 - - - A5 - G#5 F5',
      'G#5 - - - F5 - E5 - B4 - - C5 B4 - G#4 -',
      'A4 - - - D5 - - E5 F5 - - - E5 - D5 -',
      'C5 - - B4 A4 - - - E5 - - - A5 - - -',
      'D5 - - E5 F5 - - - A5 - G#5 - F5 - E5 -',
      'C5 - - - F5 - - - A5 - - - C6 - - -',
      'B5 - - - G#5 - - - E5 - - - . . . .',
    ],
    leadWave: 'triangle',
    leadVol: 0.12,
    bass: 'R...R...5...R.5.',
    arp: '1.3.5.3.1.3.5.8.',
    drums: 'k..hk.s.k..hk.s.',
  },
  // The Starless Needle: slow and wide open, notes left hanging in the dark.
  needle: {
    bpm: 88,
    scale: 'B C# D E F# G A',
    chords: ['Bm', 'G', 'D', 'A', 'Bm', 'Em', 'F#', 'Bm'],
    lead: [
      'F#5 - - - - - - - D5 - - - B4 - - -',
      'B4 - - - D5 - - - G5 - - - F#5 - E5 -',
      'F#5 - - - A5 - - - D5 - - - - - E5 -',
      'E5 - - - C#5 - - - A4 - - - - - - -',
      'D5 - - - F#5 - - - B5 - - - A5 - F#5 -',
      'G5 - - - E5 - - - B4 - - - - - D5 -',
      'C#5 - - - F#5 - - - A#4 - - - C#5 - - -',
      'B4 - - - - - - - . . . . . . . .',
    ],
    leadWave: 'triangle',
    leadVol: 0.11,
    bass: 'R-------5-------',
    arp: '1...5...8...5...',
    drums: '....h.......h...',
  },
  // Meditating on top of the tower: slow, long breaths of melody over held chords, no drums.
  meditation: {
    bpm: 60,
    scale: 'D E F G A B C',
    chords: ['Dm', 'F', 'C', 'G', 'Dm', 'Am', 'C', 'Dm'],
    lead: [
      'A4 - - - - - - - D5 - - - - - E5 -',
      'F5 - - - - - - - C5 - - - - - . .',
      'E5 - - - - - G5 - - - - - - - . .',
      'D5 - - - - - - - B4 - - - - - - -',
      'F5 - - - E5 - - - D5 - - - - - A4 -',
      'C5 - - - - - - - E5 - - - D5 - - -',
      'G4 - - - - - - - E5 - - - - - D5 -',
      'D5 - - - - - - - - - - - . . . .',
    ],
    leadWave: 'sine',
    leadVol: 0.1,
    bass: 'R---------------',
    arp: '1...5...8...5...',
    drums: '................',
  },
  // A boss: fast, falling a step every two bars and never quite resolving.
  boss: {
    bpm: 138,
    scale: 'A B C D E F G',
    chords: ['Am', 'Am', 'G', 'G', 'F', 'F', 'E', 'E'],
    lead: [
      'A4 . A4 C5 E5 . E5 C5 A4 . A4 C5 E5 - A5 -',
      'E5 - D5 C5 A4 - C5 - E5 - - - A5 - - -',
      'G4 . G4 B4 D5 . D5 B4 G4 . G4 B4 D5 - G5 -',
      'D5 - C5 B4 G4 - B4 - D5 - - - G5 - - -',
      'F4 . F4 A4 C5 . C5 A4 F4 . F4 A4 C5 - F5 -',
      'C5 - B4 A4 F4 - A4 - C5 - - - F5 - - -',
      'E4 . E4 G#4 B4 . B4 G#4 E4 . E4 G#4 B4 - E5 -',
      'B4 - C5 B4 G#4 - B4 - E5 - - - G#5 - B5 -',
    ],
    leadWave: 'square',
    leadVol: 0.085,
    bass: 'R.R.r.R.R.R.r.R.',
    arp: '1358531513585315',
    drums: 'k.h.s.hkk.h.s.hh',
  },
};

/* ------------------------------------------------------------------ */
/* Notes and chords                                                    */
/* ------------------------------------------------------------------ */

const SEMITONE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Pitch class (0 to 11) of a note name without its octave, like `G#` or `Bb`. */
export function pitchClass(name: string): number {
  const base = SEMITONE[name[0]];
  if (base === undefined) throw new Error(`not a note: ${name}`);
  const shift = name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0;
  return (base + shift + 12) % 12;
}

/** MIDI number of a note like `A4` (69) or `C#5`. */
export function midi(note: string): number {
  const match = /^([A-G][#b]?)(\d)$/.exec(note);
  if (!match) throw new Error(`not a note: ${note}`);
  return pitchClass(match[1]) + 12 * (Number(match[2]) + 1);
}

export function frequency(midiNumber: number): number {
  return 440 * Math.pow(2, (midiNumber - 69) / 12);
}

/** The three notes of a chord like `Am` or `Bb`, as semitones above its root. */
function chordShape(chord: string): { root: number; thirds: number[] } {
  const minor = chord.endsWith('m');
  return { root: pitchClass(minor ? chord.slice(0, -1) : chord), thirds: minor ? [0, 3, 7] : [0, 4, 7] };
}

/** Pitch classes of a chord's notes. */
export function chordTones(chord: string): number[] {
  const { root, thirds } = chordShape(chord);
  return thirds.map((t) => (root + t) % 12);
}

/** The lowest MIDI note at or above `floor` with the given pitch class. */
function above(floor: number, pc: number): number {
  return floor + ((pc - floor) % 12 + 12) % 12;
}

/* ------------------------------------------------------------------ */
/* From a tune to notes on a timeline                                  */
/* ------------------------------------------------------------------ */

export type Voice = 'lead' | 'bass' | 'arp' | 'kick' | 'snare' | 'hat';

export interface NoteEvent {
  voice: Voice;
  /** MIDI pitch; unused for drums. */
  midi: number;
  /** How long it sounds, in steps. */
  steps: number;
}

const DRUM: Record<string, Voice> = { k: 'kick', s: 'snare', h: 'hat' };

/** Count the `-` holds after position `i`. */
function held(tokens: string[], i: number): number {
  let n = 1;
  while (i + n < tokens.length && tokens[i + n] === '-') n++;
  return n;
}

/** Everything that starts on each step of the tune, in order: `bars x 16` lists. */
export function tuneSteps(tune: Tune): NoteEvent[][] {
  const out: NoteEvent[][] = [];
  tune.chords.forEach((chord, bar) => {
    const { root, thirds } = chordShape(chord);
    // Bass roots sit between D2 and C#3, the arpeggio an octave and a bit above.
    const bassRoot = above(38, root);
    const arpRoot = above(52, root);
    const lead = tune.lead[bar].trim().split(/\s+/);
    const bass = [...tune.bass];
    for (let step = 0; step < STEPS; step++) {
      const events: NoteEvent[] = [];
      const note = lead[step];
      if (note && note !== '-' && note !== '.') events.push({ voice: 'lead', midi: midi(note), steps: held(lead, step) });
      const b = bass[step];
      if (b === 'R' || b === 'r' || b === '5') events.push({ voice: 'bass', midi: bassRoot + (b === 'r' ? 12 : b === '5' ? 7 : 0), steps: held(bass, step) });
      const a = tune.arp[step];
      if (a === '1' || a === '3' || a === '5' || a === '8') events.push({ voice: 'arp', midi: arpRoot + (a === '8' ? 12 : thirds[a === '1' ? 0 : a === '3' ? 1 : 2]), steps: 1 });
      const d = DRUM[tune.drums[step]];
      if (d) events.push({ voice: d, midi: 0, steps: 1 });
      out.push(events);
    }
  });
  return out;
}

/** Seconds per step. */
export function stepSeconds(tune: Tune): number {
  return 60 / tune.bpm / 4;
}

/* ------------------------------------------------------------------ */
/* Which tune, and how loud                                            */
/* ------------------------------------------------------------------ */

/**
 * The tune for the moment: the meditation tune while the climber meditates,
 * the gate theme on the menus and at the gate, the
 * tower's own theme on the climb, the boss theme from the moment the climber
 * walks into a boss room, and nothing over the fall and the clear, which
 * have their own sounds.
 */
export function tuneFor(screen: string, run: Run | null, meditating = false): TuneId | null {
  if (meditating && screen === 'main') return 'meditation';
  if (screen !== 'main' || !run || run.phase === 'gate') return 'gate';
  if (run.phase === 'dead' || run.phase === 'victory') return null;
  const tower = TOWERS[run.towerId];
  const room = tower?.floors[run.floor]?.rooms[run.room];
  const theme = run.enemy?.boss || (room?.type === 'boss' && run.phase !== 'intro') ? 'boss' : (tower?.theme ?? 'spire');
  // Every tower has its own theme, named like the tower's look; a blood tower plays it under the moon.
  return tower?.moon ? `moon-${theme}` : theme;
}

/** Loudest the music bus ever gets, with the slider at 100. */
const MUSIC_TOP = 0.9;

/** Gain of the music for a slider position from 0 to 100. Squared, so the slider feels even to the ear. */
export function musicGain(on: boolean, volume: number): number {
  if (!on) return 0;
  const v = Math.max(0, Math.min(100, volume)) / 100;
  return v * v * MUSIC_TOP;
}

/* ------------------------------------------------------------------ */
/* The Blood Moon's tunes (after the note helpers they use)           */
/* ------------------------------------------------------------------ */

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** How far the Blood Moon lowers a tower's tune, in semitones, and how much slower it plays. */
const MOON_SHIFT = -2;
const MOON_PACE = 0.9;
/** The lowest note a lead plays (E4). */
const LEAD_LOW = 64;

/** A note name (`A4`, `C#5`) or a bare pitch class (`F`, `Bb`) moved by `shift` semitones. */
function moved(note: string, shift: number): string {
  const octave = /\d$/.test(note);
  if (!octave) return NOTE_NAMES[(pitchClass(note) + shift + 120) % 12];
  const m = midi(note) + shift;
  return `${NOTE_NAMES[m % 12]}${Math.floor(m / 12) - 1}`;
}

/** A tower's tune under the Blood Moon (docs/specs/blood-moon.md, B15): the same tune a step lower and slower. */
export function moonTune(t: Tune): Tune {
  return {
    ...t,
    bpm: Math.round(t.bpm * MOON_PACE),
    scale: t.scale.split(' ').map((n) => moved(n, MOON_SHIFT)).join(' '),
    chords: t.chords.map((c) => (c.endsWith('m') ? `${moved(c.slice(0, -1), MOON_SHIFT)}m` : moved(c, MOON_SHIFT))),
    // A note the step takes under the lead's range (E4) goes up an octave: the same note of the key.
    lead: t.lead.map((bar) => bar.trim().split(/\s+/).map((n) => (n === '-' || n === '.' ? n : moved(n, midi(n) + MOON_SHIFT < LEAD_LOW ? MOON_SHIFT + 12 : MOON_SHIFT))).join(' ')),
  };
}

const THEMES = ['spire', 'fangs', 'beacon', 'ziggurat', 'needle', 'boss'] as const satisfies readonly (TowerTheme | 'boss')[];

export const TUNES: Record<TuneId, Tune> = {
  ...PALE_TUNES,
  ...(Object.fromEntries(THEMES.map((t) => [`moon-${t}`, moonTune(PALE_TUNES[t])])) as Record<MoonTuneId, Tune>),
};

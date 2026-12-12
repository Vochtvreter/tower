import { describe, expect, it } from 'vitest';
import { beginClimb, chooseClass, enterTower, newGame, step } from './game/sim';
import { TOWERS, SET_ONE_ORDER, SET_TWO_ORDER } from './game/data';
import { STEPS, TUNES, chordTones, frequency, midi, musicGain, pitchClass, stepSeconds, tuneFor, tuneSteps } from './tunes';

describe('notes', () => {
  it('are read from their names', () => {
    expect(midi('A4')).toBe(69);
    expect(midi('C5')).toBe(72);
    expect(midi('G#4')).toBe(68);
    expect(midi('Bb4')).toBe(70);
    expect(frequency(69)).toBe(440);
    expect(frequency(81)).toBeCloseTo(880);
    expect(() => midi('H4')).toThrow();
  });

  it('make up chords', () => {
    expect(chordTones('Am')).toEqual([9, 0, 4]);
    expect(chordTones('E')).toEqual([4, 8, 11]);
    expect(chordTones('Bb')).toEqual([10, 2, 5]);
  });
});

describe.each(Object.entries(TUNES))('the %s tune', (_name, tune) => {
  const bars = tune.chords.length;
  const leads = tune.lead.map((bar) => bar.trim().split(/\s+/));

  it('is written on a full grid: a melody line per chord, sixteen steps to every bar', () => {
    expect(tune.lead).toHaveLength(bars);
    for (const bar of leads) expect(bar).toHaveLength(STEPS);
    for (const pattern of [tune.bass, tune.arp, tune.drums]) expect(pattern).toHaveLength(STEPS);
    expect(tuneSteps(tune)).toHaveLength(bars * STEPS);
  });

  it('keeps its melody in key: every note is in the scale or in the chord under it', () => {
    const scale = tune.scale.split(' ').map(pitchClass);
    leads.forEach((bar, i) => {
      const allowed = new Set([...scale, ...chordTones(tune.chords[i])]);
      for (const note of bar) {
        if (note === '-' || note === '.') continue;
        expect(allowed.has(midi(note) % 12), `${note} over ${tune.chords[i]} in bar ${i + 1}`).toBe(true);
      }
    });
  });

  it('lands on a note of the chord at the start and the middle of every bar', () => {
    leads.forEach((bar, i) => {
      const tones = chordTones(tune.chords[i]);
      for (const at of [0, 8]) {
        // The note sounding on this step: the one that started here, or the one still held.
        let j = at;
        while (j > 0 && bar[j] === '-') j--;
        if (bar[j] === '.' || bar[j] === '-') continue;
        expect(tones.includes(midi(bar[j]) % 12), `${bar[j]} over ${tune.chords[i]} on step ${at + 1} of bar ${i + 1}`).toBe(true);
      }
    });
  });

  it('stays in a comfortable range and never holds a note past the bar', () => {
    const steps = tuneSteps(tune);
    steps.forEach((events, i) => {
      for (const e of events) {
        expect((i % STEPS) + e.steps, `step ${i}`).toBeLessThanOrEqual(STEPS);
        if (e.voice === 'lead') expect(e.midi).toBeGreaterThanOrEqual(midi('E4'));
        if (e.voice === 'lead') expect(e.midi).toBeLessThanOrEqual(midi('C6'));
        if (e.voice === 'bass') expect(e.midi).toBeLessThanOrEqual(midi('C4'));
      }
    });
    // Something starts on the first step, and the loop is neither a blink nor a slog.
    expect(steps[0].length).toBeGreaterThan(0);
    const seconds = steps.length * stepSeconds(tune);
    expect(seconds).toBeGreaterThan(10);
    expect(seconds).toBeLessThan(40);
  });
});

describe('the tune for the moment', () => {
  function atGate() {
    const g = newGame(42);
    chooseClass(g, 'knight');
    enterTower(g);
    return g;
  }

  it('is the gate theme on the menus and at the gate', () => {
    const g = atGate();
    expect(tuneFor('class', null)).toBe('gate');
    expect(tuneFor('towers', g.run)).toBe('gate');
    expect(tuneFor('main', g.run)).toBe('gate');
  });

  it('is the tower\'s own theme on the climb, and nothing over the fall', () => {
    const g = atGate();
    beginClimb(g);
    expect(tuneFor('main', g.run)).toBe('spire');
    for (let t = 0; t < 600 && g.run!.phase !== 'dead'; t += 0.05) step(g, 0.05);
    expect(g.run!.phase).toBe('dead');
    expect(tuneFor('main', g.run)).toBeNull();

    // The second tower has its own theme.
    const other = atGate();
    beginClimb(other);
    other.run!.towerId = 'fangs';
    expect(tuneFor('main', other.run)).toBe('fangs');
    // So does every tower after it.
    const themes = new Set<string>();
    // (The summit wears the Needle's theme until it has a tune of its own.)
    for (const id of SET_ONE_ORDER) {
      other.run!.towerId = id;
      const tune = tuneFor('main', other.run)!;
      expect(TUNES[tune], id).toBeDefined();
      themes.add(tune);
    }
    expect(themes.size).toBe(SET_ONE_ORDER.length);
    // A blood tower plays its pale tower's tune under the moon: a step lower and slower.
    for (const id of SET_TWO_ORDER) {
      other.run!.towerId = id;
      const tune = tuneFor('main', other.run)!;
      expect(tune, id).toBe(`moon-${TOWERS[id].theme}`);
      expect(TUNES[tune].bpm).toBeLessThan(TUNES[TOWERS[id].theme].bpm);
      expect(midi(TUNES[tune].lead[0].split(' ')[0])).toBe(midi(TUNES[TOWERS[id].theme].lead[0].split(' ')[0]) - 2);
    }
  });

  it('is the meditation tune while the climber meditates', () => {
    const g = atGate();
    expect(tuneFor('main', g.run, true)).toBe('meditation');
    expect(tuneFor('main', g.run, false)).toBe('gate');
  });

  it('turns to the boss theme when the climber walks into the boss room', () => {
    const g = atGate();
    beginClimb(g);
    const run = g.run!;
    const tower = TOWERS[run.towerId];
    run.floor = tower.floors.length - 1;
    run.room = tower.floors[run.floor].rooms.findIndex((r) => r.type === 'boss');
    expect(run.room).toBeGreaterThanOrEqual(0);
    run.phase = 'fight';
    expect(tuneFor('main', run)).toBe('boss');
    run.phase = 'victory';
    expect(tuneFor('main', run)).toBeNull();
  });
});

describe('music volume', () => {
  it('is silent when music is off or the slider is at 0, and rises with the slider', () => {
    expect(musicGain(false, 100)).toBe(0);
    expect(musicGain(true, 0)).toBe(0);
    expect(musicGain(true, 25)).toBeGreaterThan(0);
    expect(musicGain(true, 50)).toBeGreaterThan(musicGain(true, 25));
    expect(musicGain(true, 100)).toBeGreaterThan(musicGain(true, 50));
    expect(musicGain(true, 100)).toBeLessThanOrEqual(1);
    expect(musicGain(true, 500)).toBe(musicGain(true, 100));
  });
});

import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, readSettings, viewAfter } from './settings';

describe('settings', () => {
  it('start with sound on and the room as the default view', () => {
    expect(DEFAULT_SETTINGS).toEqual({ sound: true, defaultView: 'room' });
  });

  it('are read back as stored, and fall back to the defaults for anything missing or odd', () => {
    expect(readSettings({ sound: false, defaultView: 'tower' })).toEqual({ sound: false, defaultView: 'tower' });
    expect(readSettings({ sound: 'no', defaultView: 'attic' })).toEqual(DEFAULT_SETTINGS);
    expect(readSettings({ sound: false })).toEqual({ sound: false, defaultView: 'room' });
    expect(readSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(readSettings('junk')).toEqual(DEFAULT_SETTINGS);
  });
});

describe('the view that follows a climb', () => {
  const room = { sound: true, defaultView: 'room' } as const;
  const tower = { sound: true, defaultView: 'tower' } as const;

  it('is the default view once the climber has stepped through the gate', () => {
    expect(viewAfter('intro', 'walk', room)).toBe('room');
    expect(viewAfter('intro', 'walk', tower)).toBe('tower');
  });

  it('is always the tower back at the gate, where the result is shown', () => {
    expect(viewAfter('dead', 'gate', room)).toBe('tower');
    expect(viewAfter('fight', 'gate', room)).toBe('tower');
    expect(viewAfter('victory', 'gate', tower)).toBe('tower');
  });

  it('is left alone for the rest of the climb, so a view the player picked sticks', () => {
    expect(viewAfter('gate', 'intro', room)).toBeNull();
    expect(viewAfter('walk', 'fight', tower)).toBeNull();
    expect(viewAfter('fight', 'walk', room)).toBeNull();
    expect(viewAfter('fight', 'climb', tower)).toBeNull();
    expect(viewAfter('fight', 'fight', room)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, readSettings, viewAfter } from './settings';

describe('settings', () => {
  it('start with sound and music on, music at half volume, the room as the default view, smooth motion, the enhanced graphics and usage data on', () => {
    expect(DEFAULT_SETTINGS).toEqual({ sound: true, music: true, musicVolume: 50, defaultView: 'room', motion: 'smooth', faceoff: 'first', numbers: 'all', graphics: 'enhanced', usage: true });
  });

  it('start usage data off when the browser asks not to be tracked, unless the player switched it on', () => {
    expect(readSettings({}, true).usage).toBe(false);
    expect(readSettings({ usage: true }, true).usage).toBe(true);
    expect(readSettings({ usage: false }).usage).toBe(false);
  });

  it('are read back as stored, and fall back to the defaults for anything missing or odd', () => {
    const mine = { sound: false, music: false, musicVolume: 20, defaultView: 'tower', motion: 'light', faceoff: 'never', numbers: 'crits', graphics: 'classic', usage: false };
    expect(readSettings(mine)).toEqual(mine);
    expect(readSettings({ sound: 'no', music: 1, musicVolume: 'loud', defaultView: 'attic', motion: 'fast', faceoff: 'sometimes', numbers: 'few', graphics: 'shiny', usage: 'yes' })).toEqual(DEFAULT_SETTINGS);
    expect(readSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(readSettings('junk')).toEqual(DEFAULT_SETTINGS);
  });

  it('keep what an older version stored and add the defaults since to it', () => {
    expect(readSettings({ sound: false, defaultView: 'tower' })).toEqual({ sound: false, music: true, musicVolume: 50, defaultView: 'tower', motion: 'smooth', faceoff: 'first', numbers: 'all', graphics: 'enhanced', usage: true });
  });

  it("start smooth whatever the earlier frameRate setting held", () => {
    expect(readSettings({ frameRate: 30 }).motion).toBe('smooth');
  });

  it('keep the music volume a whole number from 0 to 100', () => {
    expect(readSettings({ musicVolume: 140 }).musicVolume).toBe(100);
    expect(readSettings({ musicVolume: -5 }).musicVolume).toBe(0);
    expect(readSettings({ musicVolume: 32.6 }).musicVolume).toBe(33);
    expect(readSettings({ musicVolume: NaN }).musicVolume).toBe(50);
  });
});

describe('the view that follows a climb', () => {
  const room = { ...DEFAULT_SETTINGS, defaultView: 'room' } as const;
  const tower = { ...DEFAULT_SETTINGS, defaultView: 'tower' } as const;

  it('is the default view once the climber has stepped through the gate', () => {
    expect(viewAfter('intro', 'walk', room)).toBe('room');
    expect(viewAfter('intro', 'walk', tower)).toBe('tower');
  });

  it('is the view the player last picked, once they have picked one', () => {
    expect(viewAfter('intro', 'walk', room, 'tower')).toBe('tower');
    expect(viewAfter('intro', 'walk', tower, 'room')).toBe('room');
  });

  it('stays where it is back at the gate: both views show it', () => {
    expect(viewAfter('dead', 'gate', room)).toBeNull();
    expect(viewAfter('fight', 'gate', room, 'tower')).toBeNull();
    expect(viewAfter('victory', 'gate', tower)).toBeNull();
  });

  it('is left alone for the rest of the climb, so a view the player picked sticks', () => {
    expect(viewAfter('gate', 'intro', room)).toBeNull();
    expect(viewAfter('walk', 'fight', tower)).toBeNull();
    expect(viewAfter('fight', 'walk', room)).toBeNull();
    expect(viewAfter('fight', 'climb', tower)).toBeNull();
    expect(viewAfter('fight', 'fight', room)).toBeNull();
  });
});

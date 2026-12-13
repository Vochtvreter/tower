// Every monster has a pose for its moon move, and each pose moves the figure and leaves it at rest.
import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../game/data';
import { play, REST } from './anim';
import { moonPose } from './moonPose';

describe('moon move poses', () => {
  it('gives every monster a pose that moves it and ends at rest', () => {
    for (const type of Object.keys(ENEMIES)) {
      for (const landed of [false, true]) {
        const c = moonPose(type, landed);
        expect(c, type).toBeTruthy();
        const mid = play(c!, c!.dur * 0.4, 1);
        expect(mid, type).not.toBeNull();
        expect(mid, type).not.toEqual(REST);
        // once it has played, it no longer holds the figure
        expect(play(c!, c!.dur + 0.05, 1), type).toBeNull();
      }
    }
  });

  it('plays at the game speed and has nothing for a type it does not know', () => {
    const c = moonPose('slime')!;
    expect(play(c, c.dur * 0.6, 2)).toBeNull();
    expect(moonPose('nothing')).toBeUndefined();
  });
});

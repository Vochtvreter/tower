import { describe, expect, it } from 'vitest';
import type { Fx } from '../game/types';
import { floatReach, floatRise, floatSize } from '../render/effects';
import { addFloats, fadeFloats, newFloats, PORTRAIT_FOE_PLATE, PORTRAIT_HERO_PLATE, plateBand, settleFloats } from './floats';
import { ENEMY_MID, HERO_X } from './climbView';
import css from '../styles.css?raw';
import type { Float, Floats } from './floats';

const SLIME = { type: 'slime', boss: false, elite: false } as never;
let id = 0;
const fx = (target: Fx['target'], kind: Fx['kind'], text: string, at = 0): Fx => ({ id: ++id, target, kind, text, at });
/** Where a float's middle stands now, as drawn. */
const yOf = (f: Float, now: number) => f.top + floatRise(f.kind, (now - f.at) / 1000) - f.lift + floatSize(f.kind) / 2;
const live = (s: Floats, group: string) => s.list.filter((f) => f.group === group && !f.fading);

describe('floating numbers', () => {
  it('stack the enemy’s hits so that none crosses another, at every frame', () => {
    const s = newFloats();
    let now = 1000;
    for (let frame = 0; frame < 400; frame++) {
      now += 1000 / 60;
      if (frame % 19 === 0) addFloats(s, [fx('enemy', frame % 38 ? 'crit' : 'dmg', frame % 38 ? `${frame}!` : `${frame}`, frame)], SLIME, now, 1);
      settleFloats(s, now);
      s.list = s.list.filter((f) => (now - f.at) / 1000 < f.life);
      // a push takes a few frames: judge once the newest has popped
      const shown = live(s, 'foe').filter((f) => now - f.born > 100);
      for (let i = 1; i < shown.length; i++) {
        const [older, newer] = [shown[i - 1], shown[i]];
        const room = (floatSize(older.kind) + floatSize(newer.kind)) / 2;
        expect(yOf(newer, now) - yOf(older, now), `frame ${frame}`).toBeGreaterThanOrEqual(room);
      }
      expect(live(s, 'foe').length).toBeLessThanOrEqual(3);
    }
  });

  it('keep the whole column, fading ones too, inside the band the bolt passes behind', () => {
    for (const enemy of [SLIME, { type: 'skeleton', boss: false, elite: false } as never]) {
      const [bandTop] = plateBand(enemy);
      for (const speed of [1, 4]) {
        const s = newFloats();
        let now = 1000;
        for (let frame = 0; frame < 600; frame++) {
          now += 1000 / 60;
          // hits, crits and words as fast as a climber lands them, at 1x and at 4x
          if (frame % 7 === 0) addFloats(s, [fx('enemy', frame % 14 ? 'crit' : 'dmg', `${frame}${frame % 14 ? '!' : ''}`, frame)], enemy, now, speed);
          if (frame % 23 === 0) addFloats(s, [fx('enemy', 'status', frame % 46 ? 'Glass' : 'Shattered', frame)], enemy, now, speed);
          settleFloats(s, now);
          s.list = s.list.filter((f) => (now - f.at) / 1000 < f.life);
          for (const f of s.list.filter((x) => x.group === 'foe' || x.group === 'foeWord')) {
            const top = f.top + floatRise(f.kind, (now - f.at) / 1000) - f.lift;
            expect(top, `frame ${frame} at ${speed}x`).toBeGreaterThanOrEqual(bandTop);
          }
          expect(live(s, 'foe').length).toBeLessThanOrEqual(speed >= 4 ? 2 : 3);
        }
      }
    }
  });

  it('stand every number over the enemy clear of its plate, popped at its biggest', () => {
    for (const enemy of [SLIME, { type: 'skeleton', boss: false, elite: false } as never]) {
      const plateTop = plateBand(enemy)[1] - 4 - 32;
      for (const kind of ['dmg', 'big', 'crit'] as const) {
        const s = newFloats();
        addFloats(s, [fx('enemy', kind, kind === 'crit' ? '999!' : '999')], enemy, 1000, 1);
        const f = s.list[0];
        expect(f.top + floatReach(kind), kind).toBeLessThanOrEqual(plateTop);
      }
    }
    // the crit's pop is a third bigger than its size: its reach counts it
    expect(floatReach('crit')).toBeGreaterThan(floatSize('crit') * 1.35);
  });

  it('never print a fading number over the next one, at 4x', () => {
    const s = newFloats();
    let now = 1000;
    for (let frame = 0; frame < 600; frame++) {
      now += 1000 / 60;
      if (frame % 9 === 0) addFloats(s, [fx('enemy', frame % 18 ? 'crit' : 'dmg', `${frame}${frame % 18 ? '!' : ''}`, frame)], SLIME, now, 4);
      settleFloats(s, now);
      s.list = s.list.filter((f) => (now - f.at) / 1000 < f.life);
      const drawn = s.list.filter((f) => f.group === 'foe' && now - f.born > 100).sort((a, b) => yOf(a, now) - yOf(b, now));
      for (let i = 1; i < drawn.length; i++) {
        const room = (floatSize(drawn[i - 1].kind) + floatSize(drawn[i].kind)) / 2;
        expect(yOf(drawn[i], now) - yOf(drawn[i - 1], now), `frame ${frame}`).toBeGreaterThanOrEqual(room * 0.9);
      }
    }
  });

  it('add up hits that land together at 2x and 4x, and keep them apart at 1x', () => {
    const fast = newFloats();
    addFloats(fast, [fx('enemy', 'dmg', '120')], SLIME, 1000, 4);
    addFloats(fast, [fx('enemy', 'crit', '300!')], SLIME, 1100, 4);
    expect(fast.list.map((f) => f.text)).toEqual(['420!']);
    expect(fast.list[0].kind).toBe('crit');
    // past the window, a new number
    addFloats(fast, [fx('enemy', 'dmg', '5')], SLIME, 1700, 4);
    expect(fast.list.map((f) => f.text)).toEqual(['420!', '5']);

    const slow = newFloats();
    addFloats(slow, [fx('enemy', 'dmg', '120')], SLIME, 1000, 1);
    addFloats(slow, [fx('enemy', 'dmg', '30')], SLIME, 1100, 1);
    expect(slow.list.map((f) => f.text)).toEqual(['120', '30']);
    // in one frame, even at 1x
    addFloats(slow, [fx('enemy', 'dmg', '7'), fx('enemy', 'dmg', '8')], SLIME, 1200, 1);
    expect(slow.list.map((f) => f.text)).toEqual(['120', '30', '15']);
    // the climber's wounds keep their sign
    addFloats(slow, [fx('hero', 'hurt', '40'), fx('hero', 'hurt', '2!')], SLIME, 1300, 1);
    expect(live(slow, 'hero').map((f) => f.text)).toEqual(['-42!']);
  });

  it('say a word once: a word still floating starts over, and the words of one blow share a line', () => {
    const s = newFloats();
    addFloats(s, [fx('enemy', 'status', 'Enraged')], SLIME, 1000, 4);
    addFloats(s, [fx('enemy', 'status', 'Enraged')], SLIME, 1400, 4);
    expect(live(s, 'foeWord').map((f) => [f.text, f.at])).toEqual([['Enraged', 1400]]);
    addFloats(s, [fx('hero', 'block', 'Glass', 3), fx('hero', 'hurt', '50', 3), fx('hero', 'block', 'Blocked 2159', 3)], SLIME, 1500, 4);
    expect(live(s, 'heroWord').map((f) => f.text)).toEqual(['Glass · Blocked 2159']);
    // the climber's words end clear of its plate, growing to the left
    expect(live(s, 'heroWord')[0].align).toBe(1);
  });

  it('never float a word the enemy’s plate already shows', () => {
    const s = newFloats();
    addFloats(s, [fx('enemy', 'status', 'Wounded'), fx('enemy', 'status', 'Cowed'), fx('enemy', 'status', 'Burning')], SLIME, 1000, 1);
    expect(s.list).toEqual([]);
  });

  it('put at most two words of a blow on one line', () => {
    const s = newFloats();
    addFloats(s, [fx('hero', 'block', 'Blocked 97', 5), fx('hero', 'status', 'Bulwark', 5), fx('hero', 'status', 'Second Wind', 5)], SLIME, 1000, 1);
    expect(live(s, 'heroWord').map((f) => f.text)).toEqual(['Blocked 97 · Bulwark', 'Second Wind']);
  });

  it('never float a word the climber plate shows', () => {
    const s = newFloats();
    addFloats(s, [fx('hero', 'status', 'Poisoned', 5), fx('hero', 'block', 'Blocked 9', 5)], SLIME, 1000, 1);
    expect(live(s, 'heroWord').map((f) => f.text)).toEqual(['Blocked 9']);
  });

  it('float gold apart from the hits, and nothing over the enemy once there is none or the climber leaves', () => {
    const s = newFloats();
    addFloats(s, [fx('enemy', 'dmg', '9'), fx('enemy', 'gold', '+45')], SLIME, 1000, 1);
    expect(live(s, 'loot').map((f) => f.text)).toEqual(['+45']);
    expect(live(s, 'foe').map((f) => f.text)).toEqual(['9']);
    const empty = newFloats();
    addFloats(empty, [fx('enemy', 'gold', '+5'), fx('enemy', 'dmg', '111'), fx('hero', 'heal', '+3')], null, 1000, 1);
    expect(empty.list.filter((f) => !f.fading).map((f) => f.text)).toEqual(['+3']);
    const leaving = newFloats();
    addFloats(leaving, [fx('enemy', 'gold', '+22')], SLIME, 1000, 1, true);
    expect(leaving.list.every((f) => f.fading)).toBe(true);
  });

  it('fade every float when the room changes', () => {
    const s = newFloats();
    addFloats(s, [fx('enemy', 'dmg', '1'), fx('hero', 'heal', '+2'), fx('enemy', 'gold', '+3')], SLIME, 1000, 1);
    fadeFloats(s, 1200);
    expect(s.list.every((f) => f.fading)).toBe(true);
  });

  it('keep the column off the plates of a pack standing behind the enemy (Blood Moon round 1)', () => {
    const BAT = { type: 'bat', boss: false, elite: false } as never;
    const alone = newFloats();
    addFloats(alone, [fx('enemy', 'crit', '106891!')], BAT, 1000, 1);
    // alone, a flyer's column stands beside it, where the next of a pack would stand
    expect(alone.list[0].left).toBeGreaterThan(ENEMY_MID + 64);
    const pack = newFloats();
    addFloats(pack, [fx('enemy', 'crit', '106891!')], BAT, 1000, 1, false, { pack: true });
    // in a pack, over its own plate, ending inside its right edge and growing toward the climber
    expect(pack.list[0].align).toBe(1);
    expect(pack.list[0].left).toBeLessThanOrEqual(ENEMY_MID + 62);
    expect(pack.list[0].top + floatReach('crit')).toBeLessThanOrEqual(plateBand(BAT, { pack: true })[1] - 4 - 32);
    // a boss leaves no room over its plate: beside it, on the climber's side
    const boss = newFloats();
    addFloats(boss, [fx('enemy', 'crit', '106891!')], { type: 'warden', boss: true, elite: false } as never, 1000, 1, false, { pack: true });
    expect(boss.list[0].align).toBe(1);
    expect(boss.list[0].left).toBeLessThanOrEqual(ENEMY_MID - 120);
    expect(boss.list[0].left).toBeGreaterThan(HERO_X + 90);
  });

  it('let a word on a low-plated enemy fade before it rises into its plate (Blood Moon round 1, Max)', () => {
    const plateBottom = plateBand(SLIME)[1] - 4;
    const s = newFloats();
    let now = 1000;
    for (let frame = 0; frame < 200; frame++) {
      now += 1000 / 60;
      if (frame % 20 === 0) addFloats(s, [fx('enemy', 'status', frame % 40 ? 'Split' : 'Frozen', frame)], SLIME, now, 1);
      settleFloats(s, now);
      s.list = s.list.filter((f) => (now - f.at) / 1000 < f.life);
      for (const f of live(s, 'foeWord')) expect(f.top + floatRise(f.kind, (now - f.at) / 1000) - f.lift, `frame ${frame}`).toBeGreaterThanOrEqual(plateBottom);
    }
  });

  it('lay out around the larger plates of the portrait layout, as the stylesheet draws them', () => {
    expect(css).toContain(`.portrait .enemy-wrap > .plate { transform: translateX(-50%) scale(${PORTRAIT_FOE_PLATE});`);
    expect(css).toContain(`.portrait .hero-wrap > .plate { transform: translateX(-50%) scale(${PORTRAIT_HERO_PLATE * 1.5});`);
    const SKELETON = { type: 'skeleton', boss: false, elite: false } as never;
    const [, bottom] = plateBand(SKELETON, { portrait: true });
    const plateTop = bottom - 4 - 32 * PORTRAIT_FOE_PLATE;
    const s = newFloats();
    addFloats(s, [fx('enemy', 'crit', '999!'), fx('hero', 'block', 'Blocked 14811')], SKELETON, 1000, 1, false, { portrait: true });
    const crit = live(s, 'foe')[0];
    expect(crit.top + floatReach('crit')).toBeLessThanOrEqual(plateTop);
    // the climber's words end further left, clear of its wider plate
    const wide = newFloats();
    addFloats(wide, [fx('hero', 'block', 'Blocked 14811')], SKELETON, 1000, 1);
    expect(live(s, 'heroWord')[0].left).toBeLessThan(live(wide, 'heroWord')[0].left - 20);
  });
});

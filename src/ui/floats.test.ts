import { describe, expect, it } from 'vitest';
import type { Enemy, Fx, Run } from '../game/types';
import { FLOAT_PEAK, floatReach, floatRise, floatSize, floatWidth } from '../render/effects';
import { addFloats, fadeFloats, FOE_PLATE_W, newFloats, packPlate, PORTRAIT_FOE_PLATE, PORTRAIT_HERO_PLATE, plateBand, settleFloats, shownText, statusRowsOnPhone } from './floats';
import { foeLook } from '../render/looks';
import { ROOM_W } from './stage';
import { ENEMY_MID, HERO_X, PACK_GAP, enemyLeftOf, enemySizeOf, foeStatusWords, packGap } from './climbView';
import { FOE_PARTS, spriteArt } from './sprites';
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
    addFloats(s, [fx('hero', 'block', 'Glass', 3), fx('hero', 'hurt', '50', 3), fx('hero', 'block', 'Blocked 21', 3)], SLIME, 1500, 4);
    expect(live(s, 'heroWord').map((f) => f.text)).toEqual(['Glass · Blocked 21']);
    // the climber's words end clear of its plate, growing to the left
    expect(live(s, 'heroWord')[0].align).toBe(1);
  });

  it('never float a word the enemy’s plate already shows', () => {
    const s = newFloats();
    addFloats(s, [fx('enemy', 'status', 'Wounded'), fx('enemy', 'status', 'Cowed'), fx('enemy', 'status', 'Burning')], SLIME, 1000, 1);
    expect(s.list).toEqual([]);
  });

  it('say what the clown did to an enemy on its plate, and there only: down in place of stunned, and pied', () => {
    const run = { towerId: 'spire' } as Run;
    const enemy = { type: 'slime', stun: 0, slow: 0, frozen: 0, open: 0, weak: 0 } as Enemy;
    expect(foeStatusWords(run, enemy)).toEqual([]);
    expect(foeStatusWords(run, { ...enemy, stun: 1 })).toEqual(['Stunned']);
    expect(foeStatusWords(run, { ...enemy, stun: 1, down: 1 })).toEqual(['Down']);
    expect(foeStatusWords(run, { ...enemy, stun: 1, down: 1, blind: true })).toEqual(['Down', 'Pied']);
    // two of them share a row of an ordinary enemy's plate on a phone, as `statusRowsOnPhone` counts them: about 15 letters
    for (const two of [{ stun: 1, down: 1, blind: true }, { stun: 1, blind: true }, { slow: 1, blind: true }, { stun: 1, down: 1, slow: 1 }]) {
      const words = foeStatusWords(run, { ...enemy, ...two });
      expect(words).toHaveLength(2);
      expect(words.join(' · ').length, words.join()).toBeLessThanOrEqual(15);
    }
    const s = newFloats();
    addFloats(s, foeStatusWords(run, { ...enemy, stun: 1, down: 1, blind: true }).map((w) => fx('enemy', 'status', w)), SLIME, 1000, 1);
    expect(s.list).toEqual([]);
  });

  it('put at most two words of a blow on one line', () => {
    const s = newFloats();
    addFloats(s, [fx('hero', 'block', 'Blocked 9', 5), fx('hero', 'status', 'Bulwark', 5), fx('hero', 'status', 'Second Wind', 5)], SLIME, 1000, 1);
    expect(live(s, 'heroWord').map((f) => f.text)).toEqual(['Blocked 9 · Bulwark', 'Second Wind']);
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

  it('float a kill\'s gold from the one that fell, not the one that comes next (Blood Moon round 2, Dana)', () => {
    const BOSS = { type: 'warden', boss: true, elite: false } as never;
    const fell = newFloats();
    addFloats(fell, [fx('enemy', 'gold', '+65')], BOSS, 1000, 1, false, { dying: { id: 1, type: 'slime', elite: false, boss: false, at: 0, slot: 1 } });
    const own = newFloats();
    addFloats(own, [fx('enemy', 'gold', '+65')], { type: 'slime', boss: false, elite: false, slot: 1 } as never, 1000, 1);
    expect([fell.list[0].left, fell.list[0].top]).toEqual([own.list[0].left, own.list[0].top]);
    expect(fell.list[0].left).toBeGreaterThan(ENEMY_MID + 64);
    // and the gold before a new one in front goes
    fadeFloats(fell, 1100, 'loot');
    expect(fell.list.every((f) => f.fading)).toBe(true);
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
    const WARDEN = { type: 'warden', boss: true, elite: false } as never;
    addFloats(boss, [fx('enemy', 'crit', '106!')], WARDEN, 1000, 1, false, { pack: true });
    expect(boss.list[0].align).toBe(1);
    expect(boss.list[0].left).toBeLessThanOrEqual(ENEMY_MID);
    // and never over the climber's plate, which stands at that height: a long one grows over the boss (Blood Moon round 2, Leo)
    for (const portrait of [false, true]) {
      const long = newFloats();
      addFloats(long, [fx('enemy', 'crit', '106891!')], WARDEN, 1000, 1, false, { pack: true, portrait });
      const f = long.list[0];
      expect(f.left - floatWidth(f.kind, f.text) * FLOAT_PEAK.crit).toBeGreaterThanOrEqual(HERO_X + 48 + 62 * (portrait ? PORTRAIT_HERO_PLATE : 1));
    }
  });

  it('keep every float inside the room, popped at its biggest (Blood Moon round 2, Nico and Max)', () => {
    const BOSS = { type: 'warden', boss: true, elite: false } as never;
    const s = newFloats();
    addFloats(s, [fx('enemy', 'crit', '99999999!'), fx('hero', 'block', 'Blocked 40522', 3), fx('hero', 'ward', 'Last Vigil', 3), fx('hero', 'poison', 'Poison x12', 3)], BOSS, 1000, 1);
    for (const f of s.list) {
      const w = floatWidth(f.kind, f.text) * (f.kind === 'crit' ? FLOAT_PEAK.crit : FLOAT_PEAK.other);
      expect(f.left - f.align * w, f.text).toBeGreaterThanOrEqual(6);
      expect(f.left + (1 - f.align) * w, f.text).toBeLessThanOrEqual(ROOM_W - 6);
    }
    // a line too wide for the room left of the climber's plate splits
    expect(live(s, 'heroWord').map((f) => f.text)).toEqual(['Blocked 40522', 'Last Vigil', 'Poison x12']);
  });

  it('show a hit of a million or more to three figures, and add up the whole numbers behind it (owner\'s call O5)', () => {
    expect(['999999', '1000000', '13358880!', '-245678901', '+4500000000', 'Blocked', '12'].map(shownText)).toEqual(['999999', '1.00M', '13.4M!', '-246M', '+4.50B', 'Blocked', '12']);
    const s = newFloats();
    addFloats(s, [fx('enemy', 'dmg', '900000', 1)], SLIME, 1000, 4);
    addFloats(s, [fx('enemy', 'dmg', '650000', 2)], SLIME, 1100, 4);
    expect(live(s, 'foe').map((f) => f.text)).toEqual(['1.55M']);
  });

  it('float only the enemy numbers the player asks for (Settings, owner\'s call O4)', () => {
    const hits = () => [fx('enemy', 'dmg', '10'), fx('enemy', 'crit', '30!'), fx('enemy', 'status', 'Enraged'), fx('enemy', 'gold', '+5'), fx('hero', 'hurt', '7')];
    const texts = (numbers: 'all' | 'crits' | 'off') => {
      const s = newFloats();
      hits().forEach((h, i) => addFloats(s, [h], SLIME, 1000 + i * 500, 1, false, { numbers }));
      return s.list.map((f) => f.text).sort();
    };
    expect(texts('all')).toEqual(['+5', '-7', '10', '30!', 'Enraged']);
    expect(texts('crits')).toEqual(['+5', '-7', '30!', 'Enraged']);
    expect(texts('off')).toEqual(['+5', '-7', 'Enraged']);
  });

  it('end a fading number at once when the live column reaches it (Blood Moon round 2, Pia)', () => {
    const s = newFloats();
    let now = 1000;
    for (let frame = 0; frame < 300; frame++) {
      now += 1000 / 60;
      if (frame % 7 === 0) addFloats(s, [fx('enemy', 'crit', `${frame}!`, frame)], SLIME, now, 1);
      settleFloats(s, now);
      s.list = s.list.filter((f) => (now - f.at) / 1000 < f.life);
      const col = s.list.filter((f) => f.group === 'foe');
      for (const a of col.filter((f) => f.fading))
        for (const b of col.filter((f) => !f.fading && f.at > a.at)) expect(Math.abs(yOf(a, now) - yOf(b, now)), `frame ${frame}`).toBeGreaterThanOrEqual((floatSize(a.kind) + floatSize(b.kind)) / 2);
    }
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

  it('raise a kill’s words and gold beside the one of its pack that steps up, not on it (playtest round 3, Ada)', () => {
    const s = newFloats();
    addFloats(s, [fx('enemy', 'big', 'Reaped'), fx('enemy', 'gold', '+120')], SLIME, 1000, 1, false, { pack: true, steppedUp: true });
    for (const f of s.list) expect(f.left + (1 - f.align) * floatWidth(f.kind, f.text), f.text).toBeLessThanOrEqual(ENEMY_MID - 64);
  });

  it('keep a word on the enemy’s body under its plate while it fades (playtest round 3, Pia: "SPLIT" on the status line)', () => {
    const s = newFloats();
    let now = 1000;
    addFloats(s, [fx('enemy', 'status', 'Split')], SLIME, now, 1, false, { portrait: true });
    const word = s.list[0];
    for (let frame = 0; frame < 200; frame++) {
      now += 1000 / 60;
      // more words push it out of the stack, so it fades rising
      if (frame % 9 === 0) addFloats(s, [fx('enemy', 'status', `W${frame}`)], SLIME, now, 1, false, { portrait: true });
      settleFloats(s, now);
      if ((now - word.at) / 1000 < word.life) expect(word.top + floatRise(word.kind, (now - word.at) / 1000) - word.lift, `frame ${frame}`).toBeGreaterThanOrEqual(word.ceiling - 0.01);
    }
  });

  it('start the numbers higher on a phone when the status line wraps (playtest round 3, Pia)', () => {
    const at = (...status: string[]) => {
      const s = newFloats();
      addFloats(s, [fx('enemy', 'crit', '25610!')], { type: 'bones', boss: false, elite: false } as never, 1000, 1, false, { portrait: true, status });
      return s.list[0];
    };
    // higher over the plate as it takes a second row, on the same side; with too little room there, beside the enemy
    const [one, two, three] = [at('Stunned'), at('Stunned', 'Wounded'), at('Stunned', 'Wounded', 'Burning')];
    expect(two.top).toBeLessThan(one.top - 12);
    expect(two.left).toBe(one.left);
    expect(three.left).toBeGreaterThan(ENEMY_MID + 64);
  });

  it('count the rows of a phone’s status line as the browser wraps it (measured there, audit 2026-12-23)', () => {
    const rows = (line: string) => 1 + statusRowsOnPhone(line ? line.split(' · ') : []);
    for (const line of ['', 'Stunned', 'Wounded · Cowed', 'Frozen · Slowed', 'Cowed · Burning', 'Stunned · Cowed', 'Stone · Slowed']) expect(rows(line), line).toBe(1);
    for (const line of ['Stunned · Wounded', 'Frozen · Burning', 'Stunned · Slowed', 'Slowed · Burning', 'Stunned · Wounded · Cowed', 'Charging · Wounded']) expect(rows(line), line).toBe(2);
    for (const line of ['Stunned · Wounded · Burning', 'Stunned · Slowed · Wounded · Cowed']) expect(rows(line), line).toBe(3);
  });
});

describe('a pack in the room', () => {
  it('stands inside the room with its plates, however many it is (playtest round 3, Nico: the Eclipse’s shards)', () => {
    for (let count = 1; count <= 5; count++) {
      const last = enemyLeftOf({}, count - 1, count) + 64;
      expect(last + 60, `a pack of ${count}`).toBeLessThanOrEqual(ROOM_W);
      if (count > 1) expect(enemyLeftOf({}, 1, count) - enemyLeftOf({}, 0, count), `a pack of ${count}`).toBeGreaterThanOrEqual(64);
    }
    // a pair or a trio stands as it did
    expect(enemyLeftOf({}, 2, 3) - enemyLeftOf({}, 0, 3)).toBe(2 * PACK_GAP);
  });

  /** The left and right edge of a member's plate in the room. */
  const edges = (types: string[], slot: number, portrait = false) => {
    const { aside, width } = packPlate(types.map((type) => ({ type })), slot, portrait);
    const [mid, half] = [ENEMY_MID + slot * packGap(types.length) + aside, (width * (portrait && !slot ? PORTRAIT_FOE_PLATE : 1)) / 2];
    return [mid - half, mid + half];
  };

  it('holds each plate over its monster, at its whole width, where nothing is in its way', () => {
    for (const portrait of [false, true])
      for (let count = 1; count <= 4; count++)
        for (let slot = 0; slot < count; slot++) expect(packPlate(Array.from({ length: count }, () => ({ type: 'slime' })), slot, portrait), `${slot} of ${count}`).toEqual({ aside: 0, width: FOE_PLATE_W });
    // three slimes that all split: those of one row (every other one stands a row higher) do not run into each other
    const six = Array.from({ length: 6 }, () => 'slime');
    for (let slot = 0; slot < 4; slot++) expect(edges(six, slot)[1]).toBeLessThan(edges(six, slot + 2)[0]);
  });

  it('leaves the storm’s bolt whole where the front one’s plate stands aside of it, or it hung broken in mid-air', () => {
    const front = { type: 'glass', boss: false, elite: false } as never;
    for (const portrait of [false, true])
      for (const pack of [['glass'], ['glass', 'glass', 'glass'], ['glass', 'eclipse'], ['glass', 'eclipse', 'glass'], ['glass', 'eclipse', 'glass', 'glass']]) {
        const [left, right] = edges(pack, 0, portrait);
        const [top, bottom] = plateBand(front, { pack: true, portrait, count: pack.length, plate: packPlate(pack.map((type) => ({ type })), 0, portrait) });
        expect(bottom > top, `${pack.length} standing${portrait ? ', on a phone' : ''}`).toBe(left < ENEMY_MID && right > ENEMY_MID);
      }
    expect(edges(['glass', 'eclipse', 'glass', 'glass'], 0)[1]).toBeLessThan(ENEMY_MID);
  });

  it('keeps the plates beside a boss clear of its art, which is drawn over them, and of each other', () => {
    /** How far a boss's art reaches left and right of its middle, at rest, between two heights of the room. */
    const reach = (boss: string, from: number, to: number) => {
      const cell = enemySizeOf({ boss: true, type: boss }) / 48;
      const top = 380 - 48 * cell;
      const out = [0, 0];
      for (const part of FOE_PARTS[boss])
        for (const [, path] of spriteArt(boss + part).layers)
          for (const [, x, y, w, h] of path.matchAll(/M(\d+) (\d+)h(\d+)v(\d+)/g))
            if (top + (+y + +h) * cell > from && top + +y * cell < to) {
              out[0] = Math.max(out[0], (24 - +x) * cell);
              out[1] = Math.max(out[1], (+x + +w - 24) * cell);
            }
      return out;
    };
    // the tips of the Eclipse's corona, which breathes, may touch the end of a bar
    const tips = 15;
    const packs = [['warden', 'bat'], ['matriarch', 'spider'], ['matriarch', 'spider', 'spider'], ['king', 'mummy'], ['king', 'mummy', 'priest'], ['glass', 'eclipse'], ['glass', 'eclipse', 'glass'], ['glass', 'eclipse', 'glass', 'glass']];
    for (const portrait of [false, true])
      for (const pack of packs) {
        const at = pack.findIndex((type) => foeLook(type).shoulders);
        const boss = ENEMY_MID + at * packGap(pack.length);
        for (let slot = 0; slot < pack.length; slot++) {
          if (slot === at) continue;
          const name = `${pack.join(', ')}: ${slot}${portrait ? ' on a phone' : ''}`;
          const { lift = 0, plate = [1, 10] } = foeLook(pack[slot]);
          const foot = 380 - lift - plate[0] * 128 - plate[1] - (slot % 2 ? 34 : 0);
          const [left, right] = reach(pack[at], foot - 23, foot);
          const [from, to] = edges(pack, slot, portrait);
          if (slot < at) expect(to, name).toBeLessThan(boss - left + tips + 0.1);
          else expect(from, name).toBeGreaterThanOrEqual(boss + right - (pack[at] === 'eclipse' ? tips : 0));
          // between the climber's plate and the room's edge, clear of the next one's, and wide enough for a bar and its figure
          expect(from, name).toBeGreaterThan(HERO_X + 48 + 62 * (portrait ? PORTRAIT_HERO_PLATE : 1));
          expect(to, name).toBeLessThan(ROOM_W);
          if (slot > at + 1) expect(from, name).toBeGreaterThan(edges(pack, slot - 1, portrait)[1]);
          expect(to - from, name).toBeGreaterThan(60);
        }
      }
  });
});

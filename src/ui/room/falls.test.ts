/** Who falls in the room as the page draws it: everyone who went down, each for as long as its own fall lasts. */
import { describe, expect, it } from 'vitest';
import { beginClimb, chooseClass, enterTower, hero, newGame, step } from '../../game/sim';
import type { Dying, Enemy, Run } from '../../game/types';
import { play } from '../../render/anim';
import { FOE_RIGS } from '../../render/foes';
import { foesOf } from '../climbView';
import { Falls } from './falls';

const foe = (type: string, more: Partial<Enemy> = {}) => ({ type, elite: false, boss: false, ...more }) as Enemy;
/** A room's fight as the page sees it. */
const fight = (foes: Enemy[], towerId = 'crooked') => ({ towerId, phase: 'fight', kills: 0, time: 10, enemy: foes[0] ?? null, pack: foes.slice(1), dying: null }) as unknown as Run;
/** Those of a fight go down in one blow, the last of them noted by the climb as it does. */
function fell(run: Run, ...down: Enemy[]) {
  for (const e of down) {
    const slot = foesOf(run).indexOf(e);
    run.dying = { id: 100 + run.kills++, type: e.type, elite: e.elite, boss: e.boss, at: run.time, ...(slot > 0 ? { slot } : {}) } as Dying;
  }
  const left = foesOf(run).filter((e) => !down.includes(e));
  run.enemy = left[0] ?? null;
  run.pack = left.slice(1);
}
/** The canvas drew the room `ago` ms before now; out of sight it did not draw it at all. */
const drawn = (now: number, ago = 16) => ({ drawnAt: now - ago, wasAway: () => ago > 500 });
const lasts = (type: string) => FOE_RIGS[type].die!.dur * 1000;

describe('who falls in the room', () => {
  it('is everyone a blow brings down, each from the place it stood in', () => {
    const falls = new Falls();
    const pack = [foe('bones'), foe('bat', { moon: true }), foe('bones', { elite: true, tainted: true })];
    const run = fight(pack);
    expect(falls.look(run, drawn(1000), 1000, 1)).toEqual([]);
    fell(run, pack[0], pack[2]);
    const seen = falls.look(run, drawn(1016), 1016, 1);
    expect(seen.map((f) => [f.type, f.slot, f.count, f.elite, f.tainted, f.at])).toEqual([['bones', 0, 3, false, false, 1016], ['bones', 2, 3, true, true, 1016]]);
    // the one still up steps to the front and falls there, while the others still do
    fell(run, pack[1]);
    expect(falls.look(run, drawn(1100), 1100, 1).map((f) => [f.type, f.slot, f.count, f.moon])).toEqual([['bones', 0, 3, false], ['bones', 2, 3, false], ['bat', 0, 1, true]]);
  });

  it('lasts as long as each fall does, whoever goes down after it and whatever the climb still remembers', () => {
    for (const speed of [1, 4]) {
      const falls = new Falls();
      const [boss, bat] = [foe('warden', { boss: true }), foe('bat')];
      const run = fight([boss, bat]);
      falls.look(run, drawn(0), 0, speed);
      fell(run, boss);
      expect(falls.look(run, drawn(0), 0, speed)).toHaveLength(1);
      fell(run, bat);
      const next = lasts('bat') / speed / 2;
      expect(falls.look(run, drawn(next), next, speed).map((f) => f.type)).toEqual(['warden', 'bat']);
      run.dying = null;
      const nearly = lasts('warden') / speed - 1;
      expect(falls.look(run, drawn(nearly), nearly, speed).map((f) => f.type)).toEqual(['warden']);
      expect(falls.look(run, drawn(nearly + 1), nearly + 1, speed)).toEqual([]);
    }
  });

  it('keeps the speed it began at, so one that is over does not stand up again as the game slows down', () => {
    const falls = new Falls();
    const run = fight([foe('mummy'), foe('bat')]);
    falls.look(run, drawn(0), 0, 4);
    fell(run, run.enemy!);
    expect(falls.look(run, drawn(0), 0, 4).map((f) => f.over)).toEqual([lasts('mummy') / 4]);
    expect(falls.look(run, drawn(300), 300, 1)).toEqual([]);
  });

  it('is seen whole by a figure that ends faded out, so nothing is left to blink away', () => {
    for (const [type, rig] of Object.entries(FOE_RIGS)) {
      expect(rig.die, type).toBeTruthy();
      expect(rig.die, type).toMatchObject({ scaled: true, hold: true, loop: false });
      expect(play(rig.die!, 60, 1)!.o, type).toBe(0);
    }
  });

  it('is only the last to go down out of sight, from where its fall has got to', () => {
    const falls = new Falls();
    const pack = [foe('warden', { boss: true }), foe('bat'), foe('bat')];
    const run = fight(pack, 'bloodspire');
    falls.look(run, drawn(0), 0, 2);
    // a window was open for ten seconds: two went down, the boss 0.6 game seconds ago
    fell(run, pack[1], pack[0]);
    run.time += 0.6;
    const back = falls.look(run, drawn(10_000, 10_000), 10_000, 2);
    expect(back.map((f) => [f.type, f.moon, f.at])).toEqual([['warden', true, 9700]]);
    // no more of it is over than the time nobody saw: a frame that only came late
    const late = new Falls();
    const other = fight([foe('warden', { boss: true })]);
    late.look(other, drawn(0), 0, 1);
    fell(other, other.enemy!);
    other.phase = 'victory';
    expect(late.look(other, drawn(520, 520), 520, 1).map((f) => f.at)).toEqual([0]);
    // and what fell long ago is over
    expect(new Falls().look(other, drawn(90_000, 80_000), 90_000, 1)).toEqual([]);
  });

  it('is nobody when the climb ends with them standing', () => {
    const falls = new Falls();
    const run = fight([foe('bones'), foe('bat')]);
    falls.look(run, drawn(0), 0, 1);
    expect(falls.look(fight([]), drawn(16), 16, 1)).toEqual([]);
  });

  it('is each kill of a climb once, in a tower of packs at 4x too', () => {
    const g = newGame(11);
    chooseClass(g, 'knight');
    for (const t of Object.values(hero(g).towers)) t.cleared = true;
    enterTower(g, 'bloodspire');
    beginClimb(g);
    const run = g.run!;
    let falls = new Falls();
    let room = '';
    let now = 0;
    let most = 0;
    const seen = new Set<string>();
    for (let look = 0; look < 20_000 && run.kills < 60; look++) {
      for (let i = 0; i < 4; i++) {
        // a climber no blow fells, against monsters one swing does
        run.hp = Math.max(run.hp, 1e6);
        for (const e of foesOf(run)) e.hp = Math.min(e.hp, 1);
        step(g, 0.05);
      }
      now += 50;
      // each room is a scene of its own
      const key = `${run.floor}-${run.room}`;
      if (key !== room) falls = new Falls();
      room = key;
      const down = falls.look(run, drawn(now), now, 4);
      most = Math.max(most, down.length);
      for (const f of down) {
        expect(f.moon).toBe(true);
        seen.add(`${key}-${f.id}`);
      }
    }
    expect(run.kills).toBeGreaterThanOrEqual(60);
    expect(seen.size).toBe(run.kills);
    expect(most).toBeGreaterThan(1);
  });
});

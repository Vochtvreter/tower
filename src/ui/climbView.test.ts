/** What the room shows of a climb, worked out from the run: when the room is a new scene, who in it makes an entrance, and when an enemy lies on its back. */
import { describe, expect, it } from 'vitest';
import { attemptFinal, beginClimb, chooseClass, enterTower, hero, newGame, step } from '../game/sim';
import { SUMMITS, TOWER_ORDER } from '../game/data';
import { Scene } from '../render/scene';
import { faceOf, fightBegun, foeStatusWords, isDown, sceneKeyOf } from './climbView';

const atGate = (towerId: string) => {
  const g = newGame(7);
  chooseClass(g, 'knight');
  for (const id of Object.keys(hero(g).towers)) hero(g).towers[id].cleared = true;
  enterTower(g, towerId);
  return g;
};
const key = (g: ReturnType<typeof newGame>) => sceneKeyOf(g.save.runCount, g.run!);

describe('sceneKeyOf', () => {
  it('leaves the gate as it stands when a climb sets off from it, so the room does not blink out and slide in again', () => {
    const g = atGate('crooked');
    const before = key(g);
    beginClimb(g);
    expect(g.run!.phase).not.toBe('gate');
    expect(key(g)).toBe(before);
    // the next room is a new scene, and so is the same room of another climb
    g.run!.room++;
    const room = key(g);
    expect(room).not.toBe(before);
    g.save.runCount++;
    expect(key(g)).not.toBe(room);
  });

  it('does the same as an attempt on a final boss starts from the gate under its summit', () => {
    for (const summit of SUMMITS) {
      const g = atGate(summit.requires!);
      const before = key(g);
      expect(attemptFinal(g, summit.id), summit.id).toBe(true);
      expect(g.run!.towerId).toBe(summit.id);
      expect(key(g), summit.id).toBe(before);
    }
  });

  it('is a new scene at every tower’s gate, so moving on to the next tower slides it in', () => {
    expect(new Set(TOWER_ORDER.map((id) => key(atGate(id)))).size).toBe(TOWER_ORDER.length);
  });
});

describe('isDown', () => {
  it('has an enemy on its back from the slip until it is up, and on its feet from then on', () => {
    const g = newGame(7);
    chooseClass(g, 'clown');
    enterTower(g, 'crooked');
    beginClimb(g);
    const until = (done: () => boolean) => {
      for (let t = 0; t < 60 && !done(); t += 1 / 60) step(g, 1 / 60);
      expect(done()).toBe(true);
    };
    until(() => !!g.run!.enemy);
    const run = g.run!;
    const e = run.enemy!;
    // a fight that lasts, in which nobody strikes and only the peel is ready
    e.hp = e.maxHp = 1e9;
    e.timer = 1e9;
    run.swing = -1e9;
    for (const id of hero(g).skills) run.cds[id] = id === 'peel' ? 0 : 1e9;
    const standing = faceOf(e);
    expect(isDown(e)).toBe(false);
    until(() => e.stun > 0);
    expect(isDown(e)).toBe(true);
    expect(faceOf(e)).not.toEqual(standing);
    expect(foeStatusWords(run, e)).toContain('Down');
    until(() => e.stun <= 0);
    // what is left on the clock is not nothing: a little under it
    expect(e.down).toBeLessThan(0);
    expect(isDown(e)).toBe(false);
    expect(faceOf(e)).toEqual(standing);
    expect(foeStatusWords(run, e)).not.toContain('Down');
  });
});

describe('coming back into view', () => {
  it('is no fight yet as a room is entered, and one from its first blow, so whoever came in unseen stands there', () => {
    const g = atGate('crooked');
    beginClimb(g);
    while (g.run!.phase !== 'fight') step(g, 0.05);
    const run = g.run!;
    expect(fightBegun(run)).toBe(false);
    while (!run.enemyHurtSeq && !run.enemyAttackSeq) step(g, 0.05);
    expect(fightBegun(run)).toBe(true);
    // the next of the room steps up unhurt: the climber has been here all along
    run.enemyHurtSeq = run.enemyAttackSeq = 0;
    expect(fightBegun(run)).toBe(false);
    run.roomTotal++;
    expect(fightBegun(run)).toBe(true);
  });

  it('is told by when the canvas last drew the room: not yet (another screen or a window over it), a frame ago, or before the tab was left', () => {
    const scene = new Scene();
    expect(scene.wasAway(1000)).toBe(true);
    scene.drawnAt = 1000;
    expect(scene.wasAway(1034)).toBe(false);
    // one slow frame is no absence
    expect(scene.wasAway(1400)).toBe(false);
    expect(scene.wasAway(3000)).toBe(true);
  });
});

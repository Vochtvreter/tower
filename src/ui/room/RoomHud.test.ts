/** Tests for the feed under the room: which lines it shows, and when a moment is past. */
import { describe, expect, it } from 'vitest';
import { beginClimb, chooseClass, enterTower, newGame } from '../../game/sim';
import type { LogLine, Run } from '../../game/types';
import { feedLines, feedShown } from './RoomHud';

function climb(log: LogLine[]): Run {
  const g = newGame(3);
  chooseClass(g, 'knight');
  enterTower(g);
  beginClimb(g);
  g.run!.log = log;
  g.run!.time = 10;
  return g.run!;
}

const line = (id: number, tone: LogLine['tone'], more: Partial<LogLine> = {}): LogLine => ({ id, text: `line ${id}`, tone, at: 10, ...more });

describe('the feed', () => {
  it('shows the last three moments worth a glance, and dims one once it is past', () => {
    const run = climb([line(1, 'good'), line(2, 'plain'), line(3, 'good'), line(4, 'bad', { minor: true }), line(5, 'bad'), line(6, 'good')]);
    expect(feedLines(run).map((l) => [l.line.id, l.quiet])).toEqual([[3, false], [5, false], [6, false]]);
    // In a long fight nothing else on the page changes: the feed must say by itself that its lines are old.
    run.time += 9;
    expect(feedLines(run).every((l) => l.quiet)).toBe(true);
  });

  it('dims a line about an enemy that has gone', () => {
    const run = climb([line(1, 'bad', { foe: 7 })]);
    run.enemy = { uid: 7 } as Run['enemy'];
    expect(feedLines(run)[0].quiet).toBe(false);
    run.enemy = { uid: 8 } as Run['enemy'];
    expect(feedLines(run)[0].quiet).toBe(true);
  });

  it('shows the last plain lines, dimmed, until there is a moment', () => {
    const run = climb([line(1, 'plain'), line(2, 'plain'), line(3, 'plain')]);
    expect(feedLines(run).map((l) => [l.line.id, l.quiet])).toEqual([[2, true], [3, true]]);
  });

  it('lets plain lines stand a second, however fast the blows come, and gives way to a moment at once', () => {
    const run = climb([line(1, 'plain')]);
    const shown = (now: number) => feedShown(run, now).map((l) => l.line.id);
    expect(shown(0)).toEqual([1]);
    run.log.push(line(2, 'plain'));
    // The second line joins the first without a wait; then the two stand.
    expect(shown(50)).toEqual([1, 2]);
    run.log.push(line(3, 'plain'));
    expect(shown(500)).toEqual([1, 2]);
    run.log.push(line(4, 'plain'));
    expect(shown(1040)).toEqual([1, 2]);
    expect(shown(1060)).toEqual([3, 4]);
    run.log.push(line(5, 'good'));
    expect(shown(1100)).toEqual([5]);
    // Another climb starts with its own lines.
    expect(feedShown(climb([line(9, 'plain')]), 1200).map((l) => l.line.id)).toEqual([9]);
  });
});

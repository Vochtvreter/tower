/**
 * The readouts under the room: the climb's feed (tallies and the moments worth a
 * glance), the action bar (the next swing and each skill's cooldown, redrawn every
 * frame the climb moves) and the minimap.
 */

import { useRef } from 'preact/hooks';
import { CLASSES, CLASS_SKILLS, TOWERS, floorRuns } from '../../game/data';
import type { LogLine, Run } from '../../game/types';
import { hero, huntOpen, isAttempt, shownLine } from '../../game/sim';
import { game, setCamera, tipProps, useFrame } from '../../store';
import { Bar, SkillTile, compact } from '../common';
import { css } from '../css';
import { Sprite } from '../Sprite';

/** The feed keeps the moments worth a glance; blows and ordinary kills are in the scene and the tallies. */
function highlightsOf(run: Run) {
  return run.log.filter((line) => line.tone !== 'plain' && !line.minor).slice(-3);
}

/** Game seconds after which a moment in the feed is past, and dimmed. */
const FEED_FRESH_S = 8;
/**
 * A line of the feed that is no longer what is happening: said more than FEED_FRESH_S ago, or about an enemy that has
 * since gone (Blood Moon round 2, Ada: a Red Rite line outlived its priest).
 */
function pastLine(run: Run, line: LogLine): boolean {
  if (line.at === undefined) return false;
  return run.time - line.at > FEED_FRESH_S || (line.foe !== undefined && line.foe !== run.enemy?.uid);
}

/** The lines the feed shows, and which of them are dimmed: the last moments worth a glance or, before there is one, the last plain lines (no standing caption: ux T15). */
export function feedLines(run: Run): { line: LogLine; quiet: boolean }[] {
  const highlights = highlightsOf(run);
  if (highlights.length > 0) return highlights.map((line) => ({ line, quiet: pastLine(run, line) }));
  return run.log.filter((line) => !line.minor).slice(-2).map((line) => ({ line, quiet: true }));
}

/**
 * How long a climb's first, plain lines stand before others take their place, in ms: at 4x a late climber's blows came
 * past up to sixteen times a second until the climb's first moment, and none could be read.
 */
const PLAIN_STANDS_MS = 1000;
let standing: { run: Run; at: number; lines: ReturnType<typeof feedLines> } | null = null;

/** What the feed shows now: `feedLines`, with the plain lines of a climb's start held long enough to read. */
export function feedShown(run: Run, now = performance.now()): ReturnType<typeof feedLines> {
  const lines = feedLines(run);
  if (lines.some((l) => l.line.tone !== 'plain')) {
    standing = null;
    return lines;
  }
  // (Fewer lines than it could show are not held: the climb has only just set off.)
  if (standing?.run === run && standing.lines.length === lines.length && now - standing.at < PLAIN_STANDS_MS) return standing.lines;
  if (standing?.run !== run || standing.lines.map((l) => l.line.id).join() !== lines.map((l) => l.line.id).join()) standing = { run, at: now, lines };
  return lines;
}

/** What the feed's lines look like now, as one value: it changes with the lines and as they dim. */
const feedNews = () => (game.run ? feedShown(game.run).map((l) => `${l.line.id}${l.quiet}`).join() : '');

/**
 * The feed: its tallies come with the page (`climbShape`), its lines follow the log by themselves. Late in the game at
 * 4x a line is written every few frames, and nothing else on the page shows them.
 */
export function Feed({ run }: { run: Run }) {
  const box = useRef<HTMLDivElement>(null);
  useFrame(box, feedNews);
  const trophies = Object.values(run.trophies ?? {}).reduce((a, b) => a + b, 0);
  return (
    <div ref={box} class={`climb-feed ${run.hunt ? 'hunting' : ''}`} aria-live="off">
      {/* What the climb has brought. An attempt on the final boss pays nothing, so it has no tallies; a hunt says that it is one and counts its trophies in place of its kills (four tallies do not fit). */}
      {isAttempt(run) ? (
        <div class="feed-tally">
          <span class="pix12 muted">Attempt {hero(game).towers[run.towerId]?.attempts ?? 1}</span>
        </div>
      ) : (
        <div class="feed-tally">
          {run.hunt && (
            <span class="pix12 hunt-tag" {...tipProps('A hunt', `This climb seeks out the tainted. Each leaves a trophy for the perks of the Hunt; ordinary kills drop no common materials. ${huntOpen(hero(game)) ? 'Trophies buy perks on the Hunt page in Upgrades.' : 'The Hunt page in Upgrades, where trophies buy perks, opens with your first trophy.'}`)}>
              Hunt
            </span>
          )}
          <span class={run.hunt ? '' : 'lead'} {...tipProps('Gold', 'Gold this climb has earned so far.')}>
            <Sprite name="coin" size={16} />
            <b style={css({ color: '#ffe9a8' })}>+{compact(run.gold)}</b>
          </span>
          <span {...tipProps('Experience', 'Experience this climb has earned so far.')}>
            <Sprite name="star" size={16} />
            <b style={css({ color: '#c9f7a8' })}>+{compact(run.xp)}</b>
          </span>
          {!run.hunt && (
            <span {...tipProps('Kills', 'Enemies defeated this climb.')}>
              <Sprite name="skull" size={16} />
              <b>{run.kills}</b>
            </span>
          )}
          {run.hunt && (
            <span {...tipProps('Trophies', 'Trophies this hunt has taken from the tainted.')}>
              <Sprite name="grave" size={16} />
              <b style={css({ color: '#d9b3ff' })}>{trophies}</b>
            </span>
          )}
        </div>
      )}
      {feedShown(run).map(({ line, quiet }) => (
        <div key={line.id} class={`feed-line log-${line.tone} ${quiet ? 'feed-quiet' : ''}`}>
          {line.unit ? shownLine(line.text, compact) : line.text}
        </div>
      ))}
    </div>
  );
}

/** The next swing filling up and the five skills with their cooldowns. */
export function ActionBar() {
  const box = useRef<HTMLDivElement>(null);
  useFrame(box);
  const run = game.run!;
  const c = hero(game);
  return (
    <div ref={box} class="action-bar">
      <div class="swing">
        <div class="soft">Next {CLASSES[c.classId].attackWord}</div>
        <Bar value={run.phase === 'fight' && run.enemy ? run.swing : 0} max={1} color="#ffb84a" class="mid" />
      </div>
      <div class="skill-row">
        {CLASS_SKILLS[c.classId].map((id) => (
          <div key={id} style={css({ width: 48 })}>
            <SkillTile id={id} run={run} size={48} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function Minimap({ run }: { run: Run }) {
  const tower = TOWERS[run.towerId];
  const count = tower.floors.length;
  return (
    <button type="button" class="minimap" onClick={() => setCamera('tower')} aria-label={`Tower map: floor ${run.floor + 1} of ${count}. Zoom out.`}>
      {tower.floors
        .map((floor, i) => ({ floor, i }))
        .reverse()
        .map(({ floor, i }) => {
          const cls = i === run.floor ? 'now' : i < run.floor ? 'done' : i < run.beatenBefore ? 'beaten' : i === count - 1 ? 'boss' : '';
          // A floor can be several separate stretches (two spires and a bridge).
          return (
            <span key={i} class="mini-row" style={css({ height: i === count - 1 ? 10 : 5 })}>
              {floorRuns(floor).map(([a, b]) => (
                <i key={a} class={cls} style={css({ left: (a - 1) * 9, width: (b - a + 1) * 9 })} />
              ))}
            </span>
          );
        })}
      <b>
        Floor {run.floor + 1} / {count}
      </b>
    </button>
  );
}

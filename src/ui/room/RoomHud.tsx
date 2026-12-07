/**
 * The readouts under the room: the climb's feed (tallies and the moments worth a
 * glance), the action bar (the next swing and each skill's cooldown, redrawn every
 * frame the climb moves) and the minimap.
 */

import { useRef } from 'preact/hooks';
import { CLASSES, CLASS_SKILLS, TOWERS, floorRuns } from '../../game/data';
import type { Run } from '../../game/types';
import { hero } from '../../game/sim';
import { game, setCamera, useFrame } from '../../store';
import { Bar, SkillTile, fmt } from '../common';
import { css } from '../css';
import { Sprite } from '../Sprite';

/** The feed keeps the moments worth a glance; blows and ordinary kills are in the scene and the tallies. */
export function highlightsOf(run: Run) {
  return run.log.filter((line) => line.tone !== 'plain' && !line.minor).slice(-3);
}

export function Feed({ run }: { run: Run }) {
  const highlights = highlightsOf(run);
  return (
    <div class="climb-feed" aria-live="off">
      <div class="feed-tally">
        <span class="pix12 muted">This climb</span>
        <span>
          <Sprite name="coin" size={16} />
          <b style={css({ color: '#ffe9a8' })}>+{fmt(run.gold)}</b>
        </span>
        <span>
          <Sprite name="star" size={16} />
          <b style={css({ color: '#c9f7a8' })}>+{fmt(run.xp)}</b>
        </span>
        <span>
          <Sprite name="skull" size={16} />
          <b>{run.kills}</b>
        </span>
      </div>
      {highlights.length > 0 ? (
        highlights.map((line) => (
          <div key={line.id} class={`feed-line log-${line.tone}`}>
            {line.text}
          </div>
        ))
      ) : (
        <div class="feed-empty">Finds, level-ups and close calls will show here.</div>
      )}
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
        <div class="auto">
          <i />
          <span class="pix12">Auto-battle</span>
        </div>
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

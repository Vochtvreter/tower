/**
 * The gate in the room view, under the room in place of the climb's feed and
 * action bar: the last climb in a few words and what is worth doing before the
 * next (`GateNews`), and the start button, Meditate and auto-climb (`GateBar`).
 * The tower map's gate card has the same and more; with these the camera can
 * stay in the room between climbs (docs/ui-audit.md, N3).
 */

import { TOWERS, TOWER_RULES } from '../../game/data';
import { finalOpen } from '../../game/sim';
import { game, openUpgrades, ui } from '../../store';
import { clock, fmt } from '../common';
import { css } from '../css';
import { Sprite } from '../Sprite';
import { chores } from '../chores';
import { AutoClimbRow, BossButton, ClimbButton, HeldClear, HuntRow, MeditateButton, heldOpened, resultLine, resultTitle } from '../gate';

/** What the last climb brought and the first thing to do before the next; drawn with the page. */
export function GateNews() {
  const run = game.run!;
  const tower = TOWERS[run.towerId];
  const r = run.result;
  const todo = chores();
  const first = todo[0];
  return (
    <div class="climb-feed gate-news">
      {r ? (
        <>
          <div class="feed-tally">
            <span class="pix12 muted">
              Climb {r.runNumber} · {clock(r.time)}
            </span>
            <span>
              <Sprite name="coin" size={16} />
              <b style={css({ color: '#ffe9a8' })}>+{fmt(r.gold + r.reward)}</b>
            </span>
            <span>
              <Sprite name="star" size={16} />
              <b style={css({ color: '#c9f7a8' })}>+{fmt(r.xp)}</b>
            </span>
          </div>
          <div class={`gate-news-title ${r.outcome === 'cleared' ? 'cleared' : r.newBest ? 'best' : ''}`}>
            {resultTitle(r)}
            {r.newBest && r.outcome !== 'cleared' && <span> · new best</span>}
          </div>
          <div class="feed-line">{run.held ? heldOpened() : ui.milestones.length > 0 ? ui.milestones[0].title : resultLine(r)}</div>
        </>
      ) : (
        <>
          <div class="feed-tally">
            <span class="pix12 amber">At the gate</span>
          </div>
          <div class="gate-news-title">{tower.name}</div>
          <div class="feed-line">{run.held ? `Cleared. ${heldOpened()}` : tower.rule ? `Rule: ${TOWER_RULES[tower.rule].name}` : `${tower.floors.length} floors, with a boss at the top.`}</div>
        </>
      )}
      {run.held ? (
        <HeldClear small />
      ) : first && (
        <button type="button" class="chore" onClick={() => openUpgrades(first.page)}>
          <Sprite name={first.icon} size={16} />
          <span>{first.text}</span>
          {todo.length > 1 && <em>+{todo.length - 1}</em>}
          <i aria-hidden="true">›</i>
        </button>
      )}
    </div>
  );
}

/** The start button (with auto-climb's countdown), Meditate and auto-climb's switch. */
export function GateBar() {
  // With the boss's button in the row, the two switches say less so that all four fit.
  const tight = finalOpen(game);
  return (
    <div class="action-bar gate-bar">
      <ClimbButton />
      <div class={`gate-bar-row ${tight ? 'tight' : ''}`}>
        <MeditateButton />
        <BossButton />
        <AutoClimbRow short={tight} />
        <HuntRow short={tight} />
      </div>
    </div>
  );
}

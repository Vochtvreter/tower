/**
 * The gate in the room view, under the room in place of the climb's feed and
 * action bar: the last climb in a few words and what is worth doing before the
 * next (`GateNews`), and the countdown to the next climb, the boss and the hunt (`GateBar`).
 * The tower map's gate card has the same and more; with these the camera can
 * stay in the room between climbs (docs/ui-audit.md, N3).
 */

import { TOWERS, TOWER_RULES } from '../../game/data';
import { finalOpen, hero } from '../../game/sim';
import { game, openUpgrades, tipProps, ui } from '../../store';
import { clock, compact } from '../common';
import { css } from '../css';
import { Sprite } from '../Sprite';
import { chores } from '../chores';
import { BossButton, How, OnwardSwitch, ClearNews, awayNews, ClimbButton, HuntRow, clearShown, resultLine, resultTitle } from '../gate';

/** What the last climb brought and the first thing to do before the next; drawn with the page. */
export function GateNews() {
  const run = game.run!;
  const tower = TOWERS[run.towerId];
  const r = run.result;
  const todo = chores();
  const first = todo[0];
  const news = clearShown();
  // A clear's own words come first; a milestone reached on the same climb follows, smaller (ux T4).
  const milestone = ui.milestones[0];
  // Back from time away that played climbs, the gate says what they did, not the climb the game closed on.
  const away = awayNews(r);
  if (away) return <AwayGate news={away} />;
  const tally = r?.final ? `Attempt ${hero(game).towers[r.towerId]?.attempts ?? 1}` : `Climb ${r?.runNumber ?? 0}`;
  const line = r ? (r.outcome === 'cleared' || !milestone ? resultLine(r) : milestone.title) : tower.rule ? `Rule: ${TOWER_RULES[tower.rule].name}` : `${tower.floors.length} floors, with a boss at the top.`;
  return (
    <div class="climb-feed gate-news">
      {r ? (
        <>
          <div class="feed-tally">
            {/* An attempt on the final boss is counted as one, as the map's card counts it, and pays nothing to tally (R2 ux T10). */}
            <span class="pix12 muted" {...tipProps(tally, `Took ${clock(r.time)}.`)}>
              {tally}
            </span>
            {!r.final && (
              <>
                <span>
                  <Sprite name="coin" size={16} />
                  <b style={css({ color: '#ffe9a8' })}>+{compact(r.gold + r.reward)}</b>
                </span>
                <span>
                  <Sprite name="star" size={16} />
                  <b style={css({ color: '#c9f7a8' })}>+{compact(r.xp)}</b>
                </span>
              </>
            )}
          </div>
          {/* The clear's news says it, and the box has no room for both (round 5: Nora's buttons fell off its foot). */}
          {!news && (
            <div class={`gate-news-title ${r.outcome === 'cleared' ? 'cleared' : r.newBest ? 'best' : ''}`}>
              {resultTitle(r)}
              {r.newBest && r.outcome !== 'cleared' && <span> · new best</span>}
            </div>
          )}
        </>
      ) : (
        <>
          <div class="feed-tally">
            <span class="pix12 amber">At the gate</span>
          </div>
          <div class="gate-news-title gate-news-tower">{tower.name}</div>
          {/* A phone opens a new game on the room, so how the game goes is said here too (shown only there: the stylesheet). */}
          {game.save.runCount === 0 && <How />}
        </>
      )}
      {!news && (
        <div class="feed-line" {...(r && line === milestone?.title ? tipProps(milestone.title, milestone.text) : tipProps(r ? resultTitle(r) : tower.name, line))}>
          {line}
        </div>
      )}
      {!news && r?.outcome === 'cleared' && milestone && <div class="feed-line gate-news-more" {...tipProps(milestone.title, milestone.text)}>{milestone.title}</div>}
      {news ? (
        <ClearNews small />
      ) : (
        first && (
          <button type="button" class="chore" onClick={() => openUpgrades(first.page)}>
            <Sprite name={first.icon} size={16} />
            <span>{first.text}</span>
            {/* The other chores, in words: "+2" read as two more levels (playtest round 3). */}
            {todo.length > 1 && (
              <em {...tipProps(`${todo.length - 1} more`, todo.slice(1).map((t) => t.text).join(' · '))}>+{todo.length - 1} more</em>
            )}
            <i aria-hidden="true">›</i>
          </button>
        )
      )}
    </div>
  );
}

/** The gate's news after time away played climbs (`awayNews`). */
function AwayGate({ news }: { news: NonNullable<ReturnType<typeof awayNews>> }) {
  const clear = clearShown();
  const todo = chores();
  const first = todo[0];
  return (
    <div class="climb-feed gate-news">
      <div class="feed-tally">
        <span class="pix12 muted">While away</span>
        <span>
          <Sprite name="coin" size={16} />
          <b style={css({ color: '#ffe9a8' })}>+{compact(news.gold)}</b>
        </span>
        <span>
          <Sprite name="star" size={16} />
          <b style={css({ color: '#c9f7a8' })}>+{compact(news.xp)}</b>
        </span>
      </div>
      <div class={`gate-news-title ${news.best ? 'best' : ''}`} {...tipProps(news.title, news.line)}>
        {news.title}
        {news.best && <span> · new best</span>}
      </div>
      {/* With a clear to answer, the line gives way so that Stay and Travel there stay in the box (round 5: Carl's
          buttons sat under its edge after every clear); the title's tip keeps it. */}
      {!clear && <div class="feed-line">{news.line}</div>}
      {/* A clear made while away still asks Stay or Travel here (round 4: Nora's Fangs clear had no way on). */}
      {clear ? (
        <ClearNews small bare />
      ) : first && (
        <button type="button" class="chore" onClick={() => openUpgrades(first.page)}>
          <Sprite name={first.icon} size={16} />
          <span>{first.text}</span>
          {todo.length > 1 && <em {...tipProps(`${todo.length - 1} more`, todo.slice(1).map((t) => t.text).join(' · '))}>+{todo.length - 1} more</em>}
          <i aria-hidden="true">›</i>
        </button>
      )}
    </div>
  );
}

/** The start button (with the countdown to the next climb), the boss and the hunt. Meditate is in the top bar, at every moment. */
export function GateBar() {
  // With the boss's button in the row, the hunt's says less so that all fit.
  const tight = finalOpen(game);
  return (
    <div class="action-bar gate-bar">
      <ClimbButton />
      <div class={`gate-bar-row ${tight ? 'tight' : ''}`}>
        <OnwardSwitch />
        <BossButton short />
        <HuntRow short={tight} />
      </div>
    </div>
  );
}

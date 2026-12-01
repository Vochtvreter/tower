import { TOWERS, T_DEAD, T_VICTORY, floorExtent } from '../game/data';
import { currentRoom, hero, itemName } from '../game/sim';
import { climbAgain, game, go } from '../store';
import { ItemTile, clock, fmt } from './common';
import { Sprite } from './sprites';
import { css } from './css';

function Silhouette({ fellAt }: { fellAt: number | null }) {
  const run = game.run!;
  const tower = TOWERS[run.towerId];
  const count = tower.floors.length;
  const cell = 30;
  const rows = tower.floors.map((floor, i) => ({ floor, i })).reverse();
  const fellRow = fellAt === null ? 0 : count - 1 - fellAt;
  // Top floor is double height (62px), every other floor 30px with a 2px gap.
  const fellTop = fellAt === null ? 0 : fellRow === 0 ? 20 : 64 + (fellRow - 1) * 32 + 13;
  const [fa] = fellAt === null ? [1] : floorExtent(tower.floors[fellAt]);
  return (
    <div class="silhouette" aria-hidden="true">
      <div class="sil-stack">
        {rows.map(({ floor, i }) => {
          const [a, b] = floorExtent(floor);
          const top = i === count - 1;
          const cls = fellAt === i ? 'fell blink' : fellAt === null || i < fellAt ? 'won' : 'unk';
          return (
            <div key={i} class={`sil-floor ${cls}`} style={css({ marginLeft: (a - 1) * cell, width: (b - a + 1) * cell, height: top ? 62 : 30 })}>
              {top && (
                <div class="sil-spire">
                  <div style={css({ width: 4, height: 14, background: '#c2bedb' })} />
                  <div style={css({ width: 20, background: '#8a2832' })} />
                  <div style={css({ width: 56, background: '#7a2430' })} />
                  <div style={css({ width: 96, background: '#8a2832' })} />
                  <div style={css({ width: 140, background: '#7a2430' })} />
                </div>
              )}
              {fellAt === i && <Sprite name="whiteSkull" size={24} />}
            </div>
          );
        })}
      </div>
      {fellAt !== null && (
        <>
          <div class="fall-h" style={css({ top: fellTop, width: (fa - 1) * cell + 26 })} />
          <div class="fall-v" style={css({ top: fellTop, height: 416 - fellTop })} />
          <Sprite name="ghost" size={48} class="fall-ghost" style={css({ top: Math.min(330, fellTop + 60) })} />
        </>
      )}
      <Sprite name={hero(game).classId} size={64} class="sil-hero" />
    </div>
  );
}

export function DefeatOverlay() {
  const run = game.run!;
  const room = currentRoom(run);
  const hit = run.lastHit;
  const c = hero(game);
  return (
    <div class="overlay defeat" role="dialog" aria-label="You fell">
      <div class="overlay-stars" />
      <div class="overlay-ground" />
      <Silhouette fellAt={run.floor} />
      <div class="fell-label" style={css({ top: 294 + (run.floor === 11 ? 20 : 64 + (10 - run.floor) * 32 + 6) })}>
        Floor {run.floor + 1}
      </div>
      <div class="gate-label">Back at the gate</div>

      <div class="summary">
        <div class="stack10">
          <div class="eyebrow">Run {game.save.runCount} ended</div>
          <h1 class="fell-title">You fell</h1>
        </div>

        <div class="killer">
          {hit && <Sprite name={hit.enemyType} size={64} label={hit.enemy} />}
          <div class="stack4">
            <div class="fs19">
              Struck down by <span style={css({ color: '#ff8087' })}>{hit ? hit.enemy : 'the tower'}</span>
            </div>
            <div class="muted fs16">
              Floor {run.floor + 1} · {room.name}.{hit ? ` The last hit dealt ${hit.damage}; your armor blocked ${hit.blocked}.` : ''}
            </div>
          </div>
        </div>

        <div class="stack10">
          <div class="keep-label">You keep everything you earned</div>
          <div class="grid4 gap10">
            <div class="sum-tile"><span class="muted">Experience</span><b style={css({ color: '#c9f7a8' })}>+{fmt(run.xp)}</b></div>
            <div class="sum-tile"><span class="muted">Gold</span><b style={css({ color: '#ffe9a8' })}>+{fmt(run.gold)}</b></div>
            <div class="sum-tile"><span class="muted">Enemies slain</span><b>{run.kills}</b></div>
            <div class="sum-tile"><span class="muted">Reached</span><b>Floor {run.floor + 1}</b></div>
          </div>
          <div class="new-items">
            <span class="muted">New items</span>
            {run.loot.length === 0 && <span class="soft">None this run</span>}
            {run.loot.slice(-3).map((item) => (
              <div class="new-item" key={item.id}>
                <div style={css({ width: 44 })}><ItemTile item={item} height={44} /></div>
                <span>{itemName(item)}</span>
              </div>
            ))}
            {run.loot.length > 3 && <span class="soft">+{run.loot.length - 3} more</span>}
          </div>
        </div>

        <div class="stack12">
          <div class="row12">
            <button type="button" class="btn primary big grow" onClick={climbAgain}>Climb again</button>
            <button type="button" class="btn big grow" onClick={() => go('build')}>Change build</button>
          </div>
          <div class="row12 center">
            <span class="soft">{c.name} climbs again in {Math.max(1, Math.ceil(run.timer))}s</span>
            <div class="bar thin grow" aria-hidden="true">
              <div class="bar-fill" style={css({ width: `${(run.timer / T_DEAD) * 100}%`, background: '#ffb84a' })} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function VictoryOverlay() {
  const run = game.run!;
  const tower = TOWERS[run.towerId];
  return (
    <div class="overlay victory" role="dialog" aria-label="Tower cleared">
      <div class="overlay-stars" />
      <div class="overlay-ground" />
      <Silhouette fellAt={null} />
      <div class="gate-label">Every floor is lit</div>

      <div class="summary">
        <div class="stack10">
          <div class="eyebrow">Run {game.save.runCount} · Tower {tower.numeral}</div>
          <h1 class="won-title">Tower cleared</h1>
        </div>
        <div class="killer">
          <Sprite name="bell" size={60} />
          <div class="stack4">
            <div class="fs19">The Bell Warden is silent.</div>
            <div class="muted fs16">{tower.name} is yours, top to bottom, in {clock(run.time)}.</div>
          </div>
        </div>
        <div class="grid4 gap10">
          <div class="sum-tile"><span class="muted">Experience</span><b style={css({ color: '#c9f7a8' })}>+{fmt(run.xp)}</b></div>
          <div class="sum-tile"><span class="muted">Gold</span><b style={css({ color: '#ffe9a8' })}>+{fmt(run.gold)}</b></div>
          <div class="sum-tile"><span class="muted">Enemies slain</span><b>{run.kills}</b></div>
          <div class="sum-tile"><span class="muted">Runs it took</span><b>{game.save.runCount}</b></div>
        </div>
        <div class="soft fs16">The next tower is not built yet. You can keep climbing this one for experience, gold and better items.</div>
        <div class="stack12">
          <div class="row12">
            <button type="button" class="btn primary big grow" onClick={climbAgain}>Climb again</button>
            <button type="button" class="btn big grow" onClick={() => go('towers')}>Towers</button>
          </div>
          <div class="row12 center">
            <span class="soft">Climbing again in {Math.max(1, Math.ceil(run.timer))}s</span>
            <div class="bar thin grow" aria-hidden="true">
              <div class="bar-fill" style={css({ width: `${(run.timer / T_VICTORY) * 100}%`, background: '#ffb84a' })} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

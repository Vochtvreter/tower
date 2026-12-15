/**
 * The dock (docs/specs/dock.md): the five places of the game as labelled tabs that are always in view, a rail left
 * of the wide layout and a bar under a phone held upright, each with a mark when something waits there. It stands
 * outside the game's own area, so no screen has to make room for it.
 */

import type { ComponentChildren } from 'preact';
import { TOWERS, finalOf } from '../game/data';
import { hero, isAttempt, perksReady, summitNow } from '../game/sim';
import { CODEX_NAME, DOCK_NAME, DOCK_TABS, changeCount, dockTab, dockTo, game, goBack, pageOpen, saveShown, ui } from '../store';
import type { CodexTab, DockTab, UpgradesPage } from '../store';
import { choreCount, chores } from './chores';
import { css } from './css';
import { navIconStyle } from './gearArt';
import { Keep } from './Hold';
import { Glass } from './SpeedControl';
import { Sprite } from './Sprite';
import { PentaIcon, pentaCalls } from './UpgradesPentagram';
import { riftCalls } from './UpgradesRift';

/** A page's icon, as the Upgrades window's own row draws it. */
export function PageIcon({ page, size = 40 }: { page: UpgradesPage; size?: number }) {
  const c = hero(game);
  if (page === 'char' || page === 'skills' || page === 'gear') return <i class="dock-art" aria-hidden="true" style={navIconStyle(c.classId, page, size)} />;
  if (page === 'rift') return <Glass size={Math.round(size * 0.85)} sand={riftCalls(c) ? '#ffe9a8' : '#1f6f67'} />;
  if (page === 'hunt') return <Sprite name="grave" size={Math.round(size * 0.75)} />;
  if (page === 'alchemy') return <Sprite name="potionVoid" size={Math.round(size * 0.75)} />;
  return <PentaIcon size={Math.round(size * 0.85)} lit={pentaCalls(c.penta)} />;
}

const CODEX_ICON: Record<CodexTab, string> = { bestiary: 'skull', handbook: 'folio', towers: 'pennant', materials: 'mat_pearl' };

export function CodexIcon({ tab, size = 40 }: { tab: CodexTab; size?: number }) {
  return <Sprite name={CODEX_ICON[tab]} size={Math.round(size * 0.75)} />;
}

/** What waits behind a tab: a count (things to buy or place), or a plain mark (something calls, no number to it). */
export function dockMarks(): Record<DockTab, { n: number; mark: boolean; words: string }> {
  const c = hero(game);
  const todo = chores();
  const climber = choreCount(todo, 'char') + choreCount(todo, 'skills') + choreCount(todo, 'gear');
  const perks = pageOpen('hunt') ? perksReady(game) : 0;
  const calls = riftCalls(c) || (!!c.penta && pentaCalls(c.penta));
  const run = game.run;
  const summit = summitNow(game);
  const boss = !!summit && !!run && !c.towers[summit]?.cleared && !isAttempt(run);
  return {
    climb: { n: 0, mark: false, words: '' },
    climber: { n: climber, mark: false, words: climber === 1 ? '1 upgrade ready' : `${climber} upgrades ready` },
    camp: { n: perks, mark: calls, words: perks ? (perks === 1 ? '1 perk ready' : `${perks} perks ready`) : 'something waits' },
    towers: { n: 0, mark: boss, words: boss ? `${finalOf(summit!)?.boss.name ?? 'the final boss'} waits above ${TOWERS[TOWERS[summit!].requires!].name.replace(/^The /, 'the ')}` : '' },
    codex: { n: 0, mark: false, words: '' },
  };
}

function TabIcon({ tab, size }: { tab: DockTab; size: number }) {
  const c = hero(game);
  if (tab === 'climb') return <Sprite name="power" size={Math.round(size * 0.8)} />;
  if (tab === 'climber') return <i class="dock-art" aria-hidden="true" style={navIconStyle(c.classId, 'char', size)} />;
  if (tab === 'camp') return <Sprite name="potionVoid" size={Math.round(size * 0.8)} />;
  if (tab === 'towers') return <Sprite name="pennant" size={Math.round(size * 0.8)} />;
  return <Sprite name="folio" size={Math.round(size * 0.8)} />;
}

function Tabs() {
  const on = dockTab();
  const marks = dockMarks();
  const size = ui.layout.dockH ? 30 : ui.layout.side ? 30 : 36;
  return (
    <>
      {DOCK_TABS.map((t) => {
        const m = marks[t];
        const waits = m.n > 0 || m.mark;
        return (
          <button type="button" key={t} class={`dock-tab ${on === t ? 'on' : ''}`} aria-current={on === t ? 'page' : undefined} data-track={`dock-${t}`} onClick={() => dockTo(t)}>
            <span class="dock-ico">
              <TabIcon tab={t} size={size} />
              {m.n > 0 ? <i class="dock-n" aria-hidden="true">{m.n > 99 ? '99+' : m.n}</i> : m.mark ? <i class="dock-dot" aria-hidden="true" /> : null}
            </span>
            <b>{DOCK_NAME[t]}</b>
            {waits && <span class="sr">{m.words}</span>}
          </button>
        );
      })}
    </>
  );
}

/**
 * The dock, placed beside the game's area (`.viewport`) and scaled with it. `off` while something covers the whole
 * game and takes every press (meditation, a scene, Settings, a notice): it stays where it is, dimmed, so nothing jumps.
 */
export function Dock({ off }: { off: boolean }) {
  const l = ui.layout;
  const bar = l.dockH > 0;
  const run = game.run;
  return (
    <nav
      class={`dock ${bar ? 'bar' : 'rail'} ${l.side ? 'side' : ''} ${off ? 'off' : ''}`}
      aria-label="Places"
      inert={off}
      style={css({ left: 0, top: bar ? l.height * l.scale : 0, width: bar ? l.width : l.dockW, height: bar ? l.dockH : l.height, transform: `scale(${l.scale})` })}
    >
      <Keep deps={[saveShown(), changeCount(), l, dockTab(), run?.phase, run?.towerId]}>
        <Tabs />
      </Keep>
    </nav>
  );
}

/** The way back to where a link was followed from, in a window's header: nothing when no link led here. */
export function BackChip(): ComponentChildren {
  const from = ui.cameFrom;
  if (!from) return null;
  return (
    <button type="button" class="upg-btn dock-back" data-track="dock-back" onClick={goBack}>
      ‹ {from.name}
    </button>
  );
}

export { CODEX_NAME };

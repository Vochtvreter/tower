/**
 * The menu (docs/specs/menu.md): a drawer over part of the screen with a way to every page of the Upgrades
 * window, the Codex, Settings and the climbers, each row saying how its page stands. The climb stays in view.
 */

import { useLayoutEffect } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { CLASSES, LINES, MAT_NAME, TOWER_MATS } from '../game/data';
import { hero, levelsReady, litCount, perksReady, skillPoints, unspentPoints, upgradesReady } from '../game/sim';
import { codexTowers, dwellers, metCount, seen } from '../codex';
import { backToMenu, closeMenu, game, go, openCodex, openSettings, openUpgrades, pageOpen, ui } from '../store';
import type { CodexTab, UpgradesPage } from '../store';
import { chores } from './chores';
import { navIconStyle } from './gearArt';
import { Glass } from './SpeedControl';
import { Sprite } from './Sprite';
import { PentaIcon, pentaCalls } from './UpgradesPentagram';
import { riftCalls } from './UpgradesRift';

/** A page's icon, as the Upgrades window's own row draws it. */
export function PageIcon({ page, size = 40 }: { page: UpgradesPage; size?: number }) {
  const c = hero(game);
  if (page === 'char' || page === 'skills' || page === 'gear') return <i class="mn-art" aria-hidden="true" style={navIconStyle(c.classId, page, size)} />;
  if (page === 'rift') return <Glass size={Math.round(size * 0.85)} sand={riftCalls(c) ? '#ffe9a8' : '#1f6f67'} />;
  if (page === 'hunt') return <Sprite name="grave" size={Math.round(size * 0.75)} />;
  if (page === 'alchemy') return <Sprite name="potionVoid" size={Math.round(size * 0.75)} />;
  return <PentaIcon size={Math.round(size * 0.85)} lit={pentaCalls(c.penta)} />;
}

const CODEX_ICON: Record<CodexTab, string> = { bestiary: 'skull', handbook: 'folio', towers: 'pennant', materials: 'mat_pearl' };
export const CODEX_NAME: Record<CodexTab, string> = { bestiary: 'Bestiary', handbook: 'Handbook', towers: 'Tower lore', materials: 'Materials' };

export function CodexIcon({ tab, size = 40 }: { tab: CodexTab; size?: number }) {
  return <Sprite name={CODEX_ICON[tab]} size={Math.round(size * 0.75)} />;
}

/** One way out of the menu: what it is called, how it stands, and whether something waits there. */
interface Item {
  id: string;
  name: string;
  status: string;
  hot?: boolean;
  /** Not there for this climber yet: shown, and says what brings it. */
  locked?: boolean;
  icon: (size: number) => ComponentChildren;
  run: () => void;
}

interface Group {
  id: string;
  name: string;
  note: string;
  items: Item[];
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The menu's groups for the climber as it is now: only pages it has, each with its status. */
export function menuGroups(): Group[] {
  const c = hero(game);
  const page = (id: UpgradesPage, name: string, status: string, hot = false): Item => ({ id, name, status, hot, icon: (size) => <PageIcon page={id} size={size} />, run: () => openUpgrades(id) });
  const levels = levelsReady(c);
  const points = unspentPoints(c);
  const skills = skillPoints(c);
  const gear = upgradesReady(game);
  const train = chores().some((t) => t.id === 'train');
  const climber: Item[] = [
    page('char', 'Character', levels ? plural(levels, 'level ready', 'levels ready') : points ? plural(points, 'point to place', 'points to place') : `Level ${c.level}`, levels + points > 0),
    page('skills', `${CLASSES[c.classId].skillWord}s`, skills ? plural(skills, 'skill point', 'skill points') : train ? 'A skill point to train' : 'Ranks and alterations', skills > 0 || train),
    page('gear', 'Gear', gear ? plural(gear, 'upgrade ready', 'upgrades ready') : 'Nothing to pay for yet', gear > 0),
  ];
  const camp: Item[] = [];
  if (pageOpen('alchemy')) {
    const a = c.alchemy;
    const working = a ? Object.values(a.active).filter((s) => s > 0).length : 0;
    const still = a?.still.length ?? 0;
    const making = !!a?.condensing;
    camp.push(page('alchemy', 'Alchemist', still ? plural(still, 'brew at the still', 'brews at the still') : working ? plural(working, 'potion working', 'potions working') : making ? 'Condensing knowledge' : 'The still is empty'));
  } else camp.push({ id: 'alchemy', name: 'Alchemist', status: 'Comes with your first tower cleared', locked: true, icon: (size) => <Sprite name="potionVoid" size={Math.round(size * 0.75)} />, run: () => {} });
  camp.push(page('rift', 'Timewarp', c.rift.warps ? plural(c.rift.warps, 'warp ready', 'warps ready') : `Rift ${Math.floor(c.rift.gauge)}%`, riftCalls(c)));
  if (pageOpen('hunt')) {
    const perks = perksReady(game);
    camp.push(page('hunt', 'The Hunt', perks ? plural(perks, 'perk ready', 'perks ready') : plural(Object.keys(c.perks).length, 'perk held', 'perks held'), perks > 0));
  }
  if (c.penta) camp.push(page('pentagram', 'Pentagram', pentaCalls(c.penta) ? 'A better stone waits' : `${litCount(c.penta)} of ${LINES.length} lines lit`, pentaCalls(c.penta)));
  const towers = codexTowers(c);
  const all = towers.reduce((n, t) => n + dwellers(t).length, 0);
  const known = towers.reduce((n, t) => n + metCount(c, t), 0);
  const mats = [...new Set(towers.flatMap((t) => Object.values(TOWER_MATS[t])))].filter((m) => MAT_NAME[m]);
  const codex = (tab: CodexTab, status: string): Item => ({ id: tab, name: CODEX_NAME[tab], status, icon: (size) => <CodexIcon tab={tab} size={size} />, run: () => openCodex(tab) });
  return [
    { id: 'climber', name: 'Climber', note: 'what makes you stronger', items: climber },
    { id: 'camp', name: 'Camp', note: 'places you visit', items: camp },
    {
      id: 'codex',
      name: 'Codex',
      note: 'what you have learned',
      items: [
        codex('bestiary', `${known} of ${all} met`),
        codex('handbook', 'Stats and rules'),
        codex('towers', `${towers.filter((t) => c.towers[t]?.cleared).length} of ${towers.length} cleared`),
        codex('materials', `${mats.filter((m) => (c.mats[m] ?? 0) > 0 || seen(c, towers.find((t) => Object.values(TOWER_MATS[t]).includes(m))!)).length} of ${mats.length} found`),
      ],
    },
    {
      id: 'game',
      name: 'Game',
      note: '',
      items: [
        { id: 'settings', name: 'Settings', status: 'Sound, motion, view', icon: (size) => <Sprite name="cog" size={Math.round(size * 0.7)} />, run: () => { closeMenu(); openSettings(); } },
        { id: 'climbers', name: 'Climbers', status: `${CLASSES[c.classId].name} · change`, icon: (size) => <Sprite name="logo" size={Math.round(size * 0.7)} />, run: () => { closeMenu(); go('class'); } },
      ],
    },
  ];
}

function focusOnce(el: HTMLButtonElement | null) {
  if (el && !el.dataset.focused) {
    el.dataset.focused = '1';
    el.focus({ preventScroll: true });
  }
}

/** The drawer: the same ways out as rows, over part of the screen, with the climb still in view. */
function Drawer() {
  const groups = menuGroups();
  return (
    <div class="mn-drawer-wrap">
      <button type="button" class="mn-veil" aria-label="Close the menu" data-track="menu-veil" onClick={closeMenu} />
      <section class="mn-drawer" role="dialog" aria-modal="true" aria-label="Menu">
        <header class="mn-dhead">
          <h1>Menu</h1>
          <button type="button" class="upg-btn" aria-label="Close the menu" onClick={closeMenu} ref={focusOnce}>
            Close
          </button>
        </header>
        <div class="mn-dbody">
          {groups.map((g) => (
            <>
              <div class="mn-dgroup" key={g.id}>
                {g.name}
              </div>
              {g.items.map((it) => (
                <button type="button" key={it.id} class={`mn-row ${it.hot ? 'hot' : ''} ${it.locked ? 'locked' : ''}`} disabled={it.locked} data-track={`menu-${it.id}`} onClick={it.run}>
                  <span class="mn-ico">{it.icon(34)}</span>
                  <span class="mn-words">
                    <b>{it.name}</b>
                    <em>{it.status}</em>
                  </span>
                </button>
              ))}
            </>
          ))}
        </div>
      </section>
    </div>
  );
}

/** The menu while it is open. Escape closes it. */
export function Menu() {
  const open = ui.menu;
  useLayoutEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !ui.settingsOpen && !ui.notice) closeMenu();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  if (!open) return null;
  return <Drawer />;
}

/** The way back to the menu from a page it led to . */
export function MenuBack() {
  return (
    <button type="button" class="upg-btn mn-back" data-track="menu-back" onClick={backToMenu}>
      ‹ Menu
    </button>
  );
}


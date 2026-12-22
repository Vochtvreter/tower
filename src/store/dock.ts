/**
 * The dock (docs/specs/dock.md): which of its five tabs the player is on, going to one, following a link from one
 * page to another with the way back kept (`ui.cameFrom`), and opening and paging the Codex (`ui.codex`).
 */

import { CLASSES, TOWERS, TOWER_ORDER } from '../game/data';
import { alchemyOpen, merchantOpen, hero, huntShown } from '../game/sim';
import { codexTowers, dwellers, floorFor, metCount } from '../codex';
import { go, whenClimberChanges } from './actions';
import { look } from './saving';
import { game, ui } from './state';
import type { CodexTab, CodexView, UpgradesPage } from './state';
import { closeUpgrades, lastUpgradesPage, openUpgrades } from './upgrades';

/** The dock's tabs: the climb, what grows the climber, the places it visits, the towers and what it has learned. */
export type DockTab = 'climb' | 'climber' | 'camp' | 'towers' | 'codex';
export const DOCK_TABS: DockTab[] = ['climb', 'climber', 'camp', 'towers', 'codex'];
export const DOCK_NAME: Record<DockTab, string> = { climb: 'Climb', climber: 'Climber', camp: 'Camp', towers: 'Towers', codex: 'Codex' };

/** The pages of the Upgrades window behind each tab, in the order its row shows them. Every page is in one. */
export const DOCK_PAGES: Record<'climber' | 'camp', UpgradesPage[]> = { climber: ['char', 'skills', 'gear'], camp: ['alchemy', 'merchant', 'pentagram', 'rift', 'hunt', 'plan'] };
/** The Codex's pages in its own row: Tower lore is reached from the Towers tab. */
export const CODEX_TABS: CodexTab[] = ['bestiary', 'handbook', 'materials'];
export const CODEX_NAME: Record<CodexTab, string> = { bestiary: 'Bestiary', handbook: 'Handbook', towers: 'Tower lore', materials: 'Materials' };

/** The tab a page of the Upgrades window is behind. */
export function tabOfPage(page: UpgradesPage): 'climber' | 'camp' {
  return DOCK_PAGES.climber.includes(page) ? 'climber' : 'camp';
}

/** A page's name, as its row and the way back say it. */
export function pageName(page: UpgradesPage): string {
  if (page === 'skills' && game.save.classId) return `${CLASSES[hero(game).classId].skillWord}s`;
  return { char: 'Character', skills: 'Skills', gear: 'Gear', rift: 'Timewarp', hunt: 'The Hunt', alchemy: 'Alchemist', pentagram: 'Pentagram', merchant: 'Merchant', plan: 'Plan' }[page];
}

type Place = Pick<typeof ui, 'screen' | 'upgrades' | 'codex'>;

/** The tab the player is on: the one rule for it, which the dock, the windows' headers and the way back all ask. */
export function dockTab(u: Place = ui): DockTab {
  if (u.screen === 'towers') return 'towers';
  if (u.codex) return u.codex.tab === 'towers' ? 'towers' : 'codex';
  if (u.upgrades) return tabOfPage(u.upgrades.page);
  return 'climb';
}

/** What a place is called on the way back to it. */
function placeName(u: Place): string {
  if (u.screen === 'towers') return 'Towers';
  if (u.codex) return CODEX_NAME[u.codex.tab];
  if (u.upgrades) return pageName(u.upgrades.page);
  return 'Climb';
}

/** The page each half of the Upgrades window was last left on this session. */
const lastOf: Partial<Record<'climber' | 'camp', UpgradesPage>> = {};

/** Leaves the window that is open, remembering where it stood. */
function leave() {
  const u = ui.upgrades;
  if (u) lastOf[tabOfPage(u.page)] = u.page;
  closeUpgrades();
  closeCodex();
}

/** Go to a tab of the dock: the page of it last seen, or its first. Pressing the tab one is on changes nothing. */
export function dockTo(tab: DockTab) {
  if (!game.save.classId || !game.run) return;
  if (tab === dockTab() && !(tab === 'towers' && ui.codex)) return;
  leave();
  look(() => (ui.cameFrom = null));
  if (tab === 'towers') return go('towers');
  if (ui.screen !== 'main') go('main');
  if (tab === 'codex') openCodex(lastCodex && lastCodex.tab !== 'towers' ? lastCodex.tab : 'bestiary');
  else if (tab !== 'climb') {
    const last = lastOf[tab] ?? (tabOfPage(lastUpgradesPage()) === tab ? lastUpgradesPage() : undefined);
    openUpgrades(last && pageOpen(last) ? last : DOCK_PAGES[tab].find(pageOpen)!);
  }
}

/** Tower lore, which stands behind the Towers tab. */
export function openLore() {
  leave();
  if (ui.screen !== 'main') go('main');
  openCodex('towers');
}

/**
 * Follow a link from where the player stands to another page (an enemy to its Bestiary entry, a material to the
 * Codex): `to` opens it, and where they stood is kept as the way back, shown in the page's header.
 */
export function follow(to: () => void) {
  const from = { name: placeName(ui), screen: ui.screen, upgrades: ui.upgrades, codex: ui.codex ? { ...ui.codex } : null };
  const back = ui.cameFrom;
  to();
  // A second link from the page a link led to keeps the first way back: the trail is one step, to where the player set out.
  look(() => (ui.cameFrom = back ?? from));
}

/** From the room to an enemy's Bestiary entry, when the Codex has one for it (the final bosses have none). */
export function toMonster(type: string, tower: string) {
  if (!TOWERS[tower] || !dwellers(tower).some((d) => d.type === type)) return;
  follow(() => {
    openCodex('bestiary');
    codexMonster(type, tower);
  });
}

/** From the room to the climber's own page. */
export function toClimber() {
  follow(() => openUpgrades('char'));
}

/** Back to where a link was followed from, as it stood. */
export function goBack() {
  const from = ui.cameFrom;
  if (!from) return;
  leave();
  if (ui.screen !== from.screen) go(from.screen);
  look(() => {
    ui.cameFrom = null;
    ui.upgrades = from.upgrades;
    ui.codex = from.codex;
    ui.tip = null;
  });
}

/** Whether a page of the Upgrades window is there for this climber yet (the Hunt, the alchemist and the Pentagram arrive as finds, and the Hunt goes again once its tree is whole). */
export function pageOpen(page: UpgradesPage): boolean {
  const c = hero(game);
  if (page === 'hunt') return huntShown(c);
  if (page === 'alchemy') return alchemyOpen(c);
  if (page === 'merchant') return merchantOpen(c);
  // The plan comes with the first clear, with the alchemist: before it there is one tower to farm.
  if (page === 'plan') return alchemyOpen(c);
  if (page === 'pentagram') return !!c.penta;
  return true;
}

/** The Codex where it was left this session, or on the tower the climber stands at. */
let lastCodex: CodexView | null = null;

function freshCodex(): CodexView {
  const c = hero(game);
  // The tower the climber stands at, or while nothing of it is met yet (it has only just arrived), the last one it knows.
  const here = TOWERS[c.towerId] && TOWER_ORDER.includes(c.towerId) ? c.towerId : TOWER_ORDER[0];
  const tower = metCount(c, here) > 0 ? here : ([...codexTowers(c)].reverse().find((t) => metCount(c, t) > 0) ?? here);
  const monster = dwellers(tower)[0].type;
  return { tab: 'bestiary', tower, monster, floor: floorFor(c, tower, monster), stat: 'health', book: 'stats' };
}

export function openCodex(tab?: CodexTab) {
  look(() => {
    if (!game.save.classId) return;
    ui.codex = { ...(lastCodex ?? freshCodex()), ...(tab ? { tab } : {}) };
    ui.upgrades = null;
    ui.tip = null;
  });
}

export function closeCodex() {
  look(() => {
    if (ui.codex) lastCodex = ui.codex;
    ui.codex = null;
    ui.tip = null;
  });
}

export function viewCodex(change: (v: CodexView) => void) {
  look(() => {
    if (ui.codex) change(ui.codex);
  });
}

/** The Bestiary's tower: its first monster, on the floor the climber knows it from. */
export function codexTower(tower: string) {
  viewCodex((v) => {
    v.tower = tower;
    v.monster = dwellers(tower)[0].type;
    v.floor = floorFor(hero(game), tower, v.monster);
  });
}

export function codexMonster(type: string, tower?: string) {
  viewCodex((v) => {
    if (tower) v.tower = tower;
    v.tab = 'bestiary';
    v.monster = type;
    v.floor = floorFor(hero(game), v.tower, type);
  });
}

// Another climber opens the Codex where it stands itself, and each tab on its own first page.
whenClimberChanges(() => {
  lastCodex = null;
  delete lastOf.climber;
  delete lastOf.camp;
});

/**
 * The menus under test (docs/specs/menu.md): opening and closing the menu (the hub or the drawer), going from
 * it to a page, a half of the Upgrades window or the Codex, and paging the Codex (`ui.menu`, `ui.codex`).
 */

import { TOWERS, TOWER_ORDER } from '../game/data';
import { alchemyOpen, hero, huntOpen } from '../game/sim';
import { codexTowers, dwellers, floorFor, metCount } from '../codex';
import { act } from './saving';
import { game, ui } from './state';
import type { CodexTab, CodexView, PageGroup, UpgradesPage } from './state';
import { GROUP_PAGES, lastPageIn, openUpgrades } from './upgrades';

/** Whether a page of the Upgrades window is there for this climber yet (the Hunt, the alchemist and the Pentagram arrive as finds). */
export function pageOpen(page: UpgradesPage): boolean {
  const c = hero(game);
  if (page === 'hunt') return huntOpen(c);
  if (page === 'alchemy') return alchemyOpen(c);
  if (page === 'pentagram') return !!c.penta;
  return true;
}

export function openMenu() {
  act(() => {
    if (!game.save.classId) return;
    ui.menu = true;
    ui.upgrades = null;
    ui.codex = null;
    ui.tip = null;
  });
}

export function closeMenu() {
  act(() => {
    ui.menu = false;
    ui.tip = null;
  });
}

/** A half of the Upgrades window, on the page it was left on (the tab bar's Upgrades and Camp). */
export function openGroup(group: PageGroup, page?: UpgradesPage) {
  const last = page ?? lastPageIn(group);
  openUpgrades(pageOpen(last) ? last : GROUP_PAGES[group].find(pageOpen));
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
  act(() => {
    if (!game.save.classId) return;
    ui.codex = { ...(lastCodex ?? freshCodex()), ...(tab ? { tab } : {}) };
    ui.menu = false;
    ui.upgrades = null;
    ui.tip = null;
  });
}

export function closeCodex() {
  act(() => {
    if (ui.codex) lastCodex = ui.codex;
    ui.codex = null;
    ui.tip = null;
  });
}

export function viewCodex(change: (v: CodexView) => void) {
  act(() => {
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

/** From a page back to the menu it was reached from. */
export function backToMenu() {
  act(() => {
    if (ui.codex) lastCodex = ui.codex;
    ui.codex = null;
  });
  openMenu();
}

/** Forget where the Codex was left (a progress reset, a change of climber). */
export function forgetCodex() {
  lastCodex = null;
}

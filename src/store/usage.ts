/**
 * Usage tracking's side in the store (the recorder is `src/usage.ts`): where
 * the player is in the UI, worked out from `ui` (`placeOf`), noted once a
 * frame by the game loop, and the page's clicks, its leaving and the
 * Settings switch passed on to the recorder. Also how the game plays, for
 * tuning: every climb with the forecast it set off under and the build it
 * was made with (`noteClimb`), attempts on the final boss, what is bought
 * (`noteBuys`), the rift and what time away brought.
 */

import { CLASS_SKILLS, GEAR_LINES } from '../game/data';
import { placeAt } from '../game/forecast';
import type { Forecast } from '../game/forecast';
import { hero, levelsReady, litCount, stoneById, unspentPoints } from '../game/sim';
import type { Character, RunResult, Save } from '../game/types';
import { PIECES, POINT_IDS } from '../game/types';
import { POSTHOG, clickTarget, currentPlace, flushUsage, leaveUsage, notePlace, noteUsage, setUsageOn, startUsage, usageLogText } from '../usage';
import type { ClickNode, Collector, UsageData } from '../usage';
import { notifySoon } from './redraw';
import { SETTINGS_KEY, game, settings, storage, ui } from './state';
import type { ClimbSetOff } from './state';

/** The commit the page was built from (`vite.config.ts`), sent with every event: tuning changes from build to build. */
declare const __BUILD__: string;

type UiState = typeof ui;

/**
 * Where the player is, as a path: the screen, then whatever covers it
 * (a notice, the settings window, meditation, the Upgrades window with its
 * page and tab), or on the main screen the camera's view. `away` while the
 * tab is hidden.
 */
export function placeOf(u: Pick<UiState, 'screen' | 'camera' | 'upgrades' | 'settingsOpen' | 'meditation' | 'notice'> & Partial<Pick<UiState, 'faceoff' | 'bloodMoon' | 'ending' | 'codex'>>, hidden = false): string {
  if (hidden) return 'away';
  if (u.notice) return `notice/${u.notice.kind}`;
  if (u.settingsOpen) return 'settings';
  if (u.screen !== 'main') return u.screen;
  if (u.faceoff) return 'faceoff';
  if (u.bloodMoon) return 'bloodmoon';
  if (u.ending) return 'ending';
  // The answer as a path or a tree (or weighing one) is a place of its own.
  if (u.meditation) return `meditation/${u.meditation.screen}${u.meditation.view && u.meditation.view !== 'path' ? `/${u.meditation.view}` : ''}`;
  if (u.codex) return `codex/${u.codex.tab}`;
  if (u.upgrades) return u.upgrades.page === 'gear' ? `upgrades/gear/${u.upgrades.gear}` : `upgrades/${u.upgrades.page}`;
  return `main/${u.camera}`;
}

/** How far the player is, sent with each move so the paths can be split by it. */
function progress(): Record<string, string | number> {
  if (!game.save.classId) return { runs: game.save.runCount };
  const c = hero(game);
  return { cls: c.classId, level: c.level, tower: game.run?.towerId ?? hero(game).towerId, runs: game.save.runCount };
}

/**
 * Where this page sends its events, or null. Only a built game on a real
 * address sends (the live site), so development, tests and the measuring
 * scripts on `localhost` stay out of the data; `?track` sends from anywhere
 * (to try it), `?notrack` from nowhere (the owner's own play, and the
 * script that checks the live site).
 */
export function collectorFor(search: string, hostname: string, built: boolean): Collector | null {
  if (/[?&]notrack\b/.test(search)) return null;
  if (/[?&]track\b/.test(search)) return POSTHOG;
  const local = hostname === 'localhost' || hostname.startsWith('127.') || hostname === '[::1]' || hostname === '';
  return built && !local ? POSTHOG : null;
}

/** A stored opt-out wins even if this tab has not yet handled the change. */
export function usageAllowed(): boolean {
  if (!settings.usage) return false;
  try {
    return JSON.parse(storage()?.getItem(SETTINGS_KEY) ?? '{}')?.usage !== false;
  } catch {
    return false;
  }
}

function syncOptOut() {
  if (settings.usage && !usageAllowed()) {
    settings.usage = false;
    setUsageOn(false);
    notifySoon();
  }
}

/** Start recording, follow the page's clicks and its leaving. Called once, by `startLoop`. */
export function startUsageWatch() {
  syncOptOut();
  window.addEventListener('storage', (event) => {
    if (event.key === SETTINGS_KEY || event.key === null) syncOptOut();
  });
  window.addEventListener('pageshow', syncOptOut);
  startUsage({
    on: settings.usage,
    consent: usageAllowed,
    place: placeOf(ui, document.hidden),
    storage: storage(),
    collector: collectorFor(location.search, location.hostname, import.meta.env.PROD),
    build: __BUILD__,
    context: {
      build: __BUILD__,
      width: window.innerWidth,
      height: window.innerHeight,
      scale: Math.round(ui.layout.scale * 100) / 100,
      touch: matchMedia('(pointer: coarse)').matches,
      returning: !!game.save.classId,
      ...progress(),
    },
  });
  // Captured before the click does its job, so it is recorded where it was made.
  document.addEventListener(
    'click',
    (e) => {
      const { kind, target } = clickTarget(e.target as unknown as ClickNode);
      noteUsage('click', { kind, target, phase: game.run?.phase ?? 'none' });
    },
    true,
  );
  window.addEventListener('pagehide', () => leaveUsage('closed'));
  noteBuys();
}

/** Note where the player is: once a frame, from the game loop (and in a background tab, from its timer). */
export function watchUsage() {
  const place = placeOf(ui, document.hidden);
  if (place !== currentPlace()) {
    notePlace(place, progress());
    // A hidden tab may never come back: send what waits now.
    if (place === 'away') return flushUsage(true);
  }
  flushUsage();
}

/* ------------------------------------------------------------------ */
/* How the game plays                                                  */
/* ------------------------------------------------------------------ */

const round = (n: number, places = 2) => Math.round(n * 10 ** places) / 10 ** places;

/**
 * The climber's build as plain figures: where the points are, each piece's
 * tier, every gear line's rank, each skill's rank, the alterations learned,
 * the trainings done and the Hunt's perks. Sent with a climb's end, so a
 * result can be read against what the climber was.
 */
export function buildData(c: Character): UsageData {
  const out: UsageData = { unspent: unspentPoints(c), trained: c.trained };
  for (const p of POINT_IDS) out[`pt_${p}`] = c.points[p] ?? 0;
  let ranks = 0;
  for (const piece of PIECES) out[`tier_${piece}`] = c.tiers[piece] ?? 0;
  for (const line of GEAR_LINES[c.classId]) {
    const rank = c.ranks[line.id] ?? 0;
    out[`gear_${line.id}`] = rank;
    ranks += rank;
  }
  out.gear_ranks = ranks;
  const five = CLASS_SKILLS[c.classId] as string[];
  let skillRanks = 0;
  for (const id of five) {
    const rank = c.skillRanks?.[id] ?? 1;
    out[`skill_${id}`] = rank;
    skillRanks += rank;
  }
  out.skill_ranks = skillRanks;
  out.alters = c.skills.filter((id) => !five.includes(id)).sort().join(',');
  const perks = Object.entries(c.perks ?? {}).filter(([, n]) => n > 0);
  out.perk_ranks = perks.reduce((sum, [, n]) => sum + n, 0);
  out.perks = perks.map(([id, n]) => `${id}:${n}`).sort().join(',');
  // The Pentagram: the lines lit and each place's stone, as kind and tier.
  if (c.penta) {
    const p = c.penta;
    out.penta_lit = litCount(p);
    out.pact = p.bound ?? '';
    out.penta = p.board.map((id) => {
      const s = stoneById(p, id);
      return s ? `${s.kind}${s.tier}` : '-';
    }).join(',');
  }
  return out;
}

/** The Pentagram: a stone set, taken out, grafted, recut, transmuted, or dust ground (`what`). */
export function notePenta(what: string, data: UsageData = {}) {
  if (!game.save.classId) return;
  const c = hero(game);
  noteUsage('pentagram', { what, dust: c.penta?.dust ?? 0, ...data, ...progress(), ...buildData(c) });
}

/**
 * A forecast beside what a climb then did: the share of forecast climbs that
 * clear (`fc_clear`), the depth and floor it called usual, and `fc_worse`,
 * the share of its climbs that ended in the same room or sooner. A climb with
 * a small `fc_worse` ended earlier than nearly everything the forecast
 * played: bad luck, or a forecast that is wrong about this build.
 */
export function forecastData(f: Forecast, depth: number, cleared: boolean): UsageData {
  const room = cleared ? f.totalRooms : Math.min(f.totalRooms - 1, Math.max(0, Math.floor(depth)));
  let worse = 0;
  for (let i = 0; i <= room && i < f.ends.length; i++) worse += f.ends[i];
  return {
    fc_climbs: f.climbs,
    fc_clear: round(f.clears / f.climbs, 3),
    fc_depth: round(f.depth),
    fc_floor: placeAt(f.towerId, f.depth).floor,
    fc_seconds: Math.round(f.seconds),
    fc_worse: round(worse / f.climbs, 3),
    // How far the climb ended from the forecast's usual depth, in rooms (under zero: sooner).
    fc_gap: round(depth - f.depth),
  };
}

/** The forecast of the climber as they stand, if one is known; given by `src/forecasting.ts`, which the store cannot import. */
let forecastNow: (() => Forecast | undefined) | null = null;

export function provideForecast(peek: () => Forecast | undefined) {
  forecastNow = peek;
}

/** What to note as a climb sets off, for `ui.climbStart`: the forecast is the one known now, never one asked for. */
export function climbSetOff(): ClimbSetOff {
  const towerId = game.run?.towerId ?? hero(game).towerId;
  return { at: Date.now(), hunt: !!hero(game).hunt?.[towerId], forecast: forecastNow?.() ?? null };
}

/** What the climber holds and how the game is being played, sent with a climb's end. */
function standing(c: Character): UsageData {
  return {
    gold_held: Math.round(hero(game).gold),
    xp_held: Math.round(c.xp),
    levels_ready: levelsReady(c),
    speed: game.save.speed,
    onward: !!c.onward,
    // Whether the player was at the game when it ended (an input in the last minute, on a tab in view).
    watched: !document.hidden && (game.away ?? 0) < 60,
  };
}

/**
 * A climb ended: how and where, what struck last, what it earned, the
 * forecast it set off under and the build that made it.
 */
export function noteClimb(result: RunResult, c: Character, start: { level: number; usage?: ClimbSetOff } | null) {
  const set = start?.usage;
  const f = set?.forecast && set.forecast.towerId === result.towerId ? set.forecast : null;
  noteUsage('climb', {
    outcome: result.outcome,
    floor: result.floor,
    seconds: Math.round(result.time),
    ...progress(),
    tower: result.towerId,
    start_level: start?.level ?? c.level,
    depth: round(result.depth),
    room: result.roomName,
    foe: result.lastHit?.enemyType ?? '',
    hit: Math.round(result.lastHit?.damage ?? 0),
    kills: result.kills,
    xp: Math.round(result.xp),
    gold: Math.round(result.gold + result.reward),
    new_best: result.newBest,
    hunt: set?.hunt ?? false,
    // Real seconds from setting off to the end: with `seconds`, the speed it was really played at.
    real: set ? Math.round((Date.now() - set.at) / 1000) : -1,
    forecast: !!f,
    ...(f ? forecastData(f, result.depth, result.outcome === 'cleared') : {}),
    ...standing(c),
    ...buildData(c),
  });
}

/** An attempt on the final boss ended: how far it got, and the build that made it. */
export function noteFinal(result: RunResult, c: Character) {
  noteUsage('final', {
    summit: result.towerId,
    outcome: result.outcome,
    share: round(result.final?.share ?? 0, 3),
    phase: result.final?.phase ?? 0,
    seconds: Math.round(result.time),
    attempts: hero(game).towers[result.towerId]?.attempts ?? 0,
    foe: result.lastHit?.enemyType ?? '',
    ...progress(),
    ...standing(c),
    ...buildData(c),
  });
}

/** What of a climber can be bought, as it was after the last action. */
interface Bought {
  save: Save;
  classId: string;
  level: number;
  trained: number;
  skillRanks: Readonly<Record<string, number>>;
  skills: readonly string[];
  ranks: Record<string, number>;
  tiers: Record<string, number>;
  perks: Readonly<Record<string, number>>;
}

let bought: Bought | null = null;

function boughtNow(c: Character): Bought {
  return { save: game.save, classId: c.classId, level: c.level, trained: c.trained, skillRanks: c.skillRanks ?? {}, skills: [...c.skills], ranks: { ...c.ranks }, tiers: { ...c.tiers }, perks: c.perks ?? {} };
}

/**
 * What changed between two standings of one climber, as purchases:
 * `what` (level, train, skill, alter, gear, tier, perk), `id` and the rank
 * or level it is at now.
 */
export function buysBetween(was: Omit<Bought, 'save'>, now: Omit<Bought, 'save'>): { what: string; id: string; to: number; n: number }[] {
  // `n` is how many were bought at once (Level up ×N, a line's Max: ux T7).
  const out: { what: string; id: string; to: number; n: number }[] = [];
  if (now.level > was.level) out.push({ what: 'level', id: 'level', to: now.level, n: now.level - was.level });
  if (now.trained > was.trained) out.push({ what: 'train', id: 'train', to: now.trained, n: now.trained - was.trained });
  const raised = (what: string, a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>, from: number) => {
    for (const id of Object.keys(b)) if (b[id] > (a[id] ?? from)) out.push({ what, id, to: b[id], n: b[id] - (a[id] ?? from) });
  };
  raised('skill', was.skillRanks, now.skillRanks, 1);
  for (const id of now.skills) if (!was.skills.includes(id)) out.push({ what: 'alter', id, to: 1, n: 1 });
  raised('gear', was.ranks, now.ranks, 0);
  raised('tier', was.tiers, now.tiers, 0);
  raised('perk', was.perks, now.perks, 0);
  return out;
}

/**
 * Note what the last action bought (called after every one, by `act`): the
 * climber is set beside how it stood after the action before. Another
 * climber or another save starts over, with nothing bought.
 */
export function noteBuys() {
  if (!game.save.classId) {
    bought = null;
    return;
  }
  const c = hero(game);
  const was = bought;
  // Nothing bought changes these, so most actions end here.
  if (was && was.save === game.save && was.classId === c.classId && was.level === c.level && was.trained === c.trained && was.skillRanks === (c.skillRanks ?? was.skillRanks) && was.perks === (c.perks ?? was.perks) && was.skills.length === c.skills.length && same(was.ranks, c.ranks) && same(was.tiers, c.tiers)) return;
  const now = boughtNow(c);
  bought = now;
  if (!was || was.save !== now.save || was.classId !== now.classId) return;
  const held = { gold_held: Math.round(hero(game).gold), xp_held: Math.round(c.xp), phase: game.run?.phase ?? 'none' };
  for (const buy of buysBetween(was, now)) noteUsage('buy', { ...buy, ...progress(), ...held });
}

function same(a: Record<string, number>, b: Record<string, number>): boolean {
  for (const k in b) if (a[k] !== b[k]) return false;
  return true;
}

/** The rift: a craving fed (`fed`), a warp started (`warp`) or spent (`spent`). */
export function noteRift(what: 'fed' | 'warp' | 'spent', data: UsageData = {}) {
  if (!game.save.classId) return;
  const r = hero(game).rift;
  noteUsage('rift', { what, warps: r.warps, ...data, ...progress() });
}

/** The alchemist: knowledge condensed, a potion brewed or drunk, a recipe kept up or let go. */
export function noteAlchemy(what: 'condense' | 'research' | 'brew' | 'steep' | 'drink' | 'keep' | 'unkeep' | 'addition' | 'unaddition' | 'upgrade' | 'repeat' | 'unrepeat', data: UsageData = {}) {
  if (!game.save.classId) return;
  const c = hero(game);
  noteUsage('alchemy', { what, ...data, know: c.alchemy?.know ?? 0, gold_held: Math.round(c.gold), xp_held: Math.round(c.xp), ...progress() });
}

/** The merchant: a lot traded (what went and came), or him sent away for new offers. */
export function noteMerchant(what: 'trade' | 'away', data: UsageData = {}) {
  if (!game.save.classId) return;
  const c = hero(game);
  noteUsage('merchant', { what, ...data, gold_held: Math.round(c.gold), ...progress() });
}

/** The farming plan: a step added, removed, moved or recounted, the plan followed or set aside, a slot unlocked. */
export function notePlan(what: 'add' | 'remove' | 'move' | 'count' | 'on' | 'off' | 'unlock', data: UsageData = {}) {
  if (!game.save.classId) return;
  const p = hero(game).plan;
  noteUsage('plan', { what, ...data, steps: p?.steps.length ?? 0, slots: p?.slots ?? 0, xp_held: Math.round(hero(game).xp), ...progress() });
}

/** The player is back after time away: how long, whether the game was closed, what it brought, and how long (ms) the player waited for its climbs to be counted. */
export function noteBack(seconds: number, closed: boolean, gains: { xp: number; gold: number; climbs: number; trophies?: [string, number][]; best?: { floor: number } | null; cleared?: string[] }, counted: number) {
  const trophies = (gains.trophies ?? []).reduce((t, [, n]) => t + n, 0);
  noteUsage('back', { seconds: Math.round(seconds), closed, counted: Math.round(counted), xp: Math.round(gains.xp), gold: Math.round(gains.gold), climbs: gains.climbs, trophies, bestFloor: gains.best?.floor ?? 0, clears: gains.cleared?.length ?? 0, ...progress() });
}

export { usageLogText };

/** The Settings switch. */
export function followUsageSetting() {
  setUsageOn(settings.usage);
}

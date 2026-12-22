/**
 * The Upgrades window: a full-screen window over the game for everything the
 * climber grows by (Character, Skills, Gear and the Timewarp),
 * bought on the spot while the climb goes on behind it.
 */

import { useLayoutEffect, useRef } from 'preact/hooks';
import { PACTS, blockShare, weightOf, isSummit, BOON_GIVES, CLASSES, CLASS_SKILLS, POINT_SHARE, SKILLS, pointShareOf, SKILL_MAX_RANK, STAT_INFO, TOWERS, TOWER_RULES, WEIGH, alterationsOf, statText, trainCost, xpToNext } from '../game/data';
import { buildKey } from '../game/forecast';
import { clearsShown, diffSentence, healthLeft, reachDiff, reachText, roomShare } from './ForecastView';
import type { Forecast } from '../game/forecast';
import {
  allocate,
  boonAt,
  boonCurve,
  currentRoom,
  pointsOwned,
  hero,
  heroStats,
  hitHere,
  learn,
  learnProblem,
  levelProblem,
  wornOf,
  rankOf,
  rankUp,
  skillPoints,
  skillPointsInAll,
  skillRankProblem,
  skillText,
  trainProblem,
  unspentPoints,
  weighedStats,
  huntDone,
  huntShown,
  huntText,
  moonRisen,
  alchemyOpen,
  merchantOpen,
  levelsReady,
  perksReady,
  firstBossFight,
  isAttempt,
  rankGain,
  levelCap,
  leastStat,
  pactPowers,
  idleAtGate,
} from '../game/sim';
import type { Character, PointId, StatId } from '../game/types';
import { BOON_IDS, STAT_IDS } from '../game/types';
import { forecastFor, forecastForBuild } from '../forecasting';
import { DOCK_NAME, tabOfPage, act, buyLevels, buyTrainings, changeCount, closeUpgrades, game, heroStatsNow, levelGains, saveShown, showPentagram, showRift, shownStat, tipProps, toast, ui, upgradesBack, useFrame, viewUpgrades } from '../store';
import type { UpgradesPage, UpgradesView } from '../store';
import { MerchantFace, MerchantPage } from './UpgradesMerchant';
import { PlanGlyph, PlanPage } from './UpgradesPlan';
import { choreCount, chores } from './chores';
import { Bar, CoinGlyph, XpGlyph, fmt, skillsTitle, useBroughtUp } from './common';
import { clearShown } from './gate';
import { goldTipProps } from './goldTip';
import { looksOf, navIconStyle } from './gearArt';
import { BackChip } from './Dock';
import { ClimberArt } from './ClimberArt';
import { GearPage } from './UpgradesGear';
import { RiftPage, riftCalls } from './UpgradesRift';
import { PentagramPage, PentaIcon, pentaCalls } from './UpgradesPentagram';
import { AlchemyPage } from './UpgradesAlchemy';
import { HuntPage } from './UpgradesHunt';
import { Glass } from './SpeedControl';
import { Hold } from './Hold';
import { PathMark, TrainMark } from './PathMark';
import { Sprite } from './Sprite';
import { meditateFromUpgrades, meditationWaits } from '../meditating';
import { foeBarColor } from './room/Foe';
import { paceWait } from './ForecastView';
import { actorSheetUrl } from './actorSheetRegistry';

/** The recorded loops of each skill in the climb, by skill or alteration id (an alteration's loop shows once it is learned). */
const LOOPS: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('./upgrades/loops/*.webp', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [path.replace(/^.*\/|\.webp$/g, ''), url]),
);

/** What a bare percentage in the corner's change counts: the share of climbs that clear, the health a sure clear keeps, or a share of a room. */
function unitOf(now: Forecast, start: Forecast): string {
  if (now.clears === now.climbs && start.clears === start.climbs) return ' health';
  if (clearsShown(now) || clearsShown(start)) return isSummit(now.towerId) ? ' wins' : ' clears';
  return isSummit(now.towerId) ? ' of its health' : ' of a room';
}

/**
 * The corner's forecast: where the next climb ends, named as the build bar names it ("F4 · Vestry"), and how
 * far that moved since the window opened, in rooms (R2-B1: a room's share read 96% → 10% as a drop when the
 * climb had gone a room deeper). While the change is still weighed the forecast from the opening stays up.
 */
function Corner({ start }: { start: Forecast | null }) {
  // The panel's pair (playtest Blood Moon round 2: the corner and the panel read 85% and 80% at once): the forecast
  // now against the build before the last change, the headline held while the new one is still weighed.
  const { value: now, before } = forecastForBuild();
  if (!now)
    return (
      <>
        <span class="fs18 upg-fc-at">
          …
          <i class="bb-room" aria-hidden="true" />
        </span>
        <span class="fs16 upg-fc-diff" aria-hidden="true">
          {'\u00a0'}
        </span>
      </>
    );
  const d = before ? reachDiff(now, before) : null;
  const moved = d && d.diff !== '=' && before !== now;
  const shown = moved && d.diff === '…' ? before! : now;
  const open = start && start !== now ? reachDiff(now, start) : null;
  const sinceOpen = open && open.diff !== '=' && open.diff !== '…' ? ` Since you opened this window: ${open.diff === '≈' ? 'within luck' : `${open.diff}${open.diff.endsWith('%') ? unitOf(now, start!) : ''}`}.` : '';
  return (
    <>
      <span class="fs18 upg-fc-at clip" {...tipProps(reachText(shown), (healthLeft(shown) || 'Where the next climb is likely to end.') + sinceOpen)}>
        {reachText(shown)}
        {/* The health a sure clear keeps, or the room's share, as the build bar draws it (round 4: "ends wi…"). */}
        {(roomShare(shown) ?? 0) >= 0.05 && (
          <i class={`bb-room ${shown.clears === shown.climbs ? 'health' : ''}`}>
            <i style={{ transform: `scaleX(${roomShare(shown)})` }} />
          </i>
        )}
      </span>
      {/* The change's line is always there, empty until something moves, so the header keeps its height and the page
          under it does not slide as a buy brings it (playtest Blood Moon round 3, Pia: on a phone the next tap landed
          on what slid under the thumb). */}
      {!moved && (
        <span class="fs16 upg-fc-diff" aria-hidden="true">
          {'\u00a0'}
        </span>
      )}
      {moved && (
        <span class={`fs16 upg-fc-diff ${d.tone}`} {...tipProps('Since your last change', diffSentence(d.diff, now, before) + sinceOpen)}>
          {d.diff === '…' ? 'weighing…' : d.diff === '≈' ? '≈ within luck' : `${d.diff}${d.diff.endsWith('%') ? unitOf(now, before!) : ''}`}
        </span>
      )}
    </>
  );
}

export function Upgrades() {
  const u = ui.upgrades;
  const open = !!u;
  // A layout effect, so Escape works from the first moment the window is on screen.
  useLayoutEffect(() => {
    if (!open) return;
    // Escape steps back (an armed button, then a stone picked) before it closes; Settings or a notice over the window takes it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || ui.settingsOpen || ui.notice) return;
      upgradesBack();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  // Everything but the header's strip shows the save and the window's own state, never the
  // climb itself, so it only redraws when one of those changed.
  const inputs = u ? `${changeCount()}|${game.run?.phase === 'gate'}|${JSON.stringify([ui.layout, u])}|${saveShown()}` : '';
  const shown = useRef('');
  const same = shown.current === inputs;
  shown.current = inputs;
  if (!u) return null;
  return (
    <section class="upg" role="dialog" aria-modal="true" aria-label="Upgrades">
      <header class="upg-head">
        <h1>{DOCK_NAME[tabOfPage(u.page)]}</h1>
        <LiveStrip />
        {/* A first clear not yet answered shows here too, drawn with the window (R2 ux T1); its card is in the panel. */}
        {hero(game).newClear && TOWERS[hero(game).newClear!] && (
          <button type="button" class="upg-clear" data-track="upgrades-clear" onClick={closeUpgrades} {...tipProps(`${TOWERS[hero(game).newClear!].name} cleared`, 'Its card waits beside the climb, with the way to the next tower. Closes this window.')}>
            {TOWERS[hero(game).newClear!].name} cleared!
          </button>
        )}
        <span class="upg-purse">
          <span class="row" {...tipProps('Experience', 'Banked from every climb. Levels and training are bought with it.')}>
            <XpGlyph />
            {fmt(hero(game).xp)} <span class="dim">XP</span>
          </span>
          <span class="row" {...goldTipProps('For training and for raising your gear. Every climb earns more.')}>
            <CoinGlyph />
            {fmt(hero(game).gold)} <span class="dim">gold</span>
          </span>
        </span>
        <BackChip />
      </header>
      <Hold hold={same}>
        <Body u={u} />
      </Hold>
    </section>
  );
}

/** What the strip shows that moves with the climb, for `useFrame`: its bars are far too short for a five-hundredth to show. */
function stripNews() {
  const run = game.run;
  if (!run) return null;
  const share = (n: number, of: number) => Math.round((500 * n) / of);
  const e = run.enemy;
  return [run.phase, run.floor, run.room, share(run.hp, heroStatsNow().maxHp), e?.uid, e && share(e.hp, e.maxHp)].join();
}

/** How the climb behind the window is going, so upgrading never hides a fall. Drawn as the climb moves it. */
function LiveStrip() {
  const box = useRef<HTMLDivElement>(null);
  useFrame(box, stripNews);
  const run = game.run;
  if (!run) return null;
  const max = heroStatsNow().maxHp;
  const head = run.phase === 'dead' ? 'Fallen' : run.phase === 'victory' ? 'Cleared' : 'Still climbing';
  const c = hero(game);
  // At the gate there is no climb to follow: the strip says the next one is about to set off (it does not wait for this window).
  if (run.phase === 'gate')
    return (
      <div ref={box} class="upg-live gate" role="status">
        <span class="upg-lbl">At the gate</span>
        <span class="upg-live-room">{idleAtGate(game) || clearShown() ? 'Waiting to climb' : 'The next climb sets off in a moment'}</span>
      </div>
    );
  const boss = run.phase !== 'dead' && firstBossFight(run);
  return (
    <div ref={box} class={`upg-live ${run.phase}`} role="status" aria-label={`${head}, floor ${run.floor + 1}`}>
      <span class="upg-lbl">{head}</span>
      <span class="upg-live-room">
        Floor {run.floor + 1} · {currentRoom(run).name}
      </span>
      <span class="dim">{c.name}</span>
      <Bar value={run.hp} max={max} color="#e5484d" class="upg-live-bar" />
      {/* A tower's boss on the way to its first clear: one press closes the window to watch it (round 4 ux T6). */}
      {boss ? (
        <button type="button" class="upg-btn small amber upg-live-watch" data-track="watch-boss" onClick={closeUpgrades}>
          {run.enemy!.name} · watch{'\u00a0'}›
        </button>
      ) : null}
      {run.enemy && (
        <>
          {!boss && <span class="dim upg-live-foe">{run.enemy.name}</span>}
          <Bar value={run.enemy.hp} max={run.enemy.maxHp} color={foeBarColor(run.enemy)} class="upg-live-bar" />
        </>
      )}
    </div>
  );
}

function Body({ u }: { u: UpgradesView }) {
  const c = hero(game);
  // What the Upgrades button's badge counts, page by page, so the tabs add up to it (round 5: Nora's badge said 12
  // and the tabs 9 after time away: the tabs counted a level and a point once however many were waiting).
  const todo = chores();
  const charReady = choreCount(todo, 'char');
  const skillReady = choreCount(todo, 'skills');
  const gearReady = choreCount(todo, 'gear');
  const nav: { id: UpgradesPage; name: string; icon: 'char' | 'skills' | 'gear'; ready: number }[] = [
    { id: 'char', name: 'Character', icon: 'char', ready: charReady },
    { id: 'skills', name: skillsTitle(c.classId), icon: 'skills', ready: skillReady },
    { id: 'gear', name: 'Gear', icon: 'gear', ready: gearReady },
  ];
  // The forecast when the window opened, refined for as long as the build is unchanged: the corner's tip says how far the build moved since.
  const now = forecastFor(null);
  if (now && now.climbs >= (u.startForecast?.climbs ?? 0) && buildKey(c, game.run?.towerId ?? hero(game).towerId, null, false) === u.startKey) u.startForecast = now;
  const start = u.startForecast;
  // The window shows the pages of the dock's tab it is on (the climber's, or the camp's): the dock leads to the others.
  const camp = tabOfPage(u.page) === 'camp';
  return (
    <>
      <nav class="upg-nav" aria-label={camp ? 'Camp' : 'Climber'}>
        {!camp && nav.map((n) => (
          <button type="button" key={n.id} class={`upg-navbtn ${u.page === n.id ? 'on' : ''}`} aria-current={u.page === n.id ? 'page' : undefined} onClick={() => viewUpgrades((v) => (v.page = n.id))}>
            <span class="upg-ico">
              <i aria-hidden="true" style={navIconStyle(c.classId, n.icon)} />
              {n.ready > 0 && <i class="upg-dot" aria-hidden="true" />}
            </span>
            <b class="upg-navname">{n.name}</b>
            {n.ready > 0 && <span class="sr">{n.ready === 1 ? '1 upgrade ready' : `${n.ready} upgrades ready`}</span>}
          </button>
        ))}
        {/* The alchemist sets up with the first clear, so it is never an empty page. */}
        {camp && alchemyOpen(c) && (
          <button type="button" class={`upg-navbtn ${u.page === 'alchemy' ? 'on' : ''}`} aria-current={u.page === 'alchemy' ? 'page' : undefined} data-track="nav-alchemy" onClick={() => viewUpgrades((v) => (v.page = 'alchemy'))}>
            <span class="upg-ico">
              <Sprite name="potionVoid" size={30} />
            </span>
            <b class="upg-navname">Alchemist</b>
          </button>
        )}
        {/* The merchant comes with the first clear too (`merchantOpen`). */}
        {camp && merchantOpen(c) && (
          <button type="button" class={`upg-navbtn ${u.page === 'merchant' ? 'on' : ''}`} aria-current={u.page === 'merchant' ? 'page' : undefined} data-track="nav-merchant" onClick={() => viewUpgrades((v) => (v.page = 'merchant'))}>
            <span class="upg-ico">
              <MerchantFace size={30} />
            </span>
            <b class="upg-navname">Merchant</b>
          </button>
        )}
        {/* The Pentagram comes with the Blood Moon, so it is never an empty page. */}
        {camp && c.penta && (
          <button
            type="button"
            class={`upg-navbtn ${u.page === 'pentagram' ? 'on' : ''}`}
            aria-current={u.page === 'pentagram' ? 'page' : undefined}
            onClick={showPentagram}
            {...(pentaCalls(c.penta) ? tipProps('A better stone is in the pouch', 'A higher tier than the stone set where it fits, or a stone for an empty place. The page marks it and shows what setting it would change.') : {})}
          >
            <span class="upg-ico">
              <PentaIcon size={34} lit={pentaCalls(c.penta)} />
              {pentaCalls(c.penta) && <i class="upg-dot" aria-hidden="true" />}
            </span>
            <b class="upg-navname">Pentagram</b>
            {pentaCalls(c.penta) && <span class="sr">A better stone is in the pouch</span>}
          </button>
        )}
        {camp && (
          <button type="button" class={`upg-navbtn ${u.page === 'rift' ? 'on' : ''}`} aria-current={u.page === 'rift' ? 'page' : undefined} onClick={showRift}>
            <span class="upg-ico upg-tw-ico">
              <Glass size={34} sand={riftCalls(c) ? '#ffe9a8' : '#1f6f67'} />
              {riftCalls(c) && <i class="upg-dot" aria-hidden="true" />}
            </span>
            <b class="upg-navname">Timewarp</b>
            {riftCalls(c) && <span class="sr">A warp is ready</span>}
          </button>
        )}
        {/* The Hunt shows itself with the first trophy, so it arrives as a find and never as an empty page (P23), and is folded away once its tree is whole (`huntShown`). */}
        {camp && huntShown(c) && (
          <button type="button" class={`upg-navbtn ${u.page === 'hunt' ? 'on' : ''}`} aria-current={u.page === 'hunt' ? 'page' : undefined} onClick={() => viewUpgrades((v) => (v.page = 'hunt'))}>
            <span class="upg-ico hunt-ico">
              <Sprite name="grave" size={30} />
              {perksReady(game) > 0 && <i class="upg-dot" aria-hidden="true" />}
            </span>
            <b class="upg-navname">The Hunt</b>
            {perksReady(game) > 0 && <span class="sr">{perksReady(game) === 1 ? '1 perk ready' : `${perksReady(game)} perks ready`}</span>}
          </button>
        )}
        {/* The plan comes with the first clear, as the alchemist does: before it there is one tower to farm. Last in Camp, after the owner's order. */}
        {camp && alchemyOpen(c) && (
          <button type="button" class={`upg-navbtn ${u.page === 'plan' ? 'on' : ''}`} aria-current={u.page === 'plan' ? 'page' : undefined} data-track="nav-plan" onClick={() => viewUpgrades((v) => (v.page = 'plan'))}>
            <span class="upg-ico">
              <PlanGlyph size={30} />
            </span>
            <b class="upg-navname">Plan</b>
          </button>
        )}
        <div class="upg-well upg-fc" {...tipProps('Next climb · forecast', 'Where your next climb is likely to end, the average of many simulated climbs, and how far deeper (or shallower) it reaches since your last change, as the panel shows it. It moves with every upgrade you buy here; ≈ means the change is smaller than luck could make it.')}>
          <span class="upg-lbl soft">Next climb · forecast</span>
          <Corner start={start} />
        </div>
        {/* A way to meditation from here (ux T10): it sits down, ending a climb underway; where that waits for the gate (an attempt on the final boss) it asks for the next gate, and shows it is asked (R2 ux T5). */}
        {!meditationWaits() ? (
          <button
            type="button"
            class="upg-btn small upg-med"
            data-track="upgrades-meditate"
            onClick={meditateFromUpgrades}
            {...tipProps('Meditate', 'Closes this and sits down to weigh every upgrade for a goal you pick. Free. A climb underway ends where it stands, as a retreat; the next sets off when you rise.')}
          >
            Meditate
          </button>
        ) : (
          <button
            type="button"
            class={`upg-btn small upg-med ${ui.meditateNext ? 'amber long' : isAttempt(game.run) ? 'long' : ''}`}
            data-track="upgrades-meditate-next"
            aria-pressed={ui.meditateNext}
            onClick={meditateFromUpgrades}
            {...tipProps(ui.meditateNext ? 'Meditating at the gate' : 'Meditate at the gate', ui.meditateNext ? 'When this climb ends, this window closes and you sit down to meditate. Press again to take it back.' : 'Press to sit down as soon as this fight ends; it goes on until then.')}
          >
            {/* A fall or the victory banner is over in a moment: the words stay as they are for it. */}
            {ui.meditateNext ? '✓ Meditate after climb' : isAttempt(game.run) ? 'Meditate after climb' : 'Meditate'}
          </button>
        )}
      </nav>
      <main class="upg-main" key={u.page === 'pentagram' && u.pentaTab === 'pacts' ? 'pacts' : u.page}>
        {u.page === 'char' && <CharacterPage u={u} />}
        {u.page === 'skills' && <SkillsPage u={u} />}
        {u.page === 'gear' && <GearPage u={u} />}
        {u.page === 'rift' && <RiftPage />}
        {u.page === 'hunt' && huntShown(c) && <HuntPage u={u} />}
        {u.page === 'hunt' && !huntShown(c) && <CharacterPage u={u} />}
        {u.page === 'pentagram' && <PentagramPage u={u} />}
        {u.page === 'alchemy' && <AlchemyPage />}
        {u.page === 'merchant' && <MerchantPage />}
        {u.page === 'plan' && <PlanPage />}
      </main>
    </>
  );
}

/* ---------------------------------------------------------------- Character */

/** The − and + of a stat's or a boon's row on the Character page. */
function PointButtons({ name, points, left, place }: { name: string; points: number; left: number; place: (delta: 1 | -1) => void }) {
  return (
    <>
      <button type="button" class="upg-btn sq" disabled={points <= 0} aria-label={`Take a point from ${name}`} onClick={() => place(-1)} {...(points > 0 ? {} : tipProps(name, `No points in ${name} to take back.`))}>
        −
      </button>
      <button type="button" class={`upg-btn sq ${left > 0 ? 'amber' : ''}`} disabled={left <= 0} aria-label={`Put a point in ${name}`} onClick={() => place(1)} {...(left > 0 ? {} : tipProps(name, 'No points to place. Each level gives one, and any point can be taken back and placed again.'))}>
        +
      </button>
    </>
  );
}

/** The stats a point gives this class another share of, in words: " (Armor 7.5%)", or nothing. */
function ownShares(c: Character): string {
  const own = STAT_IDS.filter((s) => pointShareOf(c.classId, s) !== POINT_SHARE);
  return own.length ? ` (${own.map((s) => `${STAT_INFO[s].name} ${Math.round(pointShareOf(c.classId, s) * 1000) / 10}%`).join(', ')})` : '';
}

/** "+52 health, +7 armor, +6 power and +0.02 speed" */
function growthWords(): string {
  // What the stats beside it will read a level on, less what they read now (`levelGains`).
  const g = levelGains();
  const parts = STAT_IDS.map((s) => `${g[s] < 0 ? '−' : '+'}${statText(s, Math.abs(g[s]))} ${STAT_INFO[s].name.toLowerCase()}`);
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** A price's wait at the climber's pace, beside it (balance B11); nothing when it can be paid now. */
function Wait({ xp, gold = 0 }: { xp: number; gold?: number }) {
  const w = paceWait(xp, gold);
  return w ? (
    <span class="dim fs15 upg-wait" {...tipProps('At your pace', `About how long your climbs take to earn what is short of this, at the experience${gold ? ' and gold' : ''} a minute the forecast gives now.`)}>
      {w}
    </span>
  ) : null;
}

/** What one more point in `stat` does to the Weighing's marks, short and in words; null when nothing moves. */
function scaleShift(now: { heavy: StatId | null; light: StatId[] }, then: { heavy: StatId | null; light: StatId[] }, stat: StatId): { text: string; long: string; tone: 'up' | 'down' } | null {
  const name = (x: StatId) => STAT_INFO[x].name;
  const w = Math.round(WEIGH * 100);
  if (now.heavy && now.heavy !== stat && then.heavy !== now.heavy) return { text: `${name(now.heavy)} −${w}%`, long: `takes ${name(now.heavy)}'s +${w}% away`, tone: 'down' };
  if (then.heavy === stat && now.heavy !== stat) return { text: `+${w}%`, long: `tips the scales to ${name(stat)}: it counts ${w}% more`, tone: 'up' };
  const lighter = then.light.filter((x) => x !== stat && !now.light.includes(x));
  if (lighter.length) return { text: `${lighter.map(name).join(', ')} −${w}%`, long: `makes ${lighter.map(name).join(' and ')} the lightest: ${w}% less`, tone: 'down' };
  return null;
}

function CharacterPage({ u }: { u: UpgradesView }) {
  const c = hero(game);
  const cls = CLASSES[c.classId];
  const stats = heroStatsNow();
  const capped = c.level >= levelCap(c);
  const need = capped ? 0 : xpToNext(c.level);
  const problem = levelProblem(c);
  const left = unspentPoints(c);
  // The one stat a class may have its own share for (`pointShare`), against the usual share the heading names.
  const rule = TOWERS[game.run?.towerId ?? hero(game).towerId]?.rule;
  // The Ziggurat weighs the points: the heaviest stat counts more, the lightest less.
  const scales = rule === 'weighing' ? weighedStats(c.points) : null;
  // A tie for the most points tips the scales to none of them, and says so where it happens (playtest round 3, Mia:
  // Health and Power on 17 each, and neither counted 25% more, with nothing on the page to say why).
  const most = Math.max(...STAT_IDS.map((s) => c.points[s]));
  const tied = scales && !scales.heavy && scales.light.length > 0 ? STAT_IDS.filter((s) => c.points[s] === most) : [];
  const tieText = tied.length > 1 ? `${tied.map((x) => STAT_INFO[x].name).join(' and ')} tie for the most points, so the scales tip to none of them: neither counts ${Math.round(WEIGH * 100)}% more. One more point in one of them tips it.` : '';
  const looks = looksOf((p) => wornOf(c, p));
  const place = (stat: PointId, delta: 1 | -1) => act(() => void allocate(game, stat, delta));
  const owned = pointsOwned(c);
  const ready = levelsReady(c);
  return (
    <div class="upg-char">
      <section class="upg-card">
        <h2 class="upg-h">Level</h2>
        <div class="row upg-level">
          <span class="upg-big">Level {c.level}</span>
          <span class="dim fs17">
            {cls.name} · {c.name}
          </span>
        </div>
        <div class="upg-well">
          {capped ? (
            // The same three rows as below the cap, so the stat rows under it stay where they were (playtest Blood
            // Moon round 3: buying up to the cap moved them about 55px up and the point clicks after missed).
            <>
              <div class="row-between">
                <span class="fs18">Level cap</span>
                <span class="upg-cost">
                  <XpGlyph />
                  <span>{fmt(c.xp)}</span>
                </span>
              </div>
              <Bar value={1} max={1} color="#8be05c" class="upg-bar10" />
              <div class="row upg-gap12">
                <button type="button" class="upg-btn off" disabled {...tipProps('Level cap', `Level ${c.level} is the highest in these towers.`)}>
                  Level up
                </button>
                <span class="upg-btn upg-max upg-max-none" aria-hidden="true">
                  ×2
                </span>
                <span class="dim fs16 upg-lvlnote">The highest level in these towers.</span>
              </div>
            </>
          ) : (
            <>
              <div class="row-between">
                <span class="fs18">To level {c.level + 1}</span>
                <span class="upg-cost">
                  <XpGlyph />
                  <span class={c.xp < need ? 'short' : ''}>{fmt(need)}</span>
                  <Wait xp={need} />
                </span>
              </div>
              <Bar value={Math.min(c.xp, need)} max={need} color="#8be05c" class="upg-bar10" />
              <div class="row upg-gap12">
                <button
                  type="button"
                  class={`upg-btn ${problem ? 'off' : 'amber'}`}
                  disabled={!!problem}
                  onClick={() => buyLevels(false)}
                  {...tipProps(`Level ${c.level + 1}`, problem ?? `Costs ${fmt(need)} XP of the ${fmt(c.xp)} you hold. Experience is only spent when you choose to.`)}
                >
                  Level up
                </button>
                {/* The ×N slot stays when there is nothing to buy in bulk, so the row keeps its shape under the pointer. */}
                {ready <= 1 && (
                  <span class="upg-btn upg-max upg-max-none" aria-hidden="true">
                    ×2
                  </span>
                )}
                {ready > 1 && (
                  <button type="button" class="upg-btn amber upg-max" data-track="level-max" onClick={() => buyLevels(true)} {...tipProps(`Level up ×${ready}`, `Buys the ${ready} levels your experience pays for now, one after another (to level ${c.level + ready}). Each gives its point to place.${levelsLeave(c, ready)}`)}>
                    ×{ready}
                  </button>
                )}
                <PathMark up={{ kind: 'level' }} />
                <span class="dim fs16 upg-lvlnote">
                  Level {c.level + 1} gives {growthWords()} and 1 point.
                </span>
              </div>
            </>
          )}
        </div>
        <div class="row-between upg-rule">
          <h2 class="upg-h">Stat points</h2>
          <span class="fs18">
            <span class="hi">{left}</span> <span class="dim">to place · each +{Math.round(POINT_SHARE * 100)}% to its stat{ownShares(c)}</span>
          </span>
        </div>
        {STAT_IDS.map((s) => {
          const balance = pactPowers(c).balance;
          const info = STAT_INFO[s];
          const pts = c.points[s];
          const value = shownStat(stats, s);
          const gain = shownStat(heroStats({ ...c, points: { ...c.points, [s]: pts + 1 } }, rule), s) - value;
          const weighed = scales?.heavy === s ? 1 : scales?.light.includes(s) ? -1 : 0;
          // What a point here does to the scales elsewhere (R2 ux T11: a point in Health tied Power and took its +25%).
          const tips = scales && left > 0 ? scaleShift(scales, weighedStats({ ...c.points, [s]: pts + 1 }), s) : null;
          // The Balance pact goes with the fewest points: a point more here can hand it to another stat, and then this one falls.
          const lifted = balance > 0 && leastStat(c.points) === s ? leastStat({ ...c.points, [s]: pts + 1 }) : s;
          return (
            <div class="upg-well upg-stat" key={s}>
              <i class="upg-swatch" style={{ background: info.color }} />
              <span class="upg-col upg-statname" {...tipProps(info.name, `${info.hint}${s === 'armor' ? ` Yours blocks ${Math.round(blockShare(weightOf(stats), hitHere(game)) * 100)}% of a usual hit for the floor.` : ''} Each point adds ${Math.round(pointShareOf(c.classId, s) * 1000) / 10}% to ${s === 'armor' ? 'what all your armor weighs against a hit' : `all your ${info.name.toLowerCase()}`}, gear included. Points move freely.`)}>
                <span class="fs22">
                  {info.name}
                  {tied.includes(s) && (
                    <span class="upg-weighed tie" {...tipProps(`${TOWER_RULES.weighing.name}: a tie`, `${tieText} ${TOWER_RULES.weighing.text}`)}>
                      {' '}tied · +0%
                    </span>
                  )}
                  {weighed !== 0 && (
                    <span class={`upg-weighed ${weighed > 0 ? 'up' : 'down'}`} {...tipProps(TOWER_RULES.weighing.name, TOWER_RULES.weighing.text)}>
                      {' '}
                      {weighed > 0 ? '+' : '−'}
                      {Math.round(WEIGH * 100)}%
                    </span>
                  )}
                  {/* The Balance pact lifts the stat with the fewest points (QA systems 2.16). */}
                  {balance > 0 && leastStat(c.points) === s && (
                    <span class="upg-weighed up" {...tipProps(PACTS.balance.name, `Your bound pact: the stat you gave the fewest points counts ${Math.round(balance * 1000) / 10}% more, while all twenty lines are lit.`)}>
                      {' '}+{Math.round(balance * 1000) / 10}%
                    </span>
                  )}
                </span>
                <span class="dim fs16">
                  {/* "0 points" holds the row's height and says where it stands (playtest round 3: a hole under Armor). */}
                  {pts === 0 ? (tips ? '' : '0 points') : `${pts} ${pts === 1 ? 'point' : 'points'} · +${Math.round(pts * pointShareOf(c.classId, s) * 1000) / 10}%`}
                  {tips && (
                    <span class={`upg-tips ${tips.tone}`} {...tipProps(TOWER_RULES.weighing.name, `A point in ${info.name} ${tips.long}. ${TOWER_RULES.weighing.text}`)}>
                      {pts === 0 ? '' : ' · '}+1 ▸ {tips.text}
                    </span>
                  )}
                </span>
              </span>
              <span class="upg-col upg-statval">
                <span class="fs26" style={{ color: info.color }}>
                  {statText(s, value)}
                </span>
                {/* Nothing to say about a next point before the first level has given one (docs/ui-audit.md, B10). */}
                {owned > 0 && (
                  <span class="fs16" {...(lifted !== s ? tipProps(PACTS.balance.name, `Your bound pact lifts the stat with the fewest points: a point more in ${info.name} and that is ${STAT_INFO[lifted].name}.`) : {})}>
                    <span class="dim">next point</span>{' '}
                    {gain < 0 ? <span class="upg-weighed down">−{statText(s, -gain)}</span> : <span class="hi">+{/^[0.]+%?$/.test(statText(s, gain)) ? `${Math.round(pointShareOf(c.classId, s) * 1000) / 10}%` : statText(s, gain)}</span>}
                  </span>
                )}
              </span>
              <PointButtons name={info.name} points={pts} left={left} place={(d) => place(s, d)} />
            </div>
          );
        })}
        {BOON_IDS.map((s) => {
          const info = STAT_INFO[s];
          const pts = c.points[s];
          const now = boonAt(s, pts, owned);
          const gain = boonAt(s, pts + 1, owned) - now;
          // The knee as boonAt counts it, unrounded: at one point owned a third of a point is already all of it (balance B6).
          const knee = Math.round(boonCurve(s).knee * owned * 10) / 10;
          const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;
          const fell = now < u.boonsBefore[s] - 0.0005;
          const hint = gain > 0.0005 ? null : owned === 0 ? '' : pts === 0 && boonAt(s, 1, owned) === 0 ? `counts from ${Math.ceil(1 / boonCurve(s).knee)} points owned` : 'a point more adds nothing';
          return (
            <div class="upg-well upg-stat" key={s}>
              <i class="upg-swatch" style={{ background: info.color }} />
              <span
                class="upg-col upg-statname"
                {...tipProps(info.name, `${info.hint} It counts as a share of all your points: each adds less than the one before, and points past a third of them (${knee} of your ${owned} now) add nothing. So it falls as you level, unless you add more; about a fifth of your points keeps it near +${Math.round(boonAt(s, 0.2 * 30, 30) * 100)}%. Points move freely.`)}
              >
                <span class="fs22">{info.name}</span>
                <span class="dim fs16">
                  {pts} of {owned} · {BOON_GIVES[s]}
                </span>
              </span>
              <span class="upg-col upg-statval">
                <span class="fs26" style={{ color: info.color }}>
                  +{pct(now)}
                  {fell && (
                    <span class="upg-fell" {...tipProps(`${info.name} fell`, `It was +${pct(u.boonsBefore[s])} when you opened this window. ${info.name} counts as a share of all your points: add a point to keep it.`)}>
                      {' '}↓
                    </span>
                  )}
                </span>
                <span class="fs16">{hint === null ? <><span class="dim">next point</span> <span class="hi">+{pct(gain)}</span></> : hint ? <span class="dim">{hint}</span> : null}</span>
              </span>
              <PointButtons name={info.name} points={pts} left={left} place={(d) => place(s, d)} />
            </div>
          );
        })}
      </section>

      <section class="upg-card upg-figurecard">
        <div class="upg-stage upg-stage-tall">
          <span class="upg-lbl soft upg-stagelbl">
            {c.name} · {cls.name} · Level {c.level}
            {/* A level bought here is marked in the header row (R2 ux T13; round 4: over the portrait it hid the face). */}
            {u.leveled && (
              <span key={`lv${u.leveled.n}`} class="upg-levelnote" role="status">
                {' '}· {u.leveled.count > 1 ? `+${u.leveled.count} levels!` : 'new level!'}
              </span>
            )}
          </span>
          <i class="upg-halo" />
          <ClimberArt classId={c.classId} worn={looks} k={4} class="upg-figure-big" label={`${c.name} the ${cls.name}, wearing the gear as upgraded`} />
          {/* A whole tree of the Hunt has no page any more (`huntShown`): this is where it still shows, and its tip says what it gives. */}
          {huntDone(c) && (
            <span class="upg-lbl soft upg-huntdone" {...tipProps('The Hunt · complete', `Every perk is learned, for good. Against the tainted${moonRisen(c) ? ' and every moon-touched monster' : ' and the final boss'}, ${huntText(c)}`)}>
              <Sprite name="grave" size={16} /> The Hunt · complete
            </span>
          )}
        </div>
        <div class="upg-statrow" {...tipProps('Your stats', 'Under a stat, in green or red: what this visit has changed so far.')}>
          {STAT_IDS.map((s) => {
            const info = STAT_INFO[s];
            const v = shownStat(stats, s);
            const d = v - u.before[rule === 'weighing' ? 'weighing' : 'plain'][s];
            const changed = s === 'speed' ? Math.abs(d) >= 0.005 : Math.round(Math.abs(d)) >= 1;
            return (
              <div key={s}>
                <span class="upg-lbl soft">{info.name}</span>
                <span class="fs26" style={{ color: info.color }}>
                  {statText(s, v)}
                </span>
                <span class={`fs16 ${changed ? (d > 0 ? 'green' : 'red') : 'faint'}`}>{changed ? `${d > 0 ? '+' : '−'}${statText(s, Math.abs(d))}` : '\u00a0'}</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* ---------------------------------------------------------------- Skills */

/** The loop to show for a skill: its altered move's once that is learned. */
function loopOf(skillId: string, learned: string[]): { url: string | undefined; alt: string | null } {
  const alt = alterationsOf(skillId).find((a) => learned.includes(a.id) && LOOPS[a.id]);
  const source = LOOPS[alt?.id ?? skillId];
  return { url: source ? actorSheetUrl(source) : undefined, alt: alt?.name ?? null };
}

/** A skill's words in sentences, with seconds past 20 rounded whole ("105.1s" read as fussy: R2 ux T12). */
function sentences(text: string): string[] {
  return text.replace(/(\d+\.\d+)s\b/g, (m, n: string) => (Number(n) > 20 ? `${Math.round(Number(n))}s` : m)).split(/(?<=\.)\s+/);
}

/**
 * A skill's words as the page shows them (R2 ux T12: paragraphs in small type): the first sentence in place and
 * the rest in the tip. Beside another rank's words (`than`), the sentences that differ from it, so a change in the
 * fine print still shows.
 */
function SkillWords({ text, than, cls, title, full = false }: { text: string; than?: string; cls: string; title: string; full?: boolean }) {
  const all = sentences(text);
  const was = than ? sentences(than) : null;
  const changed = was ? all.filter((x) => !was.includes(x)) : [];
  let shown = (full ? all : changed.length ? changed : all.slice(0, 1)).join(' ');
  let more = !full && (changed.length ? changed : all.slice(0, 1)).length < all.length;
  // "Next" keeps to a few lines (playtest round 3: Shield Bash's and Second Wind's were paragraphs); the rest is in the tip.
  const words = shown.split(' ');
  if (than && words.length > NEXT_WORDS) {
    shown = words.slice(0, NEXT_WORDS).join(' ');
    more = true;
  }
  return (
    <span class={cls} {...(more ? tipProps(title, all.join(' ')) : {})}>
      {shown}
      {more && <span class="dim upg-more-words"> …</span>}
    </span>
  );
}

const upFirst = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** The most words a skill's "Next" box shows before the rest goes to its tip. */
const NEXT_WORDS = 25;

/** Whether an alteration's Learn has been pressed once (and no other since). */
function armed(id: string): boolean {
  return ui.upgrades?.arm?.id === id;
}

/**
 * Learn an alteration on the second press (R2 ux T16b: it cannot be undone, and players asked twice): the first
 * arms the button, which then says what it will do; no dialog, and nothing runs on a clock. Another skill picked, or the window closed, disarms it.
 */
function learnTwice(id: string) {
  act(() => {
    const u = ui.upgrades;
    if (!u) return;
    if (armed(id)) {
      u.arm = null;
      // Said out loud, so an alteration learned on the wrong skill's page is not found two visits later (round 5).
      if (!learn(game, id)) toast(`Learned ${SKILLS[id].name}`);
    } else u.arm = { id, at: Date.now() };
  });
}

/** "1 spell point", "3 spell points". */
function pointsOf(n: number, word: string): string {
  return `${n} ${word} ${n === 1 ? 'point' : 'points'}`;
}

/** How many trainings the experience and gold held pay for, one after another, and the experience they leave. */
function trainingsPaid(c: Character, n = Infinity): { n: number; xp: number } {
  let xp = c.xp;
  let gold = c.gold;
  let done = c.trained ?? 0;
  const all = skillPointsInAll(c.classId);
  let k = 0;
  while (k < n && done < all) {
    const cost = trainCost(done, c.level);
    if (xp < cost.xp || gold < cost.gold) break;
    xp -= cost.xp;
    gold -= cost.gold;
    done++;
    k++;
  }
  return { n: k, xp };
}

const trainingsReady = (c: Character) => trainingsPaid(c).n;

/** What `n` trainings leave the levels, when a level can be bought now and could not after: experience is a choice, so it is said. */
function trainingsLeave(c: Character, n: number): string {
  if (levelProblem(c)) return '';
  const { xp } = trainingsPaid(c, n);
  const need = xpToNext(c.level);
  return xp < need ? ` Leaves ${fmt(xp)} XP: the next level takes ${fmt(need)}.` : '';
}

/** What `n` levels leave the training, when a training can be paid now and could not after. */
function levelsLeave(c: Character, n: number): string {
  if (trainProblem(c, c.gold)) return '';
  let xp = c.xp;
  for (let i = 0; i < n; i++) xp -= xpToNext(c.level + i);
  const need = trainCost(c.trained ?? 0, c.level).xp;
  return xp < need ? ` Leaves ${fmt(Math.max(0, xp))} XP: the next training takes ${fmt(need)}.` : '';
}

function SkillsPage({ u }: { u: UpgradesView }) {
  const c = hero(game);
  const points = skillPoints(c);
  const word = CLASSES[c.classId].skillWord;
  const done = c.trained ?? 0;
  const cost = trainCost(done, c.level);
  const problem = trainProblem(c, hero(game).gold);
  // Nothing left to train for: no price, no button (playtest Blood Moon round 1: "Train for 30.8M XP" with nothing to spend on).
  const allTrained = done >= skillPointsInAll(c.classId);
  const trainings = trainingsReady(c);
  const stats = heroStatsNow();
  const heft = hitHere(game);
  const five = CLASS_SKILLS[c.classId] as string[];
  const id = five.includes(u.skill) ? u.skill : five[0];
  const skill = SKILLS[id];
  const rank = rankOf(c.skillRanks, id);
  const rankWhy = skillRankProblem(c, id);
  const loop = loopOf(id, c.skills);
  const card = useBroughtUp(id);
  return (
    <div class="upg-skills">
      <div class="upg-col upg-gap8 upg-skilllist">
        <div class="upg-card upg-train">
          <div class="row-between">
            <h2 class="upg-h">Training</h2>
            <span class="fs19">
              <span class="hi fs26">{points}</span> <span class="dim">{word} {points === 1 ? 'point' : 'points'}</span>
            </span>
          </div>
          {allTrained ? (
            <span class="dim fs19">{points > 0 ? 'Nothing left to train' : 'Every skill learned'}</span>
          ) : (
          <div class="row-between">
            <span class="upg-cost">
              <XpGlyph />
              <span class={c.xp < cost.xp ? 'short' : ''}>{fmt(cost.xp)}</span>
              <CoinGlyph />
              <span class={hero(game).gold < cost.gold ? 'short' : ''}>{fmt(cost.gold)}</span>
              <Wait xp={cost.xp} gold={cost.gold} />
            </span>
<span class="row upg-gap8">
              <TrainMark />
            <button
              type="button"
              class={`upg-btn ${problem ? 'off' : 'amber'}`}
              disabled={!!problem}
              onClick={() => buyTrainings(false)}
              {...tipProps('Train', problem ?? `Costs ${fmt(cost.xp)} of your ${fmt(c.xp)} XP and ${fmt(cost.gold)} gold. The same experience buys levels, so this is a choice. Each training costs more than the last.${trainingsLeave(c, 1)}`)}
            >
              Train
            </button>
            {trainings > 1 && (
              <button type="button" class="upg-btn amber upg-max" data-track="train-max" onClick={() => buyTrainings(true)} {...tipProps(`Train ×${trainings}`, `Trains ${trainings} times, one after another, each at its own price: ${trainings} ${word} points.${trainingsLeave(c, trainings)}`)}>
                ×{trainings}
              </button>
            )}
            </span>
          </div>
          )}
        </div>
        {five.map((k) => {
          const alts = alterationsOf(k);
          const learned = alts.filter((a) => c.skills.includes(a.id)).map((a) => a.name);
          const why = skillRankProblem(c, k);
          return (
            <div key={k} class={`upg-skrow ${k === id ? 'on' : ''}`}>
              <button type="button" class="upg-skpick" aria-pressed={k === id} onClick={() => viewUpgrades((v) => { v.skill = k; v.arm = null; })}>
                <Sprite name={k} size={40} />
                <span class="upg-col upg-gap2 upg-min0">
                  <span class="row upg-gap8">
                    <b class="upg-pix12">{SKILLS[k].name}</b>
                    <span class="dim fs16">Rank {rankOf(c.skillRanks, k)}</span>
                    <PathMark up={{ kind: 'skill', skill: k }} small />
                    {alts.map((a) => (
                      <PathMark key={a.id} up={{ kind: 'alter', skill: a.id }} small />
                    ))}
                  </span>
                  <span class="dim fs15 clip">{learned.length ? `With ${learned.join(', ')}` : `${alts.length} ${alts.length === 1 ? 'alteration' : 'alterations'} to learn`}</span>
                </span>
              </button>
              {rankOf(c.skillRanks, k) < SKILL_MAX_RANK && (
              <button
                type="button"
                class={`upg-btn ${why ? 'off' : 'amber'}`}
                disabled={!!why}
                aria-label={`Rank up ${SKILLS[k].name}`}
                onClick={() => act(() => void rankUp(game, k))}
                {...tipProps(`${SKILLS[k].name}, rank ${rankOf(c.skillRanks, k) + 1}`, why ?? `Costs 1 of your ${pointsOf(points, word)}.`)}
              >
                +1
              </button>
              )}
            </div>
          );
        })}
      </div>

      <section ref={card} class="upg-card upg-gap10">
        <div class="upg-stage upg-loop">
          {loop.url && <img src={loop.url} alt={`${c.name} using ${skill.name}${loop.alt ? ` with ${loop.alt}` : ''}, as in the climb`} width={880} height={400} draggable={false} />}
          <span class="upg-lbl upg-loopwhat">
            In the climb · {skill.name}
            {loop.alt ? ` + ${loop.alt}` : ''}
          </span>
        </div>
        <div class="row upg-gap12">
          <Sprite name={id} size={40} />
          <b class="upg-pix15">{skill.name}</b>
          <span class="dim fs18">Rank {rank}</span>
          <PathMark up={{ kind: 'skill', skill: id }} />
          {rank < SKILL_MAX_RANK && (
          <button
            type="button"
            class={`upg-btn ml-auto ${rankWhy ? 'off' : 'amber'}`}
            disabled={!!rankWhy}
            onClick={() => act(() => void rankUp(game, id))}
            {...tipProps(`${skill.name}, rank ${rank + 1}`, rankWhy ?? `Costs 1 of your ${pointsOf(points, word)}.`)}
          >
            Rank up · 1 {word} point
          </button>
          )}
        </div>
        <div class="upg-two">
          <div class="upg-well">
            <span class="upg-lbl soft">Now · rank {rank}</span>
            {/* In full, scrolling past six lines: one sentence and "…" left the box half empty (playtest Blood Moon round 2). */}
            <SkillWords cls="fs18 upg-now" title={`${skill.name}, rank ${rank}`} text={skillText(c, id, stats, heft)} full />
          </div>
          <div class="upg-well upg-next">
            <span class="upg-lbl">{rank >= SKILL_MAX_RANK ? `Rank ${SKILL_MAX_RANK} is the highest` : `Next · rank ${rank + 1}`}</span>
            {/* What the rank changes, short and whole (round 4: cut at 25 words mid-sentence); the next rank's words in full in its tip. */}
            {rank < SKILL_MAX_RANK &&
              (rankGain(c, id, stats, heft) ? (
                <span class="fs18 hi" {...tipProps(`${skill.name}, rank ${rank + 1}`, skillText(c, id, stats, heft, rank + 1))}>
                  {upFirst(rankGain(c, id, stats, heft))}.
                </span>
              ) : (
                <SkillWords cls="fs18 hi" title={`${skill.name}, rank ${rank + 1}`} text={skillText(c, id, stats, heft, rank + 1)} than={skillText(c, id, stats, heft)} />
              ))}
          </div>
        </div>
        <span class="upg-lbl soft">Alterations · change how {skill.name} works</span>
        <div class="row upg-gap8 upg-alts">
          {alterationsOf(id).map((a) => {
            const have = c.skills.includes(a.id);
            const why = learnProblem(c, a.id);
            return (
              <div key={a.id} class={`upg-alt ${have ? 'have' : ''}`}>
                <Sprite name={a.id} size={30} />
                <span class="upg-col upg-gap4 grow upg-min0">
                  <span class="row-between">
                    <b class="upg-pix10">{a.name}</b>
                    <PathMark up={{ kind: 'alter', skill: a.id }} />
                    <button
                      type="button"
                      class={`upg-btn small ${have ? 'done' : why ? 'off' : armed(a.id) ? 'armed' : 'amber'}`}
                      disabled={have || !!why}
                      data-track={armed(a.id) ? 'learn-confirm' : 'learn'}
                      onClick={() => learnTwice(a.id)}
                      {...tipProps(`Learn ${a.name}`, have ? 'Learned: in use from now on.' : why ?? (armed(a.id) ? `Press again to learn it for good: ${skillText(c, a.id, stats, heft)} It cannot be undone.` : `Costs ${a.cost} of your ${pointsOf(points, word)}. It stays learned: the first press asks, the second learns it.`))}
                    >
                      {/* The armed button names what it learns (round 5: "For good? Learn" was pressed on the wrong page). */}
                      {have ? 'Learned' : armed(a.id) ? `Learn ${a.name}?` : `Learn · ${a.cost} pts`}
                    </button>
                  </span>
                  {/* In full: the card has the room, and "…" read as cut off (playtest round 3). */}
                  <SkillWords cls="fs16" title={a.name} text={skillText(c, a.id, stats, heft)} full />
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

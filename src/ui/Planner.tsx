import { Fragment } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { CLASSES, POINT_SEARCH_COST, POINTS_PER_LEVEL, POINT_VALUE, SKILLS, SKILL_ROWS, SLOT_NAME, STAT_INFO, TOWERS, TOWER_RULES, WEIGH, pointsText, rowOf, rowsOpen, statText } from '../game/data';
import { RUN_CHOICES, buildKey, placeAt } from '../game/forecast';
import type { Forecast } from '../game/forecast';
import type { TowerRule } from '../game/data';
import {
  applyBuild,
  buildProblem,
  chosenIn,
  currentRoom,
  hitHere,
  needsReset,
  resetCost,
  skillText,
  unchosenRows,
  weighedStats,
  canUse,
  findItem,
  hero,
  heroStats,
  itemEffect,
  itemName,
  itemSlot,
  atGate,
  skillKnown,
  tidySkills,
} from '../game/sim';
import type { BonusStat, Build, Character, HeroStats, Item, Slot, StatId } from '../game/types';
import { BONUS_STATS, SLOTS, STAT_IDS } from '../game/types';
import { forecastFor, forecastsAvailable } from '../forecasting';
import { pointSearchProblem, searchBudget } from '../game/optimize';
import { answer, searchKey, searching, startPointSearch, stopPointSearch } from '../optimizing';
import { act, changeCount, closePlanner, currentPlan, game, heroStatsNow, saveShown, tipProps, toast, ui } from '../store';
import type { Plan } from '../store';
import { Bar, Coin, ItemTile, SkillTile, clock, fmt, skillsTitle, statSummary } from './common';
import { css } from './css';
import { Diff, averageEnd, clearDiff, depthDiff, readings } from './ForecastView';
import { Hold } from './Hold';
import { Sprite } from './sprites';
import { chores } from './chores';

/** Turn the planner's draft into a build, falling back to what is worn for items that are gone. */
function planBuild(plan: Plan): Build {
  const c = hero(game);
  const equipment: Build['equipment'] = {};
  for (const slot of SLOTS) {
    const id = plan.items[slot];
    const found = id !== undefined ? findItem(game, id) : null;
    const item = found && itemSlot(found.item) === slot && canUse(found.item, c.classId) ? found.item : c.equipment[slot];
    if (item) equipment[slot] = item;
  }
  return { points: { ...plan.points }, skills: plan.skills.filter((id) => SKILLS[id]?.classId === c.classId), equipment };
}

const MAX_KEPT = 3;
/** Rows in the chart of where runs ended; anything further down the tower is lumped together. */
const MAX_END_ROWS = 5;

function copyPlan(plan: Plan): Plan {
  return { points: { ...plan.points }, skills: [...plan.skills], items: { ...plan.items } };
}

function statValue(stats: HeroStats, stat: BonusStat): number {
  return stat === 'health' ? stats.maxHp : stats[stat];
}

/** "+12" / "−0.03" in the stat's own format, or nothing when it did not change. */
function StatChange({ stat, now, planned }: { stat: BonusStat; now: number; planned: number }) {
  const d = Math.round((planned - now) * 100) / 100;
  if (d === 0) return <span class="diff" />;
  return <span class={`diff ${d > 0 ? 'up' : 'down'}`}>{`${d > 0 ? '+' : '−'}${statText(stat, Math.abs(d))}`}</span>;
}

/**
 * The stat bars show how a build is balanced: each stat is counted in what a
 * stat point buys of it, so the four share one unit, and the biggest fills its
 * bar. An even build has four full bars; a short one is a stat behind the
 * others. The bright end of each bar is what the points placed in it bought.
 */
interface StatBars {
  /** Each stat's worth in points. */
  worth: Record<StatId, number>;
  /** Every stat's worth added up. */
  total: number;
  /** The biggest stat's worth: a full bar. */
  top: number;
  /** Each stat's worth that its points bought. */
  fromPoints: Record<StatId, number>;
}

function statBars(c: Character, stats: HeroStats, rule: TowerRule | undefined): StatBars {
  // The same climber with no points placed: what is left is the class and the gear.
  const bare = heroStats({ ...c, points: { health: 0, armor: 0, power: 0, speed: 0 } }, rule);
  const worth = {} as Record<StatId, number>;
  const fromPoints = {} as Record<StatId, number>;
  for (const s of STAT_IDS) {
    const v = statValue(stats, s);
    worth[s] = v / POINT_VALUE[s];
    fromPoints[s] = Math.max(0, Math.min(v, v - statValue(bare, s))) / POINT_VALUE[s];
  }
  return { worth, fromPoints, total: STAT_IDS.reduce((n, s) => n + worth[s], 0), top: Math.max(...STAT_IDS.map((s) => worth[s])) };
}

function StatBar({ stat, bars }: { stat: StatId; bars: StatBars }) {
  const color = STAT_INFO[stat].color;
  const fill = (w: number) => (bars.top > 0 ? Math.max(0, Math.min(1, w / bars.top)) : 0);
  const all = fill(bars.worth[stat]);
  const mine = Math.min(all, fill(bars.fromPoints[stat]));
  return (
    <div class="bar thin" aria-hidden="true">
      <div class="bar-fill bar-base" style={css({ transform: `scaleX(${all})`, background: color })} />
      <div class="bar-fill" style={css({ transform: `translateX(${(all - mine) * 100}%) scaleX(${mine})`, background: color })} />
    </div>
  );
}

/** What a stat's bar shows, in words. */
function barText(stat: StatId, bars: StatBars): string {
  const pct = bars.total > 0 ? Math.round((bars.worth[stat] / bars.total) * 100) : 0;
  const mine = bars.fromPoints[stat] > 0 ? ' The bright end is what the points placed in it buy.' : '';
  return `Counting each stat in what a point buys of it, this plan puts ${pct}% of the build in ${STAT_INFO[stat].name.toLowerCase()}. The biggest stat fills its bar, so an even build has four full bars.${mine}`;
}

function PointRow({ plan, stat, left, bars }: { plan: Plan; stat: StatId; left: number; bars: StatBars }) {
  const c = hero(game);
  const info = STAT_INFO[stat];
  const moved = plan.points[stat] - c.points[stat];
  // The Ziggurat's scales, as they would weigh this plan: the heaviest stat counts more, the lightest less.
  const scales = TOWERS[game.run?.towerId ?? game.save.towerId]?.rule === 'weighing' ? weighedStats(plan.points) : null;
  const weighed = scales?.heavy === stat ? 1 : scales?.light.includes(stat) ? -1 : 0;
  const per = stat === 'speed' ? POINT_VALUE[stat].toFixed(2) : String(POINT_VALUE[stat]);
  // Shift-click moves five points at a time.
  const move = (sign: 1 | -1) => (e: MouseEvent) =>
    act(() => {
      const want = e.shiftKey ? 5 : 1;
      plan.points[stat] += sign > 0 ? Math.min(want, left) : -Math.min(want, plan.points[stat]);
    });
  return (
    <div class="plan-point">
      <Sprite name={stat} size={26} />
      <span class="grow plan-point-mid" {...tipProps(info.name, `${info.hint} Each point adds ${per}. ${barText(stat, bars)}`)}>
        <span>
          {info.name}
          {weighed !== 0 && (
            <span class={`weighed ${weighed > 0 ? 'up' : 'down'}`} {...tipProps(TOWER_RULES.weighing.name, TOWER_RULES.weighing.text)}>
              {' '}
              {weighed > 0 ? '+' : '−'}
              {Math.round(WEIGH * 100)}%
            </span>
          )}
        </span>
        <StatBar stat={stat} bars={bars} />
      </span>
      <b>{plan.points[stat]}</b>
      <span class={`diff ${moved > 0 ? 'up' : moved < 0 ? 'down' : ''}`}>{moved === 0 ? '' : `${moved > 0 ? '+' : '−'}${Math.abs(moved)}`}</span>
      <button type="button" class="btn sq" disabled={plan.points[stat] <= 0} onClick={move(-1)} aria-label={`Plan one point fewer in ${info.name}`}>
        −
      </button>
      <button type="button" class="btn sq primary" disabled={left <= 0} onClick={move(1)} aria-label={`Plan one point more in ${info.name}`}>
        +
      </button>
    </div>
  );
}

/**
 * The point search: for gold, thousands of simulated climbs find the split of
 * the climber's points that gets furthest with the plan's skills and items,
 * and put it in the plan. Paid only once the answer is in.
 */
function PointSearch({ plan, build }: { plan: Plan; build: Build }) {
  const towerName = TOWERS[game.run?.towerId ?? game.save.towerId]?.name ?? 'the tower';
  if (searching) {
    const pct = Math.round(searching.progress * 100);
    return (
      <div class="plan-search">
        <div class="plan-search-bar grow" role="status" aria-label={`Point search ${pct}% done`} {...tipProps('Searching splits', `Simulated climbs of ${towerName} are trying ways to share out your points${searching.tried > 0 ? `: ${fmt(searching.tried)} splits so far` : ''}. Keep the planner open; the gold is taken when it is done.`)}>
          <i style={css({ transform: `scaleX(${searching.progress})` })} />
          <span>Searching splits · {pct}%</span>
        </div>
        <button type="button" class="btn tiny" onClick={() => stopPointSearch()} {...tipProps('Stop the search', 'Nothing is charged for a search that does not finish.')}>
          Stop
        </button>
      </div>
    );
  }
  const problem = pointSearchProblem(game);
  const found = answer && answer.key === searchKey(build) && STAT_IDS.every((s) => answer!.points[s] === plan.points[s]) ? answer : null;
  const last = found
    ? found.better
      ? `Last search: the best of ${fmt(found.tried)} splits, ${averageEnd(found.best)} on average, against ${averageEnd(found.start)} for the split you had. `
      : `Last search: of ${fmt(found.tried)} splits, none beat yours by more than luck. `
    : '';
  const why = `Plays thousands of simulated climbs of ${towerName} with this plan's skills and items, trying ways to share out all ${fmt(searchBudget(game))} of your points, and puts the split that gets furthest on average into this plan. ${fmt(POINT_SEARCH_COST)} gold, taken only when the answer is in; stopping it or closing the planner costs nothing. Apply the plan to use it.`;
  return (
    <div class="plan-search">
      <button
        type="button"
        class={`btn tiny grow ${problem ? '' : 'primary'}`}
        disabled={!!problem}
        onClick={() =>
          act(() => {
            startPointSearch(
              build,
              () => (ui.planner ? planBuild(ui.planner) : null),
              (points) => {
                if (ui.planner) ui.planner.points = { ...points };
              },
            );
          })
        }
        {...tipProps('Find the best split', `${last}${problem ? `${problem} ` : ''}${why}`)}
      >
        Find the best split <Coin size={12} />
        {fmt(POINT_SEARCH_COST)}
      </button>
    </div>
  );
}

/** "A, B and C" */
function listNames(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** A tag saying where an item you own is. */
function OptionAction({ where }: { where: 'worn' | 'owned' }) {
  return <span class="plan-option-tag">{where === 'worn' ? 'Worn' : 'Yours'}</span>;
}

function SlotPicker({ plan, slot, build }: { plan: Plan; slot: Slot; build: Build }) {
  const c = hero(game);
  const fits = (item: Item) => itemSlot(item) === slot && canUse(item, c.classId);
  const worn = c.equipment[slot];
  const options: { item: Item; where: 'worn' | 'owned' }[] = [
    ...(worn ? [{ item: worn, where: 'worn' as const }] : []),
    ...game.save.collection.filter((item) => fits(item) && item.id !== worn?.id).map((item) => ({ item, where: 'owned' as const })),
  ];
  const chosen = build.equipment[slot];
  // An empty slot with something to put in it is waiting, like an unplaced point.
  return (
    <div class={`plan-slot ${!chosen && options.length > 0 ? 'todo' : ''}`}>
      <div class="row-between baseline">
        <span class="plan-slot-name">{SLOT_NAME[slot]}</span>
        <span class="muted fs14 clip">{chosen ? `${itemName(chosen)} · ${statSummary(chosen)}${itemEffect(chosen) ? ` · ${itemEffect(chosen)!.text}` : ''}` : 'Nothing to wear here yet'}</span>
      </div>
      <div class="plan-options">
        {options.map(({ item, where }) => (
          <div class="plan-option" key={item.id}>
            <ItemTile item={item} where={where} worn={where === 'worn'} height={46} icon={34} selected={chosen?.id === item.id} onClick={() => act(() => { plan.items[slot] = item.id; })} />
            <OptionAction where={where} />
          </div>
        ))}
      </div>
    </div>
  );
}

function share(part: number, whole: number): string {
  const pct = (part / whole) * 100;
  return part > 0 && pct < 1 ? '<1%' : part < whole && pct > 99 ? '>99%' : `${Math.round(pct)}%`;
}

/** "31% · 155 of 500" */
function clearText(f: Forecast): string {
  return `${share(f.clears, f.climbs)} · ${fmt(f.clears)} of ${fmt(f.climbs)}`;
}

/** Where the simulated runs ended, room by room from the top of the tower down, for both builds. */
function EndsChart({ now, planned }: { now: Forecast; planned: Forecast }) {
  const last = now.totalRooms;
  const used: number[] = [];
  for (let i = last; i >= 0; i--) if (now.ends[i] > 0 || planned.ends[i] > 0) used.push(i);
  // Keep the highest rooms and fold the rest into one row.
  const own = used.length > MAX_END_ROWS ? used.slice(0, MAX_END_ROWS - 1) : used;
  const rest = used.slice(own.length);
  const count = (f: Forecast, at: number[]) => at.reduce((n, i) => n + f.ends[i], 0);
  const rows = own.map((i) => {
    const at = i === last ? null : placeAt(now.towerId, i);
    return { key: String(i), label: at ? `F${at.floor} · ${at.roomName}` : 'Cleared the tower', now: now.ends[i], planned: planned.ends[i] };
  });
  if (rest.length > 0) rows.push({ key: 'rest', label: 'Further down', now: count(now, rest), planned: count(planned, rest) });
  const top = Math.max(...rows.map((r) => Math.max(r.now / now.climbs, r.planned / planned.climbs)), 0.01);
  const bar = (n: number, of: number) => css({ width: `${(n / of / top) * 100}%` });
  return (
    <div class="ends">
      <div class="row-between">
        <span class="plan-th">{now.climbs === planned.climbs ? `Where ${fmt(now.climbs)} runs ended` : 'Where the runs ended'}</span>
        <span class="ends-legend">
          <span><i class="now" />Now</span>
          <span><i class="planned" />Planned</span>
        </span>
      </div>
      {rows.map((r) => (
        <div
          class="ends-row"
          key={r.key}
          tabIndex={0}
          {...tipProps(r.label, `Now: ${fmt(r.now)} of ${fmt(now.climbs)} runs ended here (${share(r.now, now.climbs)}). Planned: ${fmt(r.planned)} of ${fmt(planned.climbs)} (${share(r.planned, planned.climbs)}).`)}
        >
          <span class="ends-label clip">{r.label}</span>
          <div class="ends-bars">
            <div class="ends-bar">
              <span class="ends-track"><i class="now" style={bar(r.now, now.climbs)} /></span>
              <span class="ends-value">{share(r.now, now.climbs)}</span>
            </div>
            <div class="ends-bar">
              <span class="ends-track"><i class="planned" style={bar(r.planned, planned.climbs)} /></span>
              <span class="ends-value">{share(r.planned, planned.climbs)}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Move keyboard focus into the window when it opens. */
function focusOnce(el: HTMLButtonElement | null) {
  if (!el || el.dataset.focused) return;
  el.dataset.focused = '1';
  el.focus();
}

/** The planner window: a draft build to play with, and its forecast next to the real one. */
export function Planner() {
  const plan = ui.planner;
  const open = !!plan;
  // A layout effect, so Escape works from the first moment the window is on screen.
  useLayoutEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closePlanner();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  // The body shows the save, its own draft and forecasts, never the climb itself
  // (only whether it is at the gate), so it only redraws when one of those changed.
  // The strip in the header is the one part that follows the climb.
  const inputs = plan ? `${changeCount()}|${atGate(game)}|${game.run?.towerId}|${JSON.stringify([ui.layout, plan, ui.kept, ui.plannerRuns, ui.treeRow])}|${saveShown()}` : '';
  const shown = useRef('');
  const same = shown.current === inputs;
  shown.current = inputs;
  if (!plan) return null;
  return (
    <div class="planner-back" onClick={(e) => e.target === e.currentTarget && closePlanner()}>
      <section class="planner" role="dialog" aria-modal="true" aria-label="Build planner">
        <header class="planner-head">
          <div>
            <h1>Build planner</h1>
            <div class="muted">Try anything here: nothing changes on {hero(game).name} until you apply it, and the climb keeps going.</div>
          </div>
          <LiveStrip />
          <button type="button" class="btn small" onClick={closePlanner} ref={focusOnce}>
            Close
          </button>
        </header>
        <Hold hold={same}>
          <PlannerBody plan={plan} />
        </Hold>
      </section>
    </div>
  );
}

/** How the climb behind the window is going, so planning never hides a fall. Drawn every frame. */
function LiveStrip() {
  const run = game.run;
  if (!run) return null;
  const max = heroStatsNow().maxHp;
  const head = run.phase === 'gate' ? 'At the gate' : run.phase === 'dead' ? 'Fallen' : run.phase === 'victory' ? 'Cleared' : 'Climbing';
  return (
    <div class={`plan-live ${run.phase}`} role="status" aria-label={`${head}${run.phase === 'gate' ? '' : `, floor ${run.floor + 1}`}`}>
      <span class="pix12 amber">{head}</span>
      {run.phase === 'gate' ? (
        <span class="muted fs14 grow">Waiting to climb.</span>
      ) : (
        <>
          <b class="pix13 clip">
            F{run.floor + 1} · {currentRoom(run).name}
          </b>
          <span class="plan-live-hp grow">
            <Bar value={run.hp} max={max} color="#e5484d" class="thin" />
            <span class="muted fs14 clip">
              {Math.ceil(run.hp)} / {max}
              {run.enemy ? ` · ${run.enemy.name}` : ''}
            </span>
          </span>
          <span class="muted fs14">{clock(run.time)}</span>
        </>
      )}
    </div>
  );
}

/** The row of the tree the planner describes: the one last clicked, else one waiting for a choice, else the next to open. */
function shownRow(c: Character): number {
  const rows = SKILL_ROWS[c.classId];
  if (ui.treeRow !== null && ui.treeRow < rows.length) return ui.treeRow;
  const waiting = unchosenRows(c);
  if (waiting.length) return waiting[0];
  return Math.min(rows.length - 1, rowsOpen(c.classId, c.level));
}

/** The two skills of a row side by side, with the numbers the plan would give them. */
function RowCard({ row, draft, build, onPick }: { row: number; draft: Character; build: Build; onPick: (id: string) => void }) {
  const c = hero(game);
  const def = SKILL_ROWS[c.classId][row];
  const open = c.level >= def.level;
  const trunk = def.skills.length === 1;
  const chosen = chosenIn(c, row);
  const note = trunk ? 'Your class’s own skill, always in use.' : !open ? `Opens at level ${def.level}.` : chosen ? 'Chosen. Swapping it resets the tree.' : 'Choose one. It stays until a tree reset.';
  return (
    <div class="plan-rowcard">
      <div class="plan-rowcard-head">
        <span class="pix12 amber">{trunk ? def.role : `Level ${def.level} · ${def.role}`}</span>
        <span class="muted">{note}</span>
      </div>
      <div class={`plan-rowcard-pair ${trunk ? 'single' : ''}`}>
        {def.skills.map((id) => {
          const planned = build.skills.includes(id);
          const tag = !open ? '' : chosen === id ? 'In use' : planned ? 'Planned' : '';
          return (
            <button key={id} type="button" class={`plan-rowcard-skill ${planned ? 'on' : ''}`} disabled={!open || trunk} aria-pressed={planned} onClick={() => onPick(id)}>
              <span class="row-between baseline">
                <span class="pix12">{SKILLS[id].name}</span>
                <span class="fs14 muted">{tag}</span>
              </span>
              <span class="fs15 soft">{skillText(draft, id, undefined, hitHere(game))}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function PlannerBody({ plan }: { plan: Plan }) {
  const c = hero(game);
  const cls = CLASSES[c.classId];
  const build = planBuild(plan);
  const draft: Character = { ...c, ...build };
  const towerId = game.run?.towerId ?? game.save.towerId;
  // The stats as the tower will count them (the Ziggurat weighs the points).
  const nowStats = heroStats(c, TOWERS[towerId]?.rule);
  const planStats = heroStats(draft, TOWERS[towerId]?.rule);
  const changed = buildKey(c, towerId, build) !== buildKey(c, towerId);
  const bars = statBars(draft, planStats, TOWERS[towerId]?.rule);

  const budget = (c.level - 1) * POINTS_PER_LEVEL;
  const left = budget - STAT_IDS.reduce((n, s) => n + plan.points[s], 0);
  const rows = SKILL_ROWS[c.classId];

  const runs = ui.plannerRuns;
  const now = forecastFor(null, runs);
  const planned = forecastFor(build, runs);
  const nowLines = now ? readings(now) : null;
  const planLines = now && planned ? readings(planned, now) : null;
  const done = Math.min(runs, now?.climbs ?? 0, planned?.climbs ?? 0);

  const problem = buildProblem(game, build, true);
  // Swapping a skill chosen in the tree resets the tree as the plan is applied.
  const resetting = needsReset(game, build);
  const resetGold = resetCost(c);
  // Skills the plan chooses in rows still empty: applying makes them stay.
  const choosing = build.skills.filter((id) => !c.skills.includes(id) && !chosenIn(c, rowOf(id)));
  // The plan is what the climber has on now.
  const settled = !changed;
  const note = settled ? 'Change something on the left to compare it with what you have now.' : problem ?? 'Applying puts these points, skills and items on your climber.';
  const notes = [
    !settled && !problem && resetting ? `Applying resets the skill tree for ${fmt(resetGold)} gold (the next reset costs ${fmt(resetGold * 2)}) and chooses ${listNames(build.skills.filter((id) => rowOf(id) > 0).map((id) => SKILLS[id].name))}.` : '',
    !settled && !problem && !resetting && choosing.length > 0 ? `${listNames(choosing.map((id) => SKILLS[id].name))} ${choosing.length === 1 ? 'stays' : 'stay'} chosen until a tree reset.` : '',
    // A reset says what applying does already.
    resetting && !problem ? '' : note,
  ].filter(Boolean);

  const isKept = ui.kept.some((k) => buildKey(c, towerId, planBuild(k)) === buildKey(c, towerId, build));

  // Choosing a skill puts down the other one in its row, as in the tree.
  const pick = (id: string) =>
    act(() => {
      if (!skillKnown(c, id)) return;
      plan.skills = tidySkills(c.classId, c.level, [id, ...plan.skills.filter((s) => rowOf(s) !== rowOf(id))]);
      ui.treeRow = rowOf(id);
    });
  const cardRow = shownRow(c);

  // What the plan still leaves undone of what the build bar counts (points, open rows, empty slots):
  // each box glows until the plan fills it, and Apply glows once the plan has filled them all.
  const waitingRows = rows.filter((row, i) => c.level >= row.level && !chosenIn({ classId: c.classId, skills: build.skills }, i)).length;
  const emptySlots = SLOTS.filter((slot) => !build.equipment[slot] && game.save.collection.some((item) => itemSlot(item) === slot && canUse(item, c.classId))).length;
  const planDone = left <= 0 && waitingRows === 0 && emptySlots === 0;
  const applyNext = planDone && !settled && !problem && chores().length > 0;

  return (
        <div class="planner-body">
          <div class="planner-col">
            <section class={`block ${left > 0 ? 'todo' : ''}`}>
              <div class="row-between">
                <h2>Stat points</h2>
                <span class={left > 0 ? 'points' : 'muted fs14'}>{left > 0 ? `${left} left to place` : budget === 0 ? `${pointsText(POINTS_PER_LEVEL)} every level` : 'Shift-click moves 5'}</span>
              </div>
              {STAT_IDS.map((stat) => (
                <PointRow key={stat} plan={plan} stat={stat} left={left} bars={bars} />
              ))}
              <PointSearch plan={plan} build={build} />
            </section>
            <section class={`block ${waitingRows > 0 ? 'todo' : ''}`}>
              <div class="row-between">
                <h2>{skillsTitle(c.classId)}</h2>
                <span
                  class="muted fs14 plan-reset-price"
                  {...tipProps(
                    'Tree reset',
                    `A skill chosen in the tree stays until the tree is reset. Pick the other skill of a chosen row to try it here; applying it resets the tree for ${fmt(resetGold)} gold. Each reset doubles the price of the next, the first clear of each tower halves it again, and it grows with your level.`,
                  )}
                >
                  Reset <Coin size={12} /> {fmt(resetGold)}
                </span>
              </div>
              <div class="plan-rows" style={css({ gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))` })}>
                {rows.map((row, i) => {
                  const open = c.level >= row.level;
                  const chosen = chosenIn(c, i);
                  const planned = chosenIn({ classId: c.classId, skills: build.skills }, i);
                  const state = !open ? 'locked' : !chosen && !planned ? 'waiting' : chosen && planned !== chosen ? 'swap' : '';
                  return (
                    <div key={i} class={`plan-row ${state} ${state === 'waiting' ? 'todo' : ''} ${cardRow === i ? 'shown' : ''}`}>
                      {row.skills.map((id) => {
                        const on = build.skills.includes(id);
                        return (
                          <div key={id} class={`pick ${on ? 'on' : ''}`}>
                            <SkillTile id={id} size={46} selected={on} onClick={() => (open ? pick(id) : act(() => { ui.treeRow = i; }))} />
                          </div>
                        );
                      })}
                      <span class="pick-tag">{!open ? `Level ${row.level}` : state === 'waiting' ? 'Choose' : state === 'swap' ? 'Reset' : row.role}</span>
                    </div>
                  );
                })}
              </div>
              <RowCard row={cardRow} draft={draft} build={build} onPick={pick} />
            </section>
          </div>

          <div class="planner-col">
            <section class={`block grow ${emptySlots > 0 ? 'todo' : ''}`}>
              <div class="row-between">
                <h2>Items</h2>
                <span class="row8">
                  <span class="muted fs14">Click an item to try it on</span>
                  <span class="plan-purse-gold" {...tipProps('Gold', 'What you have for the point search and resetting the skill tree. Every climb earns more.')}>
                    <Coin size={16} />
                    {fmt(game.save.gold)}
                  </span>
                </span>
              </div>
              <div class="plan-slots">
                {SLOTS.map((slot) => (
                  <SlotPicker key={slot} plan={plan} slot={slot} build={build} />
                ))}
              </div>
            </section>
          </div>

          <div class="planner-col">
            <section class="block">
              <div class="row-between">
                <h2>Simulation</h2>
                <div class="plan-runs" role="group" aria-label="How many runs to simulate">
                  <span class="muted fs14">Runs</span>
                  {RUN_CHOICES.map((n) => (
                    <button key={n} type="button" class={runs === n ? 'on' : ''} aria-pressed={runs === n} onClick={() => act(() => { ui.plannerRuns = n; })}>
                      {fmt(n)}
                    </button>
                  ))}
                </div>
              </div>
              <div class="plan-progress" role="status" aria-label={done >= runs ? `${runs} runs simulated for each build` : `Simulated ${done} of ${runs} runs`}>
                <i style={css({ width: `${Math.min(100, (done / runs) * 100)}%` })} />
              </div>
              {now && planned && nowLines && planLines ? (
                <>
                  <div class="plan-table">
                    <span />
                    <span class="plan-th">Now</span>
                    <span class="plan-th">Planned</span>
                    <span />
                    <span class="muted" {...tipProps('Tower clears', 'How many of the simulated runs beat the boss. ≈ means the difference is smaller than luck; more runs narrow that down.')}>
                      Clears
                    </span>
                    <span>{clearText(now)}</span>
                    <b>{clearText(planned)}</b>
                    <Diff r={clearDiff(planned, now)} />
                    <span class="muted" {...tipProps('Average run', 'Where a run ends on average: the room, and how much of it gets beaten. Once the average run beats the boss, the health left at the end.')}>
                      Average
                    </span>
                    <span class="clip">{averageEnd(now)}</span>
                    <b class="clip">{averageEnd(planned)}</b>
                    <Diff r={depthDiff(planned, now)} />
                    {planLines.slice(1).map((r, i) => (
                      <Fragment key={r.id}>
                        <span class="muted" {...tipProps(r.label, r.hint)}>
                          {r.label}
                        </span>
                        <span class="clip">{nowLines[i + 1].value}</span>
                        <b class="clip">{r.value}</b>
                        <Diff r={r} />
                      </Fragment>
                    ))}
                  </div>
                  <EndsChart now={now} planned={planned} />
                </>
              ) : (
                <div class="muted plan-wait">{forecastsAvailable() ? 'Playing the first runs…' : 'This browser cannot run simulations.'}</div>
              )}
            </section>

            <section class="block">
              <div class="row-between">
                <h2>Resulting stats</h2>
                <span class="muted fs14">
                  {cls.name} · Level {c.level}
                </span>
              </div>
              <div class="plan-chips">
                {BONUS_STATS.map((stat) => {
                  const a = statValue(nowStats, stat);
                  const b = statValue(planStats, stat);
                  return (
                    <div class="plan-chip" key={stat} tabIndex={0} {...tipProps(STAT_INFO[stat].name, `${statText(stat, a)} now, ${statText(stat, b)} with this plan${TOWERS[towerId]?.rule === 'weighing' ? ', as the Weighing counts it' : ''}.`)}>
                      <Sprite name={stat} size={16} />
                      <b>{statText(stat, b)}</b>
                      <StatChange stat={stat} now={a} planned={b} />
                    </div>
                  );
                })}
              </div>
            </section>

            <section class="block">
              <div class="row-between">
                <h2>Kept to compare</h2>
                <button
                  type="button"
                  class="btn small"
                  disabled={!changed || isKept || ui.kept.length >= MAX_KEPT}
                  onClick={() => act(() => { ui.kept.push(copyPlan(plan)); })}
                  {...tipProps('Keep this plan', `Set this plan aside so you can try something else and compare the two. Up to ${MAX_KEPT} plans; they are forgotten when you leave the game.`)}
                >
                  Keep this plan
                </button>
              </div>
              {ui.kept.length === 0 && <div class="muted fs14">Keep a promising plan here, try another idea, and see which does better.</div>}
              {ui.kept.map((kept, i) => {
                const b = planBuild(kept);
                const f = forecastFor(b, runs);
                const reach = now && f ? readings(f, now)[0] : null;
                const swapped = SLOTS.map((slot) => b.equipment[slot]).filter((item): item is Item => !!item && c.equipment[itemSlot(item)]?.id !== item.id);
                return (
                  <div class={`plan-kept ${buildKey(c, towerId, b) === buildKey(c, towerId, build) ? 'on' : ''}`} key={i}>
                    <span class="plan-kept-points" {...tipProps(`Kept plan ${i + 1}`, swapped.length ? `Wears ${swapped.map(itemName).join(', ')} in place of what you have on.` : 'Wears the same items you have on now.')}>
                      {STAT_IDS.map((stat) => (
                        <span key={stat}>
                          <Sprite name={stat} size={16} />
                          {kept.points[stat]}
                        </span>
                      ))}
                      {swapped.length > 0 && <span class="muted">+{swapped.length} {swapped.length === 1 ? 'item' : 'items'}</span>}
                    </span>
                    <b class="grow clip">{reach ? reach.value : 'Simulating…'}</b>
                    {reach && <Diff r={reach} />}
                    <button type="button" class="btn small" onClick={() => act(() => { ui.planner = copyPlan(kept); })} aria-label={`Load kept plan ${i + 1}`}>
                      Load
                    </button>
                    <button type="button" class="btn small sq" onClick={() => act(() => { ui.kept.splice(i, 1); })} aria-label={`Forget kept plan ${i + 1}`}>
                      ×
                    </button>
                  </div>
                );
              })}
            </section>

            <div class="plan-actions">
              <div class={`plan-note ${!settled && problem ? 'bad' : ''}`}>
                {notes.map((n) => (
                  <div key={n}>{n}</div>
                ))}
              </div>
              <div class="row8">
                <button
                  type="button"
                  class={`btn good grow ${applyNext ? 'todo' : ''}`}
                  disabled={settled || !!problem}
                  onClick={() =>
                    act(() => {
                      if (applyBuild(game, build, true)) {
                        ui.planner = currentPlan();
                        toast(`${resetting ? `Skill tree reset for ${fmt(resetGold)} gold. ` : ''}Build applied.`);
                      }
                    })
                  }
                >
                  {!settled && resetting ? `Reset tree and apply` : 'Apply this build'}
                </button>
                <button type="button" class="btn" disabled={settled} onClick={() => act(() => { ui.planner = currentPlan(); })}>
                  Reset
                </button>
              </div>
            </div>
          </div>
        </div>
  );
}

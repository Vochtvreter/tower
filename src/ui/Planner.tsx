/**
 * The build planner window: points, skills, gear and tree resets, forecast before they
 * are applied. Its draft lives in `ui.planner` in the store.
 */

import { Fragment } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { CLASSES, FORMS, LEVEL_CAP, POINTS_PER_LEVEL, POINT_SHARE, SKILLS, SKILL_ROWS, STAT_INFO, TOWERS, TOWER_RULES, WEIGH, growthNext, pointsText, rowOf, rowsOpen, statText, xpToNext } from '../game/data';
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
  hero,
  heroStats,
  levelProblem,
  levelUp,
  atGate,
  skillKnown,
  tidySkills,
} from '../game/sim';
import type { BonusStat, Build, Character, HeroStats, StatId } from '../game/types';
import { BONUS_STATS, PIECES, STAT_IDS } from '../game/types';
import { forecastFor, forecastsAvailable } from '../forecasting';
import { act, changeCount, closePlanner, currentPlan, game, heroStatsNow, saveShown, tipProps, toast, ui } from '../store';
import type { Plan } from '../store';
import { Bar, Coin, SkillTile, clock, fmt, skillsTitle } from './common';
import { GearPanel } from './Gear';
import { css } from './css';
import { Diff, averageEnd, clearDiff, depthDiff, readings } from './ForecastView';
import { Hold } from './Hold';
import { Sprite } from './sprites';
import { chores } from './chores';

/** Turn the planner's draft into a build, falling back to the form a piece has for one it cannot take. */
function planBuild(plan: Plan): Build {
  const c = hero(game);
  const form = { ...c.form };
  for (const piece of PIECES) {
    const f = FORMS[plan.form[piece]];
    if (f && f.classId === c.classId && f.piece === piece) form[piece] = f.id;
  }
  return { points: { ...plan.points }, skills: plan.skills.filter((id) => SKILLS[id]?.classId === c.classId), form };
}

const MAX_KEPT = 3;
/** Rows in the chart of where runs ended; anything further down the tower is lumped together. */
const MAX_END_ROWS = 5;

function copyPlan(plan: Plan): Plan {
  return { points: { ...plan.points }, skills: [...plan.skills], form: { ...plan.form } };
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
 * A stat's bar is its whole total; the bright end is what the points placed
 * in it add (each point a share of everything else: class, levels and gear).
 */
type StatBars = Record<StatId, number>;

function statBars(c: Character, stats: HeroStats, rule: TowerRule | undefined): StatBars {
  // The same climber with no points placed: what is left is the class, its levels and the gear.
  const bare = heroStats({ ...c, points: { health: 0, armor: 0, power: 0, speed: 0 } }, rule);
  const out = {} as StatBars;
  for (const s of STAT_IDS) {
    const v = statValue(stats, s);
    out[s] = v > 0 ? Math.max(0, Math.min(1, (v - statValue(bare, s)) / v)) : 0;
  }
  return out;
}

function StatBar({ stat, bars }: { stat: StatId; bars: StatBars }) {
  const color = STAT_INFO[stat].color;
  const mine = bars[stat];
  return (
    <div class="bar thin" aria-hidden="true">
      <div class="bar-fill bar-base" style={css({ background: color })} />
      <div class="bar-fill" style={css({ transform: `translateX(${(1 - mine) * 100}%) scaleX(${mine})`, background: color })} />
    </div>
  );
}

/** What a stat's bar shows, in words. */
function barText(stat: StatId, bars: StatBars): string {
  return bars[stat] > 0 ? ` The bright end of the bar is what the points placed here add: ${Math.round(bars[stat] * 100)}% of this plan's ${STAT_INFO[stat].name.toLowerCase()}.` : '';
}

/** "+110 health, +19 armor, +11 power, +0.09 speed" */
function growthText(c: Character): string {
  const g = growthNext(c.classId, c.level);
  return STAT_IDS.map((s) => `+${statText(s, g[s])} ${STAT_INFO[s].name.toLowerCase()}`).join(', ');
}

/** The climber's level: what the next one costs and gives, and the button that buys it. Bought on the spot, like gear. */
function LevelBlock() {
  const c = hero(game);
  const capped = c.level >= LEVEL_CAP;
  const need = xpToNext(c.level);
  const problem = levelProblem(c);
  return (
    <section class={`block ${problem ? '' : 'todo'}`}>
      <div class="row-between">
        <h2>Level {c.level}</h2>
        <span class={problem ? 'muted fs14' : 'points'}>{capped ? 'The highest level in these towers' : `${fmt(c.xp)} / ${fmt(need)} XP`}</span>
      </div>
      {!capped && (
        <>
          <Bar value={Math.min(c.xp, need)} max={need} color="#8be05c" class="thin" />
          <div class="level-row">
            <span class="grow muted fs14">
              Level {c.level + 1}: {growthText(c)} and {pointsText(POINTS_PER_LEVEL)}.
            </span>
            <button
              type="button"
              class={`btn small ${problem ? '' : 'primary'}`}
              disabled={!!problem}
              onClick={() => act(() => void levelUp(game))}
              {...tipProps(`Level ${c.level + 1}`, problem ?? `Costs ${fmt(need)} XP of the ${fmt(c.xp)} you hold. Experience is only spent when you choose to.`)}
            >
              Level up
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function PointRow({ plan, stat, left, bars }: { plan: Plan; stat: StatId; left: number; bars: StatBars }) {
  const c = hero(game);
  const info = STAT_INFO[stat];
  const moved = plan.points[stat] - c.points[stat];
  // The Ziggurat's scales, as they would weigh this plan: the heaviest stat counts more, the lightest less.
  const scales = TOWERS[game.run?.towerId ?? game.save.towerId]?.rule === 'weighing' ? weighedStats(plan.points) : null;
  const weighed = scales?.heavy === stat ? 1 : scales?.light.includes(stat) ? -1 : 0;
  // Shift-click moves five points at a time.
  const move = (sign: 1 | -1) => (e: MouseEvent) =>
    act(() => {
      const want = e.shiftKey ? 5 : 1;
      plan.points[stat] += sign > 0 ? Math.min(want, left) : -Math.min(want, plan.points[stat]);
    });
  return (
    <div class="plan-point">
      <Sprite name={stat} size={26} />
      <span class="grow plan-point-mid" {...tipProps(info.name, `${info.hint} Each point adds ${Math.round(POINT_SHARE * 100)}% to all your ${info.name.toLowerCase()}, gear included.${barText(stat, bars)}`)}>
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

/** "A, B and C" */
function listNames(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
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
  const note = settled ? 'Change something on the left to compare it with what you have now.' : problem ?? 'Applying puts these points, skills and forms on your climber.';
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

  // What the plan still leaves undone of what the build bar counts (points, open rows):
  // each box glows until the plan fills it, and Apply glows once the plan has filled them all.
  const waitingRows = rows.filter((row, i) => c.level >= row.level && !chosenIn({ classId: c.classId, skills: build.skills }, i)).length;
  const planDone = left <= 0 && waitingRows === 0;
  const applyNext = planDone && !settled && !problem && chores().length > 0;

  return (
        <div class="planner-body">
          <div class="planner-col">
            <LevelBlock />
            <section class={`block ${left > 0 ? 'todo' : ''}`}>
              <div class="row-between">
                <h2>Stat points</h2>
                <span class={left > 0 ? 'points' : 'muted fs14'}>{left > 0 ? `${left} left to place` : budget === 0 ? `${pointsText(POINTS_PER_LEVEL)} every level` : 'Shift-click moves 5'}</span>
              </div>
              {STAT_IDS.map((stat) => (
                <PointRow key={stat} plan={plan} stat={stat} left={left} bars={bars} />
              ))}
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
            <section class="block grow">
              <div class="row-between">
                <h2>Gear</h2>
                <span class="row8">
                  <span class="muted fs14">Click a form to try it</span>
                  <span class="plan-purse-gold" {...tipProps('Gold', 'What you have for raising your gear and resetting the skill tree. Every climb earns more.')}>
                    <Coin size={16} />
                    {fmt(game.save.gold)}
                  </span>
                </span>
              </div>
              <GearPanel plan={plan} build={build} />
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
                const swapped = PIECES.filter((piece) => b.form[piece] !== c.form[piece]).map((piece) => FORMS[b.form[piece]].name);
                return (
                  <div class={`plan-kept ${buildKey(c, towerId, b) === buildKey(c, towerId, build) ? 'on' : ''}`} key={i}>
                    <span class="plan-kept-points" {...tipProps(`Kept plan ${i + 1}`, swapped.length ? `Changes form: ${swapped.join(', ')}.` : 'Keeps the forms your gear has now.')}>
                      {STAT_IDS.map((stat) => (
                        <span key={stat}>
                          <Sprite name={stat} size={16} />
                          {kept.points[stat]}
                        </span>
                      ))}
                      {swapped.length > 0 && <span class="muted">+{swapped.length} {swapped.length === 1 ? 'form' : 'forms'}</span>}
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

/**
 * The meditation screen: the choices, the search shown as it happened, and the answer
 * to open in the planner.
 */

import { useEffect, useRef, useState } from 'preact/hooks';
import { CLASSES, ITEM_KINDS, SLOT_NAME, STAT_INFO, TOWERS, TOWER_ORDER } from '../game/data';
import { placeAt } from '../game/forecast';
import type { Forecast, Tally } from '../game/forecast';
import { gearToWeigh, goalScore, meditationProblem, searchBudget } from '../game/optimize';
import type { Gear, Goal, MeditationMode, Points, Why } from '../game/optimize';
import { hero, itemName, towerOpen } from '../game/sim';
import type { ClassId } from '../game/types';
import { SLOTS, STAT_IDS } from '../game/types';
import { SHOW_SECONDS, addClimbs, beginMeditation, bestSoFar, chooseMeditation, meditation, openMeditationInPlanner, resultGear, riseFromMeditation, showMeditationChoices, wakeMeditation } from '../meditating';
import type { Depth, Meditation, Tried } from '../meditating';
import { ART_H, ART_W, paintMeditation, preloadMeditation } from '../render/meditation';
import { addPainter } from '../render/loop';
import { game, ui } from '../store';
import { css } from './css';
import { averageEnd } from './ForecastView';
import knGhost from './meditation/kn-ghost.png';
import swGhost from './meditation/sw-ghost.png';
import { Sprite } from './sprites';

/**
 * The meditation screen: the climber sits on top of the tower with closed
 * eyes (src/render/meditation.ts paints the scene), the choices open beside
 * it, and while it meditates the search is drawn into the night: ghost
 * climbers act out imagined climbs on a vision of the tower, the build being
 * tried floats above the climber's head in words, every build weighed is
 * listed best first, and the stages are named underneath. Nothing here is
 * boxed: it should read as a meditation, not a stats screen.
 */

const LOOK: Record<ClassId, { accent: string; soft: string; hi: string; lo: string; ghost: string }> = {
  knight: {
    accent: '#ffb84a',
    soft: 'rgba(255,184,74,.45)',
    hi: '#ffe9a8',
    lo: '#d98a2b',
    ghost: knGhost,
  },
  spellwright: {
    accent: '#3fe0c5',
    soft: 'rgba(63,224,197,.45)',
    hi: '#b8fff0',
    lo: '#2c8f85',
    ghost: swGhost,
  },
};

const MODES: { id: MeditationMode; name: string; text: string }[] = [
  {
    id: 'points',
    name: 'Stat points',
    text: 'The best way to spend the points, in the gear worn now',
  },
  { id: 'gear', name: 'Gear', text: 'Which owned items suit the points best' },
  {
    id: 'both',
    name: 'Both',
    text: 'Gear, then points, then gear again, until nothing changes',
  },
];

const GOAL_WORDS: { id: Goal; name: string; text: string }[] = [
  { id: 'depth', name: 'Deeper', text: 'The build that climbs furthest. Pick it to push for a new floor or the clear.' },
  {
    id: 'xp',
    name: 'Experience',
    text: 'The build that earns the most experience a minute, the wait at the gate counted. At a wall no build clears, and the deepest one is often the slowest to grow.',
  },
  { id: 'gold', name: 'Gold', text: 'The build that earns the most gold a minute, the wait at the gate counted.' },
];

/** A build's figure for the goal, in words: a floor reached, or experience or gold a minute. */
function goalText(goal: Goal, towerId: string, value: number): string {
  if (goal === 'xp') return `${shortNum(value)} XP/min`;
  if (goal === 'gold') return `${shortNum(value)} gold/min`;
  return floorText(towerId, value);
}

const shortNum = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}k` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : `${Math.round(n)}`);

/** How sure a build's figure is: about 95% of the time the true one is within this much. */
function goalSpread(t: Tally, goal: Goal): number {
  if (goal === 'depth') return spread(t);
  if (t.climbs < 2) return goalScore(t, goal) * 0.5;
  const sums = goal === 'xp' ? t.xp : t.gold;
  const m = sums[0] / t.climbs;
  const sd = Math.sqrt(Math.max(0, sums[1] / t.climbs - m * m));
  return (1.96 * sd) / Math.sqrt(t.climbs) / (t.elapsed / t.climbs / 60);
}

const DEPTHS: { id: Depth; name: string; text: string }[] = [
  {
    id: 'brief',
    name: 'Brief',
    text: 'At least 10 seconds. Half the usual climbs: a rougher answer.',
  },
  {
    id: 'deep',
    name: 'Deep',
    text: 'At least 20 seconds. Thousands of imagined climbs.',
  },
  {
    id: 'long',
    name: 'Long',
    text: 'At least 40 seconds. Two and a half times the climbs: a steadier answer.',
  },
];

const SHORT: Record<string, string> = {
  health: 'H',
  armor: 'A',
  power: 'P',
  speed: 'S',
};
const splitText = (p: Points) => STAT_IDS.map((s) => `${SHORT[s]}${p[s]}`).join(' ');
const mean = (t: Tally) => t.depth[0] / t.climbs;
/** How sure an average is: about 95% of the time the true one is within this many rooms. */
const spread = (t: Tally) => (t.climbs < 2 ? 3 : 1.96 * Math.sqrt(Math.max(0.0001, t.depth[1] / t.climbs - mean(t) ** 2) / t.climbs));
const fmtNum = (n: number) => n.toLocaleString('en');

/** Depth in rooms as a floor and how far through it, like F8.4. */
function floorText(towerId: string, depth: number): string {
  const floors = TOWERS[towerId].floors;
  const rooms = floors.reduce((n, f) => n + f.rooms.length, 0);
  if (depth >= rooms) return `Clear ${Math.round((depth - rooms) * 100)}%`;
  const at = placeAt(towerId, depth);
  let before = 0;
  for (let f = 0; f < at.floor - 1; f++) before += floors[f].rooms.length;
  const through = (depth - before) / floors[at.floor - 1].rooms.length;
  return `F${(at.floor + Math.min(0.9, through)).toFixed(1)}`;
}

/** The tally that counts for a build: the deciding climbs once there are any. */
const tallyOf = (t: Tried, final: boolean) => (final && t.fresh ? t.fresh : t.tally);

/** The words for what is being tried. */
/** How far a forecast gets, in words that follow "it". */
function reaches(f: Forecast): string {
  if (f.depth >= f.totalRooms) return `clears the tower with ${Math.round((f.depth - f.totalRooms) * 100)}% health left`;
  return `reaches ${averageEnd(f)}`;
}

/** The answer in the goal's terms: how far it gets, or what it earns a minute, against the build the climber has. */
function answer(goal: Goal, best: Forecast, start: Forecast): string {
  if (goal === 'depth') return `On average this ${reaches(best)}; the build you have ${reaches(start)}.`;
  const what = goal === 'xp' ? 'experience' : 'gold';
  const rate = (f: Forecast) => fmtNum(Math.round(goal === 'xp' ? f.xpPerMinute : f.goldPerMinute));
  return `This earns ${rate(best)} ${what} a minute and ${reaches(best)}; the build you have earns ${rate(start)} and ${reaches(start)}.`;
}

function question(why: Why, name: string): string {
  switch (why.kind) {
    case 'start':
      return 'First: how far does the build you have get?';
    case 'scan':
      return 'A glance at a very different build';
    case 'close':
      return 'This one looked good. Luck? More climbs to be sure.';
    case 'move':
      return `What if ${why.step} ${why.step === 1 ? 'point moves' : 'points move'} from ${STAT_INFO[why.from].name} to ${STAT_INFO[why.to].name}?`;
    case 'item':
      return `What if ${name} took the ${itemName(why.item)} as ${SLOT_NAME[why.slot].toLowerCase()}?`;
    case 'final':
      return 'One last look, on fresh climbs, so luck cannot fool it.';
  }
}

/** The stages of a meditation, and which kinds of climbs belong to each. */
function stagesFor(mode: MeditationMode): { name: string; text: string; kinds: Why['kind'][] }[] {
  const around = {
    name: 'Look around',
    text: 'Looking around: a spread of very different splits.',
    kinds: ['start', 'scan'] as Why['kind'][],
  };
  const items = {
    name: 'Try gear',
    text: 'Trying each owned item, slot by slot.',
    kinds: ['start', 'item'] as Why['kind'][],
  };
  const closer = {
    name: 'Look closer',
    text: 'Looking closer at the best: a few climbs can be lucky.',
    kinds: ['close'] as Why['kind'][],
  };
  const tune = {
    name: 'Fine-tune',
    text: 'Moving points from the best, a few at a time, then one.',
    kinds: ['move', 'scan'] as Why['kind'][],
  };
  const sure = {
    name: 'Make sure',
    text: 'Making sure: the best and yours, on fresh climbs.',
    kinds: ['final'] as Why['kind'][],
  };
  if (mode === 'points') return [around, closer, tune, sure];
  if (mode === 'gear') return [items, closer, sure];
  return [items, { ...tune, name: 'Weigh points' }, closer, sure];
}

/** A label for a build in the list: its points, and the items that differ from the start. */
function buildLabel(t: Tried, m: Meditation): string {
  const changed = SLOTS.filter((s) => t.gear[s] && t.gear[s]!.id !== m.start.equipment[s]?.id).map((s) => itemName(t.gear[s]!));
  if (m.config.mode === 'gear') return changed.length ? changed.join(', ') : 'Gear as worn';
  return changed.length ? `${splitText(t.points)} · ${changed.join(', ')}` : splitText(t.points);
}

/** The canvas the scene is painted on: the art's own size, scaled up to cover the stage. */
function SceneCanvas({ classId, deep }: { classId: ClassId; deep: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const deepRef = useRef(deep);
  useEffect(() => {
    deepRef.current = deep;
  }, [deep]);
  useEffect(() => {
    preloadMeditation();
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const t0 = performance.now();
    return addPainter((now) => paintMeditation(ctx, classId, (now - t0) / 1000, deepRef.current));
  }, [classId]);
  const { width, height } = ui.layout;
  const s = Math.max(Math.ceil(width / ART_W), Math.ceil(height / ART_H));
  return (
    <canvas
      ref={ref}
      class="med-scene"
      width={ART_W}
      height={ART_H}
      aria-hidden="true"
      style={css({
        width: ART_W * s,
        height: ART_H * s,
        left: Math.round((width - ART_W * s) / 2),
        top: height - ART_H * s,
      })}
    />
  );
}

/** Ghosts acting out single climbs: each rises to the room its climb ended in. */
interface Ghost {
  id: number;
  depth: number;
  born: number;
}

/** What the screen has shown so far of a meditation: its log replayed, at a pace the eye can follow. */
interface Shown {
  /** How much of the log is shown. */
  upTo: number;
  builds: Map<string, Tried>;
  climbs: number;
  /** The build on screen now, and why it is being played. */
  current: { key: string; why: Why; at: number } | null;
  verdict: { text: string; good: boolean; at: number } | null;
  ghosts: Ghost[];
  /** Climbs of the build on screen still to be acted out, as depths. */
  queue: number[];
  lastGhost: number;
  nextId: number;
}

/** How much of the log should be showing by now. */
function shouldShow(m: Meditation, now: number): number {
  const n = m.log.length;
  if (m.hurried) return n;
  const elapsed = (now - m.startedAt) / 1000;
  // Guess the whole length from how far along it is; a search slower than the pace is simply followed.
  const whole = m.result ? n : n / Math.max(0.02, m.progress);
  return Math.min(n, Math.floor(whole * Math.min(1, elapsed / SHOW_SECONDS[m.config.depth])));
}

function usePresenter(m: Meditation | null): Shown {
  // Mutable on purpose: the timer moves it on and bumps `tick` to redraw.
  const [p] = useState<Shown>(() => ({ upTo: 0, builds: new Map(), climbs: 0, current: null, verdict: null, ghosts: [], queue: [], lastGhost: 0, nextId: 1 }));
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!m) return;
    const tick = () => {
      const now = performance.now();
      const target = shouldShow(m, now);
      while (p.upTo < target) {
        const e = m.log[p.upTo++];
        addClimbs(p.builds, e);
        p.climbs += e.tally.climbs;
        // Stay on a build for a moment before moving to the next, unless far behind.
        if (!p.current || e.key !== p.current.key) {
          if (p.current && now - p.current.at < 650 && target - p.upTo < 40) {
            p.upTo--;
            p.climbs -= e.tally.climbs;
            undoClimbs(p.builds, e);
            break;
          }
          if (p.current) {
            const best = bestSoFar(p.builds, m.config.goal);
            p.verdict = best && best.key === p.current.key ? { text: 'Best so far', good: true, at: now } : { text: 'Not better', good: false, at: now };
          }
          p.current = { key: e.key, why: e.why, at: now };
          p.queue = [];
        }
        // Each climb of the batch becomes a ghost, rising to the room it ended in.
        e.tally.ends.forEach((count, room) => {
          for (let i = 0; i < count; i++) p.queue.push(room + 0.2 + (0.6 * ((i * 7 + room * 3) % 10)) / 10);
        });
        if (p.queue.length > 16) p.queue.splice(0, p.queue.length - 16);
      }
      if (p.queue.length && now - p.lastGhost > 110) {
        p.ghosts.push({ id: p.nextId++, depth: p.queue.shift()!, born: now });
        p.lastGhost = now;
      }
      p.ghosts = p.ghosts.filter((g) => now - g.born < 1000);
      setTick((n) => n + 1);
    };
    const timer = setInterval(tick, 60);
    return () => clearInterval(timer);
  }, [m, p]);
  return p;
}

/** Take a batch back out (the presenter looked ahead one batch too far). */
function undoClimbs(builds: Map<string, Tried>, e: Meditation['log'][number]) {
  const t = builds.get(e.key);
  if (!t) return;
  const take = (a: Tally | null): Tally | null => {
    if (!a) return null;
    if (a.climbs <= e.tally.climbs) return null;
    return {
      ...a,
      climbs: a.climbs - e.tally.climbs,
      clears: a.clears - e.tally.clears,
      depth: [a.depth[0] - e.tally.depth[0], a.depth[1] - e.tally.depth[1]],
      seconds: [a.seconds[0] - e.tally.seconds[0], a.seconds[1] - e.tally.seconds[1]],
      gold: [a.gold[0] - e.tally.gold[0], a.gold[1] - e.tally.gold[1]],
      xp: [a.xp[0] - e.tally.xp[0], a.xp[1] - e.tally.xp[1]],
      elapsed: a.elapsed - e.tally.elapsed,
      ends: a.ends.map((n, i) => n - (e.tally.ends[i] ?? 0)),
    };
  };
  if (e.fresh) t.fresh = take(t.fresh);
  else t.tally = take(t.tally);
  if (!t.tally && !t.fresh) builds.delete(e.key);
}

export function MeditationScreen() {
  const u = ui.meditation!;
  const c = hero(game);
  const look = LOOK[c.classId];
  const m = meditation;
  const shown = usePresenter(u.screen === 'run' || u.screen === 'done' ? m : null);
  // The answer shows once the screen has caught up with the search.
  const caughtUp = !!m?.result && shown.upTo >= m.log.length;
  const running = !!m && (u.screen === 'run' || (u.screen === 'done' && !caughtUp)) && !m.failed;
  const done = u.screen === 'done' && caughtUp;
  const vars = css({ '--acc': look.accent, '--acc-soft': look.soft, '--acc-hi': look.hi, '--acc-lo': look.lo });
  return (
    <div class="meditation" style={vars} role="dialog" aria-label={`${c.name} meditates`}>
      <SceneCanvas classId={c.classId} deep={running || done} />
      {u.screen === 'idle' && <Idle />}
      {u.screen === 'config' && <Choices />}
      {(running || done) && <Vision m={m!} p={shown} done={done} />}
    </div>
  );
}

function Idle() {
  const c = hero(game);
  return (
    <>
      <div class="med-name">
        <span class="med-who">{c.name}</span>
        <span class="med-soft">
          {CLASSES[c.classId].name} · Level {c.level}
        </span>
        <span class="med-dim">Sits on top of the tower between climbs. The next climb waits.</span>
      </div>
      <div class="med-corner">
        <button type="button" class="med-link" onClick={riseFromMeditation}>
          Rise
        </button>
        <button type="button" class="btn med-solid" onClick={() => showMeditationChoices(true)}>
          Meditate
        </button>
      </div>
    </>
  );
}

function Choices() {
  const u = ui.meditation!;
  const c = hero(game);
  const worn = hero(game).equipment;
  const problem = meditationProblem(game, u.mode, worn);
  const towers = TOWER_ORDER.filter((id) => towerOpen(game, id));
  const points = searchBudget(game);
  const kinds = gearToWeigh(game, worn);
  return (
    <>
      <div class="med-haze" />
      <div class="med-choices" role="group" aria-label="What to meditate on">
        <div class="med-head">
          <span class="med-title">Meditate</span>
          <button type="button" class="med-link small" onClick={() => showMeditationChoices(false)}>
            Close
          </button>
        </div>
        <p class="med-soft">{c.name} plays the climb over and over in the mind’s eye, thousands of times, looking for a better build. It is free.</p>

        <span class="med-label">Meditate on</span>
        {MODES.map((mode) => {
          const on = u.mode === mode.id;
          const why = meditationProblem(game, mode.id, worn);
          return (
            <button type="button" key={mode.id} class={`med-mode ${on ? 'on' : ''} ${why ? 'off' : ''}`} aria-pressed={on} onClick={() => chooseMeditation({ mode: mode.id })}>
              <i aria-hidden="true" />
              <span>
                <b>{mode.name}</b>
                <span>
                  {why ??
                    (mode.id === 'points' ? `${mode.text}: ${points} of them.` : mode.id === 'gear' ? `${mode.text}: ${kinds} ${kinds === 1 ? 'slot has' : 'slots have'} a choice.` : `${mode.text}.`)}
                </span>
              </span>
            </button>
          );
        })}

        <span class="med-label">What for</span>
        <div class="med-words">
          {GOAL_WORDS.map((g) => (
            <button type="button" key={g.id} class={`med-word ${u.goal === g.id ? 'on' : ''}`} aria-pressed={u.goal === g.id} onClick={() => chooseMeditation({ goal: g.id })}>
              {g.name}
            </button>
          ))}
        </div>
        <p class="med-dim">{GOAL_WORDS.find((g) => g.id === u.goal)!.text}</p>

        <span class="med-label">For the climb of</span>
        <div class="med-words">
          {towers.map((id) => (
            <button type="button" key={id} class={`med-word ${u.towerId === id ? 'on' : ''}`} aria-pressed={u.towerId === id} onClick={() => chooseMeditation({ towerId: id })}>
              {TOWERS[id].name}
            </button>
          ))}
        </div>

        <span class="med-label">How deeply</span>
        <div class="med-words">
          {DEPTHS.map((d) => (
            <button type="button" key={d.id} class={`med-word ${u.depth === d.id ? 'on' : ''}`} aria-pressed={u.depth === d.id} onClick={() => chooseMeditation({ depth: d.id })}>
              {d.name}
            </button>
          ))}
        </div>
        <p class="med-dim">{DEPTHS.find((d) => d.id === u.depth)!.text}</p>

        <button type="button" class="btn med-solid wide" disabled={!!problem} onClick={beginMeditation}>
          Close eyes · begin
        </button>
        {problem && <p class="med-dim">{problem}</p>}
      </div>
    </>
  );
}

function Vision({ m, p, done }: { m: Meditation; p: Shown; done: boolean }) {
  const c = hero(game);
  const look = LOOK[c.classId];
  const shown = p.current;
  const verdict = p.verdict;
  const ghosts = p.ghosts;
  const builds = done ? m.builds : p.builds;
  const towerId = m.config.towerId;
  const tower = TOWERS[towerId];
  const now = performance.now();
  const final = [...builds.values()].some((t) => t.fresh);
  const goal = m.config.goal;
  const best = bestSoFar(builds, goal);
  const start = builds.get(m.startKey) ?? null;
  const resultKey = m.result ? keyFor(m.result.points, resultGear(m)) : null;
  // When done: yours against what was found. Before: the build on screen against the best so far.
  const cur = done ? start : shown ? (builds.get(shown.key) ?? null) : null;
  const top = done ? (resultKey ? (builds.get(resultKey) ?? best) : best) : best;
  const curT = cur ? tallyOf(cur, done || final) : null;
  const topT = top ? tallyOf(top, done || final) : null;
  const { height } = ui.layout;

  // The vision of the tower: floors bottom to top, each as tall as fits.
  const floors = tower.floors;
  const rowH = Math.min(44, Math.floor((height - 260) / floors.length));
  const towerBottom = 112 + rowH * floors.length;
  const byFloor = (t: Tally | null) => {
    const out = floors.map(() => 0);
    if (!t) return out;
    let room = 0;
    floors.forEach((f, i) => {
      for (let r = 0; r < f.rooms.length; r++) out[i] += t.ends[room++] ?? 0;
    });
    // Clears count on the top floor.
    out[floors.length - 1] += t.ends[room] ?? 0;
    return out;
  };
  const curF = byFloor(curT);
  const topF = byFloor(topT);
  const roomsBefore = floors.map((_, i) => floors.slice(0, i).reduce((n, f) => n + f.rooms.length, 0));
  const yOfDepth = (d: number) => {
    let f = 0;
    while (f < floors.length - 1 && d >= roomsBefore[f] + floors[f].rooms.length) f++;
    const through = Math.min(1, (d - roomsBefore[f]) / floors[f].rooms.length);
    return towerBottom - (f + through) * rowH;
  };
  const curColor = done ? '#6c9bf0' : '#c2bedb';

  // Every build weighed, best first, with the start always on the list.
  const pool = [...builds.values()].filter((t) => tallyOf(t, final || done));
  const score = (t: Tried) => goalScore(tallyOf(t, final || done)!, goal);
  const ranked = pool.sort((a, b) => score(b) - score(a));
  let board = ranked.slice(0, 8);
  if (start && !board.includes(start)) board = [...board.slice(0, 7), start];
  const means = board.map(score);
  // Depth is drawn in whole rooms around the builds; a rate from a little under the lowest to a little over the highest.
  const lowest = Math.min(...means, Infinity);
  const highest = Math.max(...means, 0);
  const lo = goal === 'depth' ? Math.max(0, Math.floor(lowest - 1)) : Math.max(0, lowest - (highest - lowest) * 0.25 - highest * 0.02);
  const hi = goal === 'depth' ? Math.max(lo + 2, Math.ceil(highest + 1)) : Math.max(lo + 1, highest + (highest - lowest) * 0.25 + highest * 0.02);
  const xOf = (d: number) => 120 + ((Math.max(lo, Math.min(hi, d)) - lo) / (hi - lo)) * 190;

  const stages = stagesFor(m.config.mode);
  const kind = shown?.why.kind ?? 'start';
  const stageAt = done
    ? stages.length
    : Math.max(
        0,
        stages.findIndex((s) => s.kinds.includes(kind)),
      );
  const elapsed = (now - m.startedAt) / 1000;
  // Shown share: of the log so far, as far as the search has got.
  const showing = m.log.length ? (p.upTo / m.log.length) * (m.result ? 1 : m.progress) : 0;
  const pace = SHOW_SECONDS[m.config.depth];
  const searchLeft = m.result ? 0 : m.progress > 0.04 ? (elapsed * (1 - m.progress)) / m.progress : null;
  const left = searchLeft === null ? null : Math.max(searchLeft, pace - elapsed);
  const leftText = left === null ? 'settling in…' : left < 50 ? `about ${Math.max(5, Math.round(left / 5) * 5)} s left` : `about ${Math.round(left / 60)} min left`;

  return (
    <>
      <div class="med-veil" />
      {/* Left: the climb, imagined */}
      <div class="med-left" style={css({ height: towerBottom + 40 })}>
        <span class="med-head-small">The climb, imagined</span>
        <span class="med-dim">{done ? 'Where the deciding climbs of each build ended.' : 'Each ghost is one imagined climb of this build, rising to where it would end.'}</span>
        <i class="med-wall" style={css({ left: 104, top: 112, height: rowH * floors.length })} />
        <i class="med-wall" style={css({ left: 176, top: 112, height: rowH * floors.length })} />
        {floors.map((f, i) => {
          const max = Math.max(1, curT?.climbs ?? 0);
          const maxB = Math.max(1, topT?.climbs ?? 0);
          const cw = Math.min(150, Math.round((curF[i] / max) * 340));
          const bw = Math.min(150, Math.round((topF[i] / maxB) * 340));
          return (
            <div key={i} class="med-floor" style={css({ top: towerBottom - (i + 1) * rowH, height: rowH })}>
              <span class={curF[i] || topF[i] ? 'lit' : ''}>
                F{i + 1} {f.rooms[f.rooms.length - 1].name}
              </span>
              <i
                class="bar cur"
                style={css({
                  width: cw,
                  background: curColor,
                  top: rowH / 2 - 9,
                })}
              />
              <i class="bar top" style={css({ width: bw, top: rowH / 2 + 4 })} />
              {curF[i] > 0 && (
                <em
                  style={css({
                    left: 176 + Math.max(cw, bw),
                    top: rowH / 2 - 10,
                  })}
                >
                  {curF[i]}
                </em>
              )}
            </div>
          );
        })}
        {curT && (
          <i
            class="med-line"
            style={css({
              top: Math.round(yOfDepth(mean(curT))),
              background: curColor,
            })}
          />
        )}
        {topT && <i class="med-line top" style={css({ top: Math.round(yOfDepth(mean(topT))) })} />}
        {ghosts.map((g) => (
          <img
            key={g.id}
            src={look.ghost}
            alt=""
            class="med-ghost"
            style={css({
              left: 108 + (g.id % 5) * 8,
              top: towerBottom - 34,
              '--rise': `${Math.round(towerBottom - yOfDepth(g.depth))}px`,
            })}
          />
        ))}
        <div class="med-legend">
          <span>
            <i style={css({ background: curColor })} />
            {done ? 'Your build' : 'This build'}
          </span>
          <span>
            <i class="top" />
            {done ? 'What was found' : 'Best so far'}
          </span>
        </div>
      </div>

      {/* Above the head: the build being tried, or what was found */}
      <div class="med-thought">
        {done ? (
          <Found m={m} />
        ) : (
          <>
            <span class="med-head-small dim">The build being tried</span>
            <p class="med-question">{shown ? question(shown.why, c.name) : 'Settling in…'}</p>
            {cur && <BuildGlyphs points={cur.points} gear={cur.gear} m={m} against={shown?.why.kind === 'move' && best ? best.points : null} />}
            <div class="med-pips">
              {curT && Array.from({ length: Math.min(40, curT.climbs) }, (_, i) => <i key={i} />)}
              <span>{curT ? `${fmtNum(curT.climbs)} climbs · reaches ${floorText(towerId, mean(curT))}${goal === 'depth' ? '' : ` · ${goalText(goal, towerId, goalScore(curT, goal))}`}` : ''}</span>
            </div>
            {verdict && now - verdict.at < 900 && (
              <span key={verdict.at} class={`med-verdict ${verdict.good ? 'good' : ''}`}>
                {verdict.text}
              </span>
            )}
          </>
        )}
      </div>

      {/* Right: every build weighed */}
      <div class="med-right">
        <div class="med-head">
          <span class="med-head-small">Builds weighed</span>
          <span class="med-dim">
            {builds.size} builds · {fmtNum(done ? m.climbs : p.climbs)} climbs
          </span>
        </div>
        <span class="med-dim">Best first. The glow is how sure: more climbs, tighter glow.</span>
        {board.map((t) => {
          const tl = tallyOf(t, final || done)!;
          const d = goalScore(tl, goal);
          const w = goalSpread(tl, goal);
          const isStart = t.key === m.startKey;
          const isBest = top?.key === t.key;
          const color = isStart ? '#6c9bf0' : isBest ? look.accent : '#9a94c4';
          const budget = Math.max(1, m.budget);
          return (
            <div key={t.key} class={`med-row ${isBest || isStart ? 'lit' : ''}`}>
              <i class="here" style={css({ opacity: shown?.key === t.key && !done ? 1 : 0 })} />
              <span class="strip">
                {STAT_IDS.map((s) => (
                  <i
                    key={s}
                    style={css({
                      width: Math.round((t.points[s] / budget) * 96),
                      background: STAT_INFO[s].color,
                    })}
                  />
                ))}
              </span>
              <span
                class="label"
                style={css({
                  color: isStart ? '#84abf2' : isBest ? look.hi : '#9a94c4',
                })}
              >
                {isStart ? `Yours · ${buildLabel(t, m)}` : buildLabel(t, m)}
              </span>
              <i class="axis" />
              <i
                class="halo"
                style={css({
                  left: Math.round(xOf(d - w)),
                  width: Math.max(4, Math.round(xOf(d + w) - xOf(d - w))),
                  background: color,
                  boxShadow: `0 0 12px ${color}`,
                })}
              />
              <i
                class="mark"
                style={css({
                  left: Math.round(xOf(d)) - 2,
                  background: color,
                  boxShadow: `0 0 10px ${color}`,
                })}
              />
              <b
                style={css({
                  color,
                  textShadow: `0 0 10px ${color}, 2px 2px 0 #0b0a14`,
                })}
              >
                {goalText(goal, towerId, d)}
              </b>
              <small>{fmtNum(tl.climbs)}</small>
            </div>
          );
        })}
      </div>

      {/* Bottom: the stages, in words */}
      <div class="med-stages">
        <div class="med-stage-row">
          {stages.map((s, i) => (
            <span key={s.name} class={i < stageAt ? 'past' : i === stageAt ? 'now' : ''}>
              {s.name}
            </span>
          ))}
        </div>
        <i class="med-progress">
          <i style={css({ transform: `scaleX(${done ? 1 : showing})` })} />
        </i>
        <div class="med-stage-row words">
          <span>{done ? `Done: ${fmtNum(m.climbs)} climbs imagined.` : stages[stageAt]?.text}</span>
          {!done && <span class="med-dim">{leftText}</span>}
          {!done && (
            <button type="button" class="med-link" onClick={wakeMeditation}>
              Wake · keep the best so far
            </button>
          )}
        </div>
      </div>
    </>
  );
}

const keyFor = (p: Points, g: Gear) => `${STAT_IDS.map((s) => p[s]).join(',')}|${SLOTS.map((s) => g[s]?.id ?? '-').join(',')}`;

/** A build as four stat glyphs, with the gear it wears when gear is part of the meditation. */
function BuildGlyphs({ points, gear, m, against }: { points: Points; gear: Gear; m: Meditation; against: Points | null }) {
  const showPoints = m.config.mode !== 'gear';
  const showGear = m.config.mode !== 'points';
  return (
    <div class="med-glyphs">
      {showPoints && (
        <div>
          {STAT_IDS.map((s) => {
            const d = against ? points[s] - against[s] : 0;
            return (
              <span key={s}>
                <Sprite name={s} size={26} />
                <b>{points[s]}</b>
                <small class={d > 0 ? 'up' : d < 0 ? 'down' : ''}>{d ? (d > 0 ? `+${d}` : `${d}`) : STAT_INFO[s].name}</small>
              </span>
            );
          })}
        </div>
      )}
      {showGear && (
        <div>
          {SLOTS.map((s) => {
            const item = gear[s] ?? m.start.equipment[s];
            const changed = !!gear[s] && gear[s]!.id !== m.start.equipment[s]?.id;
            return (
              <span key={s} class={changed ? 'changed' : ''}>
                {item ? <Sprite name={ITEM_KINDS[item.base].id} size={30} label={itemName(item)} /> : <i class="empty" />}
                <small>{SLOT_NAME[s]}</small>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Found({ m }: { m: Meditation }) {
  const c = hero(game);
  const r = m.result!;
  const gear = resultGear(m);
  const changedPoints = STAT_IDS.some((s) => r.points[s] !== m.start.points[s]);
  const changedGear = SLOTS.some((s) => gear[s]?.id !== m.start.equipment[s]?.id);
  const better = r.better && (changedPoints || changedGear);
  return (
    <>
      <span class="med-head-small">{c.name} wakes</span>
      <BuildGlyphs points={r.points} gear={gear} m={m} against={m.config.mode !== 'gear' ? m.start.points : null} />
      <p class="med-question small">
        {better
          ? `${answer(m.config.goal, r.best, r.start)}${r.early ? ' Woken early, so it was judged on fewer climbs.' : ''}`
          : `Nothing beat the build you have by more than luck${r.early ? ' before waking' : ''}. Keep it.`}
      </p>
      <div class="med-buttons">
        {better && (
          <button type="button" class="btn med-solid" onClick={openMeditationInPlanner}>
            Open in planner
          </button>
        )}
        <button type="button" class="med-link" onClick={() => showMeditationChoices(true)}>
          Again
        </button>
        <button type="button" class="med-link" onClick={riseFromMeditation}>
          Rise
        </button>
      </div>
    </>
  );
}

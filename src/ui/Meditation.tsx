/**
 * The meditation screen: the goal to pick, the search shown as it happened, and the answer
 * (the tower, the path of the next steps in the order to buy them, and under it everything
 * else, sorted and narrowed on the spot; or a tree of the best first steps), bought from
 * with a press and kept for when it is opened again.
 */

import { Fragment } from 'preact';
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { CLASSES, FINAL_BOSS, GEAR_LINES, MAT_NAME, SKILLS, STAT_INFO, SUMMIT, TOWERS, TROPHIES } from '../game/data';
import { placeAt } from '../game/forecast';
import type { Tally } from '../game/forecast';
import { PATH_HORIZON, PATH_STEPS, SMALL, SURE, TREE_SPAN, TREE_WIDTH, goalFigure, goalScore, inDepth, meditationProblem, meditationTowers } from '../game/optimize';
import type { Goal, Points, TreeNode, TreeResult, Why } from '../game/optimize';
import { bloodMoon, boughtSince, costOf, finalOpen, hero, holdings, moonRisen, outOfReachAcross, shortOf, skillText, trophyHome, upgradeKey, upgradeName, waitAcross, weighKindOf } from '../game/sim';
import type { Cost, Upgrade, WeighKind } from '../game/sim';
import type { Character, ClassId, PointId } from '../game/types';
import { PERK_ICON } from './huntArt';
import { POINT_IDS, STAT_IDS } from '../game/types';
import {
  ALL_READY,
  SHOW_SECONDS,
  addClimbs,
  buyFromMeditation,
  buyReadySteps,
  canBuy,
  disarmMeditation,
  stepPlans,
  beginMeditation,
  bestSoFar,
  closesToAnswer,
  followBranch,
  keptHere,
  leaveMeditation,
  meditation,
  onPath,
  pickTreeNode,
  planAgain,
  planProblem,
  meditationSeconds,
  noteShown,
  planSeconds,
  planning,
  riseFromMeditation,
  showMeditationView,
  showMeditationChoices,
  showMeditationKind,
  showUpgrade,
  sinceKept,
  sortMeditation,
  placeMeditationPoints,
  wakeMeditation,
} from '../meditating';
import type { Answer, Kept, Logged, Meditation, OnPath, PlanKind, Planning, StepPlan, Tried } from '../meditating';
import { ART_H, ART_W, paintMeditation, preloadMeditation } from '../render/meditation';
import { addPainter } from '../render/loop';
import { game, look, showTip, tipProps, ui } from '../store';
import type { MeditationSort } from '../store';
import { skillsTitle } from './common';
import { css } from './css';
import { actorSheetUrl } from './actorSheetRegistry';
import knGhost from './meditation/kn-ghost.png';
import swGhost from './meditation/sw-ghost.png';
import dhGhost from './meditation/dh-ghost.png';
import clGhost from './meditation/cl-ghost.png';
import { Sprite } from './Sprite';
import { reachText } from './ForecastView';

/**
 * The meditation screen: the climber sits on top of the tower with closed
 * eyes (src/render/meditation.ts paints the scene), the three goals open
 * beside it (the only choice: the climber is taken as they are and everything
 * is weighed), and while it meditates the search is drawn into the night: ghost
 * climbers act out imagined climbs on a vision of the tower, the upgrade or
 * build being tried floats above the climber's head, everything weighed is
 * listed best first, and the stages are named underneath. On waking, the
 * answer: the tower, then the point moves and every upgrade in one list, which
 * the player sorts (best value, soonest, biggest) and narrows by kind.
 * Few words on screen: what a figure or a chip means is in its tip.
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
  hunter: {
    accent: '#ff6a5a',
    soft: 'rgba(255,106,90,.45)',
    hi: '#ffe9a8',
    lo: '#a01428',
    ghost: dhGhost,
  },
  clown: {
    accent: '#ff6fb5',
    soft: 'rgba(255,111,181,.45)',
    hi: '#ffc8e6',
    lo: '#c23f86',
    ghost: clGhost,
  },
};

const GOAL_WORDS: { id: Goal; name: string; icon: string; line: (newest: string) => string; text: string }[] = [
  { id: 'depth', name: 'Push floors', icon: 'pennant', line: (t) => `Further in ${towerIn(t)}`, text: 'Where the climb ends: the furthest climb, in the newest tower unlocked.' },
  { id: 'xp', name: 'More XP', icon: 'star', line: () => 'Level faster, in any tower', text: 'The most experience a minute of game time (as at 1x), the wait at the gate counted, in whichever tower unlocked gives the most.' },
  { id: 'gold', name: 'More gold', icon: 'coin', line: () => 'Earn faster, in any tower', text: 'The most gold a minute of game time (as at 1x), the wait at the gate counted, in whichever tower unlocked pays the most.' },
];
/** The final boss as a goal: offered once it shows itself (`finalOpen`), until this climber has beaten it (`moonRisen`). */
const bossName = FINAL_BOSS.name.replace(/^The /, 'the ');
const BOSS_GOAL: (typeof GOAL_WORDS)[number] = { id: 'boss', name: `Face ${bossName}`, icon: 'flame', line: () => 'Take more of its health', text: `The most of ${bossName}'s health an attempt takes. The perks of the Hunt are weighed too, and every wait counts hunts and climbs in the towers, since an attempt pays nothing.` };
const goalWords = (id: Goal) => (id === 'boss' ? BOSS_GOAL : GOAL_WORDS.find((g) => g.id === id)!);

/** A tower's name in a sentence: "the Crooked Spire". */
const towerIn = (id: string) => TOWERS[id].name.replace(/^The /, 'the ');

/** The kinds of row in the answer's list, as the player narrows it. */
const KIND_WORDS: Record<WeighKind, { name: string; text: string }> = {
  points: { name: 'Points', text: 'Where your stat points go. They move freely: "Use" places them at once.' },
  level: { name: 'Level', text: 'The next level, bought with experience.' },
  gear: { name: 'Gear', text: 'The next rank of each gear line, bought with materials and gold.' },
  skills: { name: 'Skills', text: 'A rank or an alteration of each skill, with the training it takes (experience and gold).' },
  tier: { name: 'Tiers', text: "A piece's next tier, with its tower's boss drop and chest finds." },
  perks: {
    name: 'Perks',
    get text() {
      return `The next rank of each perk of the Hunt, bought with trophies and gold. They count only against the tainted${bloodMoon(game) ? ' and the moon-touched' : ''}.`;
    },
  },
};

const SORT_WORDS: { id: MeditationSort; name: string; text: string }[] = [
  { id: 'value', name: 'Best value', text: 'Most gain for each minute you wait: its gain over the minutes until it can be paid, plus a climb.' },
  { id: 'soon', name: 'Soonest', text: 'What you can have first: the shortest wait first.' },
  { id: 'big', name: 'Biggest', text: 'The largest gain first, however long it takes.' },
];

const SHORT: Record<string, string> = { health: 'H', armor: 'A', power: 'P', speed: 'S', wisdom: 'W', luck: 'L' };
/** The stats a build shows: the four that fight, and wisdom or luck when it holds some. */
const shownIds = (...builds: Points[]) => POINT_IDS.filter((s) => (STAT_IDS as string[]).includes(s) || builds.some((p) => p[s] > 0));
const splitText = (p: Points) => shownIds(p).map((s) => `${SHORT[s]}${p[s]}`).join(' ');
/**
 * A point spread as the moves from yours, in words: "Health → Power ×2", "Armor → Power + Speed" (playtest round 3:
 * "H3 A0 P6 S7" read as a code).
 */
const movesText = (p: Points, from: Points | null) => {
  if (!from) return splitText(p);
  const ids = shownIds(p, from);
  const name = (s: string) => `${s[0].toUpperCase()}${s.slice(1)}`;
  const down = ids.filter((s) => p[s] < from[s]);
  const up = ids.filter((s) => p[s] > from[s]);
  if (!down.length || !up.length) return splitText(p);
  const moved = up.reduce((n, s) => n + p[s] - from[s], 0);
  return `${down.map(name).join('+')} → ${up.map(name).join('+')}${down.length === 1 && up.length === 1 && moved > 1 ? ` ×${moved}` : ''}`;
};
const mean = (t: Tally) => t.depth[0] / t.climbs;
const fmtNum = (n: number) => n.toLocaleString('en');
const shortNum = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}k` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : `${Math.round(n)}`);

/** Depth in rooms as a floor and how far through it, like F8.4. */
function floorText(towerId: string, depth: number): string {
  const floors = TOWERS[towerId].floors;
  const rooms = floors.reduce((n, f) => n + f.rooms.length, 0);
  // Past the top the figure is the health a clear keeps, not a share of climbs (round 4: "Clear 35%" beside "Clears 80%").
  if (depth >= rooms) return `Cleared · ${Math.round((depth - rooms) * 100)}% health`;
  const at = placeAt(towerId, depth);
  let before = 0;
  for (let f = 0; f < at.floor - 1; f++) before += floors[f].rooms.length;
  const through = (depth - before) / floors[at.floor - 1].rooms.length;
  return `F${(at.floor + Math.min(0.9, through)).toFixed(1)}`;
}

/** A figure for the goal, in words: where the climb ends, or experience or gold a minute. */
function goalText(goal: Goal, towerId: string, value: number): string {
  if (goal === 'xp') return `${shortNum(value)} XP/min`;
  if (goal === 'gold') return `${shortNum(value)} gold/min`;
  // An attempt on the final boss is one room: its depth is the share of the boss's health taken.
  if (goal === 'boss' && towerId === SUMMIT.id) return value >= 1 ? 'Beaten' : `${value > 0 && value < 0.01 ? '<1' : Math.round(Math.max(0, value) * 100)}% of its health`;
  return floorText(towerId, value);
}

/** A gain as a share of a figure: +25%, or <1% for a sliver. */
function pctText(gain: number, of: number): string {
  const p = (100 * gain) / Math.max(1e-9, of);
  const whole = Math.round(Math.abs(p));
  return `${p < 0 ? '−' : '+'}${whole < 1 ? '<1' : whole}%`;
}

/** What a gain is more of, for each goal. */
const MORE: Record<Goal, string> = { depth: 'deeper', xp: 'more XP', gold: 'more gold', boss: 'of its health' };

/** How sure a tally's figure is: about 95% of the time the true one is within this much. */
function goalSpread(t: Tally, goal: Goal): number {
  if (inDepth(goal)) return t.climbs < 2 ? (goal === 'boss' ? 0.5 : 3) : 1.96 * Math.sqrt(Math.max(0.0001, t.depth[1] / t.climbs - mean(t) ** 2) / t.climbs);
  if (t.climbs < 2) return goalScore(t, goal) * 0.5;
  const sums = goal === 'xp' ? t.xp : t.gold;
  const m = sums[0] / t.climbs;
  const sd = Math.sqrt(Math.max(0, sums[1] / t.climbs - m * m));
  return (1.96 * sd) / Math.sqrt(t.climbs) / (t.elapsed / t.climbs / 60);
}

/** The tally that counts for a build: the deciding climbs once there are any. */
const tallyOf = (t: Tried, final: boolean) => (final && t.fresh ? t.fresh : t.tally);

/** An upgrade's icon: the piece for gear, the skill's own, a star for a level, a flame for a tier. */
function upIcon(up: Upgrade, c: Character): string {
  switch (up.kind) {
    case 'level':
      return 'crown';
    case 'rank': {
      const line = GEAR_LINES[c.classId].find((l) => l.id === up.line);
      return CLASSES[c.classId].pieces[line?.piece ?? 'weapon'].icon;
    }
    case 'ranks':
      return CLASSES[c.classId].pieces[up.piece].icon;
    case 'tier':
      return 'flame';
    case 'skill':
    case 'alter':
      return up.skill;
    case 'perk':
      return PERK_ICON[up.perk];
  }
}

/**
 * An upgrade's name as the list says it: "Edge 7", "Train → Cleave 4", "Train ×2 → Rend",
 * and a level with the stat for its point, "Level 9 → Wisdom" (every stat luck cannot tell
 * from it too, `alike`: "Level 15 → Power / Speed", or "any stat").
 */
function upText(up: Upgrade, c: Character, alike: PointId[] = []): string {
  const { name, trains } = upgradeName(up, c);
  const named = up.kind === 'level' && up.point ? `${name} → ${pointsText([up.point, ...alike])}` : name;
  return trains === 0 ? named : trains === 1 ? `Train → ${named}` : `Train ×${trains} → ${named}`;
}

/**
 * A row's name in two parts (R2 ux T4: "Train ×3 → Quickened Ink (Meteor V…" was cut): the upgrade itself, and a
 * small second line with the skill an alteration changes and the training it takes first.
 */
function nameParts(name: string, trains: number, extra?: string): { main: string; sub: string } {
  const m = /^(.*) \(([^)]+)\)$/.exec(name);
  const sub = [m ? `alters ${m[2]}` : '', trains === 0 ? '' : trains === 1 ? 'train once first' : `train ×${trains} first`, extra ?? ''].filter(Boolean).join(' · ');
  return { main: m ? m[1] : name, sub };
}

/** Two second lines in one, either may be empty. */
const joinSub = (a?: string, b?: string): { sub?: string } => ({ sub: [a, b].filter(Boolean).join(' · ') || undefined });

/** An upgrade's name in two parts, as the answer's rows show it. */
function upParts(up: Upgrade, c: Character, alike: PointId[] = []): { main: string; sub: string } {
  const { name, trains } = upgradeName(up, c);
  // Every stat alike read as "points don't matter" (round 4, Pia and Max): it says the point may go anywhere.
  const all = up.kind === 'level' && up.point && STAT_IDS.every((st) => [up.point, ...alike].includes(st));
  const point = up.kind === 'level' && up.point ? (all ? 'the point: anywhere (all alike)' : `point → ${pointsText([up.point, ...alike])}`) : undefined;
  return nameParts(name, trains, point);
}

/** Stats for a level's point, in words: one, a few, or any (all four alike). */
function pointsText(ids: PointId[]): string {
  if (STAT_IDS.every((s) => ids.includes(s))) return 'any stat';
  return ids.map((p) => STAT_INFO[p].name).join(' / ');
}

/** A guess of a meditation's length, rounded up, as a span over a minute: "≈ 6-8 min" (a single figure read as a promise). */
const aboutTime = (secs: number) => {
  if (secs < 50) return `${Math.ceil(secs / 5) * 5} s`;
  const lo = Math.ceil(secs / 60);
  const hi = Math.ceil((secs * 1.35) / 60);
  return hi > lo ? `${lo}-${hi} min` : `${lo} min`;
};

/** Minutes as the list says them. */
const waitText = (min: number) => (min <= 0 ? 'now' : min < 90 ? `${Math.max(1, Math.round(min))} min` : `${Math.round(min / 60)} h`);

/** The four stat colours in a square: the icon for points. */
function PointsIcon({ size }: { size: number }) {
  const h = size / 2;
  return (
    <span class="med-pts-icon" style={css({ width: size, height: size })} aria-hidden="true">
      {(['health', 'armor', 'power', 'speed'] as const).map((s) => (
        <i key={s} style={css({ width: h, height: h, background: STAT_INFO[s].color })} />
      ))}
    </span>
  );
}

/** A "?" that explains what is beside it. */
function Ask({ title, text }: { title: string; text: string }) {
  return (
    // Its job is its tip, so a press opens it: a tap on a button is otherwise left to the button (round 5: Pia's "?" did nothing).
    <button type="button" class="med-q" aria-label={title} {...tipProps(title, text)} onClick={(e) => showTip(e.currentTarget, { kind: 'text', title, body: text })}>
      ?
    </button>
  );
}

/** Held upright, how far down the answer starts: the scene shows as a band across the top. */
const PORTRAIT_BAND = 150;

/** The canvas the scene is painted on: the art's own size, scaled up to cover the stage. */
function SceneCanvas({ classId, deep, moon }: { classId: ClassId; deep: boolean; moon: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const deepRef = useRef(deep);
  useEffect(() => {
    deepRef.current = deep;
  }, [deep]);
  useEffect(() => {
    preloadMeditation(classId);
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const t0 = performance.now();
    return addPainter((now) => paintMeditation(ctx, classId, (now - t0) / 1000, deepRef.current, moon));
  }, [classId, moon]);
  const { width, height, portrait } = ui.layout;
  // Wide, the scene covers the screen in whole steps; held upright, it is a band across the top (PORTRAIT_BAND).
  const s = portrait ? width / ART_W : Math.max(Math.ceil(width / ART_W), Math.ceil(height / ART_H));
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
        top: portrait ? 0 : height - ART_H * s,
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
  current: { key: string; why: Why; where?: string; at: number } | null;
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
  return Math.min(n, Math.floor(whole * Math.min(1, elapsed / SHOW_SECONDS)));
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
        // Stay on a build for a moment before moving to the next, unless far behind or woken (the answer is wanted now).
        if (!p.current || e.key !== p.current.key) {
          if (p.current && !m.hurried && now - p.current.at < 650 && target - p.upTo < 40) {
            p.upTo--;
            p.climbs -= e.tally.climbs;
            undoClimbs(p.builds, e);
            break;
          }
          if (p.current) {
            const best = bestSoFar(p.builds, m.config.goal, false, !!p.current.where);
            // For the final boss the towers are only looked at for what they bring: none is better.
            if (m.config.goal === 'boss' && p.current.where) p.verdict = null;
            else p.verdict = best && best.key === p.current.key ? { text: 'Best so far', good: true, at: now } : { text: 'Not better', good: false, at: now };
          }
          p.current = { key: e.key, why: e.why, where: e.where, at: now };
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
      // All of it shown: the answer stands still, and is redrawn when something in it changes.
      if ((m.result || m.failed) && p.upTo >= m.log.length && !p.queue.length && !p.ghosts.length) clearInterval(timer);
    };
    const timer = setInterval(tick, 60);
    return () => clearInterval(timer);
  }, [m, p]);
  return p;
}

/** Take a batch back out (the presenter looked ahead one batch too far). */
function undoClimbs(builds: Map<string, Tried>, e: Logged) {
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
  useEscape();
  const u = ui.meditation!;
  const c = hero(game);
  const look = LOOK[c.classId];
  const m = meditation;
  const shown = usePresenter(u.screen === 'run' || u.screen === 'done' ? m : null);
  // The answer shows once the screen has caught up with the search.
  const caughtUp = !!m?.result && shown.upTo >= m.log.length;
  // A path or tree being weighed from the answer has a screen of its own.
  // The answer's own path is weighed while the search is still being shown; the screen waits for it only once it has caught up.
  const plan = planning && !planning.done && (u.screen === 'run' || (u.screen === 'done' && caughtUp)) ? planning : null;
  const failed = !plan && !!m?.failed && (u.screen === 'run' || u.screen === 'done');
  const running = !plan && !!m && !failed && (u.screen === 'run' || (u.screen === 'done' && !caughtUp));
  const done = !!m && u.screen === 'done' && caughtUp && !failed && !plan;
  // What the player waited for it is what the next estimate is made from (round 4: "≈ 20 s" was a constant).
  if (done) noteShown(m);
  const k = u.screen === 'kept' ? keptHere() : null;
  const vars = css({ '--acc': look.accent, '--acc-soft': look.soft, '--acc-hi': look.hi, '--acc-lo': look.lo });
  return (
    <div class="meditation" style={vars} role="dialog" aria-label={`${c.name} meditates`}>
      <SceneCanvas classId={c.classId} moon={bloodMoon(game)} deep={running || done || failed || !!k || !!plan} />
      {(u.screen === 'config' || (u.screen === 'kept' && !k)) && <Start />}
      {running && <Vision m={m!} p={shown} />}
      {plan && <Weighing p={plan} />}
      {done && <AnswerView answer={m!.result!} goal={m!.config.goal} kept={null} />}
      {k && <AnswerView answer={k.answer} goal={k.config.goal} kept={k} />}
      {failed && <StateView icon={<span class="med-x">✕</span>} big="Cannot imagine here" small={m!.failed!} buttons={<RiseButton />} />}
    </div>
  );
}

/** Escape leaves meditation as the close button does (`leaveMeditation`); listened for from the moment the screen is up. */
function useEscape() {
  useLayoutEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && ui.meditation && !ui.settingsOpen && !ui.notice) leaveMeditation();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}

function NameBlock() {
  const c = hero(game);
  return (
    <div class="med-name">
      <span class="med-who">{c.name}</span>
      <span class="med-dim">
        {CLASSES[c.classId].name} · level {c.level}
      </span>
    </div>
  );
}

/** Getting up, back to the gate: a button that looks like one, beside Again or Meditate. */
const RiseButton = () => (
  <button type="button" class="med-rise" onClick={riseFromMeditation} {...tipProps('Rise', 'Get up and go back to the gate. The answer is kept for the next time you meditate. (Esc)')}>
    Rise
  </button>
);

/**
 * Getting up while the eyes are closed, without waiting for the answer (the owner, 2026-12-19: there should be a way
 * to back out without meditating). Beside Wake, which shows what was found; Escape does the same.
 */
const StopButton = ({ tip }: { tip: string }) => (
  <button type="button" class="med-chip" data-track="med-stop" onClick={riseFromMeditation} {...tipProps('Rise', `${tip} (Esc)`)}>
    Rise
  </button>
);

/** The start: one choice, what for. A tap on a goal closes the eyes; the climber is taken as they are and everything is weighed. */
function Start() {
  const u = ui.meditation!;
  const problem = meditationProblem(game);
  const k = keptHere();
  const newest = meditationTowers(game, 'depth')[0] ?? game.run!.towerId;
  return (
    <>
      <div class="med-haze" />
      <NameBlock />
      <div class="med-choices" role="group" aria-label="What to meditate on">
        <div class="med-head">
          <span class="med-title">Meditate</span>
          <button type="button" class="med-close" aria-label={closesToAnswer() ? 'Back to the answer' : 'Rise'} onClick={() => showMeditationChoices(false)} {...tipProps(closesToAnswer() ? 'Back to the answer' : 'Rise', closesToAnswer() ? 'Back to the answer this meditation found. (Esc)' : 'Get up and go back to the gate. (Esc)')}>
            ✕
          </button>
        </div>
        <span class="med-label">What for?</span>
        {/* The boss as a goal only until this climber has beaten it: after, it could only answer "Beaten" (playtest Blood Moon round 2). */}
        {[...GOAL_WORDS, ...(finalOpen(game) && !moonRisen(hero(game)) ? [BOSS_GOAL] : [])].map((g) => (
          <button type="button" key={g.id} class={`med-goal ${u.goal === g.id ? 'last' : ''}`} disabled={!!problem} onClick={() => beginMeditation(g.id)} {...tipProps(g.name, `${g.text} Your climber as they are, with everything weighed: the points, levels, gear, tiers and skills. Free; the next climb waits.`)}>
            <Sprite name={g.icon} size={40} />
            <b>{g.name}</b>
            <small>{g.line(newest)}</small>
            <span class="go">›</span>
          </button>
        ))}
        {problem ? (
          <p class="med-dim center">{problem}</p>
        ) : (
          <div class="med-head">
            <span class="med-dim" tabIndex={0} {...tipProps('How long', 'A guess, from how long the last meditation took here and how much there is to weigh. "Wake ▸ best so far" stops it at any time and keeps the best found.')}>
              ≈ {aboutTime(meditationSeconds(u.goal ?? 'depth'))} · free
            </span>
            {k && (
              <button type="button" class="med-chip" onClick={() => showMeditationChoices(false)}>
                Last answer · {minutesAgo(k.at)} ›
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}

function Chip({ on, icon, onClick, tip, children }: { on: boolean; icon?: ComponentChildren; onClick: () => void; tip?: [string, string]; children: ComponentChildren }) {
  return (
    <button type="button" class={`med-chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={onClick} {...(tip ? tipProps(tip[0], tip[1]) : {})}>
      {icon}
      {children}
    </button>
  );
}

/** The stages of a meditation: which climbs belong to each, as (why, whether an upgrade is imagined, whether it is a tower being looked at). */
function stageList(m: Meditation): { name: string; text: string; has: (kind: Why['kind'], up: boolean, where: boolean) => boolean }[] {
  const where = { name: m.config.goal === 'boss' ? 'Hunts' : 'Where', text: m.config.goal === 'boss' ? 'First: your climber as they are, on a climb and on a hunt in every tower, to see what each brings: an attempt pays nothing, so this is what every wait is counted from.' : 'First: your climber as they are, in every tower unlocked, to find where the goal is met best.', has: (_k: Why['kind'], _u: boolean, w: boolean) => w };
  const yours = { name: 'Your build', text: 'Where your climber’s climbs end as they are.', has: (k: Why['kind'], _u: boolean, w: boolean) => !w && k === 'start' };
  const sure = { name: 'Checking', text: 'The best and yours again, on fresh climbs, so luck cannot fool it.', has: (k: Why['kind']) => k === 'final' };
  const first = m.where.length ? [where, yours] : [yours];
  if (m.ups) {
    const out = [
      ...first,
      { name: 'Each upgrade', text: 'Every upgrade imagined bought, on the same dice as yours, twenty climbs each.', has: (k: Why['kind'], up: boolean) => up && k === 'scan' },
      { name: 'Narrowing', text: 'More climbs for every upgrade luck has not yet decided (better than you, or surely small), and for the best: a few climbs can be lucky.', has: (k: Why['kind'], up: boolean) => up && k === 'close' },
    ];
    if (m.budget > 0) out.push({ name: 'Points', text: 'Where your stat points go: very different splits, then moving points a few at a time.', has: (k: Why['kind'], up: boolean, w: boolean) => !w && !up && k !== 'start' && k !== 'final' });
    return [...out, sure];
  }
  return [
    ...first,
    { name: 'Around', text: 'A spread of very different splits of your points.', has: (k: Why['kind']) => k === 'scan' },
    { name: 'Narrowing', text: 'More climbs for the splits that looked best: a few climbs can be lucky.', has: (k: Why['kind']) => k === 'close' },
    { name: 'Fine-tune', text: 'Moving points from the best, a few at a time, then one.', has: (k: Why['kind']) => k === 'move' },
    sure,
  ];
}

/** What the thought over the head says for a build of points (no upgrade). */
function pointsQuestion(why: Why): string {
  switch (why.kind) {
    case 'start':
      return 'Yours';
    case 'scan':
      return 'Another split?';
    case 'close':
      return 'Closer look';
    case 'move':
      return `${STAT_INFO[why.from].name} → ${STAT_INFO[why.to].name}?`;
    case 'final':
      return 'Make sure';
  }
}

function Vision({ m, p }: { m: Meditation; p: Shown }) {
  const c = hero(game);
  const look = LOOK[c.classId];
  const shown = p.current;
  const verdict = p.verdict;
  const builds = p.builds;
  const cur = shown ? (builds.get(shown.key) ?? null) : null;
  // While it looks for where, the vision is the tower being looked at.
  const looking = !!cur?.where;
  const towerId = cur?.where ?? m.towerId ?? m.where[0] ?? game.run!.towerId;
  const tower = TOWERS[towerId];
  const now = performance.now();
  const final = [...builds.values()].some((t) => t.fresh && !t.where);
  // For the final boss the towers are looked at for what they bring, so there they are set side by side by their gold a minute.
  const goal: Goal = m.config.goal === 'boss' && looking ? 'gold' : m.config.goal;
  const best = bestSoFar(builds, goal, false, looking);
  const start = looking ? null : (builds.get(m.startKey) ?? null);
  const curT = cur ? tallyOf(cur, final) : null;
  const topT = best ? tallyOf(best, final) : null;
  const startT = start ? tallyOf(start, final) : null;
  const { width, height, portrait, side } = ui.layout;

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
  const curColor = '#c2bedb';

  // Everything weighed, best first, with yours always on the list.
  const pool = [...builds.values()].filter((t) => !!t.where === looking && tallyOf(t, final));
  const score = (t: Tried) => goalScore(tallyOf(t, final)!, goal);
  const ranked = pool.sort((a, b) => score(b) - score(a));
  // Held upright, the list stands under the scene's band, with as many rows as stand clear of the stages at the foot.
  const listTop = portrait && !side ? Math.round((ART_H * width) / ART_W) + 14 : undefined;
  const most = listTop === undefined ? 8 : Math.max(3, Math.min(8, Math.floor((height - listTop - 192) / 42)));
  let board = ranked.slice(0, most);
  if (start && !board.includes(start)) board = [...board.slice(0, most - 1), start];
  const means = board.map(score);
  const lowest = Math.min(...means, Infinity);
  const highest = Math.max(...means, 0);
  const rooms = goal === 'depth';
  const lo = rooms ? Math.max(0, Math.floor(lowest - 1)) : Math.max(0, lowest - (highest - lowest) * 0.25 - highest * 0.02);
  const hi = rooms ? Math.max(lo + 2, Math.ceil(highest + 1)) : Math.max(lo + 1, highest + (highest - lowest) * 0.25 + highest * 0.02);
  /** Where a figure stands on its row's bar, in per cent of it (the bar is narrower on a phone on its side). */
  const xOf = (d: number) => ((Math.max(lo, Math.min(hi, d)) - lo) / (hi - lo)) * 100;

  const stages = stageList(m);
  const stageAt = Math.max(
    0,
    stages.findIndex((s) => s.has(shown?.why.kind ?? 'start', !!cur?.up, looking)),
  );
  const elapsed = (now - m.startedAt) / 1000;
  const showing = m.log.length ? (p.upTo / m.log.length) * (m.result ? 1 : m.progress) : 0;
  const pace = SHOW_SECONDS;
  const searchLeft = m.result ? 0 : m.progress > 0.04 ? (elapsed * (1 - m.progress)) / m.progress : null;
  const left = searchLeft === null ? null : Math.max(searchLeft, pace - elapsed);
  const leftText = left === null ? '…' : left < 50 ? `≈ ${Math.max(5, Math.round(left / 5) * 5)} s` : `≈ ${Math.round(left / 60)} min`;
  // A level names its point's place, or one level read as listed four times (round 4, Nora and Ada).
  const label = (t: Tried) => (t.where ? `${TOWERS[t.where].name.replace(/^The /, '')}${t.hunt ? ', hunt' : ''}` : t.up ? `${upParts(t.up, c).main}${t.up.kind === 'level' && t.up.point ? ` → ${STAT_INFO[t.up.point].name}` : ''}` : t.key === m.startKey ? 'Yours' : movesText(t.points, start?.points ?? null));
  const icon = (t: Tried, size: number) => (t.where ? <Sprite name="pennant" size={size} /> : t.up ? <Sprite name={upIcon(t.up, c)} size={size} /> : <PointsIcon size={size} />);

  return (
    <>
      <div class="med-veil" />
      {/* Left: the climb, imagined */}
      <div class="med-left" style={css({ height: towerBottom + 40 })}>
        <span class="med-head-small">
          The climb, imagined <Ask title="The climb, imagined" text="Each ghost is one imagined climb of the build being tried, rising to where it would end. The bars count where its climbs ended, floor by floor, against the best so far." />
        </span>
        <i class="med-wall" style={css({ left: 104, top: 112, height: rowH * floors.length })} />
        <i class="med-wall" style={css({ left: 176, top: 112, height: rowH * floors.length })} />
        {floors.map((f, i) => {
          const max = Math.max(1, curT?.climbs ?? 0);
          const maxB = Math.max(1, topT?.climbs ?? 0);
          const cw = Math.min(150, Math.round((curF[i] / max) * 340));
          const bw = Math.min(150, Math.round((topF[i] / maxB) * 340));
          return (
            <div key={i} class="med-floor" style={css({ top: towerBottom - (i + 1) * rowH, height: rowH })}>
              <span class={curF[i] || topF[i] ? 'lit' : ''} {...tipProps(`Floor ${i + 1}`, f.rooms[f.rooms.length - 1].name)}>
                F{i + 1} {f.rooms[f.rooms.length - 1].name}
              </span>
              <i class="bar cur" style={css({ width: cw, background: curColor, top: rowH / 2 - 9 })} />
              <i class="bar top" style={css({ width: bw, top: rowH / 2 + 4 })} />
              {curF[i] > 0 && <em style={css({ left: 176 + Math.max(cw, bw), top: rowH / 2 - 10 })}>{curF[i]}</em>}
            </div>
          );
        })}
        {curT && <i class="med-line" style={css({ top: Math.round(yOfDepth(mean(curT))), background: curColor })} />}
        {topT && <i class="med-line top" style={css({ top: Math.round(yOfDepth(mean(topT))) })} />}
        {p.ghosts.map((g) => (
          <img
            key={g.id}
            src={actorSheetUrl(look.ghost)}
            alt=""
            class="med-ghost"
            style={css({ left: 108 + (g.id % 5) * 8, top: towerBottom - 34, '--rise': `${Math.round(towerBottom - yOfDepth(g.depth))}px` })}
          />
        ))}
        <div class="med-legend">
          <span>
            <i style={css({ background: curColor })} />
            This
          </span>
          <span>
            <i class="top" />
            Best
          </span>
        </div>
      </div>

      {/* Above the head: what is being tried */}
      <div class="med-thought">
        {cur?.where ? (
          <div class="med-big">
            <Sprite name="pennant" size={36} />
            <span>{TOWERS[cur.where].name}?</span>
          </div>
        ) : cur?.up ? (
          <div class="med-big">
            <Sprite name={upIcon(cur.up, c)} size={36} />
            <span>{upText(cur.up, c)}?</span>
          </div>
        ) : (
          <>
            <p class="med-question">{shown ? pointsQuestion(shown.why) : '…'}</p>
            {cur && <BuildGlyphs points={cur.points} against={shown?.why.kind === 'move' && best && !best.up ? best.points : null} />}
          </>
        )}
        <div class="med-pips">{curT && Array.from({ length: Math.min(40, curT.climbs) }, (_, i) => <i key={i} />)}</div>
        <div class="med-fromto">
          {startT && curT && cur !== start ? (
            <span class={goalScore(curT, goal) >= goalScore(startT, goal) ? 'to' : 'from'}>
              {pctText(goalScore(curT, goal) - goalScore(startT, goal), goalScore(startT, goal))}
            </span>
          ) : looking && curT ? (
            <span class="from">{goalText(goal, towerId, goalScore(curT, goal))}</span>
          ) : (
            curT && <span class="from">the measure</span>
          )}
          {verdict && now - verdict.at < 900 && (
            <span key={verdict.at} class={`med-tag ${verdict.good ? '' : 'dim'}`}>
              {verdict.good ? 'Best' : 'Not the best'}
            </span>
          )}
        </div>
      </div>

      {/* Right: everything weighed */}
      <div class="med-right" style={listTop === undefined ? undefined : css({ top: listTop })}>
        <div class="med-head">
          <span class="med-head-small">
            Weighed <Ask title="Weighed" text="Everything weighed so far, best first. The glow is how sure: more climbs, a tighter glow. Blue is yours, and every other figure is how much better or worse than yours." />
          </span>
          <span class="med-dim">
            {builds.size} · {fmtNum(p.climbs)} climbs
          </span>
        </div>
        {board.map((t) => {
          const tl = tallyOf(t, final)!;
          const d = goalScore(tl, goal);
          const w = goalSpread(tl, goal);
          const isStart = !looking && t.key === m.startKey;
          const isBest = best?.key === t.key;
          const color = isStart ? '#6c9bf0' : isBest ? look.accent : '#9a94c4';
          return (
            <div key={t.key} class={`med-wrow ${looking ? 'where' : ''} ${isBest || isStart ? 'lit' : ''} ${shown?.key === t.key ? 'cur' : ''}`}>
              {icon(t, 20)}
              <span class="label" style={css({ color: isStart ? '#84abf2' : isBest ? look.hi : '#c2bedb' })} {...(t.up || t.where || isStart ? {} : tipProps(label(t), `The points as they would stand: ${splitText(t.points)} (health, armor, power, speed).`))}>
                {label(t)}
              </span>
              <span class="med-bar">
                <i class="axis" />
                <i class="halo" style={css({ left: `${xOf(d - w)}%`, width: `${xOf(d + w) - xOf(d - w)}%`, minWidth: 4, background: color, boxShadow: `0 0 12px ${color}` })} />
                <i class="mark" style={css({ left: `calc(${xOf(d)}% - 2px)`, background: color, boxShadow: `0 0 10px ${color}` })} />
              </span>
              <b style={css({ color })}>{looking || !startT ? goalText(goal, towerId, d) : isStart ? 'yours' : pctText(d - goalScore(startT, goal), goalScore(startT, goal))}</b>
            </div>
          );
        })}
      </div>

      {/* Bottom: the stages */}
      <div class="med-stages">
        <div class="med-stage-row">
          {stages.map((s, i) => (
            <span key={s.name} class={i < stageAt ? 'past' : i === stageAt ? 'now' : ''} {...tipProps(s.name, s.text)}>
              {s.name}
            </span>
          ))}
        </div>
        <i class="med-progress">
          <i style={css({ transform: `scaleX(${showing})` })} />
        </i>
        <div class="med-stage-row words">
          <span class="med-dim">{leftText}</span>
          <button type="button" class="med-chip" onClick={wakeMeditation} {...tipProps('Wake', 'Stop now and keep the best found so far, judged on the climbs played.')}>
            Wake ▸ best so far
          </button>
          <StopButton tip="Stop and get up, back to the gate, without waiting for the answer; the next climb sets off." />
        </div>
      </div>
    </>
  );
}

/** A build as stat glyphs (the four that fight, and wisdom or luck when either build holds some), each with how far it moved from `against`. */
function BuildGlyphs({ points, against }: { points: Points; against: Points | null }) {
  return (
    <div class="med-glyphs">
      <div>
        {shownIds(points, ...(against ? [against] : [])).map((s) => {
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
    </div>
  );
}

/** A short message where the answer goes, with what can be done. */
function StateView({ icon, big, small, buttons }: { icon: ComponentChildren; big: string; small: string; buttons: ComponentChildren }) {
  return (
    <>
      <div class="med-veil deep" />
      <div class="med-state">
        {icon}
        <span class="big">{big}</span>
        <span class="med-dim">{small}</span>
        <div class="med-buttons">{buttons}</div>
      </div>
    </>
  );
}

/** How the points moved, in words: "Health −2 · Power +2". */
function pointsMoved(to: Points, from: Points): string {
  return POINT_IDS.filter((s) => to[s] !== from[s])
    .map((s) => `${STAT_INFO[s].name} ${to[s] > from[s] ? '+' : '−'}${Math.abs(to[s] - from[s])}`)
    .join(' · ');
}

const minutesAgo = (at: number) => {
  const m = Math.round((Date.now() - at) / 60000);
  return m < 1 ? 'just now' : m < 90 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
};

/** Which kind of row an upgrade is, as the list narrows. */
const kindOf = (up: Upgrade): WeighKind => weighKindOf(up);

/** One row of the answer: a point move or an upgrade, with what it does, when it can be had and what that is worth. */
interface ListRow {
  key: string;
  kind: WeighKind;
  /** The upgrade; none for the point move. */
  up?: Upgrade;
  icon: ComponentChildren;
  name: string;
  sub?: string;
  /** The goal's figure with it, and the gain on the climber now (rooms, or XP or gold a minute). */
  figure: number;
  gain: number;
  error: number;
  /** Minutes until it can be had; null when a climb here never brings it (`need` says what it needs). */
  wait: number | null;
  need?: string;
  worth: number;
  /** Better than the climber now beyond luck. */
  better: boolean;
  /** Luck could not tell, on every climb a row gets, whether it gains `SMALL` or more. */
  unsure: boolean;
  /** Climbs it was judged on. */
  climbs?: number;
  bought: boolean;
  act: string;
  use: () => void;
}

const SORTS: Record<MeditationSort, (a: ListRow, b: ListRow) => number> = {
  value: (a, b) => b.worth - a.worth,
  soon: (a, b) => (a.wait ?? Infinity) - (b.wait ?? Infinity) || b.gain - a.gain,
  big: (a, b) => b.gain - a.gain,
};

/** A row luck says is worse than the climber now: its figure shows in red. */
const surelyWorse = (r: ListRow) => !r.better && !r.unsure && r.gain + SURE * r.error < 0;

/**
 * The rows' order: what can be had before what cannot, the surely worse after every row that is not (playtest
 * Blood Moon round 3: binds at −10% stood 2nd and 3rd under Best value, above rows that might gain), the surely
 * better before the rest, then the sort chosen. A bought row stays where it stood (the owner's pick, 2026-12-16:
 * the answer is bought from, and nothing may jump under the finger).
 */
const sortRows = (rows: ListRow[], sort: MeditationSort) =>
  [...rows].sort((a, b) => Number(a.wait === null) - Number(b.wait === null) || Number(surelyWorse(a)) - Number(surelyWorse(b)) || Number(b.better) - Number(a.better) || Number(a.unsure) - Number(b.unsure) || SORTS[sort](a, b));

/** Whether a row and a step of the path are the same thing to buy (a level is a level, wherever its point goes). */
const sameStep = (a: Upgrade, b: Upgrade) => (a.kind === 'level' ? b.kind === 'level' : upgradeKey(a) === upgradeKey(b));

/** A bundle of ranks some of which were bought another way since it was weighed: what it names is no longer what a press would buy. */
const overtaken = (up: Upgrade, then: Character, now: Character) => up.kind === 'ranks' && Object.keys(up.lines).some((id) => (now.ranks[id] ?? 0) !== (then.ranks[id] ?? 0));

/** A price in the answer's words, each part marked when the climber is short of it: "126k XP · 32k gold · 120 Grave Linen". */
function Price({ cost }: { cost: Cost }) {
  const short = shortOf(cost, holdings(game.save));
  const parts: [string, boolean][] = [
    ...(cost.xp > 0 ? [[`${shortNum(cost.xp)} XP`, short.xp > 0] as [string, boolean]] : []),
    ...(cost.gold > 0 ? [[`${shortNum(cost.gold)} gold`, short.gold > 0] as [string, boolean]] : []),
    ...cost.mats.map((m): [string, boolean] => [`${fmtNum(m.n)} ${MAT_NAME[m.mat]}`, short.mats.some((s) => s.mat === m.mat)]),
    ...(cost.trophies ?? []).map(([type, n]): [string, boolean] => [`${n} ${TROPHIES[type]}`, short.trophies.some(([t]) => t === type)]),
  ];
  if (!parts.length) return null;
  return (
    <span class="med-price">
      {parts.map(([text, lacks], i) => (
        <Fragment key={i}>
          {i > 0 && ' · '}
          <span class={lacks ? 'short' : ''}>{text}</span>
        </Fragment>
      ))}
    </span>
  );
}

/** What an armed alteration says under its row before the second press: what it does, what it takes, and that it is for good. */
function Armed({ up, cost }: { up: Upgrade; cost: Cost }) {
  if (up.kind !== 'alter') return null;
  const c = hero(game);
  const points = SKILLS[up.skill]?.cost ?? 0;
  return (
    <div class="med-arm">
      {skillText(c, up.skill)} It takes {points} {CLASSES[c.classId].skillWord} point{points === 1 ? '' : 's'}
      {cost.trains > 0 ? `, so ${cost.trains === 1 ? 'a training is' : `${cost.trains} trainings are`} bought with it` : ''}. It cannot be undone: press again to learn it.
    </div>
  );
}

/** A row that is pressed anywhere to be shown, with a button of its own inside it (Buy): a div, since a button cannot hold a button. */
const rowProps = (press: (() => void) | undefined) =>
  press
    ? {
        role: 'button' as const,
        tabIndex: 0,
        onClick: press,
        onKeyDown: (e: KeyboardEvent) => {
          if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            press();
          }
        },
      }
    : {};

/** The Buy on a row: buys what the row names on a press (`buyFromMeditation`); an alteration's first press arms it. */
function BuyButton({ up, armKey }: { up: Upgrade; armKey: string }) {
  const armed = ui.meditation?.armed === armKey;
  const verb = up.kind === 'alter' ? 'Learn' : 'Buy';
  return (
    <button
      type="button"
      class={`med-act buy ${armed ? 'arm' : ''}`}
      data-track={`med-buy-${up.kind}`}
      onClick={(e) => {
        e.stopPropagation();
        buyFromMeditation(up, armKey);
      }}
    >
      {armed ? `${verb}?` : verb}
    </button>
  );
}

/**
 * The answer: the tower it was weighed in (and every tower compared, for experience or gold), then the path, the
 * few things surely worth buying in the order to buy them, each step weighed with the ones before it bought and
 * paid, and under it everything else, each row weighed on its own against the climber now, sorted and narrowed on
 * the spot. It is bought from here (the owner's pick, 2026-12-16): a row or step the climber can pay for has Buy,
 * and one button buys every step of the path that is ready. A press on the rest of a row shows it in the Upgrades
 * window. Nothing is bought without a press. After a buy, prices and waits are worked out again and the gains of the
 * rows weighed alone are marked as from before ("~"); the path's stay true while it is bought in order. The tree is
 * the other view.
 */
function AnswerView({ answer, goal, kept }: { answer: Answer; goal: Goal; kept: Kept | null }) {
  const c = hero(game);
  const u = ui.meditation!;
  const { width, height } = ui.layout;
  // The answer on screen is always the kept one: fresh from the meditation, or opened again later (`kept`).
  const k = keptHere();
  const named = k ? k.then : c;
  const since = k ? sinceKept(k) : null;
  const stale = !!since && (since.bought.length > 0 || since.points);
  const towerId = answer.towerId;
  const [s0] = goalFigure(answer.start, goal);
  const have = holdings(game.save);

  const rows: ListRow[] = [];
  const pts = answer.points;
  if (pts && pts.better && POINT_IDS.some((s) => pts.points[s] !== named.points[s])) {
    const [, te] = goalFigure(pts.best, goal);
    const gain = goalFigure(pts.best, goal)[0] - goalFigure(pts.start, goal)[0];
    rows.push({ key: 'points', kind: 'points', icon: <PointsIcon size={26} />, name: 'Move points', sub: pointsMoved(pts.points, named.points), figure: s0 + gain, gain, error: te, wait: 0, worth: gain / answer.climbMinutes, better: true, unsure: false, bought: !!since?.points, act: 'Use', use: placeMeditationPoints });
  }
  const pointsDropped = !!pts && !rows.some((r) => r.kind === 'points');
  const upRow = (up: Upgrade, alike: PointId[] = []) => ({ key: JSON.stringify(up), kind: kindOf(up), up, icon: <Sprite name={upIcon(up, named)} size={26} />, name: upParts(up, named, alike).main, sub: upParts(up, named, alike).sub || undefined, bought: k ? boughtSince(up, k.then, c) : false, act: 'Show', use: () => showUpgrade(up) });
  // A perk's row says what it is still short of and the tower to hunt in for it: the farming target.
  const perkSub = (up: Upgrade): { sub?: string } => {
    if (up.kind !== 'perk') return {};
    const short = shortOf(costOf(up, named), holdings(k ? k.save : game.save)).trophies.map(([type, n]) => `${n} ${TROPHIES[type]} (${TOWERS[trophyHome(type)?.towerId ?? '']?.name.replace(/^The /, '') ?? '?'})`);
    return short.length ? { sub: `Hunt for ${short.join(' and ')}` } : {};
  };
  for (const r of answer.rows) rows.push({ ...upRow(r.up, r.alike), ...joinSub(upParts(r.up, named, r.alike).sub, perkSub(r.up).sub), figure: r.figure, gain: r.figure - s0, error: r.error, wait: r.wait, worth: r.worth, better: r.better, unsure: r.unsure, climbs: r.climbs });
  for (const o of answer.out) rows.push({ ...upRow(o.up), figure: s0, gain: 0, error: 0, wait: null, need: o.need, worth: 0, better: false, unsure: false });

  const again = (solid: boolean) => (
    <button type="button" class={solid ? 'btn med-solid' : 'med-chip'} onClick={() => showMeditationChoices(true)} {...tipProps('Again', 'Meditate again, on your climber as they are now. Free.')}>
      {solid ? 'Weigh again' : 'Again'}
    </button>
  );
  if (!rows.length)
    return <StateView icon={<PointsIcon size={56} />} big="Nothing to weigh" small={`${goalText(goal, towerId, s0)} · nothing to buy or move`} buttons={<>{again(true)}<RiseButton /></>} />;

  const view = u.view;
  // The path view shows the path followed: the path, or a branch of the tree chosen with Follow.
  const on = view === 'path' ? onPath() : null;
  const plans = on ? stepPlans(on) : [];
  const ready = plans.filter((p) => p.ready).length;
  const readyAlters = on ? on.steps.slice(on.done).filter((n, i) => plans[i].ready && n.up?.kind === 'alter') : [];
  // What the path holds is not said again under it.
  const rest = on ? rows.filter((r) => !on.steps.some((n) => (n.up ? !!r.up && sameStep(n.up, r.up) : r.kind === 'points'))) : rows;
  const counts = new Map<WeighKind, number>();
  for (const r of rest) counts.set(r.kind, (counts.get(r.kind) ?? 0) + 1);
  const show = u.show !== 'all' && counts.has(u.show) ? u.show : 'all';
  const ordered = sortRows(show === 'all' ? rest : rest.filter((r) => r.kind === show), u.sort);
  // The rows surely too small to matter fold into one line under the rest: the answer is the rows above them (docs/ui-audit.md, B13).
  const flatRow = (r: (typeof ordered)[number]) => r.wait !== null && !r.better && !r.unsure && r.gain + SURE * r.error >= 0;
  const folded = u.flat ? 0 : ordered.filter(flatRow).length;
  const sorted = folded > 1 ? ordered.filter((r) => !flatRow(r)) : ordered;
  const live = rows.filter((r) => !r.bought && r.wait !== null);
  const maxGain = Math.max(1e-9, ...live.filter((r) => r.better).map((r) => r.gain));
  const anyBetter = live.some((r) => r.better);
  const portrait = ui.layout.portrait;
  // Held upright the answer is the screen's width, under the scene's band (its rows take two lines: styles.css).
  const listW = portrait ? width - 16 : Math.min(1250, width - 100);
  const bar = portrait ? 64 : listW >= 1150 ? 150 : 110;
  // A phone on its side has no height to give the scene a band: the answer starts at the top, as on a wide screen.
  const top = portrait && !ui.layout.side ? PORTRAIT_BAND : 24;
  const share = (v: number) => Math.max(0, Math.min(1, v / maxGain)) * bar;
  const goalName = goalWords(goal).name;
  /** A gain as a share of the climber now: +25%. */
  const pct = (gain: number) => `${stale ? '~' : ''}${pctText(gain, s0)}`;
  const more = MORE[goal];
  const head = kept ? `Last answer · ${minutesAgo(kept.at)} · ${goalName}` : answer.early ? `Woken early · ${fmtNum(answer.climbs)} climbs · ${goalName}` : `${c.name} wakes · ${goalName}`;
  const farm = goal !== 'depth' && answer.towers.length > 1;
  const topTower = Math.max(1e-9, s0, ...answer.towers.map((t) => t.figure));
  const tree = view === 'tree' && k ? k.tree : null;
  // Why there is no path, when there is none; with no reason, it can be weighed on a tap (woken before it was).
  const noPath = view === 'path' && !on ? ((planning?.kind === 'path' && planning.failed) || planProblem() || (k?.path ? NO_STEP : null)) : null;

  // What a wait is counted from: the climb weighed, or for the boss, whose attempts pay nothing, the climbs and hunts in the towers.
  const pays = answer.incomes ?? (answer.income ? [answer.income] : null);
  /** A row of everything else: the path's columns, with no step number. */
  const restRow = (r: ListRow) => {
    const moved = !!r.up && !r.bought && !!k && overtaken(r.up, k.then, c);
    const cost = r.up && !r.bought && !moved ? costOf(r.up, c) : null;
    const pay = !!r.up && !r.bought && !moved && canBuy(r.up);
    // Weighed, a row's wait is the search's (the boss's counts hunts across towers); after a buy it is worked out again from what is held now.
    const wait = r.bought ? 0 : pay ? 0 : stale && cost && pays ? waitAcross(cost, have, pays) : r.wait !== null && r.wait <= 0 && !pay && r.up ? null : r.wait;
    const need = wait === null ? ((cost && pays ? outOfReachAcross(cost, have, pays) : null) ?? r.need ?? 'Not yet') : '';
    const armKey = `row:${r.key}`;
    const armed = u.armed === armKey && pay;
    const cls = ['med-prow', 'rest', r.kind === 'points' ? 'pts' : '', r.bought ? 'bought' : '', stale && !r.bought ? 'stale' : '', !r.better && r.wait !== null && !r.bought ? 'luck' : '', armed ? 'armed' : ''].join(' ');
    return (
      <Fragment key={`${u.sort}|${show}|${r.key}`}>
        <div class={cls} {...rowProps(r.bought ? undefined : r.use)}>
          <span class="node" />
          {r.icon}
          <span class="what">
            {r.name}
            {r.sub && <small>{r.sub}</small>}
          </span>
          {r.bought ? (
            <span />
          ) : wait === null ? (
            <span class="med-wait never" {...tipProps('Not from a climb here', need)}>
              <span>{need}</span>
            </span>
          ) : (
            <span class={`med-wait ${wait <= 0 ? 'now' : ''}`}>
              <i class="clock" style={wait > 0 ? css({ background: `conic-gradient(#5b5580 0 ${Math.round(Math.min(100, (wait / 60) * 100))}%, transparent 0)` }) : undefined} />
              {waitText(wait)}
              {cost && <Price cost={cost} />}
            </span>
          )}
          <span class="med-climb">
            {r.bought ? (
              <b class="med-got">✓ {r.kind === 'points' ? 'moved' : 'bought'}</b>
            ) : moved ? (
              <b class="med-luck" {...tipProps('Changed', 'Some of these ranks were bought another way since this was weighed. Weigh again to see what is left of it.')}>
                changed since
              </b>
            ) : r.wait === null ? (
              <b class="med-dim">—</b>
            ) : r.better ? (
              <>
                <span class="track">
                  <i class="was" style={css({ width: Math.max(3, Math.round(share(r.gain))) })} />
                </span>
                <b>{pct(r.gain)}</b>
              </>
            ) : r.unsure && r.gain + SURE * r.error < 2 * SMALL * s0 ? (
              // A sure bound says more than "unclear" and nothing it is not sure of (R2-B5).
              <b class="med-luck" {...tipProps('Small', `Luck could not tell, on ${fmtNum(r.climbs ?? 0)} climbs, whether it adds anything, but surely no more than ${pct(r.gain + SURE * r.error)} ${more}.`)}>
                under {pct(r.gain + SURE * r.error)}
              </b>
            ) : r.unsure ? (
              <b class="med-luck" {...tipProps('Unclear', `Luck could not tell, on ${fmtNum(r.climbs ?? 0)} climbs, whether it adds anything: somewhere from ${pct(r.gain - SURE * r.error)} to ${pct(r.gain + SURE * r.error)} ${more}.`)}>
                unclear
              </b>
            ) : surelyWorse(r) ? (
              <b class="med-worse" {...tipProps('Worse', `Surely worse than you are now, beyond luck, on ${fmtNum(r.climbs ?? 0)} climbs.`)}>
                {pct(r.gain)}
              </b>
            ) : (
              <b class="med-luck">no significant impact</b>
            )}
          </span>
          {r.bought ? (
            <span class="med-act" />
          ) : pay && r.up ? (
            <BuyButton up={r.up} armKey={armKey} />
          ) : r.kind === 'points' ? (
            <button
              type="button"
              class="med-act buy"
              data-track="med-use-points"
              onClick={(e) => {
                e.stopPropagation();
                placeMeditationPoints();
              }}
            >
              Use
            </button>
          ) : (
            <span class="med-act">{r.act}</span>
          )}
        </div>
        {armed && r.up && cost && <Armed up={r.up} cost={cost} />}
      </Fragment>
    );
  };

  return (
    <>
      <div class="med-veil deep" />
      <div class="med-answer" style={css({ left: Math.round((width - listW) / 2), top, width: listW, height: height - 16 - top })}>
        <div class="med-top">
          <span class="med-head-small">{view === 'tree' && kept ? `The tree · ${minutesAgo(kept.at)} · ${goalName}` : head}</span>
          <span class="med-where" {...(inDepth(goal) ? {} : tipProps(goal === 'xp' ? 'XP a minute' : 'Gold a minute', 'A minute of game time, as at 1x, the wait at the gate counted: the forecast in the corner says it per real minute at the speed you play.'))}>
            {farm ? 'Farm' : goal === 'boss' ? 'On' : 'In'} <em>{towerIn(towerId)}</em> · {/* The corner's words for the same climbs (round 4: "now Clear 35%" read against the corner's "Clears 80%"). */}
            {goal === 'depth' ? `now ${reachText(answer.start)}` : inDepth(goal) ? `now ${goalText(goal, towerId, s0)}` : goalText(goal, towerId, s0)}{goal === 'boss' ? ` · wins ${answer.start.clears} of ${answer.start.climbs} attempts` : ''}
          </span>
          {view === 'path' && stale && (on && !on.off ? <PathStatus on={on} /> : <span class="med-since">Since: {[...since!.bought, ...(since!.points && c.level === named.level ? ['points moved'] : [])].join(' · ')}</span>)}
          {view === 'path' && !stale && !anyBetter && <span class="med-dim">Nothing beats now beyond luck: every change here is within luck, or out of reach.</span>}
          {view === 'path' && farm && (
            <div class="med-towers">
              {answer.towers.map((t) => ({ ...t, figure: t.towerId === towerId ? s0 : t.figure })).map((t) => (
                <span key={t.towerId} class={t.towerId === towerId ? 'best' : ''} {...tipProps(TOWERS[t.towerId].name, `Your climber as they are: ${goalText(goal, t.towerId, t.figure)}, give or take ${shortNum(t.error)}.`)}>
                  <b>{shortNum(t.figure)}/min</b>
                  <i style={css({ height: 4 + Math.round((t.figure / topTower) * 66) })} />
                  <small>{TOWERS[t.towerId].name.replace(/^The /, '')}</small>
                </span>
              ))}
            </div>
          )}
        </div>
        <div class="med-tools">
          <div class="med-sorts">
            <ViewTabs />
          </div>
          {view === 'path' && on && <span class="med-dim med-sum">{pathSummary(on, on.tree, goal)}</span>}
          {view === 'tree' && !!tree?.branches.length && <span class="med-dim med-sum">{tree.branches.length === 1 ? 'Your best first step, followed' : `Your ${tree.branches.length} best first steps, each followed`}</span>}
        </div>
        {view === 'path' ? (
          <div class="med-path-wrap">
            {on?.off && (
              <div class="med-banner">
                <span>Off the path: the steps not done were weighed without what you bought since, and its price came out of theirs.</span>
                <button type="button" class="btn med-solid" onClick={planAgain} {...tipProps('Again from here', 'Meditate again on your climber as they are now, then weigh a new path.')}>
                  Again from here
                </button>
              </div>
            )}
            <div class="med-path" style={css({ '--bar': `${bar}px` })} onScroll={disarmMeditation}>
              {on && k ? (
                <PathSteps on={on} kept={k} plans={plans} stale={stale} bar={bar} />
              ) : (
                <div class="med-end">
                  <i />
                  {noPath ?? 'The path was not weighed.'}
                  {!noPath && (
                    <button type="button" class="med-chip med-next" onClick={() => showMeditationView('path')} {...tipProps('The path', 'The next few steps in order, each weighed with the ones before it bought and paid. The next climb waits.')}>
                      Weigh the path ›
                    </button>
                  )}
                </div>
              )}
              <div class="med-rest-head">
                <span class="med-label">
                  {on ? 'Everything else' : 'Everything'} · {rest.length}{' '}
                  <Ask title="Each on its own" text={`Every row here is imagined bought alone, on your climber as they were when you sat down, so the rows can be sorted any way and stay true. Two rows ready now may need the same experience or gold: prices and waits are worked out again after every buy, and a gain marked "~" was weighed before it.${on ? ' Buying one before the path is done takes the path\'s steps off their figures.' : ''}`} />
                </span>
                <div class="med-sorts" role="group" aria-label="Sort">
                  {SORT_WORDS.map((w) => (
                    <button type="button" key={w.id} class={`med-sort ${u.sort === w.id ? 'on' : ''}`} aria-pressed={u.sort === w.id} aria-label={w.name} onClick={() => sortMeditation(w.id)} {...tipProps(w.name, w.text)}>
                      <i class={`med-g ${w.id}`} />
                      <span class="lbl">{w.name}</span>
                    </button>
                  ))}
                </div>
                <div class="med-shows" role="group" aria-label="Show">
                  <Chip on={show === 'all'} onClick={() => showMeditationKind('all')}>
                    All <small>{rest.length}</small>
                  </Chip>
                  {(['points', 'level', 'skills', 'gear', 'tier', 'perks'] as WeighKind[])
                    .filter((kind) => counts.has(kind))
                    .map((kind) => {
                      const name = kind === 'skills' ? skillsTitle(hero(game).classId) : KIND_WORDS[kind].name;
                      return (
                        <Chip key={kind} on={show === kind} onClick={() => showMeditationKind(kind)} tip={[name, KIND_WORDS[kind].text]}>
                          {name} <small>{counts.get(kind)}</small>
                        </Chip>
                      );
                    })}
                </div>
              </div>
              {sorted.map(restRow)}
              {folded > 1 && (
                <button type="button" class="med-prow rest med-fold" data-track="med-unfold" onClick={() => look(() => { if (ui.meditation) ui.meditation.flat = true; })}>
                  <span class="node" />
                  <span />
                  <span class="what med-dim">{folded} more</span>
                  <span />
                  <span class="med-climb">
                    <b class="med-luck">no significant impact</b>
                  </span>
                  <span class="med-act">Show</span>
                </button>
              )}
              {/* Point spreads were weighed and none made it (playtest round 3: Leo saw them weighed, then gone). */}
              {pointsDropped && (show === 'all' || show === 'points') && (
                <div class="med-prow rest med-fold med-none">
                  <span class="node" />
                  <span />
                  <span class="what med-dim">Point moves: none surely better</span>
                </div>
              )}
            </div>
          </div>
        ) : !tree?.branches.length ? (
          <div class="med-plan-none">
            <span class="med-dim">{planning?.failed && planning.kind === 'tree' ? planning.failed : (planProblem() ?? (tree ? NO_STEP : '…'))}</span>
          </div>
        ) : (
          <TreeView tree={tree} kept={k!} goal={goal} width={listW} height={height - 16 - top - 236} />
        )}
        <div class={`med-foot ${ready > 1 || stale ? 'busy' : ''} ${u.armed === ALL_READY ? 'wrap' : ''}`}>
          <span class="med-dim">
            {view === 'tree' ? !!tree?.branches.length && (
              <>
                Each branch weighed step by step, the steps before bought and paid{tree.branches.length > 1 ? ' · dashed: the same buys, joined' : ''}{' '}
                <Ask title="The tree" text={`Your best first steps by value, each grown into its own path. Branches that come to the same buys join. Each is judged by the gain it holds over the first ${TREE_SPAN} minutes, so one that gets there sooner comes first. Follow makes a branch your path, and it is bought there.`} />
              </>
            ) : u.armed === ALL_READY ? (
              `${readyAlters.map((n) => nodeParts(n).main).join(' and ')} cannot be undone. Press again to buy all ${ready}.`
            ) : (
              <>
                {on ? 'Each step weighed with the steps before it bought and paid' : 'Each weighed on its own, against you now'}{' '}
                {on && <Ask title="The path" text={`The best step by value, then the best after it with it bought and paid, and so on: each step's gain counts the steps before it, and its time counts what they cost. Bought in order, the steps after stay true. It ends where nothing more is surely better, past ${PLAN_HOURS} hours of climbing, or after ${PATH_LEN} steps. Its next step is marked under Climber too.`} />}
              </>
            )}
          </span>
          <div class="med-buttons">
            {view === 'path' && on && !on.off && ready > 1 && (
              <button type="button" class={`btn med-solid ${u.armed === ALL_READY ? 'arm' : ''}`} data-track="med-buy-ready" onClick={buyReadySteps} {...tipProps('Every ready step', 'Buys the steps of the path you can pay for now, in the path\'s order.')}>
                {u.armed === ALL_READY ? `Buy ${ready}?` : portrait ? `Buy ${ready} ready` : `Buy the ${ready} steps ready now`}
              </button>
            )}
            {on?.off ? null : again(stale && !(on && on.done < on.steps.length))}
            <RiseButton />
          </div>
        </div>
      </div>
    </>
  );
}

const PATH_LEN = PATH_STEPS;
const PLAN_HOURS = PATH_HORIZON / 60;
/** What a path or a tree weighed to its end and found empty says: whatever is surely better is further off than it looks. */
const NO_STEP = `No upgrade that is surely better comes within ${PLAN_HOURS} hours of climbing, so there is no path to follow yet.`;

/** Path | Tree: the answer two ways. A tree not yet weighed says what it costs to think. */
function ViewTabs() {
  const u = ui.meditation!;
  const k = keptHere();
  const problem = planProblem();
  const tab = (view: PlanKind, icon: string, name: string, text: string) => {
    const has = !!k?.[view] || (view === 'path' && (!!k?.follow || !k));
    const off = !has && !!problem;
    const secs = view === 'tree' && !has && !off ? planSeconds(view) : null;
    return (
      <button type="button" class={`med-sort med-view ${u.view === view ? 'on' : ''}`} aria-pressed={u.view === view} disabled={view === 'tree' && off && u.view !== view} onClick={() => showMeditationView(view)} {...tipProps(name, off && view === 'tree' ? `${text} ${problem}` : text)}>
        <span aria-hidden="true">{icon}</span>
        {name}
        {secs !== null && <small>≈ {secs < 50 ? `${Math.max(5, Math.round(secs / 5) * 5)} s` : `${Math.round(secs / 60)} min`}</small>}
        {k?.early[view] && <small>so far</small>}
      </button>
    );
  };
  return (
    <span class="med-views" role="group" aria-label="View">
      {tab('path', '⤳', 'Path', 'The next few steps in order, each weighed with the ones before it bought and paid, and under them everything else, each weighed on its own. Buy from here.')}
      {tab('tree', '⑂', 'Tree', `Your ${TREE_WIDTH} best first steps, each grown into its own path, side by side. Weighed on a tap; the next climb waits.`)}
    </span>
  );
}

/** A step's name as the path says it: "Level 15 → Power", "Train → War Cry", "Move points". */
function nodeText(n: TreeNode): string {
  if (!n.up) return n.name;
  const named = n.up.kind === 'level' && n.up.point ? `${n.name} → ${pointsText([n.up.point, ...(n.alike ?? [])])}` : n.name;
  return n.trains === 0 ? named : n.trains === 1 ? `Train → ${named}` : `Train ×${n.trains} → ${named}`;
}

/** A step's name in two parts, as the path's rows show it. */
function nodeParts(n: TreeNode): { main: string; sub: string } {
  return nameParts(n.name, n.trains, n.up?.kind === 'level' && n.up.point ? `point → ${pointsText([n.up.point, ...(n.alike ?? [])])}` : undefined);
}

/**
 * When a step can be had, in words: "now", "in 14 min". "Now" only when it can be paid now: half a minute short read
 * "now" while the List said 1 min (round 5: Nora, 34 XP short).
 */
const whenText = (min: number) => (min <= 0 ? 'now' : `in ${waitText(min)}`);

/** How many of the path's steps the climber has, one bought before its turn counted too, as the rows tick it. */
const stepsHad = (on: OnPath) => on.had.filter(Boolean).length;

/** The path in one line: steps, time and gain, or where the climber is on it. */
function pathSummary(on: OnPath | null, plan: TreeResult, goal: Goal): string {
  const steps = on?.steps ?? [];
  if (!steps.length) return 'No steps';
  if (on && stepsHad(on) > 0 && !on.off) {
    const next = steps[on.done];
    return next ? `${stepsHad(on)} of ${steps.length} done · next: ${nodeText(next)}` : `${steps.length === 1 ? 'Done' : `All ${steps.length} done`}: meditate again`;
  }
  const last = steps[steps.length - 1];
  return `${steps.length} ${steps.length === 1 ? 'step' : 'steps'} · ${last.when > 0 ? 'about ' : ''}${waitText(last.when)} · ${pctText(last.total, plan.start)} ${MORE[goal]}`;
}

/** Above a kept path: on it (how far), or off it (what was bought that it does not hold). */
function PathStatus({ on }: { on: OnPath }) {
  if (on.off) {
    const k = keptHere()!;
    const since = sinceKept(k).bought;
    return <span class="med-since">Since: {since.join(' · ')}</span>;
  }
  return <span class="med-since good">On the path · {stepsHad(on)} of {on.steps.length} done</span>;
}

/**
 * The path's steps down a line, each with when it can be had (each step before it bought as soon as it could be)
 * and its price then, what it adds and what the climber is then; done steps ticked, the next lit and bought with
 * its own Buy; a step luck cannot tell from another says so, and the tree shows both. Off the path, the steps not
 * done are marked as weighed without what was bought.
 */
function PathSteps({ on, kept, plans, stale, bar }: { on: OnPath; kept: Kept; plans: StepPlan[]; stale: boolean; bar: number }) {
  const c = hero(game);
  const u = ui.meditation!;
  const { tree, steps, done, off, had, left } = on;
  const s0 = tree.start;
  const max = Math.max(1e-9, ...steps.map((n) => n.total));
  // Once steps are done, the rest are timed from the last one done.
  const from = done > 0 ? steps[done - 1].when : 0;
  const branch = tree.branches[on.branch];
  const lastNode = steps[steps.length - 1];
  const end =
    done >= steps.length
      ? 'The path is done.'
      : branch.end === 'luck'
        ? `Nothing after ${nodeParts(lastNode).main} is surely better: weigh again once you have it.`
        : branch.end === 'horizon'
          ? `Nothing after ${nodeParts(lastNode).main} comes within ${PLAN_HOURS} hours of climbing.`
          : branch.end === 'open'
            ? 'Woken early: the steps after were not weighed.'
            : '';
  const t = (n: string) => `${off && stale ? '~' : ''}${n}`;
  return (
    <>
      <div class="med-prow head">
        <span class="med-label">Step</span>
        <span />
        <span class="med-label">What</span>
        <span class="med-label">
          When <Ask title="When" text="How long until you can have it, climbing here at your pace, each step before it bought as soon as it can be, and what it costs then." />
        </span>
        <span class="med-label">
          Gain · you then <Ask title="Gain" text="What the step adds (the lit part), and what your climber is then, every step before it counted, as a share of you now." />
        </span>
        <span />
      </div>
      {steps.map((n, i) => {
        // A step bought before its turn is had too; one bought in part is priced and bought for what is left of it.
        const isDone = had[i];
        const isNext = i === done && !off;
        const plan = isDone ? null : plans[i - done];
        const was = n.total - n.adds;
        const armKey = `step:${i}`;
        const pay = isNext && !!n.up && !!plan?.ready;
        const armed = pay && u.armed === armKey;
        const cls = ['med-prow', i === 0 ? 'top' : '', i === steps.length - 1 && !end ? 'last' : '', isDone ? 'done' : '', isNext ? 'next' : '', off && !isDone ? 'stale' : '', n.up ? '' : 'pts', armed ? 'armed' : ''].join(' ');
        const act = n.up ? () => showUpgrade(left[i] ?? n.up!) : placeMeditationPoints;
        return (
          <Fragment key={i}>
            <div class={cls} {...rowProps(isDone ? undefined : act)}>
              <span class="node">
                <b>{isDone ? '✓' : i + 1}</b>
              </span>
              {n.up ? <Sprite name={upIcon(n.up, c)} size={26} /> : <PointsIcon size={26} />}
              <span class="what">
                {n.up ? nodeParts(n).main : nodeText(n)}
                {n.up && nodeParts(n).sub && <small>{nodeParts(n).sub}</small>}
                {left[i] && left[i] !== n.up && <small>part bought already</small>}
                {!n.up && n.points && <small>{pointsMoved(n.points, kept.then.points)}</small>}
              </span>
              {isDone ? (
                <span class="med-wait now">✓ {n.up ? 'bought' : 'moved'}</span>
              ) : (
                <span class={`med-wait ${plan?.ready || n.when - from <= 0.5 ? 'now' : ''}`}>
                  <i class="clock" style={plan?.ready || n.when - from <= 0.5 ? undefined : css({ background: `conic-gradient(#5b5580 0 ${Math.round(Math.min(100, ((n.when - from) / 60) * 100))}%, transparent 0)` })} />
                  {plan?.ready || n.when - from <= 0.5 ? 'now' : t(whenText(n.when - from))}
                  {plan?.cost && <Price cost={plan.cost} />}
                </span>
              )}
              <span class="med-climb">
                <span class="track">
                  <i class="was" style={css({ width: Math.round((Math.max(0, was) / max) * bar) })} />
                  <i class="adds" style={css({ left: Math.round((Math.max(0, was) / max) * bar), width: Math.max(3, Math.round((n.adds / max) * bar)) })} />
                </span>
                <b>
                  {t(pctText(n.adds, s0))}
                  <small>· {t(pctText(n.total, s0))}</small>
                </b>
              </span>
              {isDone ? (
                <span class="med-act" />
              ) : pay && n.up ? (
                <BuyButton up={left[i] ?? n.up} armKey={armKey} />
              ) : isNext && !n.up ? (
                <button
                  type="button"
                  class="med-act buy"
                  data-track="med-use-points"
                  onClick={(e) => {
                    e.stopPropagation();
                    placeMeditationPoints();
                  }}
                >
                  Use
                </button>
              ) : (
                <span class="med-act">{n.up ? 'Show' : 'Use'}</span>
              )}
            </div>
            {armed && n.up && plan?.cost && <Armed up={n.up} cost={plan.cost} />}
            {n.rival && !isDone && (
              <button type="button" class="med-prow fork" onClick={() => showMeditationView('tree')} {...tipProps('Alike', `Luck cannot tell ${n.rival.name} from ${nodeText(n)} by value here. The path takes the first; the tree grows both.`)}>
                <span class="node" />
                <Sprite name={upIcon(n.rival.up, c)} size={22} />
                <span class="what">
                  or {n.rival.name} <span class="med-tag dim">alike</span>
                </span>
                <span />
                <span class="med-dim">see the tree</span>
                <span class="med-act">Tree</span>
              </button>
            )}
          </Fragment>
        );
      })}
      {end && (
        <div class="med-end">
          <i />
          {end}
          {done >= steps.length && (
            <button type="button" class="med-chip med-next" data-track="med-next-steps" onClick={planAgain} {...tipProps('The next steps', 'Meditate again on your climber as they are now, and weigh the path from here. Free.')}>
              Weigh the next steps ›
            </button>
          )}
        </div>
      )}
    </>
  );
}

const LETTERS = 'ABCDEFGH';

/**
 * The tree: you, the point move, then each of the best first steps grown into
 * a branch, side by side; a branch that comes to the same buys as another
 * joins it (dashed). On the right, each branch over the span beside the best
 * one, its result, and Follow. A tap on a step says it in full and steps the
 * other branches back.
 */
function TreeView({ tree, kept, goal, width, height }: { tree: TreeResult; kept: Kept; goal: Goal; width: number; height: number }) {
  const c = hero(game);
  const u = ui.meditation!;
  const picked = u.pick;
  const follow = kept.follow?.kind === 'tree' ? kept.follow.branch : null;
  // Held upright there is no room for the results beside the steps: each branch's stands under them.
  const under = ui.layout.portrait && !ui.layout.side;
  const leafW = under ? 0 : 346;
  const rows = Math.max(1, tree.branches.length);
  // Room above the first row for the "Over 45 min" label.
  const top = 56;
  // On a phone on its side the tree scrolls, and no row's circles stand on the words of the row above.
  const rowH = under ? 176 : Math.max(ui.layout.side ? 84 : 64, Math.min(110, Math.floor((height - top) / rows)));
  // On a phone, where the tree scrolls and cuts off what stands over its top, always room for a step's card.
  const tall = Math.max(top + rows * rowH, ui.layout.portrait ? 250 : 0);
  const midY = top + ((rows - 1) * rowH) / 2;
  const cols = 1 + (tree.trunk !== null ? 1 : 0) + Math.max(1, ...tree.branches.map((b) => b.nodes.length));
  const colW = Math.min(180, Math.floor((width - leafW - 40) / cols));
  const r = 20;
  const x0 = 40;
  // How far right of a circle's middle its line forks to the branches: halfway to them where the columns are narrow, clear of their circles.
  const bend = Math.min(r + 20, Math.floor(colW / 2));
  const labelW = colW - (under ? 2 : 8);
  const pos = new Map<number, { x: number; y: number }>();
  const trunkX = x0 + colW;
  if (tree.trunk !== null) pos.set(tree.trunk, { x: trunkX, y: midY });
  const firstCol = tree.trunk !== null ? 2 : 1;
  tree.branches.forEach((b, bi) => b.nodes.forEach((n, i) => pos.set(n, { x: x0 + colW * (firstCol + i), y: top + bi * rowH })));
  const at = (i: number) => (i < 0 ? { x: x0, y: midY } : pos.get(i)!);
  const best = tree.best;
  const branchOf = (n: number) => tree.nodes[n].branch;
  const lit = (n: number) => picked === null || (tree.nodes[picked].branch === -1 ? true : branchOf(n) === tree.nodes[picked].branch || n === tree.trunk);
  const onBest = (n: number) => n === tree.trunk || branchOf(n) === best;
  // Right of the line that forks to the branches, so it crosses none of them.
  const resX = under ? (tree.trunk !== null ? trunkX : x0) + bend + 12 : width - leafW;

  const edges: ComponentChildren[] = [];
  for (const [i, p] of pos) {
    const n = tree.nodes[i];
    const from = at(n.parent);
    const hot = onBest(i);
    const dd = from.y === p.y ? `M${from.x + r} ${from.y} H${p.x - r}` : `M${from.x + r} ${from.y} H${from.x + bend} V${p.y} H${p.x - r}`;
    edges.push(<path key={`e${i}`} d={dd} class={`edge ${hot ? 'hot' : ''}`} opacity={lit(i) ? 1 : 0.28} />);
    if (n.joins !== undefined) {
      // Into the edge just before the node it joins, from below or above, so no label is crossed.
      const t = at(n.joins);
      const tp = at(tree.nodes[n.joins].parent);
      const jx = Math.round((tp.x + t.x) / 2) + 6;
      const up = t.y < p.y;
      const end = t.y + (up ? 3 : -3);
      const o = lit(i) ? 1 : 0.28;
      edges.push(
        <g key={`j${i}`} opacity={o}>
          <path d={`M${p.x + r} ${p.y} H${jx} V${end + (up ? 10 : -10)}`} class="join" />
          <path d={`M${jx - 6} ${end + (up ? 11 : -11)} L${jx} ${end} L${jx + 6} ${end + (up ? 11 : -11)}`} class="arrow" />
        </g>,
      );
    }
  }
  const spark = (curve: [number, number][], ref: [number, number][]) => {
    const W = under ? 80 : 110;
    const H = 34;
    const topG = Math.max(1e-9, ...tree.branches.flatMap((b) => b.curve.map(([, g]) => g)));
    const line = (ps: [number, number][]) => {
      let d = `M0 ${H}`;
      for (const [t, g] of ps) d += ` H${Math.round((Math.min(t, tree.span) / tree.span) * W)} V${Math.round(H - (Math.max(0, g) / topG) * H)}`;
      return `${d} H${W}`;
    };
    return (
      <svg width={W} height={H} class="spark">
        <line x1="0" x2={W} y1={H} y2={H} stroke="#3a3557" />
        {ref !== curve && <path d={line(ref)} class="ref" />}
        <path d={line(curve)} class={ref === curve ? 'best' : 'mine'} />
      </svg>
    );
  };
  const pickedNode = picked !== null ? tree.nodes[picked] : null;
  const card = pickedNode && pos.get(picked!);
  // The tree scrolls on a phone: a step's card low on it is brought into view.
  const cardEl = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ui.layout.portrait) cardEl.current?.scrollIntoView({ block: 'nearest' });
  }, [picked, width, height]);
  return (
    <div class="med-tree" style={css({ height: tall })} onClick={(e) => e.target === e.currentTarget && pickTreeNode(null)}>
      <svg class="edges" width={width} height={tall}>
        {edges}
      </svg>
      <div class="tnode root" style={css({ left: x0, top: midY })} {...tipProps('You', `Your climber now: ${goalText(goal, kept.answer.towerId, tree.start)}.`)}>
        <Sprite name="crown" size={20} />
      </div>
      <div class="tlabel" style={css({ left: x0, top: midY + r + 4, width: labelW })}>
        You<small>{goalText(goal, kept.answer.towerId, tree.start)}</small>
      </div>
      {[...pos].map(([i, p]) => {
        const n = tree.nodes[i];
        const first = n.branch >= 0 && tree.branches[n.branch].nodes[0] === i;
        return (
          <Fragment key={i}>
            <button type="button" class={`tnode ${onBest(i) ? 'best' : ''} ${picked === i ? 'picked' : ''} ${lit(i) ? '' : 'dimmed'}`} style={css({ left: p.x, top: p.y })} aria-label={nodeText(n)} onClick={() => pickTreeNode(picked === i ? null : i)}>
              {n.up ? <Sprite name={upIcon(n.up, c)} size={20} /> : <PointsIcon size={20} />}
            </button>
            <div class={`tlabel ${onBest(i) ? 'best' : ''} ${lit(i) ? '' : 'dimmed'}`} style={css({ left: p.x, top: p.y + r + 4, width: labelW })}>
              <span class={under ? 'upg-clamp3' : undefined}>
                {first && (
                  <>
                    <span class="letter">{LETTERS[n.branch]}</span>
                    {under && <wbr />}
                  </>
                )}
                {n.up ? nodeParts(n).main : 'Move points'}
              </span>
              <small>{n.up?.kind === 'level' && n.up.point ? `${STAT_INFO[n.up.point].name} · ` : ''}{waitText(n.when).replace(' ', '\u00a0')}</small>
            </div>
          </Fragment>
        );
      })}
      <span class="med-label tree-head" style={css({ left: under ? 0 : resX, top: Math.max(0, top - 44) })}>
        Over {tree.span} min <Ask title="Over time" text={`Each branch's gain minute by minute over the first ${tree.span} minutes (dashed: the best branch). The best is the one that holds the most gain over that time, so getting there sooner counts.`} />
      </span>
      {tree.branches.map((b, bi) => {
        const last = tree.nodes[b.nodes[b.nodes.length - 1]];
        const joined = b.end === 'join' && last?.joins !== undefined ? LETTERS[tree.nodes[last.joins].branch] : null;
        const fig = joined ? `joins ${joined}` : pctText(last?.total ?? 0, tree.start);
        const sub = joined ? `at ${waitText(last.when)}` : b.end === 'open' ? 'woken early' : `by ${waitText(last?.when ?? 0)}`;
        const isBest = bi === best;
        return (
          <div key={`r${bi}`} class={`tres ${isBest ? 'best' : ''} ${joined ? 'joined' : ''} ${picked === null || tree.nodes[picked].branch === bi || tree.nodes[picked].branch === -1 ? '' : 'dimmed'}`} style={css({ left: resX, top: top + bi * rowH + (under ? 112 : 0) })}>
            {spark(b.curve, tree.branches[best].curve)}
            <span class="fig">
              {fig}
              <small>{sub}</small>
            </span>
            <button type="button" class={`med-act ${isBest ? 'solid' : ''} ${follow === bi ? 'on' : ''}`} onClick={() => followBranch(bi)} {...tipProps(`Follow ${LETTERS[bi]}`, `Make branch ${LETTERS[bi]} your path: its next step is marked under Climber, and the path view ticks them off as you buy.`)}>
              {follow === bi ? 'Followed' : 'Follow'}
            </button>
          </div>
        );
      })}
      {pickedNode && card && (
        <div ref={cardEl} class="tcard" style={css({ left: under ? 4 : Math.min(card.x + 30, resX - 420), top: Math.min(card.y + 30, tall - 230) })}>
          <span class="med-head-small">{pickedNode.branch >= 0 ? `${LETTERS[pickedNode.branch]} · step ${stepNumber(tree, picked!)}` : 'Every branch · first'}</span>
          <span class="tname">{nodeText(pickedNode)}</span>
          {!pickedNode.up && pickedNode.points && <span class="k">{pointsMoved(pickedNode.points, kept.then.points)}</span>}
          <span class="k">
            When <b>{whenText(pickedNode.when)}</b>
          </span>
          <span class="k">
            Adds <b>{pctText(pickedNode.adds, tree.start)}</b>
          </span>
          <span class="k">
            You then <b>{pctText(pickedNode.total, tree.start)} {MORE[goal]}</b>
          </span>
          {pickedNode.joins !== undefined && <span class="k">The same buys as {LETTERS[tree.nodes[pickedNode.joins].branch]}: it goes on as that branch does.</span>}
          <div class="med-buttons">
            {pickedNode.up ? (
              <button type="button" class="med-act" onClick={() => showUpgrade(pickedNode.up!)}>
                Show
              </button>
            ) : (
              <button type="button" class="med-act" onClick={placeMeditationPoints}>
                Use
              </button>
            )}
            {pickedNode.branch >= 0 && (
              <button type="button" class="btn med-solid" onClick={() => followBranch(pickedNode.branch)}>
                Follow {LETTERS[pickedNode.branch]} as my path
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** A node's place on its branch, the point move counted as the first. */
function stepNumber(tree: TreeResult, i: number): number {
  let n = 0;
  for (let j = i; j >= 0; j = tree.nodes[j].parent) n++;
  return n;
}

/**
 * Weighing a path or tree: the vision names the step being weighed and the
 * steps before it, the stages are the steps, and waking keeps the steps
 * finished so far.
 */
function Weighing({ p }: { p: Planning }) {
  const c = hero(game);
  const t = p.tree;
  const growing = t.growing !== null ? t.nodes[t.growing] : null;
  const chain: TreeNode[] = [];
  for (let j = t.growing ?? -1; j >= 0; j = t.nodes[j].parent) chain.unshift(t.nodes[j]);
  const stepNow = chain.length + 1;
  const steps = PATH_STEPS;
  const elapsed = (performance.now() - p.startedAt) / 1000;
  const left = p.progress > 0.04 ? (elapsed * (1 - p.progress)) / p.progress : null;
  const leftText = left === null ? '…' : left < 50 ? `≈ ${Math.max(5, Math.round(left / 5) * 5)} s left` : `≈ ${Math.round(left / 60)} min left`;
  const branch = growing ? LETTERS[growing.branch] : null;
  return (
    <>
      <div class="med-veil" />
      <div class="med-weigh-band" />
      <div class="med-thought med-weigh">
        <span class="med-head-small">
          {p.kind === 'tree' && branch ? `Branch ${branch} · ` : ''}Step {Math.min(steps, stepNow)} of {steps}
        </span>
        <div class="med-big">
          <span>{growing ? `After ${nodeText(growing)}?` : 'The first steps'}</span>
        </div>
        <div class="med-chain">
          {chain.map((n, i) => (
            <span key={i}>
              {n.up ? <Sprite name={upIcon(n.up, c)} size={22} /> : <PointsIcon size={22} />}
              <span class="ok">✓</span>
              <span class="med-dim">→</span>
            </span>
          ))}
          <span class="med-dim">?</span>
        </div>
        <span class="med-dim">{fmtNum(p.climbs)} climbs imagined</span>
      </div>
      <div class="med-stages">
        <div class="med-stage-row">
          <span class="past">List ✓</span>
          {Array.from({ length: steps - 1 }, (_, i) => i + 2).map((s) => (
            <span key={s} class={s < stepNow ? 'past' : s === stepNow ? 'now' : ''}>
              Step {s}
              {s < stepNow ? ' ✓' : ''}
            </span>
          ))}
        </div>
        <i class="med-progress">
          <i style={css({ transform: `scaleX(${p.progress})` })} />
        </i>
        <div class="med-stage-row words">
          <span class="med-dim">{leftText}</span>
          <button type="button" class="med-chip" onClick={wakeMeditation} {...tipProps('Wake', `Stop now and keep the ${p.kind} as far as it got: every step finished so far.`)}>
            Wake ▸ {p.kind} so far
          </button>
          <StopButton tip={`Stop and get up, back to the gate; the next climb sets off. The answer is kept for the next time you meditate, the ${p.kind} as far as it got.`} />
        </div>
      </div>
    </>
  );
}

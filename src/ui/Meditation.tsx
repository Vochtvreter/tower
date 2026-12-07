/**
 * The meditation screen: the choices, the search shown as it happened, and the answer
 * (the upgrades weighed, best worth first, and the points), kept for when it is opened again.
 */

import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { CLASSES, CLASS_SKILLS, GEAR_LINES, STAT_INFO, TOWERS, TOWER_ORDER, alterationsOf } from '../game/data';
import { placeAt } from '../game/forecast';
import type { Tally } from '../game/forecast';
import { goalFigure, goalScore, meditationProblem, searchBudget } from '../game/optimize';
import type { Goal, Points, UpgradeRow, Why } from '../game/optimize';
import { WEIGH_KINDS, costOf, hero, holdings, towerOpen, upgradeName, upgradesOf, waitFor, boughtSince } from '../game/sim';
import type { Upgrade, WeighChoices, WeighKind } from '../game/sim';
import type { Character, ClassId } from '../game/types';
import { POINT_IDS, STAT_IDS } from '../game/types';
import {
  SHOW_SECONDS,
  addClimbs,
  beginMeditation,
  bestSoFar,
  chooseMeditation,
  chooseWeigh,
  keptHere,
  meditation,
  riseFromMeditation,
  showMeditationChoices,
  showMoreChoices,
  showUpgrade,
  sinceKept,
  useMeditationPoints,
  wakeMeditation,
  weighsUpgrades,
} from '../meditating';
import type { Answer, Depth, Kept, Meditation, Tried } from '../meditating';
import { forecastFor } from '../forecasting';
import { ART_H, ART_W, paintMeditation, preloadMeditation } from '../render/meditation';
import { addPainter } from '../render/loop';
import { game, tipProps, ui } from '../store';
import { css } from './css';
import knGhost from './meditation/kn-ghost.png';
import swGhost from './meditation/sw-ghost.png';
import { Sprite } from './Sprite';

/**
 * The meditation screen: the climber sits on top of the tower with closed
 * eyes (src/render/meditation.ts paints the scene), the choices open beside
 * it, and while it meditates the search is drawn into the night: ghost
 * climbers act out imagined climbs on a vision of the tower, the upgrade or
 * build being tried floats above the climber's head, everything weighed is
 * listed best first, and the stages are named underneath. On waking, the
 * answer: the upgrade worth the most, the points, and every upgrade weighed.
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
};

const GOAL_WORDS: { id: Goal; name: string; icon: string; text: string }[] = [
  { id: 'depth', name: 'Deeper', icon: 'pennant', text: 'Where the climb ends: the furthest climb. For a new floor or the clear.' },
  { id: 'xp', name: 'XP / min', icon: 'star', text: 'The most experience a minute, the wait at the gate counted. At a wall, the deepest climb is often the slowest to grow.' },
  { id: 'gold', name: 'Gold / min', icon: 'coin', text: 'The most gold a minute, the wait at the gate counted.' },
];

const DEPTHS: { id: Depth; name: string; text: string }[] = [
  { id: 'brief', name: 'Brief', text: 'Half the usual climbs: a rougher answer. At least 10 seconds.' },
  { id: 'deep', name: 'Deep', text: 'Thousands of imagined climbs. At least 20 seconds.' },
  { id: 'long', name: 'Long', text: 'Two and a half times the climbs: a steadier answer. At least 40 seconds.' },
];

const WEIGH_WORDS: Record<WeighKind, { name: string; text: string }> = {
  points: { name: 'Points', text: 'Where your stat points go. They move freely, so the answer can be used at once.' },
  level: { name: 'Level', text: 'The next level, bought with experience.' },
  gear: { name: 'Gear', text: 'The next rank of each gear line, bought with materials and gold.' },
  skills: { name: 'Skills', text: 'A rank or an alteration of each skill, with the training it takes (experience and gold).' },
  tier: { name: 'Tiers', text: 'Raising a piece to its next tier with boss drops: its lines grow and their next band opens.' },
};

const SHORT: Record<string, string> = { health: 'H', armor: 'A', power: 'P', speed: 'S', wisdom: 'W', luck: 'L' };
/** The stats a build shows: the four that fight, and wisdom or luck when it holds some. */
const shownIds = (...builds: Points[]) => POINT_IDS.filter((s) => (STAT_IDS as string[]).includes(s) || builds.some((p) => p[s] > 0));
const splitText = (p: Points) => shownIds(p).map((s) => `${SHORT[s]}${p[s]}`).join(' ');
const mean = (t: Tally) => t.depth[0] / t.climbs;
const fmtNum = (n: number) => n.toLocaleString('en');
const shortNum = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}k` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : `${Math.round(n)}`);
const towerShort = (id: string) => TOWERS[id].name.split(' ').pop()!;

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

/** A figure for the goal, in words: where the climb ends, or experience or gold a minute. */
function goalText(goal: Goal, towerId: string, value: number): string {
  if (goal === 'xp') return `${shortNum(value)} XP/min`;
  if (goal === 'gold') return `${shortNum(value)} gold/min`;
  return floorText(towerId, value);
}

/** How sure a tally's figure is: about 95% of the time the true one is within this much. */
function goalSpread(t: Tally, goal: Goal): number {
  if (goal === 'depth') return t.climbs < 2 ? 3 : 1.96 * Math.sqrt(Math.max(0.0001, t.depth[1] / t.climbs - mean(t) ** 2) / t.climbs);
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
    case 'tier':
      return 'flame';
    case 'skill':
    case 'alter':
      return up.skill;
  }
}

/** An upgrade's name as the list says it: "Edge 7", "Level 15", "Train → Cleave 4", "Train ×2 → Rend". */
function upText(up: Upgrade, c: Character): string {
  const { name, trains } = upgradeName(up, c);
  return trains === 0 ? name : trains === 1 ? `Train → ${name}` : `Train ×${trains} → ${name}`;
}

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
    <button type="button" class="med-q" aria-label={title} {...tipProps(title, text)}>
      ?
    </button>
  );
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
  const failed = !!m?.failed && (u.screen === 'run' || u.screen === 'done');
  const running = !!m && !failed && (u.screen === 'run' || (u.screen === 'done' && !caughtUp));
  const done = !!m && u.screen === 'done' && caughtUp && !failed;
  const k = u.screen === 'kept' ? keptHere() : null;
  const vars = css({ '--acc': look.accent, '--acc-soft': look.soft, '--acc-hi': look.hi, '--acc-lo': look.lo });
  return (
    <div class="meditation" style={vars} role="dialog" aria-label={`${c.name} meditates`}>
      <SceneCanvas classId={c.classId} deep={running || done || failed || !!k} />
      {(u.screen === 'idle' || (u.screen === 'kept' && !k)) && <Idle />}
      {u.screen === 'config' && <Choices />}
      {running && <Vision m={m!} p={shown} />}
      {done && <AnswerView answer={m!.result!} goal={m!.config.goal} towerId={m!.config.towerId} weigh={m!.config.weigh} kept={null} />}
      {k && <AnswerView answer={k.answer} goal={k.config.goal} towerId={k.config.towerId} weigh={k.config.weigh} kept={k} />}
      {failed && <StateView icon={<span class="med-x">✕</span>} big="Cannot imagine here" small={m!.failed!} buttons={<RiseButton />} />}
    </div>
  );
}

function Idle() {
  const c = hero(game);
  return (
    <>
      <NameBlock />
      <div class="med-corner">
        <button type="button" class="med-chip" onClick={riseFromMeditation}>
          Rise
        </button>
        <button type="button" class="btn med-solid" onClick={() => showMeditationChoices(true)} {...tipProps('Meditate', `${c.name} plays the climb over and over in the mind’s eye, looking for what helps most. It is free; the next climb waits.`)}>
          Meditate
        </button>
      </div>
    </>
  );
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

const RiseButton = () => (
  <button type="button" class="med-chip" onClick={riseFromMeditation}>
    Rise
  </button>
);

/** What is ready of one kind of upgrade: "13" points, "ready", "2 ready", "4 min", or off when there is nothing of it to weigh. */
function readiness(kind: WeighKind, weigh: WeighChoices): { note: string; off: boolean } {
  const c = hero(game);
  if (kind === 'points') {
    const b = searchBudget(game);
    return { note: `${b}`, off: b <= 0 };
  }
  const only: WeighChoices = { ...weigh, weigh: { points: false, level: false, gear: false, skills: false, tier: false, [kind]: true } };
  const ups = upgradesOf(game.save, only);
  if (!ups.length) return { note: '—', off: true };
  const f = forecastFor(null);
  const have = holdings(game.save, weigh);
  const waits = ups.map((up) => waitFor(costOf(up, c), have, f ?? { xpPerMinute: 0, goldPerMinute: 0, matsPerMinute: {} }));
  const ready = waits.filter((w) => w === 0).length;
  if (ready) return { note: ups.length === 1 ? 'ready' : `${ready} ready`, off: false };
  const soon = waits.filter((w): w is number => w !== null);
  if (f && soon.length) return { note: waitText(Math.min(...soon)), off: false };
  return { note: 'later', off: false };
}

const WEIGH_ICONS: Record<WeighKind, (c: Character) => ComponentChildren> = {
  points: () => <PointsIcon size={30} />,
  level: () => <Sprite name="crown" size={30} />,
  gear: (c) => <Sprite name={CLASSES[c.classId].pieces.weapon.icon} size={30} />,
  skills: (c) => <Sprite name={CLASS_SKILLS[c.classId][0]} size={30} />,
  tier: () => <Sprite name="flame" size={30} />,
};

function Choices() {
  const u = ui.meditation!;
  const c = hero(game);
  const problem = meditationProblem(game, u.weigh);
  const towers = TOWER_ORDER.filter((id) => towerOpen(game, id));
  const w = u.weigh;
  const lines = GEAR_LINES[c.classId];
  const skills = CLASS_SKILLS[c.classId];
  const family = (id: string) => [id, ...alterationsOf(id).map((a) => a.id)];
  const toggleLine = (id: string) =>
    chooseWeigh((x) => {
      const all = lines.map((l) => l.id);
      const cur = x.lines ?? all;
      const next = cur.includes(id) ? cur.filter((l) => l !== id) : [...cur, id];
      x.lines = next.length === all.length ? undefined : next;
    });
  const toggleSkill = (id: string) =>
    chooseWeigh((x) => {
      const all = skills.flatMap(family);
      const cur = x.skills ?? all;
      const next = cur.includes(id) ? cur.filter((s) => !family(id).includes(s)) : [...cur, ...family(id)];
      x.skills = next.length === all.length ? undefined : next;
    });
  return (
    <>
      <div class={`med-haze ${u.more ? 'wide' : ''}`} />
      <NameBlock />
      {u.more && (
        <div class="med-fold" role="group" aria-label="More choices">
          <span class="med-label">Keep</span>
          <div class="med-chips">
            <Chip on={!!w.keepGold} icon={<Sprite name="coin" size={18} />} onClick={() => chooseWeigh((x) => void (x.keepGold = x.keepGold ? undefined : game.save.gold))} tip={['Keep gold', `Keep the ${fmtNum(Math.floor(game.save.gold))} gold you hold: a price is paid only from gold earned from now.`]}>
              Gold
            </Chip>
            <Chip on={!!w.keepRares} icon={<Sprite name="star" size={18} />} onClick={() => chooseWeigh((x) => void (x.keepRares = !x.keepRares))} tip={['Keep rares', 'Keep the rares you hold: a capstone rank waits for rares still to drop.']}>
              Rares
            </Chip>
          </div>
          <span class="med-label">Gear lines</span>
          <div class="med-chips small">
            {lines.map((l) => (
              <Chip key={l.id} on={!w.lines || w.lines.includes(l.id)} onClick={() => toggleLine(l.id)}>
                {l.name}
              </Chip>
            ))}
          </div>
          <span class="med-label">Skills</span>
          <div class="med-chips small">
            {skills.map((id) => (
              <Chip key={id} on={!w.skills || w.skills.includes(id)} onClick={() => toggleSkill(id)} tip={[nameOfSkill(id), 'Its ranks and its alterations.']}>
                {nameOfSkill(id)}
              </Chip>
            ))}
          </div>
        </div>
      )}
      <div class="med-choices" role="group" aria-label="What to meditate on">
        <div class="med-head">
          <span class="med-title">Meditate</span>
          <button type="button" class="med-close" aria-label="Close" onClick={() => showMeditationChoices(false)}>
            ✕
          </button>
        </div>

        <span class="med-label">For</span>
        <div class="med-chips">
          {GOAL_WORDS.map((g) => (
            <Chip key={g.id} on={u.goal === g.id} icon={<Sprite name={g.icon} size={18} />} onClick={() => chooseMeditation({ goal: g.id })} tip={[g.name, g.text]}>
              {g.name}
            </Chip>
          ))}
        </div>

        <span class="med-label">In</span>
        <div class="med-chips">
          {towers.map((id) => (
            <Chip key={id} on={u.towerId === id} onClick={() => chooseMeditation({ towerId: id })} tip={[TOWERS[id].name, 'The tower the imagined climbs are in.']}>
              {towerShort(id)}
            </Chip>
          ))}
        </div>

        <span class="med-label">Weigh</span>
        <div class="med-tiles">
          {WEIGH_KINDS.map((kind) => {
            const r = readiness(kind, w);
            const on = w.weigh[kind] && !r.off;
            return (
              <button
                type="button"
                key={kind}
                class={`med-tile ${on ? 'on' : ''} ${r.off ? 'off' : ''}`}
                aria-pressed={on}
                disabled={r.off}
                onClick={() => chooseWeigh((x) => void (x.weigh[kind] = !x.weigh[kind]))}
                {...tipProps(WEIGH_WORDS[kind].name, `${WEIGH_WORDS[kind].text} ${r.off ? 'Nothing of it to weigh now.' : kind === 'points' ? `${r.note} points to place.` : `Ready: ${r.note}.`}`)}
              >
                {WEIGH_ICONS[kind](c)}
                <b>{WEIGH_WORDS[kind].name}</b>
                <small>{r.note}</small>
              </button>
            );
          })}
        </div>

        <div class="med-head">
          <button type="button" class="med-chip more" aria-expanded={u.more} onClick={() => showMoreChoices(!u.more)}>
            {u.more ? 'Fewer choices ▴' : 'More choices ▾'}
          </button>
          <div class="med-chips">
            {DEPTHS.map((d) => (
              <Chip key={d.id} on={u.depth === d.id} onClick={() => chooseMeditation({ depth: d.id })} tip={[d.name, d.text]}>
                {d.name}
              </Chip>
            ))}
          </div>
        </div>

        <button type="button" class="btn med-solid wide" disabled={!!problem} onClick={beginMeditation}>
          Close eyes <small>≈ {SHOW_SECONDS[u.depth]} s</small>
        </button>
        {problem && <p class="med-dim center">{problem}</p>}
      </div>
    </>
  );
}

const nameOfSkill = (id: string) => upgradeName({ kind: 'alter', skill: id }, hero(game)).name;

function Chip({ on, icon, onClick, tip, children }: { on: boolean; icon?: ComponentChildren; onClick: () => void; tip?: [string, string]; children: ComponentChildren }) {
  return (
    <button type="button" class={`med-chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={onClick} {...(tip ? tipProps(tip[0], tip[1]) : {})}>
      {icon}
      {children}
    </button>
  );
}

/** The stages of a meditation: which climbs belong to each, as (why, whether an upgrade is imagined). */
function stageList(m: Meditation): { name: string; text: string; has: (kind: Why['kind'], up: boolean) => boolean }[] {
  const yours = { name: 'Yours', text: 'First: where your climber’s climbs end as they are.', has: (k: Why['kind']) => k === 'start' };
  const sure = { name: 'Make sure', text: 'The best and yours again, on fresh climbs, so luck cannot fool it.', has: (k: Why['kind']) => k === 'final' };
  if (weighsUpgrades(m.config.weigh)) {
    const out = [
      yours,
      { name: 'Each one', text: 'Every upgrade imagined bought, a few climbs each, on the same dice as yours.', has: (k: Why['kind'], up: boolean) => up && k === 'scan' },
      { name: 'Closer', text: 'More climbs for the upgrades that looked best: a few climbs can be lucky.', has: (k: Why['kind'], up: boolean) => up && k === 'close' },
    ];
    if (m.config.weigh.weigh.points) out.push({ name: 'Points', text: 'Where your stat points go: very different splits, then moving points a few at a time.', has: (k: Why['kind'], up: boolean) => !up && k !== 'start' && k !== 'final' });
    return [...out, sure];
  }
  return [
    yours,
    { name: 'Around', text: 'A spread of very different splits of your points.', has: (k: Why['kind']) => k === 'scan' },
    { name: 'Closer', text: 'More climbs for the splits that looked best: a few climbs can be lucky.', has: (k: Why['kind']) => k === 'close' },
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
  const towerId = m.config.towerId;
  const tower = TOWERS[towerId];
  const now = performance.now();
  const final = [...builds.values()].some((t) => t.fresh);
  const goal = m.config.goal;
  const best = bestSoFar(builds, goal);
  const start = builds.get(m.startKey) ?? null;
  const cur = shown ? (builds.get(shown.key) ?? null) : null;
  const curT = cur ? tallyOf(cur, final) : null;
  const topT = best ? tallyOf(best, final) : null;
  const startT = start ? tallyOf(start, final) : null;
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
  const curColor = '#c2bedb';

  // Everything weighed, best first, with yours always on the list.
  const pool = [...builds.values()].filter((t) => tallyOf(t, final));
  const score = (t: Tried) => goalScore(tallyOf(t, final)!, goal);
  const ranked = pool.sort((a, b) => score(b) - score(a));
  let board = ranked.slice(0, 8);
  if (start && !board.includes(start)) board = [...board.slice(0, 7), start];
  const means = board.map(score);
  const lowest = Math.min(...means, Infinity);
  const highest = Math.max(...means, 0);
  const lo = goal === 'depth' ? Math.max(0, Math.floor(lowest - 1)) : Math.max(0, lowest - (highest - lowest) * 0.25 - highest * 0.02);
  const hi = goal === 'depth' ? Math.max(lo + 2, Math.ceil(highest + 1)) : Math.max(lo + 1, highest + (highest - lowest) * 0.25 + highest * 0.02);
  const xOf = (d: number) => ((Math.max(lo, Math.min(hi, d)) - lo) / (hi - lo)) * 110;

  const stages = stageList(m);
  const stageAt = Math.max(
    0,
    stages.findIndex((s) => s.has(shown?.why.kind ?? 'start', !!cur?.up)),
  );
  const elapsed = (now - m.startedAt) / 1000;
  const showing = m.log.length ? (p.upTo / m.log.length) * (m.result ? 1 : m.progress) : 0;
  const pace = SHOW_SECONDS[m.config.depth];
  const searchLeft = m.result ? 0 : m.progress > 0.04 ? (elapsed * (1 - m.progress)) / m.progress : null;
  const left = searchLeft === null ? null : Math.max(searchLeft, pace - elapsed);
  const leftText = left === null ? '…' : left < 50 ? `≈ ${Math.max(5, Math.round(left / 5) * 5)} s` : `≈ ${Math.round(left / 60)} min`;
  const label = (t: Tried) => (t.up ? upText(t.up, c) : t.key === m.startKey ? 'Yours' : splitText(t.points));
  const icon = (t: Tried, size: number) => (t.up ? <Sprite name={upIcon(t.up, c)} size={size} /> : <PointsIcon size={size} />);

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
              <span class={curF[i] || topF[i] ? 'lit' : ''}>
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
            src={look.ghost}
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
        {cur?.up ? (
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
            <>
              <span class="from">{goalText(goal, towerId, goalScore(startT, goal))}</span>
              <span class="arrow">→</span>
              <span class="to">{goalText(goal, towerId, goalScore(curT, goal))}</span>
            </>
          ) : (
            curT && <span class="from">{goalText(goal, towerId, goalScore(curT, goal))}</span>
          )}
          {verdict && now - verdict.at < 900 && (
            <span key={verdict.at} class={`med-tag ${verdict.good ? '' : 'dim'}`}>
              {verdict.good ? 'Best' : 'Not better'}
            </span>
          )}
        </div>
      </div>

      {/* Right: everything weighed */}
      <div class="med-right">
        <div class="med-head">
          <span class="med-head-small">
            Weighed <Ask title="Weighed" text="Everything weighed so far, best first. The glow is how sure: more climbs, a tighter glow. Blue is yours." />
          </span>
          <span class="med-dim">
            {builds.size} · {fmtNum(p.climbs)} climbs
          </span>
        </div>
        {board.map((t) => {
          const tl = tallyOf(t, final)!;
          const d = goalScore(tl, goal);
          const w = goalSpread(tl, goal);
          const isStart = t.key === m.startKey;
          const isBest = best?.key === t.key;
          const color = isStart ? '#6c9bf0' : isBest ? look.accent : '#9a94c4';
          return (
            <div key={t.key} class={`med-wrow ${isBest || isStart ? 'lit' : ''} ${shown?.key === t.key ? 'cur' : ''}`}>
              {icon(t, 20)}
              <span class="label" style={css({ color: isStart ? '#84abf2' : isBest ? look.hi : '#c2bedb' })}>
                {label(t)}
              </span>
              <span class="med-bar">
                <i class="axis" />
                <i class="halo" style={css({ left: Math.round(xOf(d - w)), width: Math.max(4, Math.round(xOf(d + w) - xOf(d - w))), background: color, boxShadow: `0 0 12px ${color}` })} />
                <i class="mark" style={css({ left: Math.round(xOf(d)) - 2, background: color, boxShadow: `0 0 10px ${color}` })} />
              </span>
              <b style={css({ color })}>{goalText(goal, towerId, d)}</b>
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

/**
 * The answer: the upgrade worth the most, big, with where the climb ends now
 * and with it; the points, if moving them helps; and every upgrade weighed,
 * best worth first, a row a tap that opens it in the Upgrades window. Kept, it
 * says what was bought since and marks the rest as maybe moved.
 */
function AnswerView({ answer, goal, towerId, weigh, kept }: { answer: Answer; goal: Goal; towerId: string; weigh: WeighChoices; kept: Kept | null }) {
  const c = hero(game);
  const { width, height } = ui.layout;
  const named = kept ? kept.then : c;
  const since = kept ? sinceKept(kept) : null;
  const stale = !!since && (since.bought.length > 0 || since.points);
  const [s0] = goalFigure(answer.start, goal);
  const fig = (v: number) => goalText(goal, towerId, v);
  const rows = answer.rows;
  const top = stale ? null : (rows.find((r) => r.better) ?? null);
  const pts = answer.points;
  const ptsBetter = !stale && !!pts && pts.better && POINT_IDS.some((s) => pts.points[s] !== c.points[s]);
  const ptsTo = pts ? goalFigure(pts.best, goal)[0] : s0;
  const ptsFrom = pts ? goalFigure(pts.start, goal)[0] : s0;
  const upgrades = weighsUpgrades(weigh);
  const nothingToBuy = upgrades && !rows.length && !answer.out.length;

  if (!stale && !top && !ptsBetter)
    return (
      <StateView
        icon={<PointsIcon size={56} />}
        big={nothingToBuy ? 'Nothing left to buy' : 'Nothing beats now'}
        small={`${fig(s0)} · every change is within luck`}
        buttons={
          <>
            <button type="button" class="btn med-solid" onClick={() => showMeditationChoices(true)}>
              Again
            </button>
            <RiseButton />
          </>
        }
      />
    );

  const head = kept
    ? `Last meditation · ${minutesAgo(kept.at)}`
    : answer.early
      ? `Woken early · ${fmtNum(answer.climbs)} climbs`
      : top && top.wait > 30
        ? 'Nothing ready soon'
        : `${c.name} wakes`;
  const again = (solid: boolean) => (
    <button type="button" class={solid ? 'btn med-solid' : 'med-chip'} onClick={() => showMeditationChoices(true)} {...tipProps('Again', 'Meditate again, with the choices as they were.')}>
      Again
    </button>
  );
  const pointsButton = (solid: boolean) => (
    <button type="button" class={solid ? 'btn med-solid' : 'med-chip on'} onClick={useMeditationPoints} {...tipProps('Use these points', 'Places the points as found and opens the Character page. Points move freely, so it can be undone.')}>
      Use
    </button>
  );

  const listTop = stale ? 200 : top && ptsBetter ? 330 : 260;
  const listW = Math.min(1100, width - 220);
  const listH = height - listTop - 24;
  return (
    <>
      <div class="med-veil deep" />
      <div class="med-answer">
        <span class="med-head-small">{head}</span>
        {stale ? (
          <>
            <span class="med-tag dim" {...tipProps('Since', 'Bought since this answer was found. The rest may have moved: meditate again to be sure.')}>
              Since: {[...since!.bought, ...(since!.points ? ['points moved'] : [])].join(' · ')}
            </span>
            <div class="med-buttons">
              {again(true)}
              <RiseButton />
            </div>
          </>
        ) : top ? (
          <>
            <div class="med-big">
              <Sprite name={upIcon(top.up, named)} size={44} />
              <span>{upText(top.up, named)}</span>
            </div>
            <div class="med-fromto large">
              <span class="from">{fig(s0)}</span>
              <span class="arrow">→</span>
              <span class="to">{fig(top.figure)}</span>
              <span class={`med-tag ${top.wait === 0 ? '' : 'dim'}`}>{waitText(top.wait)}</span>
            </div>
            <div class="med-buttons">
              <button type="button" class="btn med-solid" onClick={() => showUpgrade(top.up)} {...tipProps('Show', 'Opens it in the Upgrades window, where it is bought.')}>
                Show
              </button>
              {again(false)}
              <RiseButton />
            </div>
          </>
        ) : (
          <>
            <div class="med-big">
              <PointsIcon size={44} />
              <span>Points</span>
            </div>
            <BuildGlyphs points={pts!.points} against={c.points} />
            <div class="med-fromto large">
              <span class="from">{fig(ptsFrom)}</span>
              <span class="arrow">→</span>
              <span class="to">{fig(ptsTo)}</span>
            </div>
            <div class="med-buttons">
              {pointsButton(true)}
              {again(false)}
              <RiseButton />
            </div>
          </>
        )}
      </div>
      {top && ptsBetter && (
        <div class="med-ptsrow" style={css({ left: Math.round(width / 2 - 330), top: 250 })}>
          <PointsIcon size={26} />
          <span class="med-name-cell">Points</span>
          <span class="med-dim">{pointsMoved(pts!.points, c.points)}</span>
          <span class="to">
            {fig(ptsFrom)} → {fig(ptsTo)}
          </span>
          {pointsButton(false)}
        </div>
      )}
      {(rows.length > 0 || answer.out.length > 0) && (
        <UpgradeList answer={answer} goal={goal} towerId={towerId} named={named} stale={stale} kept={kept} style={{ left: Math.round(width / 2 - listW / 2), top: listTop, width: listW, maxHeight: listH }} />
      )}
    </>
  );
}

/** Every upgrade weighed, best worth first, then those a climb here never pays for. A row is one tap: it opens the upgrade in the Upgrades window. */
function UpgradeList({
  answer,
  goal,
  towerId,
  named,
  stale,
  kept,
  style,
}: {
  answer: Answer;
  goal: Goal;
  towerId: string;
  named: Character;
  stale: boolean;
  kept: Kept | null;
  style: Record<string, number>;
}) {
  const c = hero(game);
  const [s0, se] = goalFigure(answer.start, goal);
  const rows: (UpgradeRow | { up: Upgrade; need: string })[] = [...answer.rows, ...answer.out];
  const played = answer.rows;
  const values = [s0 - se, s0 + se, ...played.flatMap((r) => [r.figure - r.error, r.figure + r.error])];
  const lowest = Math.min(...values);
  const highest = Math.max(...values);
  const pad = (highest - lowest) * 0.08 || 1;
  const lo = goal === 'depth' ? Math.max(0, Math.floor(lowest)) : Math.max(0, lowest - pad);
  const hi = goal === 'depth' ? Math.max(lo + 1, Math.ceil(highest)) : highest + pad;
  const barW = Math.max(140, style.width - 720);
  const x = (v: number) => ((Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * barW;
  const bestWorth = Math.max(1e-9, ...played.filter((r) => r.better).map((r) => r.worth));
  const topKey = stale ? null : played.find((r) => r.better);
  return (
    <div class="med-list" style={css({ ...style, '--bar': `${barW}px` })}>
      <div class="med-lrow head">
        <span />
        <span class="med-label">Upgrade</span>
        <span class="med-label">
          Climb ends <Ask title="Where the climb ends" text={`With the upgrade bought, against yours now (the blue tick). The glow is how sure: about 95% of the time the true figure is inside it.`} />
        </span>
        <span class="med-label">Wait</span>
        <span class="med-label">
          Worth <Ask title="Worth" text="How far it gets you for the wait: its gain over the minutes until it can be paid, plus a climb. Dots are against the best in the list. A dash: no better than yours beyond luck." />
        </span>
        <span />
      </div>
      {rows.map((r) => {
        const isRow = 'figure' in r;
        const bought = kept ? boughtSince(r.up, kept.then, c) : false;
        const isTop = r === topKey;
        const col = isTop ? 'var(--acc)' : bought ? '#5d5784' : '#9a94c4';
        const dots = isRow && r.better && r.worth > 0 ? Math.max(1, Math.round((5 * r.worth) / bestWorth)) : 0;
        return (
          <button type="button" key={JSON.stringify(r.up)} class={`med-lrow ${isTop ? 'top' : ''} ${bought ? 'bought' : ''} ${stale && !bought ? 'stale' : ''}`} onClick={() => showUpgrade(r.up)}>
            <Sprite name={upIcon(r.up, named)} size={26} />
            <span class="med-name-cell">{upText(r.up, named)}</span>
            <span class="med-bar">
              <i class="axis" />
              <i class="from" style={css({ left: Math.round(x(s0)) })} />
              {isRow && !bought && (
                <>
                  <i class="halo" style={css({ left: Math.round(x(r.figure - r.error)), width: Math.max(4, Math.round(x(r.figure + r.error) - x(r.figure - r.error))), background: col, boxShadow: `0 0 12px ${col}` })} />
                  <i class="mark" style={css({ left: Math.round(x(r.figure)) - 2, background: col })} />
                </>
              )}
              <b class="fig">{bought ? '✓ bought' : isRow ? `${stale ? '~' : ''}${goalText(goal, towerId, r.figure)}` : '—'}</b>
            </span>
            <span class={`wait ${isRow && r.wait === 0 ? 'now' : ''}`}>{bought ? '' : isRow ? waitText(r.wait) : r.need}</span>
            <span class="worth" style={css({ color: col })}>
              {bought ? '' : dots ? '●'.repeat(dots) : '–'}
            </span>
            <span class="chev">›</span>
          </button>
        );
      })}
    </div>
  );
}

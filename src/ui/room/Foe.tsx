/**
 * The enemy in the room as the fight goes: its place, name plate, health and what is
 * being done to it, and its figure's moves (FoeFigure). Redrawn every frame the climb
 * moves; the enemy that just fell, and the `?crowd=N` stand-ins, beside it.
 */

import { useContext, useRef } from 'preact/hooks';
import type { Enemy, Run } from '../../game/types';
import { CROWD } from '../../render/flags';
import { FOE_RIGS } from '../../render/foes';
import { foeLook } from '../../render/looks';
import { STOOD_MS } from '../../render/scene';
import { game, tipProps, toMonster, ui, useFrame } from '../../store';
import { moonTip } from '../moonWords';
import { WINDUP, enemyLeftOf, enemySizeOf, fightBegun, foeStatusWords, foesOf, isDown } from '../climbView';
import { Bar } from '../common';
import { packPlate } from '../floats';
import { dmgText, hpText } from '../lens';
import { css } from '../css';
import { FoeFigure } from '../FoeFigure';
import { SceneContext } from '../SceneLayer';
import { FOE_PARTS } from '../sprites';

/** An enemy's health bar colour, as its plate shows it: the Upgrades window's live strip uses the same (ux T14g). */
export function foeBarColor(e: { tainted?: boolean; boss?: boolean; elite?: boolean }): string {
  return e.tainted ? '#b054ff' : e.boss ? '#ffb84a' : e.elite ? '#ff5d6c' : '#6fdc5c';
}

/* An enemy's place in the room, from its look (render/looks.ts). The usual place is in styles.css. */
/**
 * Where the enemy's box stands: lifted for a flyer (.enemy-wrap is 60px off the room's bottom), and behind the one in
 * front in a pack (which stands under the front one: `.behind` in styles.css).
 */
function liftStyle(type: string, e: { boss?: boolean; elite?: boolean }, slot = 0, count = slot + 1) {
  const lift = foeLook(type).lift;
  if (!lift && !slot) return undefined;
  return css({ ...(lift ? { bottom: 60 + lift } : {}), ...(slot ? { left: enemyLeftOf(e, slot, count) } : {}) });
}
/** Where its name plate sits, if not the usual 100% + 10px over it. */
function plateStyle(type: string) {
  const plate = foeLook(type).plate;
  return plate ? { bottom: `calc(${plate[0] * 100}% + ${plate[1]}px)` } : {};
}
/** Its shadow stays on the floor under a flyer (the usual shadow is 8px under the box). */
function shadowStyle(type: string) {
  const lift = foeLook(type).lift;
  return lift ? { bottom: -8 - lift } : {};
}

/** How the enemy moves now: the state words FoeFigure reads, the attack under way and its count. */
function foeMoves(run: Run, e: Enemy) {
  // It winds up just before each attack, and attacks alternate between two forms. One of a pack behind the one in
  // front counts its own.
  const front = e === run.enemy;
  const attacks = front ? run.enemyAttackSeq : (e.swings ?? 0);
  // A charged blow (Anchor Throw, Stare) winds up the whole time it charges.
  const windup = run.phase === 'fight' && e.stun <= 0 && (!!e.charging || e.timer < Math.min(WINDUP, e.interval * 0.3));
  // (the canvas draws the ice, flames, drips and stars on the enemy itself)
  const state = [windup ? 'windup' : '', windup && attacks % 2 ? 'alt' : '', e.elite ? 'elite' : '', e.tainted && !e.final ? 'tainted' : '', e.moon ? 'moon-touched' : '', e.stun > 0 ? 'stunned' : '', e.stun > 0 && isDown(e) ? 'slipped' : '', e.blind ? 'creamed' : '', e.swung === 'wide' ? 'wide' : '', e.swung === 'cushion' ? 'startled' : '', e.slow > 0 ? 'slowed' : '', e.frozen > 0 ? 'frozen' : '', e.burn ? 'burning' : '', e.open > 0 ? 'wounded' : '', e.charging ? 'charging' : '', (e.stone ?? 0) > 0 ? 'stone' : ''].join(' ');
  const act = attacks > 0 ? (attacks % 2 ? 'attack' : 'attack-b') : null;
  // its moon move, when the last one made in the room was its own
  const mine = e.uid !== undefined && run.moonBy?.uid === e.uid;
  return { state, act, actId: attacks, hurtId: front ? run.enemyHurtSeq : (e.hurts ?? 0), moonId: mine ? (run.moonSeq ?? 0) : 0, moonLanded: mine && !!run.moonBy?.landed };
}

/**
 * The enemy being fought, or with `uid` one of a pack (which follows its member as it steps up to the front). Its
 * parent gives it a new key for every enemy, so each one arrives afresh.
 */
export function FoeSpot({ uid }: { uid?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const scene = useContext(SceneContext);
  // Its parent keys it by enemy, so this is when this one arrived, as its figure's entrance counts it.
  const born = useRef(performance.now());
  // It fought here before the room came into view: it makes no entrance now, and its plate is up.
  const stands = useRef(false);
  // Drawn before: an entrance it has begun goes on, whatever was over the room for a moment.
  const met = useRef(false);
  useFrame(box);
  const run = game.run!;
  const foes = foesOf(run);
  const slot = uid === undefined ? 0 : foes.findIndex((x) => x.uid === uid);
  const e = slot < 0 ? null : foes[slot];
  if (!e) return null;
  const moves = foeMoves(run, e);
  const now = performance.now();
  // The plate waits for the figure to land (playtest round 3: a slime still on the ceiling with its plate and stars
  // on the floor); entrances run in real time.
  const enter = FOE_RIGS[e.type]?.enter;
  const coming = !!enter && now - born.current < (enter.dur + enter.delay) * 1000;
  const fought = uid === undefined ? moves.hurtId > 0 || moves.actId > 0 : fightBegun(run);
  const away = !!scene?.wasAway(now);
  if (fought && !(met.current && coming) && away) stands.current = true;
  met.current = true;
  const entering = coming && !stands.current;
  const size = enemySizeOf(e);
  const plate = packPlate(foes, slot, ui.layout.portrait);
  // What is being done to the enemy, for the line under its health.
  const status = foeStatusWords(run, e);
  return (
    // The tip is on the whole enemy, its figure and plate both (Blood Moon round 2, Ada hovered the body): what it is,
    // and a moon-touched monster's move (QA systems 2.6).
    <div ref={box} {...(e.final ? {} : foeTip(e))} {...(e.final ? {} : { role: 'button', 'data-track': 'room-enemy', onClick: () => toMonster(e.type, run.towerId) })} class={`enemy-wrap ${e.type} ${e.elite ? 'elite' : ''} ${e.boss ? 'boss' : ''} ${entering ? 'entering' : ''} ${stands.current ? 'stands' : ''} ${slot ? 'behind' : ''} ${slot % 2 ? 'raised' : ''} ${foes.length > 1 ? 'in-pack' : ''}`} style={liftStyle(e.type, e, slot, foes.length)}>
      <div class="plate" style={css({ width: e.boss ? 176 : plate.width, marginLeft: e.boss ? 0 : plate.aside, ...plateStyle(e.type) })}>
        {/* The final boss's name, its health and what is being done to it are the plate over the room (`BossPlate`). */}
        {!e.final && (
          <>
            <div class="row-between plate-text shadowed">
              <span>{e.name}</span>
              {foes.length === 1 && <span>{dmgText(Math.max(0, e.hp))}</span>}
            </div>
            {/* In a pack the health figure stands in the bar, so the name has the whole row (Blood Moon round 2, Ada: "CHAINED M…"). */}
            {foes.length > 1 ? (
              <div class="plate-hp">
                <Bar value={e.hp} max={e.maxHp} color={foeBarColor(e)} class="hp" ghost back={away} />
                <span class="plate-text">{dmgText(Math.max(0, e.hp))}</span>
              </div>
            ) : (
              <Bar value={e.hp} max={e.maxHp} color={foeBarColor(e)} class="hp" ghost back={away} />
            )}
          </>
        )}
        {!e.final && status.length > 0 && <div class="plate-text shadowed status-tag">{status.join(' · ')}</div>}
      </div>
      <div class="shadow" style={css({ width: size * 0.8, ...shadowStyle(e.type) })} />
      <FoeFigure type={e.type} size={size} label={e.name} slot={slot} count={foes.length} stands={stands.current} {...moves} />
    </div>
  );
}

/** The tip on an enemy: its name and kind, how hard and how often it strikes, and its moon move if it has one. */
function foeTip(e: Enemy) {
  const moon = moonTip(e);
  const kind = e.boss ? 'The tower\'s boss' : e.elite ? 'An elite: tougher and harder-hitting than its kind' : 'A monster of this tower';
  const blows = `Strikes for about ${hpText(e.power)} every ${e.interval.toFixed(1)} s.`;
  return tipProps(moon ? `${e.name} · ${moon.title}` : e.name, `${kind}${e.tainted ? ', tainted' : ''}. ${blows}${moon ? `\n${moon.body}` : ''}\nPress for its page in the Bestiary.`);
}

/** The enemy that just fell, playing its death. Nothing about it changes once it starts. */
export function DyingFoe({ foe }: { foe: NonNullable<Run['dying']> }) {
  const run = game.run!;
  // How long ago, in seconds. The climb's clock stands still once the climber has won or fallen: its fall is over then.
  const fell = run.phase === 'victory' || run.phase === 'dead' ? STOOD_MS / 1000 : (run.time - foe.at) / game.save.speed;
  return (
    <div class={`enemy-wrap dying ${foe.type} ${foe.elite ? 'elite' : ''} ${foe.boss ? 'boss' : ''}`} style={liftStyle(foe.type, foe, foe.slot, foesOf(run).length + 1)}>
      <FoeFigure type={foe.type} size={enemySizeOf(foe)} state={`dying ${foe.elite ? 'elite' : ''}`} slot={foe.slot} fell={fell} />
    </div>
  );
}

/** ?crowd=N cycles through every kind of enemy, so measuring covers all of their moves. */
const CROWD_TYPES = Object.keys(FOE_PARTS);

/** `?crowd=N` stand-ins, moving as the enemy being fought does (for measuring how drawing scales). */
export function Crowd() {
  const box = useRef<HTMLDivElement>(null);
  useFrame(box);
  const run = game.run!;
  const e = run.enemy;
  if (!e) return null;
  const moves = foeMoves(run, e);
  return (
    <div ref={box} class="crowd" aria-hidden="true">
      {Array.from({ length: CROWD }, (_, i) => (
        <div key={i} class="crowd-one" style={css({ left: 20 + ((i * 67) % 760), top: 10 + Math.floor((i * 67) / 760) * 64 })}>
          <FoeFigure type={CROWD_TYPES[i % CROWD_TYPES.length]} size={96} {...moves} />
        </div>
      ))}
    </div>
  );
}

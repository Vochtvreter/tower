/**
 * The room (zoomed-in) view: the framed scene with its scenery, enemies' boxes,
 * plates, the canvas, the feed and the minimap.
 */

import { useRef } from 'preact/hooks';
import { CLASSES, SKILLS, SKILL_ROWS, TOWERS, floorRuns } from '../game/data';
import { chosenIn, currentRoom, hero } from '../game/sim';
import { changeCount, game, heroStatsNow, setCamera, ui } from '../store';
import { Keep } from './Hold';
import { ROOM_H, ROOM_W } from './stage';
import { FoeFigure } from './FoeFigure';
import { Bar, SkillTile, fmt } from './common';
import { useReplay } from './replay';
import { FOE_PARTS, Sprite, iconOf } from './sprites';
import { css } from './css';
import { CROWD } from '../render/flags';
import { MOVE_LOOKS, foeLook, shakingMove } from '../render/looks';
import { SceneLayer } from './SceneLayer';
import { FxLayer } from './FxLayer';
import { WINDUP, enemySizeOf, heroView } from './climbView';
import { CHAIN, LIGHT_PICS, ROOM_SETS, dressFor } from './scenery/sets';
import type { LightAt, LightKind, Prop } from './scenery/sets';

/**
 * The room is drawn as a framed scene (ROOM_W x ROOM_H) in the middle of the
 * stage, with its readouts around it rather than on top of it. On a bigger
 * stage the scene is zoomed in quarter steps; the readouts keep their size
 * and only get wider. Characters are drawn at whole multiples of their pixel
 * grid (32 units) so every pixel stays square.
 *
 * The climber is authored at 1.5x this scale (a 144px climber) and its
 * plate and shadow sit inside `.authored`, which shrinks them to fit. Every
 * figure, effect and floating number is painted on the room's one canvas
 * (FxLayer); the DOM here is the scenery, the plates and the shadows.
 */
/** ?crowd=N cycles through every kind of enemy, so measuring covers all of their moves. */
const CROWD_TYPES = Object.keys(FOE_PARTS);

/** A piece of the room's dressing on the wall (scenery/sets.ts), with the tower's sign in it if it carries one. */
function PropView({ p, sign }: { p: Prop; sign: string }) {
  const style = css({
    left: p.x,
    top: p.y,
    width: p.w,
    height: p.h,
    backgroundImage: `var(--sc-${p.pic})`,
    backgroundSize: p.tile ? `${p.tile[0]}px ${p.tile[1]}px` : undefined,
    backgroundRepeat: p.tile ? 'repeat' : undefined,
    paddingTop: p.sign,
  });
  return (
    <div class={p.flip ? 'prop flip' : 'prop'} style={style}>
      {p.sign !== undefined && <Sprite name={sign} size={32} />}
    </div>
  );
}

/**
 * A light: a torch on the wall, a lantern on its chain, a brazier on the
 * floor or a crystal in the air, and the glow it throws. The glow and any
 * flame animate, so each sits in a box that clips it: the browser then knows
 * they cannot cover anything outside that box, and does not lift the rest of
 * the room into layers of its own.
 */
function LightView({ kind, at }: { kind: LightKind; at: LightAt }) {
  const { pic, w, h } = LIGHT_PICS[kind];
  const cx = at.x + w / 2;
  const cy = kind === 'torch' ? at.y + 12 : kind === 'brazier' ? at.y - 8 : at.y + h * 0.55;
  const from = at.from ?? 24;
  return (
    <>
      <div class="glow-box" style={css({ left: cx - 120, top: cy - 120 })}>
        <div class="glow" />
      </div>
      {kind === 'lantern' && <div class="lamp-chain" style={css({ left: at.x + 9, top: from, width: CHAIN.w, height: at.y - from })} />}
      {kind === 'torch' ? (
        <div class="wall-torch" style={css({ left: at.x, top: at.y })}>
          <div class="flame-box">
            <Sprite name="flame" size={32} class="flick" />
          </div>
          <div class="sconce" />
        </div>
      ) : (
        <div class={`fixture light-${kind}`} style={css({ left: at.x, top: at.y, width: w, height: h, backgroundImage: `var(--sc-${pic})` })}>
          {kind === 'brazier' && (
            <div class="flame-box">
              <Sprite name="flame" size={32} class="flick" />
            </div>
          )}
        </div>
      )}
    </>
  );
}

function Minimap() {
  const run = game.run!;
  const tower = TOWERS[run.towerId];
  const count = tower.floors.length;
  return (
    <button type="button" class="minimap" onClick={() => setCamera('tower')} aria-label={`Tower map: floor ${run.floor + 1} of ${count}. Zoom out.`}>
      {tower.floors
        .map((floor, i) => ({ floor, i }))
        .reverse()
        .map(({ floor, i }) => {
          const cls = i === run.floor ? 'now' : i < run.floor ? 'done' : i < run.beatenBefore ? 'beaten' : i === count - 1 ? 'boss' : '';
          // A floor can be several separate stretches (two spires and a bridge).
          return (
            <span key={i} class="mini-row" style={css({ height: i === count - 1 ? 10 : 5 })}>
              {floorRuns(floor).map(([a, b]) => (
                <i key={a} class={cls} style={css({ left: (a - 1) * 9, width: (b - a + 1) * 9 })} />
              ))}
            </span>
          );
        })}
      <b>
        Floor {run.floor + 1} / {count}
      </b>
    </button>
  );
}


/* An enemy's place in the room, from its look (render/looks.ts). The usual place is in styles.css. */
/** Where the enemy's box stands: lifted for a flyer (.enemy-wrap is 60px off the room's bottom). */
function liftStyle(type: string) {
  const lift = foeLook(type).lift;
  return lift ? css({ bottom: 60 + lift }) : undefined;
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

export function RoomView() {
  const run = game.run!;
  const tower = TOWERS[run.towerId];
  const floor = tower.floors[run.floor];
  const room = currentRoom(run);
  const c = hero(game);
  const stats = heroStatsNow();
  const speed = game.save.speed;
  const e = run.enemy;
  // The Beacon's rule: the sea mends an enemy that is not seared, burning or wounded.
  const mending = (x: NonNullable<typeof e>) => tower.rule === 'mending' && x.hp < x.maxHp && !x.burn && x.open <= 0 && (x.sear ?? 0) <= 0;

  const lastRoom = run.room === floor.rooms.length - 1;
  const hasLadder = lastRoom && run.floor < tower.floors.length - 1;
  const bridge = room.type === 'bridge';
  const dress = dressFor(tower.theme, room.type);
  const set = ROOM_SETS[tower.theme];
  const sceneKey = `${game.save.runCount}-${run.floor}-${run.room}`;

  const remaining = (e ? 1 : 0) + run.queue.length;
  const defeated = run.roomTotal - remaining;
  const cleared = run.roomTotal > 0 && remaining === 0;

  const view = heroView(run, c, stats);
  const heroMove = view.move === 'walk-out' && view.alt ? 'walk-out alt' : view.move;
  const timed = view.timed;
  const enemySize = enemySizeOf(e ?? {});
  const leveled = view.leveled;
  const fighting = run.phase === 'fight';

  // Heavy moves jolt the room (the canvas moves the enemies with it, see FxLayer).
  const heavy = shakingMove(run);
  const shaker = useRef<HTMLDivElement>(null);
  useReplay(shaker, 'data-shake', heavy ? heavy.kind : null, heavy ? heavy.id : 0);

  // The enemy: it winds up just before each attack, and attacks alternate between two forms.
  const attacks = run.enemyAttackSeq;
  const windup = !!e && fighting && e.stun <= 0 && e.timer < Math.min(WINDUP, e.interval * 0.3);
  // What is being done to the enemy, for the line under its health.
  const foeStatus = !e ? [] : [e.frozen > 0 ? 'Frozen' : e.stun > 0 ? 'Stunned' : '', e.slow > 0 ? 'Slowed' : '', e.open > 0 ? 'Wounded' : '', e.weak > 0 ? 'Cowed' : '', e.burn ? 'Burning' : '', mending(e) ? 'Mending' : ''].filter(Boolean);
  // (the canvas draws the ice, flames, drips and stars on the enemy itself)
  const foeState = e ? [windup ? 'windup' : '', windup && attacks % 2 ? 'alt' : '', e.elite ? 'elite' : '', e.stun > 0 ? 'stunned' : '', e.slow > 0 ? 'slowed' : '', e.frozen > 0 ? 'frozen' : '', e.burn ? 'burning' : '', e.open > 0 ? 'wounded' : ''].join(' ') : '';
  const foeAct = attacks > 0 ? (attacks % 2 ? 'attack' : 'attack-b') : null;

  // The Bell Warden shakes the room: when it lands, slams and tolls.
  const quaker = useRef<HTMLDivElement>(null);
  const quake = e && e.boss ? (attacks === 0 ? 'land' : attacks % 2 ? 'slam' : 'toll') : null;
  useReplay(quaker, 'data-quake', quake, attacks + 1);

  // The feed keeps the moments worth a glance; blows and ordinary kills are in the scene and the tallies.
  const highlights = run.log.filter((line) => line.tone !== 'plain' && !line.minor).slice(-3);

  let status = '';
  if (run.phase === 'intro' || run.phase === 'gate') status = run.phase === 'gate' ? 'Waiting at the gate' : 'Setting off';
  else if (run.phase === 'climb') status = `Climbing to floor ${run.floor + 2}`;
  else if (run.phase === 'loot') status = 'Opening the chest';
  else if (bridge) status = 'Crossing the bridge';
  else if (run.phase === 'walk') status = 'Moving on';
  else if (cleared) status = 'Room cleared';
  else if (run.roomTotal > 0) status = `Enemy ${Math.min(defeated + 1, run.roomTotal)} of ${run.roomTotal}`;

  const zoom = ui.layout.roomZoom;

  return (
    <div class={`room-view type-${room.type} theme-${tower.theme}`} style={css({ '--gs': String(speed) })}>
      <div class="room-board" style={css({ width: ROOM_W * zoom })}>
        {/* The title, steps and pips change with the room and each kill, not every frame. */}
        <Keep deps={[sceneKey, run.roomTotal, defeated, e ? e.type : '', run.queue.map((q) => q.type).join(), status, changeCount()]}>
          <div class="room-plate">
            <div class="room-title">
              <span class="pix16b shadowed">
                Floor {run.floor + 1} · {room.name}
              </span>
              <span class="room-steps" role="img" aria-label={`Room ${run.room + 1} of ${floor.rooms.length} on this floor`}>
                {floor.rooms.map((_, i) => (
                  <i key={i} class={i < run.room ? 'done' : i === run.room ? 'now' : ''} />
                ))}
                <b class={run.floor === tower.floors.length - 1 ? 'boss' : ''}>{run.floor === tower.floors.length - 1 ? 'Top floor' : `then floor ${run.floor + 2}`}</b>
              </span>
            </div>
            <div class="enemy-pips">
              {run.roomTotal > 0 &&
                Array.from({ length: run.roomTotal }, (_, i) => {
                  const done = i < defeated;
                  const now = !done && i === defeated && !!e;
                  const upcoming = !done && !now ? run.queue[i - defeated - (e ? 1 : 0)] : undefined;
                  const type = now ? e!.type : upcoming ? upcoming.type : 'skull';
                  return (
                    <div key={i} class={`pip ${done ? 'done' : ''} ${now ? 'now' : ''}`}>
                      <Sprite name={done ? 'skull' : iconOf(type)} size={done ? 16 : 32} />
                    </div>
                  );
                })}
              <span class="soft">{status}</span>
            </div>
          </div>
        </Keep>

        <div class="room-frame-box" style={css({ height: ROOM_H * zoom })}>
          <div class="room-frame" style={css({ transform: `scale(${zoom})` })}>
            <SceneLayer>
            <div class="shaker" ref={shaker} style={heavy ? css({ '--shake-delay': `${MOVE_LOOKS[heavy.kind].shake}s` }) : undefined}>
              <div class="quaker" ref={quaker}>
                <div class="scene" key={sceneKey}>
                  {/* The scenery only changes with the room (and the chest, once opened). */}
                  <Keep deps={[sceneKey, room.type, tower.theme, run.phase === 'fight', hasLadder, changeCount()]}>
                    {bridge && (
                      <>
                        <div class="bridge-sky" />
                        <div class="bridge-spire left" />
                        <div class="bridge-spire right" />
                        <div class="bridge-rope" />
                        <div class="bridge-deck" />
                      </>
                    )}
                    {!bridge && <div class="ceiling" />}
                    {!bridge && <div class="floor" />}
                    {!bridge && dress.props.map((p, i) => <PropView key={i} p={p} sign={set.sign} />)}
                    {!bridge && dress.lights.map((at, i) => <LightView key={`l${i}`} kind={set.light} at={at} />)}
                    {!bridge && dress.bell && (
                      <div class="hung-bell">
                        <div class="rope" />
                        <Sprite name="bell" size={96} />
                      </div>
                    )}
                    {!bridge && <div class="pillar left" />}
                    {!bridge && <div class="pillar right" />}
                    {!bridge && <div class={`doorway ${room.type === 'gate' ? 'gate' : ''}`} />}
                    {bridge ? null : hasLadder ? (
                      <>
                        <div class="hatch" />
                        <div class="room-ladder" />
                        <div class="sign">To floor {run.floor + 2}</div>
                      </>
                    ) : (
                      room.type !== 'boss' && <div class="doorway exit" />
                    )}
                    {room.type === 'treasure' && (
                      <div class={`big-chest ${run.phase === 'fight' ? '' : 'open'}`}>
                        <Sprite name={run.phase === 'fight' ? 'chest' : 'chestOpen'} size={64} />
                      </div>
                    )}
                  </Keep>

                  {e && (
                    <div class={`enemy-wrap ${e.type} ${e.elite ? 'elite' : ''} ${e.boss ? 'boss' : ''}`} key={`${sceneKey}-${run.roomIndex}`} style={liftStyle(e.type)}>
                      <div class="plate" style={css({ width: e.boss ? 176 : 124, ...plateStyle(e.type) })}>
                        <div class="row-between plate-text shadowed">
                          <span>{e.name}</span>
                          <span>{Math.max(0, Math.ceil(e.hp))}</span>
                        </div>
                        <Bar value={e.hp} max={e.maxHp} color={e.boss ? '#ffb84a' : e.elite ? '#ff5d6c' : '#6fdc5c'} class="hp" ghost />
                        {foeStatus.length > 0 && <div class="plate-text shadowed status-tag">{foeStatus.join(' · ')}</div>}
                      </div>
                      <div class="shadow" style={css({ width: enemySize * 0.8, ...shadowStyle(e.type) })} />
                      <FoeFigure type={e.type} size={enemySize} label={e.name} state={foeState} act={foeAct} actId={attacks} hurtId={run.enemyHurtSeq} />
                    </div>
                  )}
                  {e && CROWD > 0 && (
                    <div class="crowd" aria-hidden="true">
                      {Array.from({ length: CROWD }, (_, i) => (
                        <div key={i} class="crowd-one" style={css({ left: 20 + ((i * 67) % 760), top: 10 + Math.floor((i * 67) / 760) * 64 })}>
                          <FoeFigure type={CROWD_TYPES[i % CROWD_TYPES.length]} size={96} state={foeState} act={foeAct} actId={attacks} hurtId={run.enemyHurtSeq} />
                        </div>
                      ))}
                    </div>
                  )}
                  {run.dying && (
                    <div class={`enemy-wrap dying ${run.dying.type} ${run.dying.elite ? 'elite' : ''} ${run.dying.boss ? 'boss' : ''}`} key={`d${run.dying.id}`} style={liftStyle(run.dying.type)}>
                      <FoeFigure type={run.dying.type} size={enemySizeOf(run.dying)} state={`dying ${run.dying.elite ? 'elite' : ''}`} />
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div class="authored">
              <div class={`hero-wrap ${c.classId} ${heroMove} ${run.poison ? 'poisoned' : ''}`} style={timed ? { animationDuration: `${run.phaseDuration / speed}s` } : undefined}>
                <div class="plate" style={css({ width: 124 })}>
                  <div class="row-between plate-text shadowed">
                    <span>{c.name}</span>
                    <span>{Math.ceil(run.hp)}</span>
                  </div>
                  <Bar value={run.hp} max={stats.maxHp} color="#e5484d" class="hp" ghost />
                  {run.ward > 0 && <Bar value={run.ward} max={stats.maxHp * 0.1} color="#3fe0c5" class="ward" />}
                  {run.poison && <div class="plate-text shadowed poison-tag">Poisoned{(run.poison.stacks?.length ?? 1) > 1 ? ` x${run.poison.stacks!.length}` : ''}</div>}
                </div>
                <div class="shadow" style={css({ width: 112 })} />
                {/* drawn on the canvas (FxLayer); this box only names it */}
                <div class="hero-box" role="img" aria-label={`${c.name} the ${CLASSES[c.classId].name}`} />
                {leveled && <div class="level-up">Level up!</div>}
              </div>
            </div>
            <FxLayer />
            {run.phase === 'dead' && (
              <div class="banner-text fallen">
                Fallen
                <span>Back to the gate with everything you earned</span>
              </div>
            )}
            {run.phase === 'victory' && <div class="banner-text good">Tower cleared!</div>}
            <div class="vignette" />
            </SceneLayer>
          </div>
        </div>

        <div class="room-hud">
          <Keep deps={[run.gold, run.xp, run.kills, highlights.map((l) => l.id).join(), changeCount()]}>
            <div class="climb-feed" aria-live="off">
              <div class="feed-tally">
                <span class="pix12 muted">This climb</span>
                <span>
                  <Sprite name="coin" size={16} />
                  <b style={css({ color: '#ffe9a8' })}>+{fmt(run.gold)}</b>
                </span>
                <span>
                  <Sprite name="star" size={16} />
                  <b style={css({ color: '#c9f7a8' })}>+{fmt(run.xp)}</b>
                </span>
                <span>
                  <Sprite name="skull" size={16} />
                  <b>{run.kills}</b>
                </span>
              </div>
              {highlights.length > 0 ? (
                highlights.map((line) => (
                  <div key={line.id} class={`feed-line log-${line.tone}`}>
                    {line.text}
                  </div>
                ))
              ) : (
                <div class="feed-empty">Finds, level-ups and close calls will show here.</div>
              )}
            </div>
          </Keep>

          <div class="action-bar">
            <div class="swing">
              <div class="auto">
                <i />
                <span class="pix12">Auto-battle</span>
              </div>
              <div class="soft">Next {CLASSES[c.classId].attackWord}</div>
              <Bar value={run.phase === 'fight' && e ? run.swing : 0} max={1} color="#ffb84a" class="mid" />
            </div>
            <div class="skill-row">
              {SKILL_ROWS[c.classId].map((row, i) => {
                const id = chosenIn(c, i);
                const label = c.level < row.level ? `${row.skills.map((s) => SKILLS[s].name).join(' or ')}: opens at level ${row.level}` : `${row.skills.map((s) => SKILLS[s].name).join(' or ')}: choose one in the skill tree`;
                return (
                  <div key={i} style={css({ width: 48 })}>
                    <SkillTile id={id} run={run} size={48} lockedLabel={id ? undefined : label} />
                  </div>
                );
              })}
            </div>
          </div>

          <Keep deps={[run.floor, run.room, run.beatenBefore, run.towerId, changeCount()]}>
            <Minimap />
          </Keep>
        </div>
      </div>
    </div>
  );
}

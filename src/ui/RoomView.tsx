import { useRef } from 'preact/hooks';
import { CLASSES, SKILLS, SKILL_ROWS, TOWERS, floorRuns } from '../game/data';
import { chosenIn, currentRoom, hero } from '../game/sim';
import type { Fx } from '../game/types';
import { changeCount, game, heroStatsNow, setCamera, ui } from '../store';
import { Keep } from './Hold';
import { ROOM_H, ROOM_W } from './stage';
import { ClassFx } from './ClassFx';
import { FoeFx } from './FoeFx';
import { FoeSprite } from './FoeSprite';
import { Bar, SkillTile, fmt } from './common';
import { HeroSprite, useReplay } from './HeroSprite';
import { FOE_PARTS, Sprite, iconOf } from './sprites';
import { css } from './css';
import { CANVAS, CROWD } from '../render/flags';
import { FOE_RIGS } from '../render/foes';
import { SceneLayer } from './SceneLayer';
import { FxLayer } from './FxLayer';
import { AUTHORED, ENEMY_X, HERO_SIZE, HERO_X, WINDUP, aimAt, enemySizeOf, foePlace, heroState as heroStateOf, heroView } from './climbView';

/**
 * The room is drawn as a framed scene (ROOM_W x ROOM_H) in the middle of the
 * stage, with its readouts around it rather than on top of it. On a bigger
 * stage the scene is zoomed in quarter steps; the readouts keep their size
 * and only get wider. Characters are drawn at whole multiples of their pixel
 * grid (32 units) so every pixel stays square.
 *
 * The climber and the class effects are authored at 1.5x this scale (a 144px
 * climber, see heroes.css) and drawn inside `.authored`, which shrinks them
 * to fit: AUTHORED converts a size in the room to that space.
 */
/** Enemies drawn on the scene canvas rather than from CSS parts (their wrap stacks differently, see foes.css). */
const drawn = (type: string) => CANVAS && !!FOE_RIGS[type];
/** ?crowd=N cycles through every kind of enemy, so measuring covers all of their moves. */
const CROWD_TYPES = Object.keys(FOE_PARTS);

function Window({ left, moon }: { left: number; moon?: boolean }) {
  return (
    <div class="window" style={css({ left })}>
      <div class="pane">
        <div class="pane-stars" />
        {moon && <div class="pane-moon" />}
        <div class="mullion v" />
        <div class="mullion h" />
      </div>
    </div>
  );
}

/**
 * A torch on the wall. Its glow and flame animate, so each sits in a box that
 * clips it: the browser then knows they cannot cover anything outside that
 * box, and does not lift the rest of the room into layers of its own.
 */
/** The sign on each tower's banners. */
const BANNER_SIGN: Record<string, string> = { spire: 'logo', fangs: 'fang', beacon: 'waveSign', ziggurat: 'sunSign', needle: 'starSign' };

function Torch({ left, top = 150 }: { left: number; top?: number }) {
  return (
    <>
      <div class="glow-box" style={css({ left: left - 108, top: top - 108 })}>
        <div class="glow" />
      </div>
      <div class="wall-torch" style={css({ left, top })}>
        <div class="flame-box">
          <Sprite name="flame" size={32} class="flick" />
        </div>
        <div class="cup" />
        <div class="stem" />
      </div>
    </>
  );
}

function FloatText({ fx }: { fx: Fx }) {
  const jitter = (fx.id * 37) % 48;
  const base = fx.target === 'hero' ? HERO_X - 6 : ENEMY_X + 12;
  const top = fx.kind === 'block' || fx.kind === 'ward' || fx.kind === 'poison' || fx.kind === 'status' ? 300 : fx.kind === 'burn' ? 266 : fx.kind === 'gold' ? 318 : 236;
  const left = fx.kind === 'block' ? HERO_X - 104 : base + jitter;
  return (
    <div class={`float ${fx.kind}`} style={css({ left, top: top - (fx.id % 3) * 10 })}>
      {fx.kind === 'hurt' ? `-${fx.text}` : fx.text}
    </div>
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
  const corridor = room.type === 'corridor';
  const bridge = room.type === 'bridge';
  const bell = room.type === 'boss' && tower.theme === 'spire';
  const sceneKey = `${game.save.runCount}-${run.floor}-${run.room}`;

  const remaining = (e ? 1 : 0) + run.queue.length;
  const defeated = run.roomTotal - remaining;
  const cleared = run.roomTotal > 0 && remaining === 0;

  const view = heroView(run, c, stats);
  const heroMove = view.move === 'walk-out' && view.alt ? 'walk-out alt' : view.move;
  const timed = view.timed;
  const enemySize = e ? enemySizeOf(e) : 96;
  const leveled = view.leveled;
  const fighting = run.phase === 'fight';
  const pose = view.pose;
  const heroState = heroStateOf(view);

  // Effects aim at the middle of the enemy, and stay there while it dies.
  const target = e ?? run.dying;
  const aim = useRef(222);
  if (target) aim.current = aimAt(target);

  // Heavy moves jolt the room.
  const heavy = fighting ? [...run.acts].reverse().find((a) => a.kind === 'cleave' || a.kind === 'bash' || a.kind === 'storm' || a.kind === 'meteor' || a.kind === 'tomb') : undefined;
  const shaker = useRef<HTMLDivElement>(null);
  useReplay(shaker, 'data-shake', heavy ? heavy.kind : null, heavy ? heavy.id : 0);

  // The enemy: it winds up just before each attack, and attacks alternate between two forms.
  const attacks = run.enemyAttackSeq;
  const windup = !!e && fighting && e.stun <= 0 && e.timer < Math.min(WINDUP, e.interval * 0.3);
  // What is being done to the enemy, for the line under its health.
  const foeStatus = !e ? [] : [e.frozen > 0 ? 'Frozen' : e.stun > 0 ? 'Stunned' : '', e.slow > 0 ? 'Slowed' : '', e.open > 0 ? 'Wounded' : '', e.weak > 0 ? 'Cowed' : '', e.burn ? 'Burning' : '', mending(e) ? 'Mending' : ''].filter(Boolean);
  // (frozen, burning and wounded are for the canvas, which draws the ice, flames and drips on the enemy itself)
  const foeState = e ? [windup ? 'windup' : '', windup && attacks % 2 ? 'alt' : '', e.elite ? 'elite' : '', e.stun > 0 ? 'stunned' : '', e.slow > 0 ? 'slowed' : '', e.frozen > 0 ? 'frozen' : '', e.burn ? 'burning' : '', e.open > 0 ? 'wounded' : ''].join(' ') : '';
  const foeAct = attacks > 0 ? (attacks % 2 ? 'attack' : 'attack-b') : null;
  // Where the enemy stands, in the authored space its attack effects are drawn in.
  const { left: foeLeft, feet: foeFeet } = foePlace(e);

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
            <div class="shaker" ref={shaker}>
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
                    {!bridge && !CANVAS && <div class="motes" />}
                    {bridge ? null : corridor ? (
                      <Torch left={410} top={190} />
                    ) : (
                      <>
                        {/* The boss stands taller than the torches, so they move out to the sides. */}
                        <Torch left={room.type === 'boss' ? 148 : 340} />
                        <Torch left={room.type === 'boss' ? 668 : 480} />
                        <Window left={210} />
                        <Window left={558} moon={room.type !== 'boss'} />
                        {bell ? (
                          <div class="hung-bell">
                            <div class="rope" />
                            <Sprite name="bell" size={96} />
                          </div>
                        ) : (
                          <>
                            <div class="banner-rod" />
                            <div class="banner">
                              <Sprite name={BANNER_SIGN[tower.theme]} size={32} />
                            </div>
                          </>
                        )}
                      </>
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
                    <div class={`enemy-wrap ${e.type} ${e.elite ? 'elite' : ''} ${e.boss ? 'boss' : ''} ${e.stun > 0 ? 'stunned' : ''} ${drawn(e.type) ? 'drawn' : ''}`} key={`${sceneKey}-${run.roomIndex}`}>
                      <div class="plate" style={css({ width: e.boss ? 176 : 124 })}>
                        <div class="row-between plate-text shadowed">
                          <span>{e.name}</span>
                          <span>{Math.max(0, Math.ceil(e.hp))}</span>
                        </div>
                        <Bar value={e.hp} max={e.maxHp} color={e.boss ? '#ffb84a' : e.elite ? '#ff5d6c' : '#6fdc5c'} class="hp" ghost />
                        {foeStatus.length > 0 && <div class="plate-text shadowed status-tag">{foeStatus.join(' · ')}</div>}
                      </div>
                      <div class="shadow" style={css({ width: enemySize * 0.8 })} />
                      <div class={e.slow > 0 ? 'chilled' : ''}>
                        <FoeSprite type={e.type} size={enemySize} label={e.name} state={foeState} act={foeAct} actId={attacks} hurtId={run.enemyHurtSeq} />
                      </div>
                      {!drawn(e.type) && (e.stun > 0 || e.slow > 0 || e.open > 0 || e.burn) && (
                        <div class="enemy-fx">
                          {e.frozen > 0 && <div class="ice-block" />}
                          {e.open > 0 && <div class="wound-drip" />}
                          {e.burn && (
                            <div class="burn-flames">
                              {[0, 1, 2].map((i) => (
                                <div key={i} class={`flame f${i}`}>
                                  <Sprite name="flame" size={i === 1 ? 40 : 32} />
                                </div>
                              ))}
                            </div>
                          )}
                          {e.stun > 0 && e.frozen <= 0 && (
                            <div class="stun-stars">
                              {[0, 1, 2].map((i) => (
                                <div key={i} class={`orbit o${i}`}>
                                  <Sprite name="star" size={30} />
                                </div>
                              ))}
                            </div>
                          )}
                          {e.slow > 0 && <div class="chill-flakes" />}
                        </div>
                      )}
                    </div>
                  )}
                  {e && CROWD > 0 && (
                    <div class="crowd" aria-hidden="true">
                      {Array.from({ length: CROWD }, (_, i) => (
                        <div key={i} class="crowd-one" style={css({ left: 20 + ((i * 67) % 760), top: 10 + Math.floor((i * 67) / 760) * 64 })}>
                          <FoeSprite type={CROWD_TYPES[i % CROWD_TYPES.length]} size={96} state={foeState} act={foeAct} actId={attacks} hurtId={run.enemyHurtSeq} />
                        </div>
                      ))}
                    </div>
                  )}
                  {run.dying && (
                    <div class={`enemy-wrap dying ${run.dying.type} ${run.dying.elite ? 'elite' : ''} ${run.dying.boss ? 'boss' : ''} ${drawn(run.dying.type) ? 'drawn' : ''}`} key={`d${run.dying.id}`}>
                      <FoeSprite type={run.dying.type} size={enemySizeOf(run.dying)} state={`dying ${run.dying.elite ? 'elite' : ''}`} />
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
                {!CANVAS && run.ward > 0 && (
                  <div class="aura-ward">
                    <div class="glyph">
                      <Sprite name="rune" size={210} />
                    </div>
                    <div class="veil" />
                  </div>
                )}
                {CANVAS ? (
                  // drawn on the canvas (FxLayer); this box only names it
                  <div class="hero-box" role="img" aria-label={`${c.name} the ${CLASSES[c.classId].name}`} />
                ) : (
                  <HeroSprite classId={c.classId} size={HERO_SIZE} label={`${c.name} the ${CLASSES[c.classId].name}`} state={heroState} act={pose} actId={view.actId} hurtId={run.heroHurtSeq} />
                )}
                {!CANVAS && run.bulwark && (
                  <div class="aura-bulwark">
                    <Sprite name="bulwark" size={132} />
                  </div>
                )}
                {leveled && <div class="level-up">Level up!</div>}
              </div>
              {!CANVAS && <ClassFx classId={c.classId} acts={run.acts} siphon={c.skills.includes('siphon')} enemyY={aim.current} />}
              {!CANVAS && e && fighting && <FoeFx type={e.type} seq={attacks} who={`${sceneKey}-${run.roomIndex}`} left={foeLeft} size={enemySize * AUTHORED} feet={foeFeet} />}
            </div>
            {CANVAS ? <FxLayer /> : run.fx.map((fx) => <FloatText key={fx.id} fx={fx} />)}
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
              <div class="soft">{c.classId === 'knight' ? 'Next swing' : 'Next cast'}</div>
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

/**
 * The plate over the room: the floor and the room's name, the rooms of the floor, and
 * a pip for every enemy in the room with how the room stands. It changes with the room
 * and each kill, not from frame to frame.
 */

import { useRef } from 'preact/hooks';
import { FINAL_BOSS, FINAL_PHASES, PERKS, TOWERS, finalOf } from '../../game/data';
import type { Run } from '../../game/types';
import { currentRoom, firstBossFight, hasKeystone, hero } from '../../game/sim';
import { game, tipProps, useFrame } from '../../store';
import { packTip } from '../moonWords';
import { dmgText } from '../lens';
import { phaseIcon } from '../huntArt';
import { css } from '../css';
import { Sprite } from '../Sprite';
import { iconOf } from '../sprites';
import { enemiesDown, foesOf, foeStatusWords, lineupOf } from '../climbView';

/** What the room is up to, in a few words: under the pips. */
function statusOf(run: Run, defeated: number): string {
  const cleared = run.roomTotal > 0 && lineupOf(run).length === 0;
  if (run.phase === 'gate') return 'Waiting at the gate';
  if (run.phase === 'intro') return 'Setting off';
  if (run.phase === 'climb') return `Climbing to floor ${run.floor + 2}`;
  if (run.phase === 'loot') return 'Opening the chest';
  if (currentRoom(run).type === 'bridge') return 'Crossing the bridge';
  if (run.phase === 'walk') return 'Moving on';
  if (cleared) return 'Room cleared';
  // The boss between the climber and the tower's first clear is named (round 4 ux T6).
  if (firstBossFight(run)) return `${run.enemy!.name} · for the first clear`;
  // A pack is named as one: its members fight at once (blood-moon.md, B9). The pips count the whole room, so the
  // rest still to come are counted too (Blood Moon round 1, Pia: "A pack of 2" beside four pips).
  const pack = run.pack?.length ?? 0;
  if (pack > 0) {
    const more = lineupOf(run).length - pack - 1;
    return `A pack of ${pack + 1}${more > 0 ? ` · ${more} more` : ''}`;
  }
  // While the last one still falls, the count is still its own: the next has not come in (round 4, Sam).
  if (run.roomTotal > 0) return `Enemy ${Math.min(defeated + (run.dying ? 0 : 1), run.roomTotal) || 1} of ${run.roomTotal}`;
  return '';
}

export function RoomPlate({ run }: { run: Run }) {
  const tower = TOWERS[run.towerId];
  const floor = tower.floors[run.floor];
  const room = currentRoom(run);
  const defeated = enemiesDown(run);
  const lineup = lineupOf(run);
  const fighting = foesOf(run).length;
  const top = run.floor === tower.floors.length - 1;
  return (
    <div class="room-plate">
      <div class="room-title">
        <span class="pix16b shadowed">
          Floor {run.floor + 1} · {room.name}
        </span>
        <span class="room-steps" role="img" aria-label={`Room ${run.room + 1} of ${floor.rooms.length} on this floor`}>
          {floor.rooms.map((_, i) => (
            <i key={i} class={i < run.room ? 'done' : i === run.room ? 'now' : ''} />
          ))}
          <b class={top ? 'boss' : ''}>{top ? 'Top floor' : `then floor ${run.floor + 2}`}</b>
        </span>
      </div>
      <div class="enemy-pips">
        {run.roomTotal > 0 &&
          Array.from({ length: run.roomTotal }, (_, i) => {
            const done = i < defeated;
            // The next enemy's pip lights once the one before has finished falling; a pack's light together.
            const now = !done && i < defeated + fighting && !run.dying;
            const foe = done ? undefined : lineup[i - defeated];
            const type = foe ? foe.type : 'skull';
            return (
              <div key={i} class={`pip ${done ? 'done' : ''} ${now ? 'now' : ''}`}>
                <Sprite name={done ? 'skull' : iconOf(type)} size={done ? 16 : 32} />
              </div>
            );
          })}
        <span class="soft" tabIndex={(run.pack?.length ?? 0) > 0 ? 0 : undefined} {...((run.pack?.length ?? 0) > 0 && !firstBossFight(run) ? tipProps(`A pack of ${run.pack!.length + 1}`, packTip(hero(game), run.pack!.length + 1, run.roomTotal)) : {})}>
          {statusOf(run, defeated)}
        </span>
      </div>
    </div>
  );
}

/**
 * The plate over the room during an attempt on the final boss, in place of the floor's: the boss's health as one
 * wide bar in five stretches, a phase each, emptying from the left as the fight goes. A phase whose keystone is
 * held is marked, so the bar says at a glance which of the five the climber has an answer to (docs/ui-audit.md,
 * A5 and C6). Redrawn every frame the fight moves.
 */
export function BossPlate() {
  const box = useRef<HTMLDivElement>(null);
  useFrame(box);
  const run = game.run!;
  const c = hero(game);
  const e = run.enemy?.final ? run.enemy : null;
  const count = FINAL_PHASES.length;
  // Before it rises the bar is full; once it has fallen, or the climber has, it shows how far the attempt got.
  const taken = e ? 1 - Math.max(0, e.hp) / e.maxHp : run.phase === 'victory' ? 1 : (run.finalShare ?? 0);
  const at = e ? (e.phase ?? 1) : run.phase === 'victory' ? count + 1 : (run.finalPhase ?? 1);
  // What is being done to it stands here too: the canvas draws the figure over anything written at its brow.
  const status = e ? foeStatusWords(run, e) : [];
  return (
    <div ref={box} class="room-plate boss-plate">
      <div class="room-title">
        <span class="pix16b shadowed">{finalOf(run.towerId)?.boss.name ?? FINAL_BOSS.name}</span>
        <span class="boss-hp">{e ? dmgText(Math.max(0, e.hp)) : ''}</span>
        {status.length > 0 && <span class="plate-text shadowed status-tag">{status.join(' · ')}</span>}
      </div>
      <div class="boss-bar">
        {FINAL_PHASES.map((p, i) => {
          const held = hasKeystone(c, i + 1);
          const left = Math.min(1, Math.max(0, 1 - (taken * count - i)));
          return (
            <span key={p.id} class={`boss-seg ${i + 1 === at ? 'now' : ''} ${i + 1 < at ? 'past' : ''} ${held ? 'held' : ''}`} {...tipProps(`Phase ${i + 1}: ${p.name}`, `${p.text} ${held ? `You hold its answer, ${PERKS[p.keystone].name}.` : `Answered by ${PERKS[p.keystone].name}, a keystone of the Hunt.`}`)}>
              <i class="boss-fill" style={css({ transform: `scaleX(${left})` })} />
              <b>
                <Sprite name={phaseIcon(i + 1)} size={16} label={held ? 'answered' : undefined} />
                {p.name}
              </b>
            </span>
          );
        })}
      </div>
    </div>
  );
}

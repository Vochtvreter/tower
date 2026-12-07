/**
 * The plate over the room: the floor and the room's name, the rooms of the floor, and
 * a pip for every enemy in the room with how the room stands. It changes with the room
 * and each kill, not from frame to frame.
 */

import { TOWERS } from '../../game/data';
import type { Run } from '../../game/types';
import { currentRoom } from '../../game/sim';
import { Sprite } from '../Sprite';
import { iconOf } from '../sprites';

/** What the room is up to, in a few words: under the pips. */
function statusOf(run: Run, defeated: number): string {
  const cleared = run.roomTotal > 0 && !run.enemy && run.queue.length === 0;
  if (run.phase === 'gate') return 'Waiting at the gate';
  if (run.phase === 'intro') return 'Setting off';
  if (run.phase === 'climb') return `Climbing to floor ${run.floor + 2}`;
  if (run.phase === 'loot') return 'Opening the chest';
  if (currentRoom(run).type === 'bridge') return 'Crossing the bridge';
  if (run.phase === 'walk') return 'Moving on';
  if (cleared) return 'Room cleared';
  if (run.roomTotal > 0) return `Enemy ${Math.min(defeated + 1, run.roomTotal)} of ${run.roomTotal}`;
  return '';
}

export function RoomPlate({ run }: { run: Run }) {
  const tower = TOWERS[run.towerId];
  const floor = tower.floors[run.floor];
  const room = currentRoom(run);
  const e = run.enemy;
  const defeated = run.roomTotal - ((e ? 1 : 0) + run.queue.length);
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
            const now = !done && i === defeated && !!e;
            const upcoming = !done && !now ? run.queue[i - defeated - (e ? 1 : 0)] : undefined;
            const type = now ? e!.type : upcoming ? upcoming.type : 'skull';
            return (
              <div key={i} class={`pip ${done ? 'done' : ''} ${now ? 'now' : ''}`}>
                <Sprite name={done ? 'skull' : iconOf(type)} size={done ? 16 : 32} />
              </div>
            );
          })}
        <span class="soft">{statusOf(run, defeated)}</span>
      </div>
    </div>
  );
}

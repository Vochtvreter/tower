/**
 * Who is falling in the room, each until its own fall is over. The climb itself remembers only the last one that went
 * down (`run.dying`), and for 0.7 s: in a pack others go down with it or right after it, and a boss takes twice as long.
 */

import { TOWERS } from '../../game/data';
import type { Enemy, Run } from '../../game/types';
import { FOE_RIGS } from '../../render/foes';
import { STOOD_MS } from '../../render/scene';
import type { Scene } from '../../render/scene';
import { foesOf } from '../climbView';

/**
 * One falling: what it was, where it stood as it went down (its place in the pack, of how many), when that was and when
 * its fall is over, performance.now() ms: at the speed it fell at, whatever the game's is by then.
 */
export interface Fall {
  id: number;
  type: string;
  elite: boolean;
  boss: boolean;
  moon: boolean;
  tainted: boolean;
  slot: number;
  count: number;
  at: number;
  over: number;
}

/** What a room's page remembers between two looks at its fight. */
export class Falls {
  private run: Run | null = null;
  private kills = 0;
  private stood: Enemy[] = [];
  private falling: Fall[] = [];
  private last = 0;

  /**
   * Who is falling now, asked each time the page is drawn. Whoever stood here at the last look and is gone went down
   * before the player's eyes. Of what went down out of sight only the last one's fall still shows, from where it has
   * got to; a frame that came late looks like a return, and no more of a fall is over than the time nobody saw.
   */
  look(run: Run, scene: Pick<Scene, 'wasAway' | 'drawnAt'>, now: number, speed: number): Fall[] {
    if (run !== this.run) {
      this.run = run;
      this.kills = 0;
      this.stood = [];
      this.falling = [];
    }
    const standing = foesOf(run);
    if (run.kills !== this.kills) {
      const away = scene.wasAway(now);
      const down = away ? [] : this.stood.filter((e) => !standing.includes(e));
      for (const e of down) this.add(e, this.stood.indexOf(e), this.stood.length, now, speed);
      const d = run.dying;
      // one nobody saw standing: it fell out of sight, or came and went within a frame
      if (d && !down.some((e) => e.type === d.type && e.elite === d.elite && e.boss === d.boss)) {
        // the climb's clock stands still once the climber has won or fallen: that fall is over
        const ago = run.phase === 'victory' || run.phase === 'dead' ? STOOD_MS : ((run.time - d.at) * 1000) / speed;
        this.add({ ...d, moon: !!TOWERS[run.towerId]?.moon }, d.slot ?? 0, standing.length + 1, away ? now - Math.min(ago, now - scene.drawnAt) : now, speed);
      }
    }
    this.kills = run.kills;
    this.stood = standing;
    this.falling = this.falling.filter((f) => now < f.over);
    return this.falling;
  }

  private add(e: Pick<Enemy, 'type' | 'elite' | 'boss' | 'moon' | 'tainted' | 'final'>, slot: number, count: number, at: number, speed: number) {
    const die = FOE_RIGS[e.type]?.die;
    const over = at + (((die?.dur ?? 0) + (die?.delay ?? 0)) * 1000) / speed;
    this.falling.push({ id: this.last++, type: e.type, elite: e.elite, boss: e.boss, moon: !!e.moon, tainted: !!e.tainted && !e.final, slot, count, at, over });
  }
}

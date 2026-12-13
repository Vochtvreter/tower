// Scratch: how fast the game moves and how big its numbers are, stage by stage.
import { chooseClass, hero, newGame, heroStats, migrateSave } from '/home/user/tower/src/game/sim';
import { autoplay, autohunt } from '/home/user/tower/src/game/bot';
import { SET_ONE_ORDER, SET_TWO_ORDER, TOWERS, xpToNext } from '/home/user/tower/src/game/data';
import type { ClassId, Game } from '/home/user/tower/src/game/types';

export function measure(classId: ClassId, seed: number, from?: any) {
  const g: Game = from ? { save: migrateSave(JSON.parse(JSON.stringify(from)))!, run: null } : newGame(seed * 7919);
  if (from) g.save.seed = (g.save.seed + seed * 104729) >>> 0; else chooseClass(g, classId);
  let win: any = null;
  const out: any[] = [];
  const play = (id: string) => {
    const kinds: Record<string, number> = {}; let seenAct = 0;
    const s = { t: 0, fight: 0, swings: 0, acts: 0, foeHits: 0, kills: 0, rooms: 0, maxFoeHp: 0, hpSum: 0, n: 0, foes: 0, foeSum: 0 };
    let last: any = null, lastRun: any = null;
    const r = autoplay(g, 80 * 3600, id, undefined, undefined, (g: Game) => {
      const run = g.run; if (!run) return;
      s.t += 0.05;
      const cur = { hits: run.hits, act: run.actSeq, foe: run.enemyAttackSeq + (run.packSeq ?? 0), kills: run.kills, room: run.floor * 100 + run.room };
      if (last && lastRun === run) {
        if (cur.hits > last.hits) s.swings += cur.hits - last.hits;
        if (cur.act > last.act) s.acts += cur.act - last.act;
        if (cur.foe > last.foe) s.foeHits += cur.foe - last.foe;
        if (cur.kills > last.kills) s.kills += cur.kills - last.kills;
        if (cur.room !== last.room) s.rooms++;
      }
      for (const a of run.acts) if (lastRun === run && a.id > seenAct) kinds[a.kind + (a.echo ? '~' : '')] = (kinds[a.kind + (a.echo ? '~' : '')] ?? 0) + 1;
      seenAct = run.acts.length ? run.acts[run.acts.length - 1].id : 0;
      last = cur; lastRun = run;
      if (run.enemy) { s.fight += 0.05; s.maxFoeHp = Math.max(s.maxFoeHp, run.enemy.maxHp); s.foes += 1 + (run.pack?.length ?? 0); s.foeSum += run.enemy.maxHp; s.n++; }
    });
    const c = hero(g); const st = heroStats(c, TOWERS[id].rule as any);
    out.push({ classId, tower: id, hours: +(r.seconds / 3600).toFixed(2), cleared: r.cleared, level: c.level,
      swingsPerS: +(s.swings / s.fight).toFixed(2), movesPerS: +(s.acts / s.fight).toFixed(2), foeHitsPerS: +(s.foeHits / s.fight).toFixed(2),
      sPerKill: +(s.fight / s.kills).toFixed(2), sPerRoom: +(s.t / s.rooms).toFixed(1), fightShare: +(s.fight / s.t).toFixed(2), foesUp: +(s.foes / s.n).toFixed(2),
      hp: Math.round(st.maxHp), power: Math.round(st.power), speed: +st.speed.toFixed(2), armor: Math.round(st.armor), crit: +(st.crit ?? 0).toFixed(2),
      foeHpAvg: Math.round(s.foeSum / s.n), foeHpMax: Math.round(s.maxFoeHp), gold: Math.round(c.gold), xpBank: Math.round(c.xp ?? 0), levelPrice: Math.round(xpToNext(c.level)), tempo: +st.tempo.toFixed(2), haste: st.fx.haste, perS: Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, +(v / s.fight).toFixed(2)])) });
    return r.cleared;
  };
  if (from) { for (const id of SET_TWO_ORDER) if (!play(id)) break; return out; }
  for (const id of SET_ONE_ORDER) if (!play(id)) return out;
  const h = autohunt(g, 100 * 3600);
  out.push({ classId, tower: 'hunt+boss', hours: +(h.seconds / 3600).toFixed(2), cleared: h.won, level: hero(g).level });
  if (!h.won) return out;
  win = JSON.parse(JSON.stringify(g.save));
  if (seed < 0) return { out, win } as any;
  for (const id of SET_TWO_ORDER) if (!play(id)) return out;
  return out;
}

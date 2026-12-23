import { describe, expect, it } from 'vitest';
import { TOWERS, SET_ONE_ORDER } from '../../game/data';
import { moonPics, moonSceneryCss, moonShapesCss, sceneryCss, sceneryPics } from './install';
import { SCENERY } from './themes';
import { CHAIN, LIGHT_PICS, MOON_SETS, ROOM_SETS, dressFor, shaftFloor } from './sets';
import { MOON_TOWERS, moonTowerPic } from './moonTowers';
import { moonRoomFx } from '../../render/moonRoom';
import { SET_TWO_ORDER } from '../../game/data';
import css from '../../styles.css?raw';


describe('scenery', () => {
  it('paints every picture the stylesheet asks for, for every tower', () => {
    // A light's pictures are only needed by the towers lit that way (checked below).
    const lights = new Set([...Object.values(LIGHT_PICS).map((l) => l.pic), CHAIN.pic]);
    const used = new Set([...css.matchAll(/var\(--sc-([\w-]+)\)/g)].map((m) => m[1]).filter((n) => !lights.has(n)));
    expect(used.size).toBeGreaterThan(10);
    for (const id of SET_ONE_ORDER) {
      const pics = sceneryPics(SCENERY[TOWERS[id].theme]);
      for (const name of used) expect(pics[name], `${id}: --sc-${name}`).toBeDefined();
    }
  });

  it('paints every piece that dresses a tower’s rooms, at three design pixels to a pixel', () => {
    for (const id of SET_ONE_ORDER) {
      const theme = TOWERS[id].theme;
      const set = ROOM_SETS[theme];
      const pics = sceneryPics(SCENERY[theme]);
      const fits = (name: string, w: number, h: number) => {
        const p = pics[name];
        expect(p, `${id}: ${name}`).toBeDefined();
        expect([p.w * 3, p.h * 3], `${id}: ${name} is ${p.w}x${p.h}`).toEqual([w, h]);
      };
      // every way a room of the tower is dressed: each hall, and each room as its name picks it (mirrored, or with pieces of its own)
      const rooms = TOWERS[id].floors.flatMap((f) => f.rooms).filter((r) => r.type !== 'bridge');
      for (const dress of [set.hall, ...set.more, set.boss, set.corridor, ...rooms.map((r) => dressFor(theme, r.type, r.name))]) {
        for (const prop of dress.props) {
          if (prop.tile) fits(prop.pic, ...prop.tile);
          else fits(prop.pic, prop.w, prop.h);
          expect(prop.x + prop.w, `${id}: ${prop.pic} runs off the room`).toBeLessThanOrEqual(840);
          expect(prop.y + prop.h, `${id}: ${prop.pic} sinks into the floor`).toBeLessThanOrEqual(380);
          if (prop.sign !== undefined) expect(prop.flip, `${id}: ${prop.pic} would mirror the sign`).toBeFalsy();
        }
        expect(dress.lights.length, `${id}: a room without light`).toBeGreaterThan(0);
      }
      // the rooms of a tower are not all dressed alike, and a room is dressed the same on every visit
      const halls = rooms.filter((r) => r.type !== 'boss' && r.type !== 'corridor');
      expect(new Set(halls.map((r) => JSON.stringify(dressFor(theme, r.type, r.name)))).size, `${id}: every hall dressed alike`).toBeGreaterThanOrEqual(3);
      for (const r of halls) expect(dressFor(theme, r.type, r.name)).toBe(dressFor(theme, r.type, r.name));
      const light = LIGHT_PICS[set.light];
      fits(light.pic, light.w, light.h);
      if (set.light === 'lantern') fits(CHAIN.pic, CHAIN.w, CHAIN.h);
    }
  });

  it('builds each tower its own way, not the same room in other colours', () => {
    const themes = SET_ONE_ORDER.map((id) => TOWERS[id].theme);
    const props = themes.map((th) => new Set(ROOM_SETS[th].hall.props.map((p) => p.pic)));
    for (let i = 0; i < themes.length; i++)
      for (let j = i + 1; j < themes.length; j++) {
        const shared = [...props[i]].filter((n) => props[j].has(n));
        expect(shared.length, `${themes[i]} and ${themes[j]} share ${shared.join(', ')}`).toBeLessThan(Math.min(props[i].size, props[j].size) / 2);
      }
    expect(new Set(themes.map((th) => ROOM_SETS[th].light)).size).toBeGreaterThanOrEqual(4);
  });

  it('paints what the moon did to every tower for the Towers screen, each its own picture', () => {
    const rules = moonShapesCss((p) => `pic-${p.w}x${p.h}`);
    const seen = new Set<string>();
    for (const theme of Object.keys(MOON_TOWERS) as (keyof typeof MOON_TOWERS)[]) {
      const p = moonTowerPic(theme);
      expect(moonTowerPic(theme), `${theme}: painted once`).toBe(p);
      expect(p.px.filter(Boolean).length, `${theme}: an empty picture`).toBeGreaterThan(150);
      // most of it is see-through: the silhouette under it stays the tower
      expect(p.px.filter(Boolean).length / p.px.length, `${theme}: covers its tower`).toBeLessThan(0.35);
      expect(rules).toContain(`.t-blood.theme-${theme} {`);
      seen.add(p.px.join());
    }
    expect(seen.size).toBe(Object.keys(MOON_TOWERS).length);
  });

  it('rebuilds a blood tower with pieces of its own: every one painted to size, its stone kept, its light from its own window', () => {
    const rebuilt = SET_TWO_ORDER.filter((id) => MOON_SETS[TOWERS[id].theme]);
    expect(rebuilt.length).toBeGreaterThan(0);
    const url = (p: { w: number; h: number }) => `pic-${p.w}x${p.h}`;
    const rules = moonSceneryCss(url);
    for (const id of rebuilt) {
      const theme = TOWERS[id].theme;
      const set = MOON_SETS[theme]!;
      const pics = { ...sceneryPics(SCENERY[theme]), ...moonPics(theme) };
      const rooms = TOWERS[id].floors.flatMap((f) => f.rooms).filter((r) => r.type !== 'bridge');
      const dresses = [set.hall, ...set.more, set.boss, set.corridor, ...rooms.map((r) => dressFor(theme, r.type, r.name, true))];
      for (const dress of dresses) {
        expect(dress.moon, `${id}: a blood room without its moon dress`).toBeDefined();
        for (const prop of [...dress.props, ...dress.moon!.ground]) {
          const p = pics[prop.pic];
          expect(p, `${id}: ${prop.pic}`).toBeDefined();
          expect([p.w * 3, p.h * 3], `${id}: ${prop.pic} is ${p.w}x${p.h}`).toEqual(prop.tile ?? [prop.w, prop.h]);
          expect(prop.x, `${id}: ${prop.pic}`).toBeGreaterThanOrEqual(0);
          expect(prop.x + prop.w, `${id}: ${prop.pic} runs off the room`).toBeLessThanOrEqual(840);
        }
        for (const prop of dress.props) expect(prop.y + prop.h, `${id}: ${prop.pic} sinks into the floor`).toBeLessThanOrEqual(380);
        for (const prop of dress.moon!.ground) expect(prop.y, `${id}: ${prop.pic} is not on the floor`).toBeGreaterThanOrEqual(380);
        expect(dress.lights.length).toBeGreaterThan(0);
        // the moonlight lands inside the room, on the side it falls to
        const w = dress.moon!.window;
        if (w.x1 > w.x0) {
          const { f0, f1 } = shaftFloor(w);
          expect(f0).toBeGreaterThanOrEqual(0);
          expect(f1).toBeLessThanOrEqual(840);
          expect(f1 - f0).toBeGreaterThan(100);
          expect(dress.props.some((p) => /^(window|breach|slit|porthole|rift)/.test(p.pic) && p.x <= w.x0 && p.x + p.w >= w.x1), `${id}: moonlight from no window`).toBe(true);
        }
        // what moves is built once for each room, and holds still when motion is reduced
        expect(moonRoomFx(dress.moon!, false)).toBe(moonRoomFx(dress.moon!, false));
        const moving = (n: { clip?: unknown; kids?: unknown[] }): boolean => !!n.clip || (n.kids ?? []).some((k) => moving(k as { clip?: unknown; kids?: unknown[] }));
        expect(moving(moonRoomFx(dress.moon!, true))).toBe(false);
        expect(moving(moonRoomFx(dress.moon!, false))).toBe(true);
      }
      // its halls are not the pale tower's, nor all alike, and a hall is the same on every visit
      const halls = rooms.filter((r) => r.type !== 'boss' && r.type !== 'corridor');
      expect(new Set(halls.map((r) => JSON.stringify(dressFor(theme, r.type, r.name, true)))).size).toBeGreaterThanOrEqual(3);
      for (const r of halls) expect(dressFor(theme, r.type, r.name, true)).not.toEqual(dressFor(theme, r.type, r.name));
      const own = new Set(Object.keys(moonPics(theme)));
      expect(set.hall.props.filter((p) => own.has(p.pic)).length).toBeGreaterThan(set.hall.props.length / 2);
      // its rooms' pictures are painted unstained, after the stained ones the map still wears
      const room = rules.indexOf(`.room-view.theme-${theme}.moonlit.rebuilt {`);
      expect(room).toBeGreaterThan(rules.indexOf(`.theme-${theme}.moonlit {`));
      for (const name of own) expect(rules.slice(room), `${id}: --sc-${name}`).toContain(`--sc-${name}:`);
    }
  });

  it('hangs nothing in a blood room where a name plate stands: what moves is painted over the plates', () => {
    // The plates at their largest, a phone's, in room pixels (left, top, right, bottom). An enemy's grows up by its status words.
    const climber = [207, 234, 389, 274];
    const enemy = [421, 58, 646, 242];
    const boss = [383, 40, 644, 130];
    let hung = 0;
    for (const [theme, set] of Object.entries(MOON_SETS)) {
      for (const dress of [set.hall, ...set.more, set.corridor, set.boss]) {
        const m = dress.moon!;
        const top = m.top ?? 21;
        const boxes = [
          ...m.cages.map((c) => [c.x - 13, top + c.len, c.x + 14, top + c.len + 36]),
          ...(m.cocoons ?? []).map((c) => [c.x - 9, top + c.len, c.x + 9, top + c.len + 33]),
          ...(m.tentacles ?? []).map((t) => [t.x - 12, t.y, t.x + 12, t.y + t.len]),
        ];
        // a ring of shards goes round over an ordinary monster's plate, or under a boss's and over the climber's
        if (m.orbit) expect(m.orbit.cy + m.orbit.ry + 15, `${theme}: the ring`).toBeLessThanOrEqual(dress === set.boss ? climber[1] : 209);
        for (const [x0, y0, x1, y1] of boxes)
          // a hall or a corridor may be mirrored, a boss's hall never is
          for (const [l, r] of dress === set.boss ? [[x0, x1]] : [[x0, x1], [840 - x1, 840 - x0]])
            for (const [px0, py0, px1, py1] of [climber, dress === set.boss ? boss : enemy]) {
              hung++;
              expect(r <= px0 || l >= px1 || y1 <= py0 || y0 >= py1, `${theme}: a piece at ${l}-${r}, ${y0}-${y1} hangs over a plate`).toBe(true);
            }
      }
    }
    expect(hung).toBeGreaterThan(40);
  });

  it('knocks no brick out of the wall behind a name plate, where it read as a black smear on the name, nor stands a porthole half under one', () => {
    const hero = [236, 234, 360, 263];
    // an enemy's plate, on a phone with two rows of words and on a computer: a porthole is wide enough to show round the larger one
    const plates = { hole: [hero, [421, 164, 601, 242]], porthole: [hero, [449, 200, 573, 242]] };
    const seen = { hole: 0, porthole: 0 };
    for (const set of [...Object.values(ROOM_SETS), ...Object.values(MOON_SETS)])
      for (const dress of [set.hall, ...set.more, set.corridor])
        for (const p of dress.props) {
          const kind = p.pic === 'hole' ? 'hole' : p.pic.startsWith('porthole') ? 'porthole' : null;
          if (!kind) continue;
          seen[kind]++;
          for (const x of [p.x, 840 - p.x - p.w])
            for (const [x0, y0, x1, y1] of plates[kind]) expect(x + p.w <= x0 || x >= x1 || p.y + p.h <= y0 || p.y >= y1, `${p.pic} at ${x}, ${p.y}`).toBe(true);
        }
    expect(seen.hole).toBeGreaterThan(5);
    expect(seen.porthole).toBeGreaterThan(10);
  });

  it('paints only whole pictures in real colours', () => {
    for (const [theme, t] of Object.entries(SCENERY))
      for (const [name, p] of Object.entries(sceneryPics(t))) {
        expect(p.px.length, `${theme} ${name}`).toBe(p.w * p.h);
        for (const c of p.px) if (c !== null) expect(c, `${theme} ${name}`).toMatch(/^#[0-9a-f]{6}([0-9a-f]{2})?$/);
        expect(p.px.some((c) => c !== null), `${theme} ${name} is empty`).toBe(true);
      }
  });

  it('paints the same walls every time', () => {
    const urls: string[] = [];
    const a = sceneryCss((p) => (urls.push(p.px.join()), String(urls.length)));
    const first = urls.splice(0);
    const b = sceneryCss((p) => (urls.push(p.px.join()), String(urls.length)));
    expect(b).toBe(a);
    expect(urls).toEqual(first);
  });

  it('hands every theme its pictures, and the first tower’s to the rest of the page', () => {
    const out = sceneryCss(() => 'x');
    for (const id of SET_ONE_ORDER) expect(out).toContain(`.theme-${TOWERS[id].theme} {`);
    expect(out).toContain(':root, .theme-spire');
  });
});

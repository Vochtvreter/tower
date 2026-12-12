import { describe, expect, it } from 'vitest';
import { TOWERS, SET_ONE_ORDER } from '../../game/data';
import { sceneryCss, sceneryPics } from './install';
import { SCENERY } from './themes';
import { CHAIN, LIGHT_PICS, ROOM_SETS, dressFor } from './sets';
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

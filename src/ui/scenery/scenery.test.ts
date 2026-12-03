import { describe, expect, it } from 'vitest';
import { TOWERS, TOWER_ORDER } from '../../game/data';
import { sceneryCss, sceneryPics } from './install';
import { SCENERY } from './themes';
import css from '../../styles.css?raw';


describe('scenery', () => {
  it('paints every picture the stylesheet asks for, for every tower', () => {
    const used = new Set([...css.matchAll(/var\(--sc-([\w-]+)\)/g)].map((m) => m[1]));
    expect(used.size).toBeGreaterThan(10);
    for (const id of TOWER_ORDER) {
      const pics = sceneryPics(SCENERY[TOWERS[id].theme]);
      for (const name of used) expect(pics[name], `${id}: --sc-${name}`).toBeDefined();
    }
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
    for (const id of TOWER_ORDER) expect(out).toContain(`.theme-${TOWERS[id].theme} {`);
    expect(out).toContain(':root, .theme-spire');
  });
});

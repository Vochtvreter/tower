/** Regression checks for the five Blood Moon selector illustrations and their lazy Enhanced-only presentation. */
import { describe, expect, it } from 'vitest';
import spire from '../../assets/refinement/blood-tower-spire.svg?raw';
import fangs from '../../assets/refinement/blood-tower-fangs.svg?raw';
import beacon from '../../assets/refinement/blood-tower-beacon.svg?raw';
import ziggurat from '../../assets/refinement/blood-tower-ziggurat.svg?raw';
import needle from '../../assets/refinement/blood-tower-needle.svg?raw';
import spireProgress from '../../assets/refinement/blood-tower-spire-progress.svg?raw';
// @ts-expect-error -- Vitest runs in Node; production TS intentionally omits Node typings.
import { readFileSync } from 'node:fs';
import bloodRoomSpire from '../../assets/refinement/blood-room-spire.svg?raw';
import bloodRoomFangs from '../../assets/refinement/blood-room-fangs.svg?raw';
import bloodRoomBeacon from '../../assets/refinement/blood-room-beacon.svg?raw';
import bloodRoomZiggurat from '../../assets/refinement/blood-room-ziggurat.svg?raw';
import bloodRoomNeedle from '../../assets/refinement/blood-room-needle.svg?raw';
import bloodSky from '../../assets/refinement/blood-selector-sky.svg?raw';
import bloodMapSpire from '../../assets/refinement/blood-map-spire.svg?raw';
import bloodMapFangs from '../../assets/refinement/blood-map-fangs.svg?raw';
import bloodMapBeacon from '../../assets/refinement/blood-map-beacon.svg?raw';
import bloodMapZiggurat from '../../assets/refinement/blood-map-ziggurat.svg?raw';
import bloodMapNeedle from '../../assets/refinement/blood-map-needle.svg?raw';
import { SET_TWO_ORDER, TOWERS } from '../../game/data';

const css = readFileSync(new URL('../../tower-selection-blood.css', import.meta.url), 'utf8');
const graphics = readFileSync(new URL('../../graphics.ts', import.meta.url), 'utf8');
const world = readFileSync(new URL('../../blood-world-refinement.css', import.meta.url), 'utf8');
const entry = readFileSync(new URL('../../graphics-refinement.css', import.meta.url), 'utf8');
const towerSelect = readFileSync(new URL('../TowerSelect.tsx', import.meta.url), 'utf8');
const bloodRooms: Record<string, string> = { spire: bloodRoomSpire, fangs: bloodRoomFangs, beacon: bloodRoomBeacon, ziggurat: bloodRoomZiggurat, needle: bloodRoomNeedle };
const mapTiles: Record<string, string> = { spire: bloodMapSpire, fangs: bloodMapFangs, beacon: bloodMapBeacon, ziggurat: bloodMapZiggurat, needle: bloodMapNeedle };
const themes = SET_TWO_ORDER.map(id => TOWERS[id].theme);
const art: Record<string, string> = { spire, fangs, beacon, ziggurat, needle, 'spire-progress': spireProgress };
const file = (name: string) => art[name];

describe('Blood Moon selector art', () => {
  it('covers exactly five blood towers with unique bounded and static illustration assets', () => {
    expect(themes).toEqual(['spire', 'fangs', 'beacon', 'ziggurat', 'needle']);
    const assets = themes.map(file);
    expect(new Set(assets).size).toBe(5);
    expect(assets.reduce((n, svg) => n + new TextEncoder().encode(svg).length, 0)).toBeLessThan(48 * 1024);
    for (const [i, svg] of assets.entries()) {
      expect(svg, themes[i]).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="224" height="420" viewBox="0 0 224 420">/);
      expect(svg.trimEnd()).toMatch(/<\/svg>$/);
      expect(svg, themes[i]).not.toMatch(/<script|<foreignObject|<image|<animate|<set\b|onload=|javascript:/i);
      expect(svg, themes[i]).toContain('<title>Blood Moon');
      expect(css).toContain(`.moonlit.theme-${themes[i]} { --blood-illustration: url('./assets/refinement/blood-tower-${themes[i]}.svg'); }`);
    }
  });

  it('retains the original and approved ordinary picker, preserving locks and no runtime filters or animation', () => {
    expect(css).toContain("html[data-graphics='refined'] .t-row > .t-shape.moonlit");
    expect(css).not.toContain(':not(.moonlit)');
    expect(css).toMatch(/:has\(> \.lock-badge\)::before \{ opacity: \.46; \}/);
    expect(css).toMatch(/> \.lock-badge \{ z-index: 4; \}/);
    expect(css).toContain('visibility: hidden !important');
    expect(css).toContain('animation: none !important');
    expect(css).not.toMatch(/@keyframes|backdrop-filter|will-change|requestAnimationFrame/);
    expect(graphics).toContain("import('./tower-selection-refined.css')");
    expect(graphics).toContain("import('./tower-selection-blood.css')");
    expect(graphics).toContain("selected === 'refined'");
  });

  it('keeps Spire window progress in the native 28px floor clips, without halos spilling into future bands', () => {
    const svg = file('spire-progress');
    expect(svg).toMatch(/viewBox="0 0 224 420"/);
    expect((svg.match(/<path d="M\d+(?:\.\d+)? \d+(?:\.\d+)?v-\d+/g) ?? []).length).toBe(29);
    expect(svg).not.toContain('<ellipse');
    expect(css).toContain("blood-tower-spire-progress.svg");
    expect(css).toContain('clip-path: inset(calc(420px - var(--t-progress-height, 0px)) 0 0)');
  });
  it('uses five richer Blood Moon room paintings behind original actors and architecture, never the ordinary set', () => {
    expect(entry).toContain("@import './blood-world-refinement.css';");
    expect(Object.keys(bloodRooms)).toEqual([...themes]);
    for (const [theme, svg] of Object.entries(bloodRooms)) {
      expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="840" height="440" viewBox="0 0 840 440"/);
      expect(svg).toContain('</svg>');
      expect(svg).not.toMatch(/<script|<foreignObject|<image|<animate|<set\b|onload=|javascript:|<filter\b/i);
      expect(world).toContain(`--blood-ornament: url('./assets/refinement/blood-room-${theme}.svg')`);
    }
    expect(world).toContain("html[data-graphics='refined'][data-room-materials='expanded'] .room-view");
    expect(world).toContain("var(--room-light), var(--blood-ornament), var(--blood-ambient), var(--hybrid-wall)");
    expect(world).not.toMatch(/requestAnimationFrame|@keyframes|backdrop-filter|will-change/);
    expect(world).toContain(".tower-view.moonlit .tower-grid .room.current");
    expect(world).toContain(".room-view.moonlit.type-bridge .bridge-sky");
  });

  it('switches the full five-tower background when Blood Moon set II is selected', () => {
    expect(bloodSky).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="1280" height="772" viewBox="0 0 1280 772"/);
    expect(bloodSky).toContain('</svg>');
    expect(bloodSky).not.toMatch(/<script|<foreignObject|<image|<animate|<set\b|onload=|javascript:|<filter\b/i);
    expect(towerSelect).toContain("set > 1 ? 'blood-era' : ''");
    expect(world).toContain(".towers.blood-era .towers-inner::before");
    expect(world).toContain("blood-selector-sky.svg");
    expect(world).not.toMatch(/@keyframes|requestAnimationFrame/);
  });

  it('gives each Blood Moon climbing map an engraved static material without losing room-state layers', () => {
    expect(Object.keys(mapTiles)).toEqual([...themes]);
    for (const [theme, tile] of Object.entries(mapTiles)) {
      expect(tile).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="104" height="28" viewBox="0 0 104 28"/);
      expect(tile).not.toMatch(/<script|<foreignObject|<image|<animate|<set\b|onload=|javascript:|<filter\b/i);
      expect(world).toContain(`--blood-map-tile: url('./assets/refinement/blood-map-${theme}.svg')`);
    }
    for (const state of ['lit', 'dim', 'beaten', 'here', 'solid']) {
      expect(world).toContain(`var(--sc-m-${state})`);
    }
    expect(world).toContain('.tower-view.moonlit .tower-grid .room.current');
  });

});

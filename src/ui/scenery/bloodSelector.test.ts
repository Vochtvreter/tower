/** Regression checks for the five Blood Moon selector illustrations and their lazy Enhanced-only presentation. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { SET_TWO_ORDER, TOWERS } from '../../game/data';

const themes = SET_TWO_ORDER.map(id => TOWERS[id].theme);
const file = (name: string) => readFileSync(new URL(`../../assets/refinement/blood-tower-${name}.svg`, import.meta.url), 'utf8');
const css = readFileSync(new URL('../../tower-selection-blood.css', import.meta.url), 'utf8');
const graphics = readFileSync(new URL('../../graphics.ts', import.meta.url), 'utf8');

describe('Blood Moon selector art', () => {
  it('covers exactly five blood towers with unique bounded and static illustration assets', () => {
    expect(themes).toEqual(['spire', 'fangs', 'beacon', 'ziggurat', 'needle']);
    const assets = themes.map(file);
    expect(new Set(assets).size).toBe(5);
    expect(assets.reduce((n, svg) => n + Buffer.byteLength(svg), 0)).toBeLessThan(48 * 1024);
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
});

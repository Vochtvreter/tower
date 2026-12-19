/** Regression checks for the five Blood Moon selector illustrations and their lazy Enhanced-only presentation. */
import { describe, expect, it } from 'vitest';
import spire from '../../assets/refinement/blood-tower-spire.svg?raw';
import fangs from '../../assets/refinement/blood-tower-fangs.svg?raw';
import beacon from '../../assets/refinement/blood-tower-beacon.svg?raw';
import ziggurat from '../../assets/refinement/blood-tower-ziggurat.svg?raw';
import needle from '../../assets/refinement/blood-tower-needle.svg?raw';
import spireProgress from '../../assets/refinement/blood-tower-spire-progress.svg?raw';
import css from '../../tower-selection-blood.css?raw';
import graphics from '../../graphics.ts?raw';
import { SET_TWO_ORDER, TOWERS } from '../../game/data';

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
});

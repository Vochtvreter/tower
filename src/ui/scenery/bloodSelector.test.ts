/** Keep approved Blood Moon picker assets bounded, deferred and confined to their native locks and progress bands. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CROOKED_SPIRE, SET_TWO_ORDER, TOWERS } from '../../game/data';
// @ts-expect-error -- Vitest runs in Node; production TS intentionally omits Node typings.
import { readFileSync, readdirSync } from 'node:fs';

const cssLoads = vi.hoisted(() => ({ blood: vi.fn(), normal: vi.fn() }));
vi.mock('../../tower-selection-blood.css', () => { cssLoads.blood(); return {}; });
vi.mock('../../tower-selection-refined.css', () => { cssLoads.normal(); return {}; });
vi.mock('../../ui/scenery/install', () => ({ installScenery: vi.fn() }));
vi.mock('../../render/bitmaps', () => ({ clearBitmapCache: vi.fn() }));
vi.mock('../../ui/sprites', () => ({ setActorRefinement: () => false, setSpriteRefinement: vi.fn() }));

const root = new URL('../../../', import.meta.url);
const read = (file: string): string => readFileSync(new URL(file, root), 'utf8');
const css = read('src/tower-selection-blood.css').replace(/\/\*[\s\S]*?\*\//g, '');
const component = read('src/ui/TowerSelect.tsx');
const graphics = read('src/graphics.ts');
const themes = SET_TWO_ORDER.map(id => TOWERS[id].theme);
const scope = "html[data-graphics='refined'] .t-row > .t-shape.moonlit";
const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').replace(/"/g, "'");
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selectors, body]) => ({
  selectors: selectors.split(',').map(normalize),
  declarations: Object.fromEntries(body.split(';').filter(part => part.trim()).map(part => {
    const colon = part.indexOf(':');
    return [part.slice(0, colon).trim(), part.slice(colon + 1).trim().replace(/\s*!important$/, '')];
  })) as Record<string, string>,
}));
const style = (...selectors: string[]): Record<string, string> => Object.assign({}, ...rules
  .filter(rule => rule.selectors.some(selector => selectors.includes(selector))).map(rule => rule.declarations));

interface ApprovedAsset { theme: string; runtime: string; width: number; height: number; bytes: number; sha256: string }
const approval = JSON.parse(read('docs/blood-tower-graphics-approval.json')) as {
  status: string; runtimeBytes: number; assets: ApprovedAsset[];
};

/** Read the container without a native image dependency; decoding/pixel QA is separate. */
function webpChunks(bytes: Uint8Array): Map<string, Uint8Array> {
  const word = (at: number) => new TextDecoder().decode(bytes.subarray(at, at + 4));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  expect(word(0)).toBe('RIFF');
  expect(word(8)).toBe('WEBP');
  expect(view.getUint32(4, true) + 8).toBe(bytes.length);
  const chunks = new Map<string, Uint8Array>();
  let at = 12;
  while (at < bytes.length) {
    expect(at + 8).toBeLessThanOrEqual(bytes.length);
    const length = view.getUint32(at + 4, true);
    expect(at + 8 + length).toBeLessThanOrEqual(bytes.length);
    const name = word(at);
    expect(chunks.has(name), `duplicate ${name} chunk`).toBe(false);
    chunks.set(name, bytes.subarray(at + 8, at + 8 + length));
    at += 8 + length + (length & 1);
  }
  expect(at).toBe(bytes.length);
  return chunks;
}

/** Resolve the two simple inset clips numerically, so a gap or double-painted band fails. */
function verticalClip(value: string, progress: number): [number, number] {
  const resolved = value
    .replace(/var\(\s*--t-progress-height\s*,\s*0px\s*\)/g, `${progress}px`)
    .replace(/calc\(\s*(\d+)px\s*-\s*(\d+)px\s*\)/g, (_, a, b) => `${Number(a) - Number(b)}px`);
  const inset = /^inset\(([^()]*)\)$/.exec(resolved);
  expect(inset, 'bounded vertical progress clip').not.toBeNull();
  const values = inset![1].trim().split(/\s+/).map(value => {
    expect(value).toMatch(/^\d+(?:px)?$/);
    return parseInt(value, 10);
  });
  expect([1, 2, 3, 4]).toContain(values.length);
  const [top, right = top, bottom = top, left = right] = values;
  expect([right, left]).toEqual([0, 0]);
  return [top, 420 - bottom];
}

beforeEach(() => {
  vi.resetModules();
  cssLoads.blood.mockClear();
  cssLoads.normal.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe('approved Blood Moon tower picker', () => {
  it('ships exactly the five approved transparent 224×420 still images within the 160 KiB budget', async () => {
    expect(approval.status).toBe('approved-for-pull-request');
    expect(approval.assets.map(asset => asset.theme)).toEqual(themes);
    expect(themes).toHaveLength(5);
    const files: string[] = readdirSync(new URL('src/assets/refinement/', root));
    expect(files.filter(name => /^blood-tower-.*\.webp$/.test(name)).sort())
      .toEqual(themes.map(theme => `blood-tower-${theme}.webp`).sort());
    let total = 0;
    for (const asset of approval.assets) {
      expect(asset.runtime).toBe(`src/assets/refinement/blood-tower-${asset.theme}.webp`);
      const bytes = new Uint8Array(readFileSync(new URL(asset.runtime, root)));
      total += bytes.length;
      expect(bytes.length, asset.theme).toBe(asset.bytes);
      const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes));
      expect([...new Uint8Array(digest)].map(n => n.toString(16).padStart(2, '0')).join(''), asset.theme).toBe(asset.sha256);
      const chunks = webpChunks(bytes);
      const extended = chunks.get('VP8X')!;
      expect(extended?.length, asset.theme).toBe(10);
      const uint24 = (at: number) => extended[at] | (extended[at + 1] << 8) | (extended[at + 2] << 16);
      expect([uint24(4) + 1, uint24(7) + 1], asset.theme).toEqual([224, 420]);
      expect([asset.width, asset.height]).toEqual([224, 420]);
      expect(extended[0] & 0x10, 'alpha flag').toBe(0x10);
      expect(chunks.get('ALPH')?.length, 'alpha payload').toBeGreaterThan(0);
      expect(extended[0] & 0x02, 'no animated WebP').toBe(0);
      expect(chunks.has('ANIM') || chunks.has('ANMF')).toBe(false);
      const frame = chunks.get('VP8 ')!;
      expect(frame?.length).toBeGreaterThan(10);
      expect([...frame.subarray(3, 6)]).toEqual([0x9d, 0x01, 0x2a]);
      expect([(frame[6] | frame[7] << 8) & 0x3fff, (frame[8] | frame[9] << 8) & 0x3fff]).toEqual([224, 420]);
    }
    expect(total).toBe(approval.runtimeBytes);
    expect(total).toBeLessThan(160 * 1024);
  });

  it('applies only to Enhanced Blood Moon picker art, with no map, room, sky or ordinary-tower rules', () => {
    expect(rules.length).toBeGreaterThan(0);
    for (const rule of rules) for (const selector of rule.selectors) {
      expect(selector.startsWith(scope), selector).toBe(true);
      expect(selector).not.toMatch(/:not\(\.moonlit\)|tower-view|tower-grid|room-view|\.room\b|towers-inner|towers-ground/);
    }
    for (const theme of themes) {
      const binding = style(`${scope}.theme-${theme}`)['--blood-tower-illustration'];
      expect(binding).toMatch(new RegExp(`^url\\(['"]?\\./assets/refinement/blood-tower-${theme}\\.webp['"]?\\)$`));
    }
    const references = [...css.matchAll(/url\(\s*['"]?([^'"\s)]+)['"]?\s*\)/g)].map(match => match[1]);
    expect(references.sort()).toEqual(themes.map(theme => `./assets/refinement/blood-tower-${theme}.webp`).sort());
    expect(css).not.toMatch(/@import|@keyframes|--blood-map|blood-selector-sky|blood-room/);
  });

  it('retains native layout and lock visibility while both static art layers ignore pointer input', () => {
    const before = style(`${scope}::before`);
    const after = style(`${scope}.theme-spire::after`);
    for (const art of [before, after]) {
      expect([art.width, art.height, art.position]).toEqual(['224px', '420px', 'absolute']);
      expect(art['pointer-events']).toBe('none');
      expect(art.background).toBe(before.background);
    }
    const lock = style(`${scope} > .lock-badge`);
    expect(Number(lock['z-index'])).toBeGreaterThan(Math.max(Number(before['z-index']), Number(after['z-index'])));
    const locked = style(`${scope}:has(> .lock-badge)::before`);
    expect(Number(locked.opacity)).toBeGreaterThan(0);
    expect(Number(locked.opacity)).toBeLessThan(1);
    for (const rule of rules) {
      expect(rule.declarations.display).not.toBe('none');
      if (rule.declarations.visibility === 'hidden') {
        for (const selector of rule.selectors) expect(selector).toContain('> :not(.lock-badge)');
      }
      if (['width', 'height', 'position', 'left', 'bottom', 'transform'].some(key => key in rule.declarations)) {
        for (const selector of rule.selectors) expect(selector).toMatch(/::(?:before|after)$/);
      }
    }
    expect(component).toContain('class="lock-badge"');
  });

  it('uses the existing best-floor value for complementary 28px progress clips without double-painting alpha', () => {
    const expression = component.match(/'--t-progress-height':\s*`\$\{([^}]+)\}px`/)?.[1];
    expect(expression, 'native Spire progress value').toBeTruthy();
    const nativeHeight = new Function('best', 'count', `return (${expression});`) as (best: number, count: number) => number;
    const count = CROOKED_SPIRE.floors.length;
    expect(TOWERS[SET_TWO_ORDER[0]].floors.length).toBe(count);
    const dim = style(`${scope}::before`, `${scope}.theme-spire::before`);
    const lit = style(`${scope}.theme-spire::after`);
    expect(Number(dim.opacity)).toBeGreaterThan(0);
    expect(Number(dim.opacity)).toBeLessThan(Number(lit.opacity ?? 1));
    for (const best of [-1, 0, 1, 7, count - 1, count, count + 1]) {
      const height = nativeHeight(best, count);
      expect(height).toBe(best >= count ? 420 : best < 0 ? 0 : best * 28);
      const upper = verticalClip(dim['clip-path'], height);
      const lower = verticalClip(lit['clip-path'], height);
      expect([upper[0], lower[1]]).toEqual([0, 420]);
      expect(upper[1]).toBe(lower[0]);
      expect(lower[1] - lower[0]).toBe(height);
      for (let y = 0.5; y < 420; y++) {
        const layers = Number(y >= upper[0] && y < upper[1]) + Number(y >= lower[0] && y < lower[1]);
        expect(layers, `best ${best}, row ${Math.floor(y)}`).toBe(1);
      }
    }
  });

  it('adds no active filter, animation, canvas or independent timer', () => {
    for (const rule of rules) for (const [property, value] of Object.entries(rule.declarations)) {
      if (/^(?:filter|backdrop-filter|animation|transition)(?:-|$)/.test(property)) expect(value).toBe('none');
      expect(property).not.toBe('will-change');
    }
    const loader = graphics.match(/export function loadTowerSelectionGraphics\(\) \{([\s\S]*?)\n\}/)?.[1];
    expect(loader).toBeTruthy();
    expect(loader).not.toMatch(/requestAnimationFrame|setTimeout|setInterval|OffscreenCanvas|getContext/);
  });

  it('requests neither selector stylesheet before opening, then loads both only for Enhanced', async () => {
    vi.stubGlobal('document', { documentElement: { dataset: {} } });
    const { applyGraphicsMode, loadTowerSelectionGraphics } = await import('../../graphics');
    await vi.dynamicImportSettled();
    expect(cssLoads.blood).not.toHaveBeenCalled();
    expect(cssLoads.normal).not.toHaveBeenCalled();
    applyGraphicsMode('original');
    loadTowerSelectionGraphics();
    await vi.dynamicImportSettled();
    expect(cssLoads.blood).not.toHaveBeenCalled();
    expect(cssLoads.normal).not.toHaveBeenCalled();
    applyGraphicsMode('refined');
    await vi.dynamicImportSettled();
    expect(cssLoads.blood).not.toHaveBeenCalled();
    loadTowerSelectionGraphics();
    await vi.dynamicImportSettled();
    expect(cssLoads.blood).toHaveBeenCalledTimes(1);
    expect(cssLoads.normal).toHaveBeenCalledTimes(1);
  });

  it('keeps selector loading safe without a browser document', async () => {
    vi.stubGlobal('document', undefined);
    const { loadTowerSelectionGraphics } = await import('../../graphics');
    loadTowerSelectionGraphics();
    await vi.dynamicImportSettled();
    expect(cssLoads.blood).not.toHaveBeenCalled();
    expect(cssLoads.normal).not.toHaveBeenCalled();
  });
});

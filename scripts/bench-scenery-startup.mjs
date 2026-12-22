/**
 * Compare scenery startup work and pixel output with a prior install.ts.
 *
 *   node scripts/bench-scenery-startup.mjs [baseline-commit]
 *
 * The default uses the retained first partial-graphics source snapshot, so this
 * also runs in the Site checkout without the game's Git history. An explicit
 * baseline commit still uses git show. Node 24 supplies the TypeScript stripper.
 * An older installer paints every tower at the start and every blood tower as the
 * moon rises; today's paints one tower at a time (installTower), so every tower is
 * asked for here and the rules are compared whatever their order.
 * The canvas records exact RGBA input, replacing only PNG
 * compression with a SHA-256 URL. Counts are real calls made by the installer;
 * elapsed time is JS generation/packing work, not browser startup time or FPS.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const baseline = process.argv[2] ?? '8074fd0eee9581d0fa94dd1bc2123e3df749ab11';
const installPath = path.join(root, 'src/ui/scenery/install.ts');
const themesPath = path.join(root, 'src/ui/scenery/themes.ts');
const snapshot = path.join(root, 'scripts/baselines/partial-v1/scenery-install.ts');
const beforeSource = !process.argv[2] && existsSync(snapshot)
  ? readFileSync(snapshot, 'utf8')
  : execFileSync('git', ['show', `${baseline}:src/ui/scenery/install.ts`], { cwd: root, encoding: 'utf8' });

function loader(installSource) {
  const cache = new Map();
  function resolve(from, spec) {
    const base = path.resolve(path.dirname(from), spec);
    for (const p of [base, `${base}.ts`, path.join(base, 'index.ts')]) if (existsSync(p) && statSync(p).isFile()) return p;
    throw new Error(`Unresolved import ${spec} from ${from}`);
  }
  function load(file) {
    if (cache.has(file)) return cache.get(file).exports;
    const module = { exports: {} };
    cache.set(file, module);
    let js = stripTypeScriptTypes(file === installPath ? installSource : readFileSync(file, 'utf8'), { mode: 'strip' });
    js = js.replace(/import\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"];?/g, (_, bindings, spec) => {
      const names = bindings.split(',').map(s => s.trim()).filter(Boolean).map(s => s.replace(/\s+as\s+/, ':')).join(',');
      return `const {${names}} = require(${JSON.stringify(spec)});`;
    });
    js = js.replace(/export\s*\*\s*from\s*['"]([^'"]+)['"];?/g, (_, spec) => `Object.assign(module.exports, require(${JSON.stringify(spec)}));`);
    js = js.replace(/export\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"];?/g, (_, bindings, spec) => {
      const entries = bindings.split(',').map(s => s.trim()).filter(Boolean).map(s => {
        const [from, to = from] = s.split(/\s+as\s+/);
        return `${to}: reexport[${JSON.stringify(from)}]`;
      });
      return `{ const reexport = require(${JSON.stringify(spec)}); Object.assign(module.exports, {${entries.join(',')}}); }`;
    });
    const names = [];
    js = js.replace(/export\s+(const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/g, (_, kind, name) => {
      names.push(name);
      return `${kind} ${name}`;
    });
    js = js.replace(/export\s*\{([^}]+)\};?/g, (_, list) => {
      for (const name of list.split(',')) if (name.trim()) names.push(name.trim());
      return '';
    });
    if (/^\s*(import|export)\s/m.test(js)) throw new Error(`Unhandled module syntax in ${file}`);
    js += `\nObject.assign(module.exports, {${names.join(',')}});`;
    new Function('module', 'exports', 'require', js)(module, module.exports, spec => load(resolve(file, spec)));
    return module.exports;
  }
  return { ...load(installPath), themes: Object.keys(load(themesPath).SCENERY) };
}

function documentMock() {
  const styles = new Map();
  const canvases = [];
  const stats = { canvasAllocations: 0, contextRequests: 0, pngEncodes: 0, encodedPixels: 0, imageDataAllocations: 0, parseCalls: 0 };
  const document = {
    documentElement: { dataset: { graphics: 'refined' } },
    getElementById: id => styles.get(id),
    head: { appendChild: style => styles.set(style.id, style) },
    createElement(tag) {
      if (tag === 'style') return { id: '', textContent: '' };
      assert.equal(tag, 'canvas');
      stats.canvasAllocations++;
      let pixels;
      const canvas = {
        width: 0, height: 0,
        getContext(type) {
          assert.equal(type, '2d');
          stats.contextRequests++;
          return {
            createImageData(w, h) {
              stats.imageDataAllocations++;
              return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
            },
            putImageData(img, x, y) {
              assert.equal(x, 0); assert.equal(y, 0);
              assert.equal(img.width, canvas.width); assert.equal(img.height, canvas.height);
              pixels = img.data;
            },
          };
        },
        toDataURL(type) {
          assert.equal(type, 'image/png');
          stats.pngEncodes++;
          stats.encodedPixels += canvas.width * canvas.height;
          const hash = createHash('sha256').update(`${canvas.width}x${canvas.height}:`).update(pixels).digest('hex');
          return `data:image/png;mock,${hash}`;
        },
      };
      canvases.push(canvas);
      return canvas;
    },
  };
  return { document, styles, canvases, stats };
}

function run(api, countParses = false) {
  const mock = documentMock();
  const savedDocument = globalThis.document;
  const savedParse = globalThis.parseInt;
  globalThis.document = mock.document;
  if (countParses) globalThis.parseInt = (...args) => { mock.stats.parseCalls++; return savedParse(...args); };
  try {
    const pale = () => { for (const theme of api.themes) api.installTower?.(theme, false); };
    const moon = api.installMoonScenery ?? (() => { for (const theme of api.themes) api.installTower(theme, true); api.installMoonShapes(); });
    const start = performance.now();
    api.installScenery();
    const atStart = { ...mock.stats };
    const startMs = performance.now() - start;
    pale();
    const ordinary = { ...mock.stats };
    const ordinaryMs = performance.now() - start;
    const moonStart = performance.now();
    moon();
    const moonMs = performance.now() - moonStart;
    const total = { ...mock.stats };
    // The installers are one-shot and leave no live-sized scratch canvases.
    api.installScenery(); pale(); moon();
    assert.deepEqual(mock.stats, total);
    assert.ok(mock.canvases.every(c => c.width === 0 && c.height === 0));
    return { atStart, ordinary, total, startMs, ordinaryMs, moonMs, rules: [...mock.styles.values()].flatMap(s => s.textContent.split('\n')).sort() };
  } finally {
    globalThis.document = savedDocument;
    globalThis.parseInt = savedParse;
  }
}

/** The Towers screen's blood silhouettes share their stained bricks in a rule of their own, which an older installer had no need of. */
const shared = rule => rule.startsWith('.t-shape.moonlit { --sc-bricks:');
const same = (a, b, message) => assert.deepEqual(b.rules.filter(r => !shared(r)), a.rules.filter(r => !shared(r)), message);

const before = loader(beforeSource);
const after = loader(readFileSync(installPath, 'utf8'));
// Count parse calls separately so the counter does not distort timed samples.
// This also warms each generator; discard JIT/cache warm-up from timings.
const oldCounts = run(before, true), newCounts = run(after, true);
same(oldCounts, newCounts);
const oldRuns = [], newRuns = [];
for (let i = 0; i < 7; i++) {
  const a = run(before), b = run(after);
  same(a, b, 'Original, refined and Moon CSS must preserve every encoded pixel and rule');
  oldRuns.push(a); newRuns.push(b);
}
const median = xs => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const summarize = (runs, counts) => ({
  atStart: counts.atStart,
  ordinary: counts.ordinary,
  ordinaryAndMoon: counts.total,
  medianGenerationAndPackingMs: {
    atStart: +median(runs.map(r => r.startMs)).toFixed(2),
    ordinary: +median(runs.map(r => r.ordinaryMs)).toFixed(2),
    moon: +median(runs.map(r => r.moonMs)).toFixed(2),
  },
});
console.log(JSON.stringify({
  baseline,
  outputEquality: 'exact RGBA-derived CSS match for original, refined and Moon rules',
  caveat: 'PNG compression is replaced by a pixel hash; timings are not browser startup or FPS.',
  before: summarize(oldRuns, oldCounts),
  after: summarize(newRuns, newCounts),
}, null, 2));

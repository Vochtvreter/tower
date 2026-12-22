/**
 * Quick all-room graphics review check against the approved hybrid preview.
 *
 *   node scripts/bench-room-graphics.mjs [baseline-commit]
 *
 * Run from an available checkout with Node 24 and @napi-rs/canvas (the supplied
 * primary runtime already includes it). This is an offline CPU check: no web
 * browser, GPU, actual network loading, or game frame rate is measured.
 * Standard output is JSON so the exact run can be retained in the review.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { loadImage } = require('@napi-rs/canvas');
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const baseline = process.argv[2] ?? '2a633bc82074ed37cc3b327ba8e29fb82223e657';
const git = args => execFileSync('git', args, { cwd: root });
// Publishing via a repository API can give an identical source tree a new
// commit identity. Keep the historical review ID, but accept only an exact
// tree match when that local commit is absent from a clean PR checkout.
const approvedTree = 'dafa22cb69d568ecd5fec3ab4d6b77edea5daaf8';
let resolvedBaseline = baseline;
try {
  execFileSync('git', ['cat-file', '-e', `${baseline}^{commit}`], { cwd: root, stdio: 'ignore' });
} catch (error) {
  if (baseline !== '2a633bc82074ed37cc3b327ba8e29fb82223e657') throw error;
  const match = git(['log', '--all', '--format=%H %T']).toString().split('\n')
    .map(line => line.split(' ')).find(([, treeSha]) => treeSha === approvedTree);
  assert.ok(match, 'Fetch the PR branch with full history: the exact approved hybrid baseline tree is required');
  resolvedBaseline = match[0];
}
const tree = prefix => git(['ls-tree', '-r', '--name-only', resolvedBaseline, '--', prefix]).toString().trim().split('\n').filter(Boolean);
const oldFile = file => git(['show', `${resolvedBaseline}:${file}`]);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const round = value => Math.round(value * 100) / 100;

const materialRoot = 'src/assets/refinement';
const oldPaths = tree(materialRoot).filter(file => /\.(webp|png|jpe?g)$/.test(file));
const newPaths = readdirSync(path.join(root, materialRoot), { recursive: true })
  .filter(file => /\.(webp|png|jpe?g)$/.test(file))
  .map(file => `${materialRoot}/${file.replaceAll(path.sep, '/')}`).sort();
const decodedContent = new Map();

async function inspect(file, bytes) {
  const hash = sha(bytes);
  // The accepted Spire is intentionally identical. Measure identical content
  // once so scheduler/JIT noise cannot look like an asset performance change.
  if (decodedContent.has(hash)) return { ...decodedContent.get(hash), file };
  // Warm the library once per asset, then decode a fresh Image from source bytes
  // in each sample. Disk reads are outside the measured interval.
  const warm = await loadImage(bytes);
  const width = warm.width, height = warm.height;
  assert.ok(width > 0 && height > 0, `Cannot decode ${file}`);
  const decodeMs = [];
  for (let i = 0; i < 7; i++) {
    const start = performance.now();
    const decoded = await loadImage(bytes);
    decodeMs.push(performance.now() - start);
    assert.equal(decoded.width, width);
    assert.equal(decoded.height, height);
  }
  const result = {
    file,
    bytes: bytes.length,
    width,
    height,
    pixels: width * height,
    rgbaBytes: width * height * 4,
    cpuDecodeMedianMs: round(median(decodeMs)),
    cpuDecodeMinMs: round(Math.min(...decodeMs)),
    cpuDecodeMaxMs: round(Math.max(...decodeMs)),
    sha256: hash,
  };
  decodedContent.set(hash, result);
  return result;
}

const oldAssets = [];
for (const file of oldPaths) oldAssets.push(await inspect(file, oldFile(file)));
const newAssets = [];
for (const file of newPaths) newAssets.push(await inspect(file, readFileSync(path.join(root, file))));

const total = assets => ({
  assets: assets.length,
  compressedBytes: assets.reduce((n, asset) => n + asset.bytes, 0),
  decodedRgbaBytesIfAllRetained: assets.reduce((n, asset) => n + asset.rgbaBytes, 0),
  largestSingleCompressedBytes: Math.max(0, ...assets.map(asset => asset.bytes)),
  largestSingleDecodedRgbaBytes: Math.max(0, ...assets.map(asset => asset.rgbaBytes)),
});

function unchanged(paths) {
  const checked = paths.filter(file => !file.endsWith('.test.ts'));
  const changed = checked.filter(file => !existsSync(path.join(root, file)) || sha(oldFile(file)) !== sha(readFileSync(path.join(root, file))));
  return { filesChecked: checked.length, allByteIdentical: changed.length === 0, changed };
}

const renderer = unchanged([
  ...tree('src/render'),
  ...tree('src/ui/room'),
  'src/ui/RoomView.tsx',
  'src/frameRate.ts',
  'src/beat.ts',
]);
const scenery = unchanged(tree('src/ui/scenery'));

const cssPath = 'src/graphics-refinement.css';
function readCssTree(read) {
  const seen = new Set(), sources = [];
  function visit(file) {
    if (seen.has(file)) return;
    seen.add(file);
    const bytes = read(file);
    sources.push({ file, bytes });
    const css = bytes.toString().replace(/\/\*[\s\S]*?\*\//g, '');
    for (const match of css.matchAll(/@import\s+['"]([^'"]+)['"]/g)) {
      assert.ok(match[1].startsWith('.'), 'The review CSS graph must be local');
      visit(path.posix.normalize(path.posix.join(path.posix.dirname(file), match[1])));
    }
  }
  visit(cssPath);
  return sources;
}
function cssAudit(sources) {
  const bytes = Buffer.concat(sources.map(source => source.bytes));
  const css = bytes.toString().replace(/\/\*[\s\S]*?\*\//g, '');
  const declarations = property => [...css.matchAll(new RegExp(`(?:^|[;{])\\s*(${property})\\s*:\\s*([^;}]+)`, 'g'))]
    .map(match => `${match[1]}: ${match[2].trim()}`);
  const imagePaths = [...new Set([...css.matchAll(/url\(\s*['"]?([^)'"\s]+)['"]?\s*\)/g)].map(match => match[1]))];
  const missingLocalImages = imagePaths.filter(file => file.startsWith('.') && !existsSync(path.resolve(root, path.dirname(cssPath), file)));
  return {
    files: sources.map(source => source.file),
    sourceBytes: bytes.length,
    imageUrls: imagePaths,
    keyframes: (css.match(/@(?:-webkit-)?keyframes\b/g) ?? []).length,
    animations: declarations('animation(?:-[a-z-]+)?'),
    filters: declarations('(?:backdrop-)?filter'),
    willChange: declarations('will-change'),
    missingLocalImages,
  };
}

const beforeCss = cssAudit(readCssTree(oldFile));
const afterCss = cssAudit(readCssTree(file => readFileSync(path.join(root, file))));
assert.deepEqual(afterCss.missingLocalImages, [], 'Every production material URL must exist');

// The startup harness substitutes the old install.ts only. Therefore assert
// that all its other dependencies are byte-identical before interpreting it
// as a complete approved-baseline vs candidate comparison.
const changedSceneryDependencies = scenery.changed.filter(file => file !== 'src/ui/scenery/install.ts');
assert.deepEqual(changedSceneryDependencies, [], 'Update the startup harness if scenery dependencies change');
const startup = JSON.parse(execFileSync(process.execPath, ['scripts/bench-scenery-startup.mjs', resolvedBaseline], {
  cwd: root,
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
}));

console.log(JSON.stringify({
  baseline,
  resolvedBaseline,
  baselineTree: git(['rev-parse', `${resolvedBaseline}^{tree}`]).toString().trim(),
  measuredAt: new Date().toISOString(),
  method: {
    imageDecode: 'Skia CPU decode through @napi-rs/canvas; one warm-up, seven fresh Image decodes per unique asset hash; source bytes already in memory; median/min/max reported; identical before/after content shares one measurement',
    startup: 'Native scenery installer with exact RGBA recording canvas, replacing PNG compression with pixel hashing; seven interleaved before/after runs',
    sourceComparison: 'Byte comparison against approved Git revision for renderer, frame policy, shared CSS animation beat, room mounting, and scenery generators',
    transfer: 'File bytes and intended CSS asset references; actual browser requests/cache behavior are not measured',
  },
  limitations: [
    'These measurements are not browser FPS, GPU time, frame stability, load time, battery consumption, or a device benchmark.',
    'RGBA bytes are width × height × 4, not measured browser resident memory. GPU texture overhead, transient decoder memory, and caching policy can differ.',
    'A scene references its own material. Browsers may retain previously visited materials; aggregate decoded totals are included to expose that potential cost.',
    'Static CSS source audits do not prove compositor behavior. A real device trace is required to establish performance improvement or absence of frame regressions.',
  ],
  before: { totals: total(oldAssets), materials: oldAssets, refinementCss: beforeCss },
  after: { totals: total(newAssets), materials: newAssets, refinementCss: afterCss },
  invariants: { rendererAndFramePolicy: renderer, sceneryGeneration: scenery },
  sceneryStartup: startup,
}, null, 2));

/** Check approved selector pixels, progress clipping, deferred production loading and static asset cost. */
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { performance } from 'node:perf_hooks';
import path from 'node:path';
import { build } from 'vite';
import { authoringTools, buildSelectorStylesheet, canvasOfPic, root, selectorScope, sha256, stylesheet } from './build-tower-selection.mjs';

assert.ok(process.argv.slice(2).every(arg => arg === '--report'), 'Usage: node scripts/check-tower-selection.mjs [--report]');
const read = file => readFile(path.join(root, file), 'utf8');
const approval = JSON.parse(await read('docs/tower-selection-approval.json'));
const baked = await buildSelectorStylesheet(), css = await read(stylesheet), checks = [];
const passed = (name, detail) => checks.push({ name, passed: true, detail });
const urlsOf = text => [...text.matchAll(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/g)].map(m => Buffer.from(m[1], 'base64'));
const { art } = baked, { createCanvas, loadImage, versions } = authoringTools();

// Approval is tied to image content, so extracting the authoring module cannot silently alter art.
assert.equal(approval.status, 'approved');
assert.equal(css, baked.css, 'Committed stylesheet does not reproduce from editable authoring source');
assert.equal(baked.assets.length, 11);assert.equal(approval.runtimeAssets.length, 11);
const assetRecords = [];
for (const asset of baked.assets) {
  const expected = approval.runtimeAssets.find(a => a.key === asset.key);assert.ok(expected, `Missing approval for ${asset.key}`);
  assert.deepEqual(asset.dimensions, expected.dimensions);assert.equal(asset.encodedSha256, expected.encodedSha256);assert.equal(asset.paintedRGBASha256, expected.paintedRGBASha256);
  assetRecords.push({ key: asset.key, dimensions: asset.dimensions, encodedBytes: asset.bytes.length, encodedSha256: asset.encodedSha256, paintedRGBASha256: asset.paintedRGBASha256 });
}
const pics = { open: sha256(JSON.stringify(art.selectorTowerPic('spire'))), locked: sha256(JSON.stringify(art.selectorTowerPic('spire', { locked: true }))), progress: sha256(JSON.stringify(art.selectorProgressPic())) };
assert.deepEqual(pics, approval.approvedSpirePics);assert.equal(sha256(JSON.stringify(pics)), approval.approvedSpireArtHash);
passed('Approved art reproduces exactly', 'All 11 WebP payloads and canonical decoded RGBA hashes match approval; committed CSS reproduces byte-for-byte from the independent editable painters.');

// Scope preserves native layout and interaction, while the Classic and Blood Moon views stay native.
const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ selector: m[1].trim(), body: m[2] }));
for (const rule of rules) for (const selector of rule.selector.split(',')) assert.ok(selector.trim().startsWith(selectorScope));
assert.doesNotMatch(css, /data-tower-study|tower-view|round3|@keyframes|backdrop-filter|will-change|display:\s*none/);
assert.match(css, /visibility: hidden !important/);assert.match(css, /pointer-events: none/);assert.match(css, /> \.lock-badge \{ z-index: 1;/);
for (const m of css.matchAll(/\b(?:filter|animation):\s*([^;]+);/g)) assert.match(m[1].trim(), /^none(?:\s*!important)?$/);
for (const asset of baked.assets) assert.deepEqual(asset.dimensions, [224, 420]);
const rgbaBytes = baked.assets.reduce((sum, a) => sum + a.dimensions[0] * a.dimensions[1] * 4, 0);assert.equal(rgbaBytes, 4139520);
const nativeCss = await read('src/styles.css');assert.match(nativeCss, /grid-template-columns: 112px minmax\(0, 1fr\)/);assert.match(nativeCss, /grid-auto-rows: 180px/);assert.match(nativeCss, /\.t-row > \.t-shape \{ transform: scale\(\.42\)/);
passed('Bounded native integration', 'Enhanced ordinary towers use static 224×420 illustrations; original dimensions, compact portrait layout, lock badges and hit targets remain. Classic and Blood Moon selectors are outside the CSS scope.');

// Exercise the actual progress texture with the unchanged native clipping formula.
const progress = canvasOfPic(art.selectorProgressPic()), bands = art.SPIRE_SELECTOR_LIGHTS, probes = [];
assert.equal(bands.length, 12);
for (const [floor, band] of bands.entries()) {
  assert.equal(band.floor, floor);assert.equal(band.top, 420 - (floor + 1) * 28);assert.equal(band.bottom, 420 - floor * 28);
  for (const window of band.windows) {
    assert.ok(window.x >= 0 && window.x + window.w <= 224 && window.y >= band.top && window.y + window.h <= band.bottom);
    const x = window.x + 2, y = window.y + 6;assert.equal(progress.getContext('2d').getImageData(x, y, 1, 1).data[3], 255);probes.push({ floor, x, y });
  }
}
const progressChecks = [];
for (const best of [0, 7, 12]) {
  const height = best >= 12 ? 420 : Math.max(0, best) * 28, top = 420 - height, canvas = createCanvas(224, 420), context = canvas.getContext('2d');
  context.beginPath();context.rect(0, top, 224, height);context.clip();context.drawImage(progress, 0, 0);
  const pixels = context.getImageData(0, 0, 224, 420).data;let visibleLamps = 0;
  for (const probe of probes) { const visible = pixels[(probe.y * 224 + probe.x) * 4 + 3] > 0;assert.equal(visible, probe.floor < best);visibleLamps += Number(visible); }
  for (let i = 3; i < top * 224 * 4; i += 4) assert.equal(pixels[i], 0);
  progressChecks.push({ best, clipTop: top, clipHeight: height, visibleLamps });canvas.width = canvas.height = 0;
}
progress.width = progress.height = 0;
const selectorSource = await read('src/ui/TowerSelect.tsx'), authoringSource = await read('src/ui/scenery/selectorArt.ts');
assert.ok(selectorSource.includes("'--t-progress-height': `${best >= count ? 420 : Math.max(0, best) * 28}px`"));
assert.match(authoringSource, /for \(let y = band\.top; y < band\.bottom; y\+\+\)/);assert.match(authoringSource, /const target = onlyLight \? pic\(p\.w, p\.h\) : p/);
assert.doesNotMatch(authoringSource, /towerFinish|towerRefresh|moonStain|from ['"]\.\/install['"]/);
passed('Progress lamps follow saved best floor', 'Native clip checks at best floors 0, 7 and 12 reveal exactly 0, 18 and 29 lamps; each source halo is restricted to its own 28-pixel floor band.');

// Production graph, not source naming alone, must establish the authoring/runtime boundary.
const graphics = await read('src/graphics.ts'), loader = graphics.match(/export function loadTowerSelectionGraphics\(\) \{([\s\S]*?)\n\}/)?.[1];assert.ok(loader);
assert.match(loader, /selected === 'refined'/);assert.match(loader, /import\('\.\/tower-selection-refined\.css'\)/);assert.doesNotMatch(loader, /towerStudy|towerGraphics/);
assert.equal((graphics.match(/tower-selection-refined\.css/g) || []).length, 1);
assert.ok(selectorSource.includes('loadTowerSelectionGraphics();'));assert.ok(selectorSource.includes('return onGraphicsChange(loadTowerSelectionGraphics);'));
const graph = { authoringModules: [], selectorStaticImports: [], selectorDynamicImports: [], unrelatedStudyModules: [] };
const result = await build({ root, logLevel: 'error', build: { write: false }, plugins: [{ name: 'verify-approved-selector-isolation', generateBundle(_options, bundle) {
  for (const [file, chunk] of Object.entries(bundle)) {
    if (chunk.type !== 'chunk') continue;
    const modules = Object.keys(chunk.modules);
    graph.authoringModules.push(...modules.filter(id => /\/selectorArt\.ts$|\/build-tower-selection\.mjs$/.test(id)));
    graph.unrelatedStudyModules.push(...modules.filter(id => /\/(?:towerFinish|towerRefresh)\.ts$|tower-view-(?:carved|lantern|refined)|round3-materials/.test(id)));
    if (chunk.imports.some(id => /tower-selection-refined/.test(id))) graph.selectorStaticImports.push(file);
    for (const to of chunk.dynamicImports.filter(id => /tower-selection-refined/.test(id))) graph.selectorDynamicImports.push({ from: file, to });
  }
} }] });
const output = (Array.isArray(result) ? result : [result]).flatMap(b => b.output);
assert.deepEqual(graph.authoringModules, []);assert.deepEqual(graph.selectorStaticImports, []);assert.deepEqual(graph.unrelatedStudyModules, []);assert.ok(graph.selectorDynamicImports.length);
const html = output.find(a => a.fileName === 'index.html')?.source?.toString();assert.ok(html);assert.doesNotMatch(html, /tower-selection-refined/);
const built = output.find(a => a.type === 'asset' && /tower-selection-refined-.*\.css$/.test(a.fileName));assert.ok(built);
const production = Buffer.from(built.source), productionRefs = urlsOf(production.toString());assert.equal(productionRefs.length, 11);
assert.deepEqual(productionRefs.map(sha256), baked.assets.map(a => a.encodedSha256));
passed('Picker art is deferred and authoring stays out of runtime', 'The Towers mount/mode observer requests the stylesheet only in Enhanced mode. Entry HTML has no selector CSS; production has a dynamic import, no authoring module, and no pending map or floor study.');

// This small CPU measurement describes decoding only; it is not a browser frame-time claim.
const samples = [];
for (let run = 0; run < 14; run++) {
  const start = performance.now();for (const asset of baked.assets) await loadImage(asset.bytes);
  if (run >= 3) samples.push(performance.now() - start);
}
const sorted = [...samples].sort((a, b) => a - b);
const footprint = { sourceFile: stylesheet, sourceBytes: Buffer.byteLength(css), sourceGzip9Bytes: gzipSync(css, { level: 9 }).length, productionFile: built.fileName, productionBytes: production.length, productionGzip9Bytes: gzipSync(production, { level: 9 }).length, images: baked.assets.length, embeddedImageBytes: baked.assets.reduce((sum, a) => sum + a.bytes.length, 0), decodedRGBAUpperBoundBytes: rgbaBytes, activeFivePlusProgressRGBABytes: 224 * 420 * 4 * 6 };
const decode = { method: 'Node @napi-rs/canvas loadImage, all 11 images serially; 3 warm-ups then 11 samples', samplesMs: samples, medianMs: sorted[5], minMs: sorted[0], maxMs: sorted.at(-1), browser: false };
passed('Production bytes and CPU decode measured', 'Current emitted CSS and all image dimensions/bytes are measured; decoded RGBA is a source-resolution upper bound, not observed browser memory.');
const report = { schema: 1, candidateId: approval.candidateId, qualification: 'Static source/production graph checks and Node CPU image decode only; no browser FPS, GPU or mobile-device result.', tooling: versions, checks, assets: assetRecords, progressChecks, footprint, decode, graph, entryHtmlRequestsSelectorCss: false, runtimePaintingAdded: false, animationLoopsAdded: false };
if (process.argv.includes('--report')) {
  await writeFile(path.join(root, 'docs/tower-selection-performance.json'), JSON.stringify(report, null, 2) + '\n');
  const ki = n => (n / 1024).toFixed(1), mi = n => (n / 1048576).toFixed(2);
  await writeFile(path.join(root, 'docs/tower-selection-performance.md'), `# Approved tower selector: reproduction and performance\n\nApproved candidate: \`${approval.candidateId}\`. The five ordinary picker illustrations, their open and locked states, and Spire progress lights reproduce the approved image hashes. Only the picker is promoted; climbing-map and floor-study assets are absent from this change.\n\n## Measured footprint\n\n| Measure | Result |\n|---|---:|\n| Deferred production stylesheet, gzip level 9 | ${footprint.productionGzip9Bytes.toLocaleString('en-US')} B (${ki(footprint.productionGzip9Bytes)} KiB) |\n| Unique lossless images | ${footprint.images} |\n| Source dimensions per image | 224 × 420 |\n| Embedded image payloads | ${footprint.embeddedImageBytes.toLocaleString('en-US')} B |\n| All-state raw RGBA upper bound | ${mi(rgbaBytes)} MiB |\n| Five visible illustrations plus progress overlay | ${mi(footprint.activeFivePlusProgressRGBABytes)} MiB |\n| CPU decode median, 11 samples after 3 warm-ups | ${decode.medianMs.toFixed(2)} ms |\n\nThe stylesheet is requested when the Towers screen opens in Enhanced graphics, or switches to Enhanced while open. Classic graphics and Blood Moon silhouettes retain the native art. There is no new runtime painting or animation loop. The production graph contains no authoring module or unrelated graphics study.\n\nThese figures describe encoded bytes, source-resolution RGBA, and CPU decoding on the execution host. They do not measure browser memory, GPU compositing, interaction or frame rate. Managed browser preview was unavailable during review, so no browser FPS claim is made.\n\n## Checks\n\n${checks.map(c => `- ${c.detail}`).join('\n')}\n\n## Reproduce\n\nNormal \`npm ci\`, \`npm test\`, and \`npm run build\` use the committed static stylesheet and do not require native image tools. Editable artwork lives in \`src/ui/scenery/selectorArt.ts\`. To rebuild or audit it, install optional pinned tools without changing the project's dependency manifests:\n\n\`npm install --no-save --package-lock=false @napi-rs/canvas@0.1.100 sharp@0.35.6\`\n\nThen run:\n\n\`node scripts/build-tower-selection.mjs --check\` — verify the committed stylesheet reproduces exactly.\n\n\`node scripts/check-tower-selection.mjs\` — verify approval hashes, lighting boundaries, scope and the production graph; measure the current budget.\n\n\`node scripts/build-tower-selection.mjs\` — rebuild after an intentional artwork edit. New artwork must receive a new approval record before the approval checker passes.\n\n\`node scripts/check-tower-selection.mjs --report\` — refresh the JSON and Markdown performance records.\n\nThe encoder is pinned to canvas 0.1.100, sharp 0.35.6 and libwebp 1.6.0. The bake preserves the reviewed Canvas → PNG → lossless WebP path and checks canonical straight-alpha RGBA equality. A different encoder is rejected rather than silently changing approved bytes.\n`);
}
console.log(JSON.stringify({ candidateId: report.candidateId, checks: checks.length, footprint, decodeMedianMs: decode.medianMs, progressChecks, graph }, null, 2));

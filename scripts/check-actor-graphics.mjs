/** Validate selected actor art, payloads, fresh-main preservation and cached drawing work using tracked proof data only. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { gzipSync } from 'node:zlib';
import { ROOT, APPROVAL, OPTIONS, TIME, createCanvas, nativeRuntime, setOption, artPixels, foePose, heroPose, sha } from './actor-art-tools.mjs';

const require = createRequire(import.meta.url), sharp = require('sharp');
const approval = JSON.parse(await readFile(APPROVAL, 'utf8'));
assert.equal(approval.review.candidateId, 'actors-2cf17279cd9f8be49fd6');
assert.equal(approval.authorization.selectedOption, 'forged');
const round = value => Math.round(value * 1000) / 1000;
const allocated = [], paint = { fills: 0, blits: 0 };
function offscreen() {
  const image = createCanvas(1, 1);
  // Skia maps a zero dimension to its default size; record the HTML release request faithfully.
  for (const axis of ['width', 'height']) {
    let owner = image, descriptor;
    while (owner && !descriptor) { descriptor = Object.getOwnPropertyDescriptor(owner, axis); owner = Object.getPrototypeOf(owner); }
    let requested = 1;
    Object.defineProperty(image, axis, { configurable: true, get: () => requested, set(value) { requested = Number(value); descriptor.set.call(image, Math.max(1, requested)); } });
  }
  const context = image.getContext('2d'), fill = context.fillRect.bind(context), blit = context.drawImage.bind(context);
  context.fillRect = (...args) => { paint.fills++; return fill(...args); };
  context.drawImage = (...args) => { paint.blits++; return blit(...args); };
  allocated.push(image);
  return image;
}
const game = await nativeRuntime(offscreen);
assert.deepEqual(game.ACTOR_SPRITE_KEYS, approval.native.sprites.map(value => value.key), 'Native actor coverage changed');
assert.equal(game.MONSTER_CATALOG.length, 44);
assert.equal(game.CLIMBER_CATALOG.length, 3);
assert.equal('setActorStudy' in game.sprites, false);
assert.equal('actorStudyMode' in game.sprites, false);
for (const option of OPTIONS) {
  setOption(game, option.id);
  assert.equal(game.sprites.actorRefinementEnabled(), option.id === 'forged');
  const table = [];
  for (const expected of approval.native.sprites) {
    const art = game.sprites.spriteArt(expected.key), pixels = artPixels(art);
    assert.equal(sha(JSON.stringify(art)), option.id === 'original' ? expected.originalArtSha256 : expected.selectedArtSha256, `${option.id}/${expected.key}: selected art changed`);
    assert.equal(art.size, expected.size);
    assert.equal(sha(pixels.mask), expected.alphaMaskSha256);
    assert.deepEqual(pixels.bounds, expected.bounds);
    assert.deepEqual(game.bitmaps.artBox(expected.key), expected.bitmapBounds);
    table.push([expected.key, art]);
  }
  assert.equal(sha(JSON.stringify(table)), option.id === 'original' ? approval.native.originalTableSha256 : approval.native.selectedTableSha256);
}
for (const source of approval.preservation.protectedFiles) assert.equal(sha(await readFile(path.join(ROOT, source.file))), source.sha256, `${source.file}: unrelated fresh-main content changed`);

async function filesUnder(directory) {
  const result = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) result.push(...await filesUnder(file));
    else result.push(path.relative(ROOT, file).split(path.sep).join('/'));
  }
  return result;
}
assert.deepEqual((await filesUnder(path.join(ROOT, 'src/ui/actors'))).sort(), approval.assets.map(asset => asset.file).sort(), 'Only the 39 selected runtime payloads may ship');
const alpha = rgba => { const out = Buffer.alloc(rgba.length / 4); for (let i = 0; i < out.length; i++) out[i] = rgba[i * 4 + 3]; return out; };
let sheetBytes = 0, sheetRgba = 0, skillBytes = 0, skillFrames = 0;
for (const asset of approval.assets) {
  const bytes = await readFile(path.join(ROOT, asset.file));
  assert.equal(bytes.length, asset.bytes);
  assert.equal(sha(bytes), asset.encodedSha256, `${asset.file}: selected payload changed`);
  const original = await readFile(path.join(ROOT, asset.originalFile));
  assert.equal(sha(original), asset.originalSha256, `${asset.originalFile}: Classic asset changed`);
  if (asset.kind === 'sheet') {
    const { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height, info.channels], [asset.width, asset.height, 4]);
    assert.equal(sha(data), asset.rgbaSha256, `${asset.file}: decoded painted pixels changed`);
    assert.equal(sha(alpha(data)), asset.alphaMaskSha256);
    const native = await sharp(original).ensureAlpha().raw().toBuffer();
    assert.equal(sha(alpha(native)), asset.alphaMaskSha256, `${asset.file}: original silhouette changed`);
    sheetBytes += bytes.length; sheetRgba += data.length;
  } else {
    const metadata = await sharp(bytes, { animated: true }).metadata();
    const native = await sharp(original, { animated: true }).metadata();
    assert.deepEqual([metadata.width, metadata.pageHeight, metadata.pages, metadata.delay], [asset.width, asset.height, asset.frames, asset.frameDelaysMs]);
    assert.deepEqual([native.width, native.pageHeight, native.pages, native.delay], [asset.width, asset.height, asset.frames, asset.frameDelaysMs], `${asset.id}: Classic clip dimensions/timing changed`);
    assert.equal(asset.frameDelaysMs.reduce((sum, delay) => sum + delay, 0), asset.durationMs);
    const rgba = await sharp(bytes, { animated: true }).ensureAlpha().raw().toBuffer();
    const frameBytes = asset.width * asset.height * 4;
    assert.equal(rgba.length, frameBytes * asset.frames);
    for (let frame = 0; frame < asset.frames; frame++) assert.equal(sha(rgba.subarray(frame * frameBytes, (frame + 1) * frameBytes)), asset.rgbaFrameSha256[frame], `${asset.id}: decoded frame ${frame} changed`);
    skillBytes += bytes.length; skillFrames += asset.frames;
  }
}

// The same 300 native cases used in review, without room fixtures or gallery dependencies.
const cases = [];
for (const item of game.MONSTER_CATALOG) for (const px of [.5, 1, 2]) {
  cases.push({ id: `${item.id}@${px}`, kind: 'monster', item, px, state: 'idle' });
  if (item.moon && !item.final) cases.push({ id: `${item.id}-held@${px}`, kind: 'monster', item, px, state: 'held' });
}
for (const id of ['bones', 'keeper', 'eclipse']) for (const state of ['elite', 'tainted', 'frozen', 'attack', 'attack-b']) {
  const item = { ...game.MONSTER_CATALOG.find(value => value.id === id) };
  if (state === 'elite' && !item.boss) item.size = 160;
  cases.push({ id: `${id}-${state}@1`, kind: 'monster', item, px: 1, state });
}
for (const hero of game.CLIMBER_CATALOG) for (let worn = 0; worn < 10; worn++) for (const px of [.5, 1, 2]) cases.push({ id: `${hero.id}-${worn}@${px}`, kind: 'climber', classId: hero.id, worn, px });
function drawCase(context, entry) {
  context.setTransform(entry.px, 0, 0, entry.px, 80 * entry.px, 80 * entry.px);
  if (entry.kind === 'monster') game.drawFoe(context, foePose(game, entry.item, entry.state), TIME, entry.px, false);
  else { const scale = 2 / 3; context.scale(scale, scale); context.translate(-game.HERO_BOX.x, -game.HERO_BOX.y); game.drawHero(context, heroPose(game, entry.classId, entry.worn), TIME, entry.px * scale, false); }
}
const totals = Object.fromEntries(OPTIONS.map(option => [option.id, { cases: cases.length, coldFillRects: 0, coldCpuMs: 0, warmDrawCalls: 0, warmSubmittedPixels: 0, maxBitmapRgbaBytes: 0, warmAllocations: 0, warmBitmapRepaints: 0 }]));
for (const entry of cases) {
  const results = {};
  for (const option of OPTIONS) {
    setOption(game, option.id);
    const before = allocated.length, target = createCanvas(1024, 1024), context = target.getContext('2d');
    let calls = 0, pixels = 0;
    const draw = context.drawImage.bind(context);
    context.drawImage = (image, ...args) => { calls++; const t = context.getTransform(), area = Math.abs(t.a * t.d - t.b * t.c); const width = args.length === 2 ? image.width : args.length === 4 ? args[2] : args[6]; const height = args.length === 2 ? image.height : args.length === 4 ? args[3] : args[7]; pixels += width * height * area; return draw(image, ...args); };
    paint.fills = 0; paint.blits = 0;
    const start = performance.now(); drawCase(context, entry); const elapsed = performance.now() - start;
    const rgba = allocated.slice(before).reduce((sum, image) => sum + image.width * image.height * 4, 0), row = totals[option.id];
    row.coldFillRects += paint.fills; row.coldCpuMs += elapsed; row.maxBitmapRgbaBytes = Math.max(row.maxBitmapRgbaBytes, rgba);
    for (let sample = 0; sample < 3; sample++) {
      const count = allocated.length; paint.fills = 0; paint.blits = 0; calls = 0; pixels = 0;
      drawCase(context, entry);
      assert.equal(allocated.length, count, `${entry.id}: warm canvas allocation`);
      assert.equal(paint.fills + paint.blits, 0, `${entry.id}: warm actor bitmap repaint`);
    }
    row.warmDrawCalls += calls; row.warmSubmittedPixels += pixels;
    results[option.id] = [calls, round(pixels), rgba];
    target.width = 1; target.height = 1;
  }
  assert.deepEqual(results.forged, results.original, `${entry.id}: cached drawing work or bitmap area changed`);
}
game.bitmaps.clearBitmapCache();
assert.ok(allocated.every(image => image.width === 0 || image.height === 0), 'Bitmap cache clear must release tracked canvases');
for (const row of Object.values(totals)) { row.coldCpuMs = round(row.coldCpuMs); row.warmSubmittedPixels = round(row.warmSubmittedPixels); }

const registry = await readFile(path.join(ROOT, 'src/ui/actorSheetAssets.ts'), 'utf8');
assert.ok(registry.includes('./actors/forged/*.webp'));
assert.equal(registry.includes('./actors/relic'), false);
const graphics = await readFile(path.join(ROOT, 'src/graphics.ts'), 'utf8');
assert.equal(graphics.includes('actorGraphics'), false, 'The unselected study query must not activate production art');
assert.match(graphics, /import\(['"]\.\/ui\/actorSheetAssets['"]\)/);
assert.doesNotMatch(graphics, /import\s+[^;\n]+from\s+['"]\.\/ui\/actorSheetAssets/);
let build = null;
if (existsSync(path.join(ROOT, 'dist/index.html'))) {
  const html = await readFile(path.join(ROOT, 'dist/index.html'), 'utf8');
  const file = [...html.matchAll(/src="([^"\s]+\.js)"/g)][0]?.[1];
  assert.ok(file); assert.doesNotMatch(html, /modulepreload[^>]+actorSheetAssets/);
  const entry = await readFile(path.join(ROOT, 'dist', file));
  const lazyName = (await readdir(path.join(ROOT, 'dist/assets'))).find(name => /^actorSheetAssets-.*\.js$/.test(name));
  assert.ok(lazyName, 'Selected sheets must remain a separate registry chunk');
  assert.ok(['"', "'", '`'].some(quote => entry.toString().includes(`import(${quote}./${lazyName}${quote})`)), 'Registry must be dynamically imported');
  const lazy = await readFile(path.join(ROOT, 'dist/assets', lazyName));
  build = { entry: { file, bytes: entry.length, gzip9Bytes: gzipSync(entry, { level: 9 }).length, sha256: sha(entry) }, selectedRegistry: { file: `assets/${lazyName}`, bytes: lazy.length, gzip9Bytes: gzipSync(lazy, { level: 9 }).length, sha256: sha(lazy) }, note: 'Registry includes inlined small images; source asset totals are not actual page-transfer totals.' };
}
const report = {
  schema: 1, candidateId: approval.review.candidateId, selected: 'forged', productionBase: approval.productionBase,
  gates: { exactOriginalAndSelectedArt: true, nativeMasksAndBounds: true, selectedPayloadsAndDecodedPixels: true, allNativeClipTiming: true, freshMainPreserved: true, unchangedWarmCanvasWork: true, cacheClearReleasesCanvases: true, noRelicRuntimePayloads: true, deferredSelectedRegistry: true },
  counts: { nativeKeys: game.ACTOR_SPRITE_KEYS.length, monsters: game.MONSTER_CATALOG.length, climbers: game.CLIMBER_CATALOG.length, protectedFiles: approval.preservation.protectedFiles.length, sheets: 18, clips: 21, decodedSkillFrames: skillFrames },
  assets: { encodedSheetBytes: sheetBytes, decodedSheetRgbaBytes: sheetRgba, encodedSkillBytes: skillBytes, singleSkillFrameRgbaBytes: 880 * 400 * 4 }, native: totals, build,
  tooling: { node: process.versions.node, canvas: require('@napi-rs/canvas/package.json').version, sharp: sharp.versions.sharp, libwebp: sharp.versions.webp },
  method: 'Node CPU canvas, source art prewarmed, cold bitmap caches and three warm frames per case at .5/1/2 backing scales. Every selected payload is independently decoded. Only tracked approval JSON and this checkout are inputs.',
  limits: ['No browser FPS, GPU time, frame stability, load latency or device battery measurement.', 'Bitmap RGBA is image area, not browser memory; JS heap, parsed rectangle arrays, SVG interface work and animation-frame retention are not profiled.', 'Cold CPU timings exclude initial material generation and include runtime noise; they are not whole-frame or cross-device results.', 'Managed live-preview relay was unavailable; live browser/device QA remains unverified.'],
};
const jsonAt = process.argv.indexOf('--json');
if (jsonAt >= 0) { assert.ok(process.argv[jsonAt + 1], '--json needs a path'); await writeFile(path.resolve(process.argv[jsonAt + 1]), JSON.stringify(report, null, 2) + '\n'); }
console.log(JSON.stringify(report, null, 2));

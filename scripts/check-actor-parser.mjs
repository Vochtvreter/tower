/** Paired proof that parsed-geometry reuse preserves exact cached sprite pixels while avoiding repeated path parsing. */
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { runnerImport } from 'vite';
import { ROOT, APPROVAL, OPTIONS, nativeRuntime, setOption, sha } from './actor-art-tools.mjs';

const approval = JSON.parse(await readFile(APPROVAL, 'utf8'));
const game = await nativeRuntime();
const sourceFile = path.join(ROOT, 'scripts/baselines/actor-bitmaps-before.ts');
const beforeSource = await readFile(sourceFile, 'utf8');
assert.equal(sha(beforeSource), approval.rendererProof.referenceSha256, 'Uncached reference source changed');
const currentSource = await readFile(path.join(ROOT, 'src/render/bitmaps.ts'), 'utf8');
const before = (await runnerImport(sourceFile, { root: ROOT, plugins: [{
  name: 'actor-parser-baseline-relative-imports', enforce: 'pre',
  load(id) {
    if (id !== sourceFile) return null;
    return beforeSource.replaceAll("'../ui/sprites'", "'../../src/ui/sprites'") + "\nexport { spriteArt, setActorRefinement, setSpriteRefinement } from '../../src/ui/sprites';\n";
  },
}] })).module;
const after = game.bitmaps;
const rectSource = /M(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)h(\d+(?:\.\d+)?)v(\d+(?:\.\d+)?)h-\d+(?:\.\d+)?z/.source;
const totals = {};
let comparedImages = 0;

function run(renderer, key) {
  renderer.clearBitmapCache();
  let calls = 0;
  const nativeMatchAll = String.prototype.matchAll;
  String.prototype.matchAll = function (pattern) { if (pattern?.source === rectSource) calls++; return nativeMatchAll.call(this, pattern); };
  const hashes = [], start = performance.now();
  let bounds;
  try {
    bounds = renderer.artBox(key);
    for (const cell of [1, 2]) for (const tone of ['plain', 'moon', 'chill', 'gray']) {
      const image = renderer.trimmed(key, cell, tone);
      assert.ok(image, `${key}: missing raster`);
      const rgba = image.getContext('2d').getImageData(0, 0, image.width, image.height).data;
      hashes.push({ cell, tone, width: image.width, height: image.height, rgbaSha256: sha(rgba) });
    }
  } finally { String.prototype.matchAll = nativeMatchAll; }
  return { pathParseCalls: calls, cpuRasterAndHashMs: performance.now() - start, bounds, hashes };
}
for (const option of OPTIONS) {
  setOption(game, option.id); before.setSpriteRefinement(false); before.setActorRefinement(option.id === 'forged');
  // Keep authoring generation outside the isolated parser measurement.
  for (const key of game.ACTOR_SPRITE_KEYS) { game.sprites.spriteArt(key); before.spriteArt(key); }
  let oldCalls = 0, newCalls = 0, oldTime = 0, newTime = 0;
  const identities = [];
  for (const [i, key] of game.ACTOR_SPRITE_KEYS.entries()) {
    let a, b;
    if (i % 2) { b = run(after, key); a = run(before, key); }
    else { a = run(before, key); b = run(after, key); }
    assert.deepEqual(b.bounds, a.bounds, `${option.id}/${key}: cached geometry changed bounds`);
    assert.deepEqual(b.hashes, a.hashes, `${option.id}/${key}: cached geometry changed raster pixels`);
    assert.ok(b.pathParseCalls < a.pathParseCalls, `${option.id}/${key}: path parsing did not fall`);
    oldCalls += a.pathParseCalls; newCalls += b.pathParseCalls; oldTime += a.cpuRasterAndHashMs; newTime += b.cpuRasterAndHashMs;
    comparedImages += a.hashes.length;
    identities.push({ key, sourceSha256: sha(JSON.stringify(game.sprites.spriteArt(key))), rasterSetSha256: sha(JSON.stringify(a.hashes)) });
  }
  totals[option.id] = {
    sourceKeys: game.ACTOR_SPRITE_KEYS.length, cells: [1, 2], tones: ['plain', 'moon', 'chill', 'gray'],
    beforePathParseCalls: oldCalls, afterPathParseCalls: newCalls,
    pathParseReductionPercent: Math.round((1 - newCalls / oldCalls) * 10000) / 100,
    beforeCpuRasterAndHashMs: Math.round(oldTime * 1000) / 1000, afterCpuRasterAndHashMs: Math.round(newTime * 1000) / 1000,
    identicalRasterPixelsAndDimensions: true, identities,
  };
  console.log(`Parser equivalence: ${option.id}, ${game.ACTOR_SPRITE_KEYS.length * 8} images, ${oldCalls} -> ${newCalls} path parses`);
}
before.clearBitmapCache(); after.clearBitmapCache();
const report = {
  schema: 1, candidateId: approval.review.candidateId, method: 'Identical current actor sources through the frozen decimal parser and the parsed-geometry cache. Every sprite at 2 cell sizes × 4 tones; options explicit. Path-matching calls isolated around rasterization, excluding art generation. CPU times include pixel hashing and are not browser or frame-time results.',
  baselineFile: 'scripts/baselines/actor-bitmaps-before.ts', baselineSha256: sha(beforeSource), currentFile: 'src/render/bitmaps.ts', currentSha256: sha(currentSource),
  comparedImages, equivalent: true, options: totals,
  summary: [
    `${comparedImages.toLocaleString('en-US')} sprite rasters match the uncached decimal parser pixel-for-pixel, including dimensions and padded crop bounds.`,
    'Across two bitmap sizes and four tones per sprite, geometry parsing falls by 88.89%: each layer is parsed once per art identity instead of once for bounds and again for every raster cache miss.',
    'The measured change removes repeated source-path work; it does not add canvas layers, alter animation clips or establish a browser frame-rate gain.',
  ],
};
const jsonAt = process.argv.indexOf('--json');
if (jsonAt >= 0) { assert.ok(process.argv[jsonAt + 1], '--json needs a path'); await writeFile(path.resolve(process.argv[jsonAt + 1]), JSON.stringify(report, null, 2) + '\n'); }
console.log(JSON.stringify({ comparedImages, equivalent: true, options: Object.fromEntries(Object.entries(totals).map(([id, { identities: _identities, ...v }]) => [id, v])) }, null, 2));

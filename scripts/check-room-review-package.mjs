/** Offline artifact checks, not a browser-rendering or frame-rate test. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Script, runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { roomReviewSignature } from './room-review-signature.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const file = path.resolve(root, process.argv[2] ?? 'review/tower-all-rooms-review.html');
const html = await fs.readFile(file, 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((match) => match[1]);
assert.equal(scripts.length, 2, 'The gallery should contain only the scene document assignment and gallery bundle.');
for (const code of scripts) new Script(code);
const scope = { window: {} };
runInNewContext(scripts[0], scope, { timeout: 1000 });
const scene = scope.window.__TOWER_ROOM_SCENE__;
assert.equal(typeof scene, 'string', 'The standalone native scene must be embedded.');
const sceneScripts = [...scene.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((match) => match[1]);
assert.equal(sceneScripts.length, 1);
new Script(sceneScripts[0]);
for (const document of [html, scene]) {
  assert(!/<script\b[^>]+\bsrc\s*=/i.test(document), 'External script found.');
  assert(!/<link\b[^>]+\bhref\s*=/i.test(document), 'External stylesheet found.');
  assert(!/\bimport\s*\(/.test(document), 'A runtime module import remained.');
  for (const [, stylesheet] of document.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    for (const match of stylesheet.matchAll(/url\(\s*["']?([^\s"')]+)/g)) {
      assert(match[1].startsWith('data:') || match[1].startsWith('#'), `External CSS URL: ${match[1].slice(0, 100)}`);
    }
  }
}
const assets = (await fs.readdir(path.join(root, 'src/assets/refinement'))).filter((name) => name.endsWith('.webp'));
for (const asset of assets) {
  const bytes = await fs.readFile(path.join(root, 'src/assets/refinement', asset));
  assert(scene.includes(bytes.toString('base64')), `The actual current asset ${asset} is missing from the scene.`);
}
assert(html.includes(roomReviewSignature()), 'Candidate identity is stale.');
assert(!html.includes('__ROOM_REVIEW_CANDIDATE__'), 'Candidate define was not resolved.');
assert(scene.includes('room-scene-root') && scene.includes('tower-room-request'));
assert(html.includes('rr-scene-holder') && html.includes('aspect-ratio:840/440'), 'Explicit scene aspect-ratio wrapper missing.');
const manifestPath = path.join(root, 'docs/room-review-stills/manifest.json');
let roomCount;
try {
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  roomCount = manifest.roomCount;
  assert.equal(roomCount, 254);
  assert.equal(manifest.entries.length, 254);
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const result = {
  file, bytes: Buffer.byteLength(html), candidate: roomReviewSignature(), roomCount,
  syntaxChecks: scripts.length + sceneScripts.length, inlineMaterialAssets: assets.length,
  externalScripts: 0, externalStylesheets: 0, externalCssUrls: 0,
  limitations: 'Source/package checks only. Browser layout, interactions and FPS have not been tested here.',
};
await fs.writeFile(path.join(root, 'docs/room-review-package-validation.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result, null, 2));

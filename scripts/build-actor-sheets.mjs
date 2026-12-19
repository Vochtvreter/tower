/** Reproduce the selected Forged II actor sheets from committed native assets; preserve every frame/cell/alpha mask and verify lossless WebP decoding. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url), sharp = require('sharp');
const check = process.argv.includes('--check');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const art = (await runnerImport(path.join(root, 'src/ui/actorSheetAuthoring.ts'))).module;
const gear = (await runnerImport(path.join(root, 'src/ui/gearArt.ts'))).module;
const options = ['forged'], classes = ['knight', 'spellwright', 'hunter'];
const entries = [], sources = [];
const approval = JSON.parse(await readFile(path.join(root, 'docs/actor-graphics-approval.json'), 'utf8'));
const rgbaMask = rgba => Buffer.from(rgba.filter((_, i) => i % 4 === 3));
const hex = n => n.toString(16).padStart(2, '0');

function fromRect(data, width, x0, y0, w, h) {
  return Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => {
    const at = ((y0 + y) * width + x0 + x) * 4;
    return data[at + 3] ? `#${hex(data[at])}${hex(data[at + 1])}${hex(data[at + 2])}${data[at + 3] === 255 ? '' : hex(data[at + 3])}` : null;
  }));
}

function intoRect(data, width, x0, y0, grid) {
  for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[y].length; x++) {
    const color = grid[y][x], at = ((y0 + y) * width + x0 + x) * 4;
    if (!color) { data.fill(0, at, at + 4); continue; }
    for (let ch = 0; ch < 3; ch++) data[at + ch] = parseInt(color.slice(1 + ch * 2, 3 + ch * 2), 16);
    data[at + 3] = color.length > 7 ? parseInt(color.slice(7, 9), 16) : 255;
  }
}

function regions(source, width, height) {
  const hero = /upgrades\/hero-(knight|spellwright|hunter)\.png$/.exec(source);
  if (hero) {
    const classId = hero[1], def = gear.FIGURES[classId];
    assert.equal(width, gear.FIGURE_W * 8); assert.equal(height, gear.FIGURE_H * def.rows.length);
    return def.rows.flatMap((row, i) => {
      const [layer, look] = row.split(':'), piece = def.layers.find(([name]) => name === layer)[1] ?? 'head';
      return Array.from({ length: 8 }, (_, frame) => ({ x: frame * gear.FIGURE_W, y: i * gear.FIGURE_H, w: gear.FIGURE_W, h: gear.FIGURE_H, profile: { classId, piece, look: +look, surface: 'figure', layer, frame, scale: classId === 'hunter' ? 3 : 2, seed: { armor: 17, weapon: 41, offhand: 59, head: 13 }[piece] } }));
    });
  }
  if (source.endsWith('/pieces.png')) return classes.flatMap(classId => ['weapon', 'offhand', 'armor'].flatMap(piece => {
    const box = gear.pieceStyle(classId, piece, 0, 1), w = parseFloat(box.width), h = parseFloat(box.height);
    const y = -parseFloat(box.backgroundPosition.split(' ')[1]);
    return Array.from({ length: 5 }, (_, look) => ({ x: look * w, y, w, h, profile: { classId, piece, look, surface: 'piece', scale: 2, seed: { weapon: 41, offhand: 59, armor: 17 }[piece] } }));
  }));
  if (source.endsWith('/nav.png')) return ['knight', 'spellwright', 'knight', 'spellwright', 'knight', 'hunter', 'hunter'].map((classId, i) => ({ x: i * 20, y: 0, w: 20, h: 20, profile: { classId, piece: 'icon', surface: 'icon', scale: 1, seed: 5 } }));
  const m = /meditation\/(kn|sw|dh)-(base|upper|plume|tip|scarf|book|ghost)\.png$/.exec(source);
  assert.ok(m, `Unknown actor sheet ${source}`);
  const classId = { kn: 'knight', sw: 'spellwright', dh: 'hunter' }[m[1]], layer = m[2];
  const count = ['plume', 'tip', 'scarf'].includes(layer) ? 4 : layer === 'book' ? 3 : 1;
  const piece = layer === 'ghost' ? 'ghost' : layer === 'book' ? 'book' : ['plume', 'tip', 'scarf'].includes(layer) ? 'cloth' : 'whole';
  return Array.from({ length: count }, (_, frame) => ({ x: frame * width / count, y: 0, w: width / count, h: height, profile: { classId, piece, surface: 'meditation', layer, frame, scale: layer === 'ghost' ? 1 : 2, seed: 23 } }));
}

const files = [
  ...classes.map(c => `src/ui/upgrades/hero-${c}.png`), 'src/ui/upgrades/pieces.png', 'src/ui/upgrades/nav.png',
  ...['kn-base', 'kn-upper', 'kn-plume', 'kn-ghost', 'sw-base', 'sw-upper', 'sw-tip', 'sw-book', 'sw-ghost', 'dh-base', 'dh-upper', 'dh-scarf', 'dh-ghost'].map(n => `src/ui/meditation/${n}.png`),
];

for (const source of files) {
  const original = await readFile(path.join(root, source));
  const { data: input, info } = await sharp(original).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.equal(info.channels, 4);
  const alphaMaskSha256 = sha(rgbaMask(input)), sourceSha256 = sha(original), slices = regions(source, info.width, info.height);
  sources.push({ source, sourceSha256, width: info.width, height: info.height, bytes: original.length, alphaMaskSha256, cells: slices.length });
  for (const option of options) {
    const output = `src/ui/actors/${option}/${source.includes('/upgrades/') ? 'upgrades' : 'meditation'}-${path.basename(source, '.png')}.webp`;
    const rgba = Buffer.from(input);
    for (const region of slices) {
      assert.ok(region.x >= 0 && region.y >= 0 && region.x + region.w <= info.width && region.y + region.h <= info.height, `Sheet cell overflows ${source}`);
      const before = fromRect(input, info.width, region.x, region.y, region.w, region.h);
      const after = art.finishSheetGrid(before, region.profile, option);
      assert.equal(after.length, region.h); assert.ok(after.every(row => row.length === region.w));
      intoRect(rgba, info.width, region.x, region.y, after);
    }
    assert.equal(sha(rgbaMask(rgba)), alphaMaskSha256, `${output}: source alpha changed`);
    const encoded = await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ lossless: true, exact: true, effort: 6 }).toBuffer();
    const expected = approval.assets.find(asset => asset.file === output);
    assert.ok(expected, `Unselected runtime sheet ${output}`);
    assert.equal(sha(encoded), expected.encodedSha256, `${output}: regeneration differs from the selected review`);
    assert.equal(sha(rgba), expected.rgbaSha256, `${output}: selected painted pixels changed`);
    const decoded = await sharp(encoded).ensureAlpha().raw().toBuffer();
    assert.deepEqual(decoded, rgba, `${output}: WebP did not preserve all RGBA bytes`);
    if (check) assert.deepEqual(await readFile(path.join(root, output)), encoded, `${output}: stale baked sheet`);
    else { await mkdir(path.dirname(path.join(root, output)), { recursive: true }); await writeFile(path.join(root, output), encoded); }
    entries.push({ option, source, output, width: info.width, height: info.height, bytes: encoded.length, sha256: sha(encoded), sourceSha256, alphaMaskSha256, rgbaSha256: sha(rgba), exactAlpha: true, rgbaExact: true, cells: slices.length });
  }
}

const manifest = { schema: 1, purpose: 'Selected Forged II actor sheets, source dimensions/frame cells/alpha unchanged', candidateId: approval.review.candidateId, options, encoder: { sharp: sharp.versions.sharp, webp: sharp.versions.webp, lossless: true, exact: true, effort: 6 }, sources, entries, separate: [{ source: 'src/ui/upgrades/loops/*.webp', manifest: 'review/actor-build/skill-loop-manifest.json', reason: 'Animated Skills lessons are rendered afresh from controlled native simulation states by scripts/build-actor-skill-loops.mjs, preserving each committed clip\'s dimensions, frame count and delays.' }] };
const report = path.join(root, 'review/actor-build/asset-manifest.json');
if (!check) { await mkdir(path.dirname(report), { recursive: true }); await writeFile(report, JSON.stringify(manifest, null, 2) + '\n'); }
console.log(JSON.stringify({ checked: check, sources: sources.length, assets: entries.length, exactMasks: entries.every(e => e.exactAlpha), encodedBytes: entries.reduce((sum, e) => sum + e.bytes, 0), report: path.relative(root, report) }));

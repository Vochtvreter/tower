/**
 * Packages the native approval gallery into one offline HTML file.
 * Vite's library mode embeds every image/font as a data URL. Each native room
 * lives in an isolated srcdoc frame, with one shared inline scene document.
 * No Site registration, source commit, network service or publication occurs.
 */
import { build } from 'vite';
import preact from '@preact/preset-vite';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { roomReviewSignature } from './room-review-signature.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const destination = path.resolve(root, process.argv[2] ?? 'review/tower-all-rooms-review.html');
const candidate = roomReviewSignature();

async function inlineEntry(file, name) {
  const result = await build({
    root,
    configFile: false,
    plugins: [preact()],
    define: { __BUILD__: JSON.stringify('room-review'), __ROOM_REVIEW_CANDIDATE__: JSON.stringify(candidate) },
    logLevel: 'warn',
    build: {
      lib: { entry: path.join(root, 'src', file), name, formats: ['iife'], fileName: () => `${name}.js` },
      write: false,
      cssCodeSplit: false,
      assetsInlineLimit: Infinity,
      minify: true,
    },
  });
  const results = Array.isArray(result) ? result : [result];
  const output = results.flatMap((part) => part.output ?? []);
  const code = output.filter((part) => part.type === 'chunk').map((part) => part.code).join('\n');
  const css = output.filter((part) => part.type === 'asset' && part.fileName.endsWith('.css')).map((part) => part.source).join('\n');
  const leftovers = output.filter((part) => part.type === 'asset' && !part.fileName.endsWith('.css'));
  if (!code || !css || leftovers.length) throw new Error(`Incomplete inline build for ${file}: ${leftovers.map((part) => part.fileName).join(', ')}`);
  // Literal closing tags must not terminate the host HTML's script/style.
  return { code: code.replace(/<\/script/gi, '<\\/script'), css: css.replace(/<\/style/gi, '<\\/style') };
}

// Sequential builds keep the shared Vite plugin/native bundler deterministic.
const scene = await inlineEntry('room-scene.tsx', 'TowerRoomScene');
const gallery = await inlineEntry('room-review.tsx', 'TowerRoomReview');
const sceneHtml = `<!doctype html><html lang="en" data-room-scene><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Tower native room</title><style>${scene.css}</style></head><body><div id="room-scene-root"></div><script>${scene.code}</script></body></html>`;
const sceneLiteral = JSON.stringify(sceneHtml).replace(/</g, '\\u003c');
const document = `<!doctype html>\n<html lang="en" data-room-review><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="description" content="Every Tower room, before and after, with individual approval decisions."><title>Tower — Every room, before &amp; after</title><style>${gallery.css}</style></head><body><div id="room-review-root"></div><script>window.__TOWER_ROOM_SCENE__=${sceneLiteral};</script><script>${gallery.code}</script></body></html>\n`;
if (/<(?:script|link)[^>]+(?:src|href)=["'](?:\.\/|\/src|https?:)/i.test(document)) throw new Error('Review file still contains an external script or stylesheet.');
await fs.mkdir(path.dirname(destination), { recursive: true });
await fs.writeFile(destination, document);
console.log(JSON.stringify({ file: destination, bytes: Buffer.byteLength(document), rooms: 254, candidate, selfContained: true, published: false }, null, 2));

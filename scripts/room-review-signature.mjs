/** Stable visual-candidate identity for both local Vite and offline review. */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const visualFiles = [
  'src/graphics.ts', 'src/graphics-refinement.css', 'src/room-materials.css', 'src/styles.css',
  'src/room-review-data.ts', 'src/room-scene.tsx', 'src/room-scene.css',
  'src/game/data/towers.ts', 'src/game/data/final.ts', 'src/ui/room/Scenery.tsx',
  'src/ui/sprites.ts', 'src/ui/lantern.ts',
];
const visualFolders = ['src/assets/refinement', 'src/ui/scenery', 'src/render'];

function filesIn(folder) {
  return readdirSync(join(root, folder), { withFileTypes: true }).flatMap((entry) => {
    const name = `${folder}/${entry.name}`;
    return entry.isDirectory() ? filesIn(name) : name.endsWith('.test.ts') ? [] : [name];
  });
}

export function roomReviewSignature() {
  const hash = createHash('sha256');
  for (const name of [...visualFiles, ...visualFolders.flatMap(filesIn)].sort()) {
    hash.update(name + '\0');
    hash.update(readFileSync(join(root, name)));
    hash.update('\0');
  }
  return `all-rooms-${hash.digest('hex').slice(0, 20)}`;
}

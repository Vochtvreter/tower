// Writes the Demon Hunter's Lantern-lit parts, in every look, as JSON grids of colours (for hunter.py).
const path = require('node:path');
const fs = require('node:fs');
(async () => {
  const { runnerImport } = await import('vite');
  const { LANTERN } = (await runnerImport(path.join(__dirname, '../../src/ui/lantern.ts'))).module;
  const out = {};
  for (const [name, art] of Object.entries(LANTERN)) {
    if (!name.startsWith('hunter')) continue;
    const grid = Array.from({ length: art.size }, () => Array(art.size).fill(null));
    for (const [fill, d] of art.layers) {
      for (const m of d.matchAll(/M(\d+) (\d+)h(\d+)v(\d+)h-\d+z/g)) {
        const [x, y, w, h] = m.slice(1).map(Number);
        for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) grid[j][i] = fill;
      }
    }
    out[name] = grid;
  }
  fs.writeFileSync(process.argv[2], JSON.stringify(out));
})();

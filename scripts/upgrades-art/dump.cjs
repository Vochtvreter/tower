// Writes a class's Lantern-lit parts, in every look, as JSON for its painter in this folder:
//   colours  the part as the room draws it: a 32x32 grid of colours, rim light and all;
//   keys     the part as lantern.ts writes it, before the rim light: rows of palette keys, which say what a pixel is made of;
//   palette  the colour of each of those keys in this look.
// A part's `base` is its keys and palette before any look recoloured or patched them. A part that shows no gear (the
// clown's head) is the same in every look.
//
//   node scripts/upgrades-art/dump.cjs <class> <out.json>
const path = require('node:path');
const fs = require('node:fs');
(async () => {
  const [classId, out] = process.argv.slice(2);
  const { runnerImport } = await import('vite');
  const { CLIMBER_ART_PARTS, LANTERN, LOOKS, climberPartSource } = (await runnerImport(path.join(__dirname, '../../src/ui/lantern.ts'))).module;
  if (!CLIMBER_ART_PARTS[classId]) throw new Error(`usage: dump.cjs <${Object.keys(CLIMBER_ART_PARTS).join('|')}> <out.json>`);
  const parts = {};
  for (const name of CLIMBER_ART_PARTS[classId]) {
    const { rows: keys, palette } = climberPartSource(name);
    parts[name] = { base: { keys, palette }, looks: [] };
    for (let look = 0; look < LOOKS; look++) {
      const art = LANTERN[`${name}@${look}`] ?? LANTERN[name];
      const colours = Array.from({ length: art.size }, () => Array(art.size).fill(null));
      for (const [fill, d] of art.layers) {
        for (const m of d.matchAll(/M(\d+) (\d+)h(\d+)v(\d+)h-\d+z/g)) {
          const [x, y, w, h] = m.slice(1).map(Number);
          for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) colours[j][i] = fill;
        }
      }
      const { rows, palette } = climberPartSource(name, look) ?? climberPartSource(name);
      parts[name].looks.push({ colours, keys: rows, palette });
    }
  }
  fs.writeFileSync(out, JSON.stringify(parts));
})();

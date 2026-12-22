#!/bin/sh
# Paints the meditation screen's art into src/ui/meditation/ (needs Python 3 with Pillow): all of it, or the one script
# named after it (`make.sh clown`), which leaves every other climber's pictures as they are.
# The terrace's wall, floor and banner in inputs/ are the Crooked Spire's painted scenery.
set -e
here=$(cd "$(dirname "$0")" && pwd)
out="$here/../../src/ui/meditation"
tmp=$(mktemp -d)
# The standing climbers, for the ghosts: their rows straight from lantern.ts.
node -e "
const src = require('fs').readFileSync('$here/../../src/ui/lantern.ts', 'utf8');
const rows = (name) => { const i = src.indexOf(name + ': {'); const s = src.indexOf('rows: [', i); const e = src.indexOf('],', s); return [...src.slice(s, e).matchAll(/'([^']*)'/g)].map((m) => m[1]).join('\n'); };
require('fs').writeFileSync('$tmp/knight.txt', ['knightBody', 'knightSword', 'knightShield'].map(rows).join('\n#\n'));
require('fs').writeFileSync('$tmp/spell.txt', rows('spellwrightBody'));
require('fs').writeFileSync('$tmp/hunter.txt', rows('hunterBody'));
require('fs').writeFileSync('$tmp/clown.txt', ['clownBody', 'clownHead', 'clownHat', 'clownHorn', 'clownArm', 'clownMallet'].map(rows).join('\n#\n'));
"
cd "$here"
for part in ${1:-knight spell hunter clown scene}; do
  if [ "$part" = scene ]; then python3 scene.py "$out" "$here/inputs"; else python3 "$part.py" "$out" "$tmp/$part.txt"; fi
done
rm -f "$out"/plume?.png "$out"/sw-tip?.png "$out"/sw-book?.png "$out"/dh-scarf?.png
rm -rf "$tmp"

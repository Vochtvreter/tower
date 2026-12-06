#!/bin/sh
# Paints the meditation screen's art into src/ui/meditation/ (needs Python 3 with Pillow).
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
require('fs').writeFileSync('$tmp/spellwright.txt', rows('spellwrightBody'));
require('fs').writeFileSync('$tmp/clown.txt', ['clownBody', 'clownArm', 'clownMallet', 'clownHat'].map(rows).join('\n#\n'));
"
cd "$here"
python3 knight.py "$out" "$tmp/knight.txt"
python3 spell.py "$out" "$tmp/spellwright.txt"
python3 clown.py "$out" "$tmp/clown.txt"
python3 scene.py "$out" "$here/inputs"
rm -f "$out"/plume?.png "$out"/sw-tip?.png "$out"/sw-book?.png "$out"/cl-pom?.png
rm -rf "$tmp"

#!/bin/sh
# Paints the Demon Hunter's Upgrades art into src/ui/upgrades/ from his parts in lantern.ts (needs Python 3 with Pillow).
# pieces.png and nav.png gain his rows once: run it on the files as committed before he had any (git checkout them first).
set -e
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
node "$here/dump.cjs" "$tmp/parts.json"
python3 "$here/hunter.py" "$tmp/parts.json" "$here/../../src/ui/upgrades"
rm -rf "$tmp"

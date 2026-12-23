#!/bin/sh
# Paints a climber's Upgrades art into src/ui/upgrades/ from his parts in lantern.ts (needs Python 3 with Pillow):
#   sh scripts/upgrades-art/make.sh clown    his three sheets, whenever his sprite changes; it prints the numbers gearArt.ts needs
#   sh scripts/upgrades-art/make.sh hunter   hero-hunter.png, and his rows in pieces.png and nav.png, which gain them once: run it
#                                            on the two as committed before he had any (git checkout them first)
set -e
case "$1" in hunter | clown) ;; *) echo "usage: make.sh hunter|clown" >&2; exit 1 ;; esac
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
node "$here/dump.cjs" "$1" "$tmp/parts.json"
PYTHONDONTWRITEBYTECODE=1 python3 "$here/$1.py" "$tmp/parts.json" "$here/../../src/ui/upgrades"
rm -rf "$tmp"

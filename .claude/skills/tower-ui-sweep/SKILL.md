---
name: "tower-ui-sweep"
description: "Use when checking The Tower's UI for visual bugs across window sizes, or after a UI change: sweep every screen at many sizes and stages, fix, recheck."
---

# UI sweep (The Tower)

Tooling lives in `/mnt/project-files/ui-sweep/`. Needs Playwright, a served build, and `?notrack` in the URL.

## Tools
- `sweep.cjs --url --save --tag --views --out --par --fast --away --only`: every screen at ~48 window sizes (phones upright and sideways, folding, tablets, desktop, ultrawide, 400x300, 1920x400, 700x1400), a screenshot each plus an in-page detector (clipped text, unreachable content, text over text, buttons off-window, tiny text, small targets).
- `agg.cjs <outdir>` groups findings; `sheet.py` makes contact sheets; `shotat.cjs` takes one targeted shot (steps dock:, nav:, tab:, click:, foot, shot); `tips.cjs` hovers every tip and flags ones off-window or over their target.
- Saves: `/mnt/project-files/idle-audit/saves/` (they migrate). Good spread: knight-03, spellwright-12, hunter-15, knight-17, knight-19, plus a new game.

## Steps
1. For a small change, sweep only the touched screens (`--only`) at phone portrait, phone landscape, tablet and desktop. For a full pass, all screens and sizes (~6,000 shots, 40+ min).
2. Wait 2.2 s after opening the map before a shot (zoom).
3. Run agg.cjs, ignore known false positives: sticky heads (Pentagram pg-gives/pg-gv/pg-mood, alc-go, upg-bhead, settings-head, record-tag), meditation rows fading under the stage bar, everything at 400x300.
4. Look at contact sheets yourself; the detector misses ugliness.
5. Fix, re-sweep the same set until clean. Log anything left in ISSUES.md under "The UI sweep".
6. Report what was fixed, what was left, and what was not checked (real devices, Safari, browser zoom, untested screens).
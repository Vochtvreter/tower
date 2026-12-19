# Actor graphics: production evidence and reproduction

## Selected appearance and scope

Enhanced uses **Forged II** from review candidate `actors-2cf17279cd9f8be49fd6`; Classic keeps the original actor artwork. The user requested **“create PR”** after the second review. Forged II was the recommended/default direction announced for that PR; this record does not claim an explicit written option selection or individual approvals for every item. The complete choice basis, review image identities, native artwork hashes and selected asset hashes are in [actor-graphics-approval.json](actor-graphics-approval.json).

The production patch contains 39 selected assets: 18 actor/equipment/meditation sheets and 21 Skills clips. It includes no Relic runtime assets or public study-mode switch. The material authoring helpers retain their generic finish types, but production activates only Original or Forged II. Existing source images remain available for Classic and for reproducible authoring.

The production reference is public main commit `2e837ed90e2cd99121bd2a41fd0e073453f04b9f`, tree `87c74a709af17efc29f14a6ba510d85b9914ab60`. The proof checks 311 protected files against that current-main reference, rather than reverting gameplay to the older study baseline. Combat, saves, rigs, frame layouts and source animation timing are preserved.

## Appearance and rendering checks

The standalone production checker passed all nine gates: exact original/selected art, native masks and bounds, selected encoded/decoded assets, native clip timing, protected current-main files, unchanged warm Canvas work, cache release, selected-only payloads and deferred registry loading.

| Coverage | Verified result |
| --- | ---: |
| Source-derived native sprite keys | 373, in Original and Forged II |
| Monster identities | 44: 21 ordinary, 21 Blood Moon and 2 final forms |
| Climber classes | 3, with all ten native equipment looks per class |
| Selected sheet files | 18; exact decoded RGBA, source alpha and layout |
| Selected Skills clips | 21; every encoded hash and decoded frame checked |
| Decoded Skills frames | 798; 880 × 400, 50 ms per frame |
| Per-clip duration | 32–44 frames, matching the corresponding original clip |

The native art proof compares both complete artwork tables with the reviewed hashes, including quarter-cell detail, occupied masks and padded bitmap bounds. The asset proof independently decodes every selected file; it does not rely only on filenames or encoded hashes. All 39 original source files also match the review inputs.

The bitmap parser proof compares the current cached parser with a tracked snapshot of the current-main parser, adjusted only to accept decimal rectangle coordinates. **All 5,968 rasters match exactly**, including pixels, dimensions and padded bounds: 373 keys × 2 modes × 2 sizes × 4 tones. Repeated path parsing falls from 42,534 to 4,726 operations for Original and from 266,301 to 29,589 for Forged II: **88.89% fewer parsing operations** in this workload. This is a deterministic work reduction, not a measured browser FPS gain.

## Native Canvas workload

The CPU probe renders 300 cases per mode at backing scales 0.5, 1 and 2. Cases cover the full monster catalog, held Blood Moon forms, representative attack/status states, and every coherent climber equipment look. Each case starts with a cold bitmap cache, then draws three warm frames. Source material generation is prewarmed.

| Measured quantity | Original | Forged II |
| --- | ---: | ---: |
| Cases | 300 | 300 |
| Warm draw calls, aggregate | 1,681 | 1,681 |
| Warm submitted bitmap pixel area, aggregate | 28,223,396.687 | 28,223,396.687 |
| Largest case's cached bitmap RGBA bytes | 16,734,704 | 16,734,704 |
| New warm bitmap allocations | 0 | 0 |
| Warm bitmap repaints | 0 | 0 |
| Cold rectangle fills, aggregate | 163,650 | 386,887 |
| Cold CPU time in this run | 499.590 ms | 884.622 ms |

The extra detail costs more work when baking a cold bitmap. Once those bitmaps are cached, this probe submits the same number of draws and the same bitmap area as Original. Cache clearing releases every logical canvas created by the probe. The cold timings exclude initial material generation, include host noise, and are neither whole-game frame times nor cross-device estimates.

## Production download and decoded-image budgets

These are actual production-build measurements against the fresh current-main tree. The JavaScript graph starts from the main HTML module and module-preload entries, recursively follows static imports, and sums gzip level-9 bytes per resource. The separate dials entry and worker are outside this comparison.

| Main JavaScript graph | Raw bytes | Gzip-9 bytes |
| --- | ---: | ---: |
| Current main | 1,055,461 | 367,918 |
| This PR, static graph | 1,083,761 | 377,436 |
| Static increase | 28,300 | 9,518 (+2.59%) |
| Selected actor registry, dynamic chunk | 60,454 | 41,168 |
| Enhanced after loading that registry | 1,144,215 | 418,604 |
| Enhanced increase over current main | 88,754 | 50,686 (+13.78%) |

The registry is dynamically requested when Enhanced settings are applied or initialized. It is not statically imported or preloaded by the HTML. Classic does not need to request it. Tests cover restoring Classic, cancelling a stale asynchronous load and retaining native assets if the optional module fails to load. No new per-image network/decode fallback is claimed.

| Selected asset budget | Bytes |
| --- | ---: |
| 18 sheet files, encoded | 117,836 |
| 21 Skills clips, encoded | 3,503,768 |
| All 39 source payloads | 3,621,604 |
| 14 payloads inlined in JavaScript | 18,618 |
| 25 separately emitted payloads | 3,602,986 |
| All sheets as decoded RGBA | 27,836,712 |
| One decoded Skills frame | 1,408,000 |

The inlined payloads are already included in the JavaScript totals and must not be added again. Emitted images and clips are requested when their consuming surfaces use them; the full asset catalog is not an automatic initial-page transfer. Decoded RGBA totals describe image area, not measured browser memory or simultaneous residency.

## Validation and limits

The production integration passed **852 tests in 56 files** (298.85 seconds), type checking, lint, production build and the whitespace/error diff check. The independent production checker passed all art, payload, decoded-frame, timing and warm-work gates above. The standalone parser equivalence check also passed.

After promotion to current main, three representative Skills lessons were reproduced from their native simulation recipes: **Cleave** (32 frames), **Iron Will** (36) and **Wildfire** (44). Their recipe hashes, trigger evidence, rendered RGBA frames, timing and encoded output all match the selected review. Iron Will exercises its native passive threshold; Wildfire includes its actual burn. This was a representative source re-bake, not a new full 21-lesson re-bake. Every frame of all 21 committed selected clips was independently decoded and checked. The selected sheet files were decoded and checked; a fresh complete sheet re-bake was not part of this final promotion validation.

The managed live-preview relay was unavailable, so live browser/device QA remains unverified. These checks do **not** measure browser FPS, GPU time, frame stability, load latency or battery consumption. JavaScript heap, SVG interface work and browser animation-frame retention are unprofiled. In particular, the geometry cache retains parsed rectangle arrays until cache clear; unchanged bitmap RGBA does not establish unchanged JavaScript heap usage. Earlier gallery images are source-composed review evidence, not browser screenshots.

## Reproduce from a fresh checkout

Normal game installation, build and tests use the committed package and lock files. The offline checks and bakers additionally use optional authoring tools, kept outside the production dependency manifest. The measured environment used Node 24.24.0, Vite 8.4.0, `@napi-rs/canvas` 0.1.100, Sharp 0.35.6, libwebp 1.6.0 and Pillow 13.0.0. Exact encoded-output reproduction requires the matching encoder versions.

One isolated setup, run from the repository root, is:

```bash
npm ci
npm install --prefix review/actor-tools --no-save --package-lock=false @napi-rs/canvas@0.1.100 sharp@0.35.6
python3 -m venv review/actor-tools/python
review/actor-tools/python/bin/python -m pip install Pillow==13.0.0
export NODE_PATH="$PWD/review/actor-tools/node_modules${NODE_PATH:+:$NODE_PATH}"
export PATH="$PWD/review/actor-tools/python/bin:$PATH"
```

The optional tools resolve through `createRequire`; Vite remains the project's installed dependency. These commands do not change the root production package or lock file. Then run:

```bash
npm run build
node scripts/check-actor-graphics.mjs
node scripts/check-actor-parser.mjs
node scripts/build-actor-sheets.mjs --check
node scripts/build-actor-skill-loops.mjs --check --only cleave,ironwill,wildfire
```

The two checkers accept `--json <output-path>` for a machine-readable report. The graphics checker includes built-registry checks when `dist` exists. Omit `--only` to deliberately reproduce all 21 Skills lessons. Omit `--check` from a baker to regenerate only the selected Forged payloads; the baker still rejects any output that differs from the recorded approval.

All inputs come from tracked files in this checkout, including the approval JSON, committed original assets and parser baseline. `review/actor-build` is temporary/output storage only. No private saved game, ignored review archive, previous study directory or sibling worktree is required. A deliberate artwork change needs a new review identity and approval record; these commands do not rewrite the recorded approval to accept changed output.

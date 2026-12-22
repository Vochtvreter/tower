# Renderer baseline

These two unchanged source files are from the partial-graphics revision
`8074fd0eee9581d0fa94dd1bc2123e3df749ab11`. They are kept so the held-region
benchmark can compare renderer work in a copied Site source tree that does not
contain the original game Git history.

`scenery-install.ts` is from the same revision and supplies the baseline for
`../../bench-scenery-startup.mjs`. It compares scenery encoder output and work
counts using the current, shared material generators.

`../../bench-held-regions.cjs` uses them only for the baseline renderer. All
other modules, including artwork and rigs, are loaded from the current source
for both runs. An explicit revision argument instead reads those two files
from Git. No browser, server, or GPU is started by this benchmark.

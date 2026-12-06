# Metrics dashboard

A page of charts for what the simulations measure: how long each tower takes,
how levels, gear, gold and materials come along, where time is best spent,
whether the classes keep pace, and how the progression rules fare. It is not
part of the game: nothing in `src/` uses it and the game's build leaves it out.

## Open it

Open `metrics/index.html` in a browser, straight from disk. It needs no server
and no network: the figures are in `metrics/data.js` next to it.

- The sidebar lists the sections the chosen run has data for.
- **Class** shows one class or both side by side.
- **Run** picks a saved run; **Compare with** draws a second run next to it in
  lighter shades, for a before and after.
- Hover (or tab to) any bar, point or cell for its exact figures; **Show the
  numbers** under a chart gives the same figures as a table.
- The address keeps the section and choices (`#section=gear&cls=knight&run=…`),
  so a view can be linked.

Every chart shows the median seed, with the lowest and highest seed as a thin
line or light shading (the balance report keeps only the slow and fast tenth).

## Play a run (slow)

```sh
npm run metrics:run -- <name>
```

plays `scripts/balance.cjs` (about 2 minutes on four cores), saves its output
untouched into `metrics/runs/<name>.json` with the game's tower and class
names, rules and the code version, and rebuilds the page. `--note "…"` before
a lone `--` adds a line about the run, shown under the run picker; everything
after `--` goes to the balance report unchanged:

```sh
npm run metrics:run -- bal -- --sweep off --skills off
```

Runs saved before the gear rework came into the game also hold the output of
the rework sim (`scripts/rework-sim.cjs`, now retired): materials, farm trips
("Where to spend time") and today's game beside the rework. The page still
draws those sections for them; new runs have the balance report's sections.

A sim's JSON that was written some other way can be brought in as a run:

```sh
node scripts/metrics/metrics.cjs import <name> path/to/rework-or-balance.json --note "…"
```

It is dated by the file's time; its code version is the one at import, so
check that is what the sim ran on.

## Build the page (fast)

```sh
npm run metrics
```

reads every `metrics/runs/*.json` and writes `metrics/data.js`. No simulation;
a second or two. Run it after adding, renaming or deleting a run file, or after
changing `scripts/metrics/summarize.cjs`.

## Compare two runs

Save a run before the change and one after, then pick one under **Run** and
the other under **Compare with**:

```sh
npm run metrics:run -- before
# change the game
npm run metrics:run -- after
```

The overview tiles give the change in hours, and every chart puts the two runs
side by side.

## Where things are

- `scripts/metrics/metrics.cjs`: the `run`, `import` and `build` commands.
- `scripts/metrics/summarize.cjs`: turns a run's journeys into the medians and
  spreads the page draws. A new figure starts here.
- `metrics/index.html`, `metrics/dashboard.js`: the page, its sections and its
  charts (inline SVG, no libraries).
- `metrics/data.js`: built; do not edit.
- `metrics/runs/`: saved runs. The samples are the Upgrades rework tuned on 12
  seeds a class (`rework-final`), the same on 12 fresh seeds
  (`rework-fresh-seeds`), a 3-seed run with stat splits (`rework-splits`) and a
  quick 4-seed balance report (`balance-quick`).

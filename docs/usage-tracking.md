# Usage tracking

How the game records the way players move around its UI, where the data goes,
and how to read it. The code is `src/usage.ts` (the recorder) and
`src/store/usage.ts` (where the player is, and the wiring).

## Does it work on GitHub Pages?

Yes, with a hosted collector. GitHub Pages only serves files, so it cannot
receive anything. The page itself sends the events, straight from the
player's browser, to a service built to collect them. Until one is set up the
game still records, but only into the player's own browser, where it can be
copied out from Settings.

## What is recorded

Every event has a time, a kind and the **place**: where the player was in the
UI, worked out from the store's `ui` by `placeOf`:

| Place | Meaning |
| --- | --- |
| `class`, `towers` | the class select and Towers screens |
| `main/tower`, `main/room` | the main screen, by the camera's view |
| `upgrades/char`, `upgrades/skills`, `upgrades/gear/<piece or bag>`, `upgrades/rift`, `upgrades/pent` | the Upgrades window's page (and gear tab) |
| `meditation/<idle, config, run, done, kept>` | the meditation screen's part |
| `settings` | the settings window, over any screen |
| `notice/<kind>` | a notice that stops the game |
| `away` | the tab is hidden |

| Kind | When | What it adds |
| --- | --- | --- |
| `start` | the page loads (or usage data is switched on) | window size, scale, touch screen, returning player, class, level, tower, climbs so far |
| `view` | the place changes | where from, how long the player stayed there, class, level, tower, climbs |
| `click` | any click | `control` (a button, tab, link or field, named by its `data-track`, `aria-label` or words, numbers as `#`), `tip` (something with a tip, by its title) or `dead` (nothing that answers a click, named by the class of what was hit); the climb's phase |
| `tip` | a tip closes after being open 0.7 s or more | its title, how long |
| `climb` | a climb ends | outcome, floor, seconds, class, level, tower |
| `end` | the page is closed, or usage data switched off | how long the player was in the last place |

Not recorded: the save, gold or anything else from it beyond the progress
above, typed text (the material search, a pasted save), mouse movement, or
anything that could identify a player. There is no lasting id: each page load
has a random one, kept in memory only, which ties its events together. Nothing
is stored in cookies.

A control can be given a stable name for the reports with a `data-track`
attribute, where its words change or say little (an icon button).

## Where it goes

1. **This browser**, always (while switched on): the last 2000 events, in
   `localStorage` under `tower-usage-v1`, kept apart from the save and the
   settings (a progress reset keeps it). Settings > Usage data > **Copy log**
   copies it, so a playtester can send it along with what they found
   confusing.
2. **A collector**, only if the build names one: `VITE_USAGE_URL` and
   `VITE_USAGE_KEY`. Events are sent in batches every 30 seconds (or 40
   events), and when the tab is hidden or closed. If the collector cannot be
   reached three times in a row, the page stops trying until it is loaded
   again. `?notrack` on the address keeps a page from sending (use it for
   your own play; `scripts/check-live.cjs` uses it).

The switch is in Settings (**Usage data**, on by default). It starts off in a
browser that asks sites not to track it (Global Privacy Control or Do Not
Track), until the player switches it on. Switched off, nothing is recorded or
sent; the log already kept stays until the browser's storage is cleared.

## Setting up the collector

The batches are in the shape of [PostHog](https://posthog.com)'s `/batch/`
endpoint, which suits this: it has a free tier far above what this game will
send, an EU region, and its **Paths** and **Funnels** read the places
directly (each `view` is sent as a `$screen` event named by its place; the
rest as `ui_click`, `ui_tip`, `ui_climb`, `ui_start`, `ui_end`). Events are
sent without a person profile (`$process_person_profile: false`), which is
the cheap, anonymous kind.

1. Make a PostHog project (EU cloud is `https://eu.i.posthog.com`).
2. In the repository: Settings > Secrets and variables > Actions >
   **Variables** (not secrets: the key is public, it ends up in the page
   anyway): `USAGE_URL` = `https://eu.i.posthog.com`, `USAGE_KEY` = the
   project API key (`phc_...`).
3. Push to `main`. The deploy workflow passes them to the build
   (`.github/workflows/pages.yml`); with them unset, nothing is sent.
4. In PostHog: a **Paths** insight on screen views shows how players move
   between places; a **Trends** on `ui_click` broken down by `target` and
   filtered by `kind = dead` shows where players click on nothing.

Another collector that takes JSON over HTTPS can be used by changing
`batchBody` and `sendBatch` in `src/usage.ts`.

## Reading logs without a collector

```bash
node scripts/usage-report.cjs log1.json log2.json --md report.md
```

Each file is a log copied from Settings. The report shows where the time
goes, the moves between places, **quick returns** (back to where the player
was within 4 seconds: the wrong way?), the controls clicked, **clicks on
nothing** (where a control was expected), **repeated clicks** (three on the
same thing in 1.5 seconds: it did not answer as expected), the tips read and
the climbs.

## What to look for

Read with `docs/ui-audit.md`, which lists what to check the data against:

- Places nobody visits, and controls nobody clicks: candidates to remove.
- Quick returns between the same two places: one of them is in the wrong
  place, or named wrong.
- Dead clicks on the same thing: players expect it to do something.
- Tips read often: the information is wanted, maybe on the screen itself.
  Tips never read: it can go.
- A new player's first minutes: the first `view`s after `start` with
  `returning = false`.

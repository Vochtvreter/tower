# Usage tracking

How the game records the way players move around its UI, where the data goes,
and how to read it. The code is `src/usage.ts` (the recorder) and
`src/store/usage.ts` (where the player is, and the wiring).

## Does it work on GitHub Pages?

Yes, with a hosted collector. GitHub Pages only serves files, so it cannot
receive anything. The page itself sends the events, straight from the
player's browser, to the game's PostHog project (EU Cloud), with a plain
`fetch` to its `/batch/` API: no PostHog script is loaded.

## What is recorded

Every event has a time, a kind and the **place**: where the player was in the
UI, worked out from the store's `ui` by `placeOf`:

| Place | Meaning |
| --- | --- |
| `class`, `towers` | the class select and Towers screens |
| `main/tower`, `main/room` | the main screen, by the camera's view |
| `upgrades/char`, `upgrades/skills`, `upgrades/gear/<piece or bag>`, `upgrades/rift`, `upgrades/pent` | the Upgrades window's page (and gear tab) |
| `meditation/<idle, config, run, done, kept>[/path, /tree]` | the meditation screen's part; `/path` or `/tree` when the answer is shown that way (or `run/…` while one is weighed) |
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
above, typed text (the material search, a pasted save), mouse movement,
names, emails, or anything else that could identify a player. Two random ids
tie events together: the browser's (`visitorId`: a UUID made on the first
visit and kept in `localStorage` under `tower-usage-id`, or one for the page
load where storage cannot be used; it is forgotten when usage data is
switched off) and the page load's (`session`). No cookies, and the PostHog
project discards client IP addresses.

A control can be given a stable name for the reports with a `data-track`
attribute, where its words change or say little (an icon button).

## Where it goes

1. **This browser**, always (while switched on): the last 2000 events, in
   `localStorage` under `tower-usage-v1`, kept apart from the save and the
   settings (a progress reset keeps it). Settings > Usage data > **Copy log**
   copies it, so a playtester can send it along with what they found
   confusing.
2. **PostHog**, from the live site: `POSTHOG` in `src/usage.ts` is the one
   place its host (`https://eu.i.posthog.com`) and project key are named
   (the key is the public, send-only one). `collectorFor` in
   `src/store/usage.ts` decides whether a page sends: a built game on a real
   address does; development, tests and anything on `localhost` (the
   measuring scripts) do not. `?track` makes any page send (to try it),
   `?notrack` keeps any page from sending (use it for your own play;
   `scripts/check-live.cjs` uses it). Events go in batches every 30 seconds
   (or 40 events), and when the tab is hidden or closed (`fetch` with
   `keepalive`). Sending is fire and forget: a batch that fails is dropped,
   never retried, and after three failures the page stops sending until it
   is loaded again. Nothing about it can stop or slow the game.

The switch is in Settings (**Usage data**, on by default). It starts off in a
browser that asks sites not to track it (Global Privacy Control or Do Not
Track), until the player switches it on. Switched off, nothing is recorded or
sent; the log already kept stays until the browser's storage is cleared.

## In PostHog

The project is on EU Cloud (free plan, client IPs discarded). Each `view` is
sent as a `$screen` event with `$screen_name` set to the place, so PostHog's
**Paths** and **Funnels** read the places directly; the rest go as
`ui_start`, `ui_click`, `ui_tip`, `ui_climb` and `ui_end`. Every event has
`distinct_id` (the browser's id), `session` (the page load's), `place`, and
`$process_person_profile: false`, so PostHog builds no person profiles (the
cheap, anonymous kind), plus what its kind adds (the table above).

- **Activity > Events** shows them as they arrive.
- A **Paths** insight on screen views shows how players move between places.
- A **Trends** insight on `ui_click`, filtered by `kind = dead` and broken
  down by `target`, shows where players click on nothing.

To use another collector that takes JSON over HTTPS, change `POSTHOG`,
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

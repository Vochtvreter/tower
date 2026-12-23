# Usage tracking

How the game records the way players move around its UI and how the game
plays for them (for tuning), where the data goes, and how to read it. The code is `src/usage.ts` (the recorder) and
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
| `upgrades/char`, `upgrades/skills`, `upgrades/gear/<piece or bag>`, `upgrades/rift`, `upgrades/hunt`, `upgrades/pentagram`, `upgrades/alchemy`, `upgrades/merchant`, `upgrades/plan` | the Upgrades window's page (and gear tab) |
| `codex/<bestiary, handbook, towers, materials>` | the Codex's tab, the tower lore behind the Towers tab included |
| `faceoff`, `bloodmoon`, `ending` | a scene over the main screen: a final boss's face-off, the Blood Moon rising, the ending |
| `meditation/<config, run, done, kept>[/tree]` | the meditation screen's part; `/tree` when the answer is shown that way (or `run/tree` while one is weighed) |
| `settings` | the settings window, over any screen |
| `notice/<kind>` | a notice that stops the game |
| `away` | the tab is hidden |

| Kind | When | What it adds |
| --- | --- | --- |
| `start` | the page loads (or usage data is switched on) | window size, scale, touch screen, returning player, class, level, tower, climbs so far |
| `view` | the place changes | where from, how long the player stayed there, class, level, tower, climbs |
| `click` | any click | `control` (a button, tab, link or field, named by its `data-track`, `aria-label` or words, numbers as `#`), `tip` (something with a tip, by its title) or `dead` (nothing that answers a click, named by the class of what was hit); the climb's phase |
| `tip` | a tip closes after being open 0.7 s or more | its title, how long |
| `climb` | a climb ends | see "A climb" below |
| `final` | an attempt on the final boss ends | outcome, `share` of its health taken, `phase` reached, seconds, attempts so far, what struck last, the climber's standing and build |
| `buy` | something is bought | `what` (`level`, `train`, `skill`, `alter`, `gear`, `tier`, `perk`), its `id`, the level or rank it is at now (`to`), how many were bought at once (`n`: Level up ×N, a line's Max), gold and experience held after, the climb's phase |
| `rift` | the rift is used | `what`: `fed` (the material, how much, the gauge it filled), `warp` (one started) or `spent`; warps ready |
| `pentagram` | the Pentagram is changed | `what`: `set`, `out`, `graft`, `recut`, `transmute`, `grind`, `undo`, `bind`, `reroll`, `keep-roll` or `drop-roll`, the place and stone, dust after, and the build (with `penta_lit`, the lines lit, `pact`, the pact bound, and `penta`, each place's stone as kind and tier) |
| `alchemy` | the alchemist is used | `what`: `condense`, `research` (how many batches), `brew`, `steep`, `drink`, `keep`, `unkeep`, `addition` (the material set on a recipe), `unaddition`, `upgrade`, `repeat` or `unrepeat`, the recipe or upgrade (`id`) and how many (`n`), the knowledge held after, the experience and gold held, and the build |
| `merchant` | the merchant trades or is sent away | `what`: `trade` (with the `kind` of offer and the `gold` it moved, never the materials) or `away`; the gold held after |
| `plan` | the farming plan is changed | `what`: `add` (with `kind`: gold, xp or the material's rarity, the `tower` and `n`), `remove`, `move`, `count`, `on`, `off` or `unlock`; the steps and slots after, the experience held, and the build |
| `back` | the player is back after time away, with the notice | seconds gone, whether the game was `closed`, the milliseconds its climbs took to count (`counted`; 0 for a tab that climbed on), experience, gold and climbs it brought, the new best floor (`bestFloor`, 0 for none) and towers cleared (`clears`) |
| `end` | the page is closed, or usage data switched off | how long the player was in the last place |

Every event sent also names the `build` (the commit the page was built
from), since tuning changes from build to build: compare play within a build,
or across two to see what a change did.

### A climb

A `climb` event is meant to answer "why did this climb end where it did" by
itself:

- **The result**: `outcome`, `floor`, `room`, `depth` (in rooms, as forecasts
  count it), `seconds` of game time and `real` seconds by the clock, `kills`,
  `xp`, `gold`, `new_best`, and for a fall `foe` (the kind of monster that
  struck last) and `hit` (that blow's damage).
- **The forecast it set off under** (`forecast` says whether one was known
  then; it is never worked out for the data's sake): `fc_clear` (the share of
  its climbs that cleared: the "Clears 12% of climbs"), `fc_depth` and
  `fc_floor` (the usual end), `fc_seconds`, `fc_climbs`, `fc_gap` (rooms
  between the result and the usual end, under zero when sooner) and
  `fc_worse`: the share of the forecast's climbs that ended in the same room
  or sooner. A fall with `fc_worse` of 0.03 ended sooner than 97% of what the
  forecast played: rare bad luck if it happens that rarely, a forecast that
  is wrong about such builds if it happens often.
- **The build**: `start_level` and `level`, the points (`pt_<stat>`,
  `unspent`), each piece's tier (`tier_<piece>`), every gear line's rank
  (`gear_<line>`, `gear_ranks` in all), each skill's rank (`skill_<id>`,
  `skill_ranks`), the alterations learned (`alters`), trainings (`trained`)
  and the Hunt's perks (`perks`, `perk_ranks`).
- **How it was played**: `hunt`, `speed`, `onward` (set to move on to the next tower by itself), `watched` (the player was
  at the game when it ended), `gold_held`, `xp_held` and `levels_ready` (what
  lies unspent).

Not recorded: materials held, the climb history, typed text (the material search, a pasted save), mouse movement,
names, emails, or anything else that could identify a player. Two random ids
tie events together: the browser's (`visitorId`: a UUID made on the first
visit and kept in `localStorage` under `tower-usage-id`, or one for the page
load where storage cannot be used; it is forgotten when usage data is
switched off) and the page load's (`session`). No cookies, and the PostHog
project discards client IP addresses.

A control can be given a stable name for the reports with a `data-track`
attribute, where its words change or say little (an icon button).

The secret climber peeking up on the main screen (`docs/specs/clown.md`, C2) is
no place of his own: a click that catches him is a `click` on `button:peek` in
`main/tower` or `main/room`, and the counts of it say how many players find
him. Only that is recorded. A peek nobody clicked is not, since "Copy log"
would then tell a player of him who has not found him; for the same reason
nothing else may name him in the log before then.

## Where it goes

1. **This browser**, always (while switched on): the last events, at most
   2000 (`LOG_MAX`) and 200,000 characters (`LOG_CHARS`: about 160 climbs with
   their builds, or a day of clicks), in `localStorage` under `tower-usage-v1`,
   kept apart from the save and the settings (a progress reset keeps it).
   Settings > Usage data > **Copy log** copies it, so a playtester can send it
   along with what they found confusing. It is written down every ten minutes
   and when the page is hidden or closed, never with every batch: the save
   shares that storage, Safari has room for 2.5 million characters in all, and
   Chrome writes a page's storage to the disk at a limited rate, so a log of
   2.5 million characters written every 30 seconds kept the save off the disk
   for minutes (measured, 2026-12-22: a browser killed after nine minutes of
   play had lost all but the first five seconds). Where there is no room left,
   the log makes way for the save (`writeSave` in `src/store/saving.ts`).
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
- For tuning, **SQL** is the quickest. Falls that ended far sooner than
  forecast, newest first:

  ```sql
  select timestamp, properties.build, properties.cls, properties.tower, properties.level,
         properties.floor, properties.room, properties.foe,
         properties.fc_clear, properties.fc_floor, properties.fc_worse
  from events
  where event = 'ui_climb' and properties.outcome = 'fell' and properties.forecast and properties.fc_worse <= 0.1
  order by timestamp desc
  ```

  Whether the forecast's clear % holds (the two columns should match):

  ```sql
  select properties.tower, floor(properties.fc_clear * 5) / 5 as said, count() as climbs,
         avg(properties.fc_clear) as forecast, avg(properties.outcome = 'cleared') as cleared
  from events
  where event = 'ui_climb' and properties.forecast and properties.outcome != 'retreated'
  group by 1, 2 order by 1, 2
  ```

  What ends climbs, and where: group falls by `tower`, `floor` and `foe`.
  Where players stall: climbs and real time per `tower` and `level`. What
  lies unspent: `gold_held` and `levels_ready` by `tower`. What gets bought
  and in what order: `ui_buy` by `what` and `id`.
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
- Falls far sooner than forecast that share a room or a monster: a fight the
  forecast does not see coming, or a wall (`scripts/deaths.cjs` plays it).
- A forecast clear % that play does not bear out: the forecast is off.
- Gold or levels lying unspent tower after tower: nothing worth buying there.
- A new player's first minutes: the first `view`s after `start` with
  `returning = false`.

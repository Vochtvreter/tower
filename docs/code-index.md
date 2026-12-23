# Code index

<!-- Made by scripts/code-index.cjs. Do not edit: run `npm run index`. -->

Every file in the project, what it is for and what it exports, for finding your way
without reading everything. Made from the code by `npm run index`; `npm run lint`
fails when it is out of date. A file's line here is its leading comment, so change
that comment to change it. Rules and conventions are in `CLAUDE.md`, how the game
plays in `README.md`, open problems in `ISSUES.md`.

To find where a name is defined, search this file for it; then open the file
and search for `export … <name>`.

## Where to start

| Job | Look in |
| --- | --- |
| Combat, the climb, rewards | the tick in `src/game/sim.ts`, rooms and the gate in `run.ts`, fights in `combat.ts`, timed skills in `moves.ts`, the player's changes in `actions.ts`; numbers in `src/game/data/` (enemies and depth in `enemies.ts`, timings in `towers.ts`) |
| A tuning number (stats, enemies, depth, drops) | its kind's module in `src/game/data/` (each `export let` has a dial in that module's `*_DIALS`); then `npm run balance` and `src/game/balance.test.ts` |
| Stats with gear and tower rule, skill text | `src/game/stats.ts` |
| A skill | `SKILLS`/`CLASS_SKILLS` in `data/skills.ts`, `skillNumbers` in `skills.ts`, `skillText` in `stats.ts`, icon in `ui/sprites.ts`, pose in `render/hero.ts`, effect in `render/effects.ts`, sound in `soundEvents.ts` + `sound.ts`, bot in `game/bot.ts` |
| Gear: a line, ranks and their prices, tiers and looks, materials and drops | `GEAR_LINES`, `TOWER_MATS` and `DROPS` in `data/gear.ts`, `src/game/gear.ts`; the Gear page is `src/ui/UpgradesGear.tsx` |
| An enemy (first two towers) | `ENEMIES` in `data/enemies.ts`, art in `ui/lantern.ts`, rig in `render/foes.ts`, attack in `render/effects.ts`, look in `render/looks.ts`, sound in `soundEvents.ts` |
| An enemy (later towers) | `ENEMIES` in `data/enemies.ts`, `ui/towers/<tower>.ts`, `render/towers/<tower>.ts`, sound in `soundEvents.ts` |
| A tower | `TOWER_LIST` in `data/towers.ts`, `ui/scenery/` (themes, sets, painters), `ui/themes.ts`, `SHAPES` in `ui/TowerSelect.tsx`, a tune in `tunes.ts`, styles in `styles.css` |
| Saves and migrations | `src/game/save.ts` (`migrateSave`, `SAVE_VERSION`), `src/persist.ts` |
| Forecasts | `src/game/forecast.ts` (the climbs), `src/forecasting.ts` + `src/forecast.worker.ts` (running them) |
| Meditation | `src/game/optimize.ts`, `src/meditating.ts`, `src/ui/Meditation.tsx`, `src/render/meditation.ts` |
| UI state, actions, the game loop | `src/store.ts` and the modules it passes on in `src/store/` |
| The Upgrades window (levels, points, skills, gear) | `src/ui/Upgrades.tsx`, `src/ui/UpgradesGear.tsx` (`ui.upgrades` in the store) |
| The room view and its canvas | `src/ui/RoomView.tsx`, `src/ui/FxLayer.tsx`, `src/ui/climbView.ts`, `src/render/` |
| The tower map | `src/ui/TowerView.tsx`, `src/ui/themes.ts` |
| Layout and sizes | `src/ui/stage.ts`, `src/styles.css` |
| Balance and progression checks | `src/game/progression.ts`, `src/game/bot.ts`, `scripts/balance.cjs` |
| Pacing targets for the idle player, and the check against them | `scripts/pacing/curve.ts`, `scripts/pacing.cjs` + `scripts/pacing.ts`, `docs/specs/pacing-function.md` |
| Pacing in real time: days by kind of player | `scripts/calendar.cjs` + `scripts/calendar.ts`, `docs/specs/pacing.md` |
| Tuning dials, sweeps, class outliers | `src/game/tuning.ts` (the dials), `src/dials/` (the page that shows them), `scripts/tune.cjs` + `scripts/tune.ts` (runs), `docs/tuning-suite.md` |
| Checks that every content table is complete | `src/content.test.ts`, `src/render/effects.test.ts`, `src/ui/scenery/scenery.test.ts` |

## src/

Entry point, UI state and the game loop, forecasts and meditation on workers, saving, settings, sound and music.

- **audio.ts** (82 lines): The one audio context the game uses, shared by the sound effects (sound.ts) and the music (music.ts), each on its own volume.
  - Exports: `wakeAudio`, `restAudio`, `liveAudio`, `initAudio`, `noiseBuffer`
  - Types: `LiveAudio`
- **beat.ts** (153 lines): Keeps the page's CSS animations and transitions in the frames the game draws: each is paused and set to its time by the game loop, the loops on a beat of `BEAT_HZ` a second and the rest in every frame drawn, so nothing in the page makes the browser draw a frame of its own (docs/graphics-performance.md).
  - Exports: `BEAT_HZ`, `keepTime`
- **climbPool.ts** (66 lines): Plays climbs side by side on forecast workers of its own (forecast.worker.ts), off the page's thread: for meditation's searches (meditating.ts) and the climbs of time away (counting.ts).
  - Exports: `openPool`
  - Types: `ClimbPool`
- **codex.ts** (158 lines): The Codex's facts, worked out from the game's own tables so they follow them with no upkeep: who lives in a tower and from which floor, a monster's usual numbers on a floor, what it is like in words, what it drops and how often, and which of them a climber has met.
  - Exports: `dwellers`, `nameIn`, `kindIn`, `codexTowers`, `seen`, `met`, `metCount`, `floorFor`, `figuresAt`, `traitsOf`, `moonMoveOf`, `dropLines`, `everyText`
  - Types: `Dweller`, `DropKind`, `Figures`, `Trait`, `DropLine`
- **counting.ts** (116 lines): Counts what a long absence brought while the page goes on drawing (docs/specs/idle.md, A11): the pay (`payingAbsence`) asks for climbs, seconds of work, which forecast workers play one climb a job.
  - Exports: `countAbsence`
  - Types: `Count`
- **drawnFrame.ts** (88 lines): Keeps every change the game makes to the page inside the frames it draws (`drawGate`): Preact's renders and effects, restarted animations (`atFrameEnd`) and the CSS animations' times (`keepTime`).
  - Exports: `holdPreactWork`, `runEffects`, `atFrameEnd`, `drawnFrame`
- **endStats.ts** (116 lines): The end screen's figures (src/ui/EndScreen.tsx), worked out from a climber and the game's tables: the road it took (the time between each stage's first clear, in the order the sets are climbed) and what it did on the way.
  - Exports: `roadOrder`, `stageName`, `roadOf`, `span`, `nemesis`, `counters`, `powerOf`
  - Types: `Leg`
- **forecast.worker.ts** (36 lines): The web worker that plays forecast climbs (`simulate` in game/forecast.ts) off the main thread, for forecasting.ts, pactVision.ts and the pools of climbPool.ts.
  - Types: `ForecastJob`, `ForecastReply`
- **forecasting.ts** (205 lines): Forecasts for the UI: asks the forecast workers for climbs of the climber as they are or of a planned build, keeps the answers and refines them while something on screen still asks.
  - Exports: `forecastFor`, `forecastsAvailable`, `forecastForBuild`
  - Types: `BuildForecast`
- **frameRate.ts** (95 lines): How often the page draws: 60 frames a second, or 30 when the player picks light motion in Settings, whatever the screen's refresh rate.
  - Exports: `MOTION_FPS`, `DEFAULT_MOTION`, `DRAIN_MS`, `frameGate`, `drawGate`
  - Types: `Motion`, `FrameGate`
- **graphics-refinement.css** (104 lines): every style in the game. Sections, in order:
- **graphics-study.css** (130 lines): every style in the game. Sections, in order:
- **graphics-study.tsx** (287 lines): A native, fixed-scene review of Tower's painted-material and pixel-character treatment.
- **graphics.ts** (89 lines): Graphics selection changes presentation only, independently of saves.
  - Exports: `graphicsModeOf`, `onGraphicsChange`, `loadTowerSelectionGraphics`, `bloodTowersCovered`, `loadBloodTowers`, `applyGraphicsMode`
  - Types: `GraphicsMode`
- **main.tsx** (34 lines): Entry point: paints the scenery, renders `App` and starts the game loop.
- **meditating.ts** (1061 lines): Runs a meditation (game/optimize.ts) for a goal on its own pool of forecast workers: finds the tower, weighs everything there, logs every batch for the meditation screen to replay, keeps the last answer, weighs the path from it as soon as it is found and the tree when asked, and holds that screen's actions, buying from the answer among them.
  - Exports: `meditation`, `kept`, `planning`, `SHOW_SECONDS`, `addClimbs`, `bestSoFar`, `meditationSeconds`, `noteShown`, `wakeEarly`, `stopMeditation`, `planProblem`, `planSeconds`, `followed`, `onPath`, `nextOnPath`, `sinceKept`, `keptHere`, `MEDITATED`, `meditationInvites`, `meditationWaits`, `meditateFromUpgrades`, `openMeditation`, `showMeditationChoices`, `leaveMeditation`, `closesToAnswer`, `beginMeditation`, `sortMeditation`, `showMeditationKind`, `wakeMeditation`, `showMeditationView`, `planAgain`, `pickTreeNode`, `followBranch`, `riseFromMeditation`, `placeMeditationPoints`, `canBuy`, `buyFromMeditation`, `disarmMeditation`, `stepPlans`, `ALL_READY`, `buyReadySteps`, `showUpgrade`
  - Types: `MeditationConfig`, `Tried`, `TowerFigure`, `Answer`, `Logged`, `Meditation`, `Kept`, `PlanKind`, `Planning`, `OnPath`, `StepPlan`
- **milestones.ts** (76 lines): One-time firsts for the gate card, worked out from a climb's result and remembered on the climber (`c.firsts`): each climber is shown its own firsts once.
  - Exports: `newMilestones`, `claimMilestones`
  - Types: `Milestone`
- **music.ts** (166 lines): Plays the tunes in tunes.ts: schedules notes ahead of time on the music bus and fades between tunes.
  - Exports: `setTune`, `setMusic`, `initMusic`
- **pactVision.ts** (128 lines): The vision of the pacts: the moon weighs every pact the demons offer, and every reroll waiting on offer, by playing the climber's climbs in the place it stands with each bound in turn and with none, on the same dice, in forecast workers, and keeps which took it deepest (`keepPactVision`, paid when it lands, as the board's vision is).
  - Exports: `PACT_VISION_CLIMBS`, `pactVisionShare`, `seekPactVision`, `gainText`
- **persist.ts** (99 lines): Reading the save from storage, and keeping it safe.
  - Exports: `SAVE_KEY`, `BACKUP_PREFIX`, `parseSave`, `readSave`, `backupKeys`, `backUp`
  - Types: `SaveStorage`, `ReadResult`
- **room-materials.css** (119 lines): every style in the game. Sections, in order:
- **room-review-data.ts** (121 lines): Every playable room in the approval gallery, read directly from the game. A repeated room name still gets its own approval: identity is its place, floor and walking-order index, never just its label or a shared wall asset.
  - Exports: `ROOM_REVIEW_BASELINE`, `ROOM_REVIEW_SCHEMA`, `REVIEW_PLACES`, `ROOM_REVIEWS`, `ROOM_REVIEW_BY_ID`, `ROOM_REVIEW_COUNTS`
  - Types: `RoomReview`, `ReviewPlace`
- **room-review.css** (203 lines): every style in the game. Sections, in order:
- **room-review.tsx** (222 lines): Per-room design approval; isolated from every gameplay save and progress key.
- **room-scene.css** (9 lines): every style in the game. Sections, in order:
- **room-scene.tsx** (151 lines): A frozen, native room for the review gallery. No running save or game loop.
- **settings.ts** (85 lines): Browser preferences (sound, music, the view to watch a climb in, how often the page draws, usage data), kept apart from the save, and which view follows a climb.
  - Exports: `DEFAULT_SETTINGS`, `readSettings`, `viewAfter`
  - Types: `View`, `Settings`, `Graphics`, `DamageNumbers`, `FaceoffPlays`
- **sound.ts** (633 lines): Sound effects synthesized with Web Audio: a recipe of tones and noise for every `Sfx`.
  - Exports: `RECIPES`, `render`, `setSoundEnabled`, `play`, `initSound`
- **soundEvents.ts** (238 lines): Names the sounds to play (`Sfx`) by comparing the run with how it looked a frame ago.
  - Exports: `MOON_SFX`, `soundSnap`, `soundsSince`
  - Types: `Sfx`, `SoundSnap`
- **startWorker.ts** (62 lines): Starts the workers that play forecast climbs (forecast.worker.ts), for forecasting.ts, climbPool.ts and pactVision.ts, and keeps their script at hand: a page left open while a new version of the game goes live no longer finds its own version's file on the site, and meditation could not start until the page was loaded again.
  - Exports: `scriptComing`, `broughtBack`, `keepFirst`, `startWorker`, `keepWorker`
- **store.ts** (22 lines): The UI's store, passed on from `store/` so the rest of the UI imports it from one place: the shared state (`game`, `ui`, `settings`), redrawing (`notify`, `useGame`, `useFrame`), saving and every player action (`act`, and `look` for what only the page shows), the camera, the Upgrades window, tips and toasts, usage data, the game loop and the peek.
  - Exports: `game`, `heroStatsNow`, `settings`, `ui`, `OUT_OF_SIGHT`, `changeCount`, `notify`, `notifySoon`, `onBeat`, `saveShown`, `useFrame`, `useGame`, `useSettle`, `act`, `crash`, `look`, `replaceSave`, `saveNow`, `startOverFromBroken`, `storedSaveText`, `waitsForCount`, `hideTip`, `showTip`, `tipHandlers`, `tipProps`, `toast`, `setCamera`, `merchantTrade`, `merchantNewOffers`, `planAdd`, `planCount`, `planFollow`, `planMove`, `planRemove`, `planUnlock`, `alchemyAddition`, `alchemyUpgrade`, `pentaCarve`, `alchemyBrew`, `alchemySteep`, `alchemyCondense`, `alchemyResearch`, `alchemyDrink`, `alchemyKeep`, `buyLevels`, `buyPerkRank`, `buyTrainings`, `closeUpgrades`, `feedRift`, `lastUpgradesPage`, `levelGains`, `openUpgrades`, `pentaBind`, `pentaPick`, `pentaRecut`, `pentaReroll`, `pentaAutoReroll`, `pentaKeepRoll`, `pentaDropRoll`, `pentaDemon`, `pentaGaze`, `pentaSet`, `pentaPut`, `pentaPutAll`, `pentaBulk`, `pentaGrindThese`, `pentaSee`, `pentaTab`, `pentaTakeOut`, `pentaVision`, `pentaTakeVision`, `pentaDropVision`, `showPentagram`, `pentaTap`, `pentaFix`, `pentaAuto`, `pentaLights`, `pentaClose`, `pentaUndo`, `pressTwice`, `showRift`, `shownStat`, `upgradesBack`, `viewUpgrades`, `alchemyRepeat`, `closeSettings`, `attemptBoss`, `beginAttempt`, `leaveFaceoff`, `skipFaceoff`, `passBloodMoon`, `playBloodMoon`, `playEnding`, `passEnding`, `anotherClimber`, `doRetreat`, `go`, `openSettings`, `pickClass`, `resetProgress`, `setSetting`, `setSpeed`, `startClimb`, `chooseOnward`, `startWarp`, `toggleHunt`, `huntIn`, `huntArrive`, `toggleLegend`, `travel`, `cancelTravel`, `dismissClear`, `whenBackAtGate`, `whenClimberChanges`, `CODEX_NAME`, `CODEX_TABS`, `DOCK_NAME`, `DOCK_PAGES`, `DOCK_TABS`, `closeCodex`, `codexMonster`, `codexTower`, `dockTab`, `dockTo`, `follow`, `goBack`, `openCodex`, `openLore`, `pageName`, `pageOpen`, `tabOfPage`, `toClimber`, `toMonster`, `viewCodex`, `catchingUp`, `startLoop`, `BOW_SECONDS`, `PEEK_ACTS`, `PEEK_SECONDS`, `catchPeek`, `closeAway`, `provideForecast`, `usageLogText`
  - Types: `AwayNotice`, `BagKind`, `BagSort`, `Camera`, `MeditationSort`, `GearTab`, `CodexTab`, `CodexView`, `Notice`, `ProgressMetric`, `Screen`, `Tip`, `UpgradesPage`, `UpgradesView`, `WakeStep`, `DockTab`
- **styles.css** (3279 lines): every style in the game. Sections, in order:
  - Tower — pixel-art UI
    - small utilities
    - buttons
    - bars
    - item / skill tiles
    - stat lines (item cards and tips)
    - tooltip and toast
    - top bar
  - Main screen: the stage on the left, the management panel on the right
    - settings window
    - notices: things that stop the game until the player deals with them
    - the gate card: last climb's results and the start button
    - tower (zoomed-out) view
    - room (zoomed-in) view: a framed 840x440 scene with its readouts around it
  - Class select
  - The peek (ui/ClownPeek.tsx, store/peek.ts): a head over the foot of the main screen, for `--stay` seconds
  - Tower select
    - extras layered on the scenes
  - Animations: eased and continuous, driven by transforms and opacity
  - Tower themes and Tower II's extra pieces
  - Meditation (ui/Meditation.tsx)
  - The room's motion that stays in the DOM
  - Towers III to V: the Drowned Beacon (sea and lamplight), the Hanging Ziggurat (sandstone and gold at dusk) and the Starless Needle (black glass and violet starlight)
  - Each tower's rooms are built their own way (scenery/sets.ts and the painters in scenery/towers/): their ceilings differ in depth and some are open below, and each has its own light on the walls
    - the farming plan (ui/UpgradesPlan.tsx, docs/specs/plan.md): step cards beside "Add a step"
  - A phone held upright (stage.ts, `portrait`): one column 440 design pixels wide, scaled to the phone's width
  - A phone on its side (stage.ts, `side`): the portrait layout, with the stage (PORTRAIT_W wide) on the left and the panel scrolling on its right
  - The Codex (docs/specs/menu.md): the Codex window, with their own rules for a phone held upright and on its side at the end
  - The dock (docs/specs/dock.md): five labelled tabs beside the game's own area, a rail on the left of the wide layout and of a phone on its side, a bar under a phone held upright
    - The merchant's page (Camp)
- **tabLock.ts** (88 lines): One tab plays at a time. Two tabs that both climbed would both save, and the one that saved last would wipe out what the other had done.
  - Exports: `claimTab`, `takeTab`
  - Types: `TabState`
- **testSaves.ts** (19 lines): For tests: a save as it was written before progress became each climber's own (`OWN_SINCE`), to read back through `migrateSave`.
  - Exports: `sharedSave`
- **testWorkers.ts** (44 lines): Forecast workers for tests, in the test's own thread: they play a job once the test waits (`settled`), or fail as `workers.mode` says. A test puts them in place with `vi.mock('./forecast.worker?worker', () => import('./testWorkers'))`.
  - Exports: `workers`, `settled`, `TestWorker`
- **tower-selection-blood.css** (60 lines): every style in the game. Sections, in order:
- **tower-selection-refined.css** (15 lines): every style in the game. Sections, in order:
- **tunes.ts** (381 lines): The music as data: a chord per bar, melodies on a 16-step grid, bass, arpeggio and drum patterns, and which tune fits the moment (`tuneFor`).
  - Exports: `STEPS`, `pitchClass`, `midi`, `frequency`, `chordTones`, `tuneSteps`, `stepSeconds`, `tuneFor`, `musicGain`, `moonTune`, `TUNES`
  - Types: `TuneId`, `MoonTuneId`, `Tune`, `Voice`, `NoteEvent`
- **usage.ts** (412 lines): Usage tracking: where the player goes in the UI (screens, windows, pages, the camera) and how long they stay, what they click (and click on that does nothing), which tips they stop to read, and how the game plays for them (every climb with its forecast and build, what they buy, attempts on the final boss, the rift and time away), so the layout and the tuning can be judged by how the game is played (docs/usage-tracking.md).
  - Exports: `POSTHOG`, `LOG_MAX`, `LOG_CHARS`, `TIP_READ_MS`, `USAGE_KEY`, `VISITOR_KEY`, `randomUuid`, `visitorId`, `readLog`, `startUsage`, `setUsageOn`, `notePlace`, `currentPlace`, `noteUsage`, `tipOpened`, `tipClosed`, `clickWords`, `clickTarget`, `batchBody`, `flushUsage`, `leaveUsage`, `usageLogText`, `usageLog`
  - Types: `UsageKind`, `PlayKind`, `UsageData`, `UsageEvent`, `Collector`, `UsageStorage`, `Send`, `ClickNode`

Tests:

- **architecture.test.ts**: architecture
- **beat.test.ts**: keeping CSS animations in drawn frames
- **codex.test.ts**: the Codex\
- **content.test.ts**: every class; every skill; every tower; gear; the room\; every enemy; the main screen under a full-screen scene
- **counting.test.ts**: counting time away on workers (docs/specs/idle.md, A11)
- **drawnFrame.test.ts**: a frame drawn
- **endStats.test.ts**: the road; deeds
- **forecasting.test.ts**: the forecast
- **frameRate.test.ts**: frame gate
- **graphics.test.ts**: approved actor graphics selection
- **milestones.test.ts**: milestones
- **persist.test.ts**: reading the save; backups
- **settings.test.ts**: settings; the view that follows a climb
- **soundEvents.test.ts**: sounds of a climb; moon moves; sound recipes
- **startWorker.test.ts**: asks for the first by its address, and once the script is kept makes every other from that; asks the site again once the browser has refused a worker made from the kept script; takes the script out of the browser\; lets the first worker go and ask by the address when the browser has no copy either; goes on asking by the address when the script cannot be had, or in development
- **tunes.test.ts**: notes; the tune for the moment; music volume
- **usage.test.ts**: recording where the player goes; sending; naming clicks; where the player is; how the game plays

## src/store/

The UI's store by job: the shared state (`state.ts`), redrawing (`redraw.ts`), saving and `act` (`saving.ts`), tips and toasts, the camera, the Upgrades window, the player's other actions, and the game loop. `store.ts` passes on what the rest of the UI may use; nothing outside imports from here directly (checked by `src/architecture.test.ts`).

- **actions.ts** (578 lines): What the player does outside the Upgrades window: screens, picking a class, travelling, setting off and retreating, speed, settings and a progress reset.
  - Exports: `openSettings`, `closeSettings`, `setSetting`, `go`, `whenClimberChanges`, `pickClass`, `settleUnderway`, `travel`, `attemptBoss`, `skipFaceoff`, `passBloodMoon`, `playBloodMoon`, `ENDING`, `endingDue`, `playEnding`, `passEnding`, `anotherClimber`, `leaveFaceoff`, `beginAttempt`, `toggleHunt`, `huntIn`, `huntArrive`, `chooseOnward`, `startClimb`, `doRetreat`, `whenBackAtGate`, `backAtGate`, `recordAway`, `dismissClear`, `cancelTravel`, `toggleLegend`, `setSpeed`, `startWarp`, `warpSpent`, `markClimbStart`, `resetProgress`
- **away.ts** (295 lines): Time away (docs/specs/idle.md): when the player was last seen (an input, or the tab shown or hidden), how long the climber has been left alone (`game.away`, which the simulation's earnings read), paying for time the game did not play through (the page closed, or frozen by the browser; its climbs are counted in the background, `src/counting.ts`, and the climb waits until they are in), and, on coming back after `AWAY_GRACE_MINUTES` or more from a real absence (the tab hidden or out of focus, the game closed or frozen, or earnings faded), a notice of what was earned meanwhile.
  - Exports: `PRESENT_SECONDS`, `MAX_AWAY`, `awayGains`, `seen`, `playerThere`, `closeAway`, `watchAway`, `startAwayWatch`
- **camera.ts** (70 lines): The camera between the tower map and the room.
  - Exports: `setCamera`, `moveCamera`, `jumpCamera`, `stepCamera`
- **dock.ts** (198 lines): The dock (docs/specs/dock.md): which of its five tabs the player is on, going to one, following a link from one page to another with the way back kept (`ui.cameFrom`), and opening and paging the Codex (`ui.codex`).
  - Exports: `DOCK_TABS`, `DOCK_NAME`, `DOCK_PAGES`, `CODEX_TABS`, `CODEX_NAME`, `tabOfPage`, `pageName`, `dockTab`, `dockTo`, `openLore`, `follow`, `toMonster`, `toClimber`, `goBack`, `pageOpen`, `openCodex`, `closeCodex`, `viewCodex`, `codexTower`, `codexMonster`
  - Types: `DockTab`
- **loop.ts** (282 lines): The game loop: once a frame (and twice a second in a background tab) the climb moves on at the game's speed, catching up in bigger steps after time away, the camera takes its step, sounds and music follow, and the page redraws.
  - Exports: `catchingUp`, `startLoop`
- **peek.ts** (97 lines): The peek (docs/specs/clown.md, C2): on very rare occasions the secret climber puts his head up over the foot of the main screen, looks round for a few seconds and ducks.
  - Exports: `PEEK_ROLL_SECONDS`, `PEEK_CHANCE`, `PEEK_SECONDS`, `BOW_SECONDS`, `PEEK_ACTS`, `canPeek`, `stepPeek`, `catchPeek`
- **redraw.ts** (269 lines): Redrawing: the listeners every component registers (`useGame` for the page, `useFrame` for the few parts that show the climb as it moves), `notify` for a change the player or the UI made, `notifySoon` for news that can come many times a frame, the frame's own redraw while the climb moves, and what held parts of the page key on (`changeCount`, `saveShown`).
  - Exports: `OUT_OF_SIGHT`, `changeCount`, `saveShown`, `notify`, `notifySoon`, `redrawFrame`, `redrawMissed`, `useFrame`, `onBeat`, `useSettle`, `useGame`
- **saving.ts** (163 lines): Saving and what stops the game.
  - Exports: `saveNow`, `storedSaveText`, `startOverFromBroken`, `keepFound`, `replaceSave`, `crash`, `waitsForCount`, `act`, `look`
- **state.ts** (389 lines): The UI's shared state: the game and its save as loaded, the browser's settings, everything the screens show (`ui`) and the shapes it takes, and whether this tab is the one playing.
  - Exports: `SETTINGS_KEY`, `storage`, `freshSave`, `settings`, `game`, `underwayAtLoad`, `STAMP_KEY`, `presence`, `retiredAtLoad`, `riftArrivedAtLoad`, `setTab`, `ui`, `live`, `heroStatsNow`
  - Types: `Screen`, `Camera`, `WakeStep`, `ProgressMetric`, `UpgradesPage`, `CodexTab`, `CodexView`, `GearTab`, `BagKind`, `BagSort`, `MeditationSort`, `PentaTab`, `UpgradesView`, `Tip`, `ClimbSetOff`, `AwayNotice`, `Notice`
- **tips.ts** (239 lines): Tips and toasts: the hint next to whatever the pointer is over (opened by hover, focus or a tap: `tipProps`, `tipHandlers`), and the short message that comes and goes (`toast`).
  - Exports: `toast`, `showTip`, `hideTip`, `tipHandlers`, `tipProps`, `watchTouches`, `checkTip`
- **upgrades.ts** (792 lines): Opening, closing and paging the Upgrades window (`ui.upgrades`). It remembers the page it was left on, and what the climber was like when it opened, for "what this visit has changed".
  - Exports: `shownStat`, `levelGains`, `lastUpgradesPage`, `openUpgrades`, `closeUpgrades`, `upgradesBack`, `pressTwice`, `showRift`, `buyLevels`, `buyTrainings`, `alchemyCondense`, `alchemyResearch`, `alchemyRepeat`, `alchemyUpgrade`, `merchantTrade`, `merchantNewOffers`, `alchemyBrew`, `alchemySteep`, `alchemyDrink`, `alchemyKeep`, `alchemyAddition`, `feedRift`, `buyPerkRank`, `viewUpgrades`, `pentaSet`, `pentaPut`, `pentaBulk`, `pentaPutAll`, `pentaGrindThese`, `pentaSee`, `pentaDemon`, `pentaGaze`, `pentaTab`, `showPentagram`, `pentaPick`, `pentaTap`, `pentaFix`, `pentaAuto`, `pentaLights`, `stepMarks`, `watchStones`, `watchFinds`, `pentaTakeOut`, `pentaClose`, `pentaCarve`, `pentaRecut`, `pentaUndo`, `pentaVision`, `stepVision`, `pentaTakeVision`, `pentaDropVision`, `pentaBind`, `pentaReroll`, `pentaAutoReroll`, `pentaKeepRoll`, `pentaDropRoll`, `planAdd`, `planRemove`, `planMove`, `planCount`, `planFollow`, `planUnlock`
- **usage.ts** (393 lines): Usage tracking's side in the store (the recorder is `src/usage.ts`): where the player is in the UI, worked out from `ui` (`placeOf`), noted once a frame by the game loop, and the page's clicks, its leaving and the Settings switch passed on to the recorder.
  - Exports: `placeOf`, `collectorFor`, `usageAllowed`, `startUsageWatch`, `watchUsage`, `buildData`, `notePenta`, `forecastData`, `provideForecast`, `climbSetOff`, `noteClimb`, `noteFinal`, `buysBetween`, `noteBuys`, `noteRift`, `noteAlchemy`, `noteMerchant`, `notePlan`, `noteBack`, `followUsageSetting`, `usageLogText`

Tests:

- **actions.test.ts**: a change of climber; the secret climber; going to a tower by hand; the end of an attempt on the final boss; the Gear page; while the climbs of time away are counted
- **away.test.ts**: time the game did not play (docs/specs/idle.md, A10 and A11)
- **loop.test.ts**: the climb and the screen
- **peek.test.ts**: the peek
- **redraw.test.ts**: the visible save; what hides a part of the page; the two lanes

## src/game/

The simulation: DOM-free and repeatable for a seed. Modules import only from those earlier in this chain (`random` → `skills` → `character` → `gear` → `stats` → `save` → `run` → `combat` → `moves` → `actions` → `sim`, checked by `src/architecture.test.ts`); `data.ts` (the tables in `data/`, passed on) and `types.ts` sit under everything, and `forecast`, `optimize`, `bot` and `progression` build on `sim`. Code outside `src/game/` imports the climb and the build from `./game/sim`, the public face, and tables and types straight from `data.ts` and `types.ts`.

- **absence.ts** (418 lines): Time the game did not play through (docs/specs/idle.md, A10): the page was closed, or the browser had frozen it.
  - Exports: `playSample`, `payAbsence`, `payingAbsence`
  - Types: `AbsencePay`, `Sample`, `Round`
- **actions.ts** (153 lines): The player's changes to the climber: buying levels, placing stat points, training for skill points, ranking skills up, learning alterations and applying a whole build. Each returns what stopped it, if anything.
  - Exports: `levelUp`, `classProblem`, `classesShown`, `findClass`, `newClassWaiting`, `seeClasses`, `chooseClass`, `allocate`, `train`, `rankUp`, `learn`, `buildProblem`, `applyBuild`
- **alchemy.ts** (1004 lines): The alchemist (docs/specs/alchemy.md): experience and gold condensed into knowledge, knowledge and a first-set tower's materials brewed into potions from the recipes research has found (each condensing and each brew takes time) kept on a shelf, and a potion drunk strengthening the climber for a while of climbing.
  - Exports: `alchemyOf`, `newAlchemy`, `alchemyOpen`, `hasBoon`, `shelfMax`, `bottleSeconds`, `boonWords`, `findSeen`, `tickFinds`, `recipeOpen`, `knownRecipes`, `researchMats`, `discoveries`, `researchTop`, `tierPasses`, `passesTo`, `passesOf`, `researchTier`, `researchGauge`, `researchedMats`, `recipeDepth`, `researchBonus`, `additionSize`, `batchOf`, `researchSeconds`, `researchProblem`, `research`, `tickResearch`, `setRepeat`, `frontierKill`, `knowPrice`, `condenseSeconds`, `condensing`, `condenseLeft`, `condensable`, `condenseProblem`, `condense`, `tickCondense`, `tickAlchemy`, `alchemyMade`, `alchemyBusy`, `brewCost`, `brewSeconds`, `brewing`, `stills`, `upgradeMax`, `upgradeLevel`, `upgradeCost`, `upgradeProblem`, `buyUpgrade`, `stock`, `stillLeft`, `brewProblem`, `knownAdditions`, `additionOf`, `setAddition`, `infusedOf`, `additionsWorking`, `brew`, `steepCost`, `steepSeconds`, `steepProblem`, `steep`, `tickBrews`, `masteryBrews`, `brewsOf`, `masteryOf`, `potionShare`, `drinkProblem`, `drink`, `setKeep`, `potionCover`, `tickPotions`, `keepUp`, `potionWaits`, `NO_POTIONS`, `potionPowers`, `additionWords`, `potionWords`, `repairAlchemy`
  - Types: `AlchemyUpgrade`, `PotionPowers`
- **away.ts** (78 lines): Time away (docs/specs/idle.md): a climber left alone earns in full for a while, then less, then nothing, and keeps climbing. `earnRate` is the one rule, and every earning (experience, gold, drops) goes through it.
  - Exports: `awayWindow`, `rateAfter`, `earningSeconds`, `earnRate`, `earn`, `keep`
- **bot.ts** (833 lines): The balance bot: plays a climber by its own rules of thumb (points by `ORDER`, skills by `BOT_SKILLS`, gear by `shop`, the rift by `feedRift`) for the balance and progression checks, and after the last tower hunts the tainted, buys the Hunt's perks by `BOT_PERKS` and tries the final boss (`autohunt`).
  - Exports: `overrideBotOrder`, `overrideBotSkills`, `overrideBotBoons`, `BOT_SKILLS`, `botGaps`, `shop`, `botUsesMerchant`, `botMerchant`, `botFeedsRift`, `newRiftTally`, `feedRift`, `manage`, `FARM_SECONDS`, `goBackFor`, `wayBack`, `autoplay`, `BOT_PERKS`, `autofinal`, `autohunt`
  - Types: `RiftTally`, `BotResult`, `HuntEvent`, `HuntResult`, `FinalResult`
- **character.ts** (123 lines): The climber: who is playing, and the XP and points of a level.
  - Exports: `hero`, `charOf`, `xpEarned`, `moonRisen`, `levelCap`, `levelProblem`, `levelsReady`, `deedsOf`, `pointsOwned`, `unspentPoints`, `boonCurve`, `boonAt`, `boonOf`, `newCharacter`, `newRift`, `riftSeed`
- **chest.ts** (165 lines): The treasure room's chest (docs/specs/chests.md): what one holds, rolled on its loot table (`CHEST_TABLE`) as a monster's drops are: gold, a handful of its tower's commons, the material only its tower's chests hold, sometimes a stone of power under the Blood Moon, and now and then a bonus.
  - Exports: `chestCommons`, `chestGoldAt`, `bonusesFor`, `giveBonus`, `openChest`, `bonusesAway`, `chestWords`
- **combat.ts** (1155 lines): Combat: the climber's hits and the enemies', what a kill brings, poison, burns, stuns and chills, Last Stand, and the tower rules that change a fight (stacking venom, the sea's mending, echoes).
  - Exports: `unholy`, `heroDeals`, `lastRites`, `sweep`, `stepPack`, `wearOff`, `addBurn`, `seaMends`, `tickEnemy`, `stunFor`, `openWound`, `chill`, `lastStand`, `sealCloses`, `echoBlow`, `enemyHits`, `tickPact`, `tickBleed`, `tickPoison`, `echoLater`, `moveOf`, `withdrawn`, `paceOf`, `moonOnClimber`
- **data.ts** (52 lines): The game's content and tuning numbers, one module a kind under `data/` from here so the rest of the game imports them from one place. Also gathers every module's single-number dials into `SCALAR_DIALS` for the tuning suite.
  - Exports: `SCALAR_DIALS`, `retuned`, `tuningChanges`
  - Types: `ScalarDial`
- **forecast.ts** (368 lines): Forecasts: plays the next climb ahead of time on a plain-data copy of the save (`simulate`), tallies where the climbs end and sums them up. Runs in a web worker.
  - Exports: `FORECAST_BATCH`, `FORECAST_CLIMBS`, `coverKey`, `buildKey`, `placeAt`, `simulate`, `merge`, `summarize`, `forecast`, `compareOver`, `changed`, `differs`
  - Types: `Tally`, `ClimbFigures`, `Forecast`, `SimulateOptions`, `Change`, `Compared`
- **gear.ts** (804 lines): Gear: what the three pieces give at their ranks and tiers, their looks, what ranks and tiers cost, what monsters drop, and buying.
  - Exports: `noEffects`, `bandRanks`, `bandTop`, `bandStart`, `maxRank`, `bandOwned`, `bandOf`, `pastBand`, `stretchOf`, `scaleAt`, `lineOf`, `tierOf`, `tierMult`, `rankCap`, `pieceCap`, `tierCost`, `tierChest`, `tierCostWords`, `tierPayable`, `lineAt`, `tiersOf`, `looksOf`, `tierLook`, `moonTierOf`, `moonTiers`, `lookOf`, `wornOf`, `lookName`, `gearTotals`, `isCapstone`, `rankCost`, `bandCost`, `gearNeeds`, `openRanksGold`, `goldNeeds`, `bandsOpen`, `matFor`, `canPay`, `payMats`, `rankAfter`, `nextRank`, `rankProblem`, `buyRank`, `tierProblem`, `tierWaitsOn`, `rareWaitsOn`, `bossWaits`, `tierUp`, `spendable`, `matInfo`, `isPrize`, `prizes`, `rareEvery`, `rareDraws`, `dropsOf`, `towerGives`, `droppersOf`, `dropWeight`, `dropMaterials`
  - Types: `GearTotals`
- **merchant.ts** (301 lines): The merchant (docs/specs/merchant.md; the owner's design, 2026-12-19): the one owner of his rules.
  - Exports: `merchantOpen`, `dealtTowers`, `usualPrice`, `lotOf`, `niceGold`, `glutOf`, `vsUsual`, `offerSides`, `tradeProblem`, `trade`, `sendAway`, `tickMerchant`
- **moves.ts** (405 lines): The timed skills in a fight: what each does when its cooldown runs out and its echo in the Needle (`SKILL_MOVES`, one entry a skill), the moves that come a moment after another (`LATE_MOVES`), and the loops that fire and echo them every tick.
  - Exports: `fireSkills`, `landEchoes`
- **optimize.ts** (1095 lines): Meditation's search: generators that ask for forecast climbs of stat-point splits and settle on the split that best meets the goal (the deepest, or the most experience a minute), saying why each try is made (`Why`). It plays no climb itself.
  - Exports: `inDepth`, `searchIds`, `goalFigure`, `goalScore`, `MEDITATION_SCALE`, `tryKey`, `everySplit`, `quarterSplits`, `Trials`, `searchPoints`, `rowOrder`, `SMALL`, `SURE`, `gainOver`, `incomeOf`, `searchUpgrades`, `rowsSoFar`, `meditateNow`, `playNow`, `searchBudget`, `meditationTowers`, `farmClimbs`, `meditationProblem`, `PATH_STEPS`, `TREE_WIDTH`, `PATH_HORIZON`, `TREE_SPAN`, `boughtKey`, `emptyTree`, `finishTree`, `searchTree`, `stepsOf`, `pathDone`
  - Types: `Points`, `Goal`, `Why`, `Want`, `SearchStep`, `SearchResult`, `SearchOptions`, `UpgradeRow`, `PlanResult`, `PlanOptions`, `Named`, `TreeNode`, `TreeBranch`, `TreeResult`, `ListPlan`, `TreeOptions`, `PathProgress`
- **pentagram.ts** (1617 lines): The Pentagram (docs/specs/blood-moon.md, B16): the board the Blood Moon gives, the stones of power set in it, how their shards settle to light its lines, what the stones give, and what is done with dust.
  - Exports: `PLACE_LINES`, `fits`, `newPenta`, `fullPenta`, `givePenta`, `repairPenta`, `stoneById`, `placeOf`, `pouchOf`, `settle`, `litCount`, `burnAt`, `stoneValue`, `stoneText`, `calling`, `answered`, `demonOf`, `pactOf`, `pactFigure`, `pactText`, `pactRange`, `pactNews`, `seePacts`, `bindCost`, `bindProblem`, `bind`, `rerollCost`, `rerollProblem`, `reroll`, `isUpgradeRoll`, `upgradeChance`, `autoRerollProblem`, `autoReroll`, `offerOf`, `keepRoll`, `dropRoll`, `pactChoices`, `imaginePact`, `pactVisionProblem`, `keepPactVision`, `pactVisionOf`, `PACT_SURE`, `pactAlike`, `NO_PACT`, `pactPowers`, `leastStat`, `gainSoul`, `tideAfter`, `NO_STONES`, `stonePowers`, `bleedSeconds`, `stoneTierOf`, `stoneTierOdds`, `rollStoneTier`, `grindOf`, `dropStone`, `findStone`, `stonesAway`, `setProblem`, `setStone`, `takeOut`, `setJunk`, `grindJunk`, `undoGrind`, `recutCost`, `graftCost`, `transmuteCost`, `recutProblem`, `carveProblem`, `carve`, `recut`, `graftProblem`, `graft`, `transmuteProblem`, `transmute`, `shardLines`, `recutOdds`, `litAfterSet`, `afterSet`, `bestPlaceFor`, `isStepUp`, `spareStones`, `isSpare`, `setAuto`, `lightsAt`, `lineFixes`, `stepUps`, `emptyFills`, `surelyBetter`, `setFills`, `stepUpCost`, `graftStepUps`, `junkSpare`, `putWay`, `put`, `putBetter`, `grindStones`, `boardWorth`, `arrange`, `arranging`, `visionCost`, `visionProblem`, `seekVision`, `keepVision`, `visionOf`, `takeVision`, `dropVision`, `botPenta`
  - Types: `Settled`, `PactPowers`, `StonePowers`, `LineFixes`
- **perks.ts** (326 lines): The Hunt (docs/specs/perks.md): when a monster comes up tainted, what a perk's rank costs in trophies and gold, whether it can be bought, and what the perks held do in a fight with the tainted (`perkVs`).
  - Exports: `taintChance`, `rollTaint`, `perkRank`, `perkOpen`, `perkPrice`, `trophyHome`, `trophySource`, `perkPath`, `perkTrophyWords`, `perkProblem`, `buyPerk`, `perkGoldLeft`, `perkTrophiesLeft`, `perksReady`, `huntOpen`, `huntDone`, `huntShown`, `hasKeystone`, `NO_EDGE`, `perkVs`, `perkQuick`, `huntText`, `perkText`
  - Types: `PerkPrice`, `PerkEdge`
- **plan.ts** (150 lines): The farming plan (docs/specs/plan.md; the owner's ask, 2026-12-20): a short list of steps, "farm this many of that, then this many of the other", that the climber works through by itself.
  - Exports: `planOf`, `planSlots`, `slotPrice`, `unlockProblem`, `unlockStep`, `planTargets`, `addStepProblem`, `addStep`, `removeStep`, `moveStep`, `setStepCount`, `setPlanOn`, `planStep`, `heldOf`, `planTower`, `countPlan`
- **progression.ts** (1294 lines): Progression checks for `npm run balance` and the progression tests: the bot's journeys through every tower, the point-split, skill-point and power sweeps, the `RULES` they are judged by and the report.
  - Exports: `TOWER_BUDGET_HOURS`, `TOP_SPEED`, `journeySeed`, `RULES`, `checkpointFloors`, `playJourney`, `journeyFrom`, `splitName`, `quarterSplits`, `dumpSplits`, `splitPoints`, `nearestSplit`, `sweepSplits`, `skillCandidates`, `sweepSkills`, `swapGain`, `bestSwap`, `sweepPower`, `powerShares`, `BOON_GOAL`, `sweepBoons`, `quantile`, `summarizeLegs`, `progressionChecks`, `progressionReport`, `powerJobs`, `reportData`, `compareReports`, `overrideBotBoons`, `CLASS_IDS`
  - Types: `FloorMark`, `TowerLeg`, `Checkpoint`, `Journey`, `Split`, `SplitResult`, `Sweep`, `SkillResult`, `SkillSwap`, `SkillSweep`, `PowerSweep`, `BoonResult`, `BoonSweep`, `FloorSummary`, `LegSummary`, `Finding`, `Extras`, `ReportData`
- **random.ts** (32 lines): The simulation's luck: every random number comes from `rand(g)`, which steps `save.seed`, so a climb plays the same for the same seed.
  - Exports: `rand`, `randOf`, `spread`, `pick`
- **rift.ts** (304 lines): The rift (docs/specs/time-magic.md): it craves what the climber's gear has no more use for (materials, and gold beyond what ranks and training take), each craving fed fills its gauge and then rests a while, and a full gauge readies a warp, game time at 4x (or longer at 2x) that the player starts when they choose. 1x is free.
  - Exports: `GOLD`, `TROPHY`, `trophyOf`, `cravingName`, `SPEEDS`, `WARP_SPEED`, `riftMats`, `riftNeeds`, `huntGold`, `heldOf`, `spareOf`, `gaugeWorth`, `newCraving`, `topUpCravings`, `riftSated`, `cravingProblem`, `feedCraving`, `fillGauge`, `restRift`, `warpProblem`, `activateWarp`, `speedProblem`, `warpShare`, `spendWarp`, `warpRealSeconds`, `settleSpeed`
- **run.ts** (965 lines): A climb's state and its rooms: standing at a tower's gate and setting off, the enemies each room holds, walking and climbing from room to room, and how a climb ends. Also the run's log, effects and moves, which the room view reads.
  - Exports: `pushLog`, `pushFx`, `ACT_LIFE`, `pushAct`, `currentRoom`, `climbing`, `atGate`, `currentTower`, `ruleHere`, `statsAt`, `ruleOf`, `isAttempt`, `firstBossFight`, `finalOpen`, `summitNow`, `bloodMoon`, `hitHere`, `towerOpen`, `floorsBeaten`, `totalRooms`, `runDepth`, `towerPay`, `payAt`, `summon`, `stepUp`, `enterTower`, `huntProblem`, `hunting`, `setHunt`, `attemptFinal`, `noteReached`, `beginClimb`, `seeClear`, `touchGate`, `setOnward`, `onwardTower`, `climbedBefore`, `idleAtGate`, `retreat`, `endClimb`, `underwayOf`, `resumeClimb`, `floorReward`, `finishRun`, `setPhase`, `enterRoom`, `roomCleared`, `wardMore`, `pageWard`, `wardTop`, `gainXp`, `healHero`
- **save.ts** (586 lines): Saves: a new one, reading a stored one (putting right what a broken one holds), and the climb history kept in it.
  - Exports: `SAVE_VERSION`, `CHEST_SINCE`, `SMALL_XP_SINCE`, `SMALL_GOLD_SINCE`, `GOLD_SHRINK`, `GOLD_SHRINK_HUNT`, `goldShrink`, `OWN_SINCE`, `RIFT_SINCE`, `EMPTY_BOARD_SINCE`, `SPARE_SINCE`, `LONG_BANDS_SINCE`, `longBandRank`, `OLDEST_SAVE`, `newSave`, `clearedBy`, `noteCleared`, `isFound`, `migrateSave`, `isRetired`, `newGame`, `CLIMBS_KEPT`, `recordClimb`, `climbsOf`
- **shown.ts** (59 lines): How the parts of a climber's numbers are shown. Health, damage and armor are small in the fights themselves (the fights' scales, `REAL_FIGHTS`, `REAL_DAMAGE` and `REAL_ARMOR` in data/classes.ts), so what a fight counts is shown as it is.
  - Exports: `shownOf`, `shownAmount`, `shownLine`, `shownPart`, `shownPower`
  - Types: `Shown`
- **sim.ts** (260 lines): The simulation's tick (`step`) and its public face.
  - Exports: `step`, `awayWindow`, `earningSeconds`, `rateAfter`, `earnRate`, `rand`, `currentRoom`, `climbing`, `atGate`, `currentTower`, `ruleHere`, `statsAt`, `hitHere`, `towerOpen`, `floorsBeaten`, `totalRooms`, `runDepth`, `enterTower`, `beginClimb`, `touchGate`, `idleAtGate`, `seeClear`, `retreat`, `endClimb`, `underwayOf`, `resumeClimb`, `noteReached`, `towerPay`, `payAt`, `floorReward`, `ruleOf`, `attemptFinal`, `finalOpen`, `summitNow`, `bloodMoon`, `isAttempt`, `firstBossFight`, `huntProblem`, `hunting`, `setHunt`, `setOnward`, `onwardTower`, `wardTop`, `seaMends`, `addStep`, `addStepProblem`, `countPlan`, `heldOf`, `moveStep`, `planOf`, `planSlots`, `planStep`, `planTargets`, `planTower`, `removeStep`, `setPlanOn`, `setStepCount`, `slotPrice`, `unlockProblem`, `unlockStep`, `levelUp`, `chooseClass`, `classProblem`, `classesShown`, `findClass`, `newClassWaiting`, `seeClasses`, `allocate`, `train`, `rankUp`, `learn`, `buildProblem`, `applyBuild`
- **skills.ts** (304 lines): Skills: the numbers every skill works with, a climber's ranks in its five skills, the alterations it has learned, and the skill points training gives. Buying any of them is in `sim.ts`.
  - Exports: `skillNumbers`, `rankOf`, `ranked`, `wardGrowth`, `uses`, `unhandled`, `tidySkills`, `skillPointsSpent`, `skillPoints`, `skillPointsInAll`, `trainProblem`, `skillRankProblem`, `learnProblem`
  - Types: `RankedNumber`
- **stats.ts** (469 lines): The climber's stats, with the gear and the tower's rule, and what they make of each skill (timings and the descriptions the UI shows).
  - Exports: `weighedStats`, `heroStats`, `moonMeasureOf`, `pastCap`, `upgradesReady`, `pieceUpgradesReady`, `cleaveEvery`, `skillEvery`, `skillCooldown`, `rankGain`, `skillText`, `packReach`
- **tuning.ts** (176 lines): The tuning suite's dials: every tuning number in the game by a dotted id, with its default, and `applyTuning` to lay a tuning set (plain JSON) over the defaults for an experiment.
  - Exports: `DIALS`, `matchDials`, `resetTuning`, `applyTuning`
  - Types: `Dial`, `TuningValue`, `Tuning`
- **types.ts** (831 lines): The simulation's shared types: stats, gear, the climber, the save, the run (enemies, moves, effects, the log) and the game.
  - Exports: `STAT_IDS`, `BOON_IDS`, `POINT_IDS`, `BONUS_STATS`, `PIECES`, `OFFER_KINDS`
  - Types: `ClassId`, `StatId`, `BoonId`, `PointId`, `BonusStat`, `Piece`, `RoomType`, `Phase`, `Outcome`, `Effects`, `EffectId`, `GearStats`, `PlanStep`, `Plan`, `Character`, `Deeds`, `TradeSide`, `OfferKind`, `MerchantOffer`, `Merchant`, `Alchemy`, `ChestLoot`, `Stone`, `Penta`, `PactChoice`, `PactWeighed`, `PactVision`, `Pact`, `Craving`, `Rift`, `Build`, `TowerProgress`, `ClimbRecord`, `Save`, `Enemy`, `Dot`, `FxKind`, `Fx`, `ActKind`, `Act`, `Echo`, `LogLine`, `LastHit`, `RunResult`, `Underway`, `Dying`, `Run`, `Game`, `HeroStats`
- **upgrades.ts** (705 lines): Upgrades as data, for meditation: what the climber could buy next (a level, a gear rank, a piece's next tier, a skill rank or an alteration, each with the training it needs, or a rank of a perk of the Hunt), what it costs, how long until it can be paid, imagining it bought on a copy of the save, and buying it for real when the player presses (`purchase`).
  - Exports: `WEIGH_ALL`, `WEIGH_HUNT`, `upgradeKey`, `weighKindOf`, `upgradesOf`, `costOf`, `holdings`, `shortOf`, `waitFor`, `outOfReach`, `waitAcross`, `outOfReachAcross`, `imagine`, `buyImagined`, `purchaseProblem`, `purchase`, `earn`, `pointsAfter`, `upgradeName`, `upgradeHome`, `boughtSince`, `leftOf`, `changedSince`
  - Types: `Upgrade`, `WeighKind`, `WeighChoices`, `MatPrice`, `Cost`, `Holdings`, `Income`

Tests:

- **alchemy.test.ts**: the recipe book; the alchemist; research and what it remembers; additions; the alchemist’s finds; the moon forms; the blood towers’ finds; the step between the sets
- **away.test.ts**: time away (docs/specs/idle.md); time the game did not play (docs/specs/idle.md)
- **balance.test.ts**: pacing
- **bloodfinal.test.ts**: the Blood Moon's final boss
- **bloodmoon.test.ts**: the Blood Moon; the Demon Hunter's holy bonus
- **boons.test.ts**: wisdom and luck
- **chest.test.ts**: a chest\; a chest\; what the chest materials buy; a save from before the chests
- **clown.test.ts**: the clown
- **fights.test.ts**: a climber's health on the fights' scale; a monster's blows on the fights' scale; a climber's hits on the fights' scale; a monster's health on the fights' scale; with the scales off
- **final.test.ts**: reaching the final boss; the five phases; forecasting an attempt; meditating on the final boss
- **forecast.test.ts**: forecast; differs; compareOver; placeAt; buildKey
- **merchant.test.ts**: the merchant
- **moonmoves.test.ts**: moon moves; the Eclipse, the act\; a class that joins later
- **moonslow.test.ts**: the Blood Moon's slower growth
- **optimize.test.ts**: point search; upgrade search; the path and the tree
- **own.test.ts**: each climber has its own progress; the account record; sharing out an old save
- **packs.test.ts**: packs
- **pentagram.test.ts**: the Pentagram
- **perks.test.ts**: the tainted; trophies; the tree; a whole tree; saves
- **plan.test.ts**: the farming plan (docs/specs/plan.md)
- **progression.test.ts**: split helpers; the checks catch what they are for; wisdom and luck checks; progression; split sweeps; skill checks; pacing and gold checks; power checks
- **retune.test.ts**: the worth of experience; a save from before experience was shrunk; a tower left behind, since rewards grow gently; the floor reward; a save from before gold was shrunk
- **rift.test.ts**: the rift; the rift in saves
- **rules.test.ts**: the first tower; stacking venom (the Twin Fangs); the sea mends (the Drowned Beacon); the Weighing (the Hanging Ziggurat); echoes (the Starless Needle); the forecast
- **save.test.ts**: a damaged save
- **shown.test.ts**: how a climber’s numbers are shown; armor on its curve (docs/specs/retune.md, T5e); the Power shown
- **sim.test.ts**: armor; the gate; moving on; a first clear; a climb the game closed on; a climb; luck; gear; drops; what the gear\; building a character; towers; poison; moves; climb history; stored saves; applying a whole build; a tower left behind
- **skilltraining.test.ts**: a class\; training; ranking a skill up; learning an alteration; a rank; a build; the alterations in a fight; the moves a climb reports; a save with broken skill numbers; the balance bot; the skill dials
- **splits.test.ts**: point splits
- **stats.test.ts**: what each stat is for; the knight's answers to tower II; capped gear lines; speed past the knee makes swings heavier, not sooner
- **tuning.test.ts**: tuning dials
- **upgrades.test.ts**: upgrades as data; where an upgrade is bought; since an answer; perks of the Hunt as upgrades; gear at a cap and past the moon's jump (playtest Blood Moon round 3)

## src/game/data/

The game's content and tuning numbers, one module a kind (classes and stats, skills, gear, enemies, tower rules, towers). They import only each other and `types.ts`; `data.ts` passes them all on, so the rest of the game imports from `./data` and never from here. Each module keeps the setters of its own single-number dials (`CLASS_DIALS` and the rest), as only it can assign them.

- **alchemy.ts** (335 lines): The alchemist's numbers (docs/specs/alchemy.md): what condensing experience and gold into knowledge costs, the potions brewed from knowledge and a first-set tower's materials, how long one lasts, how many are kept, how brewing masters a recipe, and how a warp in the past multiplies its drops.
  - Exports: `PALE_IDS`, `moonOf`, `BLOOD_IDS`, `POTIONS`, `POTION_IDS`, `MOON_IDS`, `paleOf`, `ofTheMoon`, `MOON_POTENCY`, `STEEP_SHARE`, `STEEP_TIME`, `KNOW_KILLS`, `KNOW_GOLD_KILLS`, `POTION_SECONDS`, `POTION_SHELF`, `BREW_SECONDS`, `BREW_QUEUE`, `BREW_SPEED`, `BREW_STILLS`, `CONDENSE_SECONDS`, `RESEARCH_BATCH`, `RESEARCH_SLOTS`, `RESEARCH_SECONDS`, `RESEARCH_TIERS`, `RESEARCH_PASSES`, `RESEARCH_PASSES_STEP`, `RESEARCH_TIER_POTENCY`, `KNOW_SHELF`, `REAGENT_MULT`, `MASTERY_FIRST`, `MASTERY_STEP`, `MASTERY_MAX`, `ADD_COST`, `ADD_LASTS`, `ADD_HEALTH`, `ADD_CRIT`, `ADD_HASTE`, `ADD_GOLD`, `ADD_RARE_XP`, `ADD_RARE_POWER`, `ADD_RARE_ARMOR`, `ADD_RARE_SPEED`, `ADD_RARE_SKILLS`, `ADD_BLOOD_RARE`, `FIND_RARE_HOURS`, `FIND_EPIC_HOURS`, `FIND_LEGEND_HOURS`, `FIND_SPREAD`, `FIND_BATCH`, `BOON_LASTS`, `BOON_BELLOWS`, `BOON_POTENCY`, `BOON_THRIFT`, `BOON_MOONBREW`, `BOON_SHELF`, `BOON_STEEP`, `BOON_MASTERY`, `BOON_CONDENSE`, `BOONS`, `ADDITIONS`, `ADDITION_IDS`, `JOURNAL_KEPT`, `ALCHEMY_DIALS`
  - Types: `PotionGives`, `PotionKind`, `PotionDef`, `PaleId`, `MoonId`, `BloodId`, `PotionId`, `BoonKind`, `AdditionDef`
- **away.ts** (31 lines): Time away (docs/specs/idle.md): how long a climber left alone keeps earning in full, when its earnings reach nothing, and how short an absence does not count. The rule that uses them is `away.ts` one level up.
  - Exports: `AWAY_FULL_HOURS`, `AWAY_CAP_HOURS`, `AWAY_TOWER_HOURS`, `AWAY_GRACE_MINUTES`, `AWAY_SHARE`, `AWAY_DIALS`
- **chests.ts** (83 lines): The treasure chests' numbers (docs/specs/chests.md): the loot table a room's chest is rolled on, as a monster's drops are, what its rare bonus can be, and what the alchemist's own upgrades take of the materials only chests hold (`TOWER_MATS[tower].chest`).
  - Exports: `CHEST_GOLD`, `CHEST_COMMON_KILLS`, `CHEST_ONLY`, `CHEST_ONLY_DRY`, `CHEST_STONE_KILLS`, `CHEST_BONUS`, `CHEST_JACKPOT`, `CHEST_TABLE`, `CHEST_BONUSES`, `BELLOWS_STEP`, `BELLOWS_CHEST`, `BELLOWS_GOLD`, `STILLS`, `CHEST_DIALS`
  - Types: `ChestGives`, `ChestBonus`
- **classes.ts** (619 lines): The classes and what a climber is made of: each class's base stats and growth, buying levels (`xpToNext`, `growthAt`), stat points, the four stats' jobs (fury, armor against hit size, crits, tempo) and the luck in a hit.
  - Exports: `CLASSES`, `CLASS_IDS`, `POINTS_PER_LEVEL`, `POINT_SHARE`, `pointShareOf`, `GROWTH_CURVE`, `LEVEL_CAP`, `MOON_LEVEL_CAP`, `WISDOM_MAX`, `WISDOM_KNEE`, `LUCK_MAX`, `LUCK_KNEE`, `growthAt`, `growthNext`, `ENEMY_FURY`, `FURY_GRACE`, `FURY_MAX`, `ENRAGE_AFTER`, `RAGE_BREAKS`, `furyOf`, `STAT_INFO`, `BOON_GIVES`, `HIT_SPREAD`, `ENEMY_HP_SPREAD`, `ENEMY_POWER_SPREAD`, `ENEMY_HEAVY_CHANCE`, `ENEMY_HEAVY_MULT`, `BASE_CRIT`, `MAX_CRIT`, `pointsText`, `statText`, `xpToNext`, `xpWorth`, `MOON_XP_STEP`, `XP_CURVE_BASE`, `XP_CURVE_POWER`, `XP_EASE_LEVELS`, `FIRST_LEVEL_XP`, `HIT_SIZE`, `USUAL_HIT`, `blockShare`, `CRIT_MULT`, `CRIT_OVER`, `TEMPO_POWER`, `SWING_KNEE`, `SWING_CURVE`, `SWING_HEAD`, `swingOf`, `swingHead`, `REAL_FIGHTS`, `REAL_HEALTH`, `realHealth`, `REAL_DAMAGE`, `REAL_POWER`, `realPower`, `dmgScaleOf`, `MOON_SLOW`, `MOON_SLOW_OF`, `MOON_FROM`, `critWorth`, `moonMeasure`, `moonSlowOf`, `REAL_ARMOR`, `ARMOR_CURVE`, `ARMOR_DIV`, `weightOf`, `realArmor`, `HASTE_CAP`, `HASTE_OVER`, `STAT_CURVE`, `CLASS_DIALS`
  - Types: `ClassDef`
- **dials.ts** (39 lines): What the tuning suite needs from every data module: the shape of a single-number dial (`ScalarDial`), the order its families are listed in, and the count of tuning changes that caches key on (`tuningChanges`).
  - Exports: `inFamilyOrder`, `tuningChanges`, `retuned`
  - Types: `ScalarDial`
- **enemies.ts** (242 lines): The monsters and how they grow with depth: every `EnemyDef`, the base health, power, XP and gold of a depth (`depthSteps`, `enemySteps`, `rewardSteps`), elites, the size of their hits and what a kill pays.
  - Exports: `pluralName`, `an`, `ENEMIES`, `VENOM_SHARE`, `VENOM_TIME`, `FLOOR_HP_BASE`, `FLOOR_HP_GROWTH`, `FLOOR_POWER_BASE`, `FLOOR_POWER_GROWTH`, `FLOOR_XP_BASE`, `FLOOR_XP_GROWTH`, `FLOOR_GOLD_BASE`, `FLOOR_GOLD_GROWTH`, `FLOOR_REWARD_STEP`, `DEPTH_KNEE`, `DEPTH_SOFTEN`, `TOP_EASE_FLOORS`, `TOP_EASE`, `LATE_KNEE`, `HIT_GROWTH`, `hitSize`, `LATE_SOFTEN`, `REWARD_SOFTEN`, `depthSteps`, `enemySteps`, `ELITE_HP`, `ELITE_HP_FADE_FROM`, `ELITE_HP_FADE`, `ELITE_HP_MIN`, `ELITE_POWER`, `ELITE_HP_LATE`, `eliteHp`, `rewardSteps`, `ELITE_XP`, `ELITE_GOLD`, `BOSS_GOLD`, `GOLD_ROLL_MIN`, `GOLD_ROLL_SPAN`, `ENEMY_DIALS`
  - Types: `EnemyDef`, `EnemyType`, `BossType`
- **final.ts** (161 lines): The final boss (docs/specs/final-boss.md): the thing beneath the towers, fought on the Needle's summit in five phases, each turning one tower's power on the climber. Its numbers; the fight is in `combat.ts`.
  - Exports: `FINAL_BOSS`, `FINAL_WEARS`, `BLOOD_FINAL_BOSS`, `BLOOD_FINAL_WEARS`, `BLOOD_FINAL_DEPTH`, `finalOf`, `FINAL_BLOW`, `BLOOD_FINAL_BLOW`, `FINAL_LIFE`, `BLOOD_FINAL_LIFE`, `FINAL_DEPTH`, `FINAL_ENRAGE`, `FINAL_TIMEOUT`, `FINAL_FURY`, `FINAL_PRESS`, `TOLL_SLOW`, `TOLL_POWER`, `TOLL_STUN`, `TOLL_SHOCK`, `FINAL_VENOM`, `FINAL_STACKS`, `FINAL_MEND`, `FINAL_WEIGH`, `FINAL_ECHO`, `FINAL_PHASES`, `FINAL_DIALS`
  - Types: `FinalPhase`
- **gear.ts** (441 lines): The gear tables: each class's pieces and seven lines, the bands of ranks and their sizes, gold and materials per tower, what each monster drops and how often, and the tiers a piece is raised through.
  - Exports: `MOON_TIERS`, `TIER_NAME`, `TIER_SCALE`, `TIER_SCALE_SOFT`, `BAND_GROWTH_MIN_SOFT`, `TOWER_MATS`, `TWINS`, `RARITIES`, `RARITY_NAME`, `KIND_RARITY`, `rarityOf`, `FINDS`, `FIND_IDS`, `MAT_NAME`, `DROPS`, `GEAR_LINES`, `BAND_RANKS`, `BAND_RISE`, `ASCEND_BAND`, `BAND_SHARE`, `BAND_SHARE_LATER`, `FIRST_RANKS`, `BAND_SIZE_SOFT`, `BAND_GROWTH_MIN`, `BAND_SIZE`, `BAND_GOLD`, `MAT_YIELD`, `TWIN_YIELD`, `ASCEND_RANKS`, `ASCEND_STEP`, `CAP_RARES`, `TIER_BOSS`, `TIER_CHEST`, `TIER_BONUS`, `DROP_COMMON`, `RARE_EVERY`, `ELITE_COMMONS`, `ELITE_RARE`, `DROP_BOTTOM`, `DROP_TOP`, `MEND_KILL`, `GEAR_DIALS`
  - Types: `PieceDef`, `MatRole`, `MatKind`, `Rarity`, `FindDef`, `LineDef`
- **merchant.ts** (58 lines): The merchant's numbers (docs/specs/merchant.md): what a material is usually worth, how far his prices swing and move as you trade, the gap between what he pays and asks, how many offers a visit brings and how long he is away.
  - Exports: `MERCHANT_OFFERS`, `MERCHANT_AWAY_MINUTES`, `MERCHANT_PAYS`, `MERCHANT_ASKS`, `MERCHANT_CLEAR`, `MERCHANT_SWAP`, `MOOD_LOW`, `MOOD_HIGH`, `SELL_STEP`, `BUY_STEP`, `MARKET_MEMORY_HOURS`, `WORTH_RARE`, `WORTH_BOSS`, `WORTH_CHEST`, `WORTH_BEHIND`, `LOT_COMMON`, `LOT_CHEST`, `MERCHANT_DIALS`
- **moon.ts** (156 lines): What the Blood Moon does to its monsters beyond their numbers (docs/specs/blood-moon.md): from a floor up, a hall's monster may come in a pack of two or three that fight at once, and every monster has learned a moon move (`MOON_MOVES`).
  - Exports: `MOON_MOVES`, `MOON_NAMES`, `GORE_DROPLET`, `monsterName`, `ECLIPSE`, `PACK_FROM`, `PACK_TRIO_FROM`, `PACK_PAIR`, `PACK_PAIR_LATE`, `PACK_TRIO_LATE`, `PACK_HP_PAIR`, `PACK_HP_TRIO`, `PACK_ATTENDANT`, `PACK_PAY`, `MOON_DIALS`
  - Types: `MoonWhen`, `MoonMove`
- **pacts.ts** (93 lines): The demons' pacts (docs/specs/blood-moon.md, B20; the owner's design page "The Blood Moon"): the five demons that answer a burning Pentagram, one for each tier of stone, the three pacts each offers with the ranges their figures are rolled in, and what soul power is and buys.
  - Exports: `DEMONS`, `PACTS`, `SOUL_PER_TIER`, `SOUL_BOSS`, `PACT_REROLL`, `AUTO_REROLLS`, `PACT_BIND`, `VISION_SOUL`, `TIDE_MAX`, `PACT_DIALS`
  - Types: `PactId`, `PactDef`, `DemonDef`
- **pentagram.ts** (135 lines): The Pentagram's numbers (docs/specs/blood-moon.md, B16; the owner's design page "The Blood Moon"): its ten places and twenty lines, the stones of power that are set in it and what each gives, and what dust buys.
  - Exports: `BIG_STONES`, `SMALL_STONES`, `STONES`, `PLACES`, `LINES`, `COLOURS`, `PRISM`, `STONE_TIERS`, `STONE_TIER_POWER`, `STONE_BASE`, `STONE_LINE`, `PRISM_CHANCE`, `STONE_DROP`, `STONE_ELITE`, `STONE_BOSS`, `STONE_TIER_UP`, `STONE_TIER_DOWN`, `STONE_BIG`, `POUCH_CAP`, `GRIND_DUST`, `RECUT_COST`, `GRAFT_COST`, `TRANSMUTE_COST`, `BLEED_SECONDS`, `PENTA_DIALS`
  - Types: `BigStone`, `SmallStone`, `StoneKind`, `StoneDef`
- **perks.ts** (133 lines): The Hunt (docs/specs/perks.md): the tainted monsters' chances and strength, the trophy each kind drops (`TROPHIES`), the tree of perks bought with them (`PERKS`) and what a rank costs.
  - Exports: `TAINT_CHANCE`, `TAINT_GROWTH`, `TAINT_BOSS`, `TAINT_DEPTH`, `TAINT_EVERY`, `PERK_COUNT`, `PERK_GROWTH`, `PERK_GOLD`, `PERK_SEALS`, `PERK_KEY_COUNT`, `PERK_KEY_RISE`, `TROPHIES`, `TROPHY_WEIGHT`, `PERKS`, `PERK_IDS`, `PERK_BRANCHES`, `PERK_DIALS`
  - Types: `PerkBranch`, `PerkKind`, `PerkDef`, `PerkId`
- **plan.ts** (28 lines): The farming plan's numbers (docs/specs/plan.md): how many steps come free, how many there can be, and what a further step costs in experience. The rules that use them are in `plan.ts` one level up.
  - Exports: `PLAN_GOLD`, `PLAN_XP`, `PLAN_FREE_STEPS`, `PLAN_MAX_STEPS`, `PLAN_STEP_PRICE`, `PLAN_STEP_GROWTH`, `PLAN_DIALS`
- **rift.ts** (70 lines): The rift's numbers (docs/specs/time-magic.md): what it craves and how much, how far a craving fills its gauge, how long it rests after, and how long a warp lasts. The rules that use them are in `rift.ts` one level up.
  - Exports: `CRAVINGS`, `WARP_BAND_FILL`, `WARP_WORTH`, `WARP_FILL`, `WARP_FILL_TOP`, `WARP_LEAN`, `WARP_REST`, `WARP_GOLD`, `WARP_MAX`, `WARP_GAIN`, `WARP_START`, `RIFT_DIALS`
- **rules.ts** (93 lines): The tower rules, one per tower after the first (`TOWER_RULES`), and their numbers: venom stacks, the sea's mending, the Weighing and the echoes. What they do is in `combat.ts` and `stats.ts` (`docs/tower-mechanics.md`).
  - Exports: `TOWER_RULES`, `ruleText`, `ruleLead`, `VENOM_STACKS`, `MEND_RATE`, `SEAR_TIME`, `WEIGH`, `STUN_GUARD`, `ECHO_SHARE`, `ECHO_DELAY`, `WEIGH_GEAR`, `RULE_DIALS`
  - Types: `TowerRule`
- **skills.ts** (198 lines): The skills: every `SkillDef` (each class's five and their alterations), the id types keyed tables use, and what ranks and training cost. What a skill does in numbers is `skillNumbers` in `skills.ts` one level up.
  - Exports: `SKILLS`, `CLASS_SKILLS`, `alterationsOf`, `classSkills`, `classMoves`, `SKILL_MAX_RANK`, `TRAIN_XP_BASE`, `TRAIN_XP_POWER`, `TRAIN_GOLD_SHARE`, `TRAIN_EASE`, `trainCost`, `SKILL_DIALS`
  - Types: `SkillDef`, `SkillId`, `CooldownSkillId`, `NthSkillId`, `AlteredMoveId`, `ShownPassiveId`
- **towers.ts** (719 lines): The towers as data, the first set and the Blood Moon's (floors, rooms in walking order, scenery, enemy pools, boss, theme, rule), how a floor maps to a depth, the per-tower multipliers on enemies, the climb's phase timings and its end-of-climb gold.
  - Exports: `CROOKED_SPIRE`, `TWIN_FANGS`, `DROWNED_BEACON`, `HANGING_ZIGGURAT`, `STARLESS_NEEDLE`, `SUMMIT`, `BLOOD_SUMMIT`, `SUMMITS`, `LAST_SUMMIT`, `isSummit`, `TOWER_SETS`, `SET_ONE_ORDER`, `SET_TWO_ORDER`, `TOWERS`, `TOWER_ORDER`, `STAGES`, `canResumeRoom`, `setOf`, `towerTier`, `floorDepth`, `floorEnemyPool`, `floorExtent`, `floorColumns`, `floorRuns`, `T_GATE`, `T_INTRO`, `T_WALK`, `T_CLIMB`, `T_LOOT`, `T_NEXT_ENEMY`, `T_DEAD`, `T_VICTORY`, `ROOM_HEAL`, `climbReward`, `ROOM_THREE_CHANCE`, `TOWER_TUNE`, `blowAt`, `lifeAt`, `BEHIND_PAY`, `BEHIND_XP_STEP`, `BEHIND_GOLD_STEP`, `TOWER_DIALS`
  - Types: `RoomDef`, `SceneryDef`, `FloorDef`, `TowerTheme`, `TowerDef`, `TowerSetDef`, `TowerTune`

## src/dials/

The dials page (`dials.html`, or `?dials` on the game's address): every tuning dial with what it is for, and the figures they make. Not part of the game.

- **DialsPage.tsx** (316 lines): The dials page (`dials.html`, or `?dials` on the game's address): every tuning dial with its value and what it is for, and the figures they make.
  - Exports: `SECTIONS`, `shownFigures`, `DialsPage`
- **dials.css** (53 lines): every style in the game. Sections, in order:
- **figures.ts** (209 lines): The figures the dials make, for the dials page: what each level and each training costs, how strong an ordinary enemy is on every floor of every tower and what it pays, what a gear rank is worth and costs, every rank of the Hunt's perks with its price, and the final boss's phases.
  - Exports: `figures`
  - Types: `Figure`
- **main.tsx** (7 lines): Entry point of the dials page (`dials.html`): every tuning dial and the figures they make, apart from the game and its save.
- **sheet.ts** (275 lines): The dials page's content, worked out from the tuning dials (`DIALS` in game/tuning.ts): the dials sorted into sections and laid out as tables or lists, what each one is for from the comment above it in the source, and the figures the dials make (level prices, each floor's enemies, gear ranks).
  - Exports: `num`, `sections`, `isSecret`, `notesFrom`, `dataNotes`, `skillNotes`
  - Types: `Cell`, `Row`, `Layout`, `Section`
- **sources.ts** (10 lines): The source text the dials page reads what each number is for from: every data module (`src/game/data/`) for the single-number dials, and `skills.ts` for the skill numbers.
  - Exports: `DATA_SRC`, `SKILLS_SRC`

Tests:

- **sheet.test.ts**: the dials page; a secret class on the dials page

## src/assets/refinement/

Runtime WebP wall materials for Enhanced graphics. The native pixel characters and scenery pieces remain separate.


## src/render/

The canvas renderer: keyframe clips, rigs, effects and the frame loop. No Preact here.

- **anim.ts** (279 lines): Keyframe animation as data, for figures drawn on a canvas.
  - Exports: `clip`, `still`, `NONE`, `REST`, `ease`, `progress`, `poseAt`, `play`, `playAll`
  - Types: `Ease`, `Key`, `Pivot`, `Clip`, `ClipOptions`, `Pose`
- **bitmaps.ts** (437 lines): Sprites as images for the canvas: text art painted once per sharpness and tone (frost, gray, venom, elite outline, glows) and cached.
  - Exports: `PAD`, `chilled`, `toned`, `clearBitmapCache`, `artBox`, `baked`, `bakedRegion`, `bitmap`, `trimmed`, `edgeBitmap`, `glowBitmap`, `gridOf`, `cellFor`
  - Types: `Bitmap`, `Tone`, `ArtBox`, `BakedRegion`
- **effects.ts** (1120 lines): Every effect on the room's canvas: each skill's move (`moveFx`), what a first-tower enemy's attack does to the climber (`foeFx`), auras, status, elite embers, motes and floating numbers.
  - Exports: `PIE_LANDS`, `moveFx`, `foeFx`, `bulwarkAura`, `cushionProp`, `wideFx`, `wipeFx`, `fallFx`, `wardAura`, `foeStatusFx`, `eliteEmbers`, `eliteRoar`, `motes`, `chestFx`, `chestGold`, `chestLoot`, `FLOAT_POP`, `floatFx`, `FLOAT_PEAK`, `floatWidth`, `floatSize`, `floatReach`, `floatRise`
  - Types: `MoveFxParams`, `FoeStatus`, `FoeFxParams`
- **faceoff.ts** (702 lines): The face-off before an attempt on the final boss (docs/specs/final-boss.md, F6 to F10, level B): the Needle's summit under the pale moon, the climber walking in as it looks now, the glass cracking, the Unsealed rising, and the split frame with both close up (one over the other on a phone held upright); on the Blood Summit the Reborn's own version: the red moon sends its light down into the ring of shards and the thing rises inside it; and the scene after a first win on the same summit (F22): the thing's power pours into the moon, the moon turns red and the pulse throws the climber off, and the scene follows the fall down the Needle's flank into black (the owner's design page); and the act's ending, after the Blood Needle's first clear (blood-moon.md, B22): the red drains from the moon.
  - Exports: `FACE_W`, `FACE_H`, `FACE_BEATS`, `beatAt`, `paintFaceoff`, `MOON_END`, `paintMoonrise`, `WANE_END`, `paintMoonwane`
  - Types: `FaceBeat`, `FaceCanvasState`, `FaceCast`
- **figure.ts** (818 lines): Enemies drawn on a canvas from loose parts: the `FoeRig` shape (the layers the CSS enemies had), playing a rig's clips and drawing it.
  - Exports: `since`, `run`, `newLook`, `apply`, `drawPart`, `drawEdge`, `edgeBase`, `drawBits`, `EDGE_OFFSETS`, `wholePose`, `SLIP_LANDS`, `lying`, `attackLeftmost`, `attackShift`, `drawFoe`
  - Types: `Slot`, `RigPart`, `Bits`, `FoeRig`, `FoeLook`, `Tint`, `EdgeBase`, `Lying`, `Pivot`
- **flags.ts** (61 lines): Switches for measuring what the game costs to draw, read once from the page's address.
  - Exports: `CROWD`, `HIDE_PARTS`, `HIDDEN`, `hideParts`
- **foes.ts** (575 lines): The enemy rigs (`FOE_RIGS`): how each enemy's parts move when idle, winding up, attacking, flinching, arriving and dying. Later towers' rigs come from render/towers/.
  - Exports: `FOE_RIGS`
- **fx.ts** (354 lines): Effects as small trees of boxes, written the way the CSS effects were: the node shape (`FxNode`) and drawing a tree on a canvas.
  - Exports: `forgetText`, `drawFx`, `lifeOf`, `startFx`, `playFx`
  - Types: `Grad`, `Paint`, `FxNode`, `FxRun`
- **fxKit.ts** (60 lines): Building blocks for writing effects (effects.ts and the later towers' enemy attacks in render/towers/).
  - Exports: `fx`, `loop`, `bit`, `at`, `streak`, `clear`, `POW`, `IMPACT`, `GOO_BURST`, `HERO_X`, `HERO_Y`, `wholeRoom`
  - Types: `Keys`, `FoeFxParams`
- **hero.ts** (1181 lines): The climbers' rigs (`HERO_RIGS`): stance loops, a clip for every move, walking and falling, and drawing a climber.
  - Exports: `HERO_BOX`, `HERO_RIGS`, `newHeroLook`, `heroPlace`, `drawHero`
  - Types: `Stance`, `Move`, `HeroPart`, `HeroProp`, `HeroRig`, `HeroLook`
- **images.ts** (20 lines): Painted images (PNG sheets) for the small pixel canvases: loaded once by address and handed out when ready.
  - Exports: `img`
- **kept.ts** (17 lines): What is painted once and kept (sprites, letters, the Pentagram's stones), when the browser loses its graphics: a driver reset or a graphics process started again hands every canvas back blank.
  - Exports: `whenGraphicsLost`, `graphicsBack`
- **looks.ts** (160 lines): How each enemy stands in the room (`FOE_LOOKS`), where its face is (`FOE_FACES`) and what each move does to it (`MOVE_LOOKS`), as records read by the canvas, the room and the stylesheet.
  - Exports: `SLIP`, `FOE_LOOKS`, `foeLook`, `FOE_FACES`, `foeFace`, `MOVE_LOOKS`
  - Types: `FoeLook`, `FoeFace`, `MoveLook`
- **loop.ts** (56 lines): One animation-frame loop for everything drawn on canvases. Canvas figures are not redrawn by Preact: a component registers a painter while it is on the page, and the loop calls every painter once a frame.
  - Exports: `addPainter`, `reducedMotion`
- **meditation.ts** (276 lines): The meditation scene: pixel art from src/ui/meditation/ painted every frame on one small canvas, the climbers breathing and their ghosts acting out climbs.
  - Exports: `ART_W`, `ART_H`, `HEAD`, `preloadMeditation`, `paintMeditation`
- **moonFx.ts** (230 lines): What the Blood Moon's monsters' moves look like (blood-moon.md, B8): the effect each moon move plays when it is made (`moonMoveFx`), and the marks those moves leave on the climber while they last (`heroMoonFx`).
  - Exports: `moonMoveFx`, `heroMoonFx`
  - Types: `MoonFxParams`, `HeroMoon`
- **moonPose.ts** (56 lines): The pose a moon-touched monster strikes as it makes its moon move (docs/specs/blood-moon.md, B8; the owner's design page's `attackM`): a move of the whole figure, played over its own parts' idle, so every rig has one without new art.
  - Exports: `moonPose`
  - Types: `MoonPose`
- **moonRoom.ts** (199 lines): What moves in a rebuilt blood tower's room (the owner's design page "The Blood Moon", rooms): dust turning in the shaft of moonlight, blood dripping from the ceiling, cages swinging on their chains and the lights circling the rune on the floor.
  - Exports: `moonRoomFx`
- **pace.ts** (72 lines): The room canvas's share of its resolution: stepped down while its frames come late, and back in full where fewer pixels bring no more frames (a browser that caps every page at 30 a second).
  - Exports: `newPace`, `PACE_FRAMES`, `PACE_FLOOR`, `paceShare`
  - Types: `Pace`
- **pactVision.ts** (284 lines): The vision of the pacts as a scene (the owner's pick of three designs, 2026-12-21: "the altar"): the Blood Moon hangs shut and cracked over the five demons on their plinths; while the vision weighs the pacts its eye opens, veins tear across the sky and its gaze sweeps the demons that answered one by one; when it lands, the gaze holds on the demon whose pact it picked.
  - Exports: `SCENE_W`, `SCENE_H`, `sceneHeight`, `DEMON_FIGURES`, `DEMON_FACES`, `scenePainter`
  - Types: `SceneView`, `ScenePainter`
- **pentagram.ts** (1285 lines): The Pentagram's board and its stones as pixel art, after the owner's design page "The Blood Moon": a disc of worn black stone with a band of runes, a carved groove for each of the twenty lines and an iron socket for each place; star-cut stones whose four shards are crystals of their colours aimed along their lines; lit lines that burn red (the board never shows which colours met); and a blood eclipse at its heart that opens an eye when all twenty are lit.
  - Exports: `PENTA_ART`, `SHARD_INK`, `SHARD_HI`, `SHARD_LO`, `PRISM_INK`, `STONE_GLYPH`, `STONE_INK`, `TIER_METAL`, `placeBox`, `stoneArt`, `boardMood`, `boardPainter`
  - Types: `ArtStone`, `BoardView`, `BoardPainter`
- **rigKit.ts** (30 lines): Building blocks for writing enemy rigs (the later towers' rigs in render/towers/).
  - Exports: `loop`, `entrance`, `move`, `held`, `FLINCH`
  - Types: `Keys`
- **scene.ts** (110 lines): The room's scene: the enemies one canvas draws, each with where its box sits.
  - Exports: `STOOD_MS`, `Scene`
  - Types: `SceneFigure`
- **timewarp.ts** (69 lines): The Timewarp scene: the black hole, the hourglass on its aetherial altar, in the rift's four states, painted by scripts/rift-art/timewarp.py into src/ui/timewarp/ and stepped here on one small canvas, frame by frame.
  - Exports: `RIFT_W`, `RIFT_H`, `RIFT_TALL_H`, `RIFT_TALL_UNDER`, `preloadRift`, `paintRift`
  - Types: `RiftScene`, `RiftCanvasState`

Tests:

- **anim.test.ts**: easing; clips; CSS timing features; canvas rigs; lunges; what the clown does to an enemy
- **bitmaps.test.ts**: cropped pose bitmaps
- **effects.test.ts**: canvas effects; the chest; climber rigs
- **figure.test.ts**: a part's outline
- **fx.test.ts**: text on the canvas
- **moonFx.test.ts**: moon move effects
- **moonPose.test.ts**: moon move poses
- **pace.test.ts**: the room canvas's pace

## src/render/towers/

Each later tower's enemy rigs and attack effects.

- **beacon.ts** (466 lines): The Drowned Beacon's enemy rigs and attack effects.
  - Exports: `BEACON_RIGS`, `BEACON_FOE_FX`
- **index.ts** (22 lines): Gathers every later tower's enemy rigs and attack effects. A new tower file is added here once.
  - Exports: `TOWER_RIGS`, `TOWER_FOE_FX`
- **needle.ts** (1007 lines): The Starless Needle's enemy rigs and attack effects.
  - Exports: `NEEDLE_RIGS`, `NEEDLE_FOE_FX`
- **summit.ts** (265 lines): How the Unsealed, the final boss, moves and strikes: the Eclipse's rig in its own art, with the five broken seals turning slowly about it. And the Unsealed Reborn's own rig: a horned sun with four hands of shadow.
  - Exports: `SUMMIT_RIGS`, `SUMMIT_FOE_FX`
- **ziggurat.ts** (426 lines): The Hanging Ziggurat's enemy rigs and attack effects.
  - Exports: `ZIGGURAT_RIGS`, `ZIGGURAT_FOE_FX`

## src/ui/

Preact components and the pixel art of figures and icons.

- **App.tsx** (170 lines): The root component: picks the screen (class select, towers, or the main screen with meditation over it) and lays the settings window and notices on top.
  - Exports: `App`
- **AwayNotice.tsx** (174 lines): The notice on coming back after a long absence (docs/specs/idle.md, A6): how long the player was away and what the climber earned meanwhile, and that earnings fade after the full window. It does not block play.
  - Exports: `awayTime`, `AwayNotice`
- **BloodMoon.tsx** (73 lines): The scene after a climber's first win over the final boss (docs/specs/final-boss.md, F22): its power pours into the moon, the moon turns red and the climber is thrown off the summit; then the words that the Blood Moon has begun.
  - Exports: `BloodMoon`
- **ClassSelect.tsx** (169 lines): The class select screen: each class on a pedestal, showing off its moves, with what its climber has earned so far.
  - Exports: `ownProgress`, `ClassSelect`
- **ClimberArt.tsx** (39 lines): The Upgrades window's big climber in what it wears (`wornOf`), each piece in its own moon tier's cast and the whole figure in the rim of its highest (`figureLayers`, `moonRimFilter`), as the room and the panel draw it.
  - Exports: `ClimberArt`
- **ClownPeek.tsx** (70 lines): The peek (store/peek.ts, docs/specs/clown.md): the secret climber looking up over the foot of the main screen, with his gloves on its edge. Clicked, he leaps out whole and takes a bow, and a bubble says who he is.
  - Exports: `ClownPeek`
- **Codex.tsx** (574 lines): The Codex (docs/specs/menu.md): a window of things to read, filled from the game's own tables (`src/codex.ts`).
  - Exports: `Codex`
- **Confetti.tsx** (33 lines): A burst of confetti for a climber the player has found (`ClownPeek`, and his card's first showing on the class select).
  - Exports: `Confetti`
- **Dock.tsx** (111 lines): The dock (docs/specs/dock.md): the five places of the game as labelled tabs that are always in view, a rail left of the wide layout and a bar under a phone held upright, each with a mark when something waits there.
  - Exports: `CodexIcon`, `dockMarks`, `Dock`, `BackChip`, `CODEX_NAME`
- **EndScreen.tsx** (126 lines): The end screen: what a climber's whole climb came to, shown over the ending of the game as it stands (the fall of the last summit's boss, `LAST_SUMMIT`).
  - Exports: `EndScreen`
- **FaceOff.tsx** (121 lines): The face-off before an attempt on the final boss (docs/specs/final-boss.md, F6 to F10): the scene on its canvas (render/faceoff.ts) with its few words over it, a tap to skip to the split frame, then Begin or Turn back.
  - Exports: `FaceOff`, `sceneBox`
- **FoeFigure.tsx** (172 lines): An enemy in the room: notes when its moves start, joins the room's scene for the canvas to draw, and leaves an empty box for its plate and shadow.
  - Exports: `FoeFigure`
- **ForecastView.tsx** (367 lines): The build bar: the next climb's forecast, how it reads against another, and the Upgrades button with the chores waiting.
  - Exports: `CLEARS_SHOWN`, `clearsShown`, `clearShare`, `reachText`, `roomShare`, `healthLeft`, `COMPARE_CLIMBS`, `reachDiff`, `depthDiff`, `readings`, `diffSentence`, `paceWait`, `Diff`, `BuildBar`
  - Types: `Reading`
- **FxLayer.tsx** (446 lines): The room's one canvas: enemies, climber, effects and floating numbers, painted every frame from the run.
  - Exports: `FxLayer`
- **HeroFigure.tsx** (80 lines): A climber outside the room (the class select pedestals), drawn from its rig on a small canvas of its own.
  - Exports: `HeroFigure`
- **Hold.tsx** (39 lines): `Hold` and `Keep`: components that stop their children redrawing until their inputs change.
  - Exports: `Hold`, `Keep`
- **MainScreen.tsx** (155 lines): The main screen: the stage with its two camera layers (the tower map and the room), the top bar, the management panel, tooltip and toast.
  - Exports: `MainScreen`
- **Meditation.tsx** (1805 lines): The meditation screen: the goal to pick, the search shown as it happened, and the answer (the tower, the path of the next steps in the order to buy them, and under it everything else, sorted and narrowed on the spot; or a tree of the best first steps), bought from with a press and kept for when it is opened again.
  - Exports: `MeditationScreen`
- **MoonWane.tsx** (51 lines): The act's ending (docs/specs/blood-moon.md, B22): after a climber's first clear of the Blood Needle the red drains from the moon over the Needle's broken tip, then the end screen (`EndScreen.tsx`): what the climber's whole climb came to.
  - Exports: `MoonWane`
- **Notice.tsx** (144 lines): What stops the game until the player deals with it (a newer or unreadable save, another tab, an error), and the error boundary.
  - Exports: `CopyButton`, `ErrorBoundary`, `NoticeLayer`
- **Panel.tsx** (187 lines): The management panel: the climber, the build bar (ForecastView.tsx) and the progress chart (Progress.tsx).
  - Exports: `Panel`
- **PathMark.tsx** (73 lines): The mark the Upgrades window puts beside the next step of the path the player follows from meditation (docs/specs/meditation-path.md), and nothing when there is no path, it is done, or the climber left it.
  - Exports: `nextOnPathIs`, `PathMark`, `TrainMark`
- **Progress.tsx** (509 lines): The progress chart: the last climbs of this class in a tower, plotted and listed, against the forecast.
  - Exports: `floorPos`, `ProgressView`
- **RoomView.tsx** (134 lines): The room (zoomed-in) view: the framed scene with its scenery, enemies' boxes, plates, the canvas, the feed (at the gate, the gate's news and buttons) and the minimap.
  - Exports: `RoomView`
- **SceneLayer.tsx** (20 lines): Holds the room's scene for the canvas to paint; enemies (FoeFigure) join it.
  - Exports: `SceneContext`, `SceneLayer`
- **Settings.tsx** (315 lines): The settings window and the buttons that open it.
  - Exports: `SettingsButton`, `SettingsWindow`
- **SpeedControl.tsx** (96 lines): The top bar's speed control (docs/specs/time-magic.md, R11): 1x is always free, 2x and 4x open only while a warp runs.
  - Exports: `clockText`, `Glass`, `SpeedControl`
- **Sprite.tsx** (62 lines): The `Sprite` component: a named piece of pixel art (sprites.ts) drawn as an SVG at any size.
  - Exports: `Sprite`
- **TowerSelect.tsx** (396 lines): The Towers screen: every tower's silhouette, its rule and whether it is open.
  - Exports: `FinalCard`, `TowerSelect`
- **TowerView.tsx** (784 lines): The tower (zoomed-out) map: the tower's rooms floor by floor with its stonework, roof, ground and key, and where the climber is.
  - Exports: `roomCenter`, `TowerView`
- **Upgrades.tsx** (963 lines): The Upgrades window: a full-screen window over the game for everything the climber grows by (Character, Skills, Gear and the Timewarp), bought on the spot while the climb goes on behind it.
  - Exports: `Upgrades`
- **UpgradesAlchemy.tsx** (1030 lines): The Upgrades window's Alchemist page (docs/specs/alchemy.md), "the lane" (the owner's pick, 2026-12-16, worked out with a UI expert): two tabs.
  - Exports: `AlchemyPage`
- **UpgradesGear.tsx** (717 lines): The Upgrades window's Gear page: a tab for each piece with its tiers (its looks), its lines and raising it to the next tier, and the material bag (every material, where it drops, what is held).
  - Exports: `MatIcon`, `GearPage`
- **UpgradesHunt.tsx** (291 lines): The Upgrades window's Hunt page (docs/specs/perks.md): the tree of perks against the tainted, the chosen perk in words with its price against the trophies held, and the hunting grounds: every tower's trophies, with a button that starts the hunt there (and one on each trophy a price is short of).
  - Exports: `HuntPage`
- **UpgradesMerchant.tsx** (183 lines): The merchant's page in Camp (docs/specs/merchant.md; the owner's pick, 2026-12-19: "the stall"): one card an offer, what you give and what you get, its price against the usual one, why, each traded once; "New offers" sends him away a while.
  - Exports: `MerchantFace`, `MerchantPage`
- **UpgradesPentagram.tsx** (1598 lines): The Upgrades window's Pentagram page (docs/specs/blood-moon.md, B16): the board is the page.
  - Exports: `pentaCalls`, `tierSource`, `tierOdds`, `PentaIcon`, `PentagramPage`
- **UpgradesPlan.tsx** (312 lines): The Plan page in Camp (docs/specs/plan.md; the owner's pick, 2026-12-20: "the route"): the farming plan's steps as numbered cards with the locked ones under them, and beside them "Add a step", a tab a tower with what it gives, what is held, how many come an hour and how many the gear is still short of.
  - Exports: `PlanGlyph`, `PlanPage`
- **UpgradesRift.tsx** (244 lines): The Upgrades window's Timewarp page (docs/specs/time-magic.md, R13): the rift's scene (the black hole and the hourglass on its altar) covers the page, and over its dark corner float the gauge and the warps, and the cravings to feed and the places that rest.
  - Exports: `riftScene`, `riftCalls`, `RiftPage`
- **actorMaterials.ts** (217 lines): Pure, deterministic actor materials; every authored cell and alpha mask stays in place.
  - Exports: `finishGrid`, `materialDetailLayers`
  - Types: `ActorFinish`, `ActorMaterial`, `ActorMaterials`
- **actorOrnaments.ts** (64 lines): Deliberate actor construction marks, clipped to native opaque material cells; no new silhouette, light color or runtime motion.
  - Exports: `ornamentLayers`
  - Types: `ActorMark`
- **actorSheetAssets.ts** (21 lines): Approved Forged sheets keyed by their original URLs; loaded only when Enhanced graphics is selected.
  - Exports: `actorSheetOverrides`
- **actorSheetAuthoring.ts** (245 lines): Authoring profiles for the existing large climber, equipment and meditation sheets; their cells, masks and frames stay native.
  - Exports: `sheetMaterial`, `finishSheetGrid`
  - Types: `SheetPiece`, `SheetMaterialProfile`
- **actorSheetRegistry.ts** (10 lines): Approved actor atlas addresses; Classic uses original sheets and Enhanced swaps them after the lazy registry loads.
  - Exports: `setActorSheetOverrides`, `actorSheetUrl`
- **averages.ts** (45 lines): The progress chart's rolling average (Progress.tsx), kept apart from the chart so a test can feed it climbs: a tower whose first kept climbs the game closed under has no average yet, and must say so rather than draw NaN.
  - Exports: `perMinute`, `rollingAverages`, `brokenPath`
- **chestArt.ts** (115 lines): The treasure room's chest as pixel art: shut, and thrown open and empty. Rows of palette keys on a 32 grid, used exactly as drawn (three design pixels to a pixel in the room, like the scenery).
  - Exports: `CHEST_ART`, `CHEST_BOX`, `CHEST_MOUTH`
- **chores.ts** (54 lines): What is worth doing in the Upgrades window before the next climb (points, skill points, gear upgrades, and levels and training that can be paid for), for the gate card and the build bar.
  - Exports: `choreCount`, `chores`
  - Types: `Chore`
- **climbView.ts** (184 lines): What the climber shows and where things stand in the room, worked out from the run for the canvas and the DOM alike.
  - Exports: `HERO_X`, `HERO_FRONT`, `ENEMY_X`, `ENEMY_MID`, `AUTHORED`, `SKILL_POSE`, `WINDUP`, `enemySizeOf`, `PACK_GAP`, `PACK_RIGHT`, `packGap`, `enemyLeftOf`, `sceneKeyOf`, `foesOf`, `lineupOf`, `enemiesDown`, `fightBegun`, `heroView`, `foePlace`, `aimAt`, `isDown`, `faceOf`, `foeStatusWords`, `PLATE_WORDS`, `heroMoonWords`, `HERO_PLATE_WORDS`
  - Types: `HeroView`
- **climberOrnaments.ts** (127 lines): Class-specific plate edges, heraldry, rune stitching and hunting-tool hardware inside the original climber parts.
  - Exports: `climberOrnaments`
- **climberRefinement.ts** (188 lines): Native climber materials from the existing gear keys and masks; Enhanced graphics selects the approved Forged finish.
  - Exports: `climberMaterial`, `climberRefinement`, `CLIMBER_STUDY_PARTS`
- **common.tsx** (337 lines): Small shared UI pieces: number formats, bars, coins, skill tiles, material chips, tooltip and toast.
  - Exports: `bringUp`, `useBroughtUp`, `fmt`, `compact`, `clock`, `Bar`, `focusOnce`, `Coin`, `skillsTitle`, `matTip`, `MatChip`, `SkillTile`, `Tooltip`, `Toast`, `XpGlyph`, `CoinGlyph`
- **css.ts** (19 lines): `css()`: inline style objects with `px` added to numbers (Preact 11 does not).
  - Exports: `css`
- **floats.ts** (564 lines): The room's floating numbers and words: where each one starts, which ones merge (hits that land together, a word said again), and how the live ones stack so that none crosses another. FxLayer starts them and paints them.
  - Exports: `PORTRAIT_FOE_PLATE`, `PORTRAIT_HERO_PLATE`, `newFloats`, `FOE_FLOATS`, `FOE_FLOATS_FAST`, `FOE_PLATE_W`, `heroRowsH`, `shownText`, `fitLeft`, `plateBand`, `packPlate`, `statusRowsOnPhone`, `addFloats`, `fadeFloats`, `settleFloats`, `drawFloats`
  - Types: `FloatPlace`, `Float`, `Floats`, `PackPlate`
- **gate.tsx** (378 lines): The gate's controls, shared by the tower map's gate card and the room's gate bar (`room/Gate.tsx`): the start button with the countdown to the next climb, the boss, the hunt and the last climb's result in a few words (Meditate is in the top bar).
  - Exports: `resultTitle`, `awayNews`, `resultLine`, `ClimbButton`, `OnwardSwitch`, `HuntRow`, `BossButton`, `clearShown`, `ClearNews`, `LeaveAsk`, `PanelClear`, `nextTowerOf`, `clearOpened`, `How`
- **gearArt.ts** (224 lines): The Upgrades window's pixel art as CSS backgrounds: the big climber wearing each piece at its look (one layer per piece, all stepping through the same eight idle frames), each piece alone at each look, and the window's nav icons.
  - Exports: `FIGURE_W`, `FIGURE_H`, `FIGURES`, `PIECE_SHEETS`, `CELLS`, `figureLayers`, `LAST_LOOK`, `looksOf`, `fitScale`, `pieceStyle`, `moonTouch`, `moonRimFilter`, `moonRim`, `moonMark`, `NAV`, `navIconStyle`
  - Types: `Looks`
- **goldTip.ts** (33 lines): The tip on the gold counters (the top bar's and the Upgrades window's): where the gold is earned and spent, and, worked out when the tip opens, how much of it the open gear ranks and the Hunt will take and how much is spare for the rift (`goldNeeds`, `openRanksGold`, `huntGold`), so gold that waits on materials does not read as gold with no use (playtest round 3, B3).
  - Exports: `goldWaits`, `goldTipProps`
- **huntArt.ts** (53 lines): How the Hunt's perks are drawn: each perk's icon and its place in the tree on the Hunt page.
  - Exports: `PERK_ICON`, `PERK_PLACE`, `phaseIcon`
- **lantern.ts** (2058 lines): The Lantern-lit figures: climbers and the first two towers' monsters as rows of palette keys, split into the parts their rigs move, and the climbers' parts in each look of their gear.
  - Exports: `CLIMBER_ART_PARTS`, `LOOKS`, `partLight`, `climberPartSource`, `lookPart`, `lookGlow`, `climberLook`, `monsterFigure`, `MONSTER_PARTS`, `moonArt`, `LANTERN`, `knightRefinement`, `lanternLook`
  - Types: `ClimberPartSource`, `LanternArt`
- **lanternKit.ts** (70 lines): What every Lantern-lit figure is made of: the palette, the colours that glow, the rims of light and the `Figure` shape.
  - Exports: `PALETTE`, `GLOW`, `WARM`, `COLD`, `GREEN`
  - Types: `Figure`
- **lens.ts** (27 lines): The factors that put a part of the climber's plain numbers beside its totals (`src/game/shown.ts`), for the climber as it stands where it is: one answer kept until its stats change.
  - Exports: `lens`, `hpShown`, `dmgShown`, `hpText`, `dmgText`
- **matArt.ts** (99 lines): How each material looks: one of ten shapes (`mat_<shape>` in sprites.ts) in its own tint, as the Upgrades design drew them.
  - Exports: `MAT_ART`, `matArt`, `MAT_IDS`
  - Types: `MatArt`
- **monsterOrnaments.ts** (238 lines): Authored creature details: carved stone, articulated shells, cloth insignia and sharp faces inside the original rig masks.
  - Exports: `monsterOrnaments`
- **monsterRefinement.ts** (122 lines): Material art for every monster, composed from the original rig parts without moving a pixel or a joint.
  - Exports: `MONSTER_MATERIALS`, `monsterRefinement`
- **moonCast.ts** (77 lines): The Blood Moon's gear tiers as a cast of a piece's colours (Moonlit to Moonsworn), written once and used two ways: as a CSS filter on the Upgrades window's painted pieces, and baked into the climber's pixel art (the room, the panel's portrait, the scenes), so a piece looks the same wherever it shows.
  - Exports: `MOON_CASTS`, `castCss`, `castColour`
  - Types: `CastOp`
- **moonWords.ts** (45 lines): The Blood Moon's packs and moon moves in words, where the player meets them (QA systems 2.6): the gate and the Towers screen's line for a blood tower with its monsters' moves in a tip, the room's "A pack of N", and a moon-touched monster's name.
  - Exports: `moonIntro`, `packTip`, `moonTip`
- **pixel.ts** (189 lines): Turns low-resolution pixel art into smoother, double-resolution art: rasterise the layers, upscale with the Scale2x rule, add rim shading and a dark outline, then emit compact SVG path data per colour.
  - Exports: `refine`, `fromRows`, `rimLight`, `plainLayers`
  - Types: `Layers`, `Cell`, `Grid`, `Refined`, `Rim`
- **potionArt.ts** (19 lines): The sprite of each recipe's bottle (moon forms too), for the alchemist's page and the panel's working potions.
  - Exports: `BLOOD_BOTTLES`, `POTION_ICON`
- **replay.ts** (46 lines): Restarting CSS animations by taking an attribute off and putting it back at the end of the same frame.
  - Exports: `useReplay`
- **sprites.ts** (559 lines): Icons and effect sprites as pixel art (`ART`), every enemy's parts (`FOE_PARTS`), and the art a sprite is drawn from (`spriteArt`). Plain data, read by the canvas renderer and by the `Sprite` component (Sprite.tsx).
  - Exports: `FOE_PARTS`, `ART`, `setActorRefinement`, `actorRefinementEnabled`, `setSpriteRefinement`, `spriteArt`, `iconOf`
- **stage.ts** (191 lines): Screen layout. The game is laid out in "design pixels": the smallest layout it is drawn for is MIN_W x MIN_H. A larger window is not simply magnified.
  - Exports: `MIN_W`, `MIN_H`, `MAX_H`, `HUD_H`, `ROOM_W`, `ROOM_H`, `ROOM_CHROME`, `TOWER_W`, `TOWER_H`, `TOWER_SIDE`, `TOWER_GAP`, `PORTRAIT_W`, `PORTRAIT_MAX_W`, `PORTRAIT_ROOM_ZOOM`, `PORTRAIT_ROOM_ZOOM_MAX`, `PORTRAIT_STAGE_H`, `PORTRAIT_FULL_H`, `SIDE_MAX_H`, `SIDE_H`, `SIDE_MAX_W`, `DOCK_W`, `DOCK_H`, `DOCK_SIDE_W`, `isPortrait`, `PORTRAIT_MAX_SCALE`, `isSideways`, `computeLayout`
  - Types: `Layout`
- **themes.ts** (42 lines): How each tower theme looks on the tower map: its roof and its boss mark (`THEME_LOOKS`).
  - Exports: `THEME_LOOKS`
  - Types: `ThemeLook`

Tests:

- **FoeFigure.test.ts**: an enemy laid on its back with custard on its face
- **ForecastView.test.ts**: the forecast headline
- **actorRefinement.test.ts**: approved Forged actor materials
- **averages.test.ts**: the chart rolling average
- **climbView.test.ts**: sceneKeyOf; isDown; coming back into view
- **floats.test.ts**: floating numbers; a pack in the room
- **gate.test.ts**: the gate after time away; the gate under the Blood Moon (playtest Blood Moon round 1)
- **gearArt.test.ts**: sheet styles; the sheets are as gearArt.ts says
- **stage.test.ts**: computeLayout; the portrait layout; a tablet held upright; a phone on its side; the dock

## src/ui/actors/forged/

Approved lossless Forged actor sheets and Skills loops, loaded by Enhanced graphics.


## src/ui/room/

The room view's parts: its scenery, the plate over it and the readouts under it, drawn with the page; and what moves with the climb (the enemy, the climber's plate, the action bar, the room's jolts), which redraws itself every frame (`useFrame`).

- **Bell.tsx** (27 lines): The room's bell answers when the Bell Warden tolls. Draws nothing: it restarts the bell's CSS animation from the room's wrapper (`.tolls`), and is redrawn as a boss strikes, since a toll can come in any frame.
  - Exports: `RoomBell`
- **Foe.tsx** (175 lines): The enemy in the room as the fight goes: its place, name plate, health and what is being done to it, and its figure's moves (FoeFigure). Redrawn every frame the climb moves; the ones that just fell, and the `?crowd=N` stand-ins, beside it.
  - Exports: `foeBarColor`, `FoeSpot`, `Fallen`, `Crowd`
- **Gate.tsx** (152 lines): The gate in the room view, under the room in place of the climb's feed and action bar: the last climb in a few words and what is worth doing before the next (`GateNews`), and the countdown to the next climb, the boss and the hunt (`GateBar`).
  - Exports: `GateNews`, `GateBar`
- **HeroSpot.tsx** (55 lines): The climber's place in the room as the climb goes: how it moves in and out (the box the plate and shadow follow), its name plate with health, ward and poison, and "Level up!". The figure itself is on the canvas (FxLayer).
  - Exports: `HeroSpot`
- **RoomHud.tsx** (162 lines): The readouts under the room: the climb's feed (tallies and the moments worth a glance), the action bar (the next swing and each skill's cooldown, redrawn every frame the climb moves) and the minimap.
  - Exports: `feedLines`, `feedShown`, `Feed`, `ActionBar`, `Minimap`
- **RoomPlate.tsx** (129 lines): The plate over the room: the floor and the room's name, the rooms of the floor, and a pip for every enemy in the room with how the room stands. It changes with the room and each kill, not from frame to frame.
  - Exports: `RoomPlate`, `BossPlate`
- **Scenery.tsx** (161 lines): The room's scenery: its walls, floor and ceiling, the pieces on the wall, its lights, doors and ladder, or the bridge. It changes from room to room (and when a chest is opened), never from frame to frame.
  - Exports: `RoomScenery`
- **falls.ts** (74 lines): Who is falling in the room, each until its own fall is over. The climb itself remembers only the last one that went down (`run.dying`), and for 0.7 s: in a pack others go down with it or right after it, and a boss takes twice as long.
  - Exports: `Falls`
  - Types: `Fall`

Tests:

- **RoomHud.test.ts**: the feed
- **falls.test.ts**: who falls in the room

## src/ui/towers/

Each later tower's monsters as Lantern-lit figures.

- **beacon.ts** (602 lines): The Drowned Beacon's monsters as Lantern-lit figures.
  - Exports: `BEACON_FIGURES`
- **index.ts** (16 lines): Gathers every later tower's monster figures. A new tower file is added here once.
  - Exports: `TOWER_FIGURES`
- **needle.ts** (599 lines): The Starless Needle's monsters as Lantern-lit figures.
  - Exports: `NEEDLE_FIGURES`
- **summit.ts** (244 lines): The Unsealed, the final boss, as a Lantern-lit figure: the Eclipse's dead sun gone the colour of the Blood Moon, with one pale eye and the five broken seals of the towers turning about it.
  - Exports: `REBORN_HANDS`, `REBORN_CLAWS`, `SUMMIT_FIGURES`
- **ziggurat.ts** (539 lines): The Hanging Ziggurat's monsters as Lantern-lit figures.
  - Exports: `ZIGGURAT_FIGURES`

## src/ui/scenery/

The rooms' and the tower map's scenery, painted once a tower: the first at startup, the others when the climber first stands in them.

- **install.ts** (291 lines): Paints the scenery and hands it to the stylesheet as `--sc-<name>` image variables per theme: the first tower's at startup, each other tower's the first time the climber stands in it.
  - Exports: `sceneryPics`, `sceneryCss`, `moonStain`, `moonPic`, `moonPics`, `moonSceneryCss`, `moonShapesCss`, `installTower`, `installMoonShapes`, `installScenery`
- **moonTowers.ts** (284 lines): The blood towers on the Towers screen (the owner's design page "The Blood Moon", the map): what the moon did to each tower's silhouette, painted once as one still picture a tower and laid over its pale shape.
  - Exports: `MOON_TOWER_SCALE`, `MOON_TOWERS`, `moonTowerPic`
- **paint.ts** (268 lines): Painting the scenery's pixel art: a small canvas of colours, a seeded random source, and the masonry every tower is built from. Nothing here touches the page; `install.ts` turns finished pictures into images for the stylesheet.
  - Exports: `pic`, `put`, `get`, `rect`, `mirror`, `fromRows`, `rng`, `mix`, `shiftRamp`, `shadeStone`, `masonry`, `line`, `paintEach`, `edgeOf`, `alpha`
  - Types: `Pic`, `Ramp`, `Masonry`, `StoneBox`
- **pieces.ts** (861 lines): The common scenery pieces (walls, floors, ceilings, pillars, windows, doors, lights, ladders, the map's stonework, roofs, ground and moon), painted from a tower's materials; also the Crooked Spire's own pieces.
  - Exports: `setStoneRefinement`, `roomWall`, `roomWallDark`, `roomFloor`, `roomCeiling`, `pillarShaft`, `pillarEnd`, `spirePics`, `nightAt`, `windowPiece`, `doorPiece`, `sconcePiece`, `bannerPiece`, `rodPiece`, `ladderTile`, `hatchPiece`, `plankTile`, `mapWall`, `mapSolid`, `merlonTile`, `corbelTile`, `mapLadderTile`, `shingleTile`, `groundTile`, `moonPiece`, `brickOverlay`, `railTile`
  - Types: `SceneryTheme`
- **selectorArt.ts** (424 lines): Authoring-only painters for the approved ordinary tower picker; the game loads their baked illustrations from tower-selection-refined.css.
  - Exports: `SELECTOR_ART_SIZE`, `SELECTOR_THEMES`, `SPIRE_SELECTOR_LIGHTS`, `selectorTowerPic`, `selectorProgressPic`
- **sets.ts** (1024 lines): How each tower dresses its rooms (`ROOM_SETS`): the pieces on the wall and the lights, per room kind, placed by RoomView.
  - Exports: `LIGHT_PICS`, `CHAIN`, `ROOM_SETS`, `EGGS_W`, `FLOOR_Y`, `shaftFloor`, `FLOAT_W`, `MOON_SETS`, `dressFor`
  - Types: `Prop`, `LightAt`, `RoomDress`, `MoonDress`, `LightKind`, `TowerSet`
- **themes.ts** (274 lines): Each tower's scenery materials (`SCENERY`): colour ramps, how its walls are laid, its touch on the stones and its own pictures.
  - Exports: `SPIRE`, `FANGS`, `BEACON`, `ZIGGURAT`, `NEEDLE`, `SCENERY`

Tests:

- **bloodSelector.test.ts**: approved Blood Moon tower picker
- **scenery.test.ts**: scenery
- **selectorArt.test.ts**: approved tower picker illustrations

## src/ui/scenery/towers/

Each later tower's own scenery pieces.

- **beacon.ts** (404 lines): The Drowned Beacon's own scenery pieces.
  - Exports: `beaconPics`
- **bloodbeacon.ts** (133 lines): The Blood Beacon's own scenery pieces (the owner's design page "The Blood Moon", rooms): the Drowned Beacon as the red moon rebuilt it.
  - Exports: `bloodBeaconPics`
- **bloodfangs.ts** (145 lines): The Blood Fangs' own scenery pieces (the owner's design page "The Blood Moon", rooms): the Twin Fangs' ruin as the red moon rebuilt it.
  - Exports: `bloodFangsPics`
- **bloodneedle.ts** (100 lines): The Blood Needle's own scenery pieces (the owner's design page "The Blood Moon", rooms): the Starless Needle as the red moon rebuilt it.
  - Exports: `bloodNeedlePics`
- **bloodspire.ts** (235 lines): The Blood Spire's own scenery pieces (the owner's design page "The Blood Moon", rooms): the Crooked Spire's hall as the red moon rebuilt it.
  - Exports: `crackPiece`, `bloodSpirePics`
- **bloodziggurat.ts** (126 lines): The Blood Ziggurat's own scenery pieces (the owner's design page "The Blood Moon", rooms): the Hanging Ziggurat as the red moon rebuilt it.
  - Exports: `bloodZigguratPics`
- **fangs.ts** (443 lines): The Twin Fangs' own scenery pieces.
  - Exports: `fangsPics`
- **needle.ts** (297 lines): The Starless Needle's own scenery pieces.
  - Exports: `needlePics`
- **ziggurat.ts** (369 lines): The Hanging Ziggurat's own scenery pieces.
  - Exports: `zigguratPics`

## src/ui/pacts/

The five pact demons as 64x64 pixel art: `<name>.png` the figure alone (the vision's scene, `src/render/pactVision.ts`), `<name>-bg.png` on its niche (the altar and its row); made by `scripts/pact-art/demons.py`.

- 10 images: corvane-bg, corvane, merrow-bg, merrow, ossuar-bg, ossuar, sahnka-bg, sahnka, vesh-bg, vesh

## src/ui/meditation/

The meditation scene's PNGs, made by `scripts/meditation-art/make.sh`.

- 28 images: cl-base, cl-bubble, cl-flower, cl-fly, cl-ghost, cl-puff, cl-upper, dh-base, dh-ghost, dh-scarf, dh-upper, kn-base, kn-ghost, kn-plume, kn-upper, sc-beam, sc-clouds, sc-flame, sc-fore, sc-sky-blood, sc-sky, sc-twinkle-a, sc-twinkle-b, sw-base, sw-book, sw-ghost, sw-tip, sw-upper

## src/ui/timewarp/

The Timewarp scene's four states, each twelve frames of the whole 355x200 scene in a column, made by `scripts/rift-art/timewarp.py` (drawn by `src/render/timewarp.ts`).


## src/ui/timewarp/tall/

The tall Timewarp scene (355x266: more sky, the black hole higher), for a page near 4:3 such as a tablet on its side; made by the same painter with `RIFT_TALL=1`.


## src/ui/upgrades/

The Upgrades window's pixel art, read by `gearArt.ts`: each class's big climber in every look, every piece at every look, and the nav icons. The scripts that paint them are not in the repository yet (see `ISSUES.md`).

- 8 images: hero-clown, hero-hunter, hero-knight, hero-spellwright, nav-clown, nav, pieces-clown, pieces

## src/ui/upgrades/loops/

A recorded loop of each skill (and each alteration that changes its move) in the climb, shown on the Upgrades window's Skills page.


## scripts/

Tools run from the command line.

- **actor-art-runtime.ts** (42 lines): Native actor catalogs and renderer exports for offline asset reproduction and approval checks; never imported by the game.
  - Exports: `MONSTER_CATALOG`, `CLIMBER_CATALOG`, `ACTOR_SPRITE_KEYS`, `CLASS_IDS`, `CLASS_SKILLS`, `SKILLS`, `FOE_RIGS`, `HERO_RIGS`, `drawPart`, `drawFoe`, `newLook`, `drawHero`, `newHeroLook`, `HERO_BOX`, `heroPlace`, `MOVE_LOOKS`, `foeLook`, `moonPose`, `drawFx`, `startFx`, `playFx`, `moveFx`, `wardAura`, `bulwarkAura`, `enemySizeOf`, `enemyLeftOf`, `heroView`, `HERO_FRONT`, `ENEMY_MID`, `aimAt`
- **balance.cjs** (140 lines): Plays every class through every tower with the balance bot and checks the progression curve: does every seed clear, is there a wall, do the classes keep pace with each other, does the point split still matter?
- **bench-held-regions.cjs** (147 lines): Browser-free comparison of native held-monster rendering before and after the cropped bitmap cache. Counts submitted image pixels, not browser FPS.
- **bench.cjs** (252 lines): Plays the built game in a real browser and measures how hard it works.
- **blood.cjs** (33 lines): The Blood Moon's five towers measured with the balance bot (docs/specs/blood-moon.md, B4): it plays a climber through the first five towers and the final boss, then through the blood towers, and prints each one's game hours, level and gold.
- **blood.ts** (45 lines): The Blood Moon's towers measured, for scripts/blood.cjs: the balance bot clears the first five towers, hunts until the final boss falls (`autohunt`), and then climbs the five blood towers (`autoplay`), and this reports each blood tower's game hours, level, gold and how far it got, against the targets in docs/specs/blood-moon.md (B4: each set about 1.5x as long as the one before).
  - Exports: `atTheWin`, `bloodReport`
- **bloodfinal.cjs** (47 lines): The Blood Moon's final boss measured with the balance bot (docs/specs/blood-final.md): what an attempt takes of the Unsealed Reborn's health at the Blood Needle's clear, and the hours of grinding the Blood Needle its fall takes, each with the whole Pentagram, with no pact bound, with no stone over tier III, and with an empty board.
- **bloodfinal.ts** (80 lines): The Blood Moon's final boss measured, for scripts/bloodfinal.cjs (docs/specs/blood-final.md): from a save past the Blood Needle's clear, what an attempt on the Unsealed Reborn takes of its health with the climber as it is, without its pact and with an empty Pentagram, and how many hours of the bot's grind (`autofinal`) the win takes with the whole Pentagram, with no pact bound, with no stone over tier III, and with an empty board.
  - Exports: `MODES`, `atTheDoor`, `attemptsFrom`, `grindFrom`
  - Types: `Mode`
- **calendar.cjs** (88 lines): Plays the five towers on a real calendar, for kinds of player: how many days each tower takes someone who is at the game all day, who checks in a few times a day with the tab left open, or who plays one sitting a day.
- **calendar.ts** (278 lines): The towers on a real calendar (docs/specs/pacing.md), loaded by scripts/calendar.cjs.
  - Exports: `PLAYERS`, `playCalendar`
  - Types: `Player`, `TowerLeg`, `CalendarResult`, `CalendarOptions`
- **check-live.cjs** (93 lines): Loads a deployed copy of the game in a real browser and plays the first steps. Fails on any failed request, console error or missing screen. `notrack` keeps the check out of the usage data (docs/usage-tracking.md).
- **code-index.cjs** (288 lines): Writes docs/code-index.md: every source file with what it is for (its leading comment), its size and what it exports; every test file with what it describes; the stylesheet's sections.
- **deaths.cjs** (39 lines): Where climbs end in a tower: the balance bot plays each class up to the tower and through it, and every climb that fell is counted by its room and by what struck last.
- **deaths.ts** (51 lines): Where a class's climbs end in a tower, for scripts/deaths.cjs: the balance bot plays up to the tower and through it, and every climb that fell is counted by its room and by what struck last.
  - Exports: `deaths`
- **drops.cjs** (121 lines): Measures how many of each monster a climber kills through the progression, and turns that into materials at a set of drop rates.
- **drops.ts** (90 lines): Kill counts for the drop economy (docs/drop-economy.md), loaded by scripts/drops.cjs. The balance bot plays one class through every tower; every kill is counted by monster, elite and boss.
  - Exports: `journey`, `journeySeed`, `CLASS_IDS`, `ENEMIES`, `TOWERS`, `TOWER_ORDER`
  - Types: `Kills`, `Stretch`, `Leg`
- **final.cjs** (27 lines): The final boss measured (docs/specs/final-boss.md, F16): the balance bot plays each class through the five towers, and the climber it ends with is forecast against the boss as it is, fully geared, with the Hunt's whole tree, with the keystones alone, and with each keystone left out.
- **final.ts** (91 lines): The final boss measured, for scripts/final.cjs: the balance bot plays each class through the five towers, and the climber it ends with is forecast against the boss as it is, fully geared, with the Hunt's whole tree, and with each keystone left out (docs/specs/final-boss.md, F16).
  - Exports: `finalReport`, `ladderReport`
- **frame-steps.cjs** (84 lines): Whether the game's frames keep in step: it plays the room at 4x with "Light" motion (30 a second) on this machine's 60 Hz clock, which stands in for 60 a second on a 120 Hz one, traces it, and counts the gaps between the frames the page presented in BeginFrame ticks.
- **golden.cjs** (37 lines): Fingerprints of how the game plays, to check that a refactor changed nothing (docs/refactoring.md, "How a step is checked"): each class's balance-bot journey on the first seed, a forecast of 20 climbs from each of its checkpoints and climbs stepped at 60 frames a second from them, each hashed.
- **golden.ts** (48 lines): Fingerprints of how the game plays, for scripts/golden.cjs: the balance bot's journeys, forecasts from their checkpoints and climbs stepped frame by frame, each hashed.
  - Exports: `golden`, `goldenAt`, `CLASS_IDS`
- **hunt.cjs** (19 lines): The endgame grind measured: the balance bot clears the towers, then hunts the tainted, buys the Hunt's perks and tries the final boss, and this reports the hours to the win, when each phase and keystone came, and the waits between things to buy or reach (the grind rule: about every 20 minutes, a phase about every 5 hours, about 25 earning hours in all).
- **hunt.ts** (40 lines): The endgame grind measured, for scripts/hunt.cjs: the balance bot clears the five towers, then hunts the tainted, buys the Hunt's perks and tries the final boss (`autohunt`), and this reports when each thing was bought or reached, against the grind rule (docs/specs/pacing.md, L4; docs/specs/perks.md): something to buy or reach about every 20 minutes, a boss phase about every 5 hours, about 25 earning hours in all.
  - Exports: `huntReport`
- **kit.ts** (27 lines): What the bot-driven reports in scripts/ share: a class's game on the balance report's seeds, the bot clearing the towers one after another up to a point, and hours as they print them.
  - Exports: `SEED_STEP`, `GIVE_UP`, `hours`, `newClimber`, `climbTowers`
- **lib.cjs** (179 lines): What the command-line scripts share: reading options and tuning sets, loading the game's TypeScript through Vite, running jobs on a pool of worker threads, the medians and Markdown tables their reports print, and the pinned luck the browser scripts play with.
- **neighbours.cjs** (174 lines): What the game costs the rest of the machine while it runs next to something else: the Chrome processes' CPU, the busiest threads (above all the GPU process's VizCompositorThread, the display compositor every tab and window shares), and how a neighbouring page playing a video keeps its frames.
- **pacing.cjs** (205 lines): The pacing check (docs/specs/pacing-function.md): the balance bot plays the whole game as a mostly idle player would be paced (game hours at 1x, no warps, no merchant) and every stage is held against the pacing function in scripts/pacing/curve.ts: its hours, the jump from the stage before, the level it is left at, the typical wait between new things and the longest.
- **pacing.ts** (93 lines): The pacing check's measuring side, for scripts/pacing.cjs: the balance bot plays the first set, the hunt to the final boss and the blood towers, and each stage is reduced to its hours, the level it was left at, and the moments something new came (a level, a skill point or rank, a gear rank or tier, a perk, a stone set, a new floor).
  - Exports: `pace`, `CLASS_IDS`, `SET_ONE_ORDER`, `SET_TWO_ORDER`
  - Types: `PaceJob`, `Stage`, `PaceFigures`
- **package-room-overview.py** (52 lines): Lay out exact source-rendered still pairs; no art retouching or grading.
- **package-room-review-pdf.py** (335 lines): Package native source-rendered room stills into a room-by-room approval PDF.
- **room-still-runtime.ts** (17 lines): Source exports for the CPU still compositor; no browser, save or simulation.
  - Exports: `ROOM_REVIEWS`, `REVIEW_PLACES`, `ROOM_REVIEW_BASELINE`, `SCENERY`, `sceneryPics`, `moonPics`, `moonPic`, `moonStain`, `setStoneRefinement`, `dressFor`, `ROOM_SETS`, `MOON_SETS`, `LIGHT_PICS`, `shaftFloor`, `setSpriteRefinement`, `clearBitmapCache`, `drawPart`, `drawFoe`, `newLook`, `drawHero`, `HERO_RIGS`, `newHeroLook`, `FOE_RIGS`, `foeLook`, `drawFx`, `motes`, `moonRoomFx`, `floorEnemyPool`, `finalOf`
- **stones.cjs** (25 lines): The Pentagram's stone farm measured with the balance bot: stones a game hour in each blood tower for a climber that has cleared them all, each tower's odds of a tier, and the stones and hours to a board of the top tier (docs/specs/blood-moon.md, B16).
- **stones.ts** (103 lines): The Pentagram's stone farm measured, for scripts/stones.cjs: the balance bot climbs the five blood towers from a save at the win, then farms each of them for a few game hours, counting the stones found (kills, elites, bosses and chests, as the game drops them).
  - Exports: `stonesToBoard`, `stoneReport`, `fillReport`
- **tune.cjs** (455 lines): The tuning suite (docs/tuning-suite.md): lists every dial, has the game's balance bot play with a tuning set, records starting points, sweeps dials to see what they move, and finds the spots where one class is held back well past its own pace (outliers, not trends).
- **tune.ts** (201 lines): The tuning suite's measuring side (docs/tuning-suite.md): the game's own balance bot plays a journey with a tuning set laid over the game's dials, from the start or from a saved starting point, and each journey is reduced to the figures the sweeps and the outlier finder read.
  - Exports: `listDials`, `play`, `CLASS_IDS`, `TOWER_ORDER`, `journeySeed`
  - Types: `TuneSet`, `Lens`, `LegFigures`, `JourneyFigures`, `FightTally`, `PlayJob`
- **usage-report.cjs** (152 lines): Reads usage logs (Settings > Usage data > Copy log, saved as files; see docs/usage-tracking.md) and reports how the UI is used: where players spend their time, how they move between places, what they click, the clicks that do nothing, quick returns and repeated clicks (signs of getting lost), and the tips they stop to read.

## scripts/baselines/

Frozen renderer snapshots for reproducible paired graphics checks; never imported by the game.

- **actor-bitmaps-before.ts** (397 lines): Sprites as images for the canvas: text art painted once per sharpness and tone (frost, gray, venom, elite outline, glows) and cached.
  - Exports: `PAD`, `chilled`, `toned`, `clearBitmapCache`, `artBox`, `baked`, `bakedRegion`, `bitmap`, `trimmed`, `edgeBitmap`, `glowBitmap`, `gridOf`, `cellFor`
  - Types: `Bitmap`, `Tone`, `ArtBox`, `BakedRegion`

## scripts/baselines/partial-v1/

Prior renderer and scenery source snapshots used by the graphics workload benchmarks. Not imported by the game.

- **README.md**: Renderer baseline
- **bitmaps.ts** (369 lines): Sprites as images for the canvas: text art painted once per sharpness and tone (frost, gray, venom, elite outline, glows) and cached.
  - Exports: `PAD`, `chilled`, `toned`, `clearBitmapCache`, `artBox`, `baked`, `bitmap`, `trimmed`, `edgeBitmap`, `glowBitmap`, `gridOf`, `cellFor`
  - Types: `Bitmap`, `Tone`, `ArtBox`
- **figure.ts** (610 lines): Enemies drawn on a canvas from loose parts: the `FoeRig` shape (the layers the CSS enemies had), playing a rig's clips and drawing it.
  - Exports: `since`, `run`, `newLook`, `apply`, `drawPart`, `drawEdge`, `edgeBase`, `drawBits`, `EDGE_OFFSETS`, `attackLeftmost`, `attackShift`, `drawFoe`
  - Types: `Slot`, `RigPart`, `Bits`, `FoeRig`, `FoeLook`, `Tint`, `EdgeBase`, `Pivot`
- **scenery-install.ts** (225 lines): Paints the scenery once at startup and hands it to the stylesheet as `--sc-<name>` image variables per theme.
  - Exports: `sceneryPics`, `sceneryCss`, `moonStain`, `moonPic`, `moonPics`, `moonSceneryCss`, `installMoonScenery`, `installScenery`

## scripts/pact-art/

Python (Pillow) painters for the pact demons' portraits (into `src/ui/pacts/`).

- **demons.py** (415 lines): The five demons of the pacts as pixel-art portraits, 64x64 art pixels, lit from the upper left like the game's figures, each in its own colours round the colour the game gives it (DEMONS in src/game/data/pacts.ts).
- **kit.py** (193 lines): Shared by scripts/pact-art/demons.py: a small kit for painting pixel art in code: a canvas of colours, shapes as sets of pixels, shading by a light from the upper left with Bayer dithering between the steps of a ramp, outlines, rim light and soft glows.

## scripts/meditation-art/

Python (Pillow) painters for the meditation scene's art.

- **clown.py** (300 lines): The meditating Clown on his whoopee cushion: base, breathing upper half and the flower bobbing on its spring (cl-*.png), what is drawn over him (a butterfly on his nose, a sleeper's bubble, the cushion's puff), and his ghost from lantern.ts's rows.
- **hunter.py** (74 lines): The meditating Demon Hunter: base, breathing upper half and his scarf's end in the wind (dh-*.png), and its ghost from lantern.ts's rows.
- **knight.py** (115 lines): The meditating Knight: base, breathing upper half and swaying plume (kn-*.png), and its ghost from lantern.ts's rows.
- **make.sh** (23 lines): Paints the meditation screen's art into src/ui/meditation/ (needs Python 3 with Pillow): all of it, or the one script named after it (`make.sh clown`), which leaves every other climber's pictures as they are.
- **paint.py** (71 lines): A small pixel painter: parts are masks (drawn with PIL, no smoothing), each filled with a material ramp shaded by where it faces (moon up-left, candles below), dithered with a 4x4 Bayer matrix, with dark contours where a part lies over another.
- **scene.py** (219 lines): The meditation terrace: sky, clouds, twinkling stars, beams, flame and foreground (sc-*.png), with the Crooked Spire's wall, floor and banner from inputs/.
- **spell.py** (91 lines): The meditating Spellwright: base, breathing upper half, swaying hat tip and floating book (sw-*.png), and its ghost from lantern.ts's rows.

## scripts/upgrades-art/

Makers of the Upgrades window's art: the Demon Hunter's and the Clown's climber, pieces and nav icons from their Lantern-lit parts (`make.sh hunter`, `make.sh clown`), and every class's skill loops, recorded from the game (`loops.cjs`).

- **clown.py** (691 lines): The Clown's art for the Upgrades window, painted from his Lantern-lit parts (dump.cjs) on three sheets of his own: the big climber (hero-clown.png: each layer in each look, eight idle frames), his three pieces alone at each look (pieces-clown.png) and his two nav icons (nav-clown.png).
- **dump.cjs** (34 lines): Writes a class's Lantern-lit parts, in every look, as JSON for its painter in this folder: colours  the part as the room draws it: a 32x32 grid of colours, rim light and all; keys     the part as lantern.ts writes it, before the rim light: rows of palette keys, which say what a pixel is made of; palette  the colour of each of those keys in this look.
- **fine.py** (205 lines): Finer pixel art from a part's 32 cells (clown.py): enlarging it without the stairs, and the light, ink and wool drawn on it pixel by pixel. Grids are lists of rows; '.' is an empty key, None an empty colour.
- **hunter.py** (106 lines): The Demon Hunter's art for the Upgrades window, from his Lantern-lit parts (dump.cjs): the big climber (hero-hunter.png: each layer in each look, eight idle frames), his three pieces alone at each look (added under the others in pieces.png) and his two nav icons (added to nav.png).
- **loops.cjs** (189 lines): Records a class's skill loops for the Upgrades window's Skills page (src/ui/upgrades/loops/<id>.webp: 880x400, 36 frames or more 50 ms apart) from the game itself, with the room's scenery, plates and floating words left out.
- **make.sh** (12 lines): Paints a climber's Upgrades art into src/ui/upgrades/ from his parts in lantern.ts (needs Python 3 with Pillow): sh scripts/upgrades-art/make.sh clown    his three sheets, whenever his sprite changes; it prints the numbers gearArt.ts needs sh scripts/upgrades-art/make.sh hunter   hero-hunter.png, and his rows in pieces.png and nav.png, which gain them once: run it on the two as committed before he had any (git checkout them first)
- **parts.py** (46 lines): What the painters of the Upgrades art share (hunter.py, clown.py): a class's parts as dump.cjs wrote them, and turning grids of colours into images.

## scripts/rift-art/

Python (Pillow) painters for the timewarp rift's pixel art: `timewarp.py` and `altar.py` paint the scene the game shows (into `src/ui/timewarp/`); the others are the earlier designs on the spec's canvas.

- **altar.py** (286 lines): The timewarp's setting (timewarp.py): an aetherial altar floating in the void, fading from darkness on the left, where the black hole hangs in the sky, to the light on the right, where the hourglass stands on the altar.
- **paint.py** (321 lines): The timewarp's rift (docs/specs/time-magic.md), drawn the way the game's monsters are: flat shapes in the Lantern palette (src/ui/lanternKit.ts), no outline, a warm rim of torch light on the left and top edges, and only the runes, the vortex and the hourglass glowing on their own, ringed by a corona like the Crimson Eclipse's. 96x54 art pixels, eight frames for each of four states (dormant, filling, ready, warping), saved as sprite sheets scaled x4 without smoothing.
- **scene.py** (565 lines): The timewarp's rift as a full scene, painted like the meditation terrace (scripts/meditation-art): 355x200 art pixels at 4x, the terrace's own foreground, a night sky whose galaxy spirals into the rift, the five towers on the far ridge, a black hole at the rift's heart, and a magical hourglass on the parapet gathering the particles the rift gives off (its lower bulb is the gauge).
- **siphon.py** (324 lines): The timewarp as a black hole and an hourglass (docs/specs/time-magic.md): a swirl of particles siphoned out of a pixel-art black hole into an hourglass full of time-warp energy, over the meditation terrace (scene.py's sky and foreground).
- **timewarp.py** (623 lines): The timewarp as chosen from siphon.py's designs (Siphon), with depth: a big black hole far off in the sky to the left, tilted and hazed by the distance, ringed by the even glow of its event horizon; a stream of particles drawn off its disk that snakes across the sky in a rolling sine wave and grows as it comes nearer, to fall into an ornate hourglass standing close on the right, on an aetherial altar (altar.py), shaped like the owner's reference, whose energy has weight: it pools, drains, falls faster as it drops and splashes.

## scripts/metrics/

Builds the metrics dashboard (`metrics/`) from saved balance runs (older ones also hold the retired rework sim).

- **metrics.cjs** (145 lines): The metrics dashboard: plays the simulations, saves what they found, and builds a static page in metrics/ that charts it (open metrics/index.html straight from disk). Nothing in the game uses any of this.
- **summarize.cjs** (367 lines): Turns one saved run (metrics/runs/<name>.json) into the figures the dashboard draws: medians over seeds with their spread, per game (today's game and the Upgrades rework), class and tower. Plain data in, plain data out; no simulation.

## scripts/golden/

Saves at three blood towers' doors, which `golden.cjs` fingerprints beside the bot's journeys through the first set.


## scripts/pacing/

The pacing function (`curve.ts`, docs/specs/pacing-function.md) that `pacing.cjs` holds the bot's journeys against, and the misses known when it came in (`known.json`).

- **curve.ts** (101 lines): The pacing function (docs/specs/pacing-function.md): what the game's pace should be for the mostly idle player, as targets for each stage (hours, the level it is left at, the wait between new things) and how far each may stray. scripts/pacing.cjs holds the bot's journeys against it.
  - Exports: `PARTS`, `TOTAL_BAND`, `LEVEL_BAND`, `JUMP_LOW`, `JUMP_HIGH`, `GAP_PER_HOUR`, `GAP_BAND`, `LONGEST_GAP`, `targetOf`, `TARGETS`
  - Types: `Part`, `Target`

## scripts/meditation-art/inputs/

The Crooked Spire's painted wall, floor and banner, for the terrace.

- 3 images: banner, floor, wall

## docs/

Notes and audits.

- **ALL_ROOMS_REVIEW.md**: Tower: all rooms, before and after
- **actor-graphics-performance.md**: Actor graphics: production evidence and reproduction
- **blood-tower-graphics.md**: Approved Blood Moon tower illustrations
- **drop-economy.md**: Drop economy: materials, drops and upgrade costs
- **graphics-performance.md**: Graphics performance: what the game costs the tabs next to it
- **held-regions-performance.md**: Cropped cached monster poses
- **material-rework.md**: Material rework: does it work, and is it better?
- **meditation-goals.md**: Meditation goals: what time is for
- **meditation-planner.md**: Meditation as a planner: designs for "what to buy next"
- **refactoring.md**: Refactoring plan
- **room-graphics-performance.md**: All-room graphics: quick performance check
- **room-review-coverage.md**: All-room graphics approval coverage
- **room-review-gallery.md**: Every-room approval gallery
- **scaling-audit.md**: Scaling audit (2026-12-02)
- **tower-mechanics.md**: A rule for each tower
- **tower-selection-graphics.md**: Approved tower-selection graphics
- **tower-selection-performance.md**: Approved tower selector: reproduction and performance
- **tuning-suite.md**: Tuning suite: a plan
- **ui-audit.md**: UI audit, December 2026
- **usage-tracking.md**: Usage tracking
- **wisdom-luck.md**: Wisdom and luck

## docs/specs/

Specs for features being built: requirements, open questions for the owner and a progress log (`README.md` says how they work).

- **README.md**: Specs
- **alchemy.md**: The alchemist, and one pace across the whole game
- **blood-final.md**: The Blood Moon's final boss
- **blood-moon.md**: The Blood Moon: set two
- **character-progress.md**: Progress belongs to each character
- **chests.md**: Treasure chests with loot tables
- **clown.md**: The Clown
- **demon-hunter.md**: The Demon Hunter
- **dock.md**: The dock
- **endgame.md**: The endgame: from the last tower to the Blood Moon
- **final-boss.md**: The final boss
- **idle.md**: Time away: full earnings for a while, then fading, then none
- **meditation-path.md**: Meditation: the path
- **menu.md**: Menu and Codex
- **merchant.md**: The merchant
- **pacing-function.md**: The pacing function: what the pace should be, not what it was
- **pacing.md**: Pacing: how long the game lasts, and what a day of it feels like
- **perks.md**: Perks: the Hunt
- **plan.md**: The farming plan
- **retune.md**: The retune: real numbers as small as the shown ones
- **time-magic.md**: Timewarp: speed is fed, not free

## docs/designs/meditation-planner/

Mockups for `docs/meditation-planner.md` (open `index.html` from disk): the terrace art as captured from the game, and the game's fonts. Not part of the game.

- 3 images: scene-knight-deep, scene-knight, scene-spellwright-deep

## docs/designs/final-boss/

Mockups for `docs/specs/final-boss.md` and `docs/specs/perks.md` (open `index.html` from disk): the Towers screen, the face-off cutscene drawn from the game's own climber sprites, the boss's card, the Bloodline page and meditation's boss goal, and the game's fonts. Not part of the game.


## .github/workflows/

CI: Check on every branch push and pull request; Deploy on `main`.

- **check.yml**: Check
- **pages.yml**: Deploy to GitHub Pages

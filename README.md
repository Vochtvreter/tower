# Tower

An idle auto-battler about climbing a tower. Pick a climber, build their stats,
skills and gear, and watch them fight upward room by room. When health hits 0
you fall back to the gate, keep everything you earned, and climb again stronger.

Five towers are playable, each 12 floors with a boss at the top and each
opening when the one before it is cleared: The Crooked Spire, The Twin Fangs,
The Drowned Beacon, The Hanging Ziggurat and The Starless Needle. Two classes,
and a third, the Demon Hunter, who joins once the Blood Moon has risen.
(And the game keeps a secret, which this file does not tell.)

## Run it

```sh
npm install
npm run dev      # play at the printed local address
npm test         # game rules + balance checks
npm run balance  # every class through every tower: progression report
npm run metrics  # build the metrics dashboard (open metrics/index.html; see metrics/README.md)
npm run build    # type-check and build to dist/
```

## Play it online

Every push to `main` runs the tests, builds the game and publishes it to
GitHub Pages: <https://vochtvreter.github.io/tower/>

The workflow is `.github/workflows/pages.yml`. It needs Pages switched on once
in the repository: **Settings → Pages → Build and deployment → Source: GitHub
Actions**.

## How it plays

Everything happens on one screen: the tower on the left; on the right your
climber, the forecast for the next climb and a chart of how your climbs are
going. Everything the climber grows by (levels, stat points, skills, gear) is
bought in the Upgrades window, one button away. The climb keeps running while
you shop.

- **Classes.** The **Knight** fights with sword and shield and leans on armor.
  The **Spellwright** casts from books: fragile, fast, hard-hitting.
  The **Demon Hunter** shoots a hand crossbow and holds up a Holy Cross: the
  quickest of the three, lightly armored, and his blessed bolts hurt the
  moon-touched most. He joins when the Blood Moon rises (once any climber
  has beaten the Unsealed) and starts at the first tower like the others.
  Each climber earns their own way up: gold, towers and gear are never shared.
  Each moves in their own way. The Knight stands planted, marches, chops and
  cuts with his sword and charges shield-first; the Spellwright hovers, glides,
  blinks into rooms and throws spells from a book that floats beside her. Every
  skill has its own animation (a wide gold arc for Cleave, a ring of flame for
  Ember Glyph, lightning for Storm Canto, a falling star for Meteor Verse, a
  block of ice for Glacial Tomb and so on), and so do getting hurt, levelling
  up and falling.
- **Enemies.** Each kind has its own way of moving and fighting too, and winds
  up visibly just before it strikes. The **Gloom Slime** drops from the
  ceiling, coils flat and jumps on you; the **Belfry Bat** beats its wings,
  rears and dives to bite; the **Bone Guard** pulls itself out of the floor and
  brings a sword down while its skull chatters (and jumps off its neck when
  hit); the **Lantern Wraith** flickers in and throws fire from its lantern;
  **The Bell Warden** lands hard, then alternates a hammer slam that heaves the
  floor with a toll of the bell it wears for a head. Each later tower brings
  its own: Brine Crabs, Storm Jellies and Drowned Sailors under the Lamp
  Keeper in the Beacon; Gilded Scarabs, Chained Mummies and Sun Priests under
  the Hanged King in the Ziggurat; Glass Shards, Void Eyes and Star Heralds
  under the Eclipse in the Needle. Every boss has two attacks. Elites burn red
  at the edges.
- **The look.** Lantern-lit: tall, dark figures on a 32px grid (bosses on
  48px) with no outline, a warm rim of torch light on one side and a few
  things that glow on their own, in dark rooms lit by torches.
- **Stats.** Four stats, each with its own job. Experience from kills is
  banked, and a **level is bought** with it in the Upgrades window; nothing
  levels the climber for you. There are few of them: about 6 by the Spire's
  top, 12 by the Fangs' and 30 to 33 by the Needle's, with 35 the highest in
  these towers, each costing more than the last. A level gives the class's
  growth in every stat (a little more every level; the Knight grows more
  health and armor, the Spellwright more power and speed) and one stat point.
  A point adds 5% to its stat's whole total, growth and gear included, so
  where the points go is a real choice, though an even split never ruins a
  climber. Points can be moved
  around freely.
  - **Health**: you fall at 0. Every heal and ward is a share of it, and it is
    what carries you through big hits.
  - **Armor**: blocks `armor / (armor + size)` of each hit, where a hit of the
    usual size for its floor counts as 100 (past the second tower a little
    more each floor, 7% a floor of depth, so piled-up armor keeps the same
    grip instead of stopping everything). It shrugs off small, quick bites
    (bats, spiders) and barely dents a boss's slam or a heavy blow.
  - **Power**: damage per hit. Enemy armor works the same way against you, with
    the hit's damage as its size, so big hits (power, crits, Cleave, Meteor
    Verse) punch through Bone Guards, Gargoyles and bosses where quick small
    hits glance off.
  - **Speed**: how much your hits do each second. Early on that is more hits;
    past a little over one a second it is mostly heavier ones, so a climber
    late in the game swings two or three times a second, not fifty, and every
    swing can be seen. Skills come back a little sooner too, by the fourth
    root of how much faster you are than your class's base speed.
  - Health is small for real: a new climber has about half the health its
    class's base says, a climber at the last tower about two thousand, and
    monsters' blows are sized to it floor by floor. Stat points, stones,
    potions and pacts add their full share on top. Damage is still played
    on a bigger scale than you see (hits in the hundreds and thousands
    instead of millions): everything counted in damage shrinks together, so
    the numbers still add up.
  - **Wisdom** and **luck** take points too but do not fight: wisdom adds to
    the experience you gain, luck to your gold and to how often materials
    drop (not a boss's). Each point adds less than the one before, up to 25%
    when a third of all your points are in it, and nothing past that, so the
    best build for experience or gold puts some of its points there and never
    all of them (`docs/wisdom-luck.md`).

  After the first 5 seconds of a fight, enemies hit 6% harder for every
  second it lasts, up to twice as hard, so ending fights
  quickly is a defense of its own, one that health cannot buy. A fight that
  runs past 40 seconds enrages the enemy: from then on every blow hits twice as
  hard as the last, and after a few of those (from the first, against the
  final boss) no shield turns it aside whole, so no fight goes on forever. Gear can also
  grant Crit (chance to deal double damage, up to 75%; crit past that makes
  crits hit harder) and Regen (health per second, and a burst of it on every kill). Cooldowns shorten up to
  60%; haste past that makes skills hit harder.
- **Luck.** No two climbs go the same way. Every hit lands for 70% to 130% of
  its usual damage, each enemy rolls its own health and power (70% to 130%)
  when it appears, and one enemy hit in ten is a heavy blow for 75% more. A
  tough boss or a soft one can decide a climb, so a build has odds of getting
  somewhere, not a fixed end point.
- **Skills.** A class has five skills and all five fight from the first
  climb: there is nothing to slot and nothing to choose between.
  - Knight: Cleave, Shield Bash, Iron Will, Second Wind, Bulwark.
  - Spellwright: Ember Glyph, Ward Page, Frost Script, Storm Canto, Meteor
    Verse.
  - Demon Hunter: Hallowed Bolt (every third shot), Pinning Bolt, Hallowed
    Ground, Volley, Prayer Beads.

  They grow with **skill points**, which come from **training** in the
  Upgrades window. A training costs experience and gold (the first 360 XP and 40
  gold at level 1, each one more than the last; experience is worth more at a
  higher level, so the same training takes less of it there and as long to
  earn), and the experience is the same that
  buys levels, so how much goes where is the player's choice. A skill point
  raises one of the five a **rank** (1 to 6: a harder hit, a longer stun, a
  shorter cooldown; the Skills page says what the next rank brings before it
  is bought, beside a loop of the skill in the climb). Two or three points instead learn an **alteration**, which changes
  what a skill does, for good:
  - Knight: Rend (Cleave leaves the wound open, so the enemy takes more
    damage for a few seconds) and Executioner (more damage to enemies below
    half health); War Cry (each bash also weakens the enemy's blows); Riposte
    (some hits are parried and answered); Unbroken (health comes back while
    below half); Last Stand (once a floor, a felling blow leaves you
    standing).
  - Spellwright: Wildfire (embers keep burning, through armor); Mirror Page
    (enter every room behind a ward, and wards burst on the attacker when
    they break) and Lifebind (stronger healing, and healing past full becomes
    a ward); Glacial Tomb (Frost Script freezes solid instead of slowing);
    Siphon Verse (heal for a share of all damage dealt); Quickened Ink (after
    each star, the other spells come back sooner).
  - Demon Hunter: Last Rites (a Hallowed Bolt kills an ordinary enemy low on
    health outright, and hits a boss there twice as hard); Flash of the
    Cross (Pinning Bolt stuns instead of slowing); Tumble (on Hallowed
    Ground, some blows are dodged); Heartseeker (Volley becomes one great
    bolt, a sure crit on an elite or a boss); Blood Tithe (every hit heals a
    little, more against the moon-touched and the tainted).

  Nothing bought with skill points is taken back, and there is more to buy
  than the towers' training pays for, so the order is the build. The dock's Climber tab and the gate card say when there are skill
  points to spend or a training that can be paid for.
- **Gear.** Every climber has three pieces for good: one weapon, one off hand
  and one armor (the Knight's Sword, Tower Shield and Plate; the
  Spellwright's Grimoire, Ward Codex and Robe; the Demon Hunter's Hand
  Crossbow, Holy Cross and Hunter's Coat). Nothing is found and nothing is replaced: the pieces are raised
  with what the monsters drop. Each piece has two or three **lines**, one stat
  each (the Knight's blade has Edge for power, Balance for speed and Point for
  crit), and a line goes up a **rank** at a time for a material and some
  gold. Ranks come in bands, one band per tower: the Spire's materials pay
  for ranks 1 to 5, the Fangs' for 6 to 10, and the longer towers have
  longer bands of smaller ranks (six in the Beacon, eight in the Ziggurat,
  ten in the Needle, so ranks 11 to 16, 17 to 24 and 25 to 34), with fifteen
  smaller ranks past the last band. A band opens with its tower, and a rank
  takes its own tower's material and no other: to turn one material into
  another, trade with the merchant. Each line's last rank in a band (5, 10, 16, 24, 34, then
  every fifth) also takes one of that tower's rare materials.
- **Tiers.** Each piece has a **tier**, which is its look: the sword goes
  from Plain to Tempered, Engraved, Jeweled, Drowned and Ascended, and the
  climber wears it. A piece's lines stop at the top of its tier's band (a
  plain piece's at rank 5, the Spire's band). To go on, raise the piece to
  its next tier with the boss drop of the tower whose band it has
  finished (a Bell Glyph for Tempered, which opens ranks 6 to 10, and so
  on; the last tier opens the ranks past every band). One boss drop comes
  with each clear, so the first clear raises one piece and the boss is
  beaten twice more before all three move on. Each tier also makes everything the piece's lines give 10%
  bigger.
- **Materials.** Every monster drops its own: commons on about one kill in
  four (elites drop three), more often the higher the floor. One monster in
  each tower also carries a **rare** (one kill in thirty to seventy, and never
  further apart than that), which pays for the last rank of a band. A climb
  through a tower brings a little under the rares and gold its band asks for,
  so somewhere every tower runs short of gold, a material or a rare, and the
  rest is farmed. A tower's boss
  always drops its own, which raises a piece's tier. A price takes its own
  tower's material and no other's. Chests hold gold, a few of the tower's materials, often a material only that tower's chests hold (a piece's tier takes two, and the alchemist's bellows and stills take them), under the Blood Moon sometimes a stone, and rarely a bonus.
- **Each climber's progress is their own.** Level, gear, materials, gold, the
  towers cleared, the hunts chosen and the place they stand all belong to one
  climber. A tower opens for the climber who cleared the one before it, and
  nothing moves from one climber to another. Switching climber puts you where
  that one was left; the class screen shows how far each has come. The game
  keeps one record across them: which climbers have cleared each tower and
  the final boss.
- **Forecast.** The build bar under your stats shows what the build you have
  right now is likely to do on its next climb: where it ends and the gold and
  XP it earns per minute. It is an average of climbs played ahead of
  time on a copy of your save, and it updates whenever your build changes,
  with the change since your last edit next to each figure. A `≈` means the
  change is smaller than the luck between one climb and the next.
- **Upgrades.** The one place to change your climber: a window over the
  whole game, opened from the dock: five tabs always in view (Climb, Climber, Camp, Towers and the Codex, the game's reference for monsters, stats and materials), each with a mark when something
  waits there. Climber is Character, Skills and Gear; Camp is the alchemist, the merchant, the Pentagram, the Timewarp, the Hunt and the plan. **Character**: buy levels and place stat points,
  next to the climber in their gear and what this visit has changed.
  **Skills** (or Spells): training, ranks and alterations. **Gear**: all
  three pieces at a glance, each piece with its looks and lines, and the
  **material bag** (every material, which monsters drop it, how rare it is,
  how many you hold). **Timewarp**: the rift (below).
  Everything is bought on the spot, and the forecast at the foot of the menu
  moves with every purchase. A strip in the header follows the climb behind
  it, so upgrading never hides a fall.
- **Speed and the rift.** The game runs at 1x for free. 2x and 4x are
  earned: on the Timewarp page a black hole craves what your gear can
  spare, up to three things at a time. Spare is what you hold of a material
  beyond what the ranks and tiers of its own tower still cost, so feeding
  the rift never takes a rank away. Each craving fed fills the gauge by how
  much of a band it was worth (an older tower's things count for less), and
  its place then rests for a few hours of climbing, so the gauge fills at
  most once in about twelve. A full gauge readies a **warp** in the
  hourglass (three can wait). Start one from the top bar or the page: the
  game runs at 4x for 30 minutes, or switch to 2x to make it last 90; 1x
  pauses it, and it burns only while the climb moves. A warp is an
  occasional treat, not the game's speed. Speed changes no outcome, only
  how soon it comes: forecasts and meditation count in game time.
- **The plan.** Once the first tower is cleared, Camp's Plan page holds a
  short list of steps: farm this many of a material (or gold, or
  experience) in a tower you have opened, then this many of the next. While
  it is followed the climbs go to the first step's tower, the next step
  starts when it is done, and time away follows it too. Three steps are
  free; each more costs experience, twice the one before, up to eight.
- **The alchemist.** Once the first tower is cleared, the Upgrades window's
  Alchemist page condenses experience and gold into knowledge (priced from
  what a kill pays at the deepest floor you have reached; 20 minutes each,
  one at a time), and brews
  potions from a knowledge and a material of one of the first five towers:
  more health, power, armor, speed or skill damage for 30 minutes of
  climbing. A brew takes an hour at the still, one at a time in the order
  set (up to 24 waiting), and goes on at the gate and while you are away.
  The recipe book starts empty: put up to three batches of the first
  towers' materials into research. Each research is one pass on each
  material's gauge, which has three tiers and takes several passes to
  fill; once every material of a recipe has its first tier full, the
  recipe is found, and each further tier makes its potions a little
  stronger (Repeat keeps researching the same materials). Besides the five that strengthen the climber, three strengthen
  what the climb brings: more material drops, more gold, more experience.
  Research has a tab of its own, with every material's gauge and tier and a journal of what each research found. What only a tower's
  chests hold can be researched too: it is then an addition, set on a
  potion so that every brew takes one more and the bottle has a second,
  small effect (lasts longer, a little health, crit chance, skill haste or
  gold).
  Each of the first five towers also hides three finds made for the
  alchemist, which turn up now and then while a climber climbs there (time
  away counts, at what it earns): a rare one, researched into a stronger
  addition that takes one of it a brew; an epic one, which teaches a recipe
  nothing else does; and a legendary one, which gives the alchemist
  something for good (another still, longer bottles, faster brewing,
  stronger potions, cheaper knowledge). A find is a "?" in its tower's row
  until the first one comes.
  Potions wait on a shelf; drink one, or switch a recipe's Auto-drink on and the
  next is drunk when one runs out, away too. Every brew masters its recipe a
  little, and each mastery makes its potions stronger. It is where
  experience and gold go once levels and training run out.
- **The merchant.** Also from the first clear, Camp's Merchant page is his
  stall: eight offers a visit in the materials of every tower you have
  climbed (never one ahead): he buys what you have plenty of, sells what you
  are short of, swaps one material for another, now and then has a tower's
  rare or a boss's drop, and will take an old tower's leftovers all at once.
  Each offer says its price against the usual one. His prices move with
  supply and demand: every lot you sell him lowers what he pays for the next,
  every lot you buy raises what he asks, and they drift back over the hours.
  He pays well under a material's price and asks half again more, so he is where
  spare gold and spare materials go. "New offers" sends him away for half an
  hour of climbing; he comes back with a new stall.
- **Time away.** The climb goes on in a tab left open, but a climber left
  alone earns less: after 10 minutes with no input it earns half of what it
  does with the player there (the owner's call: a night away is a step, and
  a warp is the fast way to power), for the first 2 hours away, then less
  and less, and from 4 hours on it keeps climbing and earns nothing
  (experience, gold and drops alike; new floors still count). Both grow an hour for
  every tower cleared, so with four towers down it is 6 hours and 8. Any
  input, or coming back to the tab, sets the clock back. Back after 10
  minutes or more from another tab or window (or from long enough for
  earnings to fade), a notice in the panel shows what the time away brought
  until it is closed. **With the game closed** (or frozen by the
  browser, or the computer asleep) the climber earns by the same rule: on
  coming back it is paid what its climbs here bring for the time gone, as
  if the tab had been open, and reaches the floors and clears its climbs
  would have reached (the notice says so). The game opens at once and those
  climbs are counted in the background: their earnings follow a moment
  later, and until then you can look around but not buy.
- **Meditation.** At any time (the top bar's Meditate, the gate, the
  Upgrades window) the climber can sit down on top of the tower and
  meditate, for free; a climb underway ends where it stands, as a retreat
  (only an attempt on the final boss is finished first). It is the one thing
  that stops the climbs. It plays thousands of imagined climbs that make a shopping
  list for a goal. The player picks only the goal (Push floors, More XP or
  More gold); the climber is taken as they are and everything is weighed:
  the stat points, the next level, every gear line's next rank, every skill
  rank and alteration with the training it takes, each piece's next tier.
  For experience or gold it first plays the climber in every tower unlocked
  and weighs in the one that pays best a minute (the answer names it, "Farm
  the Twin Fangs", beside the others); for floors, in the newest tower. It
  is a Monte Carlo search: every upgrade is imagined bought, price unpaid,
  and judged by simulated climbs on the same dice as the climber as they
  are; the best get a closer look, the stat points are searched too (a scan
  of splits in quarters, then moving points between stats; wisdom when it
  looks for experience, luck for gold), and the finalists are played again
  on fresh dice. The screen shows what it is looking at: ghost climbers act
  out the imagined climbs on a vision of the tower, the tower or upgrade
  being tried floats above the climber ("Edge 7?", "+12%"), everything
  weighed is listed best first with a glow for how sure, and the stages are
  named underneath. On waking the answer opens on the **path**: the best
  step by value, then the best with that one bought and paid for, up to
  five steps, each with its price, when it can be had and what the climber
  is then. Under it stands everything else as rows: the point move and
  every other upgrade, each with its **impact** (as a share of the climber
  now, "+25%"; "no significant impact" when it surely adds under 5%,
  "unclear" when luck could not tell), its **wait** (now, minutes of
  climbing, or what it needs) and its price. Every upgrade is imagined on
  the same dice as the climber, climb by climb, and played until luck has
  decided it either way; the biggest and the most worth get a closer look.
  A level says where its point goes (or which stats are alike for it). The
  player sorts the rows by best value, soonest or biggest and narrows them
  to points, levels, skills, gear or tiers. Each row is weighed alone
  against the climber now, so every order is honest. The answer is bought
  from: the path's next step and every row the climber can pay for has
  **Buy**, and one button buys every step of the path that is ready, in its
  order (an alteration, which cannot be undone, takes a second press);
  "Use" places the points. Nothing is bought without a press, and
  meditating stays free. A bought row stays where it stood, ticked; the
  other rows' prices and waits follow what is left, and a gain weighed
  before the buy is marked "~" until it is weighed again. A tap on the rest
  of a row shows the upgrade in the Upgrades window. The answer is kept:
  meditating again shows it, with what has been bought since. The **tree**
  is the other view, weighed on a tap (the five best first steps, each
  grown into its own path, side by side; branches that come to the same
  buys join, and the one that holds the most gain over 45 minutes is lit).
  "Follow" makes a branch the path; the Upgrades window then marks its next
  step, and the path ticks off what is bought, or says when something off
  it was. The next climb waits until the climber rises (Rise, or Escape;
  closing the goals goes back to the answer, or rises if there is none).
- **The gate.** Every climb starts and ends at the gate. Both views show it:
  the tower map as a card with the last climb's result, the room as a bar
  under the scene (the result in a few words, the first thing worth doing
  before the next climb, the rest before the next climb as a filling line, and
  the Farm / Progress switch), so the
  camera stays where the player put it from one climb to the next. Climbs
  loop by themselves (there is no switch for it): the gate rests four
  seconds and the next climb sets off, after every climb, and also
  when the game is opened again (the climb it closed on ends where it stood;
  when time away played climbs, the gate says what they did) or the climber
  arrives at another tower; only a climber's very first climb waits for the
  player. With **Progress** chosen (at the gate or on the Towers screen; Farm
  is the default), a climber at the gate of a tower it has cleared sets off
  in the tower that clear opened, while the player is at the game; a climber
  left alone stays where it is. A tower's first clear holds nothing up for a tab left alone
  (the climbs farm on), but its gate's countdown waits while a player who
  was seen in the last 20 seconds has the clear in front of them; both gate
  views and the welcome-back card show it, with what it opened and a way
  there, until the player puts it away or travels. Travelling asks first in
  words (mid-climb the climb ends where it stood).
- **The towers.** The view zooms from the whole tower into the room the climber
  is in, shown as a framed scene with the combat log, skills and a tower map
  around it. Toggle between the two views at any time. The Twin Fangs is two
  spires joined by rope bridges; its spiders and serpents leave a poison that
  ignores armor and keeps hurting for a few seconds. Regen works against it.
  A deeper tower has tougher enemies and its own materials.
  Each tower has its own look and its own music: the Spire's red roofs and
  torchlight; the Fangs' cold teal stone and rope bridges; the Beacon, a
  lighthouse half sunk in a stormy sea, green-slate and lamplit, with a jetty
  and a gallery walk outside, where the jellies' stings poison too; the
  Ziggurat, an upside-down sandstone pyramid hung on chains under a dusk sky,
  entered at its point and widening up to a throne that spans its top; and
  the Needle, a spike of black glass in a sky with hardly a star left, with
  glass islands reached on bridges of starlight.
- **Tower rules.** The Spire is plain. Every later tower has a rule that
  changes how to build for it, shown on the Towers screen, on the gate card
  and next to the map key:
  - **Twin Fangs, stacking venom.** Up to three poisons run at once, each on
    its own timer; a parried bite leaves none. Health, regen and Iron Will
    carry you.
  - **Drowned Beacon, the sea mends.** Enemies regain 5% of their health a
    second unless seared by Ember Glyph or a Hallowed Bolt, burning
    (Wildfire) or wounded (Rend). A Knight without Rend or a Spellwright
    without Wildfire stalls.
  - **Hanging Ziggurat, the Weighing.** The stat with the most points counts
    25% more, every stat with the fewest 25% less; an even split is left as
    it is. The Character page marks what the scales do. Which lean works differs
    by class, and the wrong one is ruinous.
  - **Starless Needle, echoes.** Every skill on a cooldown fires again a
    moment later at full strength (the same damage, stun, slow, ward or
    heal again), replayed in violet glass; Bulwark's block echoes as a glass shield
    that halves the next hit.

  Rules are part of the simulation, so forecasts count them: the forecast in
  the Upgrades window shows what a change does in the tower ahead. More on the rules, and what forecasts show they do, is in
  `docs/tower-mechanics.md`.
- **The Blood Moon.** Beating the final boss raises the Blood Moon, and
  nothing is taken back. It ends with a final boss of its own: once the
  Blood Needle is cleared, the Unsealed Reborn waits on its summit, the
  first final boss whole again and far stronger. Nothing locks that fight;
  it takes the power of a burning Pentagram and a demon's pact to win, and
  its fall plays the act's ending. Five blood towers (VI to X) open one after another:
  the Blood Spire, Fangs, Beacon, Ziggurat and Needle, the first five again
  deeper, under red light, with their rules and their monsters, every one
  moon-touched (drawn red; the Hunt's perks count against them all). Their
  monsters drop red twins of the pale towers' materials, which buy five more
  bands of gear ranks and tiers, and the level cap rises to 60. The Towers
  screen switches between the two sets. Each blood tower plays its pale
  tower's tune a step lower. The win also gives the Pentagram (a page in
  the Upgrades window): a star with ten places for stones of power, empty
  at first and filled from what the blood towers drop, each stone with four
  coloured shards; a line lights where matching shards meet, and a stone
  burns brighter for each lit line. Five large stones slow the enemies'
  fury, burst the fallen onto the next, bleed out part of every blow,
  grow with every elite slain and cut down the nearly dead; five small
  ones add health, armor, power, speed or crit. Every blood tower can
  drop a stone of every tier, most often its own (I in the Blood Spire to
  V in the Blood Needle), lower ones more often than higher; spare ones grind to dust, which recuts a shard, grafts a
  stone in place of another (keeping its colours) or transmutes one. For soul
  power the moon shows a vision: the best way it finds to lay the stones
  held, to follow or not. With
  every line lit and every stone at a tier, a demon answers and offers
  three pacts (stuns, slows, a wave over the room, more from the large
  stones and more); one is bound at a time with soul power from kills in
  the blood towers, which also rerolls a pact's figures (the new roll is
  shown beside the old, and you keep either; Auto-reroll rolls until one
  is better in every figure, up to 100 rolls, and then asks). Levels past 35 cost three
  times the first set's curve, so they come through all five blood towers.
- **Progress.** Under the build bar, a chart of your last climbs with this
  class in this tower (the last 10, 25, 50 or all of them, up to 200 kept): a
  square for each climb at how far it got, gold for a new best, an amber line
  for the average of the last five, the personal best dashed across, level-ups
  and build changes marked along it, and the forecast for the next climb at
  the right end. Above it the averages over the window (floor, gold and XP per
  minute) against the same number of climbs before; click one to chart it.
  Hover or tap a climb to read it. The newest climbs are listed underneath.
  The chart starts with the first climb made after this was added: earlier
  climbs were never written down.
- **Personal best.** Floors beaten on earlier climbs are tinted on the tower,
  marked in gold on the floor ruler, the floor pips and the room minimap, and a
  dashed gold line flagged "Best" runs above the highest one. The line stays
  where it was when the climb began, so you can see yourself pass it; the log
  and the result at the gate call out a new personal best.
- **Window size.** The layout fills the window. A larger window is not just
  magnified: text and buttons grow only gently, and the extra space goes to a
  bigger stage and panel, with the room and the tower drawn at a larger zoom
  step. Windows smaller than 1420x800 shrink the smallest layout to fit.
  A taller panel shows more rather than leaving a gap: every skill's
  description.
- **Settings.** The cog in the top bar (and a Settings button on the class and
  tower screens) opens a few choices, kept in the browser and untouched by a
  progress reset. **Sound effects** on or off: swings, spells, each enemy's
  attack, blows landing, chests, level-ups, the fall and the clear. **Music**
  on or off, with a **volume** slider: a calm theme at the gate and on the
  menus, a theme for each tower, and a faster one from the moment the climber
  walks in on a boss; it falls silent over a fall or a clear. Sound and music
  are both generated in the browser, so there is nothing to download, and
  they only start after the first click, as browsers require. Music pauses
  while the tab is in the background. **Default view**, Tower or Room: the
  view the game opens on and a climb opens on until the player picks one with the Tower and Room
  buttons; after that the camera stays where they put it, at the gate too.
  **Usage data**, on or off: which screens and buttons are used,
  to improve the layout, sent to the developer (anonymous: a random id for
  the browser and nothing else about the player; `docs/usage-tracking.md`),
  with **Copy log** to send the log along with feedback.
- **Falling.** Defeat sends the climber back to the gate. Level, experience,
  gold, gear and materials are kept, you are paid gold for the floor you reached
  (`10 x (floor - 1) x floor`, more for a full clear), and the next climb
  starts by itself after a short rest (4 seconds at every speed). Nothing
  holds it but meditating.

**Pacing.** The first climbs end on floor 2. Levels and gear upgrades carry the
climber a floor or two further every few climbs. Enemy strength grows by a
fixed factor per floor up to a knee and more gently after it, and the last
two floors of every tower grow more gently still, so the top of a tower is a
slope and not a wall; elites deeper than depth 12 get a little lighter per
floor too. Each tower takes longer than the one before:
the balance bot (a sensible player, not a perfect one) clears the Spire in
about an hour and three quarters, the Fangs in three, the Beacon in five, the
Ziggurat in nine and a half and the Needle in fifteen and a half, some thirty-five hours
of climbing in all, about the same for both classes. Past the second tower
enemies and rewards both grow more gently per floor (`LATE_KNEE` in
`src/game/data/enemies.ts`), so gear bands and levels can keep up, and each
tower has its own tuning on top (`TOWER_TUNE` in `src/game/data/towers.ts`):
the last three hit softer than the plain curve would have them, and the
Ziggurat's and the Needle's enemies have more health, so their fights are
long enough for every stat to count. A new
tower starts fast (the Fangs overlap the top of the tower before, and the
Beacon's first two floors are eased, so the first climb gets a few floors
in) before it slows again. The Beacon is flat from there: its enemies have
twice the health and grow little from floor to floor, so every floor takes
its share of the tower.
The aim is the first tower in one sitting and all five over a week or so of
play that is not all active (`towerHours` in `src/game/progression.ts`;
`npm run balance` warns when a tower falls outside it, and
`node scripts/calendar.cjs` counts the days).

`src/game/balance.test.ts` pins all of this down.

Progress is saved in the browser (`localStorage`); older saves are upgraded
when loaded. A save the game cannot read is never written over: it is kept as
a backup and the game says so, and a save from a newer version is left alone
until the page is reloaded. Only one tab plays at a time; another tab offers
to take over. Settings has **Copy save** and **Load a save** for keeping
progress safe or moving it to another browser. A tab in the background keeps climbing, and up to ten minutes the page
missed are made up for on return by playing them, quickly but without
freezing the page. A longer gap (the game closed, a frozen tab, a sleeping
laptop) is paid for as time away ("Time away" above); a small stamp beside
the save says when the game last saved and last saw the player.

## Code map

[`docs/code-index.md`](docs/code-index.md) lists every file with what it is
for and what it exports, and where to start for the usual jobs. It is made
from the code (`npm run index`; each file's leading comment says what it is
for), and `npm run lint` checks it is current.

The simulation draws all its luck from a seeded generator, so it is repeatable
for a given seed, and it has no DOM dependencies,
so it runs headless in tests. `src/game/balance.test.ts` plays full games with
the bot and checks that a first clear takes a sensible amount of time.

## Phones

A phone held upright gets a layout of its own (`portrait` in
`src/ui/stage.ts`): one column 440 design pixels wide, scaled to the phone's
width. The room is drawn at half size across the top, with the gate or the
fight's bar and the feed under it; the panel (the forecast and Upgrades
first, then the climber and the chart) scrolls under the room. The Upgrades
window has its pages as tabs along the top, each page one column, with
buttons a thumb can press (44 CSS pixels and more). Meditation shows its
scene as a band over the goals and the answer, and the Towers screen is a
list. A tablet held upright gets the same column, wider rather than with
bigger type (a design pixel is at most 1.5 CSS pixels there). A phone on its
side (a window under 500 CSS pixels tall) gets the same parts side by side
(`side`): the stage on the left at the column's width and the panel scrolling
on its right, and the Upgrades window keeps its pages down the left. A tablet
on its side keeps the wide layout, where on a touch screen the small buttons
have a slightly bigger hit area.

The page never moves under the game: it is pinned, a double tap does not
zoom, and the window's size is read again a few times after it changes,
since a phone that is turned reports its old size first.

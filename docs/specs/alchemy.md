# The alchemist, and one pace across the whole game

**Status: Building** (the owner's direction, 2026-12-12; built on branch
`claude/project-thread-a0xd2s`, off the Blood Moon playtest branch, not merged).

## Why

The owner, after the Blood Moon playtest (its final report, open calls 1 to 6):

> Make progression feel smooth and properly paced for an idle game: you are
> always working on your character's power, without stages where you can go
> away, come back and skip a large part of the game. In the Blood Moon the
> Pentagram has lots of small steps to work toward; we want something like it
> for phase 1. A consumable source of power that uses experience and gold
> would fix both pile-ups: bought, stored, and when used it boosts your power
> for a while. Maybe an alchemist that spends gold to condense experience into
> condensed knowledge, a reagent with other tower drops to make potions.

And: under the Blood Moon, the time warp should let the player go back in time
to farm phase 1 materials for them, which makes the warp interesting there too.

What was wrong, measured (Blood Moon options paper, `round2/owner-options.md`):
set two pays about four times what its levels and training cost, so the bot
reaches level 60 in the Blood Ziggurat and spends half the set at the cap with
0.7 to 1.9 billion experience banked; players held up to 4.8 billion and 500
million gold. Nothing took it. A next set priced on the same curve would have
sold a whole set's levels at its door.

## Requirements

### The alchemist

- **A1 (must).** The alchemist opens with the climber's first clear (the first
  tower) and is a page of the Upgrades window. Nothing of it shows before.
- **A2 (must).** *Condense*: experience and gold become **knowledge**. One
  knowledge costs the experience of `KNOW_KILLS` and the gold of
  `KNOW_GOLD_KILLS` ordinary kills at the climber's frontier (its deepest floor
  in the newest tower it has entered; `frontierKill`). So its price follows
  what the climber earns, in every set, and farming an old tower does not make
  it cheaper. Knowledge keeps `KNOW_SHELF` at most.
- **A3 (must).** Five **recipes**, one per first-set tower (`POTIONS`), each
  brewed from one knowledge and a common of its tower (the Spire's Hide, the
  Fangs' Fang, the Beacon's Shell, the Ziggurat's Sunstone, the Needle's Void
  Silk). A recipe is known once its tower is reached. A potion goes on the
  shelf (`POTION_SHELF` of each at most).
- **A4 (must).** Drunk, a potion gives its share of one thing (health, power,
  armor, speed, or skill damage) for `POTION_SECONDS` of climbing. It runs only
  while the climber climbs (live, the tab left open, or the game closed), never
  at the gate. Drunk while one works, the time adds up. Kinds stack; one kind
  does not stack with itself.
- **A5 (must).** **Keep up**: a recipe kept up drinks the next from the shelf
  when one runs out, live and away. This is what makes the shelf a store for
  time away. A shelf that runs dry only pauses it: the next bottle to stand
  there is drunk as the climb goes on.
- **A6 (must).** **Mastery**: every brew counts toward its recipe's mastery;
  each mastery makes its potions `MASTERY_STEP` of their strength stronger, the
  next coming after twice the brews (4, 12, 28, 60, ...), up to `MASTERY_MAX`.
  The small steps that keep coming in both sets.
- **A7 (must).** Time the game did not play through spends the potions as an
  open tab would (`tickPotions`), and pays the part of the stretch they cover
  at what climbs with them bring and the rest at what climbs without bring
  (`payAbsence`). Closing the game stays neither better nor worse.
- **A8 (must).** Potions are plain data on the climber (`c.alchemy`), so
  forecasts and meditation count the potions working with no special case;
  `heroStats` reads them through `potionPowers` (the alchemy's `rev` is an
  input).
- **A9 (must).** The bot brews only from what nothing else of its wants
  (experience once every level and training is bought, gold beyond
  `goldNeeds`, materials beyond `gearNeeds`), so set one's pacing is as before
  and set two's pile goes to potions.

### Back in time

- **A10 (dropped 2026-12-13).** A warp spent in a first-set tower under the
  Blood Moon went back in time and multiplied its commons. The owner removed
  it: climbers travel freely between the sets, so the warp is not tied to
  set one.

### One pace

- **A11 (must).** A step between the sets: every level past the first set's
  cap costs `MOON_XP_STEP` times the curve, so set two's levels come through
  all five blood towers and a pile carried to a set's door buys a few levels,
  never a set's worth.
- **A12 (must).** Nothing past a cap is wasted: crit past `MAX_CRIT` makes
  crits hit harder (`CRIT_OVER` of a hit a point, on the Hunt's Killing Blow
  too), haste past `HASTE_CAP` becomes skill damage (`HASTE_OVER`).
- **A13 (must).** A pact's reroll is offered beside the roll it has and kept
  or dropped by the player (`keepRoll`, `dropRoll`), so a reroll never loses a
  good roll.
- **A14 (should).** A stone's power grows faster than its tier
  (`STONE_TIER_POWER`), so each tier found is worth finding.
- **A15 (must).** `scripts/calendar.cjs` reports the biggest return: the most
  of a set, in towers, that one absence and the first 20 minutes back moved
  the climber on. Small is the target.
- **A16 (must).** Brewing takes time (the owner's call, 2026-12-13: "a
  reasonably significant amount of time", then "1 hour to brew 1 potion",
  with brewing several at once later). A brew is paid when set and goes to
  a still that works one brew at a time, in order, `BREW_SECONDS` each (an
  hour, twice a potion's working time), at most `BREW_QUEUE` waiting. The still runs in
  game time in every step, at the gate too, and through the whole of a time
  away whether the climber climbs or not (`tickBrews`). Its mastery and the
  shelf count a brew once it is done; the shelf's limit counts those
  brewing. `BREW_SPEED` and `BREW_STILLS` (brews made at the same time) are
  the dials upgrades to come will raise.
- **A17 (must).** Condensing takes time too (the owner's call, 2026-12-13:
  "20 minutes should be fine"). Experience and gold are paid when set; the
  knowledge comes one at a time, `CONDENSE_SECONDS` each, live, at the gate
  and away (`tickCondense`, with the still in `tickAlchemy`). The shelf's
  limit counts what is condensing.
- **A18 (must).** Drinks for what a climb brings (the owner's ask,
  2026-12-13): the Gatherer's Elixir (common drops, `drops`: a chance past
  one is a second drop, rares untouched), the Tincture of Insight
  (experience, added beside wisdom in `gainXp`) and the Scarab Gilt Elixir
  (kill and floor gold, beside luck), each from two commons of one tower. A
  knowledge costs about a third of what a potion's half hour brings, so
  insight turns gold into experience and gilt experience into gold, a little
  ahead of even and more with mastery: they do not feed the piles. Time
  away pays the share they cover with them and the rest without, commons
  included.
- **A19 (must).** The recipe book (the owner's ask, 2026-12-13): the
  alchemist knows no recipe at first. Up to `RESEARCH_SLOTS` batches of
  `RESEARCH_BATCH` of the first towers' commons (`researchMats`) are put
  into research, paid at once, for `RESEARCH_SECONDS` a batch (live, at the
  gate and away, `tickResearch`), and every recipe made only of materials
  researched together is then in the book (`discoveries`), whatever else
  was in. A recipe has a kind (potion, tincture or elixir), and the book
  shows an unknown one by its kind, its count of materials and its tower.
  Old saves: a climber whose alchemy is from before the book keeps every
  recipe it could brew then (the first five, those of the towers it had
  reached); the three new drinks are researched like any. A climber who
  never used the alchemist starts with an empty book.

- **A20 (must).** Research is its own tab and remembers (the owner's ask,
  2026-12-16: "so that we can see which things we researched and which
  things we have not"): the alchemy keeps the materials ever studied
  (`studied`) and a journal of the last `JOURNAL_KEPT` researches with what
  each found (`journal`). A save from before it counts the materials of the
  recipes it knows as studied (`repairAlchemy`). The tab lists each tower's
  researchable drops under the tower's name, each in a box of its rarity's
  colour (A22), ticked once researched.
- **A21 (must).** Additions (the owner's call, 2026-12-16): what only a
  first-set tower's chests hold can be researched, whatever it is studied
  with, and is then an addition (`ADDITIONS`). Set on a recipe
  (`setAddition`, one a recipe), every next brew takes `ADD_COST` of it more
  and the bottle carries a second effect while it works: Sealing Wax the
  bottle lasts `ADD_LASTS` longer, Antivenom `ADD_HEALTH` health, Whale Oil
  `ADD_CRIT` crit chance, Myrrh `ADD_HASTE` skill haste, Moon Prism
  `ADD_GOLD` gold. A bottle with an addition is drunk before a plain one;
  the same addition in several potions counts once. Bottles already brewed
  keep what they have.
- **A22 (must).** Rarity is a table (`KIND_RARITY`, `rarityOf` in
  `data/gear.ts`): common, uncommon (chest finds), rare, epic (boss drops),
  legendary (none yet), shown grey, silver, gold, purple and red. How long a
  find takes is never shown on the alchemist's page.
- **A23 (must).** The alchemist's finds (the owner's go, 2026-12-16: new
  materials made for the alchemist, so no gear price or pacing pin moves).
  Each first-set tower has a rare, an epic and a legendary find (`FINDS` in
  `data/gear.ts`). They come with the time climbed in their own pale tower,
  not kill by kill (`tickFinds`: each find waits its own time, drawn evenly
  round `FIND_RARE_HOURS` 2, `FIND_EPIC_HOURS` 12, `FIND_LEGEND_HOURS` 72
  by `FIND_SPREAD`, so never later than twice the usual wait; on the
  alchemy's own luck; the time counts at what it earns, so time away brings
  them at its rate, `payAbsence`). Only the game itself finds them (`g.away`
  set): a forecast, the bot and a time away's sample never do. A rare keeps
  coming; an epic or a legendary comes once and never again once held or
  researched. Research takes one of a find (`batchOf`).
- **A24 (must).** What they give. A rare is a stronger addition
  (`ADD_RARE_*`: experience, power, armor, speed, skill damage), one of it a
  brew. An epic teaches a recipe found no other way (`key` on the recipe:
  crit, skill haste, health with armor, gold with experience, power with
  skill damage; brewed from that tower's commons). A legendary gives
  something that lasts (`BOONS`, `hasBoon`: one more still, bottles last
  `BOON_LASTS` longer, the still brews `BOON_BELLOWS` faster, potions are
  `BOON_POTENCY` stronger, knowledge costs `BOON_THRIFT` less).
- **A25 (must).** On the page a find stands in its tower's row in its
  rarity's colour, as "?" until the climber has held one; an epic's recipe
  is listed unknown in Research and has no line among the potions until it
  is found; Research lists what lasts. A find is told in a toast, and by the
  away notice with the other materials. No find time is shown anywhere.
- **A26 (must).** Moon forms (the owner's pick, 2026-12-20: "both: blood
  brews and steeping"). Every recipe has a moon form (`bloodVigor` for
  `vigor`; `MOON_IDS`, `moonOf`, `paleOf`; `pale` on the `PotionDef`),
  `MOON_POTENCY` (1.5) times as strong, brewed like any recipe from the
  blood twins of its reagents (`TWINS`) and a knowledge. It is found by
  researching those twins once its pale recipe is in the book (`discoveries`;
  the blood towers' twins a moon form takes are reagents, `researchMats`),
  and an epic find's recipe has one too. A pale bottle on the shelf can be
  steeped into its moon form (`steep`, `steepCost`, `steepProblem`): the
  bottle, `STEEP_SHARE` of a moon brew's twins (rounded up), no knowledge,
  `STEEP_TIME` of a brew's time at the still; a plain bottle is taken first
  and an addition goes with the bottle. The two forms share one mastery
  (`masteryOf`; a steeped bottle was counted when it was brewed pale) and
  never stack: while the moon form works the pale one waits, its time
  untouched (`potionWaits`), and goes on after. On the page a moon form's
  line stands under its pale one on a blood-dark ground, with Steep beside
  Brew, only once the Blood Moon has risen and the pale recipe is known; an
  unknown one names its twins. Research lists the blood towers' twins under
  the pale towers. The bot brews no moon form, so no pin moves.
- **A27 (must).** The blood towers' finds (the owner's ask, 2026-12-20:
  "make sure the blood towers also have rare epic and legendary materials").
  Each blood tower has a rare, an epic and a legendary find of its own
  (`FINDS`), on the same times and rules as the first set's (A23). A rare
  is an addition of its pale twin's kind, `ADD_BLOOD_RARE` (1.5) as large.
  An epic teaches a recipe of its own, of two effects, brewed from its blood
  tower's commons (`BLOOD_IDS`: Toll of Ruin, power and crit; Brood Sight,
  speed and skill haste; the Drowned King's Draught, health and skill
  damage; the Umbral Cordial, experience and stones; the Moonheart Elixir,
  power and armor); it has no moon form. A legendary gives something for
  good that the first set's do not (`BOONS`): the Blood Moon's potions
  (moon forms and these recipes, `ofTheMoon`) `BOON_MOONBREW` stronger, a
  shelf `BOON_SHELF` bigger (`shelfMax`), steeping at `BOON_STEEP` less of
  twins and time, brews counted `BOON_MASTERY` times toward mastery, and
  knowledge made `BOON_CONDENSE` faster (`condenseSeconds(c)`). The page
  lists the blood towers' additions, recipes and gifts only once the moon
  has risen.

- **A28 (must).** Research tiers (the owner's ask, 2026-12-19): every
  material has a research gauge in `RESEARCH_TIERS` (3) tiers. A research is
  one pass for each material in it; the first tier takes `RESEARCH_PASSES`
  (3) passes and each later one `RESEARCH_PASSES_STEP` (1) more (3, 4, 5).
  A material teaches when its first tier is full (`researchedMats`): a
  recipe once every reagent's first tier is full, studied together or not
  (the old rule asked for them together); a chest find or a rare find its
  addition; an epic its recipe; a legendary its gift. Each tier past the
  first makes what it teaches `RESEARCH_TIER_POTENCY` (7.5%) stronger: a
  potion by its reagents' average (`researchBonus`), an addition by its own
  (`additionSize`). A rare find fills a tier a pass; an epic or a legendary
  has one tier of one pass (they come once). A pass is 3 of a material over a
  third of the old time (`RESEARCH_BATCH` 3, `RESEARCH_SECONDS` 600), so a
  first tier costs about what one research did (9 and 30 minutes, was 10
  and 30); tiers II and III are extra. A research may be paid for several
  passes at once (`research(c, mats, times)`, `more`): the bot puts in every
  pass a first tier still takes, as a player with Repeat on does. Repeat (`setRepeat`) puts the same
  materials in again when a research ends, live and away. A save from
  before the tiers starts every material it studied, and the reagents of
  every recipe it knows, at tier I.
  A blood tower's twins and finds that research takes have gauges too.

## Open questions

- Meditation does not weigh potions yet (it weighs what is bought for good).
  A potion is a choice of the moment, and the page says what each gives.
  Worth adding as a row if players ask which to drink.
- The Demon Hunter still starts with nothing (Blood Moon open call 6): progress
  per climber is the owner's rule. The alchemist does not change it.

## Progress log

- 2026-12-12: crit and haste overflow, keep-or-drop rerolls, the alchemist
  (simulation, absence, bot, page, usage), back in time, `MOON_XP_STEP`,
  `STONE_TIER_POWER`, the calendar's biggest return.
- 2026-12-12: measured. `scripts/blood.cjs` from the win (game hours to clear
  set two, target 52.5): Knight 47.5 to 48.3, Spellwright 48.7 to 49.0,
  Hunter 32.4 to 27.9 (`MOON_XP_STEP` 3, `STONE_TIER_POWER` 1.2, bot brewing).
  Set one's balance report is unchanged. The calendar's biggest return in
  set two: 0.92 to 1.33 towers before, 0.75 to 1.25 after (ISSUES.md).
- 2026-12-13: A16, the still (simulation, absence, bot, page, tests); an
  hour a brew and `BREW_STILLS`. A17, timed condensing. A18 and A19, the
  drinks for drops, gold and experience, and the recipe book.
- 2026-12-16: the page laid out to be read at a glance (the owner's ask after
  the idle audit: "hard to understand at a glance"; three mockups, the shelf
  built). No rule or number changed. Three stations along the top in the
  order things flow (knowledge, the still, the recipe book); a shelf of tiles
  that show only a potion's state (what it gives, how many are held, a bar
  while it works); one panel for what is picked, which holds every button.
  An unknown recipe is a tile and research starts from it, with its tower's
  materials and what is held of each. Keep up is a switch; a cost is red,
  with what is held, only while it is short. On a phone held upright the
  panel opens under the picked tile's row.
- 2026-12-16 (later): the page rebuilt as "the lane" (the owner found the
  shelf better but "not very intuitive"; a UI expert's diagnosis: it was laid
  out by kind of thing, not along a bottle's path). A20 to A22 built: the
  Research tab with its journal, additions from chest finds, the rarity
  table. Measured with `simulate` on 13 of the idle audit's saves, 100 climbs
  each, an addition beside the same potion without it: Antivenom +0.5 to
  +8% depth (a Draught of Vigor: +0 to +18%), Whale Oil -0.2 to +4.7%
  experience a minute (a Fang Tonic: +6 to +13%), Myrrh 0 to +1.5%
  experience a minute with depth too noisy to call, Moon Prism +7 to +9%
  gold a minute (the Gilt Elixir gives 30%). Each a quarter to a half of a
  potion in its own field; the dials are left at their first values. Not
  built: the find times the owner picked for rarer drops (uncommon 15
  minutes, rare 2 hours, epic 12 hours, legendary 3 days of farming the
  right tower) and any new rare, epic or legendary material for the
  alchemist; both change the drop economy and wait for the owner's choice of
  which drops they are (ISSUES.md).
- 2026-12-16, the alchemist's finds (A23 to A25) built on the owner's go:
  fifteen finds, five stronger additions, five recipes, five lasting gifts,
  the Research tab's boxes, the toast. Checked: the bot's golden
  fingerprints all match (finds never come in a forecast or for the bot),
  the test suite, the page pressed at the usual sizes with a save given
  finds by hand. Measured with `simulate` on 7 of the idle audit's saves,
  100 climbs each (project files, `alchemist-redesign/measure/
  finds-effects.log`): King's Venom about a Fang Tonic (+8 to +12%
  experience a minute), Sun Resin about a Sunfire Elixir (+4 to +6%),
  Grave Dust +12% experience, Ambergris +5 to +10% depth, Stardust under 2%
  (as the Starless Philter itself measures here); the new recipes: Keen +5
  to +7% experience a minute, Quick +6 to +31% depth, Bulwark +12 to +20%
  depth before the hunt, Fortune +20% experience and +15% gold, Eclipse +7
  to +8% experience a minute. Find times, the game stepped 40 hours in the
  Beacon: 20 rares (one about every 2 hours of climbing), the epic at hour
  22. Not measured: the lasting gifts, a whole game with all of it working,
  a find arriving in a browser (the wait is hours).
- 2026-12-20: A26 built (moon forms and steeping). Checked: the test suite
  (seven new tests), the bot's golden fingerprints against main, the page at
  1420x800, an iPhone 13 upright and on its side with an audit save at the
  Blood Beacon. Not measured: what a moon form is worth in a climb (sized as
  half again a pale potion), whether the blood twins it takes run short
  beside the gear's bands VI to X (the bot does not brew it, so the economy
  figures do not count it).
- 2026-12-20: A27 built (the blood towers' fifteen finds). Checked: the test
  suite (870, six new), golden fingerprints against main (all 69 match:
  finds never come for the bot), the Research tab and the lane with a save
  given blood finds by hand. Not measured: what the five blood recipes and
  five gifts are worth in a climb (sized beside the first set's).
- 2026-12-19, research tiers (A28; merged after A26 and A27) built on the owner's ask, with the Research
  tab's gauges (a segment a tier on every material), tiers on the recipes,
  additions and journal, a found recipe that picks its reagents when
  pressed, a clear button, each pick's next pass, and Repeat; the alchemist
  moved before the Timewarp in the Camp tab. Checked: the test suite, set
  one's pacing pins (all hold; set one totals within 1 to 3% of main on the
  pins' seeds), the page at desktop and phone sizes. Full `npm run
  pacing`: main holds all 72 pins; the branch at 4 a pass with the bot's
  passes one a gate broke 5 (the bot learned recipes three climbs late), at
  3 a pass with the bot's passes at once 2: the Spellwright's hunt (+24%
  on the pins' 4 hunts) and her Blood Ziggurat level (-5.3%, band 5%). The
  hunt moves with any change to research timing (the old rules with
  research merely faster moved it from +13.5% to +15.0%); on 12 hunts the
  branch is +14.7% and main +16.5%, so it is luck on 4 seeds.
- 2026-12-22, A5 mended: a recipe kept up whose shelf had run dry stayed off
  for good, though its switch said On and new bottles stood there (76 of 80 bot saves
  that keep a potion held such bottles). It drinks again now (`keepUp`), in the
  game itself and for time away. The bot and the forecasts play as before:
  all 69 golden fingerprints match.

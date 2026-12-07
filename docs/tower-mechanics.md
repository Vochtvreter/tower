# A rule for each tower

The four recommended rules are built (see "What was built" at the end, which
also says where the numbers ended up and what forecasts showed). The
alternatives below are still only ideas.

## The idea

**Tower I stays raw.** The Crooked Spire has no rule of its own: it is the
baseline where the four stats do exactly what the README says, and where a
new player learns them. A spread-out build works fine there, and that is
right for a first tower.

**Towers II to V each change how you build, one layer at a time.** The Fangs
and the Beacon each bend one stat's job (health, then power). The Ziggurat
changes how stat points work, and the Needle changes how skills work, so the
last two towers ask for a rebuild rather than a nudge:

| Tower | Rule | Stat it favours | Stat it weakens | Items up | Items down | Skills up | Skills down |
| --- | --- | --- | --- | --- | --- | --- | --- |
| II Twin Fangs | Venom (stacking) | Health | Armor | Mossweave Robe, Antivenom Vial, Buckler, Windcloak | Tower Shield, Runed Aegis | Iron Will, Siphon Verse, Second Wind | Riposte, Ward Page |
| III Drowned Beacon | The sea mends | Power | Health | Greataxe, Runed Aegis, Ember Grimoire | Ward Codex, Mossweave Robe | Rend, Wildfire, Meteor Verse | Executioner, Quickened Ink |
| IV Hanging Ziggurat | The Weighing | The stat you put most points in | Every stat you put fewest in | Kinds whose cost falls on the stat you give up | Kinds that cost the stat you lean on | (none: it weighs points) | |
| V Starless Needle | Echoes | Speed | Crit (relatively) | War Horn, Focus Orb, Ember Grimoire, Quick Band | Storm Folio | Timed skills, a little (Meteor Verse) | Storm Canto, a little |

Each rule needs more than one answer: a stat, an item kind and a skill pick
should each help, so a player can lean into the tower without throwing away
the build they have.

This is aimed straight at the oldest open issue (ISSUES.md: an even split of
points is always close to the best). The goal is that in the quarter-split
forecasts the best split in each later tower leans clearly towards that
tower's stat, and the even split falls at least 1.5 rooms behind. It also
gives the tree reset (cheaper at each tower's first clear) and the gold to pay
for it a real job: a new tower is the moment to rebuild.

## II. The Twin Fangs: health. Venom, stacking

Venom already ignores armor. Two changes make it shape a build:

- **Bites stack**, up to three poisons at once, each with its own timer, so a
  long fight against spiders compounds the way fury does.
- **A hit that never lands leaves no poison.** Hits avoided (Buckler,
  Windcloak), Bulwark blocks and parried hits do not poison.

What it does to a build:
- Health carries you through poison, and regen (Mossweave Robe, Antivenom
  Vial) wears it down. Points move from armor to health.
- Avoid becomes worth more than armor here: a dodged bite is a bite with no
  poison.
- Iron Will (halves poison) and Siphon Verse (heals through it) lead their
  rows; Riposte and Ward Page fall behind.

Alternative: **Webs.** A spider's bite sometimes webs you, slowing your swings
by a third for 3 seconds. Speed and haste shrug it off.

## III. The Drowned Beacon: power. The sea mends

Enemies standing in the flooded rooms regain 3% of their health every second.
A burn (Ember Glyph, Wildfire) or an open wound (Rend) stops the mending
while it lasts. The Brine Crabs' heavy armor already pushes the same way.

What it does to a build:
- A slow fight never ends. Power, big hits that punch through the crabs'
  armor (Greataxe, Runed Aegis, crits, Meteor Verse) and damage over time win
  here.
- A turtle build (Ward Codex, health stacking, Tower Shield reflect) stalls:
  surviving longer does not help when the enemy heals.
- Rows split by tower: Rend over Executioner (the wound stops the mending),
  Wildfire over Quickened Ink (the burn does), Meteor Verse over Storm Canto.

Alternative: **The Tide.** The water rises and falls on a 30-second cycle you
can see on the room's floor. At high tide your speed counts 25% lower; at low
tide the crabs' armor is halved. Speed gets unreliable, so power is the
steady answer. It is the same direction and more to show in the room, so try
the mending first.

## IV. The Hanging Ziggurat: points. The Weighing

The Ziggurat weighs your heart, on scales that hang upside down like the
tower. Only stat points are weighed, not gear:

- The stat with the **most** points counts **25% more**, in full (items
  included).
- Every stat that shares the **fewest** points counts **25% less**.
- A tie for most tips nothing, and an even split is left as it is. Leaning on
  one stat and spreading the rest evenly weighs all the rest down, so a lean
  means choosing what to give up.

What it does to a build:
- The even split, which is never far from the best anywhere else (ISSUES.md),
  is the one build that gets nothing here. Every other build has to answer
  two questions: what do I lean on, and what do I give up?
- Both classes have real answers, and they differ (measured, see "What was
  built"): the Knight does best leaning on armor and giving up power, the
  Spellwright leaning on speed and giving up armor (which also makes the
  Ember Grimoire's, Storm Folio's and Windcloak's costs cheap). Giving up
  speed is a disaster for either.
- Item costs become part of the plan: put the costs on the stat you give up.
- Points move freely, so this is a rebuild at the gate, not a new climber.
  The build planner shows which stat the scales favour and which they weigh down,
  as a fact about the tower, not as advice.

Alternatives:
- **Upside down.** The tower hangs upside down, and so does fury: enemies
  arrive at full fury and calm down over the fight. The opening seconds are
  the danger, so a ward on entering (Ward Codex), Bulwark, Shield Bash,
  Glacial Tomb, armor and health win; racing to a quick kill matters less,
  and regen works again because long fights get safer. A strong second
  choice: it flips the game's core rule for one tower.
- **Offerings.** Altars at the gate take gold for a blessing that lasts one
  climb, each a trade like an item kind: +20% power for −10% armor, and so on.
  A fifth "slot" to build, and a use for the gold that piles up (ISSUES.md).
  Could also become a feature of every later tower rather than one rule.

## V. The Starless Needle: skills. Echoes

The black glass echoes. Every skill on a timer fires a second time, a moment
later, at half strength: half the damage, half the stun or slow, half the
ward or heal. Passive skills, which never fire, do not echo, and neither do
skills that come with hits (Cleave, Storm Canto): echoing Cleave on top of
the Knight's cooldown skills made the Needle a stroll for him.

What it does to a build:
- Skills are worth half as much again, so whatever brings them back sooner
  is too: speed (through `tempo`), War Horn, Focus Orb, Quickened Ink, and
  the Ember Grimoire's spell power.
- Most skill rows have one timed and one passive skill, so the Needle was
  meant to tip them towards the timed one. Measured, it mostly lifts every
  build instead: Meteor Verse closes on Storm Canto, but Siphon Verse stays
  ahead of Ward Page (echoed hits leech too) and Second Wind's lead over
  Unbroken does not grow.
- Gear that only makes basic hits better (Storm Folio's crits) falls behind
  skill gear.
- A spectacle for the last tower: every skill's effect replays in violet
  glass a beat later.

Alternatives:
- **The void's pull.** Everything you carry weighs double: every item kind's
  cost is doubled (still capped at half a stat). Wearing four kinds with
  effects gets expensive, so it becomes a choice between fewer effects and
  piling all the costs on one stat you give up. Strong, simple and tied to
  items, the natural lever. It pushes towards leaning on one stat like the
  Weighing does, so it suits the Needle only if the Ziggurat gets another
  rule.
- **Freed Stars.** Every kill frees a star, +1% power for the rest of that
  climb, lost when you fall. Momentum inside a climb; it changes the feel
  more than the build, so it could ride along with either rule.

## What was built

All four recommended rules, as `rule` on each tower and `TOWER_RULES` in
`src/game/data/rules.ts`, played in `src/game/combat.ts` (and `stats.ts` for the Weighing), so forecasts, the planner and
the balance bot all see them. The Spire has none.

- **Stacking venom (Fangs).** Up to `VENOM_STACKS` (3) poisons at once, each
  with its own timer; a parried bite leaves none (dodged, blocked and warded
  ones never did).
- **The sea mends (Beacon).** `MEND_RATE` (5%) of an enemy's health a second,
  half for a boss; held off by an open wound (Rend), a burn (Wildfire), or
  `SEAR_TIME` (4.5 s) after an Ember Glyph. 3% with a 3 s sear barely slowed
  anyone, since Ember Glyph and Rend hold it off most of the time. At 2 s
  after the gear rework the Spellwright took three times as long as the
  Knight here, and at 3.5 s every point in speed (more glyphs) beat an even
  split.
- **The Weighing (Ziggurat).** The stat with the most points counts `WEIGH`
  (25%) more if no other stat ties it, and every stat that shares the fewest
  counts 25% less; an even split is left alone. The first version only
  weighed down a lone lightest stat, which let "one stat up, the rest even"
  dodge the cost.
- **Echoes (Needle).** Every skill on a cooldown echoes `ECHO_DELAY` (0.6 s)
  later at `ECHO_SHARE` (half) strength; Bulwark's block echoes as a glass
  shield that halves the next hit. Cleave was meant to echo too, but on top
  of the Knight's many cooldown skills it made him clear the Needle in half
  the Spellwright's time, so skills that come with hits (Cleave, Storm Canto)
  do not echo.

What forecasts show (bot-played saves, 60 climbs each, depth in rooms, the
rule on / off):

| Where | Choice | Rule on | Rule off |
| --- | --- | --- | --- |
| Beacon, Knight | Rend / Executioner | 6.1 / 2.3 | 6.3 / 5.8 |
| Beacon, Spellwright | Wildfire / Quickened Ink | 8.3 / 5.3 | 8.2 / 8.0 |
| Needle, Spellwright | Ward Page / Siphon Verse | 4.6 / 7.1 | 3.8 / 6.0 |
| Needle, Spellwright | Meteor Verse / Storm Canto | 6.9 / 7.1 | 5.0 / 6.0 |
| Needle, Knight | Second Wind / Unbroken | 12.3 / 10.9 | 6.6 / 4.7 |
| Fangs, Knight | even / health-heavy / armor-heavy split | 8.7 / 8.7 / 5.5 | 9.1 / 9.0 / 5.7 |

And playing the Ziggurat with each lean (bot, two seeds, minutes to clear):
the Knight takes 270 to 320 with an even split, 160 to 200 leaning on armor
and giving up power, and over 720 if he gives up speed; the Spellwright 320
to 440 even, 140 to 170 leaning on speed and giving up armor, and over 720 if
she gives up speed.

So:
- The Beacon and the Ziggurat do what they were meant to: one skill in a row,
  or one lean, decides the tower.
- The Needle's echoes mostly lift every build (2 to 6 rooms) rather than
  tipping rows: Siphon Verse stays ahead of Ward Page, because echoed hits
  leech too. Meteor Verse does close on Storm Canto.
- Stacking venom makes the Fangs harder (about 20 minutes a class) but barely
  moves the best point split.

ISSUES.md has these as open items.

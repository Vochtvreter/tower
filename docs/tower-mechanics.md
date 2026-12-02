# A rule for each tower (brainstorm)

Ideas, not built yet.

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
| IV Hanging Ziggurat | The Weighing | The stat you put most points in | The stat you put fewest in | Kinds whose cost falls on the stat you give up | Kinds that cost the stat you lean on | (none: it weighs points) | |
| V Starless Needle | Echoes | Speed | Crit (relatively) | War Horn, Focus Orb, Ember Grimoire, Quick Band, Greataxe | Storm Folio | Second Wind, Bulwark, Ward Page, Meteor Verse, Rend | Unbroken, Last Stand, Siphon Verse, Storm Canto, Executioner |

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
- The stat with the **fewest** points counts **25% less**.
- Where stats tie for most or fewest, the scales do not tip: an even split
  gets nothing and loses nothing.

What it does to a build:
- The even split, which is never far from the best anywhere else (ISSUES.md),
  is the one build that gets nothing here. Every other build has to answer
  two questions: what do I lean on, and what do I give up?
- Both classes have real answers. A Knight can lean on armor and give up
  speed (Tower Shield's cost then lands on a stat he no longer cares about),
  or lean on health for the Fangs' habits. A Spellwright can lean on power
  and give up armor, which also makes the Ember Grimoire's, Storm Folio's and
  Windcloak's costs cheap.
- Item costs become part of the plan: put the costs on the stat you give up.
- Points move freely, so this is a rebuild at the gate, not a new climber.
  The Build tab shows which stat the scales favour and which they weigh down,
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
ward or heal. Passive skills, which never fire, do not echo. Cleave (every
4th hit) counts as a timed strike here, so the Knight's own skill echoes as
the Spellwright's Ember Glyph does.

What it does to a build:
- Skills are worth half as much again, so whatever brings them back sooner
  is too: speed (through `tempo`), War Horn, Focus Orb, Quickened Ink, and
  the Ember Grimoire's spell power.
- Most skill rows have one timed and one passive skill, so the Needle tips
  them: Second Wind over Unbroken, Bulwark over Last Stand, Rend over
  Executioner, Ward Page over Siphon Verse, Meteor Verse over Storm Canto.
- Gear that only makes basic hits better (Storm Folio's crits) falls behind
  skill gear. The Greataxe holds up: a faster Cleave echoes more often.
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

## How it would fit the code

- A `rule` id on `TowerDef` in `data.ts`, read by combat in `sim.ts`. It is
  tower data, so forecasts and the planner pick it up with no changes, and
  the simulation stays repeatable for a seed.
- The rule is stated plainly on the gate card and the Towers screen ("Healing
  is halved for a while after a mummy's hit; wards are not healing"). The UI
  states the rule and never says what to build: choosing is the player's job
  (CLAUDE.md, Items).
- The bot gets a per-tower stat order and per-tower picks (`BOT_PICKS` already
  has a slot per tower), and needs to reset the tree on reaching a new tower,
  or it will play every tower with its Spire build and the pacing test will
  hide what the rules do.
- After each rule: the quarter-split sweep for that tower (the best split
  should lean to its stat), both skills of each row against each other in
  that tower, and the pacing test.

## Order to try them in

1. **Stacking venom (II).** Small, and the answers already exist.
2. **The Weighing (IV).** A few lines in `heroStats`, plus showing it on the
   Build tab; the most direct hit on the even-split issue.
3. **The sea mends (III).** Needs the burn and wound checks in combat.
4. **Echoes (V).** A queue of half-strength repeats in combat, and an echo
   for each skill's effect on the canvas: the most work, and the most to
   watch.

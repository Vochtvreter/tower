# A rule for each tower (brainstorm)

Ideas, not built yet.

## The idea

**Tower I stays raw.** The Crooked Spire has no rule of its own: it is the
baseline where the four stats do exactly what the README says, and where a
new player learns them. A spread-out build works fine there, and that is
right for a first tower.

**Towers II to V each bend one stat's job**, so the best way to build moves
from tower to tower. Each later tower champions a different stat, weakens
another, and lifts some item kinds and skills over others:

| Tower | Rule | Stat it favours | Stat it weakens | Items up | Items down | Skills up | Skills down |
| --- | --- | --- | --- | --- | --- | --- | --- |
| II Twin Fangs | Venom (stacking) | Health | Armor | Mossweave Robe, Antivenom Vial, Buckler, Windcloak | Tower Shield, Runed Aegis | Iron Will, Siphon Verse, Second Wind | Riposte, Ward Page |
| III Drowned Beacon | The sea mends | Power | Health | Greataxe, Runed Aegis, Ember Grimoire | Ward Codex, Mossweave Robe | Rend, Wildfire, Meteor Verse | Executioner, Quickened Ink |
| IV Hanging Ziggurat | Embalming, and swarms | Armor | Health (healing) | Tower Shield, Runed Aegis, Ward Codex | Blood Psalter, Mossweave Robe | Ward Page, Mirror Page, Bulwark, Last Stand | Siphon Verse, Second Wind, Lifebind |
| V Starless Needle | Starless, and glass | Speed | Power (big hits) | Quick Band, War Horn, Buckler | Storm Folio, Greataxe | Storm Canto, Quickened Ink, Frost Script | Meteor Verse, Wildfire's crit, Executioner |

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

## IV. The Hanging Ziggurat: armor. Embalming, and swarms

- **Embalming.** A Chained Mummy's hit binds you in wrappings: healing
  received is halved for 4 seconds. Wards are not healing and are untouched.
- **Swarms.** Gilded Scarabs come in bigger groups: a room with scarabs holds
  one more enemy, and each scarab hits a quarter softer. Many small hits are
  exactly what armor is for.

What it does to a build:
- Armor and wards carry this tower: Tower Shield (reflect pays out on every
  blocked bite), Runed Aegis, Ward Codex (a ward on entering each fight),
  Plate Harness.
- Healing builds struggle: Blood Psalter, Mossweave Robe, Siphon Verse,
  Second Wind and Lifebind all lose half their worth while you are wrapped.
- Ward Page gets its own tower. It is the mirror of the Fangs, where Siphon
  leads Ward Page by about 2 rooms (ISSUES.md), so the protection row ends up
  balanced over the whole game, each skill with a home. Mirror Page, Bulwark
  and Last Stand lead their rows for the same reason.

Alternative: **Sun and shade.** Rooms alternate between sunlit (Sun Priests
hit harder, burns last longer) and shaded (mummies hit harder), marked on the
tower map. More about the room than the build, so the second choice.

## V. The Starless Needle: speed. Starless, and glass

- **Starless.** The needle has drunk the light: no crits land here. Crit
  chance counts for nothing, so crit damage counts for nothing either.
- **Glass.** A Glass Shard throws back part of any single hit bigger than a
  tenth of its health. Many small hits break it safely; a few huge ones cut
  the climber.

What it does to a build:
- Speed is the stat: more hits, skills back sooner (`tempo`), and haste
  (War Horn, Focus Orb's haste still works, Quickened Ink).
- Crit builds lose their main trick: Storm Folio, Focus Orb's crit, and
  Wildfire's crit half are dead weight. Big single hits (Greataxe, Meteor
  Verse, Executioner) get thrown back by the glass.
- Rows split: Storm Canto over Meteor Verse, Quickened Ink over Wildfire,
  Frost Script (a slow that lasts) over Glacial Tomb, Rend over Executioner.

Optional extra for the last tower: **Freed Stars.** Every kill frees a star,
+1% power for the rest of that climb, lost when you fall. That gives
momentum inside a climb, a fitting end-game feel. It favours whatever keeps
you alive, so it does not change the tower's lean.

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

1. **Embalming (IV).** The smallest change; it fixes a known imbalance (Ward
   Page against Siphon Verse) and makes armor the Ziggurat's stat.
2. **Stacking venom (II).** Small, and the answers already exist.
3. **The sea mends (III).** Needs the burn and wound checks in combat.
4. **Starless and glass (V).** Touches crit everywhere it is counted, so the
   most to check.

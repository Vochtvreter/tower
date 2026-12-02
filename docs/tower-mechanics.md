# A mechanic for each tower (brainstorm)

Ideas, not built. Each tower has a look of its own now; this is about giving
each one a rule of its own too. Every idea is meant to fit how the game is
built: the simulation in `src/game/` stays plain data and repeatable for a
seed, the climber's stats each keep their one job (README "Stats"), and the
point is a tower where a *different* build or skill pick shines, which also
works against the "an even split is always close to the best" issue in
ISSUES.md. A new way for a climb to end needs forecast changes (`simulate` in
`forecast.ts`); none of these add one.

The Twin Fangs already has one: venom, which ignores armor and is answered by
regen, the Antivenom Vial and Iron Will. That is the model for the rest: one
pressure, readable in the room, with more than one answer.

## I. The Crooked Spire: the Toll (light, a teaching tower)

The bell at the top tolls every 40 seconds of a climb. Each toll gives every
enemy still to come on that floor a few seconds' head start on its fury
clock. Floors you clear quickly never hear it; slow floors get harder.

- Teaches fury, the game's least visible rule, with a sound and a ring on
  screen (the warden's toll effect and sound already exist).
- Rewards ending fights fast: power, speed, Shield Bash (which already resets
  fury).
- Keep it gentle, or only from floor 7 up: this tower is where people learn.

## II. The Twin Fangs: venom (exists), deepened

Today a new bite refreshes the poison. Let bites stack instead (up to three),
each with its own timer. Long fights against spiders then compound, the way
fury does, and Iron Will, regen and the vial matter more the longer a fight
runs. Small change, same answers, more texture.

Alternative: **webs**. A Fang Spider's bite sometimes webs the climber, slowing
their swings by a third for 3 seconds. Speed builds and Quickened Ink shrug it
off. Shown as threads on the climber.

## III. The Drowned Beacon: the Tide (recommended)

The water rises and falls on a cycle you can see: a band of water on the
room's floor that creeps up and down over about 30 seconds.

- **High tide:** the climber wades: speed counts 25% lower, and the Storm
  Jelly's sting reaches further (its poison lasts longer).
- **Low tide:** the Brine Crabs are left high and dry, their armor halved.
- Timing a fight around the tide matters, so speed and burst (Meteor Verse,
  Cleave) both have a place; armor alone does not solve the tower.
- The tide is a clock on the run (`run.time`), so it stays repeatable and the
  forecast needs nothing new.

Alternatives:
- **The lamp's sweep.** The beam passes through the room every few seconds;
  in the light enemies are exposed (more crits on them), in the dark the
  Drowned Sailors hit harder. Rewards crit builds.
- **Storm surge.** Lightning that ignores armor, like venom in the Fangs.
  Too close to the Fangs to be the main idea.

## IV. The Hanging Ziggurat: Embalming (recommended)

A Chained Mummy's hit binds the climber in wrappings: healing received is
halved for 4 seconds. Wards are not healing and are untouched.

- Gives Ward Page its own tower. ISSUES.md notes Siphon Verse leads Ward Page
  by about 2 rooms in the Fangs because healing answers venom; here the lean
  goes the other way, which is what the rows of two are for ("differ by
  situation").
- Also tests Second Wind against Unbroken, and regen items.
- Easy to show: bandage strips around the climber while it lasts.

Alternatives:
- **The swing.** The pyramid sways on its chains; every so often a lurch
  throws both fighters, delaying every cooldown by a second. Rewards haste
  (War Horn, Quickened Ink) and many small hits over a few big ones.
- **Sun and shade.** Rooms alternate between sunlit (Sun Priests hit harder,
  burns last longer) and shaded (mummies hit harder). The tower map would
  show which is which, so the player sees the floor coming.

## V. The Starless Needle: Freed Stars (recommended)

The needle has drunk the stars. Every enemy killed on a climb frees one:
+1% power for the rest of that climb, lost on falling. A deep climb
snowballs; a quick fall gives nothing.

- An endgame feel: momentum within a climb, not only between climbs.
- Rewards clearing rooms cleanly and staying alive (health, Last Stand,
  Bulwark) so the stars keep piling up.
- Shown as stars gathering around the climber, and counted on the gate card
  ("freed 46 stars").
- Easy to forecast: it is part of the climb itself.

Paired with **Glass**: the Glass Shard throws back a share of each hit it
takes that is bigger than its armor can break. That flips the usual rule
(big hits punch through armor) for one enemy, so a tower where both armored
and glass foes come at once needs a build that is not all-in on one kind of
hit.

Alternative: **the void drinks light.** Each floor up, healing and wards are
5% weaker. The top of the last tower becomes a race, which fits it, but it
only makes things harder without giving a new answer.

## Order to try them in

1. Embalming (IV): smallest change, fixes a known imbalance, gives a skill row
   a reason to exist.
2. The Tide (III): needs a visible cycle in the room, otherwise data and a
   few lines in combat.
3. Freed Stars (V): a buff counter on the run plus a little UI.
4. The Toll (I) and stacking venom (II) last: they change towers whose pacing
   is already tuned and pinned.

Each one changes pacing, so after building one, rerun the pacing test and the
quarter-split forecasts (CLAUDE.md) for that tower.

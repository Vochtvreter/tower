# The Blood Moon's final boss

Status: Building (built and measured on one seed a class; not yet played by people).

The owner's ask (2026-12-13): "Build a final boss for blood moon towers,
which is an empowered version of the phase 1 boss", and the Pentagram and a
demon pact should be needed to clear it: "a soft requirement, where the
power you gain from it becomes necessary so that players spend a bit of time
improving their pentagram before they can clear", "not hard locked behind
perks like the hunt".

## Requirements

- **R1 (Must, built)** Once a climber has cleared the Blood Needle, the
  Unsealed Reborn waits on its summit (`BLOOD_SUMMIT`, a second summit:
  `SUMMITS`, `isSummit`, `summitNow`). An attempt is one fight, free, pays
  nothing, is counted on the summit's own record and ends back at the tower
  the climber came from, as the first final boss's does.
- **R2 (Must, built)** It is the first final boss empowered: the same fight
  (`e.final`: five phases, the keystones the climber already holds, the
  clock), moon-touched (drawn red, the Hunt's perks count), at its own depth
  and with its own health and blows (`BLOOD_FINAL_BOSS`,
  `BLOOD_FINAL_DEPTH`; dials `final.blood.hp`, `.power`, `.interval`,
  `.armor`, and `BLOOD_FINAL_DEPTH`).
- **R3 (Must, built)** Nothing locks it. No guard, no phase and no rule asks
  for a pact or a stone: a climber with no Pentagram deals its blows in full
  (a test holds this). The requirement is its size.
- **R4 (Must, measured below)** Its size makes the Pentagram's power what
  wins it: a climber at the Blood Needle's clear does not win at once, wins
  after some hours with a burning board and a pact bound for the fight, and
  takes clearly longer without the pact and far longer with an empty board.
- **R5 (Must, built)** It shows itself like the first: a card on the Towers
  screen's Blood Moon set with its phases, the forecast and Attempt; "Face
  the Unsealed Reborn" at the gate; the face-off with its own words; the
  fight's plate; a result card that says what is short (a board that does
  not burn, no pact bound, or more of everything) with a way to the
  Pentagram page; a first on the Blood Needle's clear that says it waits.
- **R6 (Must, built)** The act's ending (blood-moon.md, B22) plays at its
  fall, not at the Blood Needle's first clear. Its mark in `c.firsts` is
  new (`ending-reborn`), so a climber who was shown the ending at the Blood
  Needle sees it again where it now belongs.
- **R7 (Should, not built)** Meditation's boss goal for it. The goal's waits
  are counted across hunts in the pale towers, which this boss has nothing
  to do with; it needs its own wait rule (the Blood Needle's climbs).
- **R8 (Should, partly built)** A figure, face-off scene and tune of its own.
  The figure is built (the owner, 2026-12-13: "bigger cooler and a scarier
  version... clearly a different boss, with hints of what it used to be"):
  `reborn` in `src/ui/towers/summit.ts` on a 64 grid, drawn in a 320 box
  (`FINAL_LOOKS` in `looks.ts`), a third over any boss: a horned blood sun
  with a slit eye and a grin, four hands, and the five seals that held the
  Unsealed worn as a crown; its own rig. `BLOOD_FINAL_WEARS` names it.
  The face-off's scene is its own (2026-12-21): the summit under the red
  moon from the first frame, the ring of shards hanging over the old cracks,
  the moon's light coming down into it as the glass breaks and the thing
  rising inside it; in the split frame it stands two to a grid so its 64
  grid is never cut (`closeUp` in `render/faceoff.ts`). Still shared: the
  Blood Needle boss's attack effect and the blood towers' boss tune.

## Measured (2026-12-13)

`node scripts/bloodfinal.cjs --from doors.json --every 900 --hours 40`, from
the bot's save at the Blood Needle's clear, seed 1 of each class. The bot
climbs the Blood Needle, buys as it always does, binds the pact its
forecasts like best for this fight (Judgement, for all three) and tries the
boss every 15 game minutes. "No pact" unbinds it at every gate, "tier III"
holds every set stone at tier III, "empty" empties the board.

An attempt at the Blood Needle's clear, at `final.blood.hp` 180 (average
share of its health taken over 16 attempts / share of them won):

| Class | Whole Pentagram | No pact | Tier III | Empty |
| --- | --- | --- | --- | --- |
| Knight | 64% / 0% | 37% / 0% | 69% / 0% | 33% / 0% |
| Spellwright | 63% / 0% | 42% / 0% | 63% / 0% | 36% / 0% |
| Demon Hunter | 77% / 6% | 52% / 0% | 36% / 0% | 6% / 0% |

Game hours of the Blood Needle until it falls (40 allowed):

| Class | Whole Pentagram | No pact | Tier III | Empty |
| --- | --- | --- | --- | --- |
| Knight | 9.2 | 12.2 | 6.0 | not in 40 |
| Spellwright | 10.3 | 14.2 | 17.3 | not in 40 |
| Demon Hunter | 0.1 | 6.4 | 7.3 | 14.1 |

Other sizes, an attempt an hour (whole Pentagram / no pact): at 150 the
Knight 8.1 / 11.8, the Spellwright 4.5 / 7.5, the Hunter 0.1 / 5.5; at 220,
15.5 / 30.0, 8.6 / 25.0 and 4.4 / 7.5; at 300, 31.6 / over 40, 25.8 / 36.6
and 7.5 / 9.5. At 240 with an attempt every 15 minutes: 25.1 / 35.3,
18.3 / 26.1 and 4.2 / 7.9.

What the figures say, and what they do not:

- The Pentagram as a whole is needed. With an empty board the Knight and the
  Spellwright do not win in 40 hours and the Hunter takes 14.
- The pact is worth about 25 points of the boss's health an attempt and 3 to
  6 hours of the grind at 180. It is a clear help, not a wall: a climber who
  never binds one still wins, later.
- The tier of the stones is within the luck. A small stone at tier V gives
  about 14% of a stat and at tier III about 7%, and the Knight's tier III
  run won sooner than his whole one. So "improving the Pentagram" here means
  lighting every line and binding a pact, more than raising tiers.
- The hours are one seed and a lottery: one class's attempts an hour apart
  swing by 20 to 40 points of the boss's health, so a win is a good fight
  as much as a strong climber. The Hunter's 0.1 is a 6% chance taken at the
  first try. Judge the size on the attempts table, not on one grind.
- The Hunter is ahead of the other two here as everywhere under the moon
  (`ISSUES.md`, "Set two: the classes are far apart").
- The bot's board is already tier V in every place at the Blood Needle's
  clear and every pact has been offered, so the grind's hours are levels to
  60 and the gear's last ranks, not stones.
- Not measured: more than one seed, real players (who can try as often as
  they like and reroll a pact's figures, which the bot never does), the
  calendar, and whether the three large stones that do nothing in a
  one-room fight (Pyrestone, Soulstone, Gravestone) should.

## Open questions for the owner

- **Q1. A harder requirement.** If the pact should be closer to a must, the
  honest levers are a bigger boss (at 220 no pact is 25 to 30 hours for two
  classes, but the pact's own grind is 9 to 16), or pacts and large stones
  that count for more in this one fight. *Recommendation:* play it at 180
  first.
- **Q2. A tune of its own** (R8; the figure and the face-off scene are built).

## Progress log

- 2026-12-13: built R1 to R6 and `scripts/bloodfinal.cjs`; sized at
  `final.blood.hp` 180 from the figures above. R7 and R8 left.
- 2026-12-13: R8's figure and rig built after the owner asked for a new look;
  scene and tune still shared. R7 left.
- 2026-12-13, measured again on main with the Pentagram starting empty (PR 41)
  and set two's doubled gold prices (PR 42), new door saves, seed 1, an
  attempt every 15 game minutes, `final.blood.hp` 180 unchanged. An attempt
  at the Blood Needle's clear takes (whole board / no pact / tier III /
  empty): Knight 85 / 41 / 84 / 31%, Spellwright 67 / 42 / 56 / 20%, Hunter
  82 / 47 / 76 / 17%. Hours to its fall: Knight 5.2 / 19.3 / 9.0 / not in
  40; Spellwright 12.2 / 21.1 / not in 40 / not in 40; Hunter 0.9 / 12.2 /
  0.4 / 21.1. The soft requirement holds and the pact now counts for more
  (7 to 14 hours where it was 3 to 6). These replace the tables above. One
  seed, and attempts still swing widely.
- 2026-12-21: the face-off was the first summit's played over the Reborn
  (the owner: "trash"): a pale moon turning red under a moon already red,
  and the split frame drew the 64-grid figure at three times, 198 of the
  frame's 200 rows, cut at the top, the bottom and the right edge. Now it
  has its own scene and fits the split frame; on a phone held upright the
  walk-in is framed on both figures and the split frame stands one over the
  other (both bosses; the old ISSUES entry is closed).

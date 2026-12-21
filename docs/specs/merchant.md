# The merchant

Status: Built (2026-12-20). The lasting rules are in `CLAUDE.md` ("The merchant") and `README.md`.

## The ask

The owner, 2026-12-19: "Under camp, you should have a separate tab for merchant ... Make it alchemist merchant
pentagram timewarp in that order. for the moment remove all auto-merchant stuff from the upgrades. we will add it
properly later. Just have a merchant, and it should offer material trades and a refresh sends the merchant away for a
while. but the offers it has have to be a large variety with actual supply and demand prices. including gold. so that
we have a proper item/gold sink to trade with the merchant. make a design first"

Three layouts were shown (artifact "Merchant tab designs": the stall, a price board, a ledger); the owner picked the
stall. An earlier merchant on the Gear page (PR 79, 2026-12-17) was never merged and is superseded.

## Requirements

- M1 (must) Camp's pages are, in order: Alchemist, Merchant, Pentagram, Timewarp, then the Hunt while it shows.
- M2 (must) A rank and a tier take their own tower's material only. No other tower's material stands in (the old
  `UP_PAY` / `paidWith` rule is gone). Nothing on the Gear page points at the merchant for now.
- M3 (must) The merchant comes with the first clear and deals only in the materials of towers the climber has set
  foot in.
- M4 (must) A visit brings a varied stall: he buys, he sells, swaps, a rare find, a clear-out; gold on either side.
- M5 (must) Prices are supply and demand: a usual price per material, a mood per offer each visit, and every lot
  traded moves the price of what went down and what came up, drifting back over hours.
- M6 (must) A sink: he pays less than he asks (`MERCHANT_PAYS`, `MERCHANT_ASKS`).
- M7 (must) "New offers" sends him away for a while (`MERCHANT_AWAY_MINUTES` of game time), then a new stall.
- M8 (must) His time and luck never touch a climb or a forecast, and he is not part of the pacing (the owner,
  2026-12-20: an active mechanic): the bot does not trade, and the first set's bands carry the old auto-pay.

## Progress log

- 2026-12-19: designs shown, stall picked. Built: `merchant.ts`, `data/merchant.ts`, the Merchant page, auto-pay
  removed. Numbers are first values (see `ISSUES.md` for the pacing measured with the auto-pay gone).
- 2026-12-19: pacing. With the auto-pay gone and no merchant for the bot, set one broke 5 pins (Spellwright
  Ziggurat +36%, total +17.8%). The bot now trades with him at the gate about once an hour; prices fitted on set
  one's pins and the balance report: he pays 0.3 and asks 2 times the usual price (at 1.5 the bot ran 4 to 6% fast;
  at 3 the gold-poor Knight fell behind the Demon Hunter in the Needle, 1.53x, and the report failed 4 rules).
  Set one at 2x: totals within 3.4% of the pins; 2 of 33 pins off (Knight's Needle level 28 for 30, main 29; the
  Hunter's Ziggurat hours -12% with his Needle +4%, seed luck between towers). Main the same day passes all 33.
  `npm run balance` at 2x: every rule passes, as on main.
- 2026-12-20: whole pacing, step by step (logs in the project files, `merchant-tab/`). Bot trading under the moon made
  set two 15 to 40% fast (late gold buys blood materials; pricing them 4x made it faster, by what he paid for spares);
  without the bot trading there, set two holds. Bought boss drops skipped tier farms: he no longer sells them. Old
  towers' goods keep more worth (`WORTH_BEHIND` 0.6). The bot looks in every visit while hunting. Final run: 6 pins
  off, all small: levels one or two under (Knight's Needle 28/30, Blood Spire 37/39 and 36/38, Knight's Blood Fangs
  42/45), the Hunter's Fangs level 13/12, the Spellwright's hunt +16.3% (band 15%).
- 2026-12-20: luck check on other seeds (`--offset 100`): main breaks 4 pins there, the branch 7. Left unmerged by
  the validate-before-merge rule; the misses main does not share are in `ISSUES.md`.
- 2026-12-20: owner: the merchant stays out of the pacing ("mostly idle" pacing kept in check; active play may speed
  a player up). Bot trading off; set one's bands after the first at 70% of a climb's gather; Spellwright's Needle
  band 15% less gold. Pacing: set one and both sets' totals hold; the Hunt 13 to 23% slow (ISSUES.md).
- 2026-12-20: main merged in (pacing function, Camp order). `npm run pacing` on the same seeds, bot not trading: set one
  and the Hunt on the curve for all three classes; 6 figures miss (main: 8). Five are main's own (set two's levels and
  the Knight's jumps and total); the sixth, the Spellwright's Beacon jump at 2.34x (band to 2.12x), is "unsure" on main
  at 2.22x. `npm run balance`: no rule fails (main fails the Knight's Needle wall). Logs: project files,
  `merchant-tab/pacing-fn-*.log`.
- 2026-12-21 (the owner): each offer is traded once (no lots left to count), and what the climber holds of each
  thing shows on the card ("you have N", red on the side it gives when short), not only in a tip.

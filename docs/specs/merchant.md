# The merchant

Status: Done (2026-12-19). The lasting rules are in `CLAUDE.md` ("The merchant") and `README.md`.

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
- M8 (must) His time and luck never touch a climb or a forecast. The bot deals with him as a player would
  (`botMerchant`), so the pacing pins hold without the old auto-pay.

## Progress log

- 2026-12-19: designs shown, stall picked. Built: `merchant.ts`, `data/merchant.ts`, the Merchant page, auto-pay
  removed. Numbers are first values (see `ISSUES.md` for the pacing measured with the auto-pay gone).
- 2026-12-19: pacing. With the auto-pay gone and no merchant for the bot, set one broke 5 pins (Spellwright
  Ziggurat +36%, total +17.8%). The bot now trades with him at the gate about once an hour; prices fitted on set
  one's pins: he pays 0.3 and asks 3 times the usual price (at 1.5 the bot ran 4 to 6% fast). Set one then: every
  class's total within 1% of its pin; 2 of 33 pins off by one level (Knight's Needle level 28 for 30, main 29;
  Hunter's Fangs level 13 for 12, seen on main's runs before). Main on the same day passes all 33.

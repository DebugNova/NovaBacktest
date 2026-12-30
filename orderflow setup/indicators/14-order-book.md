# Order book ladder (DOM)

**In one sentence:** the list of all waiting orders per price, updated live.
**Data:** order book (level 2). **Priority:** must for F09, otherwise later.

![Ladder](../images/tools/dom-1-ladder.jpg)
*S&P future `[Pz8f0wWW12M 6:46]`.*

| Column | Content (**shown**) |
|---|---|
| P&L | Your result if price reaches this row |
| B, S | Your own buy and sell orders |
| **Bid** (blue) | Waiting buy orders with size |
| **Price** | The current price has an orange background |
| **Ask** (purple) | Waiting sell orders with size |
| VP | Volume profile of the session: orange in the value area, yellow outside, magenta POC |
| Top line | Change in %, volume of the day |
| Bottom | Quantity, buy, cancel, flat, sell |

## How he reads it

![Resistance](../images/tools/dom-4-resistance.jpg)
*Add up both sides. The thinner side is the easier way `[Pz8f0wWW12M 9:53 to 10:56]`.*

![Together with the footprint](../images/tools/dom-3-with-footprint.jpg)
*He looks at both: the footprint shows what **was** traded, the book what still **waits** `[Pz8f0wWW12M 7:51]`.*

![Buyers push](../images/tools/dom-2-buyers-push.jpg)
*Buyers push price up through the thin side `[Pz8f0wWW12M 8:17]`.*

He counts four or five rows on each side: 5, 16 above and 23, 25, 18, 14 below. Result: the way up is easier, and price goes up
`[Pz8f0wWW12M 8:49]`.

## Build it

- [ ] Price in the middle, rows scroll automatically, button "centre"
- [ ] Bar behind the size, length compared with the largest visible size
- [ ] Sum of the next 5 or 10 rows on both sides as one number: `pressure` in [file 10](../10-indicator-formulas.md#order-book)
- [ ] Trades of the last seconds per price next to it (**mine**)
- [ ] No order buttons in the first version

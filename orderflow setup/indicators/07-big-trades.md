# Big trades (bubbles)

**In one sentence:** only the large executed orders, drawn as circles where they happened.
**Platform names:** Big Trades, Deep Trades. **Data:** trades with side. **Priority:** must. **His main trigger**, he uses it in almost every video.

## How your app should draw it

![Rewarded or absorbed](../images/diagrams/tool-big-trades.png)

## On his screen

![With numbers](../images/tools/bigtrades-1-numbers.jpg)
*Newest style: green buyers, purple sellers, number = contracts `[Pz8f0wWW12M 39:51]`.*

![Diamonds](../images/tools/bigtrades-2-diamonds.jpg)
*Older style with diamonds, green and red. Larger diamond = more contracts `[0jM5Y31YJak 7:18]`.*

![Circles](../images/tools/bigtrades-3-circles.jpg)
*Circles without numbers. The size shows the contracts `[fZlNGWvd2Ko 4:35]`.*

![All day](../images/tools/bigtrades-5-all-day.jpg)
*A full session on one screen. Bubbles are half transparent, so many of them stay readable `[cUTsoU-15Tc 14:51]`.*

![Overlap](../images/tools/bigtrades-6-overlap.jpg)
*Zoomed in, the bubbles cover the candles. Let your app limit the radius to about 1.5 candle widths (**mine**) `[cUTsoU-15Tc 19:31]`.*

## How he reads them

| What | Meaning | Source |
|---|---|---|
| Bubbles in the body, strong close | Rewarded. Join this side | `[06R-ebyOhDI 5:02]` |
| Bubbles at the end of the wick | Absorbed. Trade the other side | `[Pz8f0wWW12M 38:29]` |
| Many bubbles of one side at one price, price stuck | Wall. About 300 contracts in his example | `[Pz8f0wWW12M 37:53]` |
| Bubbles of both sides absorbed at two prices | Ping-pong. Wait for the break | `[Pz8f0wWW12M 39:32]` |
| No bubbles in a move | No large participants. He gets careful with the trade | `[8CWKfoSJu3c 7:34]` |
| First bubble against you near the target | Take the profit | `[8CWKfoSJu3c 8:07]` |

**For the stop:** trail it behind each new big trade in your direction `[Pz8f0wWW12M 40:34]`.

## The filter is everything

![Filter](../images/tools/bigtrades-4-filter.jpg)
*A busy day. He raises the filter and only the large ones stay as circles. The small empty squares are most likely the trades below it (**mine**) `[jasv3L-d8ZE 1:05]`.*

| Market | 1 minute | 5 minutes | Source |
|---|---|---|---|
| NQ | 60 | 80 | **docs** |
| ES | 150 | 170 | **docs** |
| GC (gold) | 40 | 60 | **docs** |
| Crypto | 99.9th percentile of the last days | - | **mine**, to test |

Rule of thumb (**mine**): in a quiet candle 0 bubbles, in a busy one 1 to 3. If every candle is full, raise the filter.

## The four symbols of "Deep Trades" (docs)

| Symbol | Meaning |
|---|---|
| Empty circle | Large in total, made of many small orders |
| Filled circle | Single large orders |
| Square | Hit a large waiting order |
| Diamond | A large order hit a large waiting order, the most important one |

These need order by order data (MBO). For crypto you can build empty and filled circles from the trades alone (**mine**).

## Build it

Formula: `merge_trades`, `percentile`, `bubble_result` in [file 10](../10-indicator-formulas.md#big-trades).

- [ ] Join the parts of one order first, then filter
- [ ] Radius = square root of the size, half transparent, larger ones behind smaller ones
- [ ] Number inside if there is room
- [ ] Filter as a slider with live preview, saved per market and timeframe
- [ ] After the candle closes: mark as rewarded or absorbed
- [ ] Click on a bubble: time, average price, contracts, first and last price
- [ ] Sound or message for bubbles inside a marked zone

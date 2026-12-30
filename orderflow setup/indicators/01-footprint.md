# Footprint

**In one sentence:** a candle opened up, with the number of aggressive sells and buys at every price.
**Platform name:** Deep Print. **Data:** trades with side. **Priority:** must.

## How your app should draw it

![Anatomy](../images/diagrams/tool-footprint-anatomy.png)
![Four styles](../images/diagrams/tool-footprint-styles.png)
*Drawn by code from invented trades with the formulas of [file 10](../10-indicator-formulas.md). Build all four styles, switchable.*

## How it looks on his screen

![Live footprint](../images/tools/footprint-1-live.jpg)
*S&P future, 6 candles, live `[Pz8f0wWW12M 6:46]`.*

| Part | What you see (**shown**) |
|---|---|
| Two columns | Left aggressive sells (bid), right aggressive buys (ask) |
| Cell colour | Light grey normal. Green when buyers lead at this price, purple when sellers lead. The stronger, the darker |
| Bold magenta or cyan number | A number that stands out against the other side. Most likely an imbalance (**mine**) |
| Yellow frame | Price with the most volume of the candle (POC) |
| Thin candle on the left | Open, high, low, close. Green up, purple down |
| Price tag on the axis | Current price, green or purple |

## How he reads it, step by step

This is a live sequence of about two and a half minutes. Watch the prices 6,840 and 6,841.50.

![Start](../images/tools/footprint-2-start.jpg)
*1. Sellers hit 6,841 with 13 contracts, price turns away `[Pz8f0wWW12M 6:25]`.*

![Rejection](../images/tools/footprint-3-rejection.jpg)
*2. The next candle is controlled by sellers. The yellow frame shows where they were strongest: 53 contracts `[Pz8f0wWW12M 7:06]`.*

![Buyers back](../images/tools/footprint-4-buyers-back.jpg)
*3. At 6,840 buyers take over, the auction turns `[Pz8f0wWW12M 7:42 to 8:22]`.*

![Range](../images/tools/footprint-5-range.jpg)
*4. Result: sellers defend 6,841.50, buyers defend 6,840. That is the range `[Pz8f0wWW12M 9:22]`.*

## Patterns inside one candle

| Pattern | What the numbers look like | Picture |
|---|---|---|
| Absorption at the top | Largest buy numbers at the high, candle closes down | [picture](../images/pattern-absorption.jpg) |
| Absorption in the middle | One large sell number, candle still closes up | [picture](../images/pattern-absorption-mid-candle.jpg) |
| Initiative | Large numbers on one side over many prices, almost zero on the other | [picture](../images/pattern-initiative.jpg) |
| Exhaustion | Numbers shrink toward the high, then a large number of the other side | [picture](../images/pattern-exhaustion.jpg) |
| Book sweep | Upper part of the candle is nearly empty | [picture](../images/pattern-book-sweep.jpg) |

Explanations are in [02 Patterns](../02-patterns.md).

## How he uses it

- He learned with the **full footprint for a year**, then changed to big trades because it is faster `[Pz8f0wWW12M 36:45]`.
- He opens the **delta footprint** when he wants to check one level `[0jM5Y31YJak 7:03]`.
- He watches effort against result: volume, delta and where the candle closed `[Pz8f0wWW12M 17:59]`.

## Settings

| Setting | Value | Source |
|---|---|---|
| Ticks per row | NQ 4, GC 3, ES 1 | **docs** |
| Styles | Volume, bid/ask, delta, delta and volume | **docs** |
| Layout | Profile, mirrored profile, box | **docs** |
| Value area per candle | 70% | **docs** |
| Imbalance | Ratio 3, minimum size 10 | **mine**, to test |

## Build it

Formula: `Bar`, `group`, `imbalances` in [file 10](../10-indicator-formulas.md#basics).

- [ ] Rows are grouped by ticks, automatic grouping when you zoom out
- [ ] When cells get smaller than about 12 pixels, hide the numbers and show only colours
- [ ] When the candle gets too narrow, change to a normal candle
- [ ] The running candle updates live without redrawing the whole chart
- [ ] Check: sum of all cells = volume of the candle, right minus left = delta

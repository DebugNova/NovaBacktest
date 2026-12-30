# Effort zones

**In one sentence:** coloured boxes where one side needs little effort to move price.
**Platform name:** Deep-M Effort (NQ), his own model. **The formula is secret.** **Priority:** later, only as an experiment.

![Zones](../images/tools/effort-1-zones.jpg)
*NQ, 40 range. Green box = easier up, purple box = easier down. The line is the built-in moving average, green above and purple below
`[Khgj5q1-ln8 7:28]`.*

![Down day](../images/tools/effort-2-down-day.jpg)
*4 May 2026, a day that fell. Purple zones follow each other down, a green zone appears only at the end `[FawPrRUGNpk 42:03]`.*

## What is known

| Fact | Source |
|---|---|
| Works on NQ with 40 range candles | **said** `[VHhvg96W6lc 24:24]`, **docs** |
| Compares volume with the result of price, and looks at the orders inside the candle | **said** `[Khgj5q1-ln8 4:57]` |
| "Takes the point of control of the buyers when they are in the same direction" | **said** `[VHhvg96W6lc 24:24]` |
| Does not mark momentum candles, but strong places for a retest | **said** `[Khgj5q1-ln8 10:37]` |
| A row of falling purple boxes is the clearest picture | **docs** |

## How he uses it

1. Bias first, zones against it are ignored `[Khgj5q1-ln8 7:08]`.
2. Entry at the **first** return.
3. Opposite zone = take profit `[Khgj5q1-ln8 5:31]`.
4. Even better when the heatmap shows a reload at the same price `[FawPrRUGNpk 42:33]`.

Setup: [F07](../setups/F07-effort-zone.md).

## Build it

There is a [substitute to test](../10-indicator-formulas.md#effort-zones-substitute). Compare it with these pictures:

| Picture | Your zones should be |
|---|---|
| [Long day](../images/setups/F07-1-long-day.jpg) | Mostly green below price |
| [Down day](../images/tools/effort-2-down-day.jpg) | Purple above price, in steps |
| [Range, then break](../images/setups/F07-6-range-breaks.jpg) | Mixed in the range, purple after the break |

If it does not look similar, leave it out. Everything else works without it.

# F08 Candle framing: change of flow

Rules with sources: [05 Setups, F08](../05-setups.md#f08-candle-framing-change-of-flow). Tool: [candle framing](../indicators/10-range-candles-and-candle-framing.md).
Chart: NQ, 80 range.

## Diagrams

![Long](../images/diagrams/F08-long.png)
![Short](../images/diagrams/F08-short.png)

## Example: NQ, autumn 2026

![Trend](../images/setups/F08-1-uptrend.jpg)
*1. The daily bias is long. He looks for the start of the move `[VHhvg96W6lc 21:21]`.*

![Compression](../images/setups/F08-2-compression.jpg)
*2. Four overlapping candles = compression (yellow). Buyers win it `[VHhvg96W6lc 21:36]`.*

![Levels](../images/setups/F08-3-levels.jpg)
*3. Candles hidden. The two delta peaks of the buyers: 30,921.25 and 30,909.00 (blue) `[VHhvg96W6lc 22:24]`.*

![Next swing](../images/setups/F08-4-next-swing.jpg)
*4. The same for the next buy swing: the delta peak on the left goes from the POC to the value area low `[VHhvg96W6lc 22:45]`.*

![Pullback](../images/setups/F08-5-pullback.jpg)
*5. The zone 30,920.75 to 30,937.00. Price pulls back into it `[VHhvg96W6lc 23:03]`.*

![Entry 1](../images/setups/F08-6-entry-1.jpg)
*6. **Entry 1:** the green candle closes above the previous value, its POC is higher. Long about 30,952. He says he goes for 1:2, at this moment the
tool still shows 1:1 with 24 ticks `[VHhvg96W6lc 23:22]`.*

![Value area high](../images/setups/F08-7-value-area-high.jpg)
*7. The earlier low of the pullback. The thin yellow line is the value area high of the last two candles, 30,928 `[VHhvg96W6lc 23:49]`.*

![Entry 2](../images/setups/F08-8-entry-2.jpg)
*8. **Entry 2:** the next candle takes this line. Long about 30,943, stop below its low, 76 ticks, target 136 ticks, 1:1.79. Price comes back close
to the stop, holds, and rises `[VHhvg96W6lc 24:02]`.*

| | Entry | Stop | Target | Reward |
|---|---|---|---|---|
| Entry 1 | about 30,952 | about 30,946 (24 ticks) | he says 1:2 | - |
| Entry 2 | about 30,943 | about 30,924 (76 ticks) | about 30,977 (136 ticks) | 1:1.79 |

## The same idea on the daily chart

![Swing](../images/setups/F08-b1-daily-swing.jpg)
*1. Which swing broke the last wall? From the low to the top `[VHhvg96W6lc 18:52]`.*

![Profile](../images/setups/F08-b2-delta-and-val.jpg)
*2. Fixed profile over this swing, candles hidden `[VHhvg96W6lc 19:22]`.*

![Lines](../images/setups/F08-b3-three-lines.jpg)
*3. Green = value area low 28,930, blue = the levels above and below as a margin: 29,001.25 and 28,827.50 `[VHhvg96W6lc 20:00]`.*

![Reaction](../images/setups/F08-b4-later-reaction.jpg)
*4. Weeks later price turns in this area. For a swing trade about 1:3 `[VHhvg96W6lc 20:30]`.*

## Logic for the app

    80 range candles, for each: POC, VAH, VAL
    zone from the last strong swing in the direction of the bias (delta peak to VAL)
    price in the zone and POC(i) < POC(i-1)                                  → "sellers in control, wait"
    POC(i) > POC(i-1) and close(i) > VAH(i-1), candle closed                 → signal
    stop below low(i), target 2 x risk

**Alert text:** `F08 long: change of flow, POC up, close above VAH 30,928, stop 30,924`

**Settings to test:** range size | close above the VAH of one or two candles | entry at the close or at the test

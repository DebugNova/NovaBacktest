# Delta

**In one sentence:** aggressive buys minus aggressive sells. It answers "who attacked?"
**Data:** trades with side. **Priority:** must.

    delta   = aggressive buys - aggressive sells
    delta % = 100 x delta / volume

## Two ways to look at it

![Delta per price and per candle](../images/tools/delta-1-per-price-and-candle.jpg)
*Left: delta per price. Right: delta per candle under the chart `[Pz8f0wWW12M 15:03]`.*

| | Delta per price | Delta per candle |
|---|---|---|
| Drawn as | Bars to the left and right, or cells in the footprint | Bars under the chart, green above zero, red or purple below |
| Answers | At which price was the fight? | Who attacked in this minute? |
| He uses it for | The delta peak, the exact entry zone | Comparing with the candle |

## How he reads it

**1. Delta and price agree: initiative.** Join the move.

![Initiative](../images/tools/delta-2-initiative.jpg)
*Price up, delta up. Delta leads price `[Pz8f0wWW12M 16:26]`.*

**2. Delta and price disagree: absorption.** Look at the other side.

![General absorption](../images/tools/delta-3-general-absorption.jpg)
*Large negative delta, but the candle closes up. The sellers were absorbed `[Pz8f0wWW12M 17:59]`.*

**Real numbers from his chart** `[o-w5Gxss6T0 2:07 to 2:54]`:

| Candle | Volume | Delta | Delta % | What happened |
|---|---|---|---|---|
| Sellers at the low | 2,832 | -599 | -21% | Price did not fall. Absorbed |
| Buyers afterwards | 4,600 | +812 | about +18% | Highest volume. He expects the break up, and it comes |

## Delta peak

The price with the strongest delta of a whole swing. It is the heart of setups [F05](../setups/F05-delta-zone.md) and
[F08](../setups/F08-candle-framing.md).

![Delta peak on a daily swing](../images/setups/F08-b3-three-lines.jpg)
*Left the delta, right the volume. He marks the delta peak, the value area low and a margin `[VHhvg96W6lc 20:00]`.*

## In your app

![Main chart](../images/diagrams/tool-main-chart.png)
*Third panel: delta per candle. The zero line is in the middle.*

- [ ] Bars with a common zero line, scale adapts to the visible candles
- [ ] Switch between contracts and percent
- [ ] Highlight when delta and candle direction disagree and delta % is larger than 15 (**mine**, to test)
- [ ] Optional: highest and lowest delta during the candle as a thin line. DeepCharts has this (**docs**)
- [ ] Check: Binance `m = true` must lower the delta. The most common mistake, see [data](../09-data.md#binance-usd-m-futures)

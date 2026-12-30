# Bar statistics

**In one sentence:** a table under the chart (or numbers above the candles) with the values of each candle.
**Platform names:** Deep Stats, On Candle Stats. **Data:** trades with side. **Priority:** must.

## Table under the chart

![Table](../images/tools/stats-1-table.jpg)
*His three rows `[o-w5Gxss6T0 2:20]`.*

| Row | Meaning | Colour |
|---|---|---|
| **ΣV** | Total volume, "2,8K" = 2,800 | Orange, darker = more |
| **ΔV** | Delta in contracts | Green positive, purple negative, stronger colour = larger |
| **ΔNT** | Number of aggressive buy trades minus sell trades | Same |

![With chart](../images/tools/stats-2-table-and-chart.jpg)
*The same table with the chart. He reads: strong sellers at the low (-599), no result, then +812 with the highest volume. He expects a
break up `[o-w5Gxss6T0 2:07 to 2:54]`.*

**ΔV and ΔNT together** (**mine**): if ΔV is large and ΔNT small, a few big orders did it. If both are large, many small ones did.

## Numbers on the candle

![On candle](../images/tools/stats-3-on-candle.jpg)
*Above each candle: delta %, delta, volume. Green or blue-purple by side `[VHhvg96W6lc 21:39]`.*

He uses this on the candle framing chart, setup [F08](../setups/F08-candle-framing.md).

## More values DeepCharts offers (docs)

Highest and lowest delta in the candle, CVD, volume per second, duration, ratio of the last two prices, "COT high/low" (delta since the
high or low of the candle), volume per tick of height. The last one is his effort against result as a number.

## Build it

- [ ] Rows can be chosen and sorted, one column per candle, exactly under it
- [ ] Short numbers: 1,250 → 1.3K
- [ ] Colour strength compared with the visible candles
- [ ] When candles get narrow, hide the numbers and keep the colours

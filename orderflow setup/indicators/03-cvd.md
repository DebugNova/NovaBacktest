# CVD (cumulative volume delta)

**In one sentence:** all deltas since the start of the day added up. It shows the **pressure** in the market.
**Data:** trades with side. **Priority:** must. **He says:** "it's an amazing indicator that gives you a sense of the pressure"
`[o-w5Gxss6T0 6:26]`.

## The four cases

![Four cases](../images/diagrams/tool-cvd-cases.png)
*Learn these four. Case 2 is my mirror of case 1, he only shows the other three.*

## Case 1, real: hidden selling before a crash

![Distribution](../images/tools/cvd-1-distribution.jpg)
*NQ, late December. Price stays in the range for hours, CVD falls all the time, then price collapses `[0jM5Y31YJak 1:37 to 2:44]`.*

His reasoning: with price alone you see only a range. CVD shows that sellers attack constantly, so the range is
**distribution**, not accumulation. "The volume is leading the price."

## Case 3, real: absorbed sellers

![Lower low in CVD](../images/tools/cvd-3-lower-low.jpg)
*The upper chart returns to the same low, the lower one makes a lower low. The white lines mark the two CVD lows
`[o-w5Gxss6T0 6:51]`.*

- Sellers spent **more** than the first time and moved price **not** lower. Passive buyers take everything.
- It is a failed auction at the same time. He takes the long direction for the day from it `[o-w5Gxss6T0 7:01]`.

**Use in a running trend:**

![Trend pullback](../images/tools/cvd-4-trend-pullback.jpg)
*In the up move a red candle tries to go lower. CVD drops, price holds. Again absorbed sellers, a place to join the trend
`[o-w5Gxss6T0 7:35 to 8:06]`.*

## Case 4, real: buyers without reward

![Candle display](../images/tools/cvd-2-candles.jpg)
*CVD as candles. In the pullback the buyers push CVD up, price gains almost nothing, then the next leg down `[0jM5Y31YJak 7:03]`.*

## CVD on the heatmap

![CVD line](../images/tools/cvd-5-on-heatmap.jpg)
*CVD as a line under the heatmap. It rises all session: buyers dominate `[FawPrRUGNpk 33:28]`.*

![Turning down](../images/tools/cvd-6-turning-down.jpg)
*The same day later. CVD falls hard, so he does not buy although his bias is long `[FawPrRUGNpk 39:15, 40:24]`.*

## Careful: case 1 and case 3 look alike

Both show falling CVD and stable price, but mean the opposite. He gives no rule. My suggestion (**mine**): in the middle of a
range read it as pressure, at a marked support level read it as absorption, and always wait for the result.

## Settings

![Settings](../images/tools/cvd-7-settings.jpg)
*His settings: period daily, value 1, bid/ask volume off. There is also a "filtered CVD" `[FawPrRUGNpk 39:08]`.*

| Setting | Options |
|---|---|
| Start again | Every day (his), every session, week, never |
| Display | Line, candles, histogram (**docs**) |
| Filter | Only trades above or below a size. "Filtered CVD" shows only the large players |

## Build it

    cvd[i] = cvd[i-1] + delta[i]         start at 0 when the day begins

For the candle display: open = CVD at the start of the candle, high and low = extremes during it, close = CVD at the end.

- [ ] Own panel under the chart with the same time axis
- [ ] Line and candle display
- [ ] Drawing tools work in this panel too, he draws trend lines on the CVD
- [ ] Automatic hint: price within a few ticks of the last swing low **and** CVD below its value there → "sellers absorbed?"
- [ ] A gap in the data breaks the CVD. Show a warning from this point on

# App layout, menus and colours

![Workspaces](../images/diagrams/app-workspaces.png)
*My suggestion, built from the way he works.*

## Which tools he combines

| Purpose | Chart | Tools on it | Seen in |
|---|---|---|---|
| Bias | Profiles per day, no candles | Daily profile, composite, zones | `[Pz8f0wWW12M 29:17]` `[VHhvg96W6lc 14:05]` |
| Entry zone | 5 minutes | Fixed profile with delta, big trades | `[06R-ebyOhDI 2:31]` |
| Live trading | 1 minute | Big trades, lines, zones, order panel | `[fZlNGWvd2Ko 2:59]` `[8CWKfoSJu3c 1:40]` |
| Opening | 1 minute or similar | IVB, big trades, imbalances, fixed profile | `[cUTsoU-15Tc 13:07]` |
| Effort | 40 range | Effort zones, moving average, big trades | `[Khgj5q1-ln8 7:28]` `[FawPrRUGNpk 42:03]` |
| Candle framing | 80 range | Profile per candle, numbers on the candle | `[VHhvg96W6lc 21:39]` |
| Pressure | Any | CVD in a second panel | `[0jM5Y31YJak 2:16]` |
| Micro | Seconds | Heatmap, bubbles, CVD, VWAP, volume | `[FawPrRUGNpk 33:45]` |

![Two windows](../images/setups/F07-9-with-heatmap.jpg)
*Heatmap left, 40 range chart right `[FawPrRUGNpk 42:25]`.*

## Menus of the platform

![Header](../images/tools/app-7-header.jpg)
*Head of a chart: contract, days to load, candle type. Next to it: open, high, low, close, change %, ΣV volume, ΔV delta of the candle.*

![Templates](../images/tools/app-6-template-bar.jpg)
*Bottom bar, one click changes the whole view: order flow with volume profile, order flow bid/ask, daily volume profile, daily delta profile, daily
profile values, weekly volume and delta profile, composite profile.*

![Indicator list](../images/tools/app-1-indicator-list.jpg)
*Groups: volume, gamma, statistics, oscillator, overlay, utility. Right: active indicators with delete, copy, settings.*

![Right click](../images/tools/app-4-right-click-menu.jpg)
*Right click menu with shortcuts.*

## Colours

Measured on his screenshots. Video compression changes them a little, so they are rounded.

| Part | His colour | Your app |
|---|---|---|
| Background | `#1A1A1A`, profiles and heatmap black | `#131722` |
| Candle up, down | Bright green, purple `#5C2494` | `#26A69A`, `#EF5350` |
| Buyers, sellers (bubbles) | Green, purple `#642CAC` | `#1B8F3A`, `#7A3FE0` |
| Value area | Orange `#E46424`, blue `#144CAC` or red | `#E0763A` |
| Outside the value area | Yellow or grey | `#8D8A6A` |
| POC | Magenta | `#E040FB` |
| Zone | Olive fill `#342C14`, 20% | `#5B8DEF`, 25% |
| Heatmap asks, bids | Red, white | Same |
| Buttons buy, sell, flat | Green `#0C5C0C`, purple `#4C1C6C`, orange `#FC7C04` | Free choice |

Keep one rule everywhere: **one colour = buyers, one = sellers.** In all panels, without exception. Do not use only red and green if you have
trouble telling them apart.

## Objects the app needs

| Object | Fields |
|---|---|
| Trade | time (UTC, ms), price in ticks, size, side |
| Candle | type, start, end, open, high, low, close, sells per price, buys per price |
| Book change | time, side, price, new size |
| Level | price, kind (POC, VAH, IVB high...), date, touched yes or no |
| Zone | upper, lower, side, setup, created, status |
| Bubble | time, side, size, average price, result (open, rewarded, absorbed) |
| Signal | time, setup, rule numbers, entry, stop, targets, bias, screenshot |
| Paper trade | signal, fills, fees, stop history, best and worst point, result in R |
| Day | date, bias, note, regime, loss limit used |

"Stop history" matters: only with it can you check later whether trailing helped you or cost you money.

## Order of building

The same as in the [build plan](../11-build-plan.md#phases).

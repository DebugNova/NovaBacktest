# Liquidity heatmap

**In one sentence:** the order book over time, bright where many orders wait.
**Platform name:** DeepDom. **Data:** order book (level 2) plus trades. **Priority:** must for F09, hardest part to build.

## How your app should draw it

![Explained](../images/diagrams/tool-heatmap.png)

![Structure](../images/tools/heatmap-6-structure.jpg)
*His drawing: left of the line the past, right the current book `[FawPrRUGNpk 8:25]`.*

## On his screen

![Overview](../images/tools/heatmap-1-overview.jpg)
*NQ live on 4 May 2026. Red = sell orders above, white = buy orders below, line = best bid and ask, circles = big trades, right edge = the book
now `[FawPrRUGNpk 24:04]`.*

![Whole window](../images/tools/heatmap-5-window.jpg)
*The whole window with tools and volatility gauge `[FawPrRUGNpk 27:39]`.*

![Clean](../images/tools/heatmap-2-clean.jpg)
*Zoomed in: fewer levels, each clearly visible `[FawPrRUGNpk 26:03]`.*

![Zoomed out](../images/tools/heatmap-3-zoomed-out.jpg)
*Zoomed out: only the walls that really matter remain, for example 27,940 at the top `[FawPrRUGNpk 28:38]`.*

![Only walls](../images/tools/heatmap-4-only-walls.jpg)
*Below the market in a crash: several resting walls, the possible targets `[FawPrRUGNpk 43:15]`.*

## How he works with it

1. **Mark** the brightest levels with a line, on both sides `[FawPrRUGNpk 26:27]`.
2. **Zoom out** to find the one wall that dominates `[FawPrRUGNpk 33:18]`.
3. **Watch the arrival:** are the bubbles absorbed, or do they eat the wall?
4. **After a break:** do fresh orders appear behind price?
5. **Next target** = the next wall.
6. If a wall **disappears or moves** before price arrives, forget it. In the live part he watches sellers raise their level step by step
   `[FawPrRUGNpk 37:34]`.

All patterns with pictures: [04](../04-liquidity-heatmap.md). Live story step by step: [F09](../setups/F09-heatmap-break-and-protect.md).

## Settings

![Settings](../images/tools/heatmap-7-settings.jpg)
![Bottom bar](../images/tools/heatmap-8-indicator-bar.jpg)
*Four sliders. In the bottom bar: candles, bubbles, volume, VWAP, CVD, Imp. L, and three profiles.*

| Slider | Effect | His value |
|---|---|---|
| Liquidity contrast | Weak levels fade out | About 80% for only the most important levels |
| Top contrast | Brightness of the strongest levels | **shown** at the maximum |
| Bubble size | Size of the circles | Medium |
| Bubble grouping | Joins trades close to each other | 70 to 75% for absorption |

**said** `[FawPrRUGNpk 27:27 to 28:32]`

## Build it

Formula: `Book` in [file 10](../10-indicator-formulas.md#order-book). Data: [Binance steps](../09-data.md#technical-details-for-the-builder).

- [ ] Draw with WebGL or as an image per time step. Normal web elements are far too slow
- [ ] One column every 250 ms or slower, one row per tick or price group
- [ ] Brightness = size / 99th percentile of the visible sizes, then the contrast slider
- [ ] Red above price, white below. When price crosses a level, the colour changes with the side
- [ ] Bubbles on top, line for best bid and ask
- [ ] Zoom changes the grouping of prices, so that walls stay visible
- [ ] Record it from day one, history cannot be bought cheaply
- [ ] When the connection breaks: grey area, never invent data

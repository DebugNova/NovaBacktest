# 08 Software and equipment

What he uses and what your software has to copy. **docs** = public DeepCharts help and price pages, read on 2026-12-30.

## His tools

| Tool | Use | Evidence |
|---|---|---|
| **DeepChart** | Charts, footprint, profiles, big trades, replay, order entry | **said**, all videos |
| **DeepDom** | Liquidity heatmap and order book | **said** `[FawPrRUGNpk 26:11]` |
| **dxFeed** | Data feed | **shown** in the corner of his charts |
| **Interactive Brokers** | Broker for the 20R trade, "IKBK" in the order panel | **said** `[8CWKfoSJu3c 8:38]` |
| **MultiCharts**, Python | Backtests | **said** `[LQvv5xgy_ik 28:29]` `[StaphlRH8NQ 7:24]` |
| **Excalidraw** style whiteboard | Drawings in the videos | **shown** |
| Laptop, two extra monitors, one with charts and one with the heatmap | - | **shown** `[8CWKfoSJu3c 0:00]` |

You do not need special hardware to start. A normal PC with one extra monitor is enough (**mine**).

## What DeepCharts costs

| Product | Price per month | Contains |
|---|---|---|
| DeepChart Orderflow | $45 | Order flow tools |
| DeepChart Advanced | $69 | Also needed for Deep-M Effort |
| DeepChart Pro | $125 | Everything |
| DeepDom | $39 | Heatmap |

Plus tax, cheaper with long contracts. **Real time data costs extra**, a feed delayed by 15 minutes is included (**docs**,
[DeepChart prices](https://www.deepcharts.com/pricing/deepchart), [DeepDom prices](https://www.deepcharts.com/pricing/deepdom)).
The delayed version is enough to study his exact tools on past days while you build your own.

## What to build, by importance

**Each tool has its own page** with detailed pictures, his use, settings and a checklist: start with [app layout](indicators/21-app-layout.md) and
[footprint](indicators/01-footprint.md). The full list is in the [README](README.md#one-page-per-tool).

**Must** = he uses it in his setups. **Later** = helpful. **Skip** = not needed for his method.

### Charts

| Feature | What it does | Priority |
|---|---|---|
| Candles by time | 1 and 5 minutes are his standard | Must |
| **Range bars** | A new candle after a fixed number of ticks. 40 and 80 on NQ | Must |
| Volume, tick, delta, Renko bars | Other ways to cut candles | Later |
| Cash session filter | Shows and counts only 9:30 to 16:00 | Must |
| Drawing: line, box, text, long/short tool | Zones with price labels. The trade tool shows risk to reward | Must |
| **Replay** | Plays a past day tick by tick, x1 to x200 | Must |

![Chart types](images/ui-chart-types.jpg)
*All chart types with the preset values. "r" is range in ticks, "v" volume, "t" trades, "dv" delta. `[VHhvg96W6lc 24:44]`*

![Replay](images/ui-replay.jpg)
*Replay with start date and speed buttons. `[cUTsoU-15Tc 11:01]`*

### Order flow tools

| Tool | What it shows | Data | Priority |
|---|---|---|---|
| **Big Trades** | Large executed orders as bubbles | Trades | Must |
| Deep Trades | The same, plus the resting order they hit, in four symbols | Order by order (MBO) | Skip at first |
| **Deep Print** (footprint) | Bid, ask, delta or volume per price inside the candle | Trades | Must |
| **Deep Profile** | Volume and delta profile: daily, fixed, visible, composite | Trades | Must |
| Merge and split of profiles | Joins several days | Trades | Must |
| Profile values | Only the lines POC, VAH, VAL, VWAP | Trades | Must |
| **CVD** | Sum of the delta, line or candles | Trades | Must |
| **Bar statistics** | Table under the chart: volume, delta, trade count delta | Trades | Must |
| On candle stats | The same numbers above each candle | Trades | Must for F08 |
| **VWAP** with bands | Average price of the day, 1, 2, 3 deviations | Trades | Must |
| Imbalance tracker | Zones where one side dominates over several prices | Trades | Must |
| **IVB** | Opening range, middle, targets, bias | Trades | Must |
| Effort (NQ) | Zones of least resistance, secret formula | Trades (likely) | Substitute, later |
| Deep-V Tracker | Lines for absorption and pressure, from Volumetrica | - | Later |
| Deep Wall | Rare walls on ES | - | Skip |
| Speed of tape | Contracts per 10 seconds | Trades | Later |
| ADR target, ATR | Average daily movement | Candles | Later |
| Gamma, option flow | Pressure from options | Options data | Skip at first |

![Indicator list](images/ui-indicator-list.jpg)
*Part of his indicator list. "Deep-M" are his own models. `[VHhvg96W6lc 24:29]`*

![Bar statistics](images/bar-statistics.jpg)
*Rows: ΣV total volume, ΔV delta, ΔNT difference in the number of trades. `[o-w5Gxss6T0 2:20]`*

### Heatmap

| Feature | Priority |
|---|---|
| Order book over time as colour, best bid and ask, bubbles | Must for F09 |
| Order book ladder with a volume profile | Must for F09 |
| Contrast, bubble size, bubble grouping | Must for F09 |
| VWAP, CVD, volume and daily profile on the map | Later |
| Marker "liquidity was reloaded" | Later |
| Iceberg detector | Later. Exact only with MBO data |
| Volatility gauge | Later |

His bottom bar offers candles, bubbles, volume, VWAP, CVD, "Imp. L", three profile types, DOM, trading panel and time and
sales **shown** `[FawPrRUGNpk 37:10]`.

### Trading and safety

| Feature | Priority |
|---|---|
| Journal and report: equity, drawdown, results per hour | Must |
| Paper trading with stop and target | Must before real money |
| Loss limit per day that blocks new orders | Must before real money |
| Real order entry, orders on the chart | Last step |

![Order panel](images/trade-panel-best-day.jpg)
*Order panel: open quantity, open and daily result, buttons for market, bid/ask, limit, stop. `[fZlNGWvd2Ko 2:59]`*

## His settings

| Setting | Value | Evidence |
|---|---|---|
| Big Trades filter, NQ, 1 minute | 60 contracts | **docs** ([templates](https://www.deepcharts.com/helpcenter/article/orderflow-templates-and-workspaces-deepchart)), fits his bubbles, which start at 60 **shown** |
| Big Trades filter, NQ, 5 minutes | 80 | **docs** |
| Big Trades filter, ES, 1 and 5 minutes | 150 and 170 | **docs** |
| Big Trades filter, gold (GC), 1 and 5 minutes | 40 and 60 | **docs** |
| Footprint price grouping | NQ 4 ticks, GC 3 ticks, ES 1 tick | **docs** |
| Effort chart | NQ 40 range | **shown**, **docs** |
| Candle framing chart | NQ 80 range | **said** `[VHhvg96W6lc 21:36]` |
| Three footprint view, range | NQ 40, GC 25, ES 12 | **docs** |
| Opening range | 30 minutes | **said**. The platform's default is 60, "30 recommended by the team" (**docs**) |
| Value area | 68 or 70% | **said**, default 70 (**docs**) |
| VWAP | Daily, bands at 1, 2, 3 deviations | **docs** |
| CVD | Period: 1 day | **shown** `[FawPrRUGNpk 39:08]` |
| Profile source | Cash session only | **said** `[Pz8f0wWW12M 29:01]` |

"There is no hard rule" for the big trade filter (**docs**). It must be set again for every market and every volatility.
For crypto use a percentile, see [10](10-indicator-formulas.md#big-trades).

## His colours

Green for buyers and purple for sellers on newer charts, green and red bubbles on older ones. POC magenta. Heatmap red for
asks and white for bids. For your own app see [app layout](indicators/21-app-layout.md#colours).

## Free software to try today

[Flowsurface](https://github.com/flowsurface-rs/flowsurface) is a free, open source desktop app with footprint, heatmap,
order book ladder and time and sales, for Binance, Bybit, OKX, Hyperliquid and MEXC, on Windows, Mac and Linux (**web**). It covers
a large part of what you need for crypto. Use it to learn while your own app grows, and as a check that your numbers are
right. Its licence is GPL-3.0: if you copy its code into an app that you give to others, your app must be open source too.

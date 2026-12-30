# Order flow setup

**To build the order flow view in this website: open [PROMPTS.md](PROMPTS.md).** The plan is in [11](11-build-plan.md), what is done is in [STATUS.md](STATUS.md).

## The knowledge: order flow information from Fabervaale ENG

Everything the 14 videos in the library teach about order flow, plus what is needed to build your own version of his
software. Made on 2026-12-30 from the full transcripts, the screenshots, and the public help pages of DeepCharts.

The teacher is Fabio Valentini. He calls himself Fabervaale, trades Nasdaq futures (NQ) and helped build the platform
DeepCharts.

## Read in this order

| File | What you get |
|---|---|
| [01 Order flow from zero](01-order-flow-from-zero.md) | How a market really moves: orders, book, footprint, delta. Start here |
| [02 Patterns](02-patterns.md) | Absorption, aggression, exhaustion, sweeps, CVD divergence. How to recognise each one |
| [03 Volume profile and auction](03-volume-profile-and-auction.md) | POC, value area, low volume nodes, daily bias, balance and imbalance |
| [04 Liquidity heatmap](04-liquidity-heatmap.md) | Resting orders, reloads, icebergs, walls, the "grill" |
| [05 Setups](05-setups.md) | His 9 setups as step by step rules, with entry, stop, target and checklist |
| [06 Risk and trade management](06-risk-and-trade-management.md) | Risk per trade, trailing, scaling in, prop firm versus own account |
| [07 Mindset and routine](07-mindset-and-routine.md) | His rules for discipline, journal and practice |
| [08 Software and equipment](08-software-and-equipment.md) | What DeepCharts contains, his templates and settings, what he uses |
| [09 Data](09-data.md) | Which data each tool needs, where to get it, what is free and what is not |
| [10 Indicator formulas](10-indicator-formulas.md) | Exact definitions with tested Python code, for building the software |
| [11 Build plan](11-build-plan.md) | Architecture, rules and phases for the order flow view of this website |
| [12 Other edges](12-other-edges.md) | His long term models: earnings, politicians, options, Bitcoin |
| [13 Glossary](13-glossary.md) | Every term in one or two sentences |
| [14 Open questions](14-open-questions.md) | What he never explains, where he contradicts himself, what you must decide |
| [15 Video notes](15-video-notes.md) | One short note per video, with the best timestamps |

**To learn:** 01 to 07. **To build:** give Claude Code 08 to 11 and 14, then the page of each tool, then the page of each setup.

### One page per setup

Long and short diagram, a look-alike that is not valid, the real trade picture by picture, exact prices, logic for the app.

| | Setup | Pictures |
|---|---|---|
| F01 | [IVB model 1](setups/F01-ivb-model-1.md) | 9 steps of one day |
| F02 | [IVB model 2](setups/F02-ivb-model-2.md) | 14 steps, two days, exact entry |
| F03 | [Failed auction](setups/F03-failed-auction.md) | The "20R" trade with every stop, and a second trade |
| F04 | [Value area retest](setups/F04-value-area-retest.md) | Bias day by day, one short, one long |
| F05 | [Delta zone](setups/F05-delta-zone.md) | Two trades |
| F06 | [Momentum with big trades](setups/F06-momentum-big-trades.md) | Competition day, and his best day with every stop |
| F07 | [Effort zone](setups/F07-effort-zone.md) | One week, with losers |
| F08 | [Candle framing](setups/F08-candle-framing.md) | Two entries, and the same idea on the daily chart |
| F09 | [Heatmap break and protect](setups/F09-heatmap-break-and-protect.md) | One live hour in 15 steps |

### One page per tool

How it looks, how he reads it, settings, how your app should draw it, checklist for building.

| Chart | Order flow | Levels | Book | App |
|---|---|---|---|---|
| [Range candles, candle framing](indicators/10-range-candles-and-candle-framing.md) | [Footprint](indicators/01-footprint.md) | [Volume profile](indicators/06-volume-profile.md) | [Heatmap](indicators/13-heatmap.md) | [Layout, menus, colours](indicators/21-app-layout.md) |
| [Volume](indicators/04-volume.md) | [Delta](indicators/02-delta.md) | [IVB](indicators/11-ivb.md) | [Order book](indicators/14-order-book.md) | [Replay](indicators/17-replay.md) |
| [Bar statistics](indicators/05-bar-statistics.md) | [CVD](indicators/03-cvd.md) | [VWAP](indicators/09-vwap.md) | [Icebergs, reloads](indicators/15-icebergs-and-reloads.md) | [Drawing, position tool](indicators/18-drawing-and-position-tool.md) |
| [Volatility](indicators/16-volatility.md) | [Big trades](indicators/07-big-trades.md) | [Effort zones](indicators/12-effort-zones.md) | | [Order panel](indicators/19-order-panel.md) |
| | [Imbalance lines](indicators/08-imbalance-lines.md) | | | [Reports](indicators/20-reports.md) |

### Pictures

| Folder | Content |
|---|---|
| `images/setups` | Screenshots of his trades, in order, full resolution |
| `images/tools` | Screenshots of every tool and menu |
| `images/diagrams` | Clean drawings made by code: 18 setup diagrams, 11 pictures of how your app should look |
| `images` | Pictures for the lessons 01 to 15 |
| `draw` | The scripts for the diagrams. Change a rule, run them again |

## The five things that matter most

1. **Order flow has two sides.** Aggressive orders (market orders) push price. Passive orders (limit orders) hold it.
   Everything else compares the two: how much effort was spent, and how far did price move?
2. **He never trades a signal alone.** The order is always: bias for the day, then a location, then order flow as the
   trigger. A big bubble in the middle of nowhere is not a trade.
3. **The free road is crypto.** Crypto exchanges give away every trade and the whole order book in real time. Real Nasdaq
   and S&P data comes from the CME, which charges for it whatever software you use. Spot forex has no real volume at all.
   See [09](09-data.md).
4. **Most of the software can be copied exactly, two parts cannot.** Footprint, delta, profile, bubbles, heatmap and VWAP
   are plain arithmetic. "Deep-M Effort" and the statistics behind "Deep-M IVB" are secret. For IVB the target could be
   measured from his screen, see [10](10-indicator-formulas.md#ivb). For Effort only a substitute is possible.
5. **None of this is proven for you yet.** He shows chosen examples. The only test with numbers is the opening range
   breakout. Test every setup on data before you risk money.

## How to read the evidence marks

| Mark | Meaning |
|---|---|
| **said** | He says it. The source is behind it: `[Pz8f0wWW12M 11:30]` is the video ID and the time |
| **shown** | Visible on his screen but not said |
| **docs** | From the public DeepCharts help pages or price pages, read on 2026-12-30 |
| **web** | From another website, linked where it is used |
| **mine** | My own interpretation, suggestion or calculation. Not from him. Check it before you rely on it |

Times are New York time unless a line says otherwise. His own charts run on Central European Time, so the New York open
at 9:30 is 15:30 on his screen. For a few weeks in March and in autumn it is 14:30, because the clocks change on other dates.

## The 14 videos

| Video ID | Date | Title | Use |
|---|---|---|---|
| Pz8f0wWW12M | 2026-02-11 | The Only Orderflow Guide You'll Ever Need | Core: basics, patterns, profile, bias |
| FawPrRUGNpk | 2026-05-07 | The Only Liquidity Guide You'll Ever Need | Core: heatmap, with a live session |
| cUTsoU-15Tc | 2026-02-17 | The Simplest Orderflow Trading Model | Core: opening range breakout (IVB) |
| Khgj5q1-ln8 | 2026-02-21 | My Signature Orderflow Model | Core: Deep Effort |
| VHhvg96W6lc | 2026-11-12 | If I Had to Start from Zero | Core: auction theory, candle framing, building a position |
| 06R-ebyOhDI | 2025-11-19 | How To Find The BEST Entry Zones | Core: entry zones from the delta profile |
| o-w5Gxss6T0 | 2025-09-24 | 3 Order-flow Trading Tricks Exposed! | Core: delta, real fair value gap, CVD |
| LQvv5xgy_ik | 2026-05-13 | Exposing my Risk Management Protocol | Core: risk |
| 0jM5Y31YJak | 2025-05-05 | My Top 3 Trades from the Competition | Example: momentum shorts |
| 8CWKfoSJu3c | 2026-01-19 | How I did 20R in one NQ Session | Example: failed auction short |
| fZlNGWvd2Ko | 2025-11-05 | My Best Trading Session of the Month | Example: scaling in |
| jasv3L-d8ZE | 2025-10-17 | Watch me Manage a -10.000$ trading Session | Example: a bad day |
| 0KyIEdvVKMQ | 2025-11-12 | Winning the Mental Game of Trading | Mindset |
| StaphlRH8NQ | 2026-06-16 | 5 Edges that refuse to die | Statistics for IVB, long term models |

## About his results

He shows competition results of +68.6% and +89.5% for two quarters and +545.1% over 2,350 trades `[LQvv5xgy_ik 24:40, 25:03]`
`[0KyIEdvVKMQ 0:33]`. Three things to know:

- The big number is a **sum** of separate contests, not one account that grew by that much: his slide adds 68.6 and 89.5
  to a "cumulative" 158.1.
- In the quarter with +68.6% the maximum drawdown was 22% **shown**. He says himself that this kind of risk is only for
  competitions, not for an own account `[LQvv5xgy_ik 17:47, 24:59]`.
- I found no independent page that confirms the exact figures. The place to check is the official standings of the
  World Cup Trading Championships.

This folder is private study material. The pictures come from his videos, so do not publish them. Nothing here is
financial advice, and no setup is promised to make money.

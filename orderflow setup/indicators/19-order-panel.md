# Order panel and orders on the chart

**Priority:** first only as **paper trading**. Real orders are the last step, see [build plan](../11-build-plan.md#phases).

| English | Italian, other colours |
|---|---|
| ![Panel](../images/tools/app-8-order-panel.jpg) | ![Panel 2](../images/tools/app-9-order-panel-purple.jpg) |

*`[8CWKfoSJu3c 2:13]` and `[fZlNGWvd2Ko 2:59]`*

| Field | Meaning |
|---|---|
| NQ-202512 | Contract, December 2025 |
| Open Qty | Open contracts, negative = short |
| Open P/L, Daily P/L | Result of the open trade, closed result of the day |
| Qty, Broker, Account, Ticks diff. | Settings of the next order |
| MKT | At once at the market |
| BID / ASK | Limit at the best bid or ask |
| LMT, STP, STP LMT | Click on the chart to place the order |
| Cancel, Flat | Cancel all orders, close everything |
| OCO strategy | Stop and target together, in ticks |

## Orders on the chart

![Orders](../images/tools/app-10-orders-on-chart.jpg)
*Position 14 contracts at 24,568.38, stop at 24,565 (-$980), target at 24,655.75 (+$24,500). Each line shows the money and can be moved with
the mouse `[fZlNGWvd2Ko 2:59]`.*

![Several stops](../images/tools/app-11-bracket-stops.jpg)
*Four stop orders of 3 contracts at different prices: he builds a position in steps `[jasv3L-d8ZE 1:25]`.*

## How he works with it

- He moves the stop line by hand, again and again. The full lists are in [F03](../setups/F03-failed-auction.md#how-he-moved-the-stop) and
  [F06](../setups/F06-momentum-big-trades.md#how-he-moved-the-stop).
- The number on the stop line is what he keeps in the worst case. When it turns positive, the trade is safe.
- He adds with **stop orders above the market** (long), so he buys only when price confirms it.

## Build it as paper trading

- [ ] Fills from the real order book: `market_order` in [file 10](../10-indicator-formulas.md#order-book), a limit order is filled only when price trades **through** it
- [ ] Fees and slippage from the start
- [ ] Stop and target as lines that can be moved, with money and R
- [ ] Loss limit per day: locks new orders and shows a red banner
- [ ] Every order stores the setup and the rule numbers
- [ ] Button "break even" and "close all"

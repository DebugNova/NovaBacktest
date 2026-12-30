# Current state

Last updated: 30 December 2026, version 1.4.0. All unit and browser tests pass. Code is on GitHub: DebugNova/NovaBacktest, branch `main`. Price data, `cache/` and `userdata/` are not uploaded.

## Built so far

- Replay with sessions, any timeframe from 1m to monthly, up to four charts, jumps to Asia, London and New York
- Paper trading: market, limit and stop orders, risk sizing, draggable stops and targets, partial closes, going back in time
- Trades, Analytics and Sessions pages, notes, setups, CSV export
- About 25 drawing tools, ICT presets with one-click fitting, own presets, text and colors
- 19 indicators, including killzones, key opens, liquidity, structure, order blocks, fair value gaps
- Higher timeframe candles beside the chart, up to four groups

## Order flow view (being built, branch `order-flow`)

Built in phases. The state of each phase is in `orderflow setup/STATUS.md`, how it works in `docs/ORDERFLOW.md`. The work stays on this computer: commit, never push.

## Latest changes (1.4.0)

- Indicator window: an added indicator leaves the list and its row travels to "On this chart"; removing sends it back. Search, hide, settings, and a plus for a second EMA or SMA.
- Movement across the interface (`public/js/motion.js`): dialogs, menus, messages, side and bottom panels, focus mode, highlights, lists, pages. Charts fade between timeframes and dates (`veil()`) and slide for a new candle (`slideTo`); prices are always exact at once.
- The owner cares a lot about these small details. Any new element should enter, move and leave smoothly.

## Changes in 1.3.0

- Draggable borders between charts in every layout, sizes saved per session (`buildSplits()`). The edges of the replay bar resize, open and close the bottom panel (`grip('y')`).
- Scroll all charts together (layout menu, off by default), select bar (X), right-click menus on both axes, timeframe button and enlarge button on each chart.
- With the order panel open, the planned entry, stop and target show on the chart and can be dragged (`draftOrder()`, `moveDraft()`).
- Level names are drawn last with an outline (`words()`), price tags hide the scale numbers they would cover, and higher timeframe candles shrink on narrow charts.

## Changes in 1.2.0

1. **Candles:** holiday sessions are left out, session jumps pass over them, and a jump refits the price scale.
2. **Trend lines:** a slightly moving click no longer ends the line early. Trend line has its own button. New settings: extend left or right, arrows at both ends, pips/bars/angle label. Shift gives flat, upright or 45° lines.
3. **Higher timeframe candles:** the owner asked for the layout seen in TTrades videos, with a free choice of timeframe per group.
4. Dragging the chart up and down no longer turns off auto-fit by default (setting "Drag the chart up and down freely").

## What the owner asked for, in general

- Look and feel of FX Replay and TradingView, grey chart, dark frame
- Very smooth movement, as much chart area as possible, good on every screen size
- Midnight Open and New York Open drawn automatically
- EURUSD only for now

## Known limits

- No candles below 1 minute: the data has none.
- No news calendar and no order flow: the data has none.
- Drawdown is measured on closed trades only.
- Automatic swings, structure and order blocks appear a few candles late, because they wait for confirmation.
- Automatic ICT markings follow fixed rules and will not always match a chart marked by eye.

## Ideas not started

- More markets, and SMT divergence between EURUSD and GBPUSD
- Labels for candle 1, 2 and 3 on the higher timeframe candles, as in the TTrades model
- Chart picture saved with each trade
- Drawings shown only on chosen timeframes

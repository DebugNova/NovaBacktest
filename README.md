# Backtest Replay

Replay 38 markets candle by candle, trade them, and see your statistics. It runs entirely on this computer.

## Start

Double-click `start.bat`. It opens http://localhost:5178. Keep the black window open while you use the app.
It needs Node.js 20 or newer and has nothing else to install.

## Live charts

Press **Live** at the top for moving candles: forex, indices, metals and crypto, from 1 second to monthly. Click the market name or start typing to search.

- MetaTrader 5 must be installed and logged in. If it is closed, the app starts it. Python 3.12 or newer is needed once, the rest is set up by itself.
- Bitcoin and Ethereum come from Binance when the account does not offer it.
- The page only reads prices and open trades. It cannot place orders.
- If a market is not found, add your broker's name for it in `config.json` under `live`, `names`.

## Order flow

Press **Order flow** at the top (or Alt+O) for the second view: who buys and who sells, trade by trade. It uses free data of Binance futures: Bitcoin and other crypto, and Binance's own small markets for the Nasdaq (QQQ), the S&P 500 (SPY), gold, silver, oil, EUR/USD, GBP/USD and USD/JPY. It is for paper trading only and cannot send real orders.

First time: press **New here? Two minute tour** at the bottom. It loads five days and ends with your first paper trade.

- **Workspaces** (1, 2, 3): Bias with profiles day by day, Execution with footprint, delta, CVD and paper orders, Liquidity with heatmap, order book and trades.
- **Live or replay**: live needs the internet. Replay plays stored days trade by trade, up to 400 times as fast, and never shows anything of the future. Past days are free (Market data, D). Past order books cannot be downloaded, only recorded while the server window is open.
- **Setups** (F explains them): nine setups check their rules by themselves and report when one is ready. They never send an order.
- **Backtest** (K): tests the setups on all stored days, with fees and slippage. It shows how sure the numbers are, compares them with a coin, and keeps the newest fifth of the days locked for one final check. Every trade opens in replay.
- **Morning and evening** (Shift+M): levels of yesterday, bias, zones, loss limit and checklist. In the evening the trades, a note, and what you repeated.
- **Templates** (P): ready views for Bias, Opening, Scalping, Range 40, Candle framing and Liquidity, and your own.
- **Second screen**: the three dots of a panel, "In its own window". It follows the clock, the crosshair and your drawings.
- **Search** (Ctrl+K or /): everything the view can do.
- **Look**: settings have a light look and colours for red-green weakness.
- **Backup**: settings, "Backup and restore". Market data is not in it, it can be downloaded again.

The Nasdaq, S&P, gold and currency markets are Binance's own, not the futures of the CME. QQQ and SPY show the price of the fund, not NQ or ES points, and volume and order book hold only what is traded on Binance. To check on this computer that their live feed works: `node tools/flow/check-markets.mjs`.

Numbers of the setups are start values, not proven ones. Run the backtest before you trust any of them. Without the page: `node tools/flow/backtest.mjs BTCUSDT`.

## Data

- Price data is not part of this repository. It is read from the folder set in `config.json` (`dataDir`, full path or relative to this folder), laid out as `EURUSD/2025/EURUSD_1m_2025.csv`. The first start converts it into `cache/`, which takes a few seconds. New or changed CSV files are picked up at the next start.
- Replay runs on 1-minute candles from 2019 onward. All other timeframes are built from them, so there are no candles below 1 minute.
- Christmas Day sessions are left out because the market is closed and the few stray quotes look like ghost candles. Settings, Chart turns this off.
- Older hourly (2003+) and daily (1973+) data is shown as background on the 1h, daily, weekly and monthly charts.
- 4h, daily and weekly candles follow the forex day, 17:00 to 17:00 New York time.
- Every session is in one market. A market is prepared the first time it is opened, which takes a few seconds and about 65 MB. `docs/DATA.md` says how to add one.

## How fills work

- Prices in the data are treated as bid prices. Buys pay the spread you set for the session.
- If the stop loss and take profit are both touched in the same minute, the stop loss counts.
- If price gaps past a stop, it fills at the first price after the gap.
- Going back in time undoes trades made after that point. The app asks first.

## Drawing and ICT presets

- The blue ICT button holds ready-made liquidity lines, fair value gaps, order blocks, breakers, structure, price paths and fibs. Click a candle or gap and the preset fits itself, or drag to draw by hand.
- Select any drawing to change its color, add text or save it as your own preset. Star a preset to keep it on the favorites bar; Alt+1 to Alt+9 pick them.
- Price path and ghost candles show where you expect price to go. Click each turning point, then double-click.
- Automatic indicators (liquidity, structure, order blocks, gaps) use closed candles only. A swing appears a few candles after it forms, because it is not confirmed before that.
- Key opens such as Midnight Open and New York Open are edited in Settings, Key opens.

## Higher timeframe candles

The HTF button shows bigger candles to the right of price, for example 15m and 1h on a 1m chart. Click a timeframe name above the candles to change it, or press HTF to choose up to four timeframes, how many candles each shows and how wide they are. "Auto" picks fitting timeframes when you switch the chart.

## More room

Press F for focus mode. Drag the borders between charts, the replay bar and the side panel to resize them. Double-click a border between charts to make them equal. Press ? for all shortcuts.

## Your work

Sessions, drawings and settings are saved in `userdata/`. Copy that folder to back them up. The order flow view also has its own backup in its settings.

## Tests

`npm test` checks the calculations. `npm install` once, then `npm run test:browser` checks the app in Chrome.

Notes for developers are in `CLAUDE.md` and `docs/`. The order flow view: `docs/ORDERFLOW.md`.

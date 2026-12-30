# Backtest Replay

Replay EURUSD candle by candle, trade it, and see your statistics. It runs entirely on this computer.

## Start

Double-click `start.bat`. It opens http://localhost:5178. Keep the black window open while you use the app.
It needs Node.js 20 or newer and has nothing else to install.

## Data

- Price data is not part of this repository. It is read from the folder set in `config.json` (`dataDir`, full path or relative to this folder), laid out as `EURUSD/2025/EURUSD_1m_2025.csv`. The first start converts it into `cache/`, which takes a few seconds. New or changed CSV files are picked up at the next start.
- Replay runs on 1-minute candles from 2019 onward. All other timeframes are built from them, so there are no candles below 1 minute.
- Christmas Day sessions are left out because the market is closed and the few stray quotes look like ghost candles. Settings, Chart turns this off.
- Older hourly (2003+) and daily (1973+) data is shown as background on the 1h, daily, weekly and monthly charts.
- 4h, daily and weekly candles follow the forex day, 17:00 to 17:00 New York time.
- To add another market, add it to `symbols` in `config.json` with its digits, pip size and contract size. The interface currently opens the first one, and profit is calculated for pairs quoted in US dollars.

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

Sessions, drawings and settings are saved in `userdata/`. Copy that folder to back them up.

## Tests

`npm test` checks the calculations. `npm install` once, then `npm run test:browser` checks the app in Chrome.

Notes for developers are in `CLAUDE.md` and `docs/`.

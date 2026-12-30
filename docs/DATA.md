# Price data

Source: CSV files in the folder set as `dataDir` in `config.json`, one folder per market and year. Times are UTC. Columns: `timestamp,open,high,low,close,volume`.

| EURUSD | From | Used for |
|---|---|---|
| 1 minute | 1 Jan 2019 | Replay and every timeframe since then |
| 1 hour | May 2003 | Older candles on 1h charts and above |
| Daily | 1973 | Older candles on daily, weekly and monthly charts |

The 1-minute data ends on 23 December 2026. The other markets are described below.

## Candle rules

- Up to 1h, candles start on the clock. Longer ones follow the forex day, 17:00 to 17:00 New York time, like TradingView's forex charts. Daylight saving is handled.
- A daily candle is labelled with its trading date. The Sunday evening open belongs to Monday.
- Minutes without a price change are missing in the data and are not filled in.

## Holidays

On Christmas Day the forex market is shut, but the files still hold a few hundred stray quotes. They looked like floating ghost candles. `holidays()` in `data.js` finds trading days with under 60% of the usual minutes and `Market` drops them before building any candle. The days found are 25 December in 2019, 2020, 2023, 2024 and 2025. The files and the cache are not changed. Settings, Chart, "Leave out holiday sessions" turns this off.

## Checks done on 30 December 2026

- 2,969,830 one-minute candles: no duplicates, no impossible prices, none while the market is closed.
- 5m, 15m and 30m candles for 2024 match the supplied files exactly.
- About 0.5% of the supplied 1h candles for 2024 differ from the supplied 1-minute data. The app trusts the 1-minute data.
- 82 one-minute spikes over 12 pips. The ones looked at mostly fall at scheduled news times or the 17:00 rollover, so they are kept.
- `tools/browser/candles.cjs` rebuilds candles from the CSV files on its own and compares numbers and screen pixels: 13,020 candles, no differences.

## Other markets

38 markets of the folder can be used. Each one is prepared the first time it is opened (about 3 s, 65 MB) into `%LOCALAPPDATA%\BacktestReplay\cache`, outside the synced project folder. EURUSD stays in `cache/`. The 1-minute data starts in 2020 (EURUSD and gold 2019, platinum 2021, XAUEUR 2023).

- Checked on 30 December 2026: all 5m and 15m candles of 2021 and 2025 of all 38 markets match the supplied files, about 7 million candles, no impossible prices.
- The holiday filter is for forex only. Short days of indices and metals are real, for example the trading halts of March 2020.
- Profit in another currency is turned into dollars with the last daily close before the trade (`Market.rate()`), so nothing from the future is used.
- One lot: 100,000 units in forex, 100 oz gold, 5,000 oz silver, 1,000 barrels, 1 dollar (or euro, pound, yen) per point in indices, 1 coin.

## Adding a market

Add a line to `public/js/markets.js`. `csv` is the name of its folder. The server has to be started again.

# Price data

Source: CSV files in the folder set as `dataDir` in `config.json`, one folder per market and year. Times are UTC. Columns: `timestamp,open,high,low,close,volume`.

| EURUSD | From | Used for |
|---|---|---|
| 1 minute | 1 Jan 2019 | Replay and every timeframe since then |
| 1 hour | May 2003 | Older candles on 1h charts and above |
| Daily | 1973 | Older candles on daily, weekly and monthly charts |

The 1-minute data ends on 23 December 2026. About 38 other markets are in the same folder but are not used yet.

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

## Adding a market

1. Add it under `symbols` in `config.json` with `digits`, `pip`, `contract` and `description`.
2. Restart the app so the cache is built.
3. Still to write: a market picker (the app opens the first symbol), profit conversion for pairs not quoted in dollars, and price rounding. Several places round to 5 decimals with `toFixed(5)`.

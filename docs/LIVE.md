# Live charts

The candle workspace with live prices, at `#/live`. Switched with "Backtest | Live". It only reads: no code in `live/` can place, change or close an order, and it must stay that way unless the owner clearly asks. The owner trades from the phone.

## Sources

All markets are in `public/js/markets.js`, one list for Live and Backtest: names brokers use (`mt5`), Binance pair, price files (`csv`), digits, pip, currency, trading day (`cal`, see `CALS` in `time.js`), futures contract it follows, search words, logo.

- MetaTrader 5: forex, indices, metals and energy, as far as the account offers them. `find()` in `reader.py` refuses stocks and funds, because ES, CL and WTI are companies on MetaQuotes-Demo. Missing names go into `config.json`, `live.names`, for example `{ "WTI": ["USOIL.cash"] }`.
- Binance: BTCUSDT and ETHUSDT, when the account has no crypto.
- Trading day: forex 17:00 New York, indices, metals and energy 18:00 (like NQ1! and ES1! on TradingView), crypto midnight UTC.
- Real futures (NQ, ES) need a paid CME data plan. The search says so.

## Path of a price

MetaTrader 5 -> `live/reader.py` (JSON lines) -> `live/index.js` -> server-sent events -> `public/js/live.js` -> `LiveMarket` -> chart.

- `reader.py live` looks at the markets on a chart about 200 times a second and fetches every tick, also late ones. All other markets are looked at 10 times a second for the lists. The server tells it over stdin which ones are on a chart (`hot`).
- Every new minute and every 3 s it sends MT5's official candles, and once a minute the last 240. MT5 sometimes loads minutes later than it shows them, so holes are repaired again and again.
- Measured with real prices: 2 ms from MT5 to the browser, 7 to 8 ms until it is drawn.
- `reader.py history` are workers in three lanes (`chart`, `ticks`, `back`), so opening a chart never waits for a background download.
- **Never ask MT5 for candles of earlier years while the market is open.** Such a request stops all prices of the terminal for 3 to 15 s. `thisYear()` and `quiet()` in `live/index.js` take care of it. Older hours and days come from the price files (`live/older.js`), if their prices agree with MT5 (`sameMarket()`).
- `live/binance.js` sends trades in packets of 25 ms with their high and low.
- Charts below one minute read 1-second bars (`s1` in `LiveMarket`), made from the ticks of the last 6 hours when such a chart is opened.
- The browser loads candles only for markets on a chart. The lists use the last price and the day values the server sends (`d` messages).
- `public/js/livedata.js` (`LiveMarket`, `LiveSeries`, `pack`) runs on the server and in the browser. Both keep the same candles, so a page can join at any time: it loads a snapshot and applies the messages that came after it (`i` counts them).
- The reader starts with the first open page and stops 60 s after the last one is closed. It also stops when the server is gone.

## The broker's clock

MT5 gives times in the broker's own clock. Two kinds look the same for most of the year: New York + 7 h, and Athens time. They differ in the weeks between the American and European clock changes. MetaQuotes-Demo follows **Athens** time (checked against the backtest data for March, April, October and November 2026).
`pickClock()` finds the right one for a new broker: index futures and gold pause from 17:00 to 18:00 New York, so with the right clock no candle falls into that hour. `watchClock()` checks it against new prices all the time. The result is kept per broker in `clocks.json`.

## Files

- `userdata/live.json`: charts, drawings per market, alerts, position size settings. Raise `V` in `live.js` and add a step to `upgrade()` when the shape changes.
- `%LOCALAPPDATA%\BacktestReplay\live`: stored candles per broker and market. Can be deleted, they are loaded again.
- `%LOCALAPPDATA%\BacktestReplay\python`: Python with the MetaTrader5 package, installed by itself the first time.

## In the workspace

`Desk` in `live.js` is `app.live` while Live is open. `app.marketOf(chart)`, `app.drawingsOf(chart)` and `app.side` give the right market, drawings and side panel in both modes. In the chart code use `c.market`, never `c.app.market`.

Position size uses the value per point from the connected account. Prop firms can use other contract sizes for indices, so the panel lets the owner change it per market.

## Known limits

- NAS100 and SPX500 are the broker's CFDs, not the futures. Levels differ by some points and volume is only a number of price changes.
- Seconds reach back 6 hours, minutes about two months, hours and days several years.
- US2000 has no price files, so it has no backtest and less history.
- Alerts need the page to be open. Prices reached while it was closed are reported at the next start.
- Two Live pages at the same time overwrite each other's drawings. The last change counts.

## Tests

`test/live.test.js`, and `npm run test:browser live` with pretend prices (`BT_LIVE=fake`, `live/fake.js`). No test needs MetaTrader or the internet.

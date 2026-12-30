# Backtest Replay

A local web app for replaying markets candle by candle, trading it on paper and reading the statistics. The owner is an ICT trader and compares everything with TradingView and FX Replay. Read `docs/HANDOFF.md` for the current state and open ideas.

## Commands

- Start: `start.bat`, or `npm start`, then http://localhost:5178
- Unit tests, about 2 s: `npm test`
- Browser tests, about 20 s: `npm install` once, then `npm run test:browser` (one suite: `npm run test:browser htf`)
- Rebuild the price cache: `npm run build-data`

The owner often has the app open on port 5178. Files in `public/` are served from disk, so a page reload shows changes. Only changes to `server.js`, `scripts/`, `live/`, `flow/` or `config.json` need `start.bat` closed and started again; ask the owner to do that instead of ending their process.

## Rules

- `userdata/` holds the owner's real sessions, trades and settings. Never edit it or test against it. The browser tests use a temporary folder through `BT_USERDATA`.
- The CSV folder named in `config.json` is read-only source data.
- No future data on the chart. Only bars `[0, series.n)` may be read, and the last one is partial. ICT detection uses closed candles only (`closedCount`). A unit test guards this.
- When the shape of saved settings or sessions changes, raise `v` and add an upgrade step (`start()` for settings, `openSession()` for sessions, both in `app.js`). Keep every choice the owner made.
- Plain JavaScript modules, no framework, no build step, no runtime dependencies. Keep it that way unless the owner agrees.
- New features should not take chart space by default.
- Keep movement smooth: draw through `chart.draw()` or `drawCross()`, never directly from an input event. A full draw should stay under about 5 ms.
- Nothing should pop in or out. Use the helpers in `motion.js`: `leave()` before removing, `flip()` for lists, `slideMark()` for a chosen button, `veil()` for the chart. Keep it under about 250 ms and never delay prices.
- Interface text is short, plain English. Use `put()` instead of `replaceChildren()`; it skips empty values.

## Live charts

The candle workspace with live prices from MetaTrader 5 and Binance, at `#/live`. Read `docs/LIVE.md` before changing it.

- Code: `live/` (server, everything under `/api/live`), `public/js/live.js` (the desk), `public/js/livedata.js` (growing candles), `public/css/live.css`.
- Never request MetaTrader history of earlier years while the market is open: it freezes all prices for seconds. See `docs/LIVE.md`.
- Read-only: never add code that can place or change an order unless the owner clearly asks for it.
- The owner agreed to Python for reading MetaTrader 5. The rest stays plain JavaScript without packages.
- In chart, indicator and drawing code use `c.market` and `c.draws`, never `c.app.market`: in Live every chart has its own market.

## Order flow view

A second face of the app at `#/flow`, switched at the top or with Alt+O. The candle view must not change because of it.

- Code: `public/js/flow/` (view), `public/js/flow/calc/` (pure calculations, also run in Node), `public/css/flow.css`, `flow/` (server, everything under `/api/flow/`), `test/flow/`, `tools/browser/flow-*.cjs`.
- Rules, phases and state: `orderflow setup/11-build-plan.md`, `PROMPTS.md`, `STATUS.md`. That folder is private study material: keep this repository private. Its pictures never go into the app.
- Settings: `userdata/flow/`, with their own version `V` and `upgrade()` in `public/js/flow/store.js`.
- Live and replay use the same event stream. Prices are whole ticks, times UTC milliseconds. No future data.
- Style names of `app.css` such as `.row` and `.cell` also apply here. Pick other names for new parts.

## Where things are

| File | Job |
|---|---|
| `server.js` | Static files, price data, saving sessions and settings. Local access only |
| `scripts/build-data.js` | CSV files to one compact file per market, dollar rates |
| `public/js/markets.js` | Every market for Live and Backtest: names, digits, trading day, search words |
| `public/js/picker.js` | Symbol search and logos |
| `public/js/time.js` | Time zones, trading days per kind of market, candle boundaries, session times |
| `public/js/data.js` | `Market` and `Series`: building every timeframe from 1-minute data, holidays |
| `public/js/engine.js` | Simulated broker: fills, stops, balance, going back in time |
| `public/js/stats.js` | Performance statistics |
| `public/js/chart.js` | Canvas chart, mouse and touch input, animation, order lines |
| `public/js/drawings.js` | Drawing tools, ICT presets, one-click fitting, undo |
| `public/js/indicators.js` | Indicators and ICT detection |
| `public/js/htf.js` | Higher timeframe candles beside the chart |
| `public/js/app.js` | Workspace, replay, order panel, dialogs, shortcuts, saving |
| `public/js/pages.js` | Sessions, Trades and Analytics pages |
| `public/js/motion.js` | Interface movement helpers |
| `public/js/ui.js` | Small interface helpers: menus, dialogs, color picker, tooltips |

More detail: `docs/ARCHITECTURE.md` (how the parts work), `docs/DATA.md` (price data and candle rules).

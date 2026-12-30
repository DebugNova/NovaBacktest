# Order flow view

A second face of the app at `#/flow`. `app.route()` loads `flow/view.js` only when it is needed and calls `close()` when it is left, so neither view runs behind the other.

## Frame

- `switch.js`: the "Candles | Order flow" switch and Alt+O. The last choice is stored as `face` in the order flow settings.
- `view.js`: top bar, tool bar, side panel, replay bar, keys. `listen()` and `every()` register things that `close()` must undo.
- `layout.js`: the arrangement as a tree of panels, without the page. `workspace.js` draws it, with borders, swapping, enlarging and hiding.
- `panels.js`: every panel. `build(flow, panel)` fills it and returns `{ destroy, menu }`.
- `store.js`: default settings, `V`, `upgrade()`. File: `userdata/flow/settings.json`.

Server: `server.js` hands `/api/flow/` to `flow/index.js`.

## Data

Prices are ticks, sizes are lots (smallest size step), times are UTC milliseconds. Everything is a whole number, so sums are exact.

- `flow/collector.js`: one per market. Trades and book over WebSocket, repair of gaps by trade ID over REST, book rules in `calc/book.js`. Records also when no page is open.
- `flow/tradelog.js`, `calc/format.js`: one file per market and day, 16 bytes per trade. A torn last row is cut off at the next start. `mergeDay()` adds missing older trades.
- `flow/booklog.js`, `calc/bookformat.js`: a full picture every minute, changes every 5 seconds, squeezed.
- Windows refuses to swap a file while it is being read. Whatever replaces a day must go through `patient()` in `tradelog.js`, which tries again.
- `flow/history.js`: public files of the exchange, checked with their checksum, can be paused and resumed.
- Folder: `%LOCALAPPDATA%\BacktestReplay\flow`, or `BT_FLOWDATA`. With `BT_USERDATA` set there is no internet and a throwaway folder, unless `BT_FLOW_EXCHANGE` names a pretend exchange (`tools/flow/fake-exchange.mjs`).
- `calc/digest.js`: the short form of a day (volume per price for each half hour, minute candles), for profiles over many days.

## Funds, metals and currencies

`calc/kinds.js` knows the names (`KNOWN`), what is offered with one click (`FIRST`), the search words, the note "not the CME", and the days on which the real market is closed.

- `flow/markets.js`, `pick()`: crypto paid in USDT, and `TRADIFI_PERPETUAL` in USDT or USDC. The kind comes from `underlyingType` (EQUITY, COMMODITY, FX). Raise `V` there when the list holds more than before, or an old `markets.json` hides it for a day.
- A market keeps the price step it had when it was first used here (`used` in `markets.json`), because stored days, drawings and trades count in it. The exchange makes steps finer now and then. Such prices go to the tick on the side they came from, and `Fold` in `calc/book.js` adds up the sizes.
- Silence is normal. `Collector.pulse()` asks the exchange before it calls a quiet line lost, `greet()` asks for the newest trade after every connection, `firstOf()` looks for the first trade of the day hour by hour, and `Feed.quiet()` lets the clock go on without trades.
- `closedDay()`: weekends and New York holidays are no "yesterday" for profiles, bias, volatility and the filter for big trades, and no day for setups and backtest. For metals and currencies only 1 January and 25 December. Short days are not known. The switch "Also on weekends" is for crypto only.
- Always give calculations the market (`symbol`, `kind`), or they take it for crypto.
- Fees differ: `feesOf()` for the calculations, `feeKey()` for the settings (`taker`, `maker` for crypto, `taker2`, `maker2` for the others).
- `tools/flow/fake-thin.mjs`: the same markets, invented, for the pretend exchange. `test/flow/markets.test.js` uses them.

## From the server to the screen

`worker.js` runs in a Web Worker. `feed.js` gives it one stream for live and replay: `reset, trades, book, time`. `calc/desk.js` holds the tape and all tools and hands out only what changed. The page talks to it through `core.js`.

Tools read on from where they stopped (`update(tape)`), so a new trade never recalculates the day. Only finished candles (`bars.closed(t)`) may cause a mark or a signal.

- `chart.js`: main chart. Footprint cells are fetched for the visible candles only (`series.js`). Things on top of it are layers: `draw`, `over`, `down`, `cursor`, `tags`, `range`.
- `drawlayer.js`, `marks.js`: drawings and zones, stored per market in `userdata/flow/marks-<market>.json`.
- `proflayer.js`, `calc/profiles.js`: volume profiles. `calc/zonewatch.js`: states of zones and alerts, trade by trade.
- `bias.js`: Bias workspace. `zones.js`: levels, zones, alerts, sounds.

## Tools

- `calc/tools.js`: everything that looks at finished candles (imbalance zones, framing, hints, effort), filter for big trades, opening ranges and their statistics, volatility. `calc/patterns.js` holds the pattern rules, `PARAMS` their start values.
- `tooldefs.js`: names and settings of the tools. A new tool needs an entry there, a part in `ChartTools.update()`, a drawing in `toollayer.js` and its settings in `toolwin.js`.
- `desk.big.list` only holds joined trades that have not been sent yet. Never keep them: a busy day has more than a million. `desk.bigAll(min)` reads them again from the tape.
- The automatic filter for big trades is a share of all joined trades of the stored day before. It never uses later trades.

## Heatmap

- `calc/heat.js`: `Heat` turns book changes into columns at full quarters of a second, the same way live and in replay. `HeatStore` keeps three levels of detail in rings of fixed size, so memory does not grow.
- `heatview.js`: WebGL for the sizes, a 2D canvas for the rest. Only new columns go to the graphics card. Time is passed relative to a base, because the card is not exact with large numbers.
- `calc/bookwatch.js`: walls, reloads, possible spoofs, flips, iceberg guesses. `WATCH` holds the start values.
- `bookpanels.js`: ladder, list of trades, CVD and volume.
- The heatmap costs nothing when it is not on the screen: the worker builds it only while the panel is open, starting with the recorded past.
- `node tools/flow/long-run.cjs <port> <minutes> <log file>` watches memory and speed for a long time.

## Paper trading

- `calc/broker.js`: the engine, runs in the worker next to the calculations. Rules are at the top of the file. Every change makes a snapshot; `rewind(t)` goes back to it. Trades are told apart by their ID (`run()`), so reading the day again never fills an order twice.
- `trading.js`: order panel, side panel, lines on the chart (`OrderLayer`), account files `userdata/flow/account-<mode>-<market>.json`.
- `journal.js`, `calc/report.js`: journal and statistics. File `userdata/flow/journal.json`, pictures in `userdata/flow/shots/`.
- A new replay day is a new run (`S.runNo`). Going back in the same run takes its later trades out of the journal.

## Setups

- `calc/assist.js`: the assistant, runs in the worker beside the desk and in Node. It works in steps of one full second, so the size of the clock steps changes nothing. `calc/setups/`: one module per setup, `index.js` holds rules, start values and the meaning of each setting.
- `setupview.js`: panel, chart layer, alerts, settings, log. `guide.js`, `schemes.js`: help pages.
- Bias comes from the notes of the day, else from the suggestion (`hintOf()`). Setups against it are grey and silent. The app never sends an order by itself.
- What is left to build: `docs/ORDERFLOW-NEXT.md`.

## Automatic backtest

- `calc/backtest.js` runs a day through `Assistant` and `Broker`, nothing of its own except the clock: first everything before second S, then what the assistant says about S. `calc/btreport.js` judges the result.
- `btrun.js` hands out the days to `btworker.js`. The run belongs to `flow.bt`, not to the page, so it goes on while you look at the charts.
- `testpage.js`: page, search, locked days, log of everything that was tried. Files: `userdata/flow/backtest.json`, `btlast.json`.
- Without the page: `node tools/flow/backtest.mjs BTCUSDT F01 F03`.

## Templates, routines, search, tour

- `templates.js`: `READY` and own templates (`S.templates`). `clean()` lets only known keys of the right kind through, so a file from elsewhere cannot change trades or account settings. Range candles are sized as a share of the price.
- `routine.js`, `calc/routine.js`: guided morning and evening. Kept in `days-<market>.json` next to bias and note. `seen()` only hints at what the trades show, it never ticks anything.
- `palette.js`: command search (`commands()` builds the list) and `KEYS`, the only list of shortcuts. A new shortcut goes into `view.key()` and there.
- `tour.js`: `STEPS` point at real buttons and go on by themselves (`done`). The offer is a chip in the bar below (`S.tour`).
- `backup.js` and `/api/flow/backup`, `restore`, `backups`: all files of `userdata/flow` as one. Before a restore the present state goes to `userdata/flow/backups` (the last ten are kept). `/api/flow/stock` and `clean`: overview and deleting of old days, never today.

## Second window

`link.js`. `#/flow/panel/<panel>/<id>` is the same view with one panel, its own worker and `flow.win` set. The main window sends clock, market, crosshair, drawings and look over a `BroadcastChannel`, about ten times a second. The guest follows with `advance` (small steps) or `jump`.

Only the main window writes files, trades, alerts and the signal log. A guest sends drawings (`marks`), its own panel settings (`OWN`) and keys back. Panels that change trades or notes (order, setups, bias) cannot be moved out.

## Looks

`colors.js`: `palette(look, eyes)`. `C` is the palette of the page, `N` that of the heatmap, which is always dark. CSS tokens hang on `data-look` and `data-eyes`. `test/flow/finish.test.js` checks contrast, and that blue and orange stay apart for a red-green blind eye. New colours on the canvas go into the palette, not into the code.

## Between the two views

`jump.js` reads the market list of the candle side (`binance` in `markets.js`) and scrolls the live charts to the same moment. The way back is a chip in the bar. Nothing in the candle view was changed for it.

## Tests without a browser

`tools/flow/node-worker.mjs` runs the real `worker.js` in Node, so `test/flow/worker.test.js` can check page and worker together. `test/flow/invent.mjs` makes days whose result is known.

## Checks by hand (use the internet)

`node tools/flow/check-markets.mjs` checks list, live trades, order book and past files of the funds, metals and currencies. It needs no running app and stores nothing.

`node tools/flow/check-day.mjs BTCUSDT 2026-12-28`, `node tools/flow/check-live.mjs BTCUSDT`, `node tools/flow/speed.mjs BTCUSDT 2026-12-28`, `node tools/flow/compare-python.mjs`.

# 11 Build plan: order flow inside Backtest Replay

The order flow view becomes a second face of the existing website in this folder (`Backtest Replay`, plain JavaScript, `server.js`, port 5178).
The full instructions for every phase are in [PROMPTS.md](PROMPTS.md). What is done is in [STATUS.md](STATUS.md). This file holds what all phases share.

## What you get

One switch at the top: **Candles** (the app as it is today) and **Order flow** (a different look, own layout, own tools). In Order flow you can watch the
market live, replay past days trade by trade, trade on paper in both, and test the setups F01 to F09 automatically.

## What is possible

| Wish | Answer |
|---|---|
| Footprint, delta, CVD, profiles, bubbles, VWAP, IVB, heatmap, order book | Yes |
| Free live data | Yes for crypto. Tested from this computer on 2026-12-30: Binance trades, order book, snapshot and history all work |
| Order flow for the EURUSD data already in the app | **No.** Those files hold prices only, no buyers and sellers. For currencies you need futures data (6E) |
| Nasdaq and S&P | Yes, but the data costs money: history from files (phase 12), live by subscription |
| Heatmap for past days | Only for days the app recorded itself. The free history has trades, not the order book |
| His Effort zones | Secret. Only an experiment |
| Real orders | Possible, phase 13, only if you clearly decide it |

**Where it can be better than DeepCharts:** the setups with their rules are built in, every signal can be replayed and tested, the journal fills itself,
candles and order flow are in one app, and it costs nothing for crypto.

## Phases

| # | Phase | Result you can see |
|---|---|---|
| 1 | Safety and the new view | Switch "Order flow", empty workspace in its own style |
| 2 | Data | Live BTC trades, history download, recording, replay clock |
| 3 | Calculations | All formulas in JavaScript with tests |
| 4 | Main chart | Candles, footprint, delta, CVD, volume, table |
| 5 | Profiles and drawings | Profiles, zones, position tool |
| 6 | Order flow tools | Bubbles, imbalances, VWAP, IVB, candle framing |
| 7 | Paper trading and journal | Orders on the chart, live and in replay |
| 8 | Heatmap and order book | DeepDom view |
| 9 | Setup assistant | F01 to F09 with alerts and checklist |
| 10 | Automatic backtest | Honest statistics per setup |
| 11 | Finish | Workspaces, templates, speed, polish |
| 12 | Nasdaq, S&P, currency futures | Import of bought data |
| 13 | Real orders | Optional |

## Rules for every phase

1. The rules in the project's `CLAUDE.md` count here too: plain JavaScript modules, no framework, no build step, **no runtime dependencies**, short plain English,
   smooth movement, `userdata/` is never touched by tests.
2. **The existing app must not change** for the owner, apart from the new switch. All old tests must pass after every phase.
3. New code has its own place: `public/js/flow/` (view), `public/js/flow/calc/` (pure calculations, usable in Node and in the browser), `public/css/flow.css`,
   `flow/` (server part), `test/flow/`, `tools/browser/flow-*.cjs`.
4. Changes to existing files stay small: one route, one switch, one line in `server.js` that hands `/api/flow/` to `flow/`.
5. **Live and replay use the same event stream.** A tool does not know which of the two it gets.
6. **No future data.** Nothing after the current moment may influence a value, a level, a colour scale or the range of the price axis in replay.
7. Prices are whole ticks, sizes are numbers, times are UTC milliseconds. Shown in New York time or the zone from the settings.
8. Before a tool is built: read its page in `indicators/` and **open its pictures**, above all the drawings in `images/diagrams`. Before a setup: its page in `setups/`.
9. Numbers marked **mine** in these files are start values. Make them settings, never hide them in the code.
10. Pictures from the videos are private. They are never shown in the app, never put in `public/`, never in a public repository.
11. Every phase ends with tests, with looking at the result in the browser, and with an update of `STATUS.md` and `docs/`.
12. Report honestly what does not work. A tool with wrong numbers is worse than no tool.

## Architecture

    Binance ──WebSocket──> flow/collector ──> recording on disk
                                │                    │
                                │        history files, imported files
                                │                    │
                                └──── event stream ──┘      server
    ─────────────────────────────────┼──────────────────────────────
                          live: server-sent events                 browser
                          replay: blocks of a day + replay clock
                                     │
                          Web Worker: calculations (calc/)
                                     │
              chart · footprint · profile · heatmap · setups · paper trading

| Decision | Reason |
|---|---|
| Node connects to the exchange, not the browser | Recording goes on when the page is closed, and there is one source for everything |
| Server-sent events to the browser, in packets of 50 to 100 ms | Node has a WebSocket client built in, but no WebSocket server. This needs no extra package |
| Calculations in a Web Worker | The chart stays smooth in fast markets |
| Canvas, WebGL for the heatmap | Thousands of cells per picture |
| Own compact binary files per market and day | One BTC day has about 1.8 million trades (28 Dec 2026: 20 MB packed, 118 MB as text). Packed as numbers about 30 MB |
| Data in `%LOCALAPPDATA%\BacktestReplay\flow` | This project folder is synced by OneDrive, gigabytes of trades must not be uploaded |

## Speed goals

| What | Goal |
|---|---|
| Full redraw of the main chart | Under 8 ms with 300 candles, 60 pictures per second while dragging |
| Trade on the exchange until it is on the chart | Under 300 ms plus the way through the internet |
| Opening one recorded BTC day | Under 3 seconds |
| Replay | x1 to x400 without skipping trades |
| Four hours live with the heatmap | Memory does not keep growing |

## Typical mistakes

| Mistake | Effect |
|---|---|
| `is_buyer_maker = true` read as buyer | Every delta has the wrong sign. True means the **seller** attacked |
| Prices as decimals | Rows do not match, profiles have holes |
| Lost trades not noticed | CVD is wrong from then on. Check the trade IDs for gaps |
| Fixed time difference to New York | The opening range is wrong by an hour for part of the year. Use `time.js` |
| Night trades in the cash session profile | Other POC and value area |
| Signal uses a candle that is still open | The backtest looks wonderful and is worthless |
| Old Binance addresses from tutorials | No data. Use the ones with `/market` and `/public`, see [09](09-data.md#technical-details-for-the-builder) |
| Web elements for cells | The chart freezes in fast markets |

## Decisions already made

Change them here if you want something else.

| Question | Decision |
|---|---|
| First market | BTCUSDT perpetual on Binance, then ETHUSDT |
| Opening range | 30 minutes from 9:30 New York, can be changed |
| Value area | 70%, can be changed |
| Trading | Paper only until phase 13 |
| Session for profiles | Selectable: New York cash session, UTC day, or the futures day from 18:00 New York |

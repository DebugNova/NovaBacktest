# Order flow view: what is left

Written 30 December 2026. How the view works: `docs/ORDERFLOW.md`. Phases 1 to 8 are done, phases 9 to 11 are built. What is open below needs real prices, a real Chrome, or the owner.

The folder `orderflow setup/` holds the rules of the setups, pictures, build plan and STATUS.md. It is private study material: the repository must stay private, and its pictures never go into the app.

## Rules

- The Candles view stays exactly as it is. Never touch `userdata/` or real recordings in tests. Commits go to `main` and are pushed, never with force. Never start phase 12 (Nasdaq data) or 13 (real orders) unless the owner says so.
- No runtime dependencies, no build step, plain JavaScript modules. Prices are whole ticks, times UTC milliseconds.
- No future data. Live, replay and backtest use the same modules. No second version of the logic.
- Be honest: write down bad results, never tune a setup until it looks good.
- The owner is a trader, not a programmer. Short, plain English in the app and in reports.
- "Live charts" for the candle side (`live/`, `docs/LIVE.md`) comes from another session and is in the repository since 30 December 2026. Do not change it for the order flow view.

## Phase 9, setup assistant: built

- `calc/assist.js` (`Assistant`): steps through the trades second by second. A signal of second S uses only trades before S and finished candles. One module per setup in `calc/setups/`.
- `setupview.js` (panel, checklist, chart layer, alerts, settings, signal log), `guide.js` and `schemes.js` (help pages with own drawings). Log: `userdata/flow/signals.json`.
- `node tools/flow/signals.mjs <data folder> <market> <first day> <last day> [setups]` prints all signals of stored days. `WHY=1` also prints the reasons.
- Tests: `test/flow/setups.test.js` (invented days from `invent.mjs`: valid long and short, look-alike, cancelled, cut at the signal) and `tools/browser/flow-setups.cjs`.

Open:

- [ ] F09 gave no signal in about 100 minutes of recorded BTC and ETH book on a quiet morning. It works only in invented tests. Needs a recorded New York session.
- [ ] Only 5 signals each for F04 and F06 in 59 days, 10 were asked for. Try ETH.
- [ ] After the look by eye two rules were corrected: F03 needs price accepted inside before an attempt, F02 does not enter once price has left the zone. The corrected signals were not looked at again.
- [x] F06 also called a slowly trending range a balance. New rule value `drift` (0.4, a start value): first third against last third of the range. The first numbers of F06 below were made before that.
- [ ] Seen by eye: the zones of F08 are often very large, those of F05 often very thin.
- [x] `flow-setups`, "0 signals on the invented day". Cause: after a change of day the page kept the setups of live (or of the day before) until the short forms of the older days were loaded. Their clock is later than the replay, so the test, and the owner, saw a finished but wrong panel. The worker now empties the setups at every restart of the stream. `test/flow/worker.test.js` fails without the fix.
- [x] `flow-trading`, "reading 'x'". Cause: the test waited for `T >= t`, which live already meets, so on a busy computer it looked for the line before the replay was open. It now waits for the replay itself. The page also forgets the live clock at once when a replay opens.
- [x] All browser tests in real Chrome, on the owner's computer, 30 December 2026: all 24 suites pass, candle view and order flow. All 179 unit tests pass too. Four faults were found, all in the tests: two files used the same port, a second server that backed out counted as started, the request limit of the pretend exchange stopped the gold test in the afternoon, and the pretend exchange answered "newest trade" with the oldest one (`flow-data`).
- [ ] Two-hour live run with the heatmap: stopped after 30 minutes. Until then page 74 to 100 MB, Chrome 772 to 837 MB, 144 pictures per second, no errors, no growth seen. `node tools/flow/long-run.cjs <port> 120 <log file>`.
- [ ] From phase 8: compare live and replay pictures over an hour (done: 25 columns). Flip and iceberg marks were never seen on real data. A VWAP that starts every week is built (Sunday 18:00 New York, needs all days since then).

First numbers, BTCUSDT, 2 November to 29 December 2026, in R per signal **before costs**, all setups with start values. Fees of about 0.1% per round trip are often larger than the risk of a close stop.

| Setup | Signals | Average | Not against the bias |
|---|---|---|---|
| F01 | 19 | +0.50 | 10 at +0.61 |
| F02 | 29 | +0.45 | 16 at +0.30 |
| F03 | 30 | -0.60 | 19 at -0.47 |
| F04 | 5 | +0.43 | 5 at +0.43 |
| F05 | 10 | +0.59 | 6 at -0.26 |
| F06 | 5 | -0.29 | 4 at -0.75 |
| F07, experiment | 207 | 0.00 | 123 at -0.11 |
| F08 | 184 | +0.04 | 128 at +0.10 |

Nearly all of these are too few to judge. They are no proof of anything.

## Phase 10, automatic backtest: built

- `calc/backtest.js`: `runDay()` runs one day through the same `Assistant` and the same `Broker` as live and replay. Every signal is traded alone on its own paper account, once with and once without costs. `account()` then picks what one account could have taken (one trade at a time, nothing against the bias, loss limit of the day). `splitDays()` locks the newest fifth.
- `calc/btreport.js`: ranges (Wilson for the win rate, whole days drawn again for the average), the coin (`plain` against `flip` of every signal), the verdict in words, variants and neighbours of the search.
- `btrun.js`, `btworker.js`: up to three workers, four days in a row each. The run goes on when the page is closed.
- `testpage.js`: the page (key K). `userdata/flow/backtest.json` keeps every test, every variant and every use of the locked days, `btlast.json` the last report.
- `node tools/flow/backtest.mjs BTCUSDT` runs all setups on the free days without the page and prints a table that can be pasted here. It does not touch the locked days.
- Tests: `test/flow/backtest.test.js` (days checked by hand, same trades as the replay feed, no future) and `tools/browser/flow-backtest.cjs`.

Decisions: the locked days are counted per market and setup, because the final check of one setup tells little about another. Own bias and own zones are off in the test, since they may have been set after the day was known. A drawn zone or bias can be switched on.

Measured: 23 invented days with 1.2 million trades each took 20 seconds with seven setups on a computer with four cores, so 30 days take about half a minute.

Open:

- [ ] **First real results** for F01 to F06 and F08 on BTCUSDT and the own share of the opening range. The stored days are only on the owner's computer. Run `node tools/flow/backtest.mjs BTCUSDT` there and paste the table here, also if it is bad.
- [ ] F09 was only tested on invented books. In the test it starts to read the book 15 minutes before the session, live it reads from the moment the page opens, so walls seen before that can differ.
- [ ] Costs decide a lot. A round trip with market orders costs about 0.1% plus slippage. With a stop 0.2% away that is half an R on every trade.

## Phase 11, finish: built

Everything from the list is there: ready and own templates with export and import, a panel in its own window, guided morning and evening, command search, first tour, jump between Candles and Order flow, backup and restore, clean-up of stored days, light look, colours for red-green weakness, README. How it works: `docs/ORDERFLOW.md`.

The one change in a shared file: `switch.js` notes market and time when you leave Candles with the switch, so Order flow can offer the same moment. It only reads.

Found while using the view and fixed: opening Liquidity in replay stopped all calculations for about 7 seconds, because the candle tools were also computed for 137,000 one-second candles nobody sees. Now 0.2 seconds.

| Goal | Result |
|---|---|
| Stored BTC day open under 3 s | 2.1 s for two days with 1.5 million trades each (Node, invented trades) |
| Replay x400 without skipping | 400 times real speed reached, no trade missing |
| Full redraw under 8 ms, 60 pictures per second while dragging | Measured in real Chrome in phases 4 and 6, about 1 ms for 300 footprint candles. Not measured again after phase 11, no Chrome here |
| Trade on the chart under 300 ms | Not measured here, needs the exchange. Packets go out every 70 ms, the worker sends every 30 ms |
| Four hours live with the heatmap | Only 52 minutes, with invented live trades and book, on Node: server 128 to 118 MB, calculations together with the pretend exchange 257 to 290 MB while 57,000 trades and 12,000 heatmap columns came in, no errors. The growth was a fault of the app, found and fixed afterwards, see below. Four hours in real Chrome still to be done |

Memory in the live run, measured part by part (heap after clean-up, invented trades, 20 per second):

- **The cause:** the calculations kept every joined trade as an object for the big trades. It did not depend on heatmap, setups, chart or book: with each of them switched off the growth was the same. Two memory pictures five and a half minutes apart differed by 81,900 of these objects and almost nothing else. A day with 1.8 million trades cost 253 MB, each stored day before it the same again.
- **The fix:** `desk.js` hands each joined trade out once and forgets it. After a change of filter or stream it is read from the tape again (`bigAll`, about 0.15 s for a day). The same day now costs 12 MB. With 304,000 trades the calculations need 9 MB instead of 41 MB, with everything switched on 13 MB instead of 45 MB. `test/flow/tools.test.js` checks that each trade arrives exactly once and that the list stays short.
- **Server:** it kept up to 60,000 trades in a list that nobody read (about 6 MB). Removed, after that its memory stays level.
- **Page** (stand-in, 7 minutes for each workspace): 0.5 to 1.3 MB more, slowing down, no elements left behind.
- **Pretend exchange:** its own 5 MB per hour were part of the first number.
- What still grows on purpose: the trades themselves, 16 bytes each, about 28 MB for a busy day.

Open:

- [ ] Four hours live with the heatmap in real Chrome: `node tools/flow/long-run.cjs <port> 240 <log file>`.
- [x] `npm run test:browser` in real Chrome: all pass, also `flow-backtest` (28 checks), `flow-finish` (35), `flow-heat` with WebGL (11) and the small value window of `flow-chart` (17).
- [ ] The second window and the light look were only seen on the stand-in page.
- [x] `flow-heat` failed now and then. Three real causes, all fixed: (1) the whole order book comes only once, and when it came before the stored trades were read, live stayed without a book after a replay (no ladder, paper orders without the real book). It now waits in `feed.js`. (2) A gap that live heard of a moment late was ignored, so the map went on with an old book. (3) After a gap the recording started up to a quarter second later than live. Both now use the time of the last change in the book (`pictureT` in `collector.js`).
- [ ] Panels for order, setups and bias cannot be moved to a second window, on purpose.

## Test data

Set `PORT`, `BT_USERDATA` and `BT_FLOWDATA` to throwaway folders. `BT_FLOW_ONLINE=1` allows the real exchange. Past days are free: `POST /api/flow/downloads` with `{ "do": "add", "symbol": "BTCUSDT", "days": [...] }`. The order book cannot be downloaded, only recorded live. Browser tests need Chrome and use a pretend exchange.

## Funds, gold and currencies from Binance: built (30 December 2026)

The owner asked for the free Binance markets: Nasdaq (QQQUSDT), S&P 500 (SPYUSDT), gold, silver, oil, EURUSDUSDC, GBPUSDUSDC, USDJPYUSDC. How it works: `docs/ORDERFLOW.md`. Paid feeds with real CME futures stay phase 12 and need the owner's word.

Tested on an invented exchange only (`test/flow/markets.test.js`: list, live, quiet hours, a dead line, a finer price step, past days, backtest). The view was also clicked through on a stand-in page without layout or graphics card.

Open, needs the owner's computer:

- [x] `node tools/flow/check-markets.mjs` on 30 December 2026, 14:20 UTC: all 8 markets OK. Live trades and order book arrive, no trade missing, no difference to a second request. The currencies are very quiet: no trade in 30 seconds, the last one 4 to 10 minutes old.
- [x] Files of past days exist for all 8 markets, the newest was 29 December 2026.
- [ ] A look at all of it in real Chrome.
- [ ] The start values of the setups were chosen with Bitcoin in mind. Nothing is known about how they do on these markets. Volume is small, so big trades and walls mean less than on the CME.
- [ ] Fees: the paper account counts 0.05% and 0.02%. Binance asked 0.04% and 0% for these markets on 4 November 2026, as an offer that can end.

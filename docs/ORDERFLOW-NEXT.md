# Order flow view: what is left

Written 30 December 2026. How the view works: `docs/ORDERFLOW.md`. Phases 1 to 8 are done, phases 9 and 10 are built with open points, phase 11 is being built.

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
- [ ] All browser tests in real Chrome: `npm run test:browser`. The work of 30 December after phase 9 was done on a computer without Chrome. The order flow suites ran there on a stand-in page (no real layout, no graphics card), the candle suites could not run.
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

## Phase 11, finish: being built

First use the view like a trader: plan a day in Bias, trade an opening in replay, watch Liquidity live. Write down what is slow, unclear or ugly, sort it, fix it.

- Ready templates: Bias, Opening (IVB), Scalping 1 minute, Range 40, Candle framing, Liquidity. Own templates, copy, export, import.
- Linked windows: one crosshair, one time, one market. A panel can open in its own browser window.
- Morning routine as a guided page: levels of yesterday, bias, zones, loss limit, checklist. Evening routine: trades of the day, notes, what was repeated.
- Command search for everything, overview of the shortcuts, short first tour.
- Jump to the same moment between Candles and Order flow, if the market exists in both.
- Backup and restore of settings, zones and journal. Overview and clean-up of stored market data.
- Usable by keyboard, colours readable with red-green weakness, light theme.
- Go through all texts: short, plain, friendly.
- Done when these are measured and met, or the exception is explained: full redraw under 8 ms with 300 candles, 60 pictures per second while dragging, a trade on the chart under 300 ms plus internet, a stored BTC day open under 3 seconds, replay x1 to x400 without skipping trades, four hours live with the heatmap without growing memory. All tests pass, a new user gets to the first replayed trade without help, README and docs are up to date, short tour in simple words with screenshots.

## Test data

Set `PORT`, `BT_USERDATA` and `BT_FLOWDATA` to throwaway folders. `BT_FLOW_ONLINE=1` allows the real exchange. Past days are free: `POST /api/flow/downloads` with `{ "do": "add", "symbol": "BTCUSDT", "days": [...] }`. The order book cannot be downloaded, only recorded live. Browser tests need Chrome and use a pretend exchange.

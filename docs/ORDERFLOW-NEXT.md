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
- [x] F04 and F06 on ETH, 34 days: 1 and 3 trades. On gold 4 and 2. They stay rare on every market. More days are the only way to more signals, the rules were not loosened for it.
- [x] The corrected signals of F02 and F03 were looked at again, 8 of each on BTC and ETH, at the second of the signal. All follow the written rules. Convincing by eye: 5 of 8 for both. Weak ones of F02: trigger B can enter far from the zone with a wide stop (20 November), and price can have crossed the zone for hours before (ETH 6 November). Weak ones of F03: a single absorbed bubble is enough, and it buys into the first fast fall after the open (18 and 27 November). Not changed, because no rule of the notes forbids it.
- [x] F06 also called a slowly trending range a balance. New rule value `drift` (0.4, a start value): first third against last third of the range. The first numbers of F06 below were made before that.
- [x] Zones of F08 too large, of F05 too thin. Measured on 112 swings of BTC: F05 was nearly always one row, 1.2% of a usual day (examples in the notes about 2 to 3%), F08 26% in the middle and up to 49% (example about 3%). New settings with start values from the examples, fixed before any result was seen: F05 `thin` 0.025, F08 `most` 0.1. Effect on BTC after costs: F08 107 trades at -0.55R before, 45 at -0.52R after. F05 4 at -1.83R before, 8 at -1.22R after. So closer to the notes, but not better.
- [x] `flow-setups`, "0 signals on the invented day". Cause: after a change of day the page kept the setups of live (or of the day before) until the short forms of the older days were loaded. Their clock is later than the replay, so the test, and the owner, saw a finished but wrong panel. The worker now empties the setups at every restart of the stream. `test/flow/worker.test.js` fails without the fix.
- [x] `flow-trading`, "reading 'x'". Cause: the test waited for `T >= t`, which live already meets, so on a busy computer it looked for the line before the replay was open. It now waits for the replay itself. The page also forgets the live clock at once when a replay opens.
- [x] All browser tests in real Chrome, on the owner's computer, 30 December 2026: all 24 suites pass, candle view and order flow. All 179 unit tests pass too. Four faults were found, all in the tests: two files used the same port, a second server that backed out counted as started, the request limit of the pretend exchange stopped the gold test in the afternoon, and the pretend exchange answered "newest trade" with the oldest one (`flow-data`).
- [ ] Two-hour live run with the heatmap: stopped after 30 minutes. Until then page 74 to 100 MB, Chrome 772 to 837 MB, 144 pictures per second, no errors, no growth seen. `node tools/flow/long-run.cjs <port> 120 <log file>`.
- [x] From phase 8: live and replay compared over a real hour, BTC, 30 December 2026, 14:17 to 15:17 UTC, the opening of New York. All 14,571 columns of a quarter second are identical, also in the two coarser levels, and eight pictures are identical point by point. The hour held a short internet outage. **There a fault was found and fixed:** a gap could be stamped a moment before the last change of the book, then a replay skipped it and showed the old book for 5 seconds. After a jump a replay loads only the last part of the heatmap, so a picture of the whole hour is empty on its left side. That is on purpose.
- [ ] Flip and iceberg marks were never seen on real data. A VWAP that starts every week is built (Sunday 18:00 New York, needs all days since then).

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

- [x] First real results, 30 December 2026, below. The owner's folder held only one day, so the days were downloaded into a throwaway folder. Every run gives the same trades again, one by one.

### First real results: no proven edge

Start values, one trade at a time, nothing against the bias. The locked days were not touched. R after costs is what counts.

BTCUSDT, 34 days from 2026-11-02 to 2026-12-17, 95,410,679 trades read in 25 s. 8 newest days stay locked. Fees 0.05% and 0.02%, slippage 5 ticks, start values.

| Setup | Trades | Win rate | Before costs | After costs | Likely range | Profit factor | Drawdown | Losing streak | A coin does as well |
|---|---|---|---|---|---|---|---|---|---|
| F01 IVB, break and retest | 8 | 50% | +0.68R | +0.53R | -0.41R to +1.56R | 2.11 | 3.5R | 3 | 11.2% |
| F02 IVB with a trigger | 13 | 38% | +0.46R | +0.11R | -0.84R to +1.21R | 1.21 | 6.9R | 5 | 34.4% |
| F03 Failed auction | 16 | 13% | -0.75R | -1.33R | -1.77R to -0.82R | 0.10 | 21.6R | 12 | 93.2% |
| F04 Value area retest | 5 | 20% | +0.43R | +0.29R | -0.18R to +1.17R | 3.50 | 0.4R | 3 | 50.4% |
| F05 Delta zone | 8 | 13% | -0.53R | -1.22R | -2.15R to -0.32R | 0.26 | 9.8R | 5 | 87.3% |
| F06 Momentum with big trades | 1 | 0% | -0.00R | -0.21R |  | 0.00 | 0.2R | 1 |  |
| F08 Candle framing | 45 | 36% | +0.07R | -0.52R | -0.93R to -0.11R | 0.51 | 25.5R | 6 | 74.5% |

Opening range: the session closed beyond the broken side on 16 of 32 days, 50.0%, likely between 34% and 66%. The slide for the Nasdaq says 63.5%.

ETHUSDT, 34 days from 2026-11-02 to 2026-12-17, 61,193,505 trades read in 18 s. 8 newest days stay locked. Fees 0.05% and 0.02%, slippage 5 ticks, start values.

| Setup | Trades | Win rate | Before costs | After costs | Likely range | Profit factor | Drawdown | Losing streak | A coin does as well |
|---|---|---|---|---|---|---|---|---|---|
| F01 IVB, break and retest | 11 | 45% | +0.08R | -0.07R | -0.75R to +0.68R | 0.95 | 3.2R | 3 | 44.8% |
| F02 IVB with a trigger | 18 | 28% | -0.23R | -0.55R | -1.15R to +0.23R | 0.51 | 10.9R | 4 | 47.6% |
| F03 Failed auction | 15 | 20% | -0.56R | -0.88R | -1.31R to -0.39R | 0.19 | 13.7R | 10 | 79.0% |
| F04 Value area retest | 1 | 0% | 0.00R | -0.12R |  | 0.00 | 0.1R | 1 |  |
| F05 Delta zone | 7 | 14% | -0.24R | -0.74R | -1.63R to +0.33R | 0.45 | 7.7R | 5 | 87.9% |
| F06 Momentum with big trades | 3 | 67% | +0.24R | -0.00R |  | 1.07 | 0.6R | 1 |  |
| F08 Candle framing | 35 | 37% | +0.11R | -0.60R | -1.01R to -0.17R | 0.44 | 21.4R | 6 | 58.9% |

Opening range: the session closed beyond the broken side on 12 of 34 days, 35.3%, likely between 21% and 52%. The slide for the Nasdaq says 63.5%.

All seven setups together on one account, Bitcoin: 75 trades, 32% won, -0.50R per trade after costs, +0.02R before. A coin does as well in 84% of the cases.

What this says, plainly:

- **No setup has shown an edge.** F01, F02 and F04 are above zero on Bitcoin after costs, but with 5 to 13 trades that is no more than chance. On Ethereum F01 and F02 are below zero.
- **F08 loses on both markets, and not by bad luck.** Before costs it is about zero, the costs of about 0.6R per trade make it a loser. Its stop is often only 0.17% away.
- F03 loses before costs too. Its target, the other side of the value area, is often 5 to 20 times the risk away, so nearly every trade meets the stop first. The trader in the notes moved his stop into profit instead.
- The opening range closed beyond the broken side on half of the days (Bitcoin) and on a third (Ethereum), not on 63.5%.
- About two months of days are far too few. More days are free to download.

- [ ] F09 was only tested on invented books. In the test it starts to read the book 15 minutes before the session, live it reads from the moment the page opens, so walls seen before that can differ.
- [x] Slippage of 5 ticks is on the strict side: in the recorded books (BTC, ETH, QQQ, SPY, gold, 30 December) the spread is one tick nearly always, and a market order of $10,000 costs half a tick to three ticks.
- [ ] Costs decide a lot. A round trip with market orders costs about 0.1% plus slippage. With a stop 0.2% away that is half an R on every trade.

## Phase 11, finish: built

Everything from the list is there: ready and own templates with export and import, a panel in its own window, guided morning and evening, command search, first tour, jump between Candles and Order flow, backup and restore, clean-up of stored days, light look, colours for red-green weakness, README. How it works: `docs/ORDERFLOW.md`.

The one change in a shared file: `switch.js` notes market and time when you leave Candles with the switch, so Order flow can offer the same moment. It only reads.

Found while using the view and fixed: opening Liquidity in replay stopped all calculations for about 7 seconds, because the candle tools were also computed for 137,000 one-second candles nobody sees. Now 0.2 seconds.

| Goal | Result |
|---|---|
| Stored BTC day open under 3 s | 2.1 s for two days with 1.5 million trades each (Node, invented trades) |
| Replay x400 without skipping | 400 times real speed reached, no trade missing |
| Full redraw under 8 ms, 60 pictures per second while dragging | 30 December, real Chrome, 1920 x 1080, 289 footprint candles, all tools on: 1.2 to 1.8 ms, 95% under 3 ms. Dragging: 133 to 142 pictures per second, 1 to 6 of 300 later than 17.5 ms |
| Trade on the chart under 300 ms plus the internet | From the trade at Binance until it is drawn: 203 ms in the middle, 95% under 321 ms, worst 381 ms. The way through the internet alone takes 89 and 195 ms, so the app adds about 115 ms. While other downloads fill the line, everything comes up to a second later |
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
- [x] Second window, light look, tour, templates, morning, evening and backtest page were looked at in real Chrome, with invented and with real days. Found and fixed: names of lines covered the price line and each other, the opening range vanished after a change of look or workspace, eight result boxes stood 7 + 1, the note of an empty heatmap lay on the bubbles, tiny volumes read ".0", the offer of the tour stayed while the tour ran.
- [x] `flow-heat` failed now and then. Three real causes, all fixed: (1) the whole order book comes only once, and when it came before the stored trades were read, live stayed without a book after a replay (no ladder, paper orders without the real book). It now waits in `feed.js`. (2) A gap that live heard of a moment late was ignored, so the map went on with an old book. (3) After a gap the recording started up to a quarter second later than live. Both now use the time of the last change in the book (`pictureT` in `collector.js`).
- [ ] Panels for order, setups and bias cannot be moved to a second window, on purpose.

## Test data

Set `PORT`, `BT_USERDATA` and `BT_FLOWDATA` to throwaway folders. `BT_FLOW_ONLINE=1` allows the real exchange. Past days are free: `POST /api/flow/downloads` with `{ "do": "add", "symbol": "BTCUSDT", "days": [...] }`. The order book cannot be downloaded, only recorded live. Browser tests need Chrome and use a pretend exchange.

## Funds, gold and currencies from Binance: built (30 December 2026)

The owner asked for the free Binance markets: Nasdaq (QQQUSDT), S&P 500 (SPYUSDT), gold, silver, oil, EURUSDUSDC, GBPUSDUSDC, USDJPYUSDC. How it works: `docs/ORDERFLOW.md`. Paid feeds with real CME futures stay phase 12 and need the owner's word.

Tested on an invented exchange only (`test/flow/markets.test.js`: list, live, quiet hours, a dead line, a finer price step, past days, backtest). The view was also clicked through on a stand-in page without layout or graphics card.

Open, needs the owner's computer:

- [x] `node tools/flow/check-markets.mjs` on 30 December 2026, 14:20 UTC: all 8 markets OK. Live trades and order book arrive, no trade missing, no difference to a second request. The currencies are very quiet: no trade in 30 seconds, the last one 4 to 10 minutes old.
- [x] Files of past days exist for all 8 markets, the newest was 29 December 2026. The three currencies have them only since 18 December.
- [x] The currencies reconnected 16 to 31 times in two to three hours. Cause: when the home line stalled for some seconds, one question without an answer already counted as a lost connection. Now it takes two in a row, or a trade that is really missing (`pulse()` in `collector.js`).
- [x] A look at all 8 markets in real Chrome, live, and Nasdaq, S&P and gold also in replay. **Found and fixed: the live heatmap lost its recorded past**, and stayed empty on a quiet market, as soon as today was complete or a day before was stored. In `feed.js` one name stood for two things. The estimate of fees in the order panel used the fees of crypto everywhere.
- [x] The start values were tested on the new markets, 2 November to 16 December 2026, same rules as above. **They do not work there.** Lines without trades are left out:

| Market | Setup | Trades | Win rate | Before costs | After costs | Likely range | Profit factor | Drawdown | Losing streak | A coin does as well |
|---|---|---|---|---|---|---|---|---|---|---|
| QQQ | F01 IVB, break and retest | 8 | 25% | -0.37R | -0.57R | -1.20R to +0.26R | 0.35 | 5.5R | 4 | 65.9% |
| QQQ | F02 IVB with a trigger | 8 | 13% | -0.61R | -1.04R | -1.56R to +0.10R | 0.26 | 10.3R | 7 | 97.7% |
| QQQ | F03 Failed auction | 3 | 0% | -0.83R | -1.01R |  | 0.00 | 3.0R | 3 |  |
| QQQ | F04 Value area retest | 2 | 0% | 0.00R | -0.11R |  | 0.00 | 0.2R | 2 |  |
| QQQ | F05 Delta zone | 2 | 0% | -1.00R | -1.52R |  | 0.00 | 3.0R | 2 |  |
| QQQ | F08 Candle framing | 20 | 30% | -0.10R | -0.72R | -1.39R to -0.02R | 0.46 | 19.5R | 5 | 84.4% |
| SPY | F01 IVB, break and retest | 5 | 40% | +0.05R | -0.22R | -1.32R to +0.88R | 0.70 | 3.9R | 3 | 68.5% |
| SPY | F02 IVB with a trigger | 2 | 50% | +1.01R | +0.36R |  | 1.01 | 1.3R | 1 |  |
| SPY | F03 Failed auction | 5 | 40% | +0.80R | +0.16R | -1.86R to +2.17R | 1.45 | 4.0R | 2 | 25.9% |
| SPY | F08 Candle framing | 23 | 35% | +0.10R | -0.65R | -1.26R to -0.18R | 0.40 | 16.3R | 6 | 39.9% |
| XAU | F01 IVB, break and retest | 12 | 8% | -0.51R | -0.86R | -1.28R to -0.35R | 0.12 | 10.3R | 8 | 95.4% |
| XAU | F02 IVB with a trigger | 11 | 9% | -0.68R | -1.28R | -1.81R to -0.61R | 0.15 | 16.3R | 10 | 89.2% |
| XAU | F03 Failed auction | 10 | 40% | +0.10R | -0.30R | -1.27R to +0.70R | 0.83 | 4.3R | 3 | 26.8% |
| XAU | F04 Value area retest | 4 | 50% | +1.14R | +0.92R |  | 3.17 | 1.5R | 2 |  |
| XAU | F05 Delta zone | 5 | 20% | -0.16R | -1.21R | -2.48R to +0.86R | 0.46 | 8.9R | 4 | 49.8% |
| XAU | F06 Momentum with big trades | 2 | 0% | -0.50R | -1.00R |  | 0.00 | 2.0R | 2 |  |
| XAU | F08 Candle framing | 28 | 29% | -0.14R | -0.95R | -1.56R to -0.31R | 0.31 | 30.3R | 5 | 67.6% |
| XAG | F01 IVB, break and retest | 16 | 38% | +0.31R | -0.28R | -0.80R to +0.29R | 0.57 | 6.6R | 4 | 7.2% |
| XAG | F02 IVB with a trigger | 3 | 0% | -0.42R | -1.18R |  | 0.00 | 3.5R | 3 |  |
| XAG | F08 Candle framing | 24 | 21% | -0.38R | -1.20R | -1.53R to -0.83R | 0.11 | 29.8R | 9 | 71.6% |
| CL | F01 IVB, break and retest | 8 | 25% | -0.30R | -0.65R | -1.31R to +0.27R | 0.33 | 5.2R | 3 | 79.2% |
| CL | F02 IVB with a trigger | 4 | 25% | -0.13R | -0.89R |  | 0.35 | 5.3R | 3 |  |
| CL | F05 Delta zone | 2 | 0% | -1.00R | -1.86R |  | 0.00 | 3.7R | 2 |  |
| CL | F08 Candle framing | 35 | 37% | +0.08R | -0.65R | -1.12R to -0.17R | 0.36 | 23.7R | 9 | 65.2% |

  F08 loses on all five. All other lines have 16 trades or fewer. The three currencies exist at Binance only since 18 December: 6 free days, 3 trades in all, nothing can be said. The opening range closed beyond the broken side on 50% (Nasdaq), 48% (S&P), 52% (gold), 39% (silver) and 58% (oil) of the days.
- [x] Fees, read from the fee pages of Binance on 30 December 2026: crypto 0.05% and 0.02%, as before. Funds, metals and currencies 0.04% for market orders and 0% for waiting orders. The paper account and the backtest now keep both pairs (`feesOf()` in `calc/kinds.js`, settings `taker2`, `maker2`). Binance can change them, then change the settings.

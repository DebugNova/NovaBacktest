# Prompts to build the order flow view

Open a **new conversation in the folder `Backtesting Trading`**, copy a prompt, send it. Nothing has to be explained again, because everything is in the files.

**Two ways:**
- **Easy:** send [the master prompt](#master-prompt-build-everything) once. When a conversation ends or gets long, open a new one and send [Continue](#continue).
- **More control:** send the prompts of phase 1, 2, 3... one after the other and look at the result after each.

Do not skip phases. Each one needs the ones before it.

---

## Master prompt: build everything

```text
We add a complete order flow view to this website, like DeepCharts and in some points better, for live trading on paper and for backtesting. The app I have
today must stay exactly as it is. A switch at the top changes between "Candles" (today's app) and "Order flow" (a completely different view).

Everything you need is in the folder "orderflow setup". Read in this order:
1. CLAUDE.md and docs/ of this project
2. orderflow setup/STATUS.md            what is done
3. orderflow setup/11-build-plan.md     architecture and rules for every phase
4. orderflow setup/PROMPTS.md           the full task of every phase
5. orderflow setup/README.md            what the other files contain. Open them when a phase needs them

Then build phase 1 to 11 from PROMPTS.md, one after the other, in this order. For each phase:
- read the files the phase names and look at the pictures, not only at the text
- build it completely, no placeholders and no fake data in the finished app
- run all checks under "Done when", including all old tests, and look at the result yourself in the browser with screenshots
- fix what is wrong before you go on
- commit locally, update STATUS.md and docs/, and tell me in a few simple sentences what I can see now

Go on to the next phase without waiting for me. Stop and ask only if something cannot be decided from the files, costs money, or could damage my data.
Work carefully. If the quality drops because the conversation gets long, finish the current phase, update STATUS.md and tell me to open a new conversation.
Never start phase 12 or 13 on your own.

I am a trader, not a programmer. Explain in simple words.
```

## Continue

Updated on 2026-12-30 after phase 8. It also works later, because the exact state is always in STATUS.md.

```text
Continue the order flow view of this project and finish it completely, from where the last conversation stopped to the end of phase 11.

Read first, in this order:
1. CLAUDE.md, docs/ORDERFLOW.md, docs/HANDOFF.md
2. "orderflow setup/STATUS.md" completely: what is done, open checks, how to work here, useful parts
3. "orderflow setup/11-build-plan.md" and "orderflow setup/PROMPTS.md" (phases 9, 10 and 11)
4. "orderflow setup/README.md" for what the other files contain. Open them when a phase needs them

State: phases 1 to 7 are done. Phase 8 is built, but some checks are open. Of phase 9 no code exists yet. Everything is on the local git branch order-flow, last commit "Order flow view, phase 8".

Do this, one after the other, without waiting for me:
1. Work off the open checks in STATUS.md: run all unit tests and all browser tests, old and new, fix what is broken. Start the two-hour live run in the background and go on while it runs.
2. Phase 9, setup assistant: F01 to F09, signals, alerts, checklist, signal log, help pages.
3. Phase 10, automatic backtest with the same setup modules and the same trading engine as live and replay.
4. Phase 11, finish: templates, linked windows, morning and evening routine, command search, first tour, backup, light theme, speed, texts, README.

For each phase:
- read the files the phase names and look at the pictures, not only at the text
- build it completely, no placeholders and no fake data in the finished app
- run all checks under "Done when", including all old tests, and look at the result yourself in the browser with screenshots
- fix what is wrong before you go on
- commit locally, update STATUS.md and docs/, and tell me in a few simple sentences what I can see now

Rules:
- The "Candles" view must stay exactly as it is. Never touch userdata/ or my real recordings in tests.
- Another Claude session has uncommitted work in this folder (live charts, see STATUS.md). Do not change, revert or commit it. Add only your own files by name.
- Commit only locally, never push. Never start phase 12 or 13 on your own.
- Be honest: write down bad results too, and do not tune a setup until it looks good.
- Stop and ask only if something cannot be decided from the files, costs money, or could damage my data.
- If the quality drops because the conversation gets long, finish the current phase, update STATUS.md and tell me to open a new conversation.

I am a trader, not a programmer. Explain in simple words.
```

---

## Phase 1: safety and the new view

```text
Build phase 1 of the order flow view. Read first: CLAUDE.md, docs/, "orderflow setup/STATUS.md", "orderflow setup/11-build-plan.md",
"orderflow setup/indicators/21-app-layout.md". Look at "orderflow setup/images/diagrams/app-workspaces.png", tool-main-chart.png and tool-heatmap.png.

Safety first:
- This project has no version history. Create a local git repository, never connect or push it anywhere. Ignore cache/, userdata/, node_modules/ and
  "orderflow setup/". Commit the current state as the starting point.
- Run all old tests once and note the result.

Build:
- A switch "Candles | Order flow" in the top bar of all pages and in the chart workspace, also as a keyboard shortcut. The last choice is remembered.
- Own route for the new view (#/flow). When it is open, the old view runs nothing in the background and the other way round.
- The new view looks clearly different: a dark professional trading desk with its own colours, but the same quality of movement and the same interface text
  style. Use the tokens and helpers from ui.js and motion.js where they fit. Do not copy the DeepCharts logo, name or artwork.
- Frame of the workspace: top bar (market, Live or Replay, time, connection light, volatility), left tool bar, main area with panels that can be resized and
  swapped, right side panel (levels, zones, checklist, orders), bottom replay bar.
- Three workspaces as tabs: Bias, Execution, Liquidity, as in the picture. Panels without content yet say in one short sentence what will be there.
- Settings and layouts of this view are saved separately in userdata/flow/ with a version number, and are never mixed with the old settings.
- flow/ on the server with a first address /api/flow/status, connected to server.js with one small change.
- Add a short section about the order flow view to CLAUDE.md: where the code is, where the rules are.

Done when:
- all old unit and browser tests pass without changes to them, apart from tests that count buttons in the top bar
- new browser test: switch there and back, reload, layout is still there, no errors in the console
- it looks good at 1366x768, 1920x1080 and on a wide screen, checked with screenshots
- STATUS.md is updated and the work is committed
```

## Phase 2: data

```text
Build phase 2 of the order flow view: the data. Read first: CLAUDE.md, "orderflow setup/STATUS.md", 11-build-plan.md (architecture, rules, typical mistakes),
09-data.md completely, 10-indicator-formulas.md up to "Candles", indicators/17-replay.md.

Build on the server, in flow/, without extra packages:
- Live collector for Binance USD-M futures with the WebSocket client built into Node:
  trades wss://fstream.binance.com/market/ws/<symbol>@aggTrade, book wss://fstream.binance.com/public/ws/<symbol>@depth@100ms.
  Keep the book exactly by the steps in 09-data.md (snapshot, U, u, pu). m = true means the seller was the aggressor.
- Reconnect by itself, also before the 24 hour limit. After an interruption load the missing trades over REST by their ID, reload the book, and store every gap
  that cannot be closed.
- Recording: trades always, book as a snapshot every minute plus changes. Compact binary files per market and day in %LOCALAPPDATA%\BacktestReplay\flow, never
  in this project folder. Show the used space, offer a limit in days for the book. Writing survives a crash.
- History: download days from https://data.binance.vision/data/futures/um/daily/aggTrades/<SYMBOL>/<SYMBOL>-aggTrades-<YYYY-MM-DD>.zip, check them with the
  .CHECKSUM file, unpack with node:zlib, convert to the same binary format. With progress, pause and resume.
- Live to the browser as server-sent events in packets of 50 to 100 ms. If the browser is slow, packets are joined, trades are never dropped.
- Tick size and other market data come from the exchange, not from a fixed list.

Build in the browser:
- One event stream with the same form for live and replay. Replay clock with play, pause, x1, x8, x40, x100, x200, x400, jump to a time, one step.
- A data page inside the view: markets (start with BTCUSDT and ETHUSDT), recorded and downloaded days, gaps, space, download of a range of days.
- Connection light: live, reconnecting, delayed, gap.

Done when:
- unit tests: binary format there and back, gaps by trade ID, book rules with invented messages (missing pu, size 0, new snapshot), sign of the side
- a downloaded day has exactly the number of trades and the volume of the file, and its 1 minute candles match the candles from the Binance REST API
- 30 minutes live run while you work on the rest: no gap, best bid always below best ask, minute volume equals the exchange. Then cut the connection once and
  show that it recovers
- replay of a day at x400 gives exactly the same sum of trades as at x1
- opening a day takes less than 3 seconds
- no test uses the internet, except one that is started by hand
- STATUS.md, docs/ and commit
```

## Phase 3: calculations

```text
Build phase 3 of the order flow view: all calculations as pure JavaScript modules in public/js/flow/calc/, usable in Node tests and in a Web Worker. Read first:
CLAUDE.md, "orderflow setup/STATUS.md", 11-build-plan.md, 10-indicator-formulas.md completely, 02-patterns.md, 03-volume-profile-and-auction.md.

Build:
- Port the Python code of 10-indicator-formulas.md to JavaScript, same meaning, but fast: typed arrays, and adding a trade must not recalculate everything.
- Candles by time, range, volume, trades and delta. Footprint per candle. Delta, delta %, number of trades, highest and lowest delta in the candle, CVD
  with selectable start.
- Profile for any range, value area, POC, low volume nodes, ledge, delta peak. Merging days. VWAP with bands. Imbalances and stacked imbalances. Joining of
  trades into big trades with percentile filter, rewarded or absorbed. IVB with break and targets. Comparison of days (bias), shape of the profile.
- Pattern detectors: absorption, initiative, exhaustion, CVD absorption, hidden pressure. All thresholds as parameters with the start values of the file.
- Order book: pressure, walls, fresh reload, possible spoof, iceberg guess.
- A Web Worker that takes the event stream and gives finished packets to the view.

Done when:
- every row of the table "Test values" in 10-indicator-formulas.md is a passing test, also the IVB levels of 26 and 27 January 2026
- the results of the JavaScript version are equal to the Python code from the file on the same random trades. Write a small comparison tool for this
- sum checks: profile = candles = trades, buys minus sells = delta, on a real day
- test against the future: every value at time T is the same, whether the data ends at T or goes on
- a full BTC day (about 1.8 million trades) is calculated with all tools in under 5 seconds, a live trade costs less than 0.1 ms on average
- STATUS.md, docs/ and commit
```

## Phase 4: main chart

```text
Build phase 4 of the order flow view: the main chart. Read first: CLAUDE.md, docs/ARCHITECTURE.md (chart), "orderflow setup/STATUS.md", 11-build-plan.md, and in
"orderflow setup/indicators/": 01-footprint, 02-delta, 03-cvd, 04-volume, 05-bar-statistics, 10-range-candles-and-candle-framing. Open the pictures in them,
especially images/diagrams/tool-main-chart.png, tool-footprint-styles.png, tool-footprint-anatomy.png, tool-cvd-cases.png.

Build:
- Chart on canvas with several panels on one time axis: price, volume, delta, CVD, table. Panels can be switched on, resized and moved. Zoom, drag, price
  scale, crosshair over all panels, at least as smooth as the chart of the existing app.
- Candle types: time, range, volume, trades, delta, with favourites and free input. For range candles suggest a size that fits the market.
- Footprint in the four styles of the picture, POC frame, imbalances, grouping of ticks automatic and by hand. When zooming out it changes by itself: numbers,
  then only colours, then normal candles.
- Delta and volume bars, CVD as line and candles with selectable start and a filter for trade size, table with selectable rows.
- Trend lines and horizontal lines also in the CVD panel.
- Tooltip with all values of a candle or a cell.
- The running candle updates live. No jumping when old candles are added.

Done when:
- the numbers on the screen are the same as those of the calculation, checked for at least 20 random cells in a browser test
- screenshots next to the reference pictures: same information, at least as easy to read
- drag and zoom at 60 pictures per second with 300 footprint candles, full redraw under 8 ms, measured and noted
- works live and in replay, in replay nothing from the future is visible, also not in the price scale
- STATUS.md, docs/ and commit
```

## Phase 5: profiles and drawings

```text
Build phase 5 of the order flow view: volume profiles, zones and drawing tools. Read first: CLAUDE.md, docs/ARCHITECTURE.md (drawings), "orderflow setup/STATUS.md",
11-build-plan.md, 03-volume-profile-and-auction.md, indicators/06-volume-profile.md, indicators/18-drawing-and-position-tool.md, setups/F04-value-area-retest.md and
F05-delta-zone.md. Open images/diagrams/tool-volume-profile.png and the pictures in the files.

Build:
- Profiles: session at the edge of the chart, one per day, week, composite, visible range, and fixed from point A to B by dragging, both ends movable. Volume,
  delta, both. POC, VAH, VAL, low volume nodes, delta peak. Lines can be extended and turned into a zone or an alert with one click.
- Session selectable: New York cash session, UTC day, futures day.
- Daily view for the bias: only profiles side by side without candles, merge and split days, colours for support, resistance, warning and undecided.
- Button "hide candles".
- Drawing tools: line, ray, trend line, box, text, arrow, measure. Reuse the ideas and, where it fits, the code of drawings.js. Stored by price and time,
  visible in all panels and timeframes, with undo, magnet to high, low, POC, VAH, VAL.
- Zones as own objects: upper and lower price, side, setup, state (new, touched, used up), created when.
- Position tool: risk in money gives the quantity, shows ticks, money and risk to reward.
- List of all levels and zones in the side panel, with distance to price.

Done when:
- values of the profile are tested against the calculation, merging two days equals one profile over both
- F05 can be done completely by hand in replay: drag the swing, see the delta peak, make the zone, get an alert at the first return. Show it with screenshots
- drawings survive reload, change of timeframe, and change between live and replay
- STATUS.md, docs/ and commit
```

## Phase 6: order flow tools

```text
Build phase 6 of the order flow view: the tools he trades with. Read first: CLAUDE.md, "orderflow setup/STATUS.md", 11-build-plan.md, 02-patterns.md, and in
"orderflow setup/indicators/": 07-big-trades, 08-imbalance-lines, 09-vwap, 10-range-candles-and-candle-framing, 11-ivb, 12-effort-zones, 16-volatility. Open the
pictures, especially tool-big-trades.png, tool-ivb-levels.png, tool-candle-framing.png, tool-vwap-and-range.png.

Build:
- Big trades as bubbles: area = size, half transparent, numbers when there is room, filter as a slider with live preview and an automatic value per market,
  after the close of the candle marked as rewarded or absorbed. Click shows the details.
- Imbalance lines and stacked zones, fading when touched.
- VWAP with three bands, selectable start, anchored VWAP from any candle.
- IVB: range, middle, targets after a closed break, profile of the range with one click, 15, 30 or 60 minutes, free start time for crypto. Targets as factors in
  the settings, start values 0.63 and 1.59, with the honest note that they come from two measured days.
- IVB statistics page: from all stored days, how often a side broke, how far price ran in multiples of the range, how often the session closed beyond it. From this
  it suggests own factors.
- Candle framing: profile, POC and value area for each range candle, line through the POCs, marker for the change of flow.
- Volatility: average range, used part of today, compression warning, and the words High, Mid, Low with the number behind them.
- Effort zones only as an experiment, switched off and labelled as "experiment, not his formula".
- Hints for patterns (absorption, exhaustion, hidden pressure) as small quiet markers that can be switched off one by one.
- One window for all tools: search, add, order, hide, settings, save as template.

Done when:
- the markers are checked by hand on at least 30 places of a real day, and the result is written down honestly, also the wrong ones
- no marker appears before the candle that causes it is closed
- with all tools on, the chart stays within the speed goals
- STATUS.md, docs/ and commit
```

## Phase 7: paper trading and journal

```text
Build phase 7 of the order flow view: trading on paper, live and in replay. No real orders, no account keys, no connection to an account. Read first: CLAUDE.md,
docs/ARCHITECTURE.md (trading rules), public/js/engine.js, "orderflow setup/STATUS.md", 11-build-plan.md, 06-risk-and-trade-management.md, 07-mindset-and-routine.md,
indicators/19-order-panel.md, 20-reports.md, 17-replay.md. Look at the pictures of the order panel and at the stop tables in setups/F03 and F06.

Build:
- Own trading engine for trades and order book: market orders fill against the recorded or live book, without a book at the last price plus slippage. Limit orders
  fill only when price trades through them, stops at the next real price. Maker and taker fees and funding as settings.
- Order panel: quantity or risk in money or percent, market, best bid or ask, limit, stop, stop with limit, bracket with stop and several targets, break even, close
  half, close all.
- Orders and position as lines on the chart, movable, with money and R on them. Adding to a position, average price, stop for the whole position.
- Safety rules from file 06: stop is required, loss limit per day locks new orders until the next session, warning when the risk is raised after a loss.
- Going back in replay undoes trades like in the existing app. Live paper trades are stored on the server and survive a reload.
- Journal fills itself: setup, rule numbers, bias, regime, entry, all stop moves, best and worst point, fees, result in money and R, screenshot at entry and exit,
  own note, "plan followed".
- Reports: per setup, hour, weekday, long and short, live and replay separately. Equity, drawdown, expectancy, profit factor, longest losing streak. Under 30 trades it
  says that this is too few to judge.
- Hidden replay: random day without a date.

Done when:
- the engine is tested with invented books and trades: partial fills, gaps through the stop, stop and target in one packet, fees, adding, break even
- the two trades from setups/F03 and F06 are tests: same prices and stop moves give the same money at every step
- a whole session can be traded in replay with mouse and keyboard only, shown with screenshots
- the trades of the existing app are untouched
- STATUS.md, docs/ and commit
```

## Phase 8: heatmap and order book

```text
Build phase 8 of the order flow view: the Liquidity workspace. Read first: CLAUDE.md, "orderflow setup/STATUS.md", 11-build-plan.md, 04-liquidity-heatmap.md completely,
indicators/13-heatmap.md, 14-order-book.md, 15-icebergs-and-reloads.md, 10-indicator-formulas.md (order book), setups/F09-heatmap-break-and-protect.md. Open all pictures in
these files, especially images/diagrams/tool-heatmap.png and images/tools/heatmap-*.jpg.

Build:
- Heatmap with WebGL: brightness = waiting size, asks and bids in different colours, line for best bid and ask, bubbles for the trades, histogram of the current book at
  the right edge. Sliders for contrast, top contrast, bubble size, bubble grouping. Grouping of prices when zooming, so that walls stay visible.
- Order book ladder with sizes as bars, session profile, traded volume of the last seconds, sum of both sides over the next rows, own paper orders in it.
- CVD, volume and VWAP below or on the map.
- Markers that can be switched off: wall, fresh reload, reload cancelled (possible spoof), wall eaten, flip, iceberg guess. Every guess is called a guess.
- Works live and in replay for recorded days. For days without a recorded book it says so clearly and shows nothing invented. Gaps are grey.
- Time and sales list with size filter.

Done when:
- the right edge of the map, the ladder and the stored book show the same sizes, checked automatically
- a replay of a recorded hour looks exactly like the live screen looked, compared with screenshots
- two hours live: memory stays stable, over 50 pictures per second, measured. Let it run while you do other work
- walls and reloads were checked by hand on 20 places, result written down honestly
- STATUS.md, docs/ and commit
```

## Phase 9: setup assistant

```text
Build phase 9 of the order flow view: the setups F01 to F09 as an assistant. Read first: CLAUDE.md, "orderflow setup/STATUS.md", 11-build-plan.md, 05-setups.md completely, all nine
files in "orderflow setup/setups/", 14-open-questions.md. Open all diagrams in images/diagrams/F0*.png, also the "not valid" part.

Build:
- One module per setup with its logic from the setup page as a clear chain of states: waiting, ready, signal, running, done, cancelled. Each state knows which rule
  number brought it there. All thresholds are settings.
- Bias of the day: suggestion from the daily profiles, I confirm or change it with one click. Setups against the bias are grey and silent.
- Panel "Setups": which are possible now, which rule is missing, distance to the zone. Checklist from 05-setups.md with automatic ticks.
- On the chart: zone, entry, stop, targets, small rule numbers in the style of the diagrams. A click turns a signal into a planned paper order. The app never sends an order on
  its own.
- Alerts in the app, as sound and as a system message, with the texts from the setup pages. Quiet hours, limit per hour.
- Signal log: every signal is stored with all values, also those I did not trade, and what price did afterwards.
- F07 stays marked as an experiment. F09 only works with a book.
- A help page per setup, written new and with own drawings calculated by the app. No pictures from the videos.

Done when:
- for each setup there are tests with invented data: a valid long, a valid short, the "not valid" case of the diagram, and a cancelled one
- no signal uses an open candle or later data, tested by cutting the data at the signal
- at least 10 signals per setup on real days were looked at. Write into STATUS.md what fits and what does not
- STATUS.md, docs/ and commit
```

## Phase 10: automatic backtest

```text
Build phase 10 of the order flow view: the automatic backtest of the setups. Read first: CLAUDE.md, "orderflow setup/STATUS.md", 11-build-plan.md, 05-setups.md,
06-risk-and-trade-management.md ("His numbers, checked"), 14-open-questions.md.

Build:
- Backtest over all stored days with exactly the same setup modules and the same trading engine as live and replay. No second version of the logic.
- Choice of market, days, setup, settings, fees, slippage, risk. Runs in the background with progress and can be stopped.
- The newest 20% of the days are locked. They are used once at the end, with a clear warning, and the use is recorded.
- Report: number of trades, win rate, average R, profit factor, drawdown, longest losing streak, result per month, hour, bias and regime, before and after costs.
  Range of uncertainty for the main numbers. Comparison with random entries at the same times with the same stop and target.
- Search over few settings with a warning about overfitting: show how the neighbouring settings did and how many variants were tried.
- Every trade of the backtest can be opened in replay with one click, to check it by eye.
- For the IVB: how often does the session close beyond the range? His slide says 63.5% for NQ. For crypto simply show the own value.

Done when:
- tests with invented days whose result is known by hand
- the same day gives the same trades in the backtest and in replay
- a run over 30 days is finished in a reasonable time, measured and noted
- first real results for F01 to F06 and F08 on BTCUSDT are in STATUS.md, honestly, also if they are bad. Do not tune until it looks good
- STATUS.md, docs/ and commit
```

## Phase 11: finish

```text
Build phase 11 of the order flow view: make it better than the model. Read first: CLAUDE.md, "orderflow setup/STATUS.md", 11-build-plan.md, 08-software-and-equipment.md,
indicators/21-app-layout.md.

First use the view yourself like a trader: plan a day in Bias, trade an opening in Execution in replay, watch Liquidity live. Write down everything that is slow, unclear or
ugly, sort it by importance and fix it.

Build:
- Ready templates: Bias, Opening (IVB), Scalping 1 minute, Range 40, Candle framing, Liquidity. Own templates, copy, export, import.
- Linked windows: one crosshair, one time, one market. A panel can be opened in its own browser window for a second screen.
- Morning routine as a guided page: levels of yesterday, bias, zones, loss limit, checklist. Evening routine: trades of the day, notes, what was repeated.
- Command search for everything (keyboard), overview of the shortcuts, short first tour.
- Comparison of price in "Candles" and "Order flow": jump to the same moment, if the market exists in both.
- Backup and restore of settings, zones and journal. Overview and clean-up of the stored market data.
- Accessibility: usable by keyboard, colours also readable with red-green weakness, light theme.
- Go through all texts: short, plain, friendly.

Done when:
- all speed goals from 11-build-plan.md are measured and met, or the exception is explained
- all tests pass, also those of the old app
- a new user gets from the start of the app to the first replayed trade without help
- README.md and docs/ describe the order flow view, STATUS.md is up to date, committed
- you give me a short tour in simple words with screenshots
```

## Phase 12: Nasdaq, S&P 500, currency futures

Before you send this: decide whether you want to pay for data. History is enough to test the setups on the market he trades. Databento had $125 of free credit for new
accounts on 30 December 2026.

```text
Build phase 12 of the order flow view: futures from the CME (NQ, ES, 6E, 6B, 6J, GC). Read first: CLAUDE.md, "orderflow setup/STATUS.md", 11-build-plan.md, 09-data.md,
08-software-and-equipment.md ("His settings").

I will buy the data myself. Do not order anything, do not create accounts and do not enter payment details. First look up the current plans, prices and formats
of the providers on their official pages and tell me exactly which files for which days I should buy to test F01 to F06 and F08 on NQ, what it costs and what is free. Wait for my
answer.

Then build:
- Import of the files (trades with aggressor side, later the book) into the same format as crypto, from a folder I name. The files are only read, never changed.
- Contracts: tick size, value per tick, expiry, change to the next contract, trading hours and holidays of the CME.
- Settings per market from 08-software-and-equipment.md: filters for big trades, grouping, range candles.
- Check with 26 and 27 January 2026: IVB high, low, middle and targets must fit the table in 10-indicator-formulas.md. This is the best check of the whole project.
- Keys belong in a file outside this project folder, never in the browser, in a log or in git.
- If a live feed is possible for me, explain the ways and costs. Build it only after my OK.

Done when: the two January days fit his screenshots, F01 to F06 and F08 have run as a backtest on all bought days, results honestly in STATUS.md.
```

## Phase 13: real orders (optional)

Send this only after a setup was good in the backtest **and** in at least 50 paper trades. Real money can be lost.

```text
Phase 13: I now want to prepare real orders. Read first: CLAUDE.md, "orderflow setup/STATUS.md", 11-build-plan.md, 06-risk-and-trade-management.md.

First show me my results from the backtest and from the paper trades and tell me honestly whether they justify real money. Then explain the plan and wait for my OK.

Build it for the test network of the exchange first, with play money:
- Key with trading rights only, without the right to withdraw, stored outside the project folder and never visible in the browser.
- Every order together with its stop at the exchange, so that the stop also works when this computer is off.
- Hard limits on the server: largest position, largest risk per trade, loss limit per day, number of orders per minute. The view cannot get around them.
- Emergency button: cancel all orders, close everything. After a restart or a broken connection compare with the exchange first, then allow orders.
- Real and paper look clearly different. Every real order needs my click. No automatic trading.
- Complete log of all orders and answers.

Test everything on the test network, also lost connections, double clicks, partial fills and rejected orders. Do not send a single order to the real market. Switching to the real account is
a step I do myself, starting with the smallest size.
```

---

## Helpful prompts for in between

**Something is broken**

```text
In the order flow view this does not work: <what you did, what you expected, what happened>. Read "orderflow setup/STATUS.md" and 11-build-plan.md. First reproduce it, find the real
cause, then fix it, and add a test so that it cannot come back. Run all tests. Write it into STATUS.md.
```

**Check the numbers**

```text
Check the numbers of the order flow view. Take one stored BTCUSDT day and calculate footprint, delta, CVD, POC, value area and VWAP a second time in an independent way, directly from
the raw trades and without using the code of the app. Compare at least 100 values with what the view shows. Report every difference and its cause. Read
"orderflow setup/10-indicator-formulas.md" first.
```

**New idea**

```text
I want this in the order flow view: <idea>. Read CLAUDE.md, "orderflow setup/STATUS.md" and 11-build-plan.md. Tell me in a few sentences how you would do it and what it costs in speed or
simplicity. After my OK build it with tests and update STATUS.md.
```

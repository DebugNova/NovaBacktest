# 09 Data

The software is the smaller problem. **The data decides what is possible and what it costs.** Prices were read on 2026-12-30.
Check them again before you pay.

## Four levels of data

| Level | What you get | Enough for |
|---|---|---|
| Candles (OHLCV) | Open, high, low, close, volume | IVB range, ATR. **Not** order flow |
| **Trades** (tick data) | Every trade: time, price, size, **aggressive side** | Footprint, delta, CVD, profile, bubbles, VWAP. Setups F01 to F06 and F08 |
| **Level 2** (order book, MBP) | Total waiting size per price | Heatmap, ladder, reloads. Setup F09 |
| **Level 3** (order by order, MBO) | Every single order | Exact icebergs, "Deep Trades" symbols |

For almost everything he teaches you need **trades with the aggressive side**. Add level 2 for the heatmap. Level 3 can wait.

## Your three markets

| Market | Real order flow? | Free? | Verdict |
|---|---|---|---|
| **Crypto** | Yes, per exchange | **Yes**, live and history | Build here first |
| **Nasdaq, S&P 500** (futures NQ, ES) | Yes, from the CME, complete | **No**, live data is always paid | Second step |
| **Forex** (spot, CFD at a broker) | **No** | - | Use the currency futures instead |

### Crypto

- The exchanges send trades and order book for free over a public WebSocket. No account is needed for market data (**mine**, check the terms).
- Each exchange is its own market. Start with one large perpetual contract, for example BTCUSDT, and do not mix books.
- Some exchanges are blocked in some countries. Choose one that is allowed where you live.
- There is no opening bell. IVB is built on the New York stock open. Whether 9:30 New York also matters for Bitcoin has to be tested.
- He scalps BTC too, his slide says "IVB + Scalping NQ and BTC" **shown** `[LQvv5xgy_ik 30:01]`, but no video here shows a BTC trade.

### Nasdaq and S&P 500

Every program, also a self made one, must get this data from someone who has a contract with the CME. The options:

| Source | Cost | Notes |
|---|---|---|
| DeepCharts free feed | $0 | Delayed by 15 minutes, inside their platform only (**docs**) |
| **Databento**, history | $125 free credit, then per GB | Best way to **test his setups on real NQ data**. The credit expires after 6 months (**web**) |
| Databento, live | $199 per month | API for your own app. Trades, level 2 and level 3 are listed, but a user reports that level 2 and 3 are not in this plan. Ask before you pay (**web**, [prices](https://databento.com/pricing)) |
| dxFeed via DeepCharts | CME $19 top of book, $39 with depth. All four CME exchanges $39 or $99 | For their platform (**docs**, [guide](https://www.deepcharts.com/helpcenter/article/data-feed-guide)) |
| Rithmic via DeepCharts | $55 base, plus $2 to $31 | For their platform. Own apps need a separate agreement with Rithmic (**mine**, ask them) |
| Prop firm account | Often includes a feed | Works in supported platforms (**docs**) |

"Top of book" already contains all trades at the best prices, so it is enough for footprint, delta and bubbles. Depth is only needed for
the heatmap (**mine**, confirm with the provider).

**Index contracts on crypto exchanges:** Hyperliquid has perpetual contracts on the Nasdaq 100 and the S&P 500 with a public
order book (**web**, [report](https://www.theblock.co/post/408064)). The data is free, but it is the order flow of **that**
exchange, much smaller than the CME, and thin at weekends. Good for practice, not a replacement for NQ.

### Forex

Spot forex has no central exchange. The "volume" in MetaTrader is only the number of price changes at your broker, and different
brokers show different numbers (**web**, [explanation](https://learn.atas.net/volume-basics/volume-analysis/where-it-works)).
A footprint built from it looks real and is not.

The honest way is the **currency futures** at the CME: 6E for EUR/USD, 6B for GBP/USD, 6J for the yen. They have real volume and a real
order book. You read the flow there and compare it with your spot chart. The two move closely together but are not identical,
and 6J is quoted the other way round. The cost is the same as for NQ, they belong to the CME package.

## Free today

| Goal | Do this |
|---|---|
| Learn to read footprint and heatmap live | Install [Flowsurface](https://github.com/flowsurface-rs/flowsurface), open BTCUSDT |
| See his real tools | DeepCharts free version with delayed data |
| Get crypto history | Download trade files from [Binance public data](https://github.com/binance/binance-public-data) |
| Test IVB on NQ | Databento credit |

## Technical details for the builder

### Binance USD-M futures

| Item | Value | Evidence |
|---|---|---|
| Trades | `wss://fstream.binance.com/market/ws/btcusdt@aggTrade` | **web**, official |
| Order book changes | `wss://fstream.binance.com/public/ws/btcusdt@depth@100ms` | **web**, official |
| Old addresses without `/market` or `/public` | Switched off after 2026-04-23. Many examples on the internet are outdated | **web**, official |
| Book snapshot | `https://fapi.binance.com/fapi/v1/depth?symbol=BTCUSDT&limit=1000` | **web**, official |
| Connection | Ends after 24 hours. Ping every 3 minutes, answer within 10 minutes. At most 1,024 streams | **web**, official |
| Fields of a trade | `p` price, `q` size, `T` time, `a` trade ID, `m` "is the buyer the maker" | Seen in real live messages on 2026-12-30 |
| Fields of a book change | `U`, `u`, `pu`, `b` bids, `a` asks | Same |

**The most common mistake:** `m = true` means the buyer was waiting, so the **seller** was aggressive. `m = false` means an
aggressive **buyer**. If you mix this up, every delta has the wrong sign.

**Keep the book correct** ([official steps](https://developers.binance.com/docs/derivatives/usds-margined-futures/websocket-market-streams/How-to-manage-a-local-order-book-correctly)):
1. Open the change stream and store the events.
2. Load the snapshot and remember its `lastUpdateId`.
3. Drop events whose `u` is smaller than `lastUpdateId`.
4. The first used event must have `U <= lastUpdateId` and `u >= lastUpdateId`.
5. For every next event `pu` must equal the `u` of the event before. If not, start again with the snapshot.
6. The size in an event replaces the old size. Size 0 deletes the price.

**Tested on 2026-12-30 from this computer:** live trades, live book, snapshot and history files all work without an account. A short
test of Bybit and Hyperliquid got no answer. The reason was not examined, so start with Binance.

**History files:** `https://data.binance.vision/data/futures/um/daily/aggTrades/BTCUSDT/BTCUSDT-aggTrades-2026-12-28.zip`

    agg_trade_id,price,quantity,first_trade_id,last_trade_id,transact_time,is_buyer_maker
    3656314419,49252.2,0.014,8595604810,8595604811,1798416000004,false

This day has 1,781,155 trades, 20 MB packed, 118 MB as text. Daily files appear the next day.

**Order book history:** the free `bookDepth` files hold only sums within 1 to 5% of the price every 30 seconds. That is far too rough for a heatmap.
So **record the book yourself from the first day**.

### Bybit

Trades: `publicTrade.BTCUSDT`, field `S` is the side of the **taker**, so it can be used directly. Book: `orderbook.200.BTCUSDT` every 100 ms,
or 50 levels every 20 ms. A size of 0 deletes a level, a new snapshot replaces the whole book
(**web**, official [trades](https://bybit-exchange.github.io/docs/v5/websocket/public/trade), [book](https://bybit-exchange.github.io/docs/v5/websocket/public/orderbook)).

### Storage

- Not in this project folder, because OneDrive would upload everything. Use `%LOCALAPPDATA%\BacktestReplay\flow`.
- Store the raw trades unchanged. Every indicator can be calculated again from them.
- Save times in UTC, show them in New York time. Take the daylight saving rules from a library, never add a fixed number of hours.
- Write down every gap in the recording. A delta with missing trades is wrong and nobody would notice.

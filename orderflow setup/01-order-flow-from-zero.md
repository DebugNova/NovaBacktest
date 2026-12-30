# 01 Order flow from zero

A normal candle shows where price went. Order flow shows **who pushed it there, how hard, and who stood in the way**.

## 1. Two kinds of orders

Every trade needs both kinds. One side waits, the other side attacks.

| | Passive order | Aggressive order |
|---|---|---|
| Name | Limit order | Market order |
| Also called | Maker, resting liquidity | Taker, "they eat liquidity" |
| You choose | The price | The moment |
| Certain | Price | That you are filled |
| Not certain | Whether you are ever filled | At which price you are filled |
| Effect on the market | **Resistance**: holds price | **Pressure**: moves price |

**said** `[Pz8f0wWW12M 5:15, 9:53]` `[FawPrRUGNpk 6:10]`

A common mistake is "there were more buyers than sellers". Every trade has one buyer and one seller. What differs is which
side was **aggressive**.

## 2. The order book

The book (also called DOM, depth of market) lists all waiting limit orders per price.

- **Ask** side: sell limit orders above price. The lowest one is the **best ask**.
- **Bid** side: buy limit orders below price. The highest one is the **best bid**.
- **Spread**: the gap between best bid and best ask `[FawPrRUGNpk 3:54]`.

A market **buy** takes from the **ask**. A market **sell** takes from the **bid**.

## 3. How price moves: his example

![Order matching drawing](images/basics-order-matching.jpg)
*A 75 contract market buy eats three price levels. Source `[Pz8f0wWW12M 4:42]`.*

The book at the start: 33 contracts for sale at 101, 42 at 102, 56 at 103. On the bid side 41 wait at 99.

| Step | What arrives | What happens | Left in the book |
|---|---|---|---|
| 1 | Market buy 25 | Filled completely at 101 | 8 at 101 |
| 2 | Market sell 25 | Filled completely at 99 | 16 at 99 |
| 3 | Market buy 75 | 8 filled at 101, 42 at 102, 25 at 103 | 0 at 101, 0 at 102, 31 at 103 |

**said** `[Pz8f0wWW12M 1:49 to 5:15]` and again in `[FawPrRUGNpk 4:13 to 6:05]`

What to learn from it:

- Price only moves when the waiting orders at a level are **used up** (or cancelled, **mine**).
- In step 3 the buyer wanted 101 and paid up to 103. That difference is **slippage**. He calls it a slippage of three ticks.
- Few waiting orders means a small push moves price far. Many waiting orders means a big push may do nothing.

## 4. The path of least resistance

Compare the waiting orders on both sides over the next few levels. In his example 273 contracts wait above and 122 below.
If the same 50 contract push comes from either side, it is easier to go **down**, because less stands in the way.
**said** `[FawPrRUGNpk 6:40 to 7:43]`

He adds that "what's easier doesn't mean that it's always like this" `[Pz8f0wWW12M 11:19]`. It is a probability, not a promise.

> The same drawing in the older video has its price axis upside down (95 at the top), so there he says "up". The rule is the
> same in both: price tends toward the **thinner** side. **shown** `[Pz8f0wWW12M 10:16]`

## 5. The footprint: inside the candle

![Footprint and order book live](images/basics-footprint-and-dom.jpg)
*Left: footprint of the S&P future. Right: the order book with bid, price, ask and a volume profile. `[Pz8f0wWW12M 6:46]`*

A footprint candle has one row per price with two numbers:

- **Left = bid column:** contracts sold by aggressive **sellers**.
- **Right = ask column:** contracts bought by aggressive **buyers**.

**said** `[Pz8f0wWW12M 2:20]`. In the picture the row `66 | 16` means 66 contracts hit the bid and 16 lifted the ask at that
price. The coloured frame marks the row with the most volume in each candle (**shown**).

## 6. Delta

    delta = aggressive buy volume - aggressive sell volume

**said** `[Pz8f0wWW12M 14:03]`. There are two ways to look at it:

| View | Meaning | Good for |
|---|---|---|
| Delta per price (delta footprint, delta profile) | Who was aggressive **at this price** | Finding the exact level of the fight |
| Delta per candle | Who was aggressive **during this time** | Comparing with the direction of the candle |

**CVD** (cumulative volume delta) adds up the delta of all candles from a starting point, usually the start of the day. It is
his measure of **pressure** `[0jM5Y31YJak 1:37 to 2:44]` `[o-w5Gxss6T0 5:20 to 7:35]`.

A real example from his chart: one candle has volume 2,832 and delta **-599**, another has volume 4,600 and delta **+812**.
**said and shown** `[o-w5Gxss6T0 2:07 to 2:54]`

## 7. Big trades (the bubbles)

After a year of reading full footprints he became a scalper and needed something faster. He now shows only large executed
orders, as circles on a normal chart `[Pz8f0wWW12M 36:45]`.

- Green circle: aggressive buyers. Purple or red circle: aggressive sellers. The number is the contracts.
- The size filter depends on the market, the timeframe and the day. On a busy day he raises it
  `[jasv3L-d8ZE 1:05]`. Starting values are in [08](08-software-and-equipment.md#his-settings).

**The position of the bubble in the candle tells the story:**

| Where the bubble is | What it means | Source |
|---|---|---|
| In the body, candle closes in its direction | Rewarded. That side is in control | **said** `[06R-ebyOhDI 5:02]` |
| In the wick, candle closes the other way | Absorbed. That side is trapped | **said** `[Pz8f0wWW12M 38:29]` |

## 8. How all of it fits together

His whole method in four questions:

1. **Regime:** is the market in balance or trending? → [03](03-volume-profile-and-auction.md)
2. **Bias:** which side has been accepted, long or short today? → [03](03-volume-profile-and-auction.md)
3. **Location:** at which price would the winning side defend itself? → [03](03-volume-profile-and-auction.md), [04](04-liquidity-heatmap.md)
4. **Trigger:** does order flow show that they really do? → [02](02-patterns.md)

In his words: direction, location, and "confirmation of order flow" `[cUTsoU-15Tc 7:52]`.

## Practice

Do this before learning any setup (**mine**):

1. Open a free footprint chart of BTCUSDT, see [09](09-data.md#free-today).
2. For 20 candles, write down volume, delta and whether the candle closed up or down.
3. Mark each one: rewarded (delta and close agree) or absorbed (they disagree).
4. Look at what price did in the next five candles. Keep the list, it is your first test.

# 04 Liquidity heatmap

Main source: `[FawPrRUGNpk]`, his complete guide with 20 minutes of live market.

## Two meanings of "liquidity"

| | Drawn liquidity (retail, ICT) | Real liquidity (heatmap) |
|---|---|---|
| Where | Above highs, below lows | Wherever limit orders wait right now |
| Source | A guess from the chart | Data from the exchange |
| His opinion | "Only accurate 60 to 70% of the time" | You see it instead of guessing |

**said** `[FawPrRUGNpk 2:00 to 2:51]`. The 60 to 70% is his estimate, he shows no test.

## How to read the map

The heatmap is the order book with memory. Right edge: the book now. Left: how it looked before `[FawPrRUGNpk 8:18]`.

| Element | On his screen | Meaning |
|---|---|---|
| Bright horizontal band | Red above price | Many sell limit orders |
| Bright horizontal band | White or grey below price | Many buy limit orders |
| White line pair | Follows price | Best bid and best ask |
| Bubble | White | Aggressive buyers |
| Bubble | Red | Aggressive sellers |
| Size of the bubble | - | Contracts |
| Histogram at the right edge | - | Size of the book now, per price |

Colours are **shown**, the logic is **said** `[FawPrRUGNpk 2:51 to 3:22]`.

**Resting liquidity** has been there for a long time. **Fresh liquidity** has just been added. Fresh orders placed right
behind a move are the most useful information on the map, because they show that someone supports it `[FawPrRUGNpk 13:07, 19:06]`.

A level is an **area**, not one price. Price can turn some ticks before it `[FawPrRUGNpk 33:18]`.

## Book patterns

### Bid reload (and ask reload)

![Bid reload](images/book-bid-reload.jpg)
*110 contracts suddenly appear at 98. `[FawPrRUGNpk 9:37]`*

A large new order appears on one side during a quiet phase. Others try to get in front of it, so price often moves away
from it toward the next level. It supports an idea you already have.
**Danger: spoofing.** Someone shows a large order without wanting to be filled and removes it. It is illegal and still
happens **said** `[FawPrRUGNpk 8:49 to 9:53]`.

### Iceberg

![Iceberg](images/book-iceberg.jpg)
*Only 8 contracts are visible at 99, but they are refilled again and again. `[FawPrRUGNpk 10:21]`*

A large order that shows only a small part. Each time it is eaten it reloads. You cannot see it on the map, you need a
detector `[FawPrRUGNpk 9:53]`. Big players use it to sell into a rise without showing it. In his example three icebergs lie
on the way up, the third is filled, price falls, and the visible wall above is never reached **said** `[FawPrRUGNpk 21:38 to 23:14]`.

![Icebergs on the real map](images/heat-iceberg-real.jpg)
*The pink markers are detected icebergs. The label `50 (10)` is not explained. `[FawPrRUGNpk 22:27]`*

### Book sweep

![Book sweep](images/book-sweep.jpg)
*One side empties many levels within a moment. `[FawPrRUGNpk 10:55]`*

Often close to the high or low of the day, of the session or of a range. If you are already in, you risk a few ticks for a
large move **said** `[FawPrRUGNpk 10:25]`.

### Book flip

![Book flip](images/book-flip.jpg)
*The bid at 98 is eaten, then 100 sell orders appear at the same price. `[FawPrRUGNpk 11:20]`*

A support level breaks and is **refilled from the other side**. "Closing the door." Good place to trail the stop behind,
or to add **said** `[FawPrRUGNpk 10:57]`.

## Patterns on the real map

He says for all of them: **start with a bias**. The map improves the entry, it does not give the direction `[FawPrRUGNpk 13:07]`.

### Protection wall and buyers reload

![Buyers reload](images/heat-buyers-reload.jpg)
*Left: three tests of the wall, all absorbed. Right: buyers get aggressive and put new orders behind them. `[FawPrRUGNpk 13:26]`*

Two different trades on one picture:
- **Reversal at the wall.** Price hits resting bids, sellers are absorbed several times, long in the main direction.
- **Reload.** Wait until buyers are aggressive *and* fresh bids appear behind them. Enter on the breakout, stop below the reload.

Targets: first the nearest large wall, then the next ones **said** `[FawPrRUGNpk 11:29 to 13:38]`.

### Sellers reload

![Sellers reload](images/heat-sellers-reload.jpg)
*Aggression plus fresh asks at the same time. The level is respected again and again until price breaks down. `[FawPrRUGNpk 14:18]`*

The mirror case. Check the distance to the next wall first. Here it was close, so the reward was small
**said** `[FawPrRUGNpk 13:38 to 14:45]`.

### Reload plus absorption

![Reload plus absorption](images/heat-reload-plus-absorption.jpg)
*Fresh bids and absorbed sellers at the low. `[FawPrRUGNpk 16:28]`*

Both signals at one place, in the direction of the bias. The map also gives a logical stop: behind the wall instead of
"somewhere below the low" **said** `[FawPrRUGNpk 14:45 to 15:47]`.

### Aggressive breakout with protection

![Aggressive breakout](images/heat-aggressive-breakout.jpg)
*A large buy bubble eats the wall. At the same time fresh bids appear below. `[FawPrRUGNpk 17:20]`*

A big bubble at a wall could also be absorption. The fresh orders behind it are the difference. This is one of his favourites.
Entry on the retest, stop below the reload, target the next wall, 1:2 to 1:3 **said** `[FawPrRUGNpk 16:20 to 17:31]`.

### Cluster wall and clean absorption

![Cluster wall](images/heat-cluster-wall.jpg)
*Two walls at 27,625 and 27,630. The second attempt does not even reach the first high. `[FawPrRUGNpk 18:12]`*

Two or more walls close together, first attempt absorbed, second attempt weaker: failed auction. Target is the wall on the
other side **said** `[FawPrRUGNpk 17:31 to 18:35]`.

### The grill

![The grill](images/heat-grill.jpg)
*Many walls above. Buyers eat one after the other and put fresh bids behind every push. `[FawPrRUGNpk 19:21]`*

The name comes from Enrico Stucchi. Usually at the open. It continues as long as **aggression plus fresh protection** keep
coming. Take partial profit at each wall. The move ends when it is exhausted at a cluster **said** `[FawPrRUGNpk 15:47, 18:35]`.

### Break and protect, flip of the auction

![Break and protect](images/heat-break-and-protect.jpg)
*A support wall breaks. Fresh asks appear above. The pullback fails there. `[FawPrRUGNpk 21:03]`*

After the break the fresh orders must cover the pullback. Price can spike into them, fill them and fall. When price reaches
the next wall, move the stop to break even, because a reversal can start there **said** `[FawPrRUGNpk 20:01 to 21:06]`.

## What a missing reload tells you

If price breaks a level and **no** fresh orders follow, the move hangs only on aggressive orders. Expect a pullback
**said** `[FawPrRUGNpk 31:48, 32:21]`.

## Heatmap plus the rest

![Heatmap next to the Effort chart](images/heat-with-effort.jpg)
*Left the heatmap, right a 40 range chart with Effort zones. `[FawPrRUGNpk 42:03]`*

- **CVD:** in the live session it turns down while his bias is long. He does not buy: going long while sellers
  dominate is "a suicide" `[FawPrRUGNpk 39:15]`.
- **CVD flat while price rises:** no aggressive buying yet. If buyers join now, the move can become fast `[FawPrRUGNpk 40:24]`.
- **VWAP with deviation bands:** above the first band buyers are in control, VWAP is the fair price of the day `[FawPrRUGNpk 33:28]`.
- **Volume bars** below the map for effort against result `[FawPrRUGNpk 34:01]`.
- **Volatility gauge** (High, Mid, Low): shows the volatility regime **said** `[FawPrRUGNpk 25:33]`, calculated from how
  liquidity is clustered (**docs**).
- **An Effort zone at the same price as a reload** gives him the confidence to go for the next wall `[FawPrRUGNpk 42:33]`.

## Settings he recommends

![Heatmap settings](images/ui-heatmap-settings.jpg)
*Liquidity contrast, top contrast, bubble size, bubble grouping. `[FawPrRUGNpk 28:03]`*

- Contrast high, around 80%, so that only the important levels stay visible `[FawPrRUGNpk 27:27, 28:01]`
- Bubble grouping at 70 to 75% for absorption and reversal trades `[FawPrRUGNpk 27:27]`
- Medium bubble size if you watch it for hours `[FawPrRUGNpk 28:01]`

## Limits

- Limit orders can be cancelled at any moment. The map shows intentions, the bubbles show facts (**mine**).
- Icebergs are invisible without a detector.
- In crypto every exchange has its own book. A wall on one exchange says nothing about the others (**mine**).

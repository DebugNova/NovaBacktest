# 10 Indicator formulas

How each tool should look: [one page per tool](README.md#one-page-per-tool). The reference drawings there are calculated with this code.

Exact definitions for building the software. The Python code was run and tested on 2026-12-30, the test values are at the
[end](#test-values). It is written to be easy to read, not to be fast.
The app is written in JavaScript: translate it and check it with the same test values.

**Where the rules come from.** The meaning of each tool is from the videos or the DeepCharts help. The exact arithmetic is
the usual standard or **mine**. Every number marked "to test" is a starting value that nobody has proven.

**Two conventions for everything:**
- Prices are whole numbers of **ticks**, never decimals. NQ and ES have a tick of 0.25, so 25,652.75 is tick 102,611. This
  avoids rounding errors.
- Indicators may only use data up to the current moment. A level that is drawn with later knowledge makes every backtest wrong.

## Basics

On Windows, Python needs the package `tzdata`, otherwise `America/New_York` is not found.

```python
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import datetime, time, timezone
from math import sqrt
from statistics import median
from zoneinfo import ZoneInfo

NY = ZoneInfo("America/New_York")


@dataclass
class Trade:
    t: int          # time in milliseconds, UTC
    price: int      # price in ticks
    size: float
    side: int       # +1 aggressive buyer, -1 aggressive seller


def binance_side(buyer_is_maker: bool) -> int:
    """The buyer was waiting, so the seller attacked."""
    return -1 if buyer_is_maker else 1


@dataclass
class Bar:
    t0: int
    t1: int
    open: int
    high: int
    low: int
    close: int
    bid: dict = field(default_factory=lambda: defaultdict(float))   # aggressive sells per price
    ask: dict = field(default_factory=lambda: defaultdict(float))   # aggressive buys per price

    def add(self, tr: Trade):
        self.t1, self.close = tr.t, tr.price
        self.high, self.low = max(self.high, tr.price), min(self.low, tr.price)
        (self.ask if tr.side > 0 else self.bid)[tr.price] += tr.size

    @property
    def volume(self): return sum(self.bid.values()) + sum(self.ask.values())

    @property
    def delta(self): return sum(self.ask.values()) - sum(self.bid.values())

    @property
    def delta_pct(self): return 100 * self.delta / self.volume if self.volume else 0.0


def new_bar(tr: Trade) -> Bar:
    b = Bar(tr.t, tr.t, tr.price, tr.price, tr.price, tr.price)
    b.add(tr)
    return b
```

`Bar` **is** the footprint: `bid` and `ask` hold the two columns.

| Value | Formula | Source |
|---|---|---|
| Delta | aggressive buys - aggressive sells | **said** `[Pz8f0wWW12M 14:03]` |
| Delta % | 100 × delta / volume | **docs** |
| CVD | sum of the deltas since the start of the day | **said**, period **shown** `[FawPrRUGNpk 39:08]` |
| ΔNT | number of aggressive buys - number of aggressive sells | **shown** `[o-w5Gxss6T0 2:20]` |

## Candles

```python
def time_bars(trades, minutes):
    out, step = [], minutes * 60_000
    for tr in trades:
        if out and out[-1].t0 // step == tr.t // step:
            out[-1].add(tr)
        else:
            out.append(new_bar(tr))
    return out


def range_bars(trades, ticks):
    """A new candle starts when the current one would become larger than `ticks`."""
    out = []
    for tr in trades:
        b = out[-1] if out else None
        if b and max(b.high, tr.price) - min(b.low, tr.price) <= ticks:
            b.add(tr)
        else:
            out.append(new_bar(tr))
    return out
```

40 range on NQ = 40 ticks = 10 points. If price jumps over a gap, this version leaves the gap empty. Other platforms fill it with
extra candles, so candle counts can differ.

## Volume profile

```python
def profile(trades):
    vol, dlt = defaultdict(float), defaultdict(float)
    for tr in trades:
        vol[tr.price] += tr.size
        dlt[tr.price] += tr.size * tr.side
    return dict(vol), dict(dlt)


def group(rows, ticks):
    """Join `ticks` neighbouring prices into one row. NQ footprint: 4."""
    out = defaultdict(float)
    for p, v in rows.items():
        out[p // ticks * ticks] += v
    return dict(out)


def value_area(vol, share=0.70):
    """Returns (VAL, POC, VAH). Starts at the POC and always adds the larger neighbour."""
    poc = max(vol, key=lambda p: (vol[p], -p))
    prices = sorted(vol)
    lo = hi = prices.index(poc)
    total, inside = sum(vol.values()), vol[poc]
    while inside < share * total:
        below = vol[prices[lo - 1]] if lo > 0 else -1
        above = vol[prices[hi + 1]] if hi < len(prices) - 1 else -1
        if above >= below:
            hi += 1
            inside += above
        else:
            lo -= 1
            inside += below
    return prices[lo], poc, prices[hi]
```

Many platforms add two rows at a time, so VAH and VAL can differ by a few ticks from other software. That is normal.
**Merging days** means: put the trades of both days into one `profile` call.

### Low volume node

His rule: the lowest volume **inside** the value area `[o-w5Gxss6T0 4:09]`. The edges of a value area are also low, so the
code demands a real hill on both sides.

```python
def low_volume_node(vol, share=0.70, max_ratio=0.35):
    """The price in the value area that is lowest compared with the hills on both sides, or None."""
    val, _, vah = value_area(vol, share)
    prices = [p for p in range(val, vah + 1)]
    v = [vol.get(p, 0.0) for p in prices]
    best = None
    for i in range(1, len(v) - 1):
        hills = min(max(v[:i]), max(v[i + 1:]))
        ratio = v[i] / hills if hills else 1.0
        if best is None or ratio < best[0]:
            best = (ratio, prices[i])
    return best[1] if best and best[0] <= max_ratio else None
```

`max_ratio` 0.35 is to test. Group the profile first on markets with very fine ticks, for example crypto, and then divide the prices
by the group size.

### Delta peak

```python
def delta_peak(dlt, side):
    """Price where buyers (+1) or sellers (-1) were most aggressive in a swing."""
    return max(dlt, key=lambda p: dlt[p] * side)
```

Use it on the swing from its start to its end, see [03](03-volume-profile-and-auction.md#delta-peak-the-exact-price-inside-a-zone).

## VWAP with bands

```python
def vwap(trades):
    """Volume weighted average price and standard deviation, in ticks."""
    v = sum(t.size for t in trades)
    mean = sum(t.price * t.size for t in trades) / v
    var = sum(t.size * (t.price - mean) ** 2 for t in trades) / v
    return mean, sqrt(var)
```

Start again every day, bands at 1, 2 and 3 deviations (**docs**).

## Big trades

One large order is reported as several small trades, because it meets many waiting orders. DeepCharts has an input type
"Aggregate Trades" for this but does not publish how it joins them (**docs**). So this is **mine**:

```python
def merge_trades(trades, gap_ms=50):
    """Join trades of the same side that follow each other within gap_ms."""
    out, last = [], None
    for tr in trades:
        if last and tr.side == last.side and tr.t - last.t <= gap_ms:
            o = out[-1]
            o["size"] += tr.size
            o["value"] += tr.size * tr.price
            o["last"] = tr.price
        else:
            out.append(dict(t=tr.t, side=tr.side, size=tr.size, value=tr.size * tr.price, first=tr.price, last=tr.price))
        last = tr
    for o in out:
        o["price"] = o["value"] / o["size"]
    return out


def percentile(values, q):
    s = sorted(values)
    return s[min(len(s) - 1, int(q * len(s)))]


def bubble_result(bubble, bar):
    """Was the big trade rewarded? Call it only after the candle has closed."""
    beyond = (bar.close - bubble["price"]) * bubble["side"]
    body = (bar.close - bar.open) * bubble["side"]
    if beyond > 0 and body > 0:
        return "rewarded"
    if beyond < 0:
        return "absorbed"
    return "open"
```

| Market | Filter |
|---|---|
| NQ | 60 on 1 minute, 80 on 5 minutes (**docs**) |
| ES | 150 and 170 (**docs**) |
| Crypto, others | A percentile of the last days, start with 0.999 and change it until you see about 1 to 3 bubbles in a busy candle (**mine**, to test) |

`gap_ms` is to test. Calibrate it: compare the bubbles for one NQ session with the DeepCharts free version.

## Imbalance

A price where one side is much larger than the other `[Pz8f0wWW12M 15:51]`. The market standard compares **diagonally**,
because a buyer at one price competes with a seller one tick lower. He does not say which way he uses.

```python
def imbalances(bar, ratio=3.0, min_size=10):
    """Returns {price: +1 buy or -1 sell imbalance}."""
    out = {}
    for p in range(bar.low, bar.high + 1):
        buy, sell_below = bar.ask.get(p, 0), bar.bid.get(p - 1, 0)
        sell, buy_above = bar.bid.get(p, 0), bar.ask.get(p + 1, 0)
        if buy >= min_size and buy >= ratio * sell_below:
            out[p] = 1
        elif sell >= min_size and sell >= ratio * buy_above:
            out[p] = -1
    return out


def stacked(imb, count=3):
    """Zones with at least `count` imbalances of one side at neighbouring prices: (low, high, side)."""
    zones, run = [], []
    for p in sorted(imb) + [None]:
        if run and (p is None or p != run[-1] + 1 or imb[p] != imb[run[0]]):
            if len(run) >= count:
                zones.append((run[0], run[-1], imb[run[0]]))
            run = []
        if p is not None:
            run.append(p)
    return zones
```

`ratio`, `min_size` and `count` are common starting values, to test.

## IVB

**Known:** the range is the high and low of the first 30 minutes from 9:30 New York. After a break the tool draws two targets,
"Protection" and "Ext. Avg" **said** `[cUTsoU-15Tc 8:22 to 8:54, 16:25]`. The help adds a third, "Ext Std-1", and says that the
levels come from "statistical probability calculations" (**docs**). The formula is not published.

**Measured from his screen (mine).** I read the prices of the lines by their pixel position:

| Day | Range high | Range low | Range | Protection | Distance / range | Ext. Avg | Distance / range |
|---|---|---|---|---|---|---|---|
| 26 Jan 2026 | 25,853.6 | 25,704.2 | 149.4 | 25,947.74 | **0.630** | not visible | - |
| 27 Jan 2026 | 26,058.3 | 25,917.5 | 140.8 | 26,146.85 | **0.629** | 26,282.0 | **1.589** |

![Levels on 27 January](images/ivb-levels-27-jan.jpg)
![Protection and Ext. Avg](images/ivb-levels-ext-avg.jpg)

So a good first version is `Protection = high + 0.63 × range` and `Ext. Avg = high + 1.59 × range`. With 0.63 the code below
gives 25,947.72 and 26,147.00, his lines are at 25,947.74 and 26,146.85.

**How far you can trust this:** only two days in a row, both breaks **up**. The factor could change
slowly with new statistics, and it can be different for breaks down. Do not treat it as his formula. The better way is to
calculate your own factor from history: for every past day, how far did price run after the break, divided by the range?
Take the distance that was reached on 65 to 70% of the days, because that is what he says Protection means
`[cUTsoU-15Tc 8:54]`.

```python
def ivb(trades, day, minutes=30, k_protection=0.63, k_ext=1.59):
    """`day` is a date. Returns None until the opening range is complete."""
    start = int(datetime.combine(day, time(9, 30), NY).timestamp() * 1000)
    end = start + minutes * 60_000
    rng = [t for t in trades if start <= t.t < end]
    if not rng or trades[-1].t < end:
        return None
    hi, lo = max(t.price for t in rng), min(t.price for t in rng)
    vol, _ = profile(rng)
    val, poc, vah = value_area(vol)
    size = hi - lo
    return dict(high=hi, low=lo, mid=(hi + lo) / 2, val=val, poc=poc, vah=vah,
                long_targets=(hi + k_protection * size, hi + k_ext * size),
                short_targets=(lo - k_protection * size, lo - k_ext * size),
                long_zone=(poc, vah), short_zone=(val, poc))


def ivb_break(bars, level):
    """First candle after the range that closes outside: (+1 or -1, bar) or None."""
    for b in bars:
        if b.close > level["high"]:
            return 1, b
        if b.close < level["low"]:
            return -1, b
    return None
```

Give `ivb_break` only candles that start at 10:00 or later and are **closed**.

**First check of your version:** count how often NQ closes above the range high after an upside break. His slide says 63.5% in
1,095 sessions `[StaphlRH8NQ 8:54]`. If you are far away from that, something in your data or your session times is wrong.

## Acceptance and daily bias

He judges this by eye. A version for code (**mine**, to test):

```python
def compare_days(prev, cur, last_price, same=0.7):
    """prev and cur are (VAL, POC, VAH) of two cash sessions, last_price is the close of the current one."""
    pl, pp, ph = prev
    cl, cp, ch = cur
    overlap = max(0, min(ph, ch) - max(pl, cl)) / max(1, min(ph - pl, ch - cl))
    if overlap >= same:
        return "same, merge"
    if cp > pp and ch > ph and last_price >= cl:
        return "long"
    if cp < pp and cl < pl and last_price <= ch:
        return "short"
    return "undecided"


def shape(vol):
    """P: most volume in the upper half, b: in the lower half, D: in the middle."""
    lo, hi = min(vol), max(vol)
    if hi == lo:
        return "D"
    where = (value_area(vol)[1] - lo) / (hi - lo)
    return "P" if where >= 0.6 else "b" if where <= 0.4 else "D"
```

He uses the word P shape `[Pz8f0wWW12M 26:20]` and looks at whether the POC is above 50% `[Pz8f0wWW12M 30:06]`. The name "b" for
the opposite is the usual term, he only says "down profile".

**Failed auction:** the session traded above the previous VAH by at least a few ticks, and a later 5 minute candle closed below it
again. For a failure at the bottom use the VAL.

## Pattern detectors

All thresholds are **mine** and to test. `n` is the number of earlier candles used for "normal", start with 20.

| Pattern | Rule for code (long case) |
|---|---|
| **Absorption in a candle** | Sells in the lowest third ≥ 2 × the usual value of the last n candles, and the close is in the upper half |
| **Absorption at a level** | At least 2 big sells within the zone during 15 minutes, and no candle has closed below the zone |
| **Initiative** | Volume ≥ 1.5 × normal, delta % ≥ 15, close in the top quarter, at least 3 stacked buy imbalances |
| **Exhaustion (of buyers)** | 3 candles in a row close higher with less volume each time, and a sell imbalance appears in the top 3 prices |
| **CVD absorption** | Price within a few ticks of the last swing low, CVD clearly below its value at that low, next candle closes up |
| **Hidden selling** | Price range of the last 60 minutes is small, CVD falls the whole time |

```python
def seller_absorption(bars, n=20, factor=2.0):
    """True if the last closed candle shows absorbed sellers at its low."""
    def low_sells(b):
        edge = b.low + (b.high - b.low) / 3
        return sum(v for p, v in b.bid.items() if p <= edge)
    cur, past = bars[-1], bars[-n - 1:-1]
    if len(past) < n or cur.high == cur.low:
        return False
    usual = median(low_sells(b) for b in past)
    return low_sells(cur) >= factor * usual > 0 and cur.close >= (cur.high + cur.low) / 2
```

Buyer absorption is the mirror image: buys in the upper third, close in the lower half.

## Order book

```python
class Book:
    """Order book from a snapshot plus changes. A new size replaces the old one, size 0 deletes the price."""
    def __init__(self, bids, asks):
        self.bids, self.asks = dict(bids), dict(asks)

    def update(self, side, price, size):
        rows = self.bids if side == "bid" else self.asks
        if size == 0:
            rows.pop(price, None)
        else:
            rows[price] = size

    def best(self): return max(self.bids), min(self.asks)

    def pressure(self, ticks):
        """Waiting size within `ticks` of the best price: (below, above). Price moves easier to the smaller side."""
        bb, ba = self.best()
        return (sum(s for p, s in self.bids.items() if p > bb - ticks),
                sum(s for p, s in self.asks.items() if p < ba + ticks))

    def walls(self, factor=5.0):
        out = []
        for name, rows in (("bid", self.bids), ("ask", self.asks)):
            normal = median(rows.values())
            out += [(name, p, s) for p, s in rows.items() if s >= factor * normal]
        return out


def market_order(book, side, size):
    """Fills a market order and returns [(price, size)]. Useful for replay and paper trading."""
    fills = []
    while size > 0:
        rows = book.asks if side > 0 else book.bids
        if not rows:
            break
        p = min(rows) if side > 0 else max(rows)
        q = min(size, rows[p])
        fills.append((p, q))
        size -= q
        book.update("ask" if side > 0 else "bid", p, rows[p] - q)
    return fills
```

| Signal | Rule for code (**mine**, to test) |
|---|---|
| **Heatmap picture** | Save the sizes per price every 250 ms or slower. Colour = size compared with the 99th percentile on the screen |
| **Wall** | Size ≥ 5 × the median of the visible levels, for at least 30 seconds |
| **Fresh reload** | Within 5 seconds after a big buy, bids of at least wall size appear below the price, and they stay for 3 seconds or longer |
| **Possible spoof** | A wall that disappears without trades when price comes close |
| **Iceberg guess with level 2** | At one price more is traded than was ever visible there, at least 3 times as much, and price does not pass |
| **Flip** | A bid wall is traded through and within 5 seconds an ask wall stands at the same price |

## Effort zones, substitute

The real "Deep-M Effort (NQ)" is secret. What is known: made for NQ on 40 range candles, compares volume with price movement,
draws green zones where the way up is easier and purple zones where the way down is easier, does not only mark momentum candles, and
has a moving average **said** `[Khgj5q1-ln8 0:50 to 5:31, 11:07]`, **docs**. The best clue is in the newest video: it "takes the
point of control of the buyers when they are in the same direction" **said** `[VHhvg96W6lc 24:24]`.

A substitute to test (**mine**, not his model):

1. 40 range candles. Every candle has the same height, so the **result** is constant and only the effort differs.
2. `ease = height in ticks / volume`. Compare it with the median of the last 50 candles.
3. A buy zone starts when 2 or 3 candles in a row go up, their POCs rise, each has positive delta, and their `ease` is above the
   median.
4. The zone goes from the lowest to the highest of these POCs. Second version to compare: from the delta peak of these candles to the
   low of the first one.
5. It ends after the first return, or when a candle closes beyond it.

Compare the result with the pictures in [F07](05-setups.md#f07-effort-zone-retest). If the zones look very different, change the
rules or drop the idea.

## Test values

Your software must give exactly these results.

| Test | Input | Expected |
|---|---|---|
| Matching, from his drawing | Asks 101: 33, 102: 42, 103: 56. Bid 99: 41. Buy 25, sell 25, buy 75 | Last order fills 8 at 101, 42 at 102, 25 at 103. Left: 31 at 103, 16 at 99 |
| Delta % | Volume 2,832, delta -599 `[o-w5Gxss6T0 2:35]` | -21.2% |
| Value area | His profile from top to bottom: 12, 28, 51, 68, 90, 88, 63, 46, 33, 20 `[Pz8f0wWW12M 19:28]`, share 68% | POC = row with 90, VAH = row with 51, VAL = row with 63 |
| Pressure | Below 122, above 273 `[FawPrRUGNpk 7:11]` | Easier way: down |
| Maker flag | Binance `m = true` | Seller was aggressive, delta negative |
| Position | 10 NQ, stop 15.75 points away `[8CWKfoSJu3c 1:40]` | Risk $3,150, because one point of NQ is worth $20 |

In his drawing the value area lines are at 68 and 63. These four rows contain only 62% of the volume, so the drawing is a
sketch and the calculation above is correct.

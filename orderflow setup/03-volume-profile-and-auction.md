# 03 Volume profile and auction market theory

This is how he decides the **direction** of the day and the **places** to trade. He says this should be the starting point
of the bias, before any order flow tool `[Pz8f0wWW12M 28:29]`, and that he would learn it first if he started again
`[VHhvg96W6lc 1:05, 24:57]`.

## The volume profile

A normal volume bar shows how much traded **in a time**. The volume profile shows how much traded **at a price**.

![Value area](images/profile-value-area.jpg)
*POC, value area high and value area low. `[Pz8f0wWW12M 20:51]`*

| Term | Meaning | Source |
|---|---|---|
| **POC**, point of control | The price with the most volume | `[Pz8f0wWW12M 20:45]` |
| **Value area** | The prices around the POC that hold about 68% of the volume. Fair price, both sides are happy to trade | `[Pz8f0wWW12M 20:13]` |
| **VAH / VAL** | Top and bottom of the value area | `[Pz8f0wWW12M 20:13]` |
| **LVN**, low volume node | A price inside the profile with very little volume | `[Pz8f0wWW12M 22:00]` |
| **HVN**, high volume node | A price area with a lot of volume | `[06R-ebyOhDI 4:29]` |
| **Volume ledge** | Where volume drops from very high to very low within a few prices | `[06R-ebyOhDI 4:29]` |

He says 68% in one video and 70% in another `[o-w5Gxss6T0 4:09]`. The platform's default is 70% (**docs**). Make it a setting.

### Low volume node (LVN)

![Low volume node](images/profile-low-volume-node.jpg)
*Three LVNs. Poor fills, no price acceptance. `[Pz8f0wWW12M 22:55]`*

Price jumped through these levels. Big players could not fill their orders there. After a breakout price often comes back
to such a level, "rebalances", and then continues in the direction of the breakout **said** `[Pz8f0wWW12M 22:35 to 24:12]`.

**His replacement for the fair value gap:** the three candle gap that price action traders draw is "typically wrong". Put a
fixed profile over the move, hide the candles, and look for the lowest volume inside the value area. In his example the
wide gap becomes one small level at 24,317 to 24,318, and he says price rejects there "thousands of times"
**said** `[o-w5Gxss6T0 3:22 to 5:20]`. No statistics are given.

![LVN instead of a gap](images/lvn-instead-of-fvg.jpg)
*The yellow row is the lowest volume inside the value area. Green and purple bars on the left are the delta. `[o-w5Gxss6T0 4:39]`*

### Which profile to use

| Type | Covers | He uses it for |
|---|---|---|
| Daily, cash session only | 9:30 to 16:00 New York | Bias from day to day |
| Merged | Several days at the same height, joined | A cleaner value area low or high |
| Composite | Weeks or months | The big range, walls |
| Fixed range (point A to B) | One swing you select | Entry zones |
| Candle framing | A profile for every single candle | Intraday bias and entries |

He uses **only the cash session** for US indices, because most of the volume trades there. From his tests, the London session adds
little for them **said** `[Pz8f0wWW12M 29:01]`.

## Balance and imbalance

![From balance to imbalance](images/amt-balance-to-imbalance.jpg)
*Balance at the bottom, transition candle in the middle, the next balance at the top. `[VHhvg96W6lc 9:44]`*

| Phase | What you see | What to do | Reward to expect |
|---|---|---|---|
| **Balance** (range, compression) | Price travels between two walls. Both sides defend | Wait at a wall for trapped traders, trade to the other wall | 1:1.5 to 1:2 |
| **Transition** | A strong candle with big orders leaves the range and value is accepted outside | Trade in the direction of the break | Starts to grow |
| **Imbalance** (trend) | Empty space up to the next old value area | Hold, add, trail | Large. The next value area is the target |
| **New balance** | Rotation starts again | Take profit, or trail tightly and watch for the next break | - |

**said** `[VHhvg96W6lc 2:49 to 13:00]`

- A range is not dead time. It builds "the fuel necessary for a directional positioning" `[VHhvg96W6lc 3:22]`.
- The change to a trend usually had a reason from the news: politics, war, central bank, earnings `[VHhvg96W6lc 3:56]`.
- Trend trading inside a balance gives many small losses. His worst day was exactly this `[jasv3L-d8ZE 1:05 to 2:09]`.
- The same logic works on every scale: composite, week, day, single candle `[VHhvg96W6lc 5:09]`.

**Acceptance** means price trades *and builds volume* outside. A wick outside is a test, not acceptance. He judges it by
eye: the value area and the POC of the new profile lie outside the old one. Codeable suggestions are in
[10](10-indicator-formulas.md#acceptance-and-daily-bias).

## Profile framing: the bias of the day

He goes through the daily profiles from left to right and asks one question: **where was value accepted, compared with
yesterday?**

![Profile framing on Nasdaq](images/profile-framing-real.jpg)
*Two months of Nasdaq. Green boxes: support below the value area. Red: resistance. Orange: warning. Blue: undecided. `[Pz8f0wWW12M 36:45]`*

| What yesterday's profile shows | Bias | Source |
|---|---|---|
| Value area and POC higher | Long | **said** `[Pz8f0wWW12M 31:10]` |
| **P shape**: most volume in the upper half, thin tail below | Long, strong. Expect follow through the next day | **said** `[Pz8f0wWW12M 26:20, 30:06]` |
| Value area and POC lower | Short | **said** `[Pz8f0wWW12M 27:56, 33:30]` |
| Same height as the day before | No change. **Merge** the profiles | **said** `[Pz8f0wWW12M 31:10]` |
| POC falls although the high was not accepted | Warning of a turn (orange) | **said** `[Pz8f0wWW12M 32:57]` |
| First balanced day after a trend | Undecided (blue) | **said** `[Pz8f0wWW12M 34:33]` |
| Break above the old value, then back inside | Failed auction. Expect the other side | **said** `[Pz8f0wWW12M 27:21]` |
| New low with a long thin tail, close back above the old value | Failed to go lower. Turn to long | **said** `[VHhvg96W6lc 17:11]` |

![Market structure with profiles](images/profile-market-structure.jpg)
*Breakout down, return to the low volume node, value moves lower, then the shift up. `[Pz8f0wWW12M 25:45]`*

**How the bias becomes a location:**

- **Long bias:** mark the zone under the **value area low**, the thin rejected part. That is where buyers should defend
  `[Pz8f0wWW12M 30:06]`.
- **Short bias:** mark the zone above the **value area high** `[Pz8f0wWW12M 24:45]`.
- Best if an LVN lies in the same place `[Pz8f0wWW12M 24:45]`.
- In a market that moves lower, the pullback up to the value area high is what he calls the real **premium**
  `[Pz8f0wWW12M 27:56]`. This is not the same as the ICT meaning.

He shows losing cases too: after a shift the first trade in the old direction is a stop loss `[Pz8f0wWW12M 35:40, 36:13]`.

![Day by day](images/amt-day-by-day.jpg)
*Two failed attempts lower, then value is accepted above both days. From here only longs. `[VHhvg96W6lc 17:40]`*

## Delta peak: the exact price inside a zone

![Delta peak](images/delta-peak.jpg)
*Fixed profile over the move that broke out. Right side volume, left side delta. `[VHhvg96W6lc 22:45]`*

1. Find the swing that **broke** the last wall, from its start (A) to its end (B).
2. Put a fixed profile with volume and delta over it, then hide the candles.
3. Mark the price where the winning side was most aggressive, the **delta peak**, and the value area low (for longs).
4. Two levels close to each other are your "margin of error". Together they are the zone.

**said** `[VHhvg96W6lc 18:52 to 20:00, 21:36 to 22:52]`. When you zoom in, the platform groups prices finer, so the peak can
move a little `[VHhvg96W6lc 19:25]`. In your software, write the price grouping next to the level (**mine**).

## Candle framing

![Candle framing](images/candle-framing.jpg)
*Every candle has its own profile, POC and value area lines. Above it: delta %, delta and volume. `[VHhvg96W6lc 21:39]`*

A template he made for intraday work, on an **80 range** Nasdaq chart (each candle covers 80 ticks = 20 points)
`[VHhvg96W6lc 21:04]`. It reads single candles the way profile framing reads days:

- POC lower than the one before and the candle closes down: sellers still in control
- Buyers try, but the POC stays lower: sellers still in control
- **Change of flow:** the POC moves up *and* the candle is accepted above the last value area high. Now buyers are in control

**said** `[VHhvg96W6lc 22:52 to 23:54]`. The setup built on it is [F08](05-setups.md#f08-candle-framing-change-of-flow).

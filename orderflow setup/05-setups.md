# 05 Setups

Status of all setups: **draft**. Built from what he says and shows. Not backtested by us, and some numbers are missing. The
marks (**said**, **shown**, **mine**) are explained in the [README](README.md#how-to-read-the-evidence-marks).

**Every setup has its own page** with long and short diagrams, a look-alike that is not valid, the real trade picture by picture and the
logic for the app. The links are in the last column.

"F" stands for Fabervaale, so these numbers never clash with ICT setups.

| ID | Setup | Type | Market phase | Needs | Pictures |
|---|---|---|---|---|---|
| [F01](#f01-ivb-model-1-break-and-retest-with-profile) | IVB model 1 | Break and retest | Start of a trend | Trades | [F01 page](setups/F01-ivb-model-1.md) |
| [F02](#f02-ivb-model-2-with-order-flow-trigger) | IVB model 2 | Break and retest plus trigger | Start of a trend | Trades | [F02 page](setups/F02-ivb-model-2.md) |
| [F03](#f03-failed-auction-back-into-value) | Failed auction | Reversal | Balance | Trades | [F03 page](setups/F03-failed-auction.md) |
| [F04](#f04-value-area-retest-in-the-direction-of-the-bias) | Value area retest | Continuation | Trend over days | Trades | [F04 page](setups/F04-value-area-retest.md) |
| [F05](#f05-delta-zone-of-the-last-swing) | Delta zone | Continuation | Intraday trend | Trades | [F05 page](setups/F05-delta-zone.md) |
| [F06](#f06-momentum-with-big-trades) | Momentum with big trades | Breakout | Trend | Trades | [F06 page](setups/F06-momentum-big-trades.md) |
| [F07](#f07-effort-zone-retest) | Effort zone retest | Continuation | Trend | Secret indicator | [F07 page](setups/F07-effort-zone.md) |
| [F08](#f08-candle-framing-change-of-flow) | Candle framing | Pullback entry | Trend | Trades | [F08 page](setups/F08-candle-framing.md) |
| [F09](#f09-heatmap-break-and-protect) | Break and protect | Break and retest | Any, with a bias | Order book | [F09 page](setups/F09-heatmap-break-and-protect.md) |

## Rules for every setup

| Rule | Text | Evidence |
|---|---|---|
| F-G1 | Set the bias before the session. Skip setups against it, even good looking ones | **said** `[Khgj5q1-ln8 7:08, 8:48]` |
| F-G2 | Market: Nasdaq future (NQ). Session: New York cash session, from 9:30 | **said** `[Pz8f0wWW12M 29:01]` |
| F-G3 | Decide balance or trend first. Trend setups in balance lose money | **said** `[VHhvg96W6lc 4:30]` `[jasv3L-d8ZE 1:39, 11:44]` |
| F-G4 | A zone alone is not a trade. Wait for order flow to confirm it | **said** `[06R-ebyOhDI 4:29]` |
| F-G5 | Skip setups late in the night, outside his session | **said** `[Khgj5q1-ln8 10:25]` |
| F-G6 | Stop goes behind the zone that has to hold | **said** `[06R-ebyOhDI 2:48]` |
| F-G7 | Move the stop to break even when the opposing level breaks | **said** `[Pz8f0wWW12M 39:32]` |
| F-G8 | Same money at risk on every trade | **said** `[0KyIEdvVKMQ 19:41]` |

He trades NQ. Whether a setup works on crypto or currencies is open. Every setup must be tested again on each market (**mine**).

---

## F01 IVB model 1: break and retest with profile

**Summary:** the first 30 minutes of New York set a range. The side that breaks wins the first battle. Buy or sell the
pullback into the fat part of the range's volume profile.

![IVB model 1](images/ivb-model-1.jpg)
*Range A to B, profile next to it, breakout, pullback into the zone between VAH and POC. Red: a close below the value area cancels it. `[cUTsoU-15Tc 6:41]`*

**Why it should work:** the New York open has the most volume of the day, so whoever wins it often controls the session
`[cUTsoU-15Tc 1:04 to 2:50]`.

**When:** NQ, range from 9:30 to 10:00. He also mentions 15 and 60 minutes for faster or slower trading `[cUTsoU-15Tc 2:07]`.

| Rule | Step | Condition (long, short is the mirror) | Evidence |
|---|---|---|---|
| F01-R1 | Range | High and low of 9:30 to 10:00. No trade before it is complete | **said** `[cUTsoU-15Tc 10:43, 16:25]` |
| F01-R2 | Profile | Fixed volume profile over exactly this range. Mark VAH, POC, VAL | **said** `[cUTsoU-15Tc 4:29]` |
| F01-R3 | Direction | A candle closes above the range high | **said** `[cUTsoU-15Tc 5:08, 12:23]`. That it must be a close is **mine** |
| F01-R4 | Entry zone | Price pulls back into the area between VAH and POC | **said** `[cUTsoU-15Tc 5:08]` |
| F01-R5 | Entry | Buy in that zone | **said** `[cUTsoU-15Tc 5:41]` |
| F01-R6 | Cancel, stop | A candle closes below the VAL | **said** `[cUTsoU-15Tc 5:41]` |
| F01-R7 | Target 1 | The "Protection" level. Estimated as range high + 0.63 × range | Level **said** `[cUTsoU-15Tc 8:22]`, formula **mine**, [measured](10-indicator-formulas.md#ivb) |
| F01-R8 | Target 2 | "Ext. Avg", on strong days only | **said** `[cUTsoU-15Tc 8:54, 16:58]` |

**Reward:** about 1:2 to 1:2.5 instead of the 1:1 of the plain breakout **said** `[cUTsoU-15Tc 6:15]`.

**What the numbers say.** This is the only setup with statistics:

| Number | What it really measures | Source |
|---|---|---|
| 63.5% | After an upside break the session **closes above the range high**. 1,095 sessions, 2020 to 2026, 60 to 66% in every year | **shown** `[StaphlRH8NQ 8:54]` |
| 65 to 70% | Price reaches the Protection level | **said** `[cUTsoU-15Tc 8:54]`, no test shown |
| Profit factor 1.25, Sharpe 1.61, max drawdown 6.3%, 8.14% per year | Backtest of the breakout on 5 minute NQ, 2021 to 2026 | **shown** `[StaphlRH8NQ 9:20]` |

![63.5 percent](images/ivb-63-percent.jpg)
![Backtest](images/ivb-equity-line.jpg)

Be careful with the 63.5%. He speaks of a 13.5% advantage at a risk to reward of 1:1 `[StaphlRH8NQ 9:08]`, but the slide
measures only where the session **closes**. It is not the win rate of a trade with a stop. A profit factor of 1.25 is a
modest edge and is quickly eaten by fees and slippage. The slide does not say whether they are included.

**Checklist**
- [ ] 10:00 has passed, range is fixed
- [ ] VAH, POC, VAL of the range are marked
- [ ] A candle closed outside the range
- [ ] The break agrees with my bias
- [ ] Price is back between VAH and POC
- [ ] Stop behind the VAL, target 1 is at least 1.5 times as far away
- [ ] No candle has closed beyond the VAL

---

## F02 IVB model 2 with order flow trigger

**Summary:** the same as F01, but you only enter when order flow shows that the zone holds. Fewer trades, smaller stop.

![IVB model 2](images/ivb-model-2.jpg)
*1 direction, 2 location, 3 confirmation. `[cUTsoU-15Tc 8:19]`*

| Rule | Step | Condition (long) | Evidence |
|---|---|---|---|
| F02-R1 | Setup | F01-R1 to R4 are true | **said** `[cUTsoU-15Tc 6:49]` |
| F02-R2 | Trigger A | Absorption: aggressive sellers in the zone, no progress | **said** `[cUTsoU-15Tc 7:19]` |
| F02-R3 | Trigger B | Exhaustion of sellers, then aggressive buyers with momentum | **said** `[cUTsoU-15Tc 7:52]` |
| F02-R4 | Entry | A: in the zone. B: when buyers break the small high, with a tight stop | Tight stop **said** `[cUTsoU-15Tc 7:52]`, the small high only **shown** in the drawing |
| F02-R5 | Second chance | Price comes back again and buyers protect the area with aggression. In his example this is at the **range high** | **said** `[cUTsoU-15Tc 19:43]`, place **shown** `[cUTsoU-15Tc 20:06]` |
| F02-R6 | Stop | Below the zone or below the candle that was protected | **said** `[cUTsoU-15Tc 19:43]` |
| F02-R7 | Target | 1:2.5 to 1:3 steadily. On directional days a rest runs to the Protection level | **said** `[cUTsoU-15Tc 14:04, 22:11, 22:42]` |

![Real entry](images/ivb-entry-27-jan.jpg)
*27 Jan 2026: price returns to the range high (dotted line), sellers push without result, long with a 20 tick stop. `[cUTsoU-15Tc 20:06]`*

![Profile of the range](images/ivb-profile-27-jan.jpg)
*The same day without bubbles: profile of the opening range on the left, his entry zone as a box, Protection as the white line at the
top. `[cUTsoU-15Tc 22:30]`*

He warns that going for the maximum target gives a low win rate `[cUTsoU-15Tc 22:42]`.

**Inside the range, before any break,** the opposite trade is possible: fade the top and bottom, because the direction is not
decided `[cUTsoU-15Tc 9:32]`. Use F03 for that.

---

## F03 Failed auction back into value

**Summary:** price breaks out of a range or value area, is not accepted, and falls back inside. Trade to the other side.

![Fake out](images/profile-fake-out.jpg)

**When:** balance days, or at an important old high or low.

| Rule | Step | Condition (short at the top, long is the mirror) | Evidence |
|---|---|---|---|
| F03-R1 | Location | A value area high, range high or session high that matters | **said** `[Pz8f0wWW12M 27:21]` |
| F03-R2 | Attempt | Price trades above it, big buyers appear | **said** `[8CWKfoSJu3c 1:08]` |
| F03-R3 | Failure | The buyers are absorbed ("punch to the wall") | **said** `[8CWKfoSJu3c 1:08]` |
| F03-R4 | Return | Price is back inside | **said** `[Pz8f0wWW12M 24:45, 26:20]` |
| F03-R5 | Confirmation | Sellers become aggressive **and** price follows ("rewarded effort") | **said** `[8CWKfoSJu3c 1:45]` |
| F03-R6 | Entry | On the return to the failed level | **shown** `[8CWKfoSJu3c 1:40]` |
| F03-R7 | Stop | Above the failed high | **shown** `[8CWKfoSJu3c 1:40]` |
| F03-R8 | Target | The other side of the value area | **said** `[Pz8f0wWW12M 24:45, 27:21]` |

![The 20R short](images/trade-20r-short.jpg)
*All labels are his own: failed auction, punch to the wall, rewarded effort, zero doubt. `[8CWKfoSJu3c 5:19]`*

**His example in numbers (shown):** short 10 NQ from 25,652.75, stop 25,668.50, which is $3,150 of risk paid from earlier
profit. Target 25,514.75. He trailed and was stopped in profit at about $23,000. He says himself that this is "not common"
`[8CWKfoSJu3c 3:39]`.

**Do not take it when** price is accepted outside, with volume building there.

---

## F04 Value area retest in the direction of the bias

**Summary:** value has moved lower (or higher) over the last days. Sell the first return to yesterday's value area high, or
buy the return to yesterday's value area low.

![Profile framing](images/profile-framing-real.jpg)

| Rule | Step | Condition (short, long is the mirror) | Evidence |
|---|---|---|---|
| F04-R1 | Bias | Yesterday's value area and POC are lower than the day before | **said** `[Pz8f0wWW12M 27:56]` |
| F04-R2 | Location | The rejected area above yesterday's **value area high** | **said** `[Pz8f0wWW12M 24:45]` |
| F04-R3 | Better | A low volume node at the same price | **said** `[Pz8f0wWW12M 24:45]` |
| F04-R4 | Trigger | Big buyers absorbed in the zone, then sellers with result | **said** `[Pz8f0wWW12M 37:53]` |
| F04-R5 | Stop | Behind the zone | **said** in general `[06R-ebyOhDI 2:48]` |
| F04-R6 | Target | Value area low, then new prices beyond it | **said** `[Pz8f0wWW12M 27:56]` |
| F04-R7 | Risk free | As soon as sellers add and the candle has a strong result. In his example after three minutes | **said** `[Pz8f0wWW12M 38:29]` |

**Bias changes:** one failed trade after a shift is normal `[Pz8f0wWW12M 35:40]`. Look at the new profile, not at your opinion.

---

## F05 Delta zone of the last swing

**Summary:** after a strong move, find the price where the aggression was largest. The first return there is the entry.

![Volume ledge](images/zone-volume-ledge.jpg)
*Profile of the down swing. The zone is where the volume jumps and the sellers were strongest. `[06R-ebyOhDI 4:55]`*

![First example](images/zone-swing-profile.jpg)
*First example, London morning: profile of the swing, zone at its value area high, big sellers at the return. `[06R-ebyOhDI 2:31]`*

| Rule | Step | Condition (short, long is the mirror) | Evidence |
|---|---|---|---|
| F05-R1 | Trend | Price left a value area and was accepted outside | **said** `[06R-ebyOhDI 0:46]` |
| F05-R2 | Swing | Fixed profile with delta over the last down swing | **said** `[06R-ebyOhDI 1:32]` |
| F05-R3 | Zone | The price with the strongest sell delta **and** big sell trades. Alternatively a volume ledge | **said** `[06R-ebyOhDI 1:43, 4:29]` |
| F05-R4 | Better | The value area high of the swing lies there too | **said** `[06R-ebyOhDI 2:17]` |
| F05-R5 | Refine | Take the area from the winning sellers to the absorbed buyers | **said** `[06R-ebyOhDI 5:02 to 5:38]` |
| F05-R6 | Trigger | Price arrives, buyers are absorbed, big sellers appear | **said** `[06R-ebyOhDI 2:17, 5:38]` |
| F05-R7 | Entry | At the zone, or with a limit order after the "lock" candle | **said** `[06R-ebyOhDI 2:48, 6:09]` |
| F05-R8 | Stop | Above the zone | **said** `[06R-ebyOhDI 2:48]` |
| F05-R9 | Target | The last swing low, 1:3 to 1:5 depending on the stop | **said** `[06R-ebyOhDI 3:20]` |
| F05-R10 | Second entry | Allowed if price fails at the big trades again | **said** `[06R-ebyOhDI 3:20]` |

![Battle area](images/zone-battle-area.jpg)
*The upper box is the area of the last battle. Buyers return, are absorbed and price collapses. `[06R-ebyOhDI 6:18]`*

One of his two examples is in the London morning, although he says elsewhere that London is not worth it for US indices. See
[14](14-open-questions.md).

---

## F06 Momentum with big trades

**Summary:** the market was in balance, pressure has built, and a candle with big trades leaves the range. Join, add with
profit, trail behind the big trades.

![Hidden selling](images/cvd-hidden-selling.jpg)

| Rule | Step | Condition (short, long is the mirror) | Evidence |
|---|---|---|---|
| F06-R1 | Balance | A clear range with the POC in the middle | **said** `[0jM5Y31YJak 1:37]` |
| F06-R2 | Pressure | CVD falls while price is flat | **said** `[0jM5Y31YJak 1:37]` |
| F06-R3 | Trigger | First candle outside with big sell trades and a result | **said** `[0jM5Y31YJak 3:16]` |
| F06-R4 | Entry | With this candle | **shown** `[0jM5Y31YJak 4:46]` |
| F06-R5 | Stop | Back inside the range | **shown** `[0jM5Y31YJak 4:46]` |
| F06-R6 | Break even | When the sellers push again | **said** `[0jM5Y31YJak 4:42]` |
| F06-R7 | Add | A new position at each new confirmation, paid with open profit | **said** `[0jM5Y31YJak 4:42, 5:48]` |
| F06-R8 | Exit | Big trades no longer push price, a new range forms | **said** `[0jM5Y31YJak 5:17]` |
| F06-R9 | Failed pullback | If the opposite side tries and gets no result, enter again | **said** `[0jM5Y31YJak 6:19 to 7:31]` |

**First trade in numbers (shown):** short 21,622, stop 21,638.75 (67 ticks), target 21,531.50 (362 ticks), about 1:5.4.

![Best day](images/trade-panel-best-day.jpg)
*Second example, long: the stop is only $980 away while the target is $24,500 away. `[fZlNGWvd2Ko 2:59]`*

**Do not take it when** the market compresses for hours. That was his -$9,577 day: "you try the breakout, you can take 10
stop loss" `[jasv3L-d8ZE 0:00]`.

---

## F07 Effort zone retest

**Summary:** his own indicator marks zones where one side clearly wins. Trade the first return to such a zone, only in the
direction of the bias.

![Effort zones](images/effort-zones.jpg)
*Green zones for longs, purple for shorts, 40 range chart. Labels show the results of each trade. `[Khgj5q1-ln8 9:01]`*

**The formula is secret.** A substitute to test is in [10](10-indicator-formulas.md#effort-zones-substitute).

| Rule | Step | Condition (long, short is the mirror) | Evidence |
|---|---|---|---|
| F07-R1 | Chart | NQ, 40 range | **shown**, **said** `[VHhvg96W6lc 24:24]`, **docs** |
| F07-R2 | Bias | Long from profile framing or from the IVB break. Ignore purple zones | **said** `[Khgj5q1-ln8 7:08, 10:25]` |
| F07-R3 | Zone | A green zone appears | **said** `[Khgj5q1-ln8 7:08]` |
| F07-R4 | Entry | The **first** return to the zone ("virgin area") | **said** `[Khgj5q1-ln8 8:14]` |
| F07-R5 | Stop | Below the zone | **said** `[Khgj5q1-ln8 11:07]` |
| F07-R6 | Target | Half at 50% of the way, the rest as a runner. He counts with 1:3 | **said** `[Khgj5q1-ln8 7:43]` |
| F07-R7 | Exit | An opposite zone appears | **said** `[Khgj5q1-ln8 5:31]` |
| F07-R8 | No trade | Price breaks the opening range on the other side. Then wait for a new direction | **said** `[Khgj5q1-ln8 9:53]` |

**His count for one day:** two winners of 3R, two losers of 1R, several zones never reached. Result +4R
`[Khgj5q1-ln8 8:14 to 8:48]`. On other days there is one trade or none. This is one selected week, not a test.

---

## F08 Candle framing change of flow

**Summary:** price pulls back into a zone from the last strong move. Enter when the profile of a single candle shows that the
other side has taken over.

![Candle framing entry](images/candle-framing-entry.jpg)
*Entry after a candle whose value lies above the previous value area. `[VHhvg96W6lc 24:02]`*

| Rule | Step | Condition (long, short is the mirror) | Evidence |
|---|---|---|---|
| F08-R1 | Chart | NQ, 80 range, a profile on every candle | **said** `[VHhvg96W6lc 21:04]` |
| F08-R2 | Bias | Buyers won the last compression, the daily bias is long | **said** `[VHhvg96W6lc 21:36, 22:52]` |
| F08-R3 | Zone | From delta peak to value area low of the last buy swing | **said** `[VHhvg96W6lc 22:07 to 22:52]` |
| F08-R4 | Wait | Candles in the zone still have a lower POC: sellers in control | **said** `[VHhvg96W6lc 22:52]` |
| F08-R5 | Trigger | A candle whose POC moves up and that is accepted above the last value area high | **said** `[VHhvg96W6lc 23:22]` |
| F08-R6 | Entry | At the close of this candle, or on its test | **said** `[VHhvg96W6lc 23:22, 23:54]` |
| F08-R7 | Stop | Below the low of this candle | **shown** `[VHhvg96W6lc 24:02]` |
| F08-R8 | Target | 1:2 | **said** `[VHhvg96W6lc 23:22]` |

In his second example price came close to the stop first, but the low of the candle held `[VHhvg96W6lc 23:54]`.

---

## F09 Heatmap break and protect

**Summary:** a wall of limit orders breaks, and the winners immediately place new orders behind the move. Enter on the
retest, target the next wall.

![Aggressive breakout](images/heat-aggressive-breakout.jpg)

| Rule | Step | Condition (long, short is the mirror) | Evidence |
|---|---|---|---|
| F09-R1 | Bias | Direction from profile, IVB or VWAP | **said** `[FawPrRUGNpk 13:07, 14:45]` |
| F09-R2 | Level | A clear wall above price | **said** `[FawPrRUGNpk 16:20]` |
| F09-R3 | Break | Large aggressive buying eats the wall | **said** `[FawPrRUGNpk 16:20]` |
| F09-R4 | Protect | Fresh bids appear behind the move at the same time | **said** `[FawPrRUGNpk 16:51]` |
| F09-R5 | Entry | On the retest, or on the break if you are aggressive | **said** `[FawPrRUGNpk 13:07, 17:31]` |
| F09-R6 | Stop | Below the fresh orders | **said** `[FawPrRUGNpk 13:07, 17:31]` |
| F09-R7 | Target | The next wall, then the following ones. 1:2 to 1:3 | **said** `[FawPrRUGNpk 13:07, 17:31]` |
| F09-R8 | Break even | At the first wall | **said** `[FawPrRUGNpk 20:59]` |
| F09-R9 | No trade | The next wall is too close | **said** `[FawPrRUGNpk 14:08]` |
| F09-R10 | No trade | No fresh orders behind the break | **said** `[FawPrRUGNpk 32:21]` |
| F09-R11 | No trade | CVD runs against you | **said** `[FawPrRUGNpk 39:15]` |

The reversal version (absorption at a wall, target the opposite wall) is described in
[04](04-liquidity-heatmap.md#cluster-wall-and-clean-absorption).

---

## Which setup when

| Situation | Setup |
|---|---|
| Before 10:00 | Watch, no IVB trade yet |
| After 10:00, still inside the range | F03 at the edges |
| Range breaks in the direction of the bias | F01, F02, later F07 or F08 |
| Break fails and comes back | F03 |
| Trend day, pullbacks | F05, F08, F09 |
| Hours of compression after a big move | Small size or no trade |

This table is **mine**, made from the rules above.

**To start (mine):** learn F01 and F02 first. They have clear rules, need only trade data, and he shows statistics for them.
Then add F03. Leave F07 until you have tested a substitute.

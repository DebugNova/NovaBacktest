# F02 IVB model 2: with order flow trigger

Rules with sources: [05 Setups, F02](../05-setups.md#f02-ivb-model-2-with-order-flow-trigger). Tools: [IVB](../indicators/11-ivb.md),
[big trades](../indicators/07-big-trades.md), [imbalance lines](../indicators/08-imbalance-lines.md).

## Diagrams

![Long](../images/diagrams/F02-long.png)
![Short](../images/diagrams/F02-short.png)

## Example 1: NQ, 26 January 2026

![Forming](../images/setups/F02-1-range-forming.jpg)
*1. Just after 9:30, the range is still growing `[cUTsoU-15Tc 11:01]`.*

![Test](../images/setups/F02-2-test-of-high.jpg)
*2. Price tests the high, big buyers (69, 100, 134) get no result, price falls back. "Rejected perfectly from the top of the IVB"
`[cUTsoU-15Tc 12:23]`.*

![Break](../images/setups/F02-3-break.jpg)
*3. Buyers absorb the sellers at the low, come back and break out, with a bubble of 325 contracts `[cUTsoU-15Tc 12:43]`.*

![Protection](../images/setups/F02-4-protection-appears.jpg)
*4. The Protection level appears at 25,947.74, far above `[cUTsoU-15Tc 12:48]`.*

![First retest](../images/setups/F02-5-retest-absorbed.jpg)
*5. First retest: many purple bubbles (61, 60, 97, 88, 113) at the broken high, but price does not fall on. **Absorption = trigger**
`[cUTsoU-15Tc 13:00]`.*

![Second retest](../images/setups/F02-6-second-retest.jpg)
*6. Second retest: sellers try again and are absorbed again `[cUTsoU-15Tc 13:17]`.*

![Continuation](../images/setups/F02-7-continuation.jpg)
*7. Now the buyers win `[cUTsoU-15Tc 13:32]`.*

![Later retest](../images/setups/F02-8-later-retest.jpg)
*8. Later another reaction, this time at an old group of buy imbalances `[cUTsoU-15Tc 14:36]`.*

![Next day](../images/setups/F02-9-next-day.jpg)
*9. In the night price returns to the breakout line once more, turns and reaches the target. The line stays important after the session
`[cUTsoU-15Tc 15:19]`.*

| Level on 26 January | Price |
|---|---|
| IVB high, low | 25,853.6 and about 25,704 |
| Protection | 25,947.74 = high + 0.63 × range |

## Example 2: NQ, 27 January 2026, with an exact entry

![Break](../images/setups/F02-b1-second-day-break.jpg)
*1. Break of the high at 26,058 `[cUTsoU-15Tc 17:23]`.*

![Zones](../images/setups/F02-b2-sellers-absorbed.jpg)
*2. He marks the places where sellers were absorbed, one of them directly at the IVB line `[cUTsoU-15Tc 19:09]`.*

![Return](../images/setups/F02-b3-return-to-zone.jpg)
*3. Price falls through the upper zone into the area of the line `[cUTsoU-15Tc 20:01]`.*

![Entry](../images/setups/F02-b4-entry.jpg)
*4. **Entry:** sellers hit the line without result, buyers answer. Long at about 26,061.5, stop 20 ticks lower `[cUTsoU-15Tc 20:06]`.*

![Running](../images/setups/F02-b5-running.jpg)
*5. The drawing changed to a wider stop: 60 ticks, 1:5.67, target the Protection level `[cUTsoU-15Tc 20:23]`.*

| Version | Entry | Stop | Risk | Target | Reward |
|---|---|---|---|---|---|
| Tight | 26,061.5 | 26,056.5 | 20 ticks | same distance | 1:1 |
| Wide | 26,061.5 | 26,046.5 | 60 ticks | 26,146.5 | 1:5.67 |

He presents this as the "high risk to reward trade" and takes the wide version to Protection only as an idea. For regular trading he recommends 1:2.5 to
1:3 `[cUTsoU-15Tc 22:42]`. Whether the trade reached Protection is not visible in this part.

## Logic for the app

    F01 is "ready"
    A: at least 2 big sells in the zone within 15 minutes and no close below it → "absorption"
    B: volume of the sellers shrinks, then a big buy in the body of a candle    → "momentum"
    A or B → signal, stop below the zone

**Alert text:** `F02 long: sellers absorbed at IVB high (5 bubbles, 419 contracts, no close below)`

**Settings to test:** filter for big trades | number of absorbed bubbles | waiting time | stop behind the zone or behind the last low

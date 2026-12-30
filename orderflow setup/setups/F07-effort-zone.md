# F07 Effort zone retest

Rules with sources: [05 Setups, F07](../05-setups.md#f07-effort-zone-retest). Tool: [Effort zones](../indicators/12-effort-zones.md). **The indicator is
secret, so this setup can only be tested with a substitute.**

## Diagrams

![Long](../images/diagrams/F07-long.png)
![Short](../images/diagrams/F07-short.png)

## Example: NQ, last week of January 2026, 40 range chart

![Day](../images/setups/F07-1-long-day.jpg)
*1. Bias long. Green zones form below price, he ignores the purple ones `[Khgj5q1-ln8 7:08]`.*

![First trade](../images/setups/F07-2-first-trade.jpg)
*2. Two green zones overlap. First return = entry `[Khgj5q1-ln8 7:49]`.*

![All](../images/setups/F07-3-all-trades.jpg)
*3. The whole day with his labels `[Khgj5q1-ln8 9:01]`.*

| Trade | Drawn stop | Drawn reward | His count |
|---|---|---|---|
| 1 | 59 ticks | 1:2.54 | +3R |
| 2 | - | - | -1R |
| 3 | - | - | -1R |
| - | - | - | Two zones never reached ("unfilled") |
| 4 | 61 ticks | 1:4.28 | +3R |
| **Day** | | | **+4R** |

![Second day](../images/setups/F07-4-ignore-shorts.jpg)
*4. Next day, bias still long. The purple zones would have won here. He still skips them, because the rule matters more than one trade
`[Khgj5q1-ln8 9:19]`.*

![First return](../images/setups/F07-5-first-return.jpg)
*5. Two zones are not reached, then comes the first return to a fresh zone. The only trade of the day `[Khgj5q1-ln8 9:40]`.*

![Range breaks](../images/setups/F07-6-range-breaks.jpg)
*6. Third day: one stop loss, then price breaks the low of the opening range (white line). From now on **no more longs** `[Khgj5q1-ln8 9:53]`.*

![Night](../images/setups/F07-7-night-zones.jpg)
*7. The most beautiful series comes late at night. Not traded, outside his time `[Khgj5q1-ln8 10:25]`.*

![Newest](../images/setups/F07-8-newest-example.jpg)
*8. Newest example, 2026: green zone in the direction of candle framing `[VHhvg96W6lc 24:57]`.*

![Heatmap](../images/setups/F07-9-with-heatmap.jpg)
*9. With the heatmap: the purple zone (right) lies where sellers reloaded (blue box on the left) `[FawPrRUGNpk 42:33]`.*

## Logic for the app

    zones from the substitute (file 10) on 40 range candles
    zone against the bias → grey, no alert
    first return → signal, stop behind the zone, half out at 1:1.5, rest to 1:3
    opposite zone → "take profit"
    opening range breaks against the bias → pause the setup

**First question to answer:** do the substitute zones hold more often than random boxes of the same size? If not, drop F07.

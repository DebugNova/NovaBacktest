# F03 Failed auction back into value

Rules with sources: [05 Setups, F03](../05-setups.md#f03-failed-auction-back-into-value). Tools: [profile](../indicators/06-volume-profile.md),
[big trades](../indicators/07-big-trades.md).

## Diagrams

![Short](../images/diagrams/F03-short.png)
![Long](../images/diagrams/F03-long.png)

![His drawing](../images/profile-fake-out.jpg)
*His own drawing `[Pz8f0wWW12M 27:42]`.*

## Example 1: the "20R" short, NQ, December 2025

![Punch](../images/setups/F03-1-punch-to-the-wall.jpg)
*1. Price goes above the old session high (white line, 25,654.81). A very large buy bubble: "punch to the wall". The profile shows where the volume
lies `[8CWKfoSJu3c 1:15]`.*

![Rewarded](../images/setups/F03-2-rewarded-effort.jpg)
*2. Back below the line, a big sell with result: "rewarded effort". At the return to the level ("re entry") he is short 10 contracts at 25,652.75
`[8CWKfoSJu3c 1:40]`.*

![New low](../images/setups/F03-3-new-low.jpg)
*3. A second large seller, new low `[8CWKfoSJu3c 2:13]`.*

![Break even](../images/setups/F03-4-break-even.jpg)
*4. Stop to break even `[8CWKfoSJu3c 2:29]`.*

![Trail](../images/setups/F03-5-trail-1.jpg)
*5. Buyers try the sellers' area at 25,625 and fail: "zero doubt". Stop above it `[8CWKfoSJu3c 4:49]`.*

![Squeeze](../images/setups/F03-6-squeeze-level.jpg)
*6. He marks the last support as "squeeze": below it he expects a fast move `[8CWKfoSJu3c 6:35]`.*

![Trail 2](../images/setups/F03-7-trail-2.jpg)
*7. The support breaks, the stop follows `[8CWKfoSJu3c 7:41]`.*

![End](../images/setups/F03-8-last-stop.jpg)
*8. First green bubble near the target. The stop is now tight. This is his exit `[8CWKfoSJu3c 8:31]`.*

### How he moved the stop

All prices are from the order lines on his screen. 10 contracts, entry 25,652.75, target 25,514.75 (+$27,600).

| Video time | Stop | Locked result | Reason |
|---|---|---|---|
| 1:40 | 25,668.50 | -$3,150 | Above the failed high |
| 2:29 | 25,652.75 | $0 | New low with a big seller |
| 4:19 | 25,651.75 | +$200 | - |
| 4:49 | 25,627.00 | +$5,150 | Buyers failed at the sellers' area |
| 7:06 | 25,604.75 | +$9,600 | New low, above the last level |
| 8:00 | 25,556.00 | +$19,350 | Support broken |
| 8:17 | 25,546.75 | +$21,200 | Above the last small level |
| 8:31 | 25,537.75 | +$23,000 | Buyers appear. Stopped here |

**Pattern:** he moves the stop only after a **new event** (new low, failed attempt, broken level), and always behind the level that caused it.
Result about 7R on the first risk. Why the title says 20R: [14](../14-open-questions.md#claims-to-be-careful-with).

## Example 2: short from the top of a range, on his worst day

![Top](../images/setups/F03-b1-buyers-absorbed-at-top.jpg)
*1. After two hours of compression, big buyers are absorbed at the top `[jasv3L-d8ZE 1:25]`.*

![Short](../images/setups/F03-b2-short-from-the-top.jpg)
*2. Short below the red zones `[jasv3L-d8ZE 1:45]`.*

![Stop](../images/setups/F03-b3-stop-tightened.jpg)
*3. After the return he places the stop at the entry `[jasv3L-d8ZE 4:27]`.*

![Break](../images/setups/F03-b4-break.jpg)
*4. The small support breaks `[jasv3L-d8ZE 8:44]`.*

![Target](../images/setups/F03-b5-target.jpg)
*5. The low of the whole range breaks. Position 18 contracts from 24,959.18, open profit about $12,800 `[jasv3L-d8ZE 10:21]`.*

The assignment of this trade to F03 is **mine**. He calls it a trade in the direction of the sellers.

## Logic for the app

    mark: VAH, VAL of yesterday, session high and low, range high and low
    price trades beyond the level by a few ticks                     → "attempt"
    big trades of the attackers there, result "absorbed"             → "punch to the wall"
    a candle closes back inside within 30 minutes                    → "failed"
    big trades of the other side, result "rewarded"                  → "confirmed"
    price returns to the level                                       → signal
    volume is built beyond the level, or two closes outside          → cancelled

**Alert text:** `F03 short: failed auction at session high 25,654.75, buyers absorbed (1 bubble), stop above 25,668.50`

**Settings to test:** minutes until the return | minimum size of the attempt | target VAL, POC or trailing

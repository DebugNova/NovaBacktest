# F06 Momentum with big trades

Rules with sources: [05 Setups, F06](../05-setups.md#f06-momentum-with-big-trades). Tools: [CVD](../indicators/03-cvd.md),
[big trades](../indicators/07-big-trades.md), [profile](../indicators/06-volume-profile.md).

## Diagrams

![Short](../images/diagrams/F06-short.png)
![Long](../images/diagrams/F06-long.png)

## Example 1: competition day, NQ short, 30 December

![Balance](../images/setups/F06-1-balance.jpg)
*1. A range for hours between 21,631 and 21,673. With price alone there is no direction `[0jM5Y31YJak 0:17]`.*

![Profile](../images/setups/F06-2-profile.jpg)
*2. The profile confirms balance, POC in the middle `[0jM5Y31YJak 1:46]`.*

![CVD](../images/setups/F06-3-cvd-falls.jpg)
*3. CVD falls the whole time: hidden selling `[0jM5Y31YJak 2:12]`.*

![Signal](../images/setups/F06-4-first-signal.jpg)
*4. First candle below the range with a big seller and result. **Entry** `[0jM5Y31YJak 3:16]`.*

![Trade](../images/setups/F06-5-trade.jpg)
*5. Short 21,622, stop 21,638.75 (67 ticks), target 21,531.50 (362 ticks), 1:5.4 `[0jM5Y31YJak 4:46]`.*

![Add](../images/setups/F06-6-add.jpg)
*6. A larger seller at 21,602. First stop to break even, second position `[0jM5Y31YJak 4:42 to 5:08]`.*

![New range](../images/setups/F06-7-new-range.jpg)
*7. The big trades push no more, a new range forms: **exit**. When the range breaks, a new entry with half of the profit `[0jM5Y31YJak 5:17 to 5:48]`.*

![Failed pullback](../images/setups/F06-8-failed-pullback.jpg)
*8. Buyers push CVD up, price stays under 21,422. No reward for buyers: **new short** `[0jM5Y31YJak 7:03]`.*

![New low](../images/setups/F06-9-new-low.jpg)
*9. At the old low large sellers continue. Stop to break even, then the last target `[0jM5Y31YJak 7:31]`.*

## Example 2: his best day of the month, NQ long, October 2025

![Context](../images/setups/F06-b1-context.jpg)
*1. After a crash, sellers were absorbed at the bottom ("protection wall buy") and buyers took over `[fZlNGWvd2Ko 0:59]`.*

![First](../images/setups/F06-b2-first-contracts.jpg)
*2. First 2 contracts on the pullback at 24,544.50 `[fZlNGWvd2Ko 1:30]`.*

![Twelve](../images/setups/F06-b3-twelve-contracts.jpg)
*3. 12 contracts, stop at 24,540 `[fZlNGWvd2Ko 1:59]`.*

![Add](../images/setups/F06-b4-add-on-strength.jpg)
*4. He adds with a stop order when price breaks up `[fZlNGWvd2Ko 2:31]`.*

![Risk](../images/setups/F06-b5-risk-980.jpg)
*5. "Risking 980$ to make 25.000" `[fZlNGWvd2Ko 2:59]`.*

![Break even](../images/setups/F06-b6-break-even.jpg)
*6. A large battle, sellers are stopped. Stop to break even `[fZlNGWvd2Ko 4:21]`.*

![Profit](../images/setups/F06-b7-stop-in-profit.jpg)
*7. New high, stop below the last low `[fZlNGWvd2Ko 5:09]`.*

![Trail](../images/setups/F06-b8-trail.jpg)
*8. Stop below the next group of buyers `[fZlNGWvd2Ko 5:25]`.*

![Target](../images/setups/F06-b9-target.jpg)
*9. Target reached, the day closes at +$28,485 `[fZlNGWvd2Ko 5:41]`.*

### How he moved the stop

| Video time | Contracts, average price | Stop | Result in the worst case | Target |
|---|---|---|---|---|
| 1:30 | 2 at 24,544.50 | - | - | - |
| 1:44 | 6 at 24,544.70 | - | - | - |
| 1:59 | 12 at 24,548.88 | 24,540.00 | -$2,160 | - |
| 2:31 | 14 at 24,552.83 | 24,539.25 | -$3,780 | - |
| 2:45 | 14 at 24,568.38 | 24,560.00 | -$2,380 | - |
| 2:59 | same | 24,565.00 | -$980 | 24,655.75 (+$24,500) |
| 4:21 | same | 24,568.25 | $0 | same |
| 4:51 | same | 24,584.75 | +$4,620 | same |
| 5:25 | same | 24,604.00 | about +$10,000 | 24,647.25 (+$22,120) |

Between 2:31 and 2:45 the closed profit of the day grew by about $1,550 and the average price rose: he had taken profit and bought again. The most
he had at risk was $3,780, less than the $4,911 he had already made that day.

## When it does not work

![Compression](../images/setups/F03-b2-short-from-the-top.jpg)
*Hours of up and down without a trend. Every breakout is absorbed. He lost $9,577 there before one trade saved the day `[jasv3L-d8ZE 0:00, 2:49]`.*

A filter for this is the most valuable part of the setup, see [volatility](../indicators/16-volatility.md).


## Logic for the app

    balance: range of the last 2 to 4 hours is small compared with normal, POC in the middle third
    pressure: slope of CVD clearly up or down while price is flat
    a candle closes outside with at least one big trade in its body → signal
    new big trade of the own side with result → "stop behind it" and "adding possible"
    3 big trades in a row without result, or a new balance → "exit"

**Alert text:** `F06 short: break of range 21,631 with big seller, CVD -900 during the range`

**Settings to test:** length of the balance | strength of the CVD slope | adding yes or no (test both, adding changes the risk a lot)

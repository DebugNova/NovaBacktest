# F05 Delta zone of the last swing

Rules with sources: [05 Setups, F05](../05-setups.md#f05-delta-zone-of-the-last-swing). Tools: [fixed profile with delta](../indicators/06-volume-profile.md),
[big trades](../indicators/07-big-trades.md). Chart: 5 minutes.

## Diagrams

![Short](../images/diagrams/F05-short.png)
![Long](../images/diagrams/F05-long.png)

## Example 1: NQ, European morning

![Swing](../images/setups/F05-1-swing-and-zone.jpg)
*1. Price broke below the old value area. He drags a fixed profile over the down swing `[06R-ebyOhDI 1:51]`.*

![Confluence](../images/setups/F05-2-value-area-high.jpg)
*2. The zone 25,625.88 to 25,635.21: strong sell delta, big sellers, and the value area high is next to it `[06R-ebyOhDI 2:17]`.*

![Arrival](../images/setups/F05-3-price-arrives.jpg)
*3. He extends the profile up to the moment when price arrives. New volume appears directly below the zone `[06R-ebyOhDI 2:55]`.*

![Sellers](../images/setups/F05-4-big-sellers.jpg)
*4. "BAM." A big seller at 25,619.53 at exactly this place. **Trigger** `[06R-ebyOhDI 3:00]`.*

![Entry](../images/setups/F05-5-entry.jpg)
*5. Short below the zone, stop above it, target the last low `[06R-ebyOhDI 3:18]`.*

![Second](../images/setups/F05-6-second-entry.jpg)
*6. Second entry: price tries the sellers' level again and fails `[06R-ebyOhDI 3:47]`.*

| | Entry | Stop | Target | Reward |
|---|---|---|---|---|
| First trade | about 25,621 | 70 ticks, about 25,638.5 | 360 ticks, about 25,531 | 1:5.14 |
| Second trade | about 25,620 | 62 ticks, about 25,635.5 | 393 ticks, about 25,522 | 1:6.34 |

## Example 2: NQ, around the New York open

![Ledge](../images/setups/F05-b1-volume-ledge.jpg)
*1. New profile over the next swing. Between 25,468 and 25,482 the volume jumps from little to much: the volume ledge `[06R-ebyOhDI 4:40]`.*

![Details](../images/setups/F05-b2-battle.jpg)
*2. He does not trade it blindly but looks at the big trades there `[06R-ebyOhDI 5:02]`.*

![Area](../images/setups/F05-b3-area.jpg)
*3. Sellers in the body = winners. Buyers in the wick at 25,499 = absorbed. **The area between them is the zone** `[06R-ebyOhDI 5:38]`.*

![Entry](../images/setups/F05-b5-entry.jpg)
*4. Price returns with many green bubbles, touches the zone and turns `[06R-ebyOhDI 6:03]`.*

![Lock](../images/setups/F05-b4-lock.jpg)
*5. The "lock": absorbed buyers, aggressive sellers, again absorbed buyers. After this candle a limit order can wait at the small yellow area
`[06R-ebyOhDI 6:09]`.*

## Logic for the app

    find the last swing that broke a value area or a range (or let the user draw A to B)
    profile + delta over the swing → delta peak, VAH or VAL, ledge
    zone = delta peak ± the rows with at least 60% of its delta     (mine, to test)
    + 1 if big trades of the same side lie there, + 1 if VAH or VAL is inside
    first return → "ready"
    absorbed attackers or a big trade of the own side → signal

**Alert text:** `F05 short: first return to delta zone 25,625.9 to 25,635.2, big seller 25,619.5`

**Settings to test:** how a swing is defined | width of the zone | first and second return separately

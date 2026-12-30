# F04 Value area retest in the direction of the bias

Rules with sources: [05 Setups, F04](../05-setups.md#f04-value-area-retest-in-the-direction-of-the-bias). Tools: [daily profile](../indicators/06-volume-profile.md),
[big trades](../indicators/07-big-trades.md).

## Diagrams

![Short](../images/diagrams/F04-short.png)
![Long](../images/diagrams/F04-long.png)

## Part 1: finding the bias, day by day

NQ, cash session profiles, 20 November to January. This is the exercise to repeat with your own charts `[Pz8f0wWW12M 29:35 to 36:45]`.

![1](../images/setups/F04-1-support-zone.jpg)
*1. Strong up day, P shape. Bias long. The thin area below the value area becomes support (green) `[Pz8f0wWW12M 30:46]`.*

![2](../images/setups/F04-2-merged.jpg)
*2. The next day tests this area and closes at the same height. The two days are merged `[Pz8f0wWW12M 31:33]`.*

![3](../images/setups/F04-3-three-zones.jpg)
*3. Value is accepted higher, new support zones follow. White line: 25,500. "This was an amazing long trade" `[Pz8f0wWW12M 32:22 to 32:50]`.*

![4](../images/setups/F04-4-warning-at-top.jpg)
*4. First sign at the top: the high is rejected and the POC falls. Mark it as a warning `[Pz8f0wWW12M 32:57]`.*

![5](../images/setups/F04-5-turn-to-short.jpg)
*5. Third rejection at the same height and a break of the old value area low. Bias short. Now every return to the value area high is a short
`[Pz8f0wWW12M 33:30 to 34:01]`.*

![6](../images/setups/F04-6-turn-to-long.jpg)
*6. At the bottom: first an undecided day (blue), then a P shape. Bias long again, several strong days `[Pz8f0wWW12M 34:01 to 35:05]`.*

![7](../images/setups/F04-7-shift-down-again.jpg)
*7. New shift: attempts at the value area fail, the area turns red `[Pz8f0wWW12M 35:05]`.*

![8](../images/setups/F04-8-after-the-shift.jpg)
*8. After further shifts. He shows that some first trades after a shift are stop losses `[Pz8f0wWW12M 35:40 to 36:13]`.*

## Part 2: short entry with big trades

![Zone](../images/setups/F04-b1-short-zone.jpg)
*1. Price reaches the marked zone 25,296 to 25,306. Before, large sellers (84, 62, 70, 79) had been rewarded `[Pz8f0wWW12M 37:03]`.*

![Absorption](../images/setups/F04-b2-short-absorption.jpg)
*2. Buyers with 72, 61, 60 and 62 contracts in the zone, no result. **Start of the position.** Red line = the level of the earlier large sellers
`[Pz8f0wWW12M 37:53 to 38:20]`.*

![Confirmation](../images/setups/F04-b3-short-confirmation.jpg)
*3. Three minutes later sellers add (60, 61) in the body of a strong candle. **Stop to break even** `[Pz8f0wWW12M 38:29]`.*

## Part 3: long entry with big trades

![Zone](../images/setups/F04-c1-long-zone.jpg)
*1. Price returns to a prepared long zone (25,233 to 25,240) for the first time. Sellers with 105 `[Pz8f0wWW12M 39:01]`.*

![Ping-pong](../images/setups/F04-c2-long-ping-pong.jpg)
*2. Sellers fail at the bottom (105, 101), buyers fail at the top (136, 141, 104). Wait or trade small between the edges `[Pz8f0wWW12M 39:32]`.*

![Break](../images/setups/F04-c3-long-break.jpg)
*3. The upper edge breaks. Stop to break even. One more attempt of the sellers (107) fails `[Pz8f0wWW12M 40:02]`.*

![Explosion](../images/setups/F04-c4-long-explosion.jpg)
*4. The move. Each new green bubble gives the next stop `[Pz8f0wWW12M 40:34]`.*

Possible reward according to him: 1:2 up to 1:5 `[Pz8f0wWW12M 40:02]`.

## Logic for the app

    after the close: profile of the day, compare with yesterday → long, short, same (merge), undecided
    suggest the zone: long = low of the day to VAL, short = VAH to high of the day
    the user confirms or changes bias and zone          (important, he judges this by eye)
    next day: price reaches the zone → "ready"
    at least 2 big trades absorbed in the zone → signal
    big trades of the own side with result → "move stop to break even"

**Alert text:** `F04 short: bias short, price in zone VAH 25,296 to 25,306, buyers absorbed (4 bubbles, 255 contracts)`

**Settings to test:** rule for the bias | number of days to look back | first return only, or also the second

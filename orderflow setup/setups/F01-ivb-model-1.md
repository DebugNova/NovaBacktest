# F01 IVB model 1: break and retest with profile

Rules with sources: [05 Setups, F01](../05-setups.md#f01-ivb-model-1-break-and-retest-with-profile). Tool: [IVB](../indicators/11-ivb.md), [profile](../indicators/06-volume-profile.md).

## Diagrams

![Long](../images/diagrams/F01-long.png)
![Short](../images/diagrams/F01-short.png)

## The real example: NQ, 27 January 2026

He hides the bubbles here on purpose, to show the power of the profile alone `[cUTsoU-15Tc 21:40]`. Times in New York time.

![Range forming](../images/setups/F01-1-range-forming.jpg)
*1. After 9:30. Strong selling, the lower line moves down with price `[cUTsoU-15Tc 21:07]`.*

![Range complete](../images/setups/F01-2-range-complete.jpg)
*2. Buyers took over and bring price back to the top. Only the imbalance bars are visible: green all the way up `[cUTsoU-15Tc 21:50]`.*

![Break](../images/setups/F01-3-break-and-target.jpg)
*3. The range is complete and price has broken the high at 26,058. The Protection level appears at 26,146.85 `[cUTsoU-15Tc 21:59]`.*

![Profile](../images/setups/F01-4-profile-on-range.jpg)
*4. Fixed profile over the range. Most volume lies near the top `[cUTsoU-15Tc 22:18]`.*

![Zone](../images/setups/F01-5-entry-zone.jpg)
*5. He marks the zone 26,021.93 to 26,038.25. "We can expect that the price will break and reload" `[cUTsoU-15Tc 22:11]`.*

![Entry](../images/setups/F01-6-entry-with-stop.jpg)
*6. Price falls into the zone. Drawn long: entry about 26,028, stop 113 ticks lower at about 26,000, first target the range high, 1:1 `[cUTsoU-15Tc 22:57]`.*

![First move](../images/setups/F01-7-first-move.jpg)
*7. The first push goes to about 26,100 `[cUTsoU-15Tc 23:17]`.*

![Second retest](../images/setups/F01-8-second-retest.jpg)
*8. Price returns to the broken high and turns there again, a second chance `[cUTsoU-15Tc 23:50]`.*

![Target](../images/setups/F01-9-target-hit.jpg)
*9. Late in the session the Protection level is reached and price reacts to it `[cUTsoU-15Tc 24:15]`.*

**Numbers of the day**

| Level | Price |
|---|---|
| IVB high, low | 26,058.3 and 25,917.5 |
| Range | 140.8 points |
| Protection | 26,146.85 = high + 0.63 × range |
| Ext. Avg | about 26,282 = high + 1.59 × range, not reached |

## Honest remarks

- His zone in step 5 is **not** exactly the area between VAH and POC from the theory. He places it lower, at a group of buy imbalances.
  Test both versions.
- It took hours until the target was reached. He says you would probably have closed before `[cUTsoU-15Tc 24:15]`.
- He chose quiet days on purpose, to show that the levels hold even then `[cUTsoU-15Tc 23:14]`. Still, these are chosen examples.

## Logic for the app

    wait until 10:00 New York, compute range, VAH, POC, VAL
    first closed candle beyond the range → direction, draw targets
    price touches the zone (long: POC to VAH) → state "ready", alert
    candle closes beyond the VAL (long) → state "cancelled"
    targets: Protection, Ext. Avg

**Alert text:** `F01 long ready: NQ in zone 26,021.9 to 26,038.3, cancel below VAL, target 26,147`

**Settings to test:** range 15, 30, 60 minutes | candle for the close 1 or 5 minutes | zone VAH to POC, or imbalance group | latest entry time

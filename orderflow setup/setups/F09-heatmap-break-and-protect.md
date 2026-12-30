# F09 Heatmap: break and protect

Rules with sources: [05 Setups, F09](../05-setups.md#f09-heatmap-break-and-protect). Tools: [heatmap](../indicators/13-heatmap.md),
[reloads](../indicators/15-icebergs-and-reloads.md), [CVD](../indicators/03-cvd.md).

## Diagrams

![Long](../images/diagrams/F09-long.png)
![Short](../images/diagrams/F09-short.png)

## His teaching pictures

| Pattern | Picture |
|---|---|
| Breakout with protection | [heat-aggressive-breakout](../images/heat-aggressive-breakout.jpg) |
| Buyers reload | [heat-buyers-reload](../images/heat-buyers-reload.jpg) |
| Sellers reload | [heat-sellers-reload](../images/heat-sellers-reload.jpg) |
| Reload plus absorption | [heat-reload-plus-absorption](../images/heat-reload-plus-absorption.jpg) |
| Cluster wall | [heat-cluster-wall](../images/heat-cluster-wall.jpg) |
| The grill | [heat-grill](../images/heat-grill.jpg) |
| Break and protect, short | [heat-break-and-protect](../images/heat-break-and-protect.jpg) |

Each one is explained in [04](../04-liquidity-heatmap.md#patterns-on-the-real-map).

## The live session: NQ, 4 May 2026, about 10:30 to 11:00 New York time

### Part 1: up to the main wall

![Levels](../images/setups/F09-1-levels.jpg)
*1. He marks the walls: around 27,900 to 27,905 above, 27,875 below `[FawPrRUGNpk 25:12]`.*

![Labels](../images/setups/F09-2-with-labels.jpg)
*2. Buyers were absorbed at 27,900 earlier (blue mark), now price comes back `[FawPrRUGNpk 28:26]`.*

![Break](../images/setups/F09-3-break-and-reload.jpg)
*3. **The textbook moment.** Fresh white orders at 27,900, a seller is absorbed there, then a very large buy eats 27,905 `[FawPrRUGNpk 29:01 to 29:15]`.*

![Grill](../images/setups/F09-4-grill.jpg)
*4. Wall after wall is eaten up to 27,925 `[FawPrRUGNpk 31:12 to 31:43]`.*

![No reload](../images/setups/F09-5-no-reload.jpg)
*5. A large buy breaks 27,925, but **no** fresh orders appear there. He expects a pullback `[FawPrRUGNpk 32:21]`.*

![Main target](../images/setups/F09-6-main-target.jpg)
*6. The dominant wall of the day: about 27,940 `[FawPrRUGNpk 32:56 to 33:18]`.*

![Squeeze](../images/setups/F09-7-squeeze.jpg)
*7. Short pullback into fresh orders, sellers absorbed, then the fast move up. The volume bar jumps `[FawPrRUGNpk 34:27 to 34:52]`.*

![Ceiling](../images/setups/F09-8-ceiling.jpg)
*8. Second touch of the wall with a large buy: absorbed. **Take profit** `[FawPrRUGNpk 35:07 to 35:59]`.*

### Part 2: the turn

![Sellers](../images/setups/F09-9-sellers-reload.jpg)
*9. Sellers reload at the top and eat the first support `[FawPrRUGNpk 37:03]`.*

![Lower](../images/setups/F09-b1-sellers-raise.jpg)
*10. New sell orders appear below the old wall `[FawPrRUGNpk 38:03]`.*

![Second top](../images/setups/F09-b2-second-top.jpg)
*11. Buyers fail at the lower level. He expects a move back to 27,915, although his bias is long `[FawPrRUGNpk 38:09]`.*

![Collapse](../images/setups/F09-b3-collapse.jpg)
*12. All supports are eaten, CVD turns down. He does **not** buy `[FawPrRUGNpk 39:15]`.*

![Flip](../images/setups/F09-b4-flip.jpg)
*13. New sell wall at 27,910. The question is now who wins here `[FawPrRUGNpk 39:48 to 40:24]`.*

![Short](../images/setups/F09-b5-short-to-next-wall.jpg)
*14. Price touches 27,910, sellers reload again, large red bubbles: this would be the short `[FawPrRUGNpk 40:55 to 41:11]`.*

![Target](../images/setups/F09-b6-target-wall.jpg)
*15. Next target is the thick wall at 27,870 `[FawPrRUGNpk 41:26]`.*

### What this hour teaches

1. Same rule in both directions: aggression **plus** fresh orders = continue. Aggression without them = careful.
2. The largest wall is target **and** turning point.
3. He changed his plan when CVD and the book changed, although the bias of the day was long.
4. He comments, he does not show his own orders here. So these are readings, not traded results.

## Logic for the app

    walls: size ≥ 5 x median, for at least 30 seconds
    big trades eat at least 80% of a wall and price trades beyond it    → "break"
    within 5 seconds fresh orders of wall size behind price, 3 seconds stable → "protected"
    no fresh orders                                                     → "break without protection", no signal
    first return to the fresh orders, they are still there              → signal
    stop behind the fresh orders, target the next wall
    distance to the next wall < 1.5 x risk                              → no signal
    CVD of the last 5 minutes against the direction                     → no signal

**Alert text:** `F09 long: wall 27,905 broken, fresh bids 27,900, next wall 27,925 (1:3.1)`

**Settings to test:** all numbers above. They are **mine**. This setup needs your own recorded order book data, so it comes last.

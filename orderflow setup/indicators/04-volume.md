# Volume bars, effort and result

**In one sentence:** how much was traded in each candle, compared with how far price moved.
**Data:** candles are enough. **Priority:** must.

![His sketch](../images/tools/volume-3-effort-drawing.jpg)
*His origin, VSA. Left: high volume at the wall, no result. Right: small volume, large move. Now the easy way is up
`[Khgj5q1-ln8 1:21 to 2:06]`.*

## How he uses it

| Volume | Candle | Meaning | Source |
|---|---|---|---|
| High | Large, closes at the end | Real aggression | `[Pz8f0wWW12M 12:20]` |
| High | Small, or closes against it | Absorption | `[Khgj5q1-ln8 1:21]` |
| Low | Large | Nobody was in the way, sweep | `[Pz8f0wWW12M 13:16]` |
| Falling, candle after candle | Still rising | Exhaustion, sudden reversal possible | `[Pz8f0wWW12M 19:08]` |

## On his screen

![Volume under the heatmap](../images/tools/volume-1-bars.jpg)
*Volume bars under the heatmap. Green shades = buyers lead, purple = sellers lead, almost white = balanced (**shown**) `[FawPrRUGNpk 34:29]`.*

![Spike](../images/tools/volume-2-spike.jpg)
*The spike at the right edge belongs to the fast move up to the wall `[FawPrRUGNpk 34:52]`.*

He switches it on to see whether a large effort was stopped `[FawPrRUGNpk 34:01]`.

## Build it

- [ ] Panel under the chart. Colour by delta: the stronger one side, the stronger the colour
- [ ] Line with the average of the last 20 candles
- [ ] Mark candles with volume above 1.5 × average and a body smaller than half of the usual body: "effort without result" (**mine**, to test)

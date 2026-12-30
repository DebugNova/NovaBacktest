# Range candles and candle framing

## Range candles

**In one sentence:** a new candle starts after a fixed movement, not after a fixed time.

![Chart types](../images/tools/app-2-chart-types.jpg)
*All candle types of the platform with presets. He types 40 or 80 into "Range" `[VHhvg96W6lc 24:44]`.*

![Comparison](../images/diagrams/tool-vwap-and-range.png)

| Chart | Used for | Source |
|---|---|---|
| 1 minute | Big trades, live trading | **shown** `[jasv3L-d8ZE 1:25]` |
| 5 minutes | Fixed profiles, entry zones | **shown** `[06R-ebyOhDI 2:31]` |
| **40 range** NQ (10 points) | Effort zones | **said** `[VHhvg96W6lc 24:24]` |
| **80 range** NQ (20 points) | Candle framing | **said** `[VHhvg96W6lc 21:36]` |

**Why range?** In quiet times nothing is drawn, and every candle has the same height. So the volume of a candle shows directly how much
effort this movement needed (**mine**).

**For other markets** a fixed number does not fit. Choose the range so that you get about as many candles per session as he does on NQ, or take a
fixed part of the average daily range (**mine**, to test).

## Candle framing

**In one sentence:** each range candle shows its own volume profile with POC and value area.

![In your app](../images/diagrams/tool-candle-framing.png)

![On his screen](../images/candle-framing.jpg)
*White row = POC of the candle. Dashed lines = its value area, drawn to the next candle. Numbers = delta %, delta, volume `[VHhvg96W6lc 21:39]`.*

**How he reads it** `[VHhvg96W6lc 22:52 to 23:54]`

1. Compare the **POC** with the candle before: lower, same or higher?
2. Compare the **close** with the last value area: below, inside, above?
3. POC higher and close above the last value area high = change of flow to the buyers.

The setup is [F08](../setups/F08-candle-framing.md).

## Build it

Formula: `range_bars`, `value_area` in [file 10](../10-indicator-formulas.md#candles).

- [ ] Range, minute, volume and trade candles from the same stored trades
- [ ] Free input plus favourites
- [ ] Framing: thin candle on the left, profile on the right, value area lines to the next candle
- [ ] Line through all POCs, can be switched off (**mine**, makes the reading much easier)
- [ ] Marker on the candle that fulfils the change of flow

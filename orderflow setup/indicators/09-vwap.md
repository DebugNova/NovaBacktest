# VWAP with bands

**In one sentence:** the average price of the day, weighted by volume. His "fair value of the day".
**Data:** trades or candles. **Priority:** must, simple to build. The transcripts write "view up".

![First band](../images/tools/vwap-1-first-band.jpg)
*Bright yellow = VWAP, thin line above = first deviation `[FawPrRUGNpk 34:01]`.*

![Zoom](../images/tools/vwap-2-zoom.jpg)
*Price breaks above the first band: "buyers are definitely in control" `[FawPrRUGNpk 34:01]`.*

## How he uses it

| Situation | Reading | Source |
|---|---|---|
| Price above the first band | Buyers in control | `[FawPrRUGNpk 33:28]` |
| Price reached a big target | A return to VWAP becomes possible | `[FawPrRUGNpk 34:01]` |
| Price below the extension, bias long | Location for a rebound, together with the heatmap | `[FawPrRUGNpk 14:45]` |
| Large funds buy near VWAP to avoid slippage | Reason why it matters | `[StaphlRH8NQ 4:46]` |

He does not use VWAP as a signal of its own, always as location.

## In your app

![VWAP and range candles](../images/diagrams/tool-vwap-and-range.png)

Formula: `vwap` in [file 10](../10-indicator-formulas.md#vwap-with-bands).

- [ ] Starts again every day. Selectable: 9:30 New York, start of the futures day (18:00), week
- [ ] Bands at 1, 2, 3 deviations, each can be switched off (**docs**: default 1, 2, 3)
- [ ] Extra: anchored VWAP from any candle you click (**mine**)

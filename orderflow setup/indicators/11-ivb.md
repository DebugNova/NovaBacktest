# IVB (opening range breakout)

**In one sentence:** the range of the first 30 minutes in New York with calculated targets after the break.
**Platform name:** Deep-M IVB. **Data:** candles for the lines, trades for the profile. **Priority:** must.

![With his real prices](../images/diagrams/tool-ivb-levels.png)

## On his screen

![Lines](../images/tools/ivb-2-lines.jpg)
*27 January 2026. Purple dotted = IVB high, green dotted = IVB low, olive dotted = middle (IB_M). At the top the Protection level appears after the
break `[cUTsoU-15Tc 21:37]`.*

![Targets](../images/tools/ivb-1-all-levels.jpg)
*Protection at 26,146.85 and Ext. Avg above it, orange dotted `[cUTsoU-15Tc 21:41]`.*

## What each line is for

| Line | Colour | Use | Source |
|---|---|---|---|
| IVB high, low | Purple, green | The break decides the direction. Afterwards the broken line is support or resistance, even the next day | `[cUTsoU-15Tc 2:07, 15:19]` |
| IB_M | Olive | Middle of the range | **shown** |
| Protection | Olive | Target with the highest probability. Appears **after** the break only | `[cUTsoU-15Tc 8:22, 12:23]` |
| Ext. Avg | Orange | Second target, lower probability | `[cUTsoU-15Tc 8:54, 16:58]` |
| Ext Std-1 | - | Third target, never seen in the videos | **docs** |

## Timeline of a day (New York time)

| Time | What the tool does | What he does |
|---|---|---|
| 9:30 | Starts the range | Watches only |
| 9:30 to 10:00 | High and low move with price | "The pressure is unfolding" `[cUTsoU-15Tc 15:50]` |
| 10:00 | Range is fixed | Marks the profile of the range |
| First break | Draws Protection and Ext. Avg on this side | Waits for the pullback |
| Later | Lines stay | Looks for reactions at the broken line |

## Settings (docs)

Length 15, 30 (recommended) or 60 minutes, platform default 60. Projections on or off. "Zones" with the strongest reaction areas. Small panel with the
bias of the day.

## Build it

Formula and measured factors: [file 10, IVB](../10-indicator-formulas.md#ivb). Setups: [F01](../setups/F01-ivb-model-1.md), [F02](../setups/F02-ivb-model-2.md).

- [ ] Time zone from a library, so that daylight saving is right
- [ ] Targets are drawn only after a **closed** candle outside
- [ ] One click: profile over exactly this range
- [ ] Statistics page: for every past day range, side of the break, furthest point / range, did it close beyond the range?
- [ ] Factors come from your own statistics, 0.63 and 1.59 are only start values
- [ ] For crypto: free choice of the start time

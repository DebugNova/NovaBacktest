# Replay

**In one sentence:** plays a past day trade by trade, as if it were live.
**Data:** stored trades, plus the book for the heatmap. **Priority:** must. Your best teacher and your best test.

![Replay window](../images/tools/app-5-replay.jpg)
*Start date with time, speed slider, buttons x8, x40, x100, x200, pause and play. A switch deals with market depth for higher speed
`[cUTsoU-15Tc 12:07]`.*

## How he uses it

- Starts at 15:00 on his clock, 30 minutes before the open.
- Normal speed for the opening, faster (x46 to x110) in between, up to x400 for a whole day (**shown**).
- Pauses at each important moment, marks a zone, then continues.
- Hides tools to test one thing: first with bubbles, then the same day only with profile and imbalances `[cUTsoU-15Tc 21:40]`.

## Build it

- [ ] The replay feeds the **same** event stream as the live connection, see [build plan](../11-build-plan.md#architecture)
- [ ] Nothing after the current moment may be visible, not even in the profile or the scale of the axis
- [ ] Jump to time, one candle forward, "next bubble", "next IVB break"
- [ ] Paper trades in the replay go to the journal, marked as replay
- [ ] Hidden mode: random day without a date, so that you do not remember what happened (**mine**)

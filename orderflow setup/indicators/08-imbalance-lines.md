# Imbalance lines

**In one sentence:** short horizontal bars at prices where one side was much stronger than the other.
**Platform name:** most likely "Imbalance Tracker". **Data:** trades with side. **Priority:** must for F01 and F02.

![Only imbalances](../images/tools/imbalance-1-only.jpg)
*He hides everything except the imbalances "to show you who is dominating". Many green bars on the way up: buyers `[cUTsoU-15Tc 21:40]`.*

![With bubbles](../images/tools/imbalance-2-with-bubbles.jpg)
*Together with big trades. Green bars = buy imbalance, purple bars = sell imbalance `[cUTsoU-15Tc 13:07]`.*

## How he uses them

- **Who is in control?** Count the colour. Only green on the way up means one sided buying `[cUTsoU-15Tc 22:11]`.
- **Where is support?** Price often returns to a group of them, he calls it "previous imbalance cluster" `[cUTsoU-15Tc 14:04]`.
- As a sign of an **initiative** candle: one sided print over several prices `[Pz8f0wWW12M 15:51]`.

## Settings (docs)

Minimum imbalance in %, minimum volume difference, count of prices in a row, length of the bar, colours for "fresh" and "already
touched". The platform's default values are not published.

## Build it

Formula: `imbalances`, `stacked` in [file 10](../10-indicator-formulas.md#imbalance).

- [ ] Compare diagonally: buys at one price with sells one tick lower. Offer the horizontal comparison as an option
- [ ] At least 3 prices in a row make a zone (**mine**, to test)
- [ ] Bar starts at the candle and runs 10 to 20 candles to the right
- [ ] Fades out as soon as price has touched it

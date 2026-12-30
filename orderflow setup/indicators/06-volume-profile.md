# Volume profile

**In one sentence:** volume per price instead of per time. It gives the bias, the levels and the targets.
**Platform name:** Deep Profile. **Data:** trades (with side for the delta part). **Priority:** must, the most used tool.

## How your app should draw it

![Profile with all lines](../images/diagrams/tool-volume-profile.png)

## How it is built

![How it is built](../images/tools/profile-1-how-it-is-built.jpg)
*Every trade is added to the row of its price `[Pz8f0wWW12M 19:28]`.*

![Distribution](../images/tools/profile-2-distribution.jpg)
*The value area is the middle 68% `[Pz8f0wWW12M 20:04]`.*

![Value area](../images/profile-value-area.jpg)
![Low volume nodes](../images/profile-low-volume-node.jpg)

## The five kinds he uses

### 1. Daily profiles, cash session only: the bias

![Row of days](../images/tools/profile-3-daily-row.jpg)
*Two months of NQ. One profile per day, no candles. Orange = value area, grey = outside, purple line = POC, thin orange lines = VAH and VAL
`[Pz8f0wWW12M 29:17]`.*

![Close view](../images/tools/profile-4-daily-close.jpg)
*Zones: green support, red resistance `[Pz8f0wWW12M 33:20]`.*

![Red theme](../images/tools/profile-10-red-theme.jpg)
*Newer theme: red value area, grey outside, blue-green line = POC. The third profile has a long thin tail below: failed to go lower
`[VHhvg96W6lc 17:21]`.*

Reading rules are in [03](../03-volume-profile-and-auction.md#profile-framing-the-bias-of-the-day), the full example is in
[F04](../setups/F04-value-area-retest.md).

### 2. Merged days

![Merge menu](../images/tools/profile-11-merge-menu.jpg)
*Right click on a profile: Merge -, Merge +, Split -, Split +, Reset all `[VHhvg96W6lc 14:16]`.*

If two days lie at the same height he joins them and gets one cleaner value area `[Pz8f0wWW12M 31:10]`.

### 3. Composite profile: the big picture

![Composite](../images/tools/profile-5-composite.jpg)
*One profile over months at the right edge. The gap in the volume at 30,333 was the wall. When price was accepted above it, he expected
an expansion `[VHhvg96W6lc 13:26 to 13:59]`.*

### 4. Fixed range over one swing: the entry zone

![Fixed](../images/tools/profile-6-fixed.jpg)
*He draws a box from the start to the end of the move and hides the candles `[o-w5Gxss6T0 4:24]`.*

![Zoom](../images/tools/profile-7-fixed-zoom.jpg)
*Zoomed in. Yellow row = lowest volume in the value area (LVN) at 24,317 to 24,318. Magenta = POC. Left bars = delta `[o-w5Gxss6T0 4:39]`.*

![LVN respected](../images/tools/profile-8-lvn-respected.jpg)
*Later price comes back exactly to this level and turns `[o-w5Gxss6T0 5:10]`.*

![Blue theme](../images/tools/profile-9-blue-theme.jpg)
*Same tool in another colour theme: blue value area, grey outside, red and green delta. The zone is the step from much to little volume, the
"volume ledge" `[06R-ebyOhDI 4:40]`.*

### 5. On each candle

See [candle framing](10-range-candles-and-candle-framing.md).

## Price discovery

![Price discovery](../images/tools/profile-12-price-discovery.jpg)
*After a breakout price returns to the low volume node and continues `[Pz8f0wWW12M 23:58]`.*

## Settings

| Setting | Value | Source |
|---|---|---|
| Value area | 70% | **docs**, he says 68 and 70 |
| Session | Cash session, 9:30 to 16:00 New York | **said** `[Pz8f0wWW12M 29:01]` |
| Period | Day, week, fixed, visible, composite | **docs** |
| Type | Volume, delta, both, delta % | **docs** |
| Second side | Delta to the left of the volume | **shown** |

## Build it

Formula: `profile`, `value_area`, `low_volume_node`, `delta_peak` in [file 10](../10-indicator-formulas.md#volume-profile).

- [ ] Drag from A to B gives a fixed profile, both ends can be moved later
- [ ] Button "hide candles", he uses it all the time
- [ ] POC, VAH, VAL, LVN and delta peak as lines that can be extended to the right
- [ ] Merge and split days
- [ ] Alert when price touches one of these lines
- [ ] Right click on a line: "make a zone of it"
- [ ] Check with the [test values](../10-indicator-formulas.md#test-values)

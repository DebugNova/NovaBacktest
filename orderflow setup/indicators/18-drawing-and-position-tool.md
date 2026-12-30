# Drawing tools and position tool

**Priority:** must. He draws on every chart in every video.

## Tools he uses

![Toolbar](../images/tools/app-17-toolbar.jpg)
*Bar on the left: pointer, hand, crosshair, zoom, lines, box, text, profiles, magnet, eraser.*

| Tool | He uses it for |
|---|---|
| Horizontal line | Levels, with the price as a label |
| **Box** | Zones. Shows upper and lower price |
| Text | Notes such as "punch to the wall", "unfilled", "-1R" |
| Arrow, trend line | On CVD and on notes |
| Fixed profile | Drag from A to B |
| **Position tool** | Entry, stop, target |

![Settings of a box](../images/tools/app-3-annotation-settings.jpg)
*Background colour, opacity 20, extended yes or no, line colour, style, width 2, text `[VHhvg96W6lc 24:39]`.*

**His colours for zones:** green = long, red = short, orange = warning, blue = undecided, white line = most important level, yellow = not decided
yet (**shown and said** `[Pz8f0wWW12M 30:06 to 34:33]`).

## Position tool

![Position tool](../images/tools/app-12-position-tool.jpg)
*Long: entry in the middle, green target, red stop. Labels: money, ticks, quantity, risk to reward `[cUTsoU-15Tc 20:06]`.*

![Large](../images/tools/app-13-position-tool-long.jpg)
*"BUY 3.95, R:R 1.79", stop -$1,501 and 76 ticks, target $2,686 and 136 ticks `[VHhvg96W6lc 24:02]`.*

The quantity fits a fixed risk of $1,500: `1,500 / (76 ticks x $5) = 3.95` contracts. One tick of NQ is worth $5.

## Build it

- [ ] Drawings are stored with **price and time**, not with pixels, and appear in all charts and timeframes
- [ ] Zone object: upper price, lower price, start, side, setup number, status (new, touched, used up)
- [ ] Magnet to high, low, POC, VAH, VAL
- [ ] Position tool: enter the risk in money, the app calculates the quantity
- [ ] A button turns the position tool into a paper trade
- [ ] Alert when price touches a zone
- [ ] "Hide all drawings", export and import

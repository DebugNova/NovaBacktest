# Volatility and regime

**In one sentence:** is this a day for large targets, or for small ones?
**Priority:** a simple version early, the rest later.

| High | Mid | Low |
|---|---|---|
| ![High](../images/tools/gauge-high.jpg) | ![Mid](../images/tools/gauge-mid.jpg) | ![Low](../images/tools/gauge-low.jpg) |

*The gauge at the top left of his heatmap `[FawPrRUGNpk 27:39, 34:29, 37:10]`. It judges how the liquidity is clustered (**docs**), the formula is not known.*

## How he uses the regime

| Regime | He does | Source |
|---|---|---|
| Expansion, trend | Lets profits run, adds, trails | `[8CWKfoSJu3c 3:39]` |
| Compression | Smaller targets, or stops trading | `[jasv3L-d8ZE 11:44]` |
| Balance | 1:1.5 to 1:2 from wall to wall | `[VHhvg96W6lc 6:55]` |
| Before the session | ATR shows how much movement to expect | `[0KyIEdvVKMQ 22:26]` |
| "Long gamma" | Expects that moves are slowed down | `[jasv3L-d8ZE 8:49]` |

## Build it (mine, to test)

A simple and honest version without secrets:

- [ ] **Average range:** mean of the last 10 cash sessions, high minus low
- [ ] **Used today:** range so far / average range. Above 100% means that most of the usual movement is done
- [ ] **Opening range:** 30 minute range / average of the last 20 opening ranges
- [ ] **Compression:** range of the last 60 minutes / normal value for this time of day. Below 0.6 = warning "compression, trend setups are weak"
- [ ] Show the three words High, Mid, Low like he does, plus the number behind them

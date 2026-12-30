# 14 Open questions

What is missing, contradictory or was corrected. Nothing here was filled in silently.

## You decide

Write your answer behind the arrow.

1. Which market first? Decided for the build: BTCUSDT, because the data is free and works. Change it in [11](11-build-plan.md#decisions-already-made). →
2. Do you already have an account with futures data, for example at a prop firm or broker? →
3. Opening range 15, 30 or 60 minutes? Suggestion: 30, he uses it in every example. →
4. Value area 68 or 70%? Suggestion: 70, the standard of the platform. →
5. Should ICT drawings and order flow be shown together in one view later, or stay separate? →

## What he never explains

| Missing | Why it matters | What to do |
|---|---|---|
| Formula of Deep-M Effort. One clue at `[VHhvg96W6lc 24:24]` | Setup F07 depends on it | [Substitute](10-indicator-formulas.md#effort-zones-substitute), or leave F07 out |
| Formula of the IVB targets | Target of F01 and F02 | [Measured estimate](10-indicator-formulas.md#ivb), then own statistics |
| How single trades are joined into a big trade | Size and number of bubbles | Calibrate against DeepCharts |
| Numbers for "strong", "aggressive", "absorbed" | A detector needs them | Starting values in [10](10-indicator-formulas.md#pattern-detectors), then test |
| When exactly value is "accepted" | Bias and breakouts | Rule in [10](10-indicator-formulas.md#acceptance-and-daily-bias), then test |
| Exact entry order: market, limit or stop | Fill price in the backtest | He shows all three. Test separately |
| Win rate of the setups except IVB | Risk per trade | Only your own backtest can answer it |
| How long a zone stays valid | F04, F05, F07 | He only says that the first return counts |
| Behaviour around news | Large slippage | Not discussed as a rule |

## Where he contradicts himself

| Topic | Version A | Version B |
|---|---|---|
| **London session** | Not worth it for US indices, he only trades New York `[Pz8f0wWW12M 29:01]` `[0KyIEdvVKMQ 20:18]` | Trades in London `[06R-ebyOhDI 0:32]`, made about $10,000 there on his best day `[fZlNGWvd2Ko 0:34]` |
| **Risk to reward** | 1:1 to 1:1.5 with a high win rate is best for prop firms `[LQvv5xgy_ik 10:58]` | His example trades aim at 1:3 to 1:19. The goal of the account explains part of it |
| **Falling CVD, flat price** | Distribution, price will fall `[0jM5Y31YJak 1:37]` | Absorption, price will rise `[o-w5Gxss6T0 6:26]`. See [02](02-patterns.md#cvd-against-price) |
| **Many tests of a level** | Each hit makes the wall weaker `[jasv3L-d8ZE 6:17]` | Repeated absorption confirms the level `[Pz8f0wWW12M 39:01]` `[FawPrRUGNpk 12:00]` |
| **Value area** | 68% `[Pz8f0wWW12M 20:13]` | 70% `[o-w5Gxss6T0 4:09]` |
| **Path of least resistance** | Drawing with an upside down price axis, "up" `[Pz8f0wWW12M 10:34]` | Normal drawing, "down" `[FawPrRUGNpk 6:40]`. The rule is the same |
| **Competition results** | "350% over nine months" `[0jM5Y31YJak 0:00]` | "500% over 12 months" `[o-w5Gxss6T0 0:00]`. Different dates, both are sums of separate contests |

## Claims to be careful with

| Claim | Problem |
|---|---|
| 13.5% advantage "with the risk to reward of one of one" `[StaphlRH8NQ 9:08]` | The slide measures only whether the session closes above the range, not a trade with stop and target |
| Protection is reached on 65 to 70% of the days `[cUTsoU-15Tc 8:54]` | No test shown |
| The slide with typical results after 100 trades `[LQvv5xgy_ik 10:27]` | Does not fit its own win rates, see [06](06-risk-and-trade-management.md#his-numbers-checked) |
| Three different sessions in the IVB video | The third replay is 27 January 2026 again, the date is on the screen `[cUTsoU-15Tc 20:49]`. So it shows two days, not three |
| The 20R trade | "20R" and "1 to 19" come from the drawing tool with a tight stop. The real order had $3,150 of risk and closed at about $23,000, so about 7R. The whole day made about $50,000 `[8CWKfoSJu3c 0:00, 3:03, 8:07]` |
| "You know for a fact that these data are real" about waiting orders `[FawPrRUGNpk 36:31]` | True, but waiting orders can be cancelled at any time |
| Price rejects at the LVN "thousands of times" | No statistics |

He also sells: he is a co-founder of DeepCharts, and several videos advertise the platform, a course or his trading room. That
does not make the content wrong, but examples are chosen by someone who wants to sell the tool.

## Corrected transcript errors

| Transcript | Correct | How checked |
|---|---|---|
| "view up" | VWAP | Meaning, and the button on the screen |
| "value area law", "value REI", "value area I" | Value area low, value area high | Meaning |
| "Analgo" | An algo | Meaning |
| "Delta of 599" | -599 | Table on the screen `[o-w5Gxss6T0 2:20]` |
| "1.25%, 0.5% per trade" | 0.25 to 0.5% | Slide `[LQvv5xgy_ik 30:01]` |
| "the total above is 173" | 273 | Drawing `[FawPrRUGNpk 6:54]` |
| "Toby Crable" | Toby Crabel | Book cover `[cUTsoU-15Tc 0:18]` |
| "PAAD", "Boll and Brown" | PEAD, Ball and Brown | Slide `[StaphlRH8NQ 4:31]` |
| "MVR VZ", "Zeta score" | MVRV Z-Score | Slide `[StaphlRH8NQ 14:33]` |
| "27,600 is the final target" | $27,600 is the profit at the target | Order on the screen `[8CWKfoSJu3c 5:19]` |
| "Karen Wu" | Carr and Wu | Slide `[StaphlRH8NQ 13:45]` |
| "Stucky", "Stucchi" | Written differently in the transcript, no text on the screen shows the name | Not checked |

## Not covered by the library

He mentions topics that none of the 14 videos explains: option flow in detail, his full Bitcoin model, the DeepCharts
course, and the live trading room. If you add more of his videos, check this file first.

# 12 Other edges

From `[StaphlRH8NQ]`, "5 Edges that refuse to die". Only number 2 is order flow. The others are here so that nothing is lost.
He recommends several independent models, so that you do not depend on one `[StaphlRH8NQ 2:21]`.

| # | Edge | Market | Time frame | Order flow? |
|---|---|---|---|---|
| 1 | Drift after earnings | Stocks | Up to 60 days | No |
| 2 | Opening range breakout (IVB) | Nasdaq future | One day | Helps with timing |
| 3 | Trades of politicians | Stocks | Months | No |
| 4 | Selling options | Options | Weeks | No |
| 5 | Bitcoin with MVRV | Bitcoin | Years | No |

## 1. Drift after earnings (PEAD)

- **Idea:** after a strong positive or negative surprise, the stock keeps moving in this direction for up to 60 days.
- **Why:** large funds spread their orders, for example with VWAP algorithms, to avoid slippage `[StaphlRH8NQ 4:05 to 6:01]`.
- **Numbers on the slide:** best group +2.10%, worst group -1.90%, so 4% between them over 60 days **shown** `[StaphlRH8NQ 6:29]`.
  He says "4% in a single stock", but the slide means buying the best group **and** selling the worst.
- **Research he names:** Ball and Brown 1968, Bernard and Thomas 1989, Kaczmarek and Zaremba 2025.

## 2. Opening range breakout (IVB)

Rules and numbers: [F01](05-setups.md#f01-ivb-model-1-break-and-retest-with-profile). Additional information:

- He wants to improve it with **option flow** for the direction: "consider order flow for timing and option flow for
  directional pressure" **shown** `[StaphlRH8NQ 10:04]`. He says the short side is even stronger, but only if
  you can read the gamma situation `[StaphlRH8NQ 9:37]`.
- **Research he names:** Toby Crabel 1990, Zarattini, Barbon and Aziz 2024, Holmberg and others 2013.
- **Correction:** his slide says that the paper from 2024 tested index ETFs such as QQQ and SPY. Its
  [abstract](https://ideas.repec.org/p/chf/rpseri/rp2498.html) says more than 7,000 US **stocks** with a 5 minute range (**web**).
  So it does not prove his 30 minute Nasdaq version.
- **Critical voice:** one independent [test](https://www.mql5.com/en/blogs/post/776235) of a related strategy on five index
  CFDs found nothing left after costs (**web**, a blog, not a study). A reason to test it yourself.

## 3. Trades of politicians

- **Idea:** members of the US Congress may know earlier what is coming. Their trades must be published within 45 days
  `[StaphlRH8NQ 10:17 to 11:27]`.
- **He tested** the portfolios of Nancy Pelosi, Brian Higgins and Mark Green against the S&P 500. Three people chosen
  afterwards are a very small sample (**mine**).
- **Research he names:** Ziobrowski and others 2011, Fischer and Sacerdote 2025.

## 4. Selling options (volatility risk premium)

- **Idea:** options are usually more expensive than the later movement justifies, because investors pay for protection. Whoever
  sells them earns this premium `[StaphlRH8NQ 12:33 to 13:46]`.
- **Research he names:** Carr and Wu 2009, Bondarenko, "Why are put options so expensive?"
- **Danger:** many small gains, then one very large loss in a crash. He calls it compensation for "tail risk". Not for beginners
  (**mine**).

## 5. Bitcoin with the MVRV Z-Score

- **Idea:** compare the market value of Bitcoin with the value at which all coins last moved. Buy much when it is extremely
  low, reduce when it is extremely high `[StaphlRH8NQ 14:01 to 15:30]`.
- **Limits on the slide:** below -0.2 capitulation, above 5.0 euphoria **shown** `[StaphlRH8NQ 14:33]`.
- He calls this a simplified version. His own model has more conditions and is not published `[StaphlRH8NQ 14:17]`.
- **Research he names:** Grobys, Näsman and Sandretto 2026, a thesis by Näsman 2025.
- There have been only a few Bitcoin cycles, so every such rule rests on very few cases (**mine**).

## Gamma and options as an extra filter

He mentions this in several videos and promises a separate one that is not in the library `[VHhvg96W6lc 12:51]`.

| Statement | Source |
|---|---|
| Market makers "long gamma" compress volatility. Moves get sold and bought back | **said** `[jasv3L-d8ZE 8:49, 10:00, 11:44]` |
| Options that expire the same day (0DTE) influence the index. In summer the market moved at night, after they had expired | **said** `[VHhvg96W6lc 2:13]` |
| "4.5 billion short" shows him that sellers are strong | **said** `[jasv3L-d8ZE 6:17]`. Where the number comes from is not visible |

The opposite case, "short gamma" makes moves larger, is general market knowledge and not from the videos. It needs paid options
data, so leave it for later.

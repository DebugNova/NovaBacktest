# 06 Risk and trade management

His main message: risk rules depend on the **goal of the account**. What wins a competition destroys a normal account
`[LQvv5xgy_ik 17:47 to 18:18]`.

## Risk per account type

### Own account

Order of importance: 1 stability, 2 risk management, 3 return compared with risk, 4 raw return **shown** `[LQvv5xgy_ik 30:01]`.

| | Low risk | Moderate | High risk |
|---|---|---|---|
| Risk per trade | 0.25 to 0.5% | 0.5 to 1.0% | 1.0 to 2.0% |
| Maximum loss per day | 0.5 to 1.0% | 1.0 to 2.0% | 2.0 to 3.0% |
| Maximum drawdown | 5 to 8% | 8 to 15% | 15 to 25% and more |
| Leverage | None to 1x | 1x to 2x | 2x to 5x |

**shown** `[LQvv5xgy_ik 30:01, 31:17]`. For a conservative trader he says about 0.25 to 0.5% per trade
`[LQvv5xgy_ik 29:09]`. The transcript wrongly has "1.25%", the slide shows 0.25%.

![Own account](images/risk-personal-account.jpg)

Other rules for the own account **said** `[LQvv5xgy_ik 26:55 to 30:24]`:
- Several brokers. He lost access to his money when the exchange FTX closed. Do not keep everything in one place.
- Several models: discretionary and automatic, short term and long term.
- Living from a $500 or $1,000 account is not realistic.
- After an exceptional month, part of the **profit** may be risked, only if you accept moderate risk.

### Prop firm

![Prop firm phases](images/risk-prop-phases.jpg)

| | Evaluation | Funded |
|---|---|---|
| Goal | Survive and pass | Get paid |
| Win rate | 65 to 75% | 60 to 70% |
| Risk per trade | 0.25 to 0.50% | 0.75 to 1.50% and more |
| Risk to reward | 1:1 to 1:1.5 | 1:1.5 to 1:2.5 and more |

**shown** `[LQvv5xgy_ik 12:39]`. He says "sniper entries" with high reward and low win rate are "the blueprint for failure"
there `[LQvv5xgy_ik 0:00, 8:47]`. Withdraw as much as possible, because a prop firm is riskier than a broker
`[LQvv5xgy_ik 12:39]`.

### Competition (do not copy)

Three months: test which model fits the market (weeks 1 to 3), confirm it with moderate risk (weeks 4 to 7), then maximum risk
(weeks 8 to 12) `[LQvv5xgy_ik 21:00 to 23:43]`. One part is useful for everyone: **test several models, keep the one that
fits the current market.** In his example trend following won, volatility breakout was discarded after costs, mean reversion
lost `[LQvv5xgy_ik 26:12]`.

## His numbers, checked

He compares two styles, both with 1% risk per trade `[LQvv5xgy_ik 9:18 to 10:27]`. I ran 100,000 simulations of 100 trades
each to check the slide (**mine**):

| | 40% win rate, 1:3 | 70% win rate, 1:1 |
|---|---|---|
| Average result per trade (slide and check) | +0.60R | +0.40R |
| Six losses in a row, for six given trades (slide) | 4.67% | 0.07% |
| **At least one** such streak somewhere in 100 trades (check) | **87%** | **5%** |
| Drawdown of 10% at some point (slide) | 18.7% | 1.05% |
| Same, measured from the highest point (check) | 22% | 0.2% |
| Typical result after 100 trades (slide) | -5 to +10% | +15 to +30% |
| Typical result after 100 trades (check) | **+78%** | **+48%** |

What to take from it:
- His conclusion is right: the high win rate style is much smoother, which matters under tight loss limits.
- The "typical result" row on the slide **cannot be right** with the stated win rates. Do not use it.
- With 1:3 trades, six losses in a row are **normal**, not a sign that the setup is broken.
- Real win rates of 65 to 75% are hard to reach. At 55% and 1:1 the average is only +0.10R before costs.

Formula: `expectancy = win rate × average win - loss rate × average loss` **shown** `[0KyIEdvVKMQ 20:28]`.

## Managing a trade

| Step | Rule | Source |
|---|---|---|
| 1. First stop | Behind the zone that must hold | **said** `[06R-ebyOhDI 2:48]` |
| 2. Risk free | Stop to break even when a new push confirms the trade, or when the opposing level breaks | **said** `[Pz8f0wWW12M 38:29, 39:32]` |
| 3. Trail | Move the stop behind each **new big trade** in your direction | **said** `[Pz8f0wWW12M 40:02 to 40:34]` |
| 4. Partial | Take part of the profit at the next wall or at half the way, let the rest run | **said** `[Khgj5q1-ln8 7:43]` `[FawPrRUGNpk 15:47]` |
| 5. Exit | Big trades have no more result, an opposite zone or an opposite big trade appears | **said** `[0jM5Y31YJak 5:17]` `[8CWKfoSJu3c 8:07]` |
| 6. Re-enter | If the signal returns, a new trade is allowed. That is better than holding through everything | **said** `[Khgj5q1-ln8 6:05]` |

In a range he takes profit earlier `[8CWKfoSJu3c 3:39]`. Long trailing needs a directional day.

### Adding to a winner

His example `[VHhvg96W6lc 11:05 to 12:51]`:

1. The first trade has $3,000 of open profit. Put the stop where the idea would be wrong, so the profit is locked in.
2. Risk **one third** of it, $1,000, on a new trade in the same direction.
3. If it fails, two thirds of the profit remain. If it works, the day can reach 6 to 8R.

Never the whole profit `[0KyIEdvVKMQ 21:52]`. On his best day he used the same idea: only the profit of the day at risk
`[fZlNGWvd2Ko 2:24]`.

**For your software:** the locked profit is only safe if the stop order is really placed. Slippage can make it smaller (**mine**).

## Managing a day

| Situation | What he does | Source |
|---|---|---|
| Losing streak in a range | Accepts it, does not raise the risk, waits for the move that creates a new range | **said** `[jasv3L-d8ZE 0:30, 2:09, 10:44]` |
| Day down, one trade far in profit | Closes to get back to zero, then trades calmly | **said** `[8CWKfoSJu3c 4:52]` |
| Good morning, then back to zero | Stops the session at break even | **said** `[fZlNGWvd2Ko 1:13]` |
| Loss limit reached | Stops, even if the best opportunity on the planet comes next. His example is 1% | **said** `[0KyIEdvVKMQ 17:36]` |

He wants the maximum loss per day and per week **blocked automatically** by the platform `[LQvv5xgy_ik 30:56]`. Put that
into your software before any order button.

**His worst session (shown):** -$9,577 on closed trades, then one short turned the day into +$2,331 `[jasv3L-d8ZE 5:14, 10:44]`.
He presents it as good risk control. Look at it critically (**mine**): the recovery needed one large winner after many
losses. Without it, it would have been an ordinary large losing day.

## Rules for your app

These are proposals for the app, for you to approve (**mine**, based on the tables above):

1. Risk per trade 0.25% until a setup has passed a backtest and 50 paper trades.
2. Loss limit per day 1%. After that no new orders until the next session.
3. Every order is sent together with its stop.
4. Position size = money at risk / (stop distance × value per point), rounded down.
5. Adding is allowed only when the total open risk is zero or better after the add.
6. No raising of the risk after a loss.

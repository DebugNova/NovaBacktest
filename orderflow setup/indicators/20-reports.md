# Reports and journal

**Priority:** must before the first paper trade.

![Equity](../images/tools/app-14-equity.jpg)
*Equity line of his 20R day: small loss at first, one large winner at the open, small losses, then the short `[8CWKfoSJu3c 9:05]`.*

![Trades](../images/tools/app-15-trade-analysis.jpg)
*One bar per trade. Green = profit, purple = loss. The thin lines are most likely the best and worst point during the trade (**mine**)
`[8CWKfoSJu3c 8:45]`.*

![Bad day](../images/tools/app-16-session-report.jpg)
*His worst session: many losses, then a few large winners at the end `[jasv3L-d8ZE 11:04]`.*

| Tab (**shown**) | Content |
|---|---|
| Strategy Performance | Key figures |
| Trade List | All trades, export as CSV |
| Symbol Performance | Per market |
| Chart | Equity, long equity, short equity, drawdown, both together, result per day, trade analysis |
| Time Analysis | Per time of day |

## Why he needs it

- "If there is no measurement, there is no improvement" `[LQvv5xgy_ik 30:56]`.
- With time analysis he found that London was not worth it for him `[0KyIEdvVKMQ 20:18]`.

## Build it

- [ ] All results in **R** and in money
- [ ] Per setup: number, win rate, average win, average loss, expectancy, profit factor, longest losing streak, drawdown
- [ ] Per hour, weekday, market, long and short, with and against the bias
- [ ] "Followed the plan" yes or no, and the cost of all trades outside the plan
- [ ] Fewer than 30 trades: show the warning "too few trades to judge" (**mine**)
- [ ] Automatic screenshot at entry and exit
- [ ] Fields of the journal: [07](../07-mindset-and-routine.md#journal)

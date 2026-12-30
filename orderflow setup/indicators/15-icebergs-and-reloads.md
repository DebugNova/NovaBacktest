# Icebergs and reloads

**In one sentence:** two ways in which large players show themselves in the order book.
**Data:** level 2 for reloads. Exact icebergs need order by order data. **Priority:** reload must for F09, iceberg later.

## Reload: fresh orders behind the move

![Drawing](../images/book-bid-reload.jpg)
*Suddenly 110 contracts at 98 `[FawPrRUGNpk 9:37]`.*

![Real reload](../images/setups/F09-3-break-and-reload.jpg)
*Live: big buyers eat the wall at 27,905, and at the same time a fresh white band stands at 27,900 `[FawPrRUGNpk 29:15]`.*

| Question | Good sign | Bad sign |
|---|---|---|
| When? | At the same moment as the aggressive orders | Minutes later |
| Where? | A few ticks behind price | Far away |
| Does it stay? | Until price tests it | Disappears when price comes close, possible spoofing |

## Iceberg: hidden size

![Drawing](../images/book-iceberg.jpg)
*Eight contracts visible, refilled again and again `[FawPrRUGNpk 10:21]`.*

**His example: someone sells into a rise**

![Overview](../images/tools/iceberg-1-overview.jpg)
*1. The market rises. Pink markers = detected icebergs `[FawPrRUGNpk 21:27]`.*

![Three sells](../images/tools/iceberg-2-three-sells.jpg)
*2. Several icebergs of the same seller. The label is not explained `[FawPrRUGNpk 22:27]`.*

![Filled](../images/tools/iceberg-3-filled.jpg)
*3. The third one stops the market. The visible wall above is never reached `[FawPrRUGNpk 22:52]`.*

![Buy side](../images/tools/iceberg-4-buy.jpg)
*4. The same on the buy side: price turns before the visible wall below `[FawPrRUGNpk 23:15]`.*

**What to learn:** do not wait stubbornly for the visible wall. If price stops before it and big trades are absorbed, somebody was
faster.

## Build it

Rules: [file 10, order book](../10-indicator-formulas.md#order-book).

- [ ] Reload marker: small arrow at the fresh level, with size and age
- [ ] Marker disappears when the orders are cancelled, and this is logged as "possible spoof"
- [ ] Iceberg guess: at one price at least 3 times more was traded than was ever visible, and price did not pass (**mine**, to test)
- [ ] Always call it a guess in the app, level 2 cannot prove it

"""Draws the setup diagrams F01 to F09, long and short, each with a look-alike that is not valid.
Run: python setups.py       Writes to ../images/diagrams"""
import math, os
from canvas import *

OUTDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "images", "diagrams")


def bell(lo, hi, poc, width, step=1, extra=()):
    """Smooth made up volume profile."""
    d = {}
    p = lo
    while p <= hi:
        v = math.exp(-((p - poc) / width) ** 2) + .06
        for q, w, k in extra: v += k * math.exp(-((p - q) / w) ** 2)
        d[p] = v
        p += step
    return d


def walk(points, per=1, wick=.6):
    """Candles through the given closing prices."""
    rows, last = [], points[0]
    for k, p in enumerate(points[1:]):
        w = wick * (1 + (k * 7 % 5) / 5)
        rows.append((last, max(last, p) + w, min(last, p) - w * .9, p))
        last = p
    return rows


def frame(code, title, short, rules, bad):
    """Page with chart on the left, wrong case on the right and the rules below."""
    c = Canvas(1600, 960)
    c.text(24, 30, f"{code}  {title}", 25, "#FFFFFF", True)
    c.text(24, 58, "SHORT" if short else "LONG", 17, DOWN if short else UP, True)
    c.text(100, 58, "Diagram drawn by code, not a real chart", 14, DIM)
    c.text(1100, 58, "NOT VALID", 17, DOWN, True)
    c.text(1200, 58, "looks similar, do not take it", 14, DIM)
    y = 706
    c.line(24, 690, 1576, 690, "#2A3142", 1)
    col, x, y0 = 0, 24, y
    for tag, long_, short_ in rules:
        c.tag(x + 24, y + 9, tag)
        end = c.wrap(x + 56, y, short_ if short else long_, 440, 14.5)
        y = max(y + 26, end + 6)
        if y > 915 and col == 0: col, x, y = 1, 548, y0
    c.text(1100, 712, "Why not", 15, DOWN, True)
    c.wrap(1100, 730, bad[1] if short else bad[0], 470, 14.5)
    return c


def main_panel(c, lo, hi, n, flip): return Panel(c, 24, 80, 1050, 596, lo, hi, n, flip)
def bad_panel(c, lo, hi, n, flip): return Panel(c, 1100, 80, 476, 596, lo, hi, n, flip)


def plan(p, i0, i1, entry, stop, target, size=13):
    """Entry, stop and target like a position tool."""
    p.c.box(p.X(i0 - .5), p.Y(entry), p.X(i1 - .5), p.Y(target), UP, alpha=.13)
    p.c.box(p.X(i0 - .5), p.Y(entry), p.X(i1 - .5), p.Y(stop), DOWN, alpha=.18)
    for v, col, t in ((target, UP, "Target"), (entry, ENTRY, "Entry"), (stop, DOWN, "Stop")):
        p.c.line(p.X(i0 - .5), p.Y(v), p.X(i1 - .5), p.Y(v), col, 2)
        p.c.text(p.X(i1 - .5) - 5, p.Y(v) + (-10 if (v > entry) != p.flip or v == entry else 11), t, size, col, True, "rm")


RANGE = [110, 116, 112, 106, 101.5, 107, 113, 117.5, 114, 117, 119]
VAH, PC, VAL_ = 117, 113, 106


def ivb_base(p, bubbles=False):
    p.candles(walk(RANGE), 3)
    p.level(120, 3, 34, LEVEL, None); p.level(100, 3, 34, LEVEL, None); p.level(110, 3, 34, DIM, None, 3, width=1)
    p.profile(bell(100, 120, 113, 5), 0, 95, (VAL_, VAH), PC)
    p.c.line(p.X(12.6), p.y + 4, p.X(12.6), p.y + p.h - 4, DIM, 1.2, 4)


def f01(short, second=False):
    code = "F02" if second else "F01"
    if not second:
        rules = [("R1", *["High and low of 9:30 to 10:00 New York. Wait until 10:00."] * 2),
                 ("R2", *["Volume profile over exactly this range: VAH, POC, VAL."] * 2),
                 ("R3", "A candle closes above the range high.", "A candle closes below the range low."),
                 ("R4", "Price comes back into the zone from POC to VAH.", "Price comes back into the zone from POC to VAL."),
                 ("R5", "Buy in the zone.", "Sell in the zone."),
                 ("R6", "Cancelled when a candle closes below the VAL.", "Cancelled when a candle closes above the VAH."),
                 ("R7", "Target 1: Protection, about high + 0.63 x range.", "Target 1: Protection, about low - 0.63 x range."),
                 ("R8", "Target 2: Ext. Avg, about high + 1.59 x range. Strong days only.", "Target 2: Ext. Avg, about low - 1.59 x range. Strong days only.")]
        bad = ("After the break a candle closes below the value area low. The breakout has failed. Do not buy, look at F03 instead.",
               "After the break a candle closes above the value area high. The breakout has failed. Do not sell, look at F03 instead.")
    else:
        rules = [("R1", "Setup F01 is active: break up and pullback into POC to VAH.", "Setup F01 is active: break down and pullback into POC to VAL."),
                 ("R2", "Trigger A: big sellers in the zone, but no progress (absorbed).", "Trigger A: big buyers in the zone, but no progress (absorbed)."),
                 ("R3", "Trigger B: sellers dry up, then big buyers in the body of a candle.", "Trigger B: buyers dry up, then big sellers in the body of a candle."),
                 ("R4", "Entry in the zone (A) or on the break of the small high (B).", "Entry in the zone (A) or on the break of the small low (B)."),
                 ("R6", "Stop below the zone.", "Stop above the zone."),
                 ("R7", "Target 1:2.5 to 1:3, a rest runs to Protection.", "Target 1:2.5 to 1:3, a rest runs to Protection.")]
        bad = ("The big sellers are in the body and the candle closes at its low, below the zone. They were rewarded, not absorbed. No long.",
               "The big buyers are in the body and the candle closes at its high, above the zone. They were rewarded, not absorbed. No short.")
    c = frame(code, "IVB model 2, with order flow trigger" if second else "IVB model 1, break and retest with profile", short, rules, bad)
    hi = 140 if second else 156
    p = main_panel(c, 96, hi, 34, short)
    ivb_base(p)
    seq = [119, 123, 126, 124.5, 127, 123, 119, 116, 117.5, 122, 126, 130, 128, 131.5, 133]
    p.candles(walk(seq), 13)
    p.zone(PC, VAH, 13, 25)
    lab = ("VAL", "VAH", "Range low", "Range high") if short else ("VAH", "VAL", "Range high", "Range low")
    p.text(9.2, 120, lab[2], 13, LEVEL, True, "lm", 0, -10 if not short else 10)
    p.text(9.2, 100, lab[3], 13, LEVEL, True, "lm", 0, 11 if not short else -11)
    p.text(24.6, 117, lab[0], 12, "#9DBBFF", True, "lm", 0, -1); p.text(24.6, 113, "POC", 12, "#F39BFF", True); p.level(106, 13, 25, "#8FA4C8", None, 4); p.text(24.6, 106, lab[1], 12, "#8FA4C8", True)
    sg = "-" if short else "+"
    p.level(132.6, 13, 34, UP, f"Protection  {sg}0.63 x range", 0, "left" if second else "right")
    if not second: p.level(151.8, 13, 34, UP, f"Ext. Avg  {sg}1.59 x range", 7)
    p.text(12.9, 98 if not second else 97.4, "10:00", 12, DIM)
    if not second:
        for t, i, q, dx, dy in (("R1", 5, 98, 0, 0), ("R2", 1, 122.5, 0, 0), ("R3", 13, 127.5, 0, 0), ("R4", 20, 111, 0, 0), ("R5", 21.4, 116, 22, 14 if not short else -14), ("R6", 27, 106, 0, 0), ("R7", 15, 136, 0, 0), ("R8", 15, 148.5, 0, 0)): p.tag(i, q, t, dx, dy)
        p.arrow(21, 108.5, 20.4, 114.6, ENTRY)
    else:
        p.bubble(19, 115.8, 85, False); p.bubble(20, 114.2, 72, False); p.bubble(21, 120.5, 110, True)
        plan(p, 21, 33, 117.6, 111.5, 132.6)
        for t, i, q in (("R1", 14, 130), ("R2", 18, 112), ("R3", 21.2, 125.4), ("R4", 23.6, 119.4), ("R6", 23.6, 110.3), ("R7", 27, 135.4)): p.tag(i, q, t)
    b = bad_panel(c, 96, hi, 16, short)
    b.zone(PC, VAH, 0, 16); b.level(120, 0, 16, LEVEL, None); b.level(106, 0, 16, "#8FA4C8", lab[1], 4)
    if not second:
        b.candles(walk([116, 119, 123, 125, 122, 118, 114, 109, 104, 101, 103, 99.5]), 1); b.c.circle(b.X(8), b.Y(105), 26, BG, DOWN, .25)
    else:
        b.candles(walk([122, 125, 126, 122, 118, 116, 110, 107, 104.5]), 2); b.bubble(7, 113, 95, False); b.bubble(8, 108.6, 80, False)
    return c


def f03(long_):
    flip = long_       # drawn as a short at the top, the long is the mirror
    rules = [("R1", "Value area low, range low or session low that matters.", "Value area high, range high or session high that matters."),
             ("R2", "Price trades below it, big sellers appear.", "Price trades above it, big buyers appear."),
             ("R3", "The sellers get no result: punch to the wall.", "The buyers get no result: punch to the wall."),
             ("R4", "Price is back inside.", "Price is back inside."),
             ("R5", "Big buyers and price follows: rewarded effort.", "Big sellers and price follows: rewarded effort."),
             ("R6", "Entry on the return to the failed level.", "Entry on the return to the failed level."),
             ("R7", "Stop below the failed low.", "Stop above the failed high."),
             ("R8", "Target: the other side of the value area.", "Target: the other side of the value area.")]
    bad = ("Price stays below the level and builds volume there. The new prices are accepted. This is a trend, not a failed auction.",
           "Price stays above the level and builds volume there. The new prices are accepted. This is a trend, not a failed auction.")
    c = frame("F03", "Failed auction back into value", not long_, rules, bad)
    p = main_panel(c, 92, 130, 34, flip)
    p.profile(bell(98, 122, 109, 6), 0, 110, (102, 117), 109)
    a, z = ("VAL", "VAH") if long_ else ("VAH", "VAL")
    p.level(117, 0, 34, LEVEL, a); p.level(102, 0, 34, LEVEL, z)
    p.candles(walk([106, 110, 107, 112, 109, 114, 111, 115, 118.5, 121.5, 123, 121, 118, 115.5, 111, 108.5, 111.5, 114.5, 116.2, 113, 110, 107, 108.5, 105, 102.6]), 4)
    p.bubble(13, 124.6, 145, True); p.bubble(14, 123.4, 90, True); p.bubble(18, 112.8, 120, False)
    plan(p, 22, 33, 116, 125.6, 102.3)
    for t, i, q in (("R1", 6, 119), ("R2", 11, 121.8), ("R3", 15.4, 126.6), ("R4", 17, 119), ("R5", 16.4, 111), ("R6", 21.4, 118.6), ("R7", 24, 127.4), ("R8", 24, 100.4)): p.tag(i, q, t)
    b = bad_panel(c, 92, 130, 16, flip)
    b.level(117, 0, 16, LEVEL, a); b.level(102, 0, 16, LEVEL, z)
    b.candles(walk([111, 114, 117.5, 121, 119.5, 122, 120.5, 123, 121, 124, 122, 125.5, 124]), 2)
    b.profile(bell(118, 126, 122, 2.4), 0, 70, (120, 124), 122)
    return c


def f04(long_):
    flip = long_
    rules = [("R1", "Yesterday's value area and POC are higher than the day before.", "Yesterday's value area and POC are lower than the day before."),
             ("R2", "Location: thin area below yesterday's value area low.", "Location: thin area above yesterday's value area high."),
             ("R3", "Better if a low volume node (LVN) lies there.", "Better if a low volume node (LVN) lies there."),
             ("R4", "Trigger: big sellers absorbed, then buyers with result.", "Trigger: big buyers absorbed, then sellers with result."),
             ("R5", "Stop behind the zone.", "Stop behind the zone."),
             ("R6", "Target: value area high, then new highs.", "Target: value area low, then new lows."),
             ("R7", "Risk free when buyers add and the candle has a strong result.", "Risk free when sellers add and the candle has a strong result.")]
    bad = ("Price closes below the zone and stays there. Value is moving down again, so the long bias is over. One failed trade after such a shift is normal.",
           "Price closes above the zone and stays there. Value is moving up again, so the short bias is over. One failed trade after such a shift is normal.")
    c = frame("F04", "Value area retest in the direction of the bias", not long_, rules, bad)
    p = main_panel(c, 78, 142, 34, flip)
    p.profile(bell(112, 138, 126, 6), 1, 130, (120, 132), 126)
    p.profile(bell(90, 121, 101, 5.5, extra=((118, 2, .22),)), 7, 130, (95, 107), 101)
    p.text(1, 140.5, "Day 1", 14, DIM, True); p.text(7, 123.5, "Day 2 = yesterday", 14, DIM, True)
    a, z = ("VAL", "VAH") if long_ else ("VAH", "VAL")
    p.level(107, 7, 34, LEVEL, a); p.level(95, 7, 34, LEVEL, z); p.zone(107, 114, 11.4, 30)
    p.level(112, 7, 12.5, "#C9B458", "LVN", 3, "left")
    p.c.line(p.X(13), p.y + 4, p.X(13), p.y + p.h - 4, DIM, 1.2, 4); p.text(13.2, 80 if not flip else 80, "Today", 14, DIM, True)
    p.candles(walk([98, 101, 99, 103, 105, 108.5, 110.5, 109, 105, 101, 103, 98, 95, 92, 89]), 14)
    p.bubble(18, 111, 72, True); p.bubble(19, 113, 62, True); p.bubble(21, 107, 60, False); p.bubble(22, 102.5, 61, False)
    plan(p, 22, 33, 108, 116, 95)
    for t, i, q in (("R1", 10.4, 101), ("R2", 13, 116.2), ("R3", 9.4, 115), ("R4", 17, 116.4), ("R5", 24, 118.2), ("R6", 24, 92.6), ("R7", 20.4, 99.5)): p.tag(i, q, t)
    b = bad_panel(c, 78, 142, 16, flip); b.zone(107, 114, 0, 16); b.level(107, 0, 16, LEVEL, a)
    b.candles(walk([99, 103, 106, 110, 113, 117, 115.5, 119, 118, 122, 125]), 2); b.bubble(5, 111.5, 85, True); b.bubble(6, 115, 90, True)
    return c


def f05(long_):
    flip = long_
    rules = [("R1", "Trend: price left a value area and was accepted higher.", "Trend: price left a value area and was accepted lower."),
             ("R2", "Fixed profile with delta over the last up swing, A to B.", "Fixed profile with delta over the last down swing, A to B."),
             ("R3", "Zone: strongest buy delta and big buy trades.", "Zone: strongest sell delta and big sell trades."),
             ("R4", "Better if the value area low lies there too.", "Better if the value area high lies there too."),
             ("R6", "Trigger: sellers absorbed, big buyers appear.", "Trigger: buyers absorbed, big sellers appear."),
             ("R7", "Entry at the zone.", "Entry at the zone."), ("R8", "Stop below the zone.", "Stop above the zone."),
             ("R9", "Target: the last high, 1:3 to 1:5.", "Target: the last low, 1:3 to 1:5.")]
    bad = ("Big sellers sit in the body and price closes through the zone. The buyers no longer defend it. The zone is used up.",
           "Big buyers sit in the body and price closes through the zone. The sellers no longer defend it. The zone is used up.")
    c = frame("F05", "Delta zone of the last swing", not long_, rules, bad)
    p = main_panel(c, 84, 140, 36, flip)
    p.candles(walk([134, 135, 131, 126, 120, 115, 117, 110, 104, 99, 95, 98, 101, 99, 105, 109, 113, 117, 120.5, 119, 113, 108, 110, 104, 99, 95]), 9)
    vol = bell(94, 134, 104, 6, extra=((119, 3, .55),))
    p.profile(vol, 5, 105, (99, 121), 104)
    for q in range(94, 135):                                            # delta on the left of the profile
        d = .08 + .24 * math.sin(q * 1.7) + 1.0 * math.exp(-((q - 120) / 1.8) ** 2)      # above zero: the side of the swing
        x = p.X(4.5); w = 95 * abs(d) / 1.3
        ys = sorted((p.Y(q - .5), p.Y(q + .5)))
        p.c.box(x - w, ys[0] + .5, x, ys[1] - .5, DOWN if (d > 0) != flip else UP)
    p.c.text(p.X(4.5) - 8, p.y + 14 if not flip else p.y + p.h - 14, "Delta", 13, DIM, True, "rm"); p.c.text(p.X(4.5) + 8, p.y + 14 if not flip else p.y + p.h - 14, "Volume", 13, DIM, True)
    p.zone(118, 123, 4, 34); p.text(9.2, 137.8, "A", 17, "#FFFFFF", True, "mm"); p.text(18.6, 92, "B", 17, "#FFFFFF", True, "mm")
    p.bubble(12, 122.5, 95, False); p.bubble(26, 121.6, 70, True); p.bubble(27, 122.6, 64, True); p.bubble(28, 116, 105, False)
    plan(p, 28.6, 35.5, 119.5, 125, 95)
    for t, i, q in (("R1", 14, 130), ("R2", 1.2, 132), ("R3", 1.2, 125), ("R4", 6.4, 125.6), ("R6", 25, 126), ("R7", 29.2, 121.4), ("R8", 29.4, 127), ("R9", 29.4, 92.8)): p.tag(i, q, t)
    b = bad_panel(c, 84, 140, 16, flip); b.zone(118, 123, 0, 16)
    b.candles(walk([99, 104, 108, 113, 117, 121, 126, 125, 129, 132]), 3); b.bubble(8, 119.5, 90, True); b.bubble(9, 124, 110, True)
    return c


def f06(long_):
    flip = long_
    rules = [("R1", "Clear range, POC in the middle.", "Clear range, POC in the middle."),
             ("R2", "CVD rises while price is flat: hidden buying.", "CVD falls while price is flat: hidden selling."),
             ("R3", "First candle outside with big buy trades and a result.", "First candle outside with big sell trades and a result."),
             ("R4", "Entry with this candle.", "Entry with this candle."), ("R5", "Stop back inside the range.", "Stop back inside the range."),
             ("R6", "Stop to break even when buyers push again.", "Stop to break even when sellers push again."),
             ("R7", "Add at each new confirmation, only with open profit.", "Add at each new confirmation, only with open profit."),
             ("R8", "Exit when big trades have no more result.", "Exit when big trades have no more result.")]
    bad = ("The breakout has no big trades, CVD does not support it, and price returns inside. In long compression this happens again and again.",
           "The breakout has no big trades, CVD does not support it, and price returns inside. In long compression this happens again and again.")
    c = frame("F06", "Momentum with big trades", not long_, rules, bad)
    p = Panel(c, 24, 80, 1050, 420, 72, 126, 34, flip); q = Panel(c, 24, 508, 1050, 168, 0, 100, 34, flip)
    c.text(34, 524, "CVD", 14, DIM, True)
    p.profile(bell(105, 121, 113, 4.5), 0, 85, (108, 118), 113); p.level(121, 0, 16, LEVEL, None); p.level(105, 0, 34, LEVEL, None)
    p.candles(walk([113, 118, 114, 119.5, 116, 109, 112, 107, 111, 115, 110, 113, 107.5, 101.5, 103, 97, 91, 93.5, 88, 84, 86, 81.5, 83, 80.5, 82.5, 81]), 3)
    cv = [92, 90, 86, 88, 82, 78, 80, 74, 70, 72, 66, 62, 57, 47, 46, 38, 30, 31, 24, 18, 20, 13, 12, 9, 10, 8]
    c.path([(q.X(3 + k), q.Y(v)) for k, v in enumerate(cv)], "#C9B458", 2.4)
    p.bubble(15, 104, 130, False); p.bubble(18, 93.5, 95, False); p.bubble(21, 86, 88, False); p.bubble(24, 80, 80, False); p.bubble(26, 79.5, 92, False)
    plan(p, 16, 22, 101.8, 108, 84)
    for i, s in ((18.8, 98.5), (21.8, 90.5)): p.level(s, i, i + 5, DOWN, "trailed stop", 5)
    for t, i, r in (("R1", 7, 123.3), ("R3", 14, 101), ("R4", 17, 103.6), ("R5", 17, 110), ("R6", 24.6, 98.5), ("R7", 19.6, 92.6), ("R8", 27, 85.6)): p.tag(i, r, t)
    q.tag(9, 88, "R2")
    b = bad_panel(c, 72, 126, 16, flip); b.level(121, 0, 16, LEVEL, None); b.level(105, 0, 16, LEVEL, None)
    b.candles(walk([113, 109, 106, 103, 107, 112, 116, 111, 107, 102.5, 106.5, 111, 109]), 2)
    return c


def f07(short):
    rules = [("R1", "Chart: NQ, 40 range candles.", "Chart: NQ, 40 range candles."),
             ("R2", "Bias long. Ignore the zones of the sellers.", "Bias short. Ignore the zones of the buyers."),
             ("R3", "A buy zone appears.", "A sell zone appears."), ("R4", "Entry at the first return to the zone.", "Entry at the first return to the zone."),
             ("R5", "Stop below the zone.", "Stop above the zone."), ("R6", "Half out at 50% of the way, the rest to 1:3.", "Half out at 50% of the way, the rest to 1:3."),
             ("R7", "Exit when an opposite zone appears.", "Exit when an opposite zone appears.")]
    bad = ("Second return to the same zone, and the last zones show sellers. The path of least resistance has changed. No trade.",
           "Second return to the same zone, and the last zones show buyers. The path of least resistance has changed. No trade.")
    c = frame("F07", "Effort zone retest (secret indicator, substitute needed)", short, rules, bad)
    p = main_panel(c, 94, 146, 36, short)
    seq = [98, 100, 99, 102, 105, 108, 111, 114, 113, 116, 114, 111, 108.5, 110, 113, 116, 119, 117, 121, 124, 127, 126, 129, 131, 129.5, 132.5, 135, 134, 137, 139.5, 138, 141]
    g, r = (UP, "#7A3FE0") if not short else (DOWN, "#7A3FE0")
    p.zone(105, 109, 5, 14.5, g); p.zone(114.5, 118, 9, 13, r, .2); p.zone(119, 122.5, 19, 27, g)
    p.candles(walk(seq, wick=.4), 2)
    m = []; k = seq[0]
    for v in seq: k += (v - k) * .22; m.append(k)
    c.path([(p.X(1.5 + i), p.Y(v)) for i, v in enumerate(m)], "#C9CDD8", 1.6)
    plan(p, 14.5, 34, 109, 104, 124); p.level(116.5, 14.5, 34, "#8FD3C8", "half out", 5)
    for t, i, q in (("R1", 1.5, 143), ("R2", 11, 120), ("R3", 7, 103.4), ("R4", 13.6, 106.6), ("R5", 16, 102.4), ("R6", 16, 126)): p.tag(i, q, t)
    b = bad_panel(c, 94, 146, 16, short); b.zone(105, 109, 0, 16, g, .15); b.zone(117, 120, 5, 10, r, .22); b.zone(112, 115, 9, 14, r, .22)
    b.candles(walk([118, 113, 109, 113, 118, 120, 116, 113, 114.5, 110, 106, 103, 100], wick=.4), 1)
    return c


def f08(short):
    rules = [("R1", "Chart: NQ, 80 range, a profile for every candle.", "Chart: NQ, 80 range, a profile for every candle."),
             ("R3", "Zone from the last buy swing: delta peak to value area low.", "Zone from the last sell swing: delta peak to value area high."),
             ("R4", "POCs still move down: wait.", "POCs still move up: wait."),
             ("R5", "POC moves up and the close is above the last value area high.", "POC moves down and the close is below the last value area low."),
             ("R6", "Entry at the close, or on the test.", "Entry at the close, or on the test."), ("R7", "Stop below the low of this candle.", "Stop above the high of this candle."),
             ("R8", "Target 1:2.", "Target 1:2.")]
    bad = ("The candle is green, but its POC is lower than before and it does not close above the last value area high. Sellers are still in control.",
           "The candle is red, but its POC is higher than before and it does not close below the last value area low. Buyers are still in control.")
    c = frame("F08", "Candle framing, change of flow", short, rules, bad)
    p = main_panel(c, 84, 156, 11, short)

    def framed(pn, i, lo, up, poc, k=1.0):
        hi, x = lo + 20, pn.X(i) - 30
        col = pn.up(up)
        c.line(x, pn.Y(lo), x, pn.Y(hi), col, 1.6); a, b_ = (lo + 3, hi) if up else (lo, hi - 3)
        c.box(x - 6, pn.Y(a), x + 6, pn.Y(b_), None, col, 2); c.box(x - 6, pn.Y(a), x + 6, pn.Y(b_), col, alpha=.35)
        rows = bell(lo, hi, poc, 4.6); m = max(rows.values())
        for q, v in rows.items():
            y0, y1 = sorted((pn.Y(q - .5), pn.Y(q + .5)))
            c.box(x + 10, y0 + 1, x + 10 + 52 * k * v / m, y1 - 1, "#FFFFFF" if q == poc else "#5C6579")
        v0, v1 = poc - 5, poc + 5
        for q in (v0, v1): c.line(x + 6, pn.Y(q), x + 78, pn.Y(q), "#C9CDD8", 1.2, 4)
        return x
    p.zone(104, 116, 0, 11)
    data = [(112, True, 124), (124, True, 136), (128, False, 134), (118, False, 125), (108, False, 115), (101, False, 108), (98, True, 104), (105, True, 117), (118, True, 131), (128, True, 140)]
    for i, (lo, up, poc) in enumerate(data): framed(p, i, lo, up, poc)
    c.path([(p.X(i) + 12, p.Y(d[2])) for i, d in enumerate(data)], POC, 1.6)
    c.text(p.X(8.4), p.Y(150 if not short else 150), "magenta line = POC of each candle", 13, "#F39BFF", True, "mm")
    plan(p, 8, 11, 124.6, 104.4, 152)
    for t, i, q in (("R1", 0, 107), ("R3", 1.6, 106.6), ("R4", 4.6, 131), ("R5", 7, 129.6), ("R6", 8.4, 121.6), ("R7", 8.4, 101.8), ("R8", 9.6, 154)): p.tag(i, q, t)
    b = bad_panel(c, 84, 156, 5, short); b.zone(104, 116, 0, 5)
    for i, (lo, up, poc) in enumerate([(122, False, 129), (112, False, 119), (103, False, 110), (99, True, 105)]): framed(b, i, lo, up, poc)
    return c


def f09(short):
    rules = [("R1", "Bias long from profile, IVB or VWAP.", "Bias short from profile, IVB or VWAP."), ("R2", "A clear wall of sell orders above price.", "A clear wall of buy orders below price."),
             ("R3", "Big buyers eat the wall.", "Big sellers eat the wall."), ("R4", "Fresh buy orders appear behind the move at the same time.", "Fresh sell orders appear behind the move at the same time."),
             ("R5", "Entry on the retest.", "Entry on the retest."), ("R6", "Stop below the fresh orders.", "Stop above the fresh orders."),
             ("R7", "Target: next wall.", "Target: next wall."), ("R8", "Break even at the first wall.", "Break even at the first wall.")]
    bad = ("The wall is eaten, but no fresh orders appear below. Nobody supports the move, only aggressive buyers. Price falls back.",
           "The wall is eaten, but no fresh orders appear above. Nobody supports the move, only aggressive sellers. Price rises back.")
    c = frame("F09", "Heatmap, break and protect", short, rules, bad)
    p = main_panel(c, 88, 142, 60, short); b = bad_panel(c, 88, 142, 30, short)
    import random
    rnd = random.Random(4)

    def book(pn, path, walls, n):
        c.box(pn.x + 1, pn.y + 1, pn.x + pn.w - 1, pn.y + pn.h - 1, "#050505")
        for q in range(89, 142):                      # weak background liquidity
            i = 0
            while i < n:
                w = rnd.randint(4, 12); j = min(n, i + w)
                for k in range(i, j):
                    ask = q > path[k]; red = ask != short; f = rnd.random() * .22
                    c.box(pn.X(k - .5), pn.Y(q + .5), pn.X(k + .5), pn.Y(q - .5), "#%02x%02x%02x" % ((int(40 + 90 * f), 0, 0) if red else (int(26 + 90 * f),) * 3), alpha=.8) if f > .1 else None
                i = j
        for q, i0, i1, ask in walls:
            red = ask != short
            c.box(pn.X(i0 - .5), pn.Y(q + .6), pn.X(i1 - .5), pn.Y(q - .6), "#D31818" if red else "#D8D8D8")
        c.path([(pn.X(k), pn.Y(v)) for k, v in enumerate(path)], "#FFFFFF", 1.8)

    def line(points, n):
        out = []
        for (a, x), (e, y) in zip(points, points[1:]):
            for k in range(a, e): out.append(x + (y - x) * (k - a) / (e - a) + rnd.uniform(-.5, .5))
        return (out + [points[-1][1]] * n)[:n]
    path = line([(0, 99), (6, 103), (12, 100), (18, 107), (22, 105), (27, 111.2), (31, 116), (34, 119), (40, 112.6), (43, 113.4), (50, 122), (59, 129.4)], 60)
    book(p, path, [(112, 0, 29, True), (130, 0, 60, True), (138, 20, 60, True), (97, 0, 60, False), (109.5, 30, 60, False)], 60)
    for i, s in ((26, 45), (28, 120), (30, 70), (32, 55)): p.bubble(i, path[i], s, True, .95)
    for i, s in ((38, 40), (40, 52)): p.bubble(i, path[i], s, False, .9)
    p.bubble(46, path[46], 80, True)
    plan(p, 42, 59, 113, 107.6, 129.4)
    n1, n2 = ("buy wall", "fresh sell orders") if short else ("sell wall", "fresh buy orders")
    p.text(1, 112, n1, 13, "#FFFFFF", True, "lm", 0, 13 if not short else -13); p.text(46, 109.5, n2, 13, "#FFFFFF", True, "lm", 0, -13 if not short else 13)
    p.text(1, 130, "next wall", 13, "#FFFFFF", True, "lm", 0, 13 if not short else -13)
    for t, i, q in (("R2", 10, 114.4), ("R3", 25.6, 115.4), ("R4", 34, 107), ("R5", 41, 116), ("R6", 44, 105.4), ("R7", 45, 127.4)): p.tag(i, q, t)
    q2 = line([(0, 101), (5, 105), (10, 104), (15, 112.5), (19, 116.5), (23, 110), (27, 104), (30, 100)], 30)
    book(b, q2, [(112, 0, 15, True), (130, 0, 30, True), (97, 0, 30, False)], 30)
    b.bubble(14, q2[14], 110, True, .9); b.bubble(17, q2[17], 60, True, .9); b.bubble(24, q2[24], 75, False, .9)
    b.text(17.5, 108, "empty", 13, "#FFFFFF", True)
    return c


if __name__ == "__main__":
    os.makedirs(OUTDIR, exist_ok=True)
    for code, fn in dict(F01=lambda s: f01(s), F02=lambda s: f01(s, True), F03=lambda s: f03(not s), F04=lambda s: f04(not s), F05=lambda s: f05(not s),
                         F06=lambda s: f06(not s), F07=f07, F08=f08, F09=f09).items():
        for short in (False, True):
            fn(short).save(os.path.join(OUTDIR, f"{code}-{'short' if short else 'long'}.png"))
    print("done")

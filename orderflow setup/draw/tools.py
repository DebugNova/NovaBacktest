"""Draws the reference pictures of the tools: this is how the own app should look.
All numbers come from invented trades, calculated with the code in ../10-indicator-formulas.md.
Run: python tools.py       Writes to ../images/diagrams       (Windows needs the package tzdata)"""
import math, os, random, re
from canvas import *

HERE = os.path.dirname(os.path.abspath(__file__))
OUTDIR = os.path.join(HERE, "..", "images", "diagrams")
src = open(os.path.join(HERE, "..", "10-indicator-formulas.md"), encoding="utf8").read()
exec("\n".join(re.findall(r"```python\n(.*?)```", src, re.S)))          # Trade, Bar, profile, value_area, vwap, ...
BUY, SELL = "#1B8F3A", "#7A3FE0"


def tape(legs, seed=3, step_ms=400, start=0):
    """legs: (number of trades, ticks to move, share of aggressive buyers)."""
    r, p, t, out = random.Random(seed), start, 0, []
    for n, move, buy in legs:
        a = p
        for k in range(n):
            want = a + move * (k + 1) / n
            p += (1 if p < want - r.random() * 3 else -1 if p > want + r.random() * 3 else r.choice((-1, 0, 0, 1)))
            t += r.randint(1, 2 * step_ms)
            big = r.random() < .012
            out.append(Trade(t, p, r.randint(25, 70) if big else r.choice((1, 1, 1, 2, 2, 3, 4, 6)), 1 if r.random() < buy else -1))
    return out


def head(c, title, sub):
    c.text(24, 30, title, 25, "#FFFFFF", True); c.text(24, 59, sub, 14.5, DIM)


def note(c, x, y, x1, y1, s, w=230, col="#FFE08A"):
    """Explanation with a line to the thing that is meant."""
    c.line(x if x1 < x else min(x + w, x1), y + 9, x1, y1, col, 1.2)
    c.circle(x1, y1, 3, col, alpha=1)
    n = 0; row = ""; rows = []
    for word in s.split():
        if c.width((row + " " + word).strip(), 13.5) > w - 12: rows.append(row); row = word
        else: row = (row + " " + word).strip()
    rows.append(row)
    c.box(x, y - 6, x + w, y + 18 * len(rows) + 4, "#222B40", "#4A587A", 1, r=5)
    for k, t in enumerate(rows): c.text(x + 7, y + 8 + 18 * k, t, 13.5, "#F3F5FA")


def cell(c, x, y, w, h, s, bg, fg="#111111", bold=False, size=13):
    c.box(x, y, x + w, y + h, bg, "#0D111B", .7); c.text(x + w / 2, y + h / 2, s, size, fg, bold, "mm")


def mix(a, b, k):
    k = max(0, min(1, k)); a, b = rgb(a), rgb(b)
    return "#%02x%02x%02x" % tuple(int(a[i] + (b[i] - a[i]) * k) for i in range(3))


FB = tape([(150, 5, .62), (150, 3, .74), (150, 1, .72), (150, -4, .3), (150, 5, .7)], 11)
def five(): return [b for b in time_bars(FB, 1)][:5]


def footprint():
    c = Canvas(1600, 1080); head(c, "Footprint: four display styles of the same candles", "Left number = aggressive sellers, right number = aggressive buyers. Yellow frame = POC of the candle. Imbalances are printed bold.")
    bars = five(); lo, hi = min(b.low for b in bars), max(b.high for b in bars); H = 24
    for s, (name, x0, y0) in enumerate((("1  Bid x Ask", 30, 110), ("2  Delta", 820, 110), ("3  Volume as bars", 30, 600), ("4  Delta and volume", 820, 600))):
        c.text(x0, y0 - 14, name, 17, "#FFFFFF", True)
        top = y0 + 10
        for k, b in enumerate(bars):
            x = x0 + 22 + k * 146
            Y = lambda p: top + (hi - p) * H
            col = UP if b.close >= b.open else DOWN
            c.line(x, Y(b.high), x, Y(b.low) + H, col, 1.6); c.box(x - 4, Y(max(b.open, b.close)), x + 4, Y(min(b.open, b.close)) + H, col)
            tot = {p: b.bid.get(p, 0) + b.ask.get(p, 0) for p in range(b.low, b.high + 1)}; m = max(tot.values()); poc = max(tot, key=tot.get)
            imb = imbalances(b, 3, 10)
            for p, v in tot.items():
                y, sell, buy = Y(p), b.bid.get(p, 0), b.ask.get(p, 0); d = buy - sell
                if s == 0:
                    cell(c, x + 10, y, 54, H, f"{sell:.0f}", mix("#E4E4E4", SELL, sell / m * 1.1 if sell > buy else 0), "#FFFFFF" if sell > buy and sell / m > .45 else "#111111" if imb.get(p) != -1 else "#B000B0", imb.get(p) == -1)
                    cell(c, x + 64, y, 54, H, f"{buy:.0f}", mix("#E4E4E4", BUY, buy / m * 1.1 if buy > sell else 0), "#FFFFFF" if buy > sell and buy / m > .45 else "#111111" if imb.get(p) != 1 else "#006A6A", imb.get(p) == 1)
                elif s == 1: cell(c, x + 10, y, 108, H, f"{d:+.0f}", mix("#2A3142", BUY if d > 0 else SELL, .25 + abs(d) / m), "#FFFFFF")
                elif s == 2:
                    c.box(x + 10, y + 1, x + 10 + 108 * v / m, y + H - 1, "#FFFFFF" if p == poc else "#5C6579"); c.text(x + 114, y + H / 2, f"{v:.0f}", 11.5, "#111111" if p == poc else "#FFFFFF", p == poc, "rm")
                else:
                    cell(c, x + 10, y, 46, H, f"{d:+.0f}", mix("#2A3142", BUY if d > 0 else SELL, .25 + abs(d) / m), "#FFFFFF"); c.box(x + 58, y + 1, x + 58 + 60 * v / m, y + H - 1, "#5C6579"); c.text(x + 61, y + H / 2, f"{v:.0f}", 11.5, "#FFFFFF")
                if p == poc: c.box(x + 10, y, x + 118, y + H, None, "#F5D90A", 2)
            yb = top + (hi - lo + 1) * H + 14
            c.text(x + 64, yb, f"V {b.volume:.0f}   Δ {b.delta:+.0f}", 13, BUY if b.delta > 0 else "#A884F5", True, "mm")
    return c


def anatomy():
    c = Canvas(1600, 900); head(c, "Anatomy of one footprint candle", "The same candle as in his absorption drawing [Pz8f0wWW12M 11:48]. All numbers are his.")
    sell = [0, 123, 12, 21, 10, 87, 15, 32, 8, 11, 2, 150, 15, 8, 24, 11]; buy = [60, 254, 311, 32, 5, 22, 24, 15, 23, 125, 67, 8, 23, 12, 65, 0]
    x, y0, H = 640, 100, 44; m = 311
    for i, (s, b) in enumerate(zip(sell, buy)):
        y = y0 + i * H
        cell(c, x, y, 110, H, str(s), mix("#E4E4E4", SELL, s / m * 1.3 if s > b else 0), "#111111", False, 18); cell(c, x + 110, y, 110, H, str(b), mix("#E4E4E4", BUY, b / m * 1.1 if b > s else 0), "#FFFFFF" if b > 200 else "#111111", b > 200, 18)
    c.box(x, y0 + 2 * H, x + 220, y0 + 3 * H, None, "#F5D90A", 3)
    c.line(x - 40, y0, x - 40, y0 + 16 * H, DOWN, 2); c.box(x - 52, y0 + 8 * H, x - 28, y0 + 14 * H, DOWN)
    note(c, 60, 110, x + 6, y0 + 1.5 * H, "Left column = BID. Contracts sold by aggressive sellers at this price.", 330)
    note(c, 60, 230, x + 4, y0 + 2.5 * H, "Yellow frame = POC, the price with the most volume in this candle (12 + 311 = 323).", 330)
    note(c, 60, 500, x - 40, y0 + 11 * H, "Body of the candle. It closes down, in the lower part.", 330)
    note(c, 60, 640, x + 6, y0 + 11.5 * H, "Sellers needed little: the largest sell numbers are 150 and 123.", 330)
    note(c, 1010, 110, x + 214, y0 + 1.5 * H, "Right column = ASK. Contracts bought by aggressive buyers. 254 and 311 are the largest numbers: big effort of the buyers.", 420)
    note(c, 1010, 260, x + 214, y0 + 2.6 * H, "Result: price does not go higher. A large passive seller took everything. This is ABSORPTION.", 420)
    ts, tb = sum(sell), sum(buy)
    c.text(1010, 430, "Calculated from this candle", 18, "#FFFFFF", True)
    for k, t in enumerate((f"Aggressive sells: {ts}", f"Aggressive buys: {tb}", f"Volume: {ts + tb}", f"Delta: {tb} - {ts} = {tb - ts:+d}", f"Delta %: {100 * (tb - ts) / (ts + tb):+.1f}%")): c.text(1010, 466 + 28 * k, t, 17, TEXT)
    c.wrap(1010, 625, "Positive delta and a candle that closes down: the textbook sign of absorbed buyers.", 480, 17, "#FFE08A", True)
    return c


DAY = tape([(700, 26, .56), (500, -14, .45), (650, 20, .57), (600, 3, .40), (500, -4, .36), (300, 2, .40), (700, -44, .37), (350, 13, .58), (500, -22, .38), (450, 10, .55)], 21, 500)


def stack():
    c = Canvas(1600, 1120); head(c, "Main chart: price with big trades, volume, delta, CVD and bar statistics", "All five panels share the same time axis. This is the most important screen of the app.")
    bars = time_bars(DAY, 1); n = len(bars); lo, hi = min(b.low for b in bars) - 6, max(b.high for b in bars) + 6
    p = Panel(c, 24, 84, 1330, 470, lo, hi, n)
    for i, b in enumerate(bars): p.candle(i, b.open, b.high, b.low, b.close, .66)
    big = [m for m in merge_trades(DAY, 60) if m["size"] >= 58]
    for m in big:
        i = next(k for k, b in enumerate(bars) if b.t0 <= m["t"] <= b.t1); p.bubble(i, m["price"], int(m["size"]), m["side"] > 0, .92)
    mean, sd = vwap(DAY)
    vp, _ = profile(DAY); a, poc, z = value_area(vp); g = vp; mx = max(g.values())
    for q, v in g.items():
        y0, y1 = p.Y(q + .5), p.Y(q - .5); c.box(1354 - 150 * v / mx, y0, 1354, y1, POC if q == poc else VA if a <= q <= z else OUT, alpha=.45)
    for v, t in ((z, "VAH"), (poc, "POC"), (a, "VAL")): p.level(v, 0, n, POC if t == "POC" else "#8FA4C8", t, 5, "left", 1.2)
    X = lambda i: p.X(i); bw = p.w / n * .33
    vmax = max(b.volume for b in bars); dmax = max(abs(b.delta) for b in bars); cum, cv = 0, []
    for b in bars: cum += b.delta; cv.append(cum)
    y1, y2, y3 = 570, 668, 776
    for y, h, t in ((y1, 90, "Volume"), (y2, 100, "Delta"), (y3, 150, "CVD")): c.box(24, y, 1354, y + h, "#161B28", "#2A3142"); c.text(32, y + 13, t, 13, DIM, True)
    for i, b in enumerate(bars):
        c.box(X(i) - bw, y1 + 88 - 80 * b.volume / vmax, X(i) + bw, y1 + 88, "#5C6579")
        c.box(X(i) - bw, y2 + 50 - 46 * b.delta / dmax, X(i) + bw, y2 + 50, UP if b.delta > 0 else DOWN)
    c.line(24, y2 + 50, 1354, y2 + 50, "#2A3142", 1)
    l, h = min(cv), max(cv); c.path([(X(i), y3 + 140 - 125 * (v - l) / (h - l)) for i, v in enumerate(cv)], "#C9B458", 2.4)
    y4 = 940
    for r, t in enumerate(("Volume", "Delta", "Delta %")):
        c.text(1362, y4 + 14 + 28 * r, t, 13, TEXT, True)
        for i, b in enumerate(bars):
            v = (b.volume, b.delta, b.delta_pct)[r]
            bg = mix("#3A2A1C", "#E0763A", b.volume / vmax) if r == 0 else mix("#2A3142", BUY if v > 0 else SELL, .2 + abs(v) / (dmax if r == 1 else 60))
            x0, x1 = 24 + i * p.w / n, 24 + (i + 1) * p.w / n
            c.box(x0, y4 + 28 * r, x1, y4 + 28 * r + 27, bg, "#0D111B", .6); c.text((x0 + x1) / 2, y4 + 14 + 28 * r, f"{v:.0f}", 10.5, "#FFFFFF", anchor="mm")
    for y, t in ((150, "Bubbles: only trades above the filter. The number is the contracts."), (300, "Profile of the session at the right edge with VAH, POC and VAL."), (580, "How much traded. High bar and small candle = absorption."), (690, "Who attacked in this candle."), (800, "Running sum of the delta. Compare its lows and highs with price.")): c.wrap(1368, y, t, 215, 14, "#FFE08A")
    c.text(24, 1050, "Look for: price flat while CVD falls or rises (hidden pressure), and a big delta that the candle does not follow (absorption).", 15.5, TEXT)
    return c


def profile_pic():
    c = Canvas(1600, 960); head(c, "Volume profile with delta: every line your app must calculate", "Fixed range profile over one swing. Right = volume, left = delta.")
    T = tape([(900, 30, .60), (700, -3, .5), (260, 16, .68), (900, 6, .55), (600, -4, .46)], 5, 300)
    vol, dl = profile(T); a, poc, z = value_area(vol); lvn = low_volume_node(vol); pk = delta_peak(dl, 1)
    lo, hi = min(vol), max(vol); H = 820 / (hi - lo + 1); Y = lambda p: 100 + (hi - p) * H; m, d = max(vol.values()), max(abs(v) for v in dl.values())
    for p in range(lo, hi + 1):
        v, e = vol.get(p, 0), dl.get(p, 0)
        c.box(640, Y(p) + .8, 640 + 420 * v / m, Y(p) + H - .8, POC if p == poc else "#F5D90A" if p == lvn else VA if a <= p <= z else OUT)
        c.box(640 - 210 * abs(e) / d, Y(p) + .8, 638, Y(p) + H - .8, UP if e > 0 else DOWN)
    for p, t, s, col in ((z, "VAH", "Value area high. Resistance when price comes from below, support after a breakout.", "#8FA4C8"), (poc, "POC", "Point of control. Price with the most volume, the fair price.", POC), (a, "VAL", "Value area low. Support. The value area holds 70% of the volume.", "#8FA4C8")):
        c.line(420, Y(p) + H / 2, 1110, Y(p) + H / 2, col, 1.4, 6); c.text(1120, Y(p) + H / 2, t, 16, col if t == "POC" else "#C9D6F2", True); c.wrap(1168, Y(p) + H / 2 - 9, s, 400, 14)
    if lvn is not None: c.text(1120, Y(lvn) + H / 2, "LVN", 16, "#F5D90A", True); c.line(660, Y(lvn) + H / 2, 1110, Y(lvn) + H / 2, "#F5D90A", 1.2, 4); c.wrap(1168, Y(lvn) + H / 2 - 9, "Low volume node: lowest volume inside the value area. His replacement for the fair value gap.", 400, 14)
    note(c, 60, Y(pk) - 30, 640 - 210 * abs(dl[pk]) / d, Y(pk) + H / 2, "Delta peak: here the buyers were most aggressive. Zone for the first pullback.", 270)
    c.text(630, 940, "Delta", 14, DIM, True, "rm"); c.text(650, 940, "Volume", 14, DIM, True)
    c.box(640, 86, 700, 92, OUT); c.text(708, 88, "outside the value area", 12.5, DIM); c.box(870, 86, 930, 92, VA); c.text(938, 88, "value area", 12.5, DIM)
    return c


def bubbles():
    c = Canvas(1600, 760); head(c, "Big trades: the place in the candle decides", "The same buyers, two opposite meanings.")
    P1 = Panel(c, 24, 90, 500, 480, 90, 130, 9); P1.candles([(100, 102, 98, 101), (101, 105, 100, 104), (104, 114, 103.5, 113), (113, 120, 112, 119), (119, 121, 116, 117.5), (117.5, 125, 117, 124)], 1); P1.bubble(3, 108, 85, True, 1.2); P1.bubble(4, 115, 120, True, 1.2); P1.bubble(6, 121, 70, True, 1.2)
    P2 = Panel(c, 550, 90, 500, 480, 90, 130, 9); P2.candles([(104, 109, 103, 108), (108, 113, 107, 112), (112, 121, 110, 111), (111, 120, 107, 108.5), (108.5, 110, 101, 102), (102, 103.5, 95, 96)], 1); P2.bubble(3, 119.5, 145, True, 1.2); P2.bubble(4, 118.5, 90, True, 1.2); P2.bubble(5, 105, 95, False, 1.2); P2.level(119, 0, 9, LEVEL, "wall")
    P3 = Panel(c, 1076, 90, 500, 480, 90, 130, 9); P3.candles([(110, 114, 109, 113), (113, 115, 110, 111), (111, 114, 108, 109.5), (109.5, 114.5, 108.5, 113), (113, 115, 109, 110), (110, 113, 107.5, 112)], 1); P3.bubble(1, 114, 62, True, 1.1); P3.bubble(3, 108.3, 80, False, 1.1); P3.bubble(4, 114, 75, True, 1.1); P3.bubble(6, 107.7, 66, False, 1.1)
    for x, t, col, s in ((24, "Rewarded: join", UP, "Bubbles in the BODY, the candle closes beyond them. The aggressor wins. Your app: result = rewarded."), (550, "Absorbed: trade the other side", DOWN, "Bubbles in the WICK, the candle closes against them. Trapped buyers. Your app: result = absorbed."), (1076, "Ping-pong: wait", "#F2A65A", "Both sides are absorbed at their edge. No trade in the middle. The trade starts when one edge breaks.")):
        c.text(x, 600, t, 19, col, True); c.wrap(x, 622, s, 490, 15)
    c.text(24, 725, "Radius grows with the square root of the size, so that the AREA shows the contracts. Start values for the filter on NQ: 60 (1 minute), 80 (5 minutes).", 15, DIM)
    return c


def heat():
    c = Canvas(1600, 960); head(c, "Heatmap with order book: what each part means", "Left = the past, right edge = the book now. Bright = many waiting orders.")
    r = random.Random(8); n, lo, hi = 150, 0, 70; p = Panel(c, 24, 90, 1080, 780, lo, hi, n); c.box(25, 91, 1103, 869, "#040404")
    path = []; pts = [(0, 30), (20, 36), (34, 29), (52, 23), (62, 22), (74, 30), (86, 34.5), (96, 41), (106, 46.5), (118, 40), (128, 46), (149, 55)]
    for (a, x), (e, y) in zip(pts, pts[1:]): path += [x + (y - x) * (k - a) / (e - a) + r.uniform(-.5, .5) for k in range(a, e)]
    path.append(55)
    walls = [(37, 0, 88, .95), (20, 0, 150, .9), (50, 30, 134, .85), (62, 0, 150, 1), (33, 88, 126, .8), (43, 128, 150, .85), (12, 40, 150, .6)]
    book = {}
    for q in range(lo, hi):
        base = r.random() * .3
        for k in range(0, n, 3):
            if r.random() < .25: base = r.random() * .32
            f = base * .7
            for w, a, b, s in walls:
                if w == q and a <= k < b: f = s
            ask = q > path[k]
            if (q == 37 and k >= 88) or (q == 50 and k >= 134): f = 0
            if f > .06: c.box(p.X(k - .5), p.Y(q + 1), p.X(k + 2.5), p.Y(q), mix("#040404", "#F02020" if ask else "#FFFFFF", f))
            book[q] = (f, ask)
    c.path([(p.X(k), p.Y(v)) for k, v in enumerate(path)], "#FFFFFF", 1.8)
    for k, s, b in ((18, 50, 1), (21, 34, 1), (46, 60, 0), (52, 95, 0), (60, 80, 0), (64, 40, 1), (80, 45, 1), (88, 160, 1), (92, 90, 1), (105, 75, 1), (118, 60, 0), (134, 140, 1), (140, 60, 1)): c.circle(p.X(k), p.Y(path[k]), 5 + math.sqrt(s) * 1.25, "#E9E9E9" if b else "#D01616", "#777777", .9)
    for q, (f, ask) in book.items():
        s = 8 + int(f * 170 * (.9 + .2 * r.random())); c.box(1112, p.Y(q + 1) + .5, 1112 + s * 1.3, p.Y(q) - .5, "#C22020" if ask else "#D8D8D8")
        if q % 2 == 0: c.text(1345, p.Y(q + .5), str(s), 11, TEXT, anchor="mm")
        if q % 5 == 0: c.text(1400, p.Y(q + .5), f"{27800 + q * .25:.2f}", 11.5, DIM, anchor="mm")
    c.text(1112, 882, "Book now", 13, DIM, True); c.text(1345, 882, "Size", 13, DIM, True, "mm"); c.text(1400, 882, "Price", 13, DIM, True, "mm")
    note(c, 1440, 100, p.X(147), p.Y(62.5), "Resting wall. Has been there all day. Target.", 148)
    note(c, 1440, 250, p.X(146), p.Y(43.5), "Fresh bids behind the move: reload.", 148)
    note(c, 1440, 400, 1290, p.Y(43.5), "The same reload in the book.", 148)
    note(c, 60, 110, p.X(88), p.Y(path[88]), "Large white bubble: aggressive buyers eat the wall at 27,809.25.", 250)
    note(c, 60, 740, p.X(60), p.Y(path[60]), "Red bubbles: sellers hit the resting bids and get no result. Absorption at the protection wall.", 270)
    note(c, 520, 740, p.X(108), p.Y(33.5), "Reload number 1. The old wall is now protected from below.", 260)
    note(c, 520, 110, p.X(134), p.Y(50.5), "Second wall eaten: the grill.", 220)
    c.text(24, 925, "Colours: red = sell orders above price, white = buy orders below price. White bubble = aggressive buyers, red bubble = aggressive sellers.", 15, TEXT)
    return c


def vwap_pic():
    c = Canvas(1600, 760); head(c, "VWAP with bands and range candles", "The same trades. Left: 1 minute candles. Right: 12 range candles, a new candle only after 12 ticks of movement.")
    bars = time_bars(DAY, 1); lo, hi = min(b.low for b in bars) - 10, max(b.high for b in bars) + 10
    p = Panel(c, 24, 90, 900, 560, lo, hi, len(bars)); acc, L = [], {k: [] for k in (-2, -1, 0, 1, 2)}
    j = 0
    for i, b in enumerate(bars):
        while j < len(DAY) and DAY[j].t <= b.t1: acc.append(DAY[j]); j += 1
        m, s = vwap(acc)
        for k in L: L[k].append((p.X(i), p.Y(m + k * s)))
    for k, pts in L.items(): c.path(pts, "#F5D90A" if k == 0 else "#7E8A4A" if abs(k) == 1 else "#4C5540", 2.4 if k == 0 else 1.5); c.text(pts[-1][0] - 4, pts[-1][1] - 10, "VWAP" if k == 0 else f"{k:+d}", 13, "#F5D90A" if k == 0 else "#AEB97A", True, "rm")
    for i, b in enumerate(bars): p.candle(i, b.open, b.high, b.low, b.close)
    rb = range_bars(DAY, 12); q = Panel(c, 950, 90, 626, 560, lo, hi, len(rb))
    for i, b in enumerate(rb): q.candle(i, b.open, b.high, b.low, b.close, .7)
    c.text(960, 108, f"{len(rb)} range candles", 14, DIM, True); c.text(34, 108, f"{len(bars)} minute candles", 14, DIM, True)
    c.wrap(24, 672, "VWAP = fair price of the day. Above band +1 buyers are in control, below band -1 sellers [FawPrRUGNpk 33:28]. Starts again every day.", 880, 15)
    c.wrap(950, 672, "In quiet times no new range candles appear. That removes noise. He uses 40 range for Effort and 80 range for candle framing on NQ.", 620, 15)
    return c


def cvd_cases():
    c = Canvas(1600, 860); head(c, "CVD against price: the four cases", "Top = price, bottom = CVD. Yellow lines connect the points to compare.")
    cases = [("Distribution", "Price flat, CVD falls. Hidden selling. Expect a break down.", [50, 58, 49, 59, 50, 58, 48, 57, 49, 40, 28, 16], [90, 86, 80, 76, 69, 64, 56, 52, 45, 34, 20, 8], (1, 7), DOWN), ("Accumulation", "Price flat, CVD rises. Hidden buying. Expect a break up. (my mirror case)", [50, 42, 51, 41, 50, 42, 52, 43, 51, 60, 72, 84], [10, 14, 20, 24, 31, 36, 44, 48, 55, 66, 80, 92], (1, 7), UP),
             ("Sellers absorbed", "Same low in price, lower low in CVD. Sellers spent more and got nothing. Look for longs.", [70, 55, 38, 25, 40, 55, 62, 50, 36, 25, 42, 64], [80, 66, 50, 38, 48, 56, 58, 44, 28, 14, 26, 48], (3, 9), UP), ("Buyers get no reward", "CVD rises a lot, price hardly at all. Look for shorts.", [30, 36, 46, 42, 50, 47, 51, 48, 51, 42, 30, 16], [20, 28, 40, 44, 56, 62, 72, 78, 86, 74, 56, 34], (2, 8), DOWN)]
    for k, (t, s, a, b, (i, j), col) in enumerate(cases):
        x = 24 + (k % 2) * 790; y = 90 + (k // 2) * 385
        p = Panel(c, x, y, 762, 170, 0, 100, 12); q = Panel(c, x, y + 176, 762, 110, 0, 100, 12)
        p.candles(walk_(a), 0); c.path([(q.X(n), q.Y(v)) for n, v in enumerate(b)], "#5B8DEF", 2.6); c.text(x + 8, y + 190, "CVD", 12.5, DIM, True)
        p.c.line(p.X(i), p.Y(a[i]), p.X(j), p.Y(a[j]), "#F5D90A", 2.2); q.c.line(q.X(i), q.Y(b[i]), q.X(j), q.Y(b[j]), "#F5D90A", 2.2)
        c.text(x, y + 306, t, 18, col, True); c.wrap(x, y + 320, s, 760, 14.5)
    return c


def walk_(pts):
    out, last = [], pts[0]
    for v in pts: out.append((last, max(last, v) + 3, min(last, v) - 3, v if v != last else v + 1)); last = v
    return out


def ivb_pic():
    c = Canvas(1600, 900); head(c, "IVB on 27 January 2026: his real prices", "Levels measured on his screen [cUTsoU-15Tc 17:08, 21:41]. The candles between the levels are only a sketch.")
    hi, lo = 26058.3, 25917.5; R = hi - lo; mid = (hi + lo) / 2; P, E = hi + .63 * R, hi + 1.589 * R
    p = Panel(c, 24, 90, 1080, 760, 25890, 26305, 40)
    p.candles(walk_scaled([25990, 25960, 25935, 25919, 25945, 25970, 25990, 26015, 26040, 26052, 26046, 26056], 5), 1)
    p.candles(walk_scaled([26056, 26063, 26045, 26028, 26050, 26070, 26080, 26092, 26075, 26100, 26096, 26070, 26058, 26080, 26098, 26085, 26062, 26048, 26075, 26095, 26088, 26110, 26098, 26105, 26140, 26147], 6), 13)
    c.line(p.X(12.5), 90, p.X(12.5), 850, DIM, 1.4, 5); c.text(p.X(12.6) + 4, 838, "10:00 New York", 13, DIM, True); p.zone(26021.9, 26038.3, 13, 40)
    for v, t, col, s in ((E, "Ext. Avg", "#F2A65A", f"{E:,.1f}   = high + 1.59 x range. Second target, strong days only"), (P, "Protection", UP, f"{P:,.1f}   = high + 0.63 x range. First target. His line: 26,146.85"), (hi, "IVB high", "#A98BFF", f"{hi:,.1f}   high of 9:30 to 10:00"), (mid, "IB_M", "#C9B458", f"{mid:,.1f}   middle of the range"), (lo, "IVB low", "#6FCF97", f"{lo:,.1f}   low of 9:30 to 10:00")):
        p.level(v, 0, 40, col, None, 6, width=2); c.text(1116, p.Y(v), t, 17, col, True); c.wrap(1116, p.Y(v) + 12, s, 460, 14)
    c.text(1116, p.Y(26030), "His entry zone  26,021.9 to 26,038.3", 14.5, "#9DBBFF", True)
    c.text(1116, 215, f"Range: {hi:,.1f} - {lo:,.1f} = {R:.1f} points", 16, "#FFFFFF", True)
    c.wrap(1116, 239, "Two days were measured, both breaks up: 0.630 and 0.629. An estimate, not his formula. Calculate your own factor from history.", 450, 14.5, "#FFE08A")
    return c


def walk_scaled(pts, w):
    return [(a, max(a, b) + w, min(a, b) - w, b) for a, b in zip(pts, pts[1:])]


def framing():
    c = Canvas(1600, 860); head(c, "Candle framing: every candle has its own profile", "Calculated from invented trades. White row = POC, dashed lines = value area, numbers = delta %, delta, volume.")
    T = tape([(500, 22, .62), (450, 14, .6), (500, -26, .36), (450, -12, .4), (500, 30, .66), (400, 12, .6)], 14, 300); bars = range_bars(T, 16)[:11]
    lo, hi = min(b.low for b in bars) - 4, max(b.high for b in bars) + 9; p = Panel(c, 24, 90, 1552, 640, lo, hi, len(bars)); prev = None
    for i, b in enumerate(bars):
        v = {q: b.bid.get(q, 0) + b.ask.get(q, 0) for q in range(b.low, b.high + 1)}; v = {q: s for q, s in v.items() if s}; a, poc, z = value_area(v); m = max(v.values()); x = p.X(i) - 45; col = UP if b.close >= b.open else DOWN
        c.line(x, p.Y(b.high), x, p.Y(b.low), col, 1.6); y0, y1 = sorted((p.Y(b.open), p.Y(b.close))); c.box(x - 7, y0, x + 7, y1, col, alpha=.4); c.box(x - 7, y0, x + 7, y1, None, col, 2)
        for q, s in v.items(): c.box(x + 12, p.Y(q + .5) + 1, x + 12 + 80 * s / m, p.Y(q - .5) - 1, "#FFFFFF" if q == poc else "#5C6579")
        for q in (a, z): c.line(x + 8, p.Y(q), x + 120, p.Y(q), "#C9CDD8", 1.2, 5)
        k = BUY if b.delta > 0 else "#A884F5"
        for r, s in enumerate((f"{abs(b.delta_pct):.0f}%", f"{abs(b.delta):.0f}")): c.text(x + 30, p.Y(b.high) - 54 + 17 * r, s, 13, k, True, "mm")
        c.text(x + 30, p.Y(b.high) - 20, f"{b.volume:.0f}", 13, "#FFFFFF", True, "mm")
        if prev: c.line(*prev, x + 52, p.Y(poc), POC, 1.5)
        prev = (x + 52, p.Y(poc))
    c.wrap(24, 752, "Read the magenta line: while the POC moves down, sellers are in control. The change of flow is the first candle whose POC is higher AND whose close is above the value area high of the candle before.", 1500, 16)
    return c


def layout():
    c = Canvas(1600, 1000); head(c, "Suggested app: three workspaces", "Built from the way he works: first bias, then location, then trigger.")
    W = [("1  BIAS (before the open)", 24, [("Daily profiles, cash session only, merge button", 0, 0, 1, .62, "#1E3A5F"), ("Composite profile", .78, 0, 1, .62, "#28507F"), ("Zones list: support, resistance, warning", 0, .64, .5, 1, "#2B3550"), ("Bias of the day + notes", .52, .64, 1, 1, "#3A4A2B")]),
         ("2  EXECUTION (from 9:30)", 550, [("Main chart 1 min or 40 range: candles, big trades, imbalance lines, IVB, VWAP, zones", 0, 0, .8, .58, "#1E3A5F"), ("Session profile", .82, 0, 1, .58, "#28507F"), ("CVD", 0, .6, .8, .74, "#4A3F1E"), ("Bar statistics", 0, .76, .8, .86, "#5A3A22"), ("Checklist of the active setup", 0, .88, .8, 1, "#3A4A2B"), ("Paper order panel, loss limit", .82, .6, 1, 1, "#5F2B35")]),
         ("3  LIQUIDITY", 1076, [("Heatmap with bubbles", 0, 0, .78, .7, "#4A1518"), ("Order book ladder", .8, 0, 1, .7, "#28507F"), ("CVD and volume", 0, .72, .78, .86, "#4A3F1E"), ("Settings: contrast, bubble size, grouping", 0, .88, .78, 1, "#2B3550"), ("Volatility", .8, .72, 1, 1, "#33305C")])]
    for t, x, parts in W:
        c.text(x, 104, t, 19, "#FFFFFF", True); w, h, y = 500, 560, 126; c.box(x, y, x + w, y + h, "#0E121B", "#4A587A", 1.5, r=8)
        for s, a, b, e, f, col in parts:
            x0, y0, x1, y1 = x + 8 + a * (w - 16), y + 8 + b * (h - 16), x + 8 + e * (w - 16), y + 8 + f * (h - 16); c.box(x0, y0, x1, y1, col, "#7F8FB5", 1, r=5); c.wrap(x0 + 9, y0 + 9, s, x1 - x0 - 16, 14, "#FFFFFF", True)
    c.box(24, 712, 1576, 756, "#0E121B", "#4A587A", 1.5, r=8); c.text(40, 734, "Replay bar for all workspaces:   date   |<   play / pause   x1  x8  x40  x100  x200   >|", 16, TEXT, True)
    for k, s in enumerate(("Linked: one crosshair, one market and one time for all windows.", "The same drawings (zones, lines) appear in every workspace.", "Every panel can be switched on and off and saved as a template, like his bottom bar.", "Each signal shows the rule number behind it, for example F02-R2.", "Red banner and locked orders when the loss limit of the day is reached.")): c.circle(36, 790 + 34 * k, 4, "#5B8DEF", alpha=1); c.text(50, 790 + 34 * k, s, 16, TEXT)
    return c


if __name__ == "__main__":
    os.makedirs(OUTDIR, exist_ok=True)
    for name, fn in {"tool-footprint-styles": footprint, "tool-footprint-anatomy": anatomy, "tool-main-chart": stack, "tool-volume-profile": profile_pic, "tool-big-trades": bubbles, "tool-heatmap": heat,
                     "tool-vwap-and-range": vwap_pic, "tool-cvd-cases": cvd_cases, "tool-ivb-levels": ivb_pic, "tool-candle-framing": framing, "app-workspaces": layout}.items():
        fn().save(os.path.join(OUTDIR, name + ".png")); print(name)

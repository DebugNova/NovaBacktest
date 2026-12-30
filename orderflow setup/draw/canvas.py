"""Small drawing helpers. Everything is drawn twice as large and then scaled down, so that lines are smooth."""
import math
from PIL import Image, ImageDraw, ImageFont

BG, GRID, TEXT, DIM = "#131722", "#1E2433", "#D8DCE6", "#8A93A6"
UP, DOWN, ZONE, LEVEL, ENTRY = "#26A69A", "#EF5350", "#5B8DEF", "#F2A65A", "#FFFFFF"
VA, OUT, POC = "#E0763A", "#8D8A6A", "#E040FB"
S = 2


def rgb(c): return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))


def font(size, bold=False): return ImageFont.truetype("arialbd.ttf" if bold else "arial.ttf", int(size * S))


class Canvas:
    def __init__(self, w, h, bg=BG):
        self.w, self.h = w, h
        self.im = Image.new("RGB", (w * S, h * S), bg)
        self.d = ImageDraw.Draw(self.im)

    def save(self, path): self.im.resize((self.w, self.h), Image.LANCZOS).save(path, optimize=True)

    def box(self, x0, y0, x1, y1, fill=None, line=None, width=1, alpha=1.0, r=0):
        x0, x1, y0, y1 = min(x0, x1), max(x0, x1), min(y0, y1), max(y0, y1)
        if fill and alpha < 1:
            a = (int(x0 * S), int(y0 * S), max(int(x1 * S), int(x0 * S) + 1), max(int(y1 * S), int(y0 * S) + 1))
            part = self.im.crop(a)
            self.im.paste(Image.blend(part, Image.new("RGB", part.size, fill), alpha), a[:2])
            fill = None
        if fill or line:
            self.d.rounded_rectangle((x0 * S, y0 * S, x1 * S, y1 * S), r * S, fill=fill, outline=line, width=int(width * S))

    def line(self, x0, y0, x1, y1, color=DIM, width=1.5, dash=0):
        if not dash:
            self.d.line((x0 * S, y0 * S, x1 * S, y1 * S), fill=color, width=int(width * S))
            return
        n = math.hypot(x1 - x0, y1 - y0)
        k = 0
        while k < n:
            a, b = k / n, min(1, (k + dash) / n)
            self.line(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b, color, width)
            k += dash * 1.8

    def path(self, pts, color=TEXT, width=2):
        self.d.line([(x * S, y * S) for x, y in pts], fill=color, width=int(width * S), joint="curve")

    def arrow(self, x0, y0, x1, y1, color=TEXT, width=2):
        self.line(x0, y0, x1, y1, color, width)
        a = math.atan2(y1 - y0, x1 - x0)
        self.d.polygon([(x1 * S, y1 * S)] + [((x1 - 11 * math.cos(a + k)) * S, (y1 - 11 * math.sin(a + k)) * S) for k in (.42, -.42)], fill=color)

    def text(self, x, y, s, size=15, color=TEXT, bold=False, anchor="lm", bg=None):
        f = font(size, bold)
        if bg:
            b = self.d.textbbox((x * S, y * S), s, font=f, anchor=anchor)
            self.d.rounded_rectangle((b[0] - 5 * S, b[1] - 3 * S, b[2] + 5 * S, b[3] + 3 * S), 3 * S, fill=bg)
        self.d.text((x * S, y * S), s, font=f, fill=color, anchor=anchor)

    def width(self, s, size=15, bold=False): return self.d.textlength(s, font=font(size, bold)) / S

    def wrap(self, x, y, s, w, size=15, color=TEXT, bold=False, step=1.32):
        row = ""
        for word in s.split():
            if self.width((row + " " + word).strip(), size, bold) > w:
                self.text(x, y, row, size, color, bold, "la")
                y += size * step
                row = word
            else:
                row = (row + " " + word).strip()
        self.text(x, y, row, size, color, bold, "la")
        return y + size * step

    def circle(self, x, y, r, fill, line=None, alpha=.88, label=None, size=12):
        a = (int((x - r) * S) - 2, int((y - r) * S) - 2, int((x + r) * S) + 2, int((y + r) * S) + 2)
        part = self.im.crop(a)
        top = part.copy()
        ImageDraw.Draw(top).ellipse((2, 2, part.width - 3, part.height - 3), fill=fill, outline=line, width=2 * S)
        self.im.paste(Image.blend(part, top, alpha), a[:2])
        if label: self.text(x, y, label, size, "#FFFFFF", True, "mm")

    def tag(self, x, y, s, color="#2B3550", size=12.5):
        """Small rule number label."""
        w = self.width(s, size, True) + 10
        self.box(x - w / 2, y - 10, x + w / 2, y + 10, color, "#7F8FB5", 1, r=4)
        self.text(x, y, s, size, "#FFFFFF", True, "mm")


class Panel:
    """Price chart area. x is the number of the candle, y is the price."""
    def __init__(self, c, x, y, w, h, lo, hi, n, flip=False):
        self.c, self.x, self.y, self.w, self.h, self.lo, self.hi, self.n, self.flip = c, x, y, w, h, lo, hi, n, flip
        c.box(x, y, x + w, y + h, "#161B28", "#2A3142", 1)

    def X(self, i): return self.x + (i + .5) * self.w / self.n

    def Y(self, p):
        k = (p - self.lo) / (self.hi - self.lo)
        return self.y + self.h * (k if self.flip else 1 - k)

    def up(self, good): return UP if good != self.flip else DOWN

    def candle(self, i, o, h, l, cl, w=.62):
        c, good = self.c, cl >= o
        col = self.up(good)
        x, b = self.X(i), self.w / self.n * w / 2
        c.line(x, self.Y(h), x, self.Y(l), col, 1.6)
        y0, y1 = self.Y(o), self.Y(cl)
        if abs(y0 - y1) < 2: y1 = y0 + 2
        c.box(x - b, y0, x + b, y1, col)

    def candles(self, rows, start=0):
        for k, r in enumerate(rows): self.candle(start + k, *r)

    def level(self, p, i0, i1, color=LEVEL, text=None, dash=7, side="right", width=1.6, size=13):
        y = self.Y(p)
        self.c.line(self.X(i0 - .5), y, self.X(i1 - .5), y, color, width, dash)
        if text:
            if side == "right": self.c.text(self.X(i1 - .5) - 4, y - 9, text, size, color, True, "rm")
            else: self.c.text(self.X(i0 - .5) + 4, y - 9, text, size, color, True, "lm")

    def zone(self, p0, p1, i0, i1, color=ZONE, alpha=.25):
        self.c.box(self.X(i0 - .5), self.Y(p0), self.X(i1 - .5), self.Y(p1), color, None, alpha=alpha)
        self.c.box(self.X(i0 - .5), self.Y(p0), self.X(i1 - .5), self.Y(p1), None, color, 1)

    def bubble(self, i, p, size, buy, scale=1.0):
        self.c.circle(self.X(i), self.Y(p), (8 + math.sqrt(size) * .85) * scale, "#1B8F3A" if buy != self.flip else "#7A3FE0", label=str(size), size=11.5)

    def profile(self, rows, i, width, va=None, poc=None, right=True, step=1):
        """rows: {price: volume}. Orange inside the value area, grey outside, magenta POC."""
        m, x = max(rows.values()), self.X(i - .5)
        for p, v in rows.items():
            col = POC if p == poc else VA if va and va[0] <= p <= va[1] else OUT
            y0, y1 = self.Y(p - step / 2), self.Y(p + step / 2)
            y0, y1 = min(y0, y1) + .5, max(y0, y1) - .5
            self.c.box(x, y0, x + (width if right else -width) * v / m, y1, col)

    def tag(self, i, p, s, dx=0, dy=0): self.c.tag(self.X(i) + dx, self.Y(p) + dy, s)

    def arrow(self, i0, p0, i1, p1, color=TEXT, width=2): self.c.arrow(self.X(i0), self.Y(p0), self.X(i1), self.Y(p1), color, width)

    def text(self, i, p, s, size=13, color=TEXT, bold=False, anchor="lm", dx=0, dy=0, bg=None):
        self.c.text(self.X(i) + dx, self.Y(p) + dy, s, size, color, bold, anchor, bg)

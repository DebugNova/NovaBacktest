"""Reads prices from the MetaTrader 5 terminal on this computer and writes one JSON message per line.

Read-only: it never logs in, never places, changes or closes an order, and uses none of the functions that could.
Two ways to run it, always as separate processes, because a long history request blocks every other call:
  reader.py live    '{"path": "", "symbols": [{"id": "EURUSD", "names": ["EURUSD"]}]}'      runs until stdin closes
  reader.py history '{"path": ""}'      then lines like [{"id": "EURUSD", "name": "EURUSD", "digits": 5, "get": [["M1", 10000]]}]
Times are sent as MT5 gives them (broker clock). The server turns them into UTC.
"""
import base64, collections, json, os, sys, threading, time
import numpy as np
import MetaTrader5 as mt5

sys.stdout.reconfigure(encoding='utf-8', line_buffering=False)


def say(**m):
    sys.stdout.write(json.dumps(m, separators=(',', ':')) + '\n'); sys.stdout.flush()


def connect(path, wait=60):
    """Attaches to the open terminal, or starts the installed one."""
    ok = mt5.initialize(path=path, timeout=wait * 1000) if path else mt5.initialize(timeout=wait * 1000)
    return None if ok else mt5.last_error()


def share(s):
    """Stocks and funds can have the name of a market: ES, CL and WTI are companies on MetaQuotes-Demo."""
    p = s.path.lower(); return any(w in p for w in ('stock', 'etf', 'share', 'equit', 'warrant', 'nasdaq\\', 'nyse\\'))


def find(names):
    """The broker's own name for a market: the exact name first, then the same name with a short prefix or suffix (EURUSD.r, NAS100m)."""
    for n in names:
        i = mt5.symbol_info(n)
        if i is not None and not share(i): return n  # also when trading is switched off: only prices are needed
    hits = []
    for rank, n in enumerate(names):
        for s in mt5.symbols_get(f'*{n}*') or ():
            u, k = s.name.upper(), n.upper()
            if k in u and len(u) <= len(k) + 5 and s.trade_mode != 0 and not share(s): hits.append((rank, not u.startswith(k), len(u), s.name))
    return min(hits)[3] if hits else None


def columns(r, digits):
    """Six columns of 4-byte values, the same layout as the price cache of the backtest."""
    k = 10 ** digits
    out = [r['time'].astype('<u4')] + [np.rint(r[c] * k).astype('<i4') for c in ('open', 'high', 'low', 'close')] + [r['tick_volume'].astype('<f4')]
    return base64.b64encode(b''.join(a.tobytes() for a in out)).decode()


def seconds(name, hours, digits):
    """1-second bars made from the ticks of the last hours."""
    k, i = mt5.symbol_info_tick(name), mt5.symbol_info(name)
    if k is None or not k.time: return None
    r = mt5.copy_ticks_range(name, k.time - hours * 3600, k.time + 60, mt5.COPY_TICKS_ALL)
    if r is None or not len(r): return None
    p = np.rint((r['last'] if i.chart_mode == 1 else r['bid']) * 10 ** digits).astype('<i4'); ok = p > 0; p = p[ok]; t = r['time_msc'][ok] // 1000
    if not len(p): return None
    a = np.flatnonzero(np.r_[True, t[1:] != t[:-1]]); z = np.r_[a[1:] - 1, len(p) - 1]
    out = [t[a].astype('<u4'), p[a], np.maximum.reduceat(p, a), np.minimum.reduceat(p, a), p[z], (z - a + 1).astype('<f4')]
    return len(a), base64.b64encode(b''.join(x.tobytes() for x in out)).decode()


def history(cfg):
    """A worker: one list of jobs per line from the server, answered with 'done'. It stays connected, so a small job takes milliseconds."""
    err = connect(cfg.get('path'))
    if err: return say(k='fail', error=str(err))
    for line in sys.stdin:
        work(cfg, json.loads(line)); say(k='done')
    mt5.shutdown()


def work(cfg, jobs):
    for job in jobs:
        mt5.symbol_select(job['name'], True)
        for tf, n in job['get']:
            if tf == 'S1':
                x = seconds(job['name'], n, job['digits'])
                if x: say(k='hist', s=job['id'], tf=tf, n=x[0], want=n, d=x[1]); continue
                r = None
            elif tf == 'DAY':  # close of the day before, and high and low of today
                r = mt5.copy_rates_from_pos(job['name'], mt5.TIMEFRAME_D1, 0, 2)
                if r is not None and len(r): say(k='day', s=job['id'], x=[[int(z['time']), float(z['high']), float(z['low']), float(z['close'])] for z in r]); continue
            else: r = mt5.copy_rates_from_pos(job['name'], getattr(mt5, 'TIMEFRAME_' + tf), 0, n)
            if r is None or not len(r):
                say(k='none', s=job['id'], tf=tf, n=n, error=str(mt5.last_error()))
                mt5.shutdown()  # after a timeout the connection is dead and has to be made again
                if connect(cfg.get('path')): os._exit(1)
                continue
            say(k='hist', s=job['id'], tf=tf, n=len(r), want=n, d=columns(r, job['digits']))


HOT = set()  # markets on a chart right now. They are read about 200 times a second, the others 10 times.


def listen():
    for line in sys.stdin:
        try: HOT.clear(); HOT.update(json.loads(line)['hot'])
        except Exception: pass
    os._exit(0)  # the server has gone: stop too


def live(cfg):
    threading.Thread(target=listen, daemon=True).start()
    while True:
        say(k='phase', phase='starting')
        err = connect(cfg.get('path'))
        if err:
            say(k='phase', phase='nomt5', error=str(err)); time.sleep(5); continue
        try: watch(cfg)
        finally: mt5.shutdown()
        time.sleep(1)


def account():
    a, t = mt5.account_info(), mt5.terminal_info()
    if t is None: return None
    if a is None: return dict(login=False)
    pos = [dict(id=p.ticket, name=p.symbol, side='buy' if p.type == 0 else 'sell', lots=p.volume, entry=p.price_open, sl=p.sl or None, tp=p.tp or None, pnl=p.profit + p.swap, t=p.time) for p in mt5.positions_get() or ()]
    kinds = {2: 'buy limit', 3: 'sell limit', 4: 'buy stop', 5: 'sell stop', 6: 'buy stop limit', 7: 'sell stop limit'}
    orders = [dict(id=o.ticket, name=o.symbol, type=kinds.get(o.type, 'order'), lots=o.volume_current, price=o.price_open, sl=o.sl or None, tp=o.tp or None) for o in mt5.orders_get() or ()]
    return dict(login=True, server=a.server, company=a.company, currency=a.currency, balance=a.balance, equity=a.equity, profit=a.profit, connected=bool(t.connected), ping=round(t.ping_last / 1000), positions=pos, orders=orders, who=a.login)


def bars(b):
    return [[int(z['time']), float(z['open']), float(z['high']), float(z['low']), float(z['close']), int(z['tick_volume'])] for z in b]


def watch(cfg):
    """One connection to one account. Returns when the terminal is closed or another account is logged in."""
    a = account()
    if a is None: return
    if not a['login']:
        say(k='phase', phase='nologin'); time.sleep(3); return
    who = (a.pop('who'), a['server']); syms = {}
    for s in cfg['symbols']:
        n = find(s['names'])
        if not n or not mt5.symbol_select(n, True): continue
        i = mt5.symbol_info(n); unit = i.trade_tick_value / i.trade_tick_size if i.trade_tick_size else 0
        syms[s['id']] = dict(name=n, digits=i.digits, unit=unit, step=i.volume_step, min=i.volume_min, last=i.chart_mode == 1, text=i.description)
    say(k='hello', symbols=syms, account=a)
    seen = {}; sent = {}; price = {}; minute = {}; fresh = {}; deep = {}; moved = {}; slow = cold = 0; shown = None
    for s, q in syms.items():
        k = mt5.symbol_info_tick(q['name'])
        if k and k.time: seen[s] = k.time_msc; price[s] = (k.bid, k.ask, k.last); minute[s] = k.time // 60; say(k='first', s=s, x=[k.time_msc, k.bid, k.ask, k.last if q['last'] else k.bid])
    while True:
        now, dead, hot = time.time(), 0, set(HOT); every = now - cold > 0.1
        if every: cold = now
        for s, q in syms.items():
            if not every and s not in hot: continue
            k = mt5.symbol_info_tick(q['name'])
            if k is None: dead += 1; continue
            if s in hot and now - deep.get(s, 0) > 60:
                # MT5 can load minutes later than it shows them. Look at the last hours again and again, the server keeps only what changed.
                deep[s] = now; b = mt5.copy_rates_from_pos(q['name'], mt5.TIMEFRAME_M1, 0, 240)
                if b is not None and len(b): say(k='bars', s=s, x=bars(b))
            if not k.time or (k.time_msc == seen.get(s) and (k.bid, k.ask, k.last) == price.get(s)):
                if now - moved.setdefault(s, now) > 30: moved[s] = now; mt5.symbol_select(q['name'], True)  # quiet for long: ask for prices again
                continue
            moved[s] = now
            # For the lists the newest price is enough. On a chart every tick counts, so no high or low is missed. MT5 sometimes files a tick a
            # moment late, and two can carry the same millisecond: look back two seconds and send whatever was not sent yet.
            px, new, rows = 'last' if q['last'] else 'bid', (k.time_msc, k.bid, k.ask, k.last), []
            if s in hot:
                r = mt5.copy_ticks_from(q['name'], seen.get(s, k.time_msc) // 1000 - 2, 5000, mt5.COPY_TICKS_ALL); start = seen.get(s, 0) - 2000; had = sent.get(s); now_in = collections.Counter()
                for x in r if r is not None else ():
                    t = int(x['time_msc'])
                    if t < start: continue
                    key = (t, float(x['bid']), float(x['ask']), float(x['last'])); now_in[key] += 1
                    if x[px] > 0 and (now_in[key] > had[key] if had is not None else t > seen.get(s, 0)): rows.append([t, key[1], key[2], float(x[px])])
                if not now_in[new]: now_in[new] += 1; rows.append([k.time_msc, k.bid, k.ask, k.last if q['last'] else k.bid]) if had is None or not had[new] else None
                sent[s] = now_in
            else: sent.pop(s, None); rows = [[k.time_msc, k.bid, k.ask, k.last if q['last'] else k.bid]]
            seen[s] = max(k.time_msc, seen.get(s, 0)); price[s] = (k.bid, k.ask, k.last)
            if rows: say(k='tick', s=s, x=rows)
            m = k.time // 60
            if s in hot and (m != minute.get(s) or now - fresh.get(s, 0) > 3):  # the official candles, and all that were missed
                n = min(5000, max(2, m - minute.get(s, m) + 2)); b = mt5.copy_rates_from_pos(q['name'], mt5.TIMEFRAME_M1, 0, n)
                if b is not None and len(b): say(k='bars', s=s, x=bars(b))
                minute[s] = m; fresh[s] = now
        if now - slow > 0.5:
            slow = now; a = account()
            if a is None or not a['login'] or (a.pop('who'), a['server']) != who: return
            if a != shown: say(k='account', account=a); shown = a
        if every and syms and dead == len(syms): return
        time.sleep(0.004)


if __name__ == '__main__':
    (live if sys.argv[1] == 'live' else history)(json.loads(sys.argv[2]))

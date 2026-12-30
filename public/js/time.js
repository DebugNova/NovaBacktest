// Time zones, FX trading-day logic and formatting. All times are UTC seconds.
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const p2 = n => (n < 10 ? '0' : '') + n;

export class Zone {
  constructor(name) {
    this.name = name;
    const f = new Intl.DateTimeFormat('en-US', { timeZone: name, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
    const at = t => {
      const o = {};
      for (const p of f.formatToParts(new Date(t * 1000))) o[p.type] = +p.value;
      return Math.round(Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute, o.second) / 1000 - t);
    };
    this.t = [-1e12]; this.o = [at(0)];
    let prev = 0, po = this.o[0];
    for (let t = 0; t < 2114380800; t += 30 * 86400) {
      const o = at(t);
      if (o !== po) {
        let lo = prev, hi = t;
        while (hi - lo > 60) { const m = Math.floor((lo + hi) / 120) * 60; if (at(m) === po) lo = m; else hi = m; }
        this.t.push(hi); this.o.push(o); po = o;
      }
      prev = t;
    }
    this.t.push(1e12); this.k = 0;
  }
  off(t) {
    let k = this.k;
    if (t < this.t[k] || t >= this.t[k + 1]) {
      let lo = 0, hi = this.t.length - 2;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (this.t[m] <= t) lo = m; else hi = m - 1; }
      k = this.k = lo;
    }
    return this.o[k];
  }
  local(t) { return t + this.off(t); }
  toUtc(L) { const g = L - this.off(L); return L - this.off(g); }
  date(t) { return new Date(this.local(t) * 1000); } // read with getUTC*
}
const zones = {};
export const zone = name => zones[name] ??= new Zone(name);
export const NY = zone('America/New_York');

export const mod = (a, b) => ((a % b) + b) % b;
const DAY = 86400, WEEK = 604800, TWEEK = 5 * DAY;

// Trading calendars. Without one the forex rules apply. 'cme': the day starts at 18:00 New York (index futures, gold), as on
// TradingView's NQ1! and ES1!, so 4h candles start at 18:00, 22:00, 02:00, 06:00, 10:00 and 14:00. 'all': no breaks, UTC days (crypto).
export const CALS = { cme: { id: 'cme', shift: 6 * 3600 }, all: { id: 'all', all: true } };
// The FX trading day runs 17:00 to 17:00 New York time; the Sunday evening open belongs to Monday.
export function tradingDay(t, cal) {
  if (cal?.all) return Math.floor(t / DAY);
  let d = Math.floor((NY.local(t) + (cal ? cal.shift : 7 * 3600)) / DAY);
  const wd = mod(d + 4, 7);
  if (wd === 6) d -= 1; else if (wd === 0) d += 1;
  return d;
}
export const dayStart = (d, cal) => cal?.all ? d * DAY : NY.toUtc(d * DAY - (cal ? cal.shift : 7 * 3600));
// Days on which New York sessions and key opens are drawn: weekends count only where trading never stops.
export const nyDay = (t, cal) => cal?.all ? Math.floor((NY.local(t) + 7 * 3600) / DAY) : tradingDay(t);
export const restDay = (d, cal) => { const wd = mod(d + 4, 7); return !cal?.all && (wd === 0 || wd === 6); };
const monthStart = (y, m, cal) => { let d = Date.UTC(y, m, 1) / 1000 / DAY; const wd = mod(d + 4, 7); if (cal?.all) return d * DAY; if (wd === 6) d += 2; else if (wd === 0) d += 1; return dayStart(d, cal); };
// Whether the market is normally open at t. Holidays are not known here.
export function tradingHours(t, cal) {
  if (cal?.all) return true; const L = NY.local(t), wd = mod(Math.floor(L / DAY) + 4, 7), s = mod(L, DAY);
  if (wd === 6 || (wd === 5 && s >= 61200) || (wd === 0 && s < (cal ? 64800 : 61200))) return false; return !(cal && s >= 61200 && s < 64800);
}

// Trading seconds: a clock that pauses at weekends. Used to project the time axis past the last bar.
const REF = 3 * DAY + 17 * 3600;
export function tradeSec(t, cal) { if (cal?.all) return t; const L = NY.local(t) - REF, w = Math.floor(L / WEEK); return w * TWEEK + Math.min(L - w * WEEK, TWEEK); }
export function fromTradeSec(s, cal) { if (cal?.all) return s; const w = Math.floor(s / TWEEK); return NY.toUtc(w * WEEK + (s - w * TWEEK) + REF); }

const UNIT = { s: 1, m: 60, h: 3600 };
export function parseTf(id) {
  if (id === 'D' || id === '1D') return { id: 'D', kind: 'D', sec: DAY };
  if (id === 'W' || id === '1W') return { id: 'W', kind: 'W', sec: TWEEK };
  if (id === 'M' || id === '1M') return { id: 'M', kind: 'M', sec: 21.7 * DAY };
  const m = /^(\d{1,4})(s|m|h)$/.exec(id);
  if (!m) return null;
  const sec = m[1] * UNIT[m[2]];
  if (sec < 1 || sec >= DAY) return null;
  if (sec < 60) return 60 % sec ? null : { id: sec + 's', kind: 'I', sec }; // seconds exist only in Live
  if (sec % 60) return null;
  return { id: sec % 3600 === 0 ? sec / 3600 + 'h' : sec / 60 + 'm', kind: 'I', sec };
}
// Start and end of the candle that contains t. Up to 1h it aligns to the clock; above, to the 17:00 NY open (as TradingView does for FX).
export function bucket(t, tf, out = [0, 0]) {
  const cal = tf.cal;
  if (tf.kind === 'I') {
    if (3600 % tf.sec === 0) { out[0] = Math.floor(t / tf.sec) * tf.sec; out[1] = out[0] + tf.sec; return out; }
    const d = tradingDay(t, cal), s = dayStart(d, cal), e = s + DAY;
    out[0] = s + Math.floor((t - s) / tf.sec) * tf.sec; out[1] = t < e ? Math.min(out[0] + tf.sec, e) : out[0] + tf.sec;
    return out;
  }
  const d = tradingDay(t, cal);
  if (tf.kind === 'D') { out[0] = dayStart(d, cal); out[1] = dayStart(d + 1, cal); return out; }
  if (tf.kind === 'W') { const w = d - mod(d + 3, 7); out[0] = dayStart(w, cal); out[1] = dayStart(w + (cal?.all ? 7 : 5), cal); return out; }
  const x = new Date(d * DAY * 1000), y = x.getUTCFullYear(), m = x.getUTCMonth();
  out[0] = monthStart(y, m, cal); out[1] = monthStart(y, m + 1, cal);
  return out;
}
export const isDaily = tf => tf.kind !== 'I';
// Daily and longer bars open at 17:00 the evening before, so they are labelled by trading date.
export const labelDate = (t, tf, z) => isDaily(tf) ? new Date((NY.local(t) + 7 * 3600) * 1000) : z.date(t);
export const fmtDate = d => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} '${p2(d.getUTCFullYear() % 100)}`;
export const fmtTime = d => `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`;
export const fmtSec = d => `${fmtTime(d)}:${p2(d.getUTCSeconds())}`;
export const fmtFull = (t, z) => { const d = z.date(t); return `${DAYS[d.getUTCDay()]} ${fmtDate(d)}  ${fmtTime(d)}`; };
export const isoDate = d => `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`;
export const hm = s => { const [h, m] = s.split(':'); return h * 3600 + m * 60; };
export function fmtDur(s) {
  if (s < 3600) return Math.round(s / 60) + 'm';
  if (s < DAY) return Math.floor(s / 3600) + 'h ' + Math.round(s % 3600 / 60) + 'm';
  return Math.floor(s / DAY) + 'd ' + Math.floor(s % DAY / 3600) + 'h';
}

// Next (dir 1) or previous (dir -1) time the New York clock reads hh:mm on a trading weekday, strictly after/before t.
export function nextNyTime(t, hhmm, dir = 1) {
  const sec = hm(hhmm);
  let d = Math.floor(NY.local(t) / DAY) - dir;
  for (let i = 0; i < 12; i++, d += dir) {
    const u = NY.toUtc(d * DAY + sec), wd = mod(d + 4, 7);
    const open = wd >= 1 && wd <= 4 || (wd === 5 && sec < 17 * 3600) || (wd === 0 && sec >= 17 * 3600);
    if (open && (dir > 0 ? u > t : u < t)) return u;
  }
  return null;
}

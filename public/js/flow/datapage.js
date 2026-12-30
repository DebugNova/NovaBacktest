// The data page: markets, stored days, gaps, space, download of past days.
import { h, put, icon, ibtn, menu, modal, confirmBox, field, toggle, api, toast } from '../ui.js';
import { anim, flip } from '../motion.js';
import { bytes, count, short } from './fmt.js';
import { dayName, dayMs, DAY } from './calc/format.js';

const nice = d => new Date(dayMs(d)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const clock = t => new Date(t).toISOString().slice(11, 16), STATE = { waiting: 'Waiting', loading: 'Loading', checking: 'Checking', converting: 'Storing', done: 'Stored', failed: 'Failed', missing: 'Not published yet' };
export class DataPage {
  constructor(flow) { this.flow = flow; this.el = h('div', { class: 'fdata' }); this.sym = flow.S.market; this.build(); this.timer = setInterval(() => this.poll(), 700); this.full = setInterval(() => this.load(), 15000); }
  destroy() { clearInterval(this.timer); clearInterval(this.full); this.dead = true; }
  build() {
    const y = dayName(Date.now() - DAY); this.from = h('input', { type: 'date', value: dayName(Date.now() - 7 * DAY), max: y, min: '2020-01-01', 'aria-label': 'First day' }); this.to = h('input', { type: 'date', value: y, max: y, min: '2020-01-01', 'aria-label': 'Last day' });
    const quick = n => h('button', { class: 'chip', onclick: () => { this.to.value = y; this.from.value = dayName(dayMs(y) - (n - 1) * DAY); } }, `Last ${n} days`);
    put(this.el, h('header', { class: 'fdhead' }, h('h1', {}, 'Market data'), h('span', { class: 'sp' }), h('button', { class: 'btn', onclick: () => this.flow.showData(false) }, 'Back to the charts')),
      h('div', { class: 'fdgrid' }, h('div', { class: 'fdcol' }, h('section', { class: 'fcard' }, h('div', { class: 'fdline' }, h('h2', {}, 'Markets'), h('span', { class: 'sp' }), h('button', { class: 'chip', onclick: e => this.addMarket(e) }, icon('plus', 14), 'Add')), this.mk = h('ul', { class: 'fmks' }), h('p', { class: 'dim' }, 'Recording runs as long as the server window is open, also when this page is closed.')),
        h('section', { class: 'fcard' }, h('h2', {}, 'Download past days'), h('p', { class: 'dim' }, 'Free trade files of the exchange, about 20 MB per Bitcoin day. A day appears the day after. Past order books are not available, only what was recorded here.'), h('div', { class: 'fdrange' }, field('From', this.from), field('To', this.to)), h('div', { class: 'row' }, quick(3), quick(7), quick(30)), h('button', { class: 'btn primary', onclick: () => this.download() }, 'Download'), this.jobs = h('div', { class: 'fjobs' })),
        h('section', { class: 'fcard' }, h('h2', {}, 'Space'), this.space = h('div', {}))),
        h('section', { class: 'fcard fdays' }, this.title = h('h2', {}, 'Stored days'), this.list = h('div', { class: 'fdtable' })))); this.load();
  }
  async load() {
    try {
      const [mk, rec, sp] = await Promise.all([api('flow/markets'), api('flow/recorder'), api('flow/space')]); if (this.dead) return; this.all = mk.list; this.rec = rec;
      put(this.mk, rec.markets.map(m => h('li', { class: m === this.sym ? 'on' : '' }, h('button', { class: 'fmk', onclick: () => { this.sym = m; this.load(); } }, h('b', {}, m)), toggle('Record', rec.record.includes(m), async on => { try { this.rec = await api('flow/recorder', 'PUT', { record: on ? [...rec.record, m] : rec.record.filter(x => x !== m) }); toast(on ? `${m} is being recorded` : `${m} is no longer recorded`); this.load(); } catch (e) { toast(e.message, 'bad'); } }), ibtn('more', `${m}, options`, e => menu(e.currentTarget, [{ label: 'Open the chart', icon: 'chart', act: () => { this.flow.setMarket(m); this.flow.showData(false); } }, rec.markets.length > 1 ? { label: 'Remove from the list', icon: 'close', act: () => this.markets(rec.markets.filter(x => x !== m)) } : null]), '', 16))));
      const total = sp.trades + sp.book; put(this.space, h('dl', { class: 'fdl' }, [['Trades', bytes(sp.trades)], ['Order book', bytes(sp.book)], ['Together', bytes(total)], ['Free on this drive', bytes(sp.free)]].map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))), sp.lowDisk ? h('p', { class: 'dn' }, 'Less than 5 GB free: the order book is not recorded now.') : null,
        field('Keep the order book for', this.limit = h('select', { onchange: e => this.setLimit(+e.target.value) }, [[0, 'No limit'], [7, '7 days'], [14, '14 days'], [30, '30 days'], [90, '90 days']].map(([v, t]) => h('option', { value: v, selected: v === rec.bookDays }, t))), 'Older order books are deleted. Trades always stay.'), h('p', { class: 'dim fdir' }, 'Stored in ', h('span', {}, sp.dir)));
      await this.days();
    } catch (e) { if (!this.dead) put(this.list, h('p', { class: 'dn' }, e.message)); }
  }
  async setLimit(n) { if (n && !await confirmBox('Limit the order book', `Order books older than ${n} days will be deleted now and from now on. They cannot be downloaded again.`, 'Delete older ones', true)) return this.load(); await api('flow/recorder', 'PUT', { bookDays: n }); this.load(); }
  async markets(list) { try { this.rec = await api('flow/recorder', 'PUT', { markets: list }); if (!list.includes(this.sym)) this.sym = list[0]; this.load(); } catch (e) { toast(e.message, 'bad'); } }
  addMarket() {
    const box = h('div', { class: 'fpick' }), inp = h('input', { placeholder: 'Search, for example SOL', 'aria-label': 'Search market', autofocus: true }), show = () => put(box, (this.all || []).filter(m => !this.rec.markets.includes(m.symbol) && m.symbol.includes(inp.value.trim().toUpperCase())).slice(0, 60).map(m => h('button', { class: 'chip', onclick: () => { this.markets([...this.rec.markets, m.symbol]); dlg.close(); } }, m.symbol))); inp.oninput = show; show();
    const dlg = modal('Add a market', h('div', { class: 'setbox' }, inp, box), { width: 520 });
  }
  async days() {
    const sym = this.sym, d = await api('flow/days/' + sym); if (this.dead || sym !== this.sym) return; put(this.title, 'Stored days of ', h('b', {}, sym)); const key = JSON.stringify(d.map(x => [x.day, x.trades?.sum?.n, x.trades?.missing, x.trades?.source, x.book?.size])); if (key === this.key) return; this.key = key; const mk = (this.all || []).find(m => m.symbol === sym);
    flip(this.list, () => put(this.list, d.length ? h('table', {}, h('thead', {}, h('tr', {}, ['Day (UTC)', 'Trades from', 'Trades', 'Volume', 'Gaps', 'Order book', 'Size', ''].map((t, i) => h('th', { class: i > 1 && i < 7 ? 'num' : '' }, t)))), h('tbody', {}, d.map(x => this.row(x, sym, mk)))) : h('p', { class: 'soon' }, 'Nothing stored yet. Turn on recording, or download past days.')));
  }
  row(x, sym, mk) {
    const t = x.trades, b = x.book, today = x.day === dayName(Date.now()), base = mk?.base || '';
    return h('tr', { 'data-k': x.day }, h('td', {}, nice(x.day)), h('td', {}, t?.broken ? 'Damaged file' : t ? t.source === 'history' ? 'Exchange file' : 'Own recording' : 'None'), h('td', { class: 'num' }, t?.sum ? count(t.sum.n) : ''), h('td', { class: 'num' }, t?.sum && mk ? `${short((t.sum.buy + t.sum.sell) * mk.step)} ${base}` : ''),
      h('td', { class: 'num' }, t?.sum ? t.missing ? h('button', { class: 'fgap', title: 'Show the gaps', onclick: e => menu(e.currentTarget, [{ head: 'Missing trades, UTC' }, ...t.gapList.slice(0, 20).map(g => h('div', { class: 'menu-head' }, `${clock(g.t0)} to ${clock(g.t1)}, ${count(g.to - g.from + 1)} trades`)), today ? h('div', { class: 'menu-head' }, 'They are being loaded.') : null]) }, count(t.missing)) : 'none' : ''),
      h('td', { class: 'num' }, b ? `${clock(b.from)} to ${clock(b.to)}` : 'none'), h('td', { class: 'num' }, bytes((t?.size || 0) + (b?.size || 0))),
      h('td', { class: 'fdact' }, t?.sum ? h('button', { class: 'chip', onclick: () => { this.flow.replayDay(sym, x.day); } }, 'Replay') : null, ibtn('more', `${x.day}, options`, e => menu(e.currentTarget, [!today && t?.source !== 'history' ? { label: 'Load the full day from the exchange', icon: 'export', act: () => this.add([x.day]) } : null, t && !today ? { label: 'Delete trades', icon: 'trash', danger: true, act: () => this.forget(sym, x.day, 'trades') } : null, b && !today ? { label: 'Delete order book', icon: 'trash', danger: true, act: () => this.forget(sym, x.day, 'book') } : null, today ? { head: 'Today is still being recorded' } : null]), '', 16)));
  }
  async forget(sym, day, what) { if (!await confirmBox(`Delete ${what === 'book' ? 'the order book' : 'the trades'} of ${nice(day)}?`, what === 'book' ? 'A recorded order book cannot be downloaded again.' : 'Trades can be downloaded again later.', 'Delete', true)) return; try { await api(`flow/forget/${sym}/${day}?what=${what}`, 'POST'); this.key = ''; this.load(); } catch (e) { toast(e.message, 'bad'); } }
  download() { const a = dayMs(this.from.value), z = dayMs(this.to.value), out = []; if (!(a <= z)) return toast('The first day must be before the last one', 'bad'); for (let t = z; t >= a && out.length < 400; t -= DAY) out.push(dayName(t)); this.add(out); }
  async add(days) { try { await api('flow/downloads', 'POST', { do: 'add', symbol: this.sym, days }); const j = await this.poll(); if (!j.jobs.some(x => x.state !== 'done')) toast('These days are already stored'); } catch (e) { toast(e.message, 'bad'); } }
  async poll() {
    let d; try { d = await api('flow/downloads'); } catch { return { jobs: [] }; } if (this.dead) return d; const done = d.jobs.filter(j => j.state === 'done').length, open = d.jobs.filter(j => !['done', 'failed', 'missing'].includes(j.state)), sig = JSON.stringify(d); if (sig === this.sig) return d; this.sig = sig; if (done !== this.done) { this.done = done; this.days(); }
    const now = open.find(j => j.state !== 'waiting') || open[0], bad = d.jobs.filter(j => j.state === 'failed' || j.state === 'missing'), act = (t, k) => h('button', { class: 'chip', onclick: async () => { await api('flow/downloads', 'POST', { do: k }); this.poll(); } }, t);
    put(this.jobs, d.jobs.length ? [h('div', { class: 'fdline' }, h('b', {}, open.length ? `${done + bad.length + 1} of ${d.jobs.length}` : 'Finished'), h('span', { class: 'sp' }), open.length ? act(d.paused ? 'Resume' : 'Pause', d.paused ? 'resume' : 'pause') : null, open.length ? act('Cancel', 'cancel') : act('Clear list', 'clear')), now ? h('div', { class: 'fjob' }, h('span', {}, `${now.symbol} ${now.day}`), h('span', { class: 'dim' }, d.paused ? 'Paused' : STATE[now.state]), h('div', { class: 'meter' }, h('i', { style: { width: (now.size ? now.got / now.size * 100 : 0) + '%' } }))) : null, bad.slice(0, 6).map(j => h('div', { class: 'fjob' }, h('span', {}, `${j.symbol} ${j.day}`), h('span', { class: j.state === 'failed' ? 'dn' : 'dim' }, j.note || STATE[j.state])))] : null); return d;
  }
  enter() { anim(this.el, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], 180); }
}

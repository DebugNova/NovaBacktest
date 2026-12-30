// The short first tour: from an empty app to the first replayed trade. It points at the real buttons and never blocks the view.
import { h, put, ibtn, api, toast } from '../ui.js';
import { anim } from '../motion.js';
import { dayName, DAY } from './calc/format.js';
// at: what the card points at. done: goes on by itself when this is true. act: a button that does the step.
const STEPS = [
  { title: 'Welcome to order flow', text: 'You see who really buys and sells, not only where the price went. This tour takes two minutes and ends with your first paper trade. No real order can be sent from this app.' },
  { title: 'First you need a few days', at: '[aria-label^="Market data"]', text: 'Past days are free. The last five are enough for the start, about 100 MB for Bitcoin. They load in the background.', skip: f => f.days?.length >= 2, act: ['Load five days', f => f.tourDays()], done: f => f.tourHave >= 2, wait: f => f.tourNote || '' },
  { title: 'Play a past day', at: '.fmarket ~ .seg', text: 'Replay plays a stored day trade by trade. Nothing of the future is shown.', act: ['Switch to replay', f => { if (f.S.mode !== 'replay') f.setMode('replay'); else f.openFeed(); f.buildTop(); f.go('execution'); }], skip: f => f.S.mode === 'replay' && f.T, done: f => f.S.mode === 'replay' && f.T },
  { title: 'Start and speed', at: '.fbar .play', text: 'The button or the space bar starts and stops. Next to it you choose the speed. The day starts 15 minutes before New York opens.', act: ['Play', f => { if (f.S.speed < 40) f.speed(40); f.play(true); }], done: f => f.playing },
  { title: 'What you see', at: '.p-chart', text: f => `${f.S.eyes === 'safe' ? 'Blue bubbles are large buyers, orange ones large sellers.' : 'Green bubbles are large buyers, purple ones large sellers.'} Below run volume, delta and CVD: the difference between buying and selling. The lines come from the profile of yesterday.` },
  { title: 'Setups watch for you', at: '.p-checklist', text: 'Nine setups check their rules by themselves and tell you when one is ready. They never send an order. A click on one shows its rules.' },
  { title: 'Your first paper trade', at: '.p-order', text: 'Choose buy or sell, and look at stop and target on the chart. You can drag both. Then press the large button.', done: f => !!f.acc?.pos },
  { title: 'That is all you need', text: 'The trade is closed at stop or target, and lands in the journal (J). Before each session use the morning routine (Shift+M). Ctrl+K finds everything else.' },
];
export const tourMethods = {
  // A quiet offer in the bar below, so nothing is covered.
  offerTour() { return this.S.tour || this.win || this.tourCard ? null : h('span', { class: 'foffer' }, h('button', { class: 'chip', onclick: () => this.startTour() }, 'New here? Two minute tour'), ibtn('close', 'No tour, thanks', () => { this.S.tour = 1; this.save(); this.buildBar(); }, '', 13)); },
  startTour() { this.closePages(); this.endTour(true); this.tourAt = 0; this.tourCard = h('div', { class: 'ftour', role: 'dialog', 'aria-label': 'Short tour' }); this.el.work.append(this.tourCard); this.buildBar(); this.tourT = setInterval(() => this.tourBeat(), 300); this.tourStep(0); },
  endTour(quiet) { clearInterval(this.tourT); this.tourMark(null); this.tourCard?.remove(); this.tourCard = null; if (!quiet) { this.S.tour = 1; this.save(); this.buildBar(); } },
  tourMark(sel) { document.querySelectorAll('.ftmark').forEach(e => e.classList.remove('ftmark')); if (sel) document.querySelector('.flow ' + sel)?.classList.add('ftmark'); },
  tourStep(i) {
    while (STEPS[i]?.skip?.(this)) i++; const s = STEPS[this.tourAt = i]; if (!s) return this.endTour(); const last = i === STEPS.length - 1; put(this.tourCard, h('small', { class: 'dim' }, `${i + 1} of ${STEPS.length}`), h('b', {}, s.title), h('p', {}, typeof s.text === 'function' ? s.text(this) : s.text), this.tourSay = s.wait ? h('p', { class: 'dim', role: 'status' }, s.wait(this)) : null, h('div', { class: 'row' }, last ? null : h('button', { class: 'btn', onclick: () => this.endTour() }, 'End the tour'), s.act ? h('button', { class: 'btn', onclick: () => s.act[1](this) }, s.act[0]) : null, h('button', { class: 'btn primary', onclick: () => last ? this.endTour() : this.tourStep(i + 1) }, last ? 'Done' : 'Next'))); this.tourMark(s.at); this.tourWas = !!s.done?.(this); anim(this.tourCard, [{ opacity: 0.2 }, { opacity: 1 }], 160);
  },
  tourBeat() { const s = STEPS[this.tourAt]; if (!s || this.closed) return; if (s.wait && this.tourSay) { const t = s.wait(this); if (this.tourSay.textContent !== t) this.tourSay.textContent = t; } if (s.at && !document.querySelector('.ftmark')) this.tourMark(s.at); if (s.done && !this.tourWas && s.done(this)) this.tourStep(this.tourAt + 1); },
  // The last five finished days of the chosen market.
  async tourDays() {
    const sym = this.S.market, days = Array.from({ length: 5 }, (_, i) => dayName(Date.now() - (i + 1) * DAY)); try { await api('flow/downloads', 'POST', { do: 'add', symbol: sym, days }); } catch (e) { return toast(e.message, 'bad'); } clearInterval(this.tourLoad); this.tourNote = 'Starting the download'; const look = async () => { try { const j = (await api('flow/downloads')).jobs.filter(x => x.symbol === sym), ok = j.filter(x => x.state === 'done').length, bad = j.filter(x => x.state === 'failed'); this.tourNote = bad.length === j.length && j.length ? 'The download failed. Check the internet and try again' : `${ok} of ${j.length} days are stored`; this.tourHave = (await api('flow/days/' + sym)).filter(d => d.trades?.sum && d.trades.source === 'history').length; if (j.every(x => ['done', 'failed', 'missing'].includes(x.state))) clearInterval(this.tourLoad); } catch { /* next time */ } }; this.tourLoad = setInterval(look, 700); this.undo.push(() => clearInterval(this.tourLoad)); look();
  },
};

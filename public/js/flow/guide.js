// One help page per setup: what it is, how it looks for both directions, what looks similar but is not valid, all rules and the values in use.
import { h, put, seg } from '../ui.js';
import { anim } from '../motion.js';
import { Canvas } from './bias.js';
import { C, alpha } from './colors.js';
import { FONT } from './chart.js';
import { INFO, META, CODES } from './calc/setups/index.js';
import { SCHEMES, drawScheme } from './schemes.js';
export class GuidePage {
  constructor(flow, code) { this.flow = flow; this.side = 1; this.el = h('div', { class: 'fdata fguide' }); this.show(code); }
  destroy() { this.a?.destroy(); this.b?.destroy(); }
  enter() { anim(this.el, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], 180); }
  show(code) {
    const old = this.code; this.code = code; this.destroy(); const F = this.flow, I = INFO[code], S = F.S.setups[code], opt = small => ({ flip: this.side < 0, C, alpha, font: FONT, small }), main = h('div', { class: 'fscheme' }), bad = h('div', { class: 'fscheme' });
    const val = (m, v) => m.yes ? v ? 'yes' : 'no' : m.opts ? m.opts.find(o => o[0] === v)?.[1] ?? v : v === 0 && /^0 /.test(m.hint || '') ? 'fits the market' : String(v);
    put(this.el, h('header', { class: 'fdhead' }, h('h1', {}, 'Setups explained'), h('span', { class: 'sp' }), h('button', { class: 'btn', onclick: () => F.openSetupSettings('setups', code) }, 'Settings'), h('button', { class: 'btn', onclick: () => F.closeGuide() }, 'Back to the charts')),
      h('div', { class: 'fgcols' }, h('nav', { class: 'fgnav', 'aria-label': 'Setups' }, CODES.map(c => h('button', { class: c === code ? 'on' : '', 'aria-current': c === code ? 'page' : null, onclick: () => this.show(c) }, h('b', {}, c), h('span', {}, INFO[c].name)))),
        this.body = h('div', { class: 'fgbody' }, h('div', { class: 'fdline' }, h('div', {}, h('h2', {}, `${code}  ${I.name}`), h('p', { class: 'dim' }, `${I.type}. ${I.when}.`)), h('span', { class: 'sp' }), seg([[1, 'Long'], [-1, 'Short']], this.side, v => { this.side = v; this.a.now(); this.b.now(); }, 'Direction')), h('p', { class: 'fglead' }, I.idea),
          h('div', { class: 'fgpics' }, h('figure', {}, h('figcaption', {}, 'How it looks'), main), h('figure', {}, h('figcaption', { class: 'dn' }, 'Looks similar, but is not valid'), bad, h('p', {}, I.bad))),
          h('div', { class: 'fgtwo' }, h('section', {}, h('h3', {}, 'The rules'), h('ul', { class: 'fcheck' }, I.rules.map(([r, t]) => h('li', {}, h('i', {}, r), h('span', {}, t))))), h('section', {}, h('h3', {}, 'In short'), h('dl', { class: 'fdl' }, [['Stop', I.stop], ['Target', I.goal], ['Before you enter', 'Bias of the day first. Setups against it stay silent']].map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))), h('h3', {}, 'Values in use'), h('dl', { class: 'fdl' }, Object.entries(META[code]).map(([k, m]) => h('div', {}, h('dt', {}, m.label), h('dd', {}, val(m, S[k]))))))), h('p', { class: 'dim' }, 'The drawings are schematic, not real charts. Most values are start values that nobody has proven. The backtest shows how the setup did on your stored days.'))));
    this.a = new Canvas(main, (g, w, H) => drawScheme(g, w, H, SCHEMES[code].long, opt(false))); this.b = new Canvas(bad, (g, w, H) => drawScheme(g, w, H, SCHEMES[code].bad, opt(true))); if (old && old !== code) anim(this.body, [{ opacity: 0.2 }, { opacity: 1 }], 170);
  }
}

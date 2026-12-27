import { KMH } from '../sim/craft.js'; import { t, ord } from './i18n.js'; import { time } from './save.js';
export class Hud {
  constructor(el) { this.el = el; this.c = {}; }
  init(race, T) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, d = ''; for (let i = 0; i < T.n; i += 3) { const x = T.p[i * 3], z = T.p[i * 3 + 2]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); d += (i ? 'L' : 'M') + x.toFixed(0) + ' ' + z.toFixed(0); }
    const m = 130; this.race = race; this.T = T; this.c = {}; const trial = race.mode === 'trial', P = race.player;
    this.el.innerHTML = `<div class="pos">${trial ? '' : `<b id="hp"></b><span>/${race.crafts.length}</span>`}<em id="hl"></em></div><div class="clock"><b id="ht"></b><em id="hd"></em></div><svg class="map" viewBox="${x0 - m} ${z0 - m} ${x1 - x0 + 2 * m} ${z1 - z0 + 2 * m}"><path d="${d}Z"/><g id="hm">${race.crafts.map((c) => `<circle r="${c === P ? 95 : c.human ? 78 : 48}" class="${c === P ? 'me' : c.human ? 'pal' : ''}"/>`).join('')}</g></svg>
      <div class="dash"><div class="sp"><b id="hs">0</b><i>km/h</i></div><div class="bars"><label>${t('hull')}</label><div class="hull"><i id="hh"></i></div><label id="hbl">${t('breath')}</label><div class="br"><i></i><i></i><i></i></div></div></div><div id="tags">${race.online ? race.crafts.filter((c) => c.human && c !== P).map((c) => `<b data-i="${c.id}"></b>`).join('') : ''}</div><div class="msg" id="hg"></div><div class="fps" id="hf"></div>`;
    this.q = (id) => this.el.querySelector('#' + id); this.dots = [...this.el.querySelectorAll('circle')].sort((a, b) => a.classList.contains('me') - b.classList.contains('me')); this.br = [...this.el.querySelectorAll('.br i')]; this.others = [...race.crafts.filter((c) => c !== P), P]; this.dots.forEach((q) => q.parentNode.appendChild(q)); this.msgT = 0; this.k = 0; this.tagEls = [...this.el.querySelectorAll('#tags b')].map((e) => { const c = race.byId[+e.dataset.i]; e.textContent = c.name; return [e, c]; });
  }
  set(id, v, p = 'textContent') { if (this.c[id] === v) return; this.c[id] = v; this.q(id)[p] = v; }
  clear() { this.q('hg').className = 'msg'; this.msgT = 0; }
  msg(s, cls = '', dur = 1.5) { const g = this.q('hg'); if (!g) return; g.textContent = s; g.className = 'msg'; void g.offsetWidth; g.className = 'msg show ' + cls; this.msgT = dur; }
  tags(view) { for (const [e, c] of this.tagEls) { const q = view.tag(c); if (!q) { e.style.opacity = 0; continue; } e.style.opacity = Math.min(1, 1.4 - q[2] / 220); e.style.transform = `translate(${((q[0] + 1) * innerWidth / 2).toFixed(1)}px,${((1 - q[1]) * innerHeight / 2).toFixed(1)}px) translate(-50%,-100%)`; } }
  update(dt, delta) {
    const r = this.race, P = r.player; if (this.msgT > 0 && (this.msgT -= dt) <= 0) this.q('hg').className = 'msg';
    if (r.mode !== 'trial') this.set('hp', P.rank); this.set('hl', `${t('lap')} ${Math.max(1, Math.min(r.laps, P.lap + 1))}/${r.laps}`); this.set('ht', time(Math.max(0.001, P.done ? P.total : r.t)).replace('–', '0:00.00')); this.set('hd', delta != null && Math.abs(delta) < 60 ? (delta >= 0 ? '+' : '−') + Math.abs(delta).toFixed(2) : ''); this.q('hd').className = delta < 0 ? 'good' : 'bad';
    this.set('hs', Math.round(P.v * KMH)); const h = P.shield / P.spec.shield, hh = this.q('hh'); hh.style.transform = `scaleX(${h.toFixed(3)})`; hh.className = h < 0.28 ? 'low' : P.repairing ? 'fix' : ''; this.br.forEach((b, i) => { const v = Math.max(0, Math.min(1, P.souffle - i)); b.style.setProperty('--v', v.toFixed(2)); b.classList.toggle('full', v >= 1); }); this.set('hbl', P.drafting ? t('draft') : t('breath')); this.q('hbl').className = P.drafting ? 'draft' : '';
    if ((this.k = (this.k + 1) % 3) === 0) this.others.forEach((c, i) => { const q = this.T.idx(c.s) * 3, e = this.dots[i]; e.setAttribute('cx', this.T.p[q] | 0); e.setAttribute('cy', this.T.p[q + 2] | 0); if (c.state === 'dead') e.style.display = 'none'; });
  }
}

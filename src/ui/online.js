import { Net, cleanName, cleanCode, MAX } from '../net/net.js'; import { relayUrl } from '../net/relay.js'; import { TRACKS } from '../sim/tracks.js'; import { CRAFTS } from '../sim/craft.js'; import { POINTS, FIELD } from '../sim/race.js'; import { t, pick, TRACK_NAMES, CRAFT_TEXT } from './i18n.js'; import { save, store } from './save.js';
const SITE = 'https://laurent-67370.github.io/tramontane/';
// Rooms and race organisation. `g` gives access to the game (screens, loading, race).
export class Online {
  constructor(g) { this.g = g; this.net = null; this.r = 0; }
  get racing() { return !!this.cfg; }
  entry(err = '', code = '', why = '') {
    const g = this.g; g.screen(`<div class="top">${g.backBtn()}<h2>${t('net')}</h2></div>${err ? `<p class="err" role="alert">${t(err === 'eNet' && relayUrl() ? 'eNetR' : err)}${why ? ` <small>${g.esc(why)}</small>` : ''}</p>` : ''}<div class="net"><label class="nick"><b>${t('nick')}</b><input type="text" id="nick" maxlength="14" autocomplete="off" spellcheck="false" value="${g.esc(save.name)}"></label><section><b>${t('create')}</b><p>${t('createD')}</p><button class="cta" data-n="c" data-first>${t('create')}</button></section><section><b>${t('join')}</b><p>${t('joinD')}</p><div class="in"><input type="text" id="code" maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="${t('code')}" value="${g.esc(code)}"><button class="cta" data-n="j">${t('join')}</button></div></section></div>`, 'sheet', () => g.menu());
    const go = (host) => { save.name = cleanName(document.querySelector('#nick').value); store(); const c = cleanCode(document.querySelector('#code').value); if (!host && c.length !== 5) return this.entry('eNone', c); this.connect(host, c); };
    g.on('[data-back]', () => g.menu()); g.on('[data-n]', (b) => go(b.dataset.n === 'c')); document.querySelector('#code').addEventListener('keydown', (e) => { if (e.key === 'Enter') go(false); });
  }
  async connect(host, code) {
    const g = this.g; this.leave(); g.screen(`<h2>${t('connecting')}…</h2><nav><button data-a>${t('back')}</button></nav>`, 'pause', () => { this.leave(); this.entry('', code); }); g.on('[data-a]', () => { this.leave(); this.entry('', code); });
    const n = this.net = new Net({ name: save.name || (host ? 'Skipper' : 'Mousse'), craft: save.craft }, { lobby: () => this.lobby(), go: (c) => this.begin(c), start: (r, at) => { if (this.cfg?.r === r) this.at = at; }, states: (r, a, from) => this.receive(r, a, from), loaded: (r, id) => this.loaded(r, id), left: (p) => this.left(p), returned: (id) => this.returned(id), gone: (e) => { this.stop(); g.leaveRace(); this.entry(e); } });
    try { await (host ? n.create() : n.join(code)); if (this.net === n) { this.show = true; this.lobby(); } } catch (e) { if (this.net !== n) return; n.close(); this.net = null; this.entry(typeof e === 'string' ? e : 'eNet', code, n.why); }
  }
  leave() { this.net?.close(); this.net = null; this.stop(); this.show = false; }
  stop() { this.cfg = null; this.at = null; clearTimeout(this.wait); if (this.net) this.net.lock = false; }
  lobby() {
    if (!this.net || !this.show) return; const g = this.g, n = this.net, R = n.room, H = n.host, T = TRACKS[R.track] || TRACKS[0], keep = document.activeElement?.dataset?.f, y = document.querySelector('.lobby>*')?.scrollTop || 0, all = [...R.players].sort((a, b) => (R.pts[b.id] || 0) - (R.pts[a.id] || 0));
    const seg = (k, l, v) => `<div class="seg" role="group">${l.map(([q, s]) => `<button data-${k}="${q}" data-f="${k}${q}" aria-pressed="${v === q}" ${H ? '' : 'disabled'}>${s}</button>`).join('')}</div>`, alone = R.players.length < 2;
    g.screen(`<div class="top"><button class="back" data-back>${t('leave')}</button><h2>${t('room')}</h2><span class="roomcode">${g.esc(n.code)}</span><button class="back" data-share data-f="share">${t('share')}</button></div><div class="lobby"><section><ul>${all.map((p) => `<li class="${p.id === n.id ? 'me' : ''}"><b>${g.esc(p.name)}</b><span>${p.id === 'h' ? t('host') + ', ' : ''}${CRAFT_TEXT[CRAFTS[p.craft]?.id || 'mistral'][0]}</span><span>${R.pts[p.id] || 0} ${t('pts')}</span></li>`).join('')}</ul>${n.back ? `<p role="status">${t('again')}</p>` : H && alone ? `<p>${t('alone')}</p>` : ''}</section><section class="set"><button class="trk ${T.biome} ${T.mood}" data-trk data-f="trk" ${H ? '' : 'disabled'}>${g.mapPath(TRACKS.indexOf(T))}<b>${pick(TRACK_NAMES[T.id])}</b>${H ? `<span>${t('change')}</span>` : ''}</button><div>${t('pickCraft')}</div>${`<div class="seg">${CRAFTS.map((c, i) => `<button data-cr="${i}" data-f="cr${i}" aria-pressed="${n.me.craft === i}">${CRAFT_TEXT[c.id][0]}</button>`).join('')}</div>`}<div><span>${t('bots')}</span>${seg('bt', [[1, t('on')], [0, t('off')]], R.bots ? 1 : 0)}</div>${R.bots ? seg('lv', [0, 1, 2].map((l) => [l, t('l' + l)]), R.level) : ''}${H ? `<button class="cta" data-go data-first data-f="go" ${alone ? 'disabled' : ''}>${t('start')}</button>` : `<p>${t(R.racing ? 'racing' : 'hostpick')}</p>`}</section></div>`, 'sheet', () => {});
    const first = document.querySelector('.lobby>*'); if (first) first.scrollTop = y; if (keep) document.querySelector(`[data-f="${keep}"]`)?.focus({ preventScroll: true });
    g.on('[data-back]', () => { this.leave(); g.leaveRace(); g.menu(); }); g.on('[data-share]', (b) => this.share(b)); g.on('[data-cr]', (b) => { save.craft = +b.dataset.cr; store(); n.setCraft(save.craft); this.lobby(); }); if (!H) return;
    g.on('[data-bt]', (b) => { R.bots = b.dataset.bt === '1'; n.sync(); }); g.on('[data-lv]', (b) => { R.level = +b.dataset.lv; n.sync(); }); g.on('[data-trk]', () => { this.show = false; g.pickTrack((i) => { if (i != null) R.track = i; this.show = true; n.sync(); }); }); g.on('[data-go]', () => this.launch());
  }
  async share(b) {
    const url = `${SITE}?salon=${this.net.code}`, text = `Tramontane, ${t('code')} : ${this.net.code}\n${url}`; if (window.TramontaneNative?.share) return TramontaneNative.share(text);
    try { if (navigator.share) return await navigator.share({ title: 'Tramontane', text }); await navigator.clipboard.writeText(text); b.textContent = t('copied'); } catch { /* cancelled: the code stays on screen */ }
  }
  // --- host: builds the grid, waits for everyone, sets the start time
  launch() {
    const n = this.net, R = n.room; if (R.players.length < 2) return; this.score(); const humans = R.players.slice(0, MAX).map((p) => ({ id: p.id, name: p.name, craft: p.craft }));
    const grid = humans.map((p, i) => i).sort((a, b) => (R.pts[humans[a].id] || 0) - (R.pts[humans[b].id] || 0) || Math.random() - 0.5); // leaders start behind
    const cfg = { r: ++this.r, track: R.track, level: R.level, seed: (Math.random() * 1e6) | 0, field: R.bots ? FIELD : humans.length, grid, humans }; R.racing = true; this.ready = new Set(); this.gone = new Set(); this.scored = false; n.all({ k: 'go', cfg }); n.sync(); this.begin(cfg);
  }
  async begin(cfg) {
    const n = this.net, me = cfg.humans.findIndex((h) => h.id === n.id); if (me < 0) return; this.stop(); this.cfg = cfg; this.me = me; this.show = false; n.lock = true; this.sent = 0; clearTimeout(this.wait);
    await this.g.netRace(cfg, me, n.host); if (this.cfg !== cfg || this.net !== n) return; n.loaded(cfg.r); if (n.host) this.wait = setTimeout(() => this.fire(), 30000);
  }
  loaded(r, id) { if (this.cfg?.r !== r || this.at) return; this.ready.add(id); this.check(); }
  check() { if (this.cfg && !this.at && this.ready.has('h') && this.cfg.humans.every((h) => this.ready.has(h.id) || this.gone.has(h.id))) this.fire(); }
  fire() { clearTimeout(this.wait); if (!this.cfg || this.at) return; this.at = this.net.clock() + 4.2; this.net.all({ k: 'st', r: this.cfg.r, at: this.at }); }
  left(p) { if (!p) return; this.g.toast(`${p.name} ${t('left')}`); this.gone?.add(p.id); const i = this.cfg ? this.cfg.humans.findIndex((h) => h.id === p.id) : -1, c = i >= 0 && this.g.race?.byId?.[i]; if (c && c.net) { c.net = false; if (c.state === 'fall') c.state = 'run'; } this.check(); }
  returned(id) { this.gone?.delete(id); const i = this.cfg ? this.cfg.humans.findIndex((h) => h.id === id) : -1, c = i >= 0 && this.g.race?.byId?.[i]; if (c && c !== this.g.race.player) c.net = true; }
  wake() { this.net?.wake(); }
  receive(r, a, from) {
    const race = this.g.race; if (!this.cfg || this.cfg.r !== r || !race?.online || !Array.isArray(a)) return;
    if (from) { const i = this.cfg.humans.findIndex((h) => h.id === from); a = a.slice(0, 1).filter((s) => Array.isArray(s) && s[0] === i); }
    for (const s of a.slice(0, 32)) if (Array.isArray(s)) race.receive(s);
  }
  // Each frame: advance to the shared clock and publish what we own.
  frame(input) {
    const race = this.g.race, n = this.net; if (!this.cfg || !n || this.at == null) return; const now = n.clock() - this.at; race.syncTo(now, input);
    if (now - this.sent > 0.05) { this.sent = now; this.odd = !this.odd; if (n.host) n.states(this.cfg.r, race.crafts.filter((c) => c.human || c.done || this.odd).map((c) => (c.net ? c.nt : race.pack(c))).filter(Boolean)); else n.states(this.cfg.r, [race.pack(race.player)]); }
    if (n.host && !this.scored && race.crafts.every((c) => !c.human || c.done || c.state === 'dead')) { this.closeT = this.closeT || now + 1.5; if (now > this.closeT) { this.closeT = 0; this.score(); n.sync(); } }
  }
  score() { const race = this.g.race, R = this.net.room; if (!this.cfg || this.scored) return; this.scored = true; R.racing = false; race.order.forEach((c, i) => { if (c.human && c.done) { const id = this.cfg.humans[c.id].id; R.pts[id] = (R.pts[id] || 0) + (POINTS[i] || 0); } }); }
}

import { Net, cleanName, cleanCode, cleanVer, MAX, SAYS } from '../net/net.js'; import { relayUrl } from '../net/relay.js'; import { TRACKS, CUPS, ONEWAY } from '../sim/tracks.js'; import { CRAFTS } from '../sim/craft.js'; import { POINTS, FIELD, ELIM } from '../sim/race.js'; import { crewSize, crewScores, crewOrder } from '../sim/crews.js'; import { t, crewName, pick, TRACK_NAMES, CRAFT_TEXT, CUP_NAMES } from './i18n.js'; import { save, store } from './save.js'; import { colorOf, swatch, canFly } from './colors.js'; import { uid, record, versus, history } from './duels.js'; import { VERSION, SITE, num, update } from './update.js';
export const sayBar = () => Array.from({ length: SAYS }, (_, i) => `<button data-e="${i}" data-f="e${i}">${t('say' + i)}</button>`).join('');
export async function shareText(text, b) {
  if (window.TramontaneNative?.share) return TramontaneNative.share(text);
  try { if (navigator.share) return await navigator.share({ title: 'Tramontane', text }); await navigator.clipboard.writeText(text); b.textContent = t('copied'); } catch { /* cancelled */ }
}
// Rooms and race organisation. `g` gives access to the game (screens, loading, race).
// The cup and its direction travel apart (cup 0-3, rev 0-1): versions before 1.32 only know the first.
const HALF = CUPS.length / 2, cupOf = (q) => (q.cup || 0) % HALF + (q.rev ? HALF : 0);
export class Online {
  constructor(g) { this.g = g; this.net = null; this.r = 0; }
  get racing() { return !!this.cfg; }
  entry(err = '', code = '', why = '') {
    const g = this.g; g.screen(`<div class="top">${g.backBtn()}<h2>${t('net')}</h2><button class="back" data-hist>${t('history')}</button></div>${err ? `<p class="err" role="alert">${t(err === 'eNet' && relayUrl() ? 'eNetR' : err)}${why ? ` <small>${g.esc(why)}</small>` : ''}</p>` : ''}<div class="net"><label class="nick"><b>${t('nick')}</b><input type="text" id="nick" maxlength="14" autocomplete="off" spellcheck="false" value="${g.esc(save.name)}"></label><section><b>${t('create')}</b><p>${t('createD')}</p><div class="row"><button class="cta" data-n="c" data-first>${t('create')}</button><button data-n="d">${t('duel')}</button></div></section><section><b>${t('join')}</b><p>${t('joinD')}</p><div class="in"><input type="text" id="code" maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="${t('code')}" value="${g.esc(code)}"><button class="cta" data-n="j">${t('join')}</button></div></section></div>`, 'sheet', () => g.menu());
    const go = (k) => { const host = k !== 'j'; save.name = cleanName(document.querySelector('#nick').value); store(); const c = cleanCode(document.querySelector('#code').value); if (!host && c.length !== 5) return this.entry('eNone', c); this.connect(host, c, k === 'd'); };
    g.on('[data-back]', () => g.menu()); g.on('[data-hist]', () => { save.name = cleanName(document.querySelector('#nick').value); store(); history(g, () => this.entry()); }); g.on('[data-n]', (b) => go(b.dataset.n)); document.querySelector('#code').addEventListener('keydown', (e) => { if (e.key === 'Enter') go('j'); });
  }
  async connect(host, code, duel) {
    const g = this.g; this.leave(); g.screen(`<h2>${t('connecting')}…</h2><nav><button data-a>${t('back')}</button></nav>`, 'pause', () => { this.leave(); this.entry('', code); }); g.on('[data-a]', () => { this.leave(); this.entry('', code); });
    const n = this.net = new Net({ name: save.name || (host ? 'Skipper' : 'Mousse'), craft: save.craft, col: colorOf(CRAFTS[save.craft].id), v: VERSION(), u: uid() }, { lobby: () => this.lobby(), go: (c) => this.begin(c), start: (r, at) => { if (this.cfg?.r === r) this.at = at; }, states: (r, a, from) => this.receive(r, a, from), outs: (r, o) => this.outs(r, o), loaded: (r, id) => this.loaded(r, id), left: (p) => this.left(p), returned: (id) => this.returned(id), say: (id, v) => this.heard(id, v), want: (id) => { const R = this.net.room; if (!R.racing && !R.want?.includes(id)) { R.want = [...(R.want || []), id]; this.net.sync(); } }, gone: (e) => { this.stop(); g.leaveRace(); this.entry(e); } });
    if (duel) Object.assign(n.room, { max: 2, bots: false }); // two players, no bots to begin with
    try { await (host ? n.create() : n.join(code)); if (this.net === n) { this.show = true; this.lobby(); } } catch (e) { if (this.net !== n) return; n.close(); this.net = null; this.entry(typeof e === 'string' ? e : 'eNet', code, n.why); }
  }
  leave() { this.net?.close(); this.net = null; this.stop(); this.show = false; this.view = ''; }
  stop() { this.cfg = null; this.at = null; clearTimeout(this.wait); if (this.net) this.net.lock = false; }
  // Our own history, once per race: the host sends the result with the room.
  note() { const n = this.net, x = n?.room.res; if (!x || x.id === n.noted) return; n.noted = x.id; if (record(x, n.id)) this.g.reward(); }
  other() { const n = this.net, l = n?.room.players || []; return l.length === 2 ? l.find((p) => p.id !== n.id) : null; }
  lobby() {
    this.note();
    if (this.net && this.view === 'stand') return this.standings();
    if (!this.net || !this.show) return; const g = this.g, n = this.net, R = n.room, H = n.host, T = TRACKS[R.track] || TRACKS[0], keep = document.activeElement?.dataset?.f, y = document.querySelector('.lobby>*')?.scrollTop || 0, tour = R.tour && !R.tour.done ? R.tour : null, pts = tour ? tour.table : R.pts, cup = CUPS[cupOf(tour || R)], isCup = tour || R.mode === 'cup', all = [...R.players].sort((a, b) => (pts[b.id] || 0) - (pts[a.id] || 0));
    const seg = (k, l, v) => `<div class="seg" role="group">${l.map(([q, s]) => `<button data-${k}="${q}" data-f="${k}${q}" aria-pressed="${v === q}" ${H ? '' : 'disabled'}>${s}</button>`).join('')}</div>`, alone = R.players.length < 2, elim = !isCup && R.mode === 'elim', team = tour ? !!tour.team : !!R.team && !elim, old = this.strict() && this.behind();
    g.screen(`<div class="top"><button class="back" data-back>${t('leave')}</button><h2>${t(R.max === 2 ? 'duel' : 'room')}</h2><span class="roomcode">${g.esc(n.code)}</span><button class="back" data-share data-f="share">${t('share')}</button></div><div class="lobby"><section><ul>${all.map((p) => `<li class="${p.id === n.id ? 'me' : ''}"><i class="dot" style="${swatch(CRAFTS[p.craft]?.id || 'mistral', p.col)}"></i><b>${g.esc(p.name)}</b><span>${p.id === 'h' ? t('host') + ', ' : ''}${CRAFT_TEXT[CRAFTS[p.craft]?.id || 'mistral'][0]}</span><span>${pts[p.id] || 0} ${t('pts')}</span></li>`).join('')}</ul>${tour || elim ? (team ? `<p>${t('team')}</p>` : '') : `<div class="tm">${seg('tm', [[0, t('solo')], [1, t('team')]], team ? 1 : 0)}</div>${alone ? '' : ((v) => (v ? `<p class="tmd">${g.esc(v)}</p>` : team ? `<p class="tmd">${t('teamD')}</p>` : ''))(versus(this.other(), team))}`}${n.back ? `<p role="status">${t('again')}</p>` : H && alone ? `<p>${t(R.max === 2 ? 'duelAlone' : 'alone')}</p>` : ''}${this.versions()}${alone ? '' : `<div class="say">${sayBar()}</div>`}</section><section class="set">${tour ? '' : seg('md', [['one', t('one')], ['cup', t('cup')], ['elim', t('elim')]], isCup ? 'cup' : elim ? 'elim' : 'one')}${isCup ? `<button class="trk" data-cup data-f="trk" ${H && !tour ? '' : 'disabled'}>${g.mapPath(cup.tracks[tour ? tour.round : 0])}<b>${pick(CUP_NAMES[cup.id])}</b><span>${tour ? `${t('round')} ${tour.round + 1}/4` : H ? t('change') : t('rounds')}</span></button>` : `<button class="trk ${T.biome} ${T.mood}" data-trk data-f="trk" ${H ? '' : 'disabled'}>${g.mapPath(TRACKS.indexOf(T))}<b>${pick(TRACK_NAMES[T.id])}</b>${H ? `<span>${t('change')}</span>` : ''}</button>`}${`<div class="seg" role="group" aria-label="${t('pickCraft')}">${CRAFTS.map((c, i) => `<button data-cr="${i}" data-f="cr${i}" aria-pressed="${n.me.craft === i}" ${canFly(i) ? '' : `class="off" title="${t('howCraft')}" disabled`}>${CRAFT_TEXT[c.id][0]}</button>`).join('')}<button data-col data-f="col" aria-label="${t('colors')}"><i class="dot" style="${swatch(CRAFTS[n.me.craft].id, n.me.col)}"></i></button></div>`}${tour ? '' : `<div class="bots"><button data-q data-f="q" class="why">${t('bots')}<i>?</i></button>${seg('bt', [[-1, t('noBots')], ...[0, 1, 2].map((l) => [l, t('l' + l)])], R.bots ? R.level : -1)}</div>`}${H ? `<button class="cta" data-go data-first data-f="go" ${alone || old || (tour && R.racing) ? 'disabled' : ''}>${t(tour ? 'next' : isCup ? 'startCup' : 'start')}</button>${tour ? `<button data-stop data-f="stop" ${R.racing ? 'disabled' : ''}>${t('stopCup')}</button>` : ''}` : `<p>${t(R.racing ? 'racing' : tour ? 'hostnext' : 'hostpick')}</p>`}</section></div>`, 'sheet', () => {});
    const first = document.querySelector('.lobby>*'); if (first) first.scrollTop = y; if (keep) document.querySelector(`[data-f="${keep}"]`)?.focus({ preventScroll: true });
    g.on('[data-back]', () => { this.leave(); g.leaveRace(); g.menu(); }); g.on('[data-share]', (b) => this.share(b)); g.on('[data-reload]', () => update(n.code)); g.on('[data-cr]', (b) => { save.craft = +b.dataset.cr; store(); n.setCraft(save.craft, colorOf(CRAFTS[save.craft].id)); this.lobby(); }); g.on('[data-q]', () => { this.show = false; g.help(() => { if (this.net !== n) return; this.show = true; this.lobby(); }); }); g.on('[data-col]', () => { this.show = false; g.colors(() => { if (this.net !== n) return; this.show = true; n.setCraft(save.craft, colorOf(CRAFTS[save.craft].id)); this.lobby(); }); }); if (!H) return;
    g.on('[data-bt]', (b) => { const v = +b.dataset.bt; R.bots = v >= 0; if (R.bots) R.level = v; else R.team = false; n.sync(); }); g.on('[data-tm]', (b) => { R.team = b.dataset.tm === '1'; if (R.team) R.bots = true; n.sync(); }); g.on('[data-md]', (b) => { R.mode = b.dataset.md; if (R.mode === 'elim' && !R.bots && R.players.length < 3) R.bots = true; n.sync(); }); g.on('[data-stop]', () => { R.tour = null; n.sync(); }); g.on('[data-cup]', () => { this.show = false; g.pickCup((i) => { if (i != null) { R.cup = i % HALF; R.rev = i >= HALF ? 1 : 0; } this.show = true; n.sync(); }); }); g.on('[data-trk]', () => { this.show = false; g.pickTrack((i) => { if (i != null) R.track = i; this.show = true; n.sync(); }); }); g.on('[data-go]', () => this.launch());
  }
  // Elimination (1.17) and the circuits of the fourth cup (1.22), like every circuit the other way round (1.32), do not exist in older versions.
  strict() { const R = this.net.room, T = R.tour && !R.tour.done ? R.tour : null; if (R.players.some((p) => p.craft > 3)) return 'verCraft'; if (T ? T.team : R.team && R.mode !== 'elim') return 'verTeam'; if (R.mode === 'elim' && !T) return 'verElim'; const l = T || R.mode === 'cup' ? CUPS[cupOf(T || R)].tracks : [R.track]; return l[0] >= ONEWAY ? 'verRev' : l.some((i) => i > 11) && 'verTrack'; }
  behind() { return this.net.room.players.some((p) => num(p.v) < num(VERSION())); }
  // Different versions in the room: says who has to update.
  versions() {
    const n = this.net, P = n.room.players, top = P.reduce((a, p) => (num(p.v) > num(a) ? p.v : a), VERSION()), late = P.filter((p) => num(p.v) < num(top)); if (!late.length) return '';
    const mine = late.some((p) => p.id === n.id), names = late.filter((p) => p.id !== n.id).map((p) => `${this.g.esc(p.name)} (${cleanVer(p.v) || t('oldVer')})`).join(', ');
    return `<div class="err ver" role="status"><b>${t('verDiff')}</b> ${mine ? `${t('verYou')} ${VERSION()}, ${t('verLast')} ${top}. ${t(window.TramontaneNative?.ios ? 'verIos' : window.TramontaneNative ? 'verApp' : 'verWeb')}` : `${t('verThem')} ${names}, ${t('verLast')} ${top}.`}${this.strict() ? ` ${t(this.strict())}` : ''}${mine && window.TramontaneNative?.ios ? '' : mine && window.TramontaneNative ? `<button data-reload data-f="reload">${t('updGo')}</button>` : mine && !n.host ? `<button data-reload data-f="reload">${t('reload')}</button>` : ''}</div>`;
  }
  async share(b) {
    const url = `${SITE}?salon=${this.net.code}`, text = `Tramontane, ${t('code')} : ${this.net.code}\n${url}`; return shareText(text, b);
  }
  // --- host: builds the grid, waits for everyone, sets the start time
  launch() {
    const n = this.net, R = n.room; if (R.players.length < 2 || (R.tour && !R.tour.done && R.racing) || (this.strict() && this.behind())) return; this.score();
    if (R.mode === 'cup' || (R.tour && !R.tour.done)) { if (!R.tour || R.tour.done) R.tour = { cup: R.cup || 0, rev: R.rev ? 1 : 0, round: 0, table: {}, names: {}, done: false }; } else R.tour = null; const tour = R.tour, pts = tour ? tour.table : R.pts; R.want = []; R.crews = null; const humans = R.players.slice(0, MAX).map((p) => ({ id: p.id, name: p.name, craft: p.craft, col: p.col, u: p.u }));
    const grid = humans.map((p, i) => i).sort((a, b) => (pts[humans[a].id] || 0) - (pts[humans[b].id] || 0) || Math.random() - 0.5); // leaders start behind
    const elim = !tour && R.mode === 'elim', fresh = tour && !tour.round, size = !elim && (tour && !fresh ? tour.team : R.team) ? crewSize(tour && !fresh ? tour.team : humans.length, FIELD) : null; if (fresh) { tour.team = size?.n || 0; tour.crews = size ? Array(size.field / size.n).fill(0) : null; }
    const cfg = { r: ++this.r, elim, team: size?.n || 0, track: tour ? CUPS[cupOf(tour)].tracks[tour.round] : R.track, cup: tour ? { i: cupOf(tour), round: tour.round } : null, level: R.level, seed: (Math.random() * 1e6) | 0, field: size ? size.field : R.bots ? (elim ? Math.max(ELIM, humans.length) : FIELD) : humans.length, grid, humans }; R.racing = true; this.ready = new Set(); this.gone = new Set(); this.scored = false; this.closeT = 0; n.all({ k: 'go', cfg }); n.sync(); this.begin(cfg);
  }
  async begin(cfg) {
    const n = this.net, me = cfg.humans.findIndex((h) => h.id === n.id); if (me < 0) return; this.stop(); this.cfg = cfg; this.me = me; this.show = false; this.view = ''; n.lock = true; this.sent = this.told = 0; clearTimeout(this.wait);
    await this.g.netRace(cfg, me, n.host); if (this.cfg !== cfg || this.net !== n) return; n.loaded(cfg.r); if (n.host) this.wait = setTimeout(() => this.fire(), 30000);
  }
  loaded(r, id) { if (this.cfg?.r !== r || this.at) return; this.ready.add(id); this.check(); }
  check() { if (this.cfg && !this.at && this.ready.has('h') && this.cfg.humans.every((h) => this.ready.has(h.id) || this.gone.has(h.id))) this.fire(); }
  fire() { clearTimeout(this.wait); if (!this.cfg || this.at) return; this.at = this.net.clock() + 4.2; this.net.all({ k: 'st', r: this.cfg.r, at: this.at }); }
  left(p) { if (!p) return; this.g.toast(`${p.name} ${t('left')}`); this.gone?.add(p.id); const i = this.cfg ? this.cfg.humans.findIndex((h) => h.id === p.id) : -1, c = i >= 0 && this.g.race?.byId?.[i]; if (c && c.net) { c.net = false; if (c.state === 'fall') c.state = 'run'; } this.check(); }
  returned(id) { this.gone?.delete(id); const i = this.cfg ? this.cfg.humans.findIndex((h) => h.id === id) : -1, c = i >= 0 && this.g.race?.byId?.[i]; if (c && c !== this.g.race.player) c.net = true; }
  wake() { this.net?.wake(); }
  // Is the player who started in this place still in the room?
  here(i) { const h = this.cfg?.humans[i]; return !!h && !!this.net?.room.players.some((p) => p.id === h.id); }
  say(v) { if (this.net?.id && this.net.room.players.length > 1) this.net.say(v); }
  heard(id, v) { const p = this.net?.room.players.find((x) => x.id === id); if (p && Number.isInteger(v) && v >= 0 && v < SAYS) this.g.chat(p.name, t('say' + v), id === this.net.id); }
  receive(r, a, from) {
    const race = this.g.race; if (!this.cfg || this.cfg.r !== r || !race?.online || !Array.isArray(a)) return;
    if (from) { const i = this.cfg.humans.findIndex((h) => h.id === from); a = a.slice(0, 1).filter((s) => Array.isArray(s) && s[0] === i); }
    for (const s of a.slice(0, 32)) if (Array.isArray(s)) race.receive(s);
  }
  outs(r, o) { const race = this.g.race; if (this.cfg?.r !== r || !race?.elim || this.net.host || !Array.isArray(o)) return; for (const m of o.slice(0, 20)) if (Array.isArray(m) && m.length === 4 && m.every(Number.isFinite)) race.mark(m); }
  // Each frame: advance to the shared clock and publish what we own.
  frame(input) {
    const race = this.g.race, n = this.net; if (!this.cfg || !n || this.at == null) return; const now = n.clock() - this.at; race.syncTo(now, input);
    if (now - this.sent > 0.05) { this.sent = now; this.odd = !this.odd; if (n.host) n.states(this.cfg.r, race.crafts.filter((c) => c.human || c.done || this.odd).map((c) => (c.net ? c.nt : race.pack(c))).filter(Boolean)); else n.states(this.cfg.r, [race.pack(race.player)]); }
    if (n.host && race.elim && race.outs.length && (race.outs.length !== this.nOut || now - this.told > 0.7)) { this.told = now; this.nOut = race.outs.length; n.all({ k: 'o', r: this.cfg.r, o: race.outs }); } // whole list, repeated: a message may be lost
    if (n.host && !this.scored && race.crafts.every((c) => !c.human || c.done || c.state === 'dead' || this.gone.has(this.cfg.humans[c.id].id))) { this.closeT = this.closeT || now + 1.5; if (now > this.closeT) { this.closeT = 0; this.score(); n.sync(); } }
  }
  score() { const race = this.g.race, R = this.net.room; if (!this.cfg || this.scored) return; this.scored = true; R.racing = false; race.order.forEach((c, i) => { if (c.human && (c.done || c.cut)) { const id = this.cfg.humans[c.id].id; R.pts[id] = (R.pts[id] || 0) + (POINTS[i] || 0); } }); const crews = race.team ? crewScores(race, true) : null; if (crews) R.crews = { r: this.cfg.r, l: crews, o: race.order.map((c) => c.id) };
    const T = this.cfg.cup && R.tour;
    // everybody through (or gone): this race counts in each player's history
    if (race.crafts.every((c) => !c.human || c.done || c.state === 'dead' || this.gone.has(this.cfg.humans[c.id].id))) R.res = { id: Math.random(), team: !!race.team, first: !!crews && crewOrder(crews)[0] === 0, cup: null, l: race.order.flatMap((c, i) => { const h = c.human && this.cfg.humans[c.id]; return h && !this.gone.has(h.id) ? [[h.id, h.u, h.name, race.elim ? c.place || 0 : c.done ? i + 1 : 0]] : []; }) };
    if (!T || T.done) return; // bots score too, under their pilot number
    race.order.forEach((c, i) => { const h = c.human && this.cfg.humans[c.id], k = h ? h.id : 'b' + c.id; T.names[k] = h ? h.name : ''; T.table[k] = (T.table[k] || 0) + (c.state === 'dead' || (h && !c.done) ? 0 : POINTS[i] || 0); });
    if (crews && T.crews) T.crews = T.crews.map((v, k) => v + (crews[k] || 0)); T.round++; T.done = T.round >= 4; if (T.done && R.res) R.res.cup = { i: T.cup, t: T.table, win: T.crews ? (crewOrder(T.crews)[0] === 0 ? 'us' : '') : Object.keys(T.table).sort((a, b) => T.table[b] - T.table[a] || (a[0] === 'b') - (b[0] === 'b'))[0] };
  }
  // --- after the race: buttons under the results, cup standings, podium
  wishes() { const n = this.net, w = n.room.players.filter((p) => p.id !== n.id && n.room.want?.includes(p.id)).map((p) => this.g.esc(p.name)); return w.length ? `<p class="wish" role="status">${w.join(', ')} ${t(w.length > 1 ? 'wantRs' : 'wantR')}</p>` : ''; }
  rematch() { const n = this.net, R = n.room; if (n.host) return `<button class="cta" data-a="r" data-first ${R.players.length < 2 ? 'disabled' : ''}>${t('rematch')}</button>`; const asked = R.want?.includes(n.id); return `<button class="cta" data-a="r" data-first ${asked ? 'disabled' : ''}>${t(asked ? 'asked' : 'rematch')}</button>`; }
  // Crew points of the race on screen: live, then as the host counted them.
  crews(race) { const c = this.net?.room.crews; return c && c.r === this.cfg?.r && Array.isArray(c.l) ? c.l : crewScores(race); }
  // Places that go with those points: bots still racing no longer change them.
  place(c) { const x = this.net?.room.crews, i = x && x.r === this.cfg?.r && Array.isArray(x.o) ? x.o.indexOf(c.id) : -1; return i < 0 ? c.rank : i + 1; }
  sub() { const v = versus(this.other(), this.cfg?.team), s = this.title(); return [s, v && this.g.esc(v)].filter(Boolean).join('. '); }
  title() { const c = this.cfg?.cup; return c ? `${pick(CUP_NAMES[CUPS[c.i].id])}, ${t('round')} ${c.round + 1}/4` : this.cfg?.elim ? t('elim') : this.cfg?.team ? t('team') : ''; }
  nav() {
    const R = this.net?.room; if (!R) return ''; const back = `<button data-a="l">${t('lobby')}</button>`;
    if (R.racing) return `<p>${t('waiting')}</p><div class="row">${this.g.canWatch() ? `<button class="cta" data-a="w" data-first>${t('watch')}</button>` : ''}${back}</div>`;
    return this.cfg?.cup && R.tour ? `<div class="row"><button class="cta" data-a="s" data-first>${t(R.tour.done ? 'toPodium' : 'standings')}</button>${back}</div>` : `${this.wishes()}<div class="row">${this.rematch()}${back}</div>`;
  }
  act(a) { const n = this.net; if (!n) return; if (a === 'l') { this.view = ''; this.show = true; this.g.toLobby(); this.lobby(); } else if (a === 'w') this.g.watch(); else if (a === 's') { this.view = 'stand'; this.ended = false; this.standings(); } else if (n.host) this.launch(); else n.want(); }
  standings() {
    const g = this.g, n = this.net, R = n.room, T = R.tour; if (!T) return this.act('l'); const crews = T.crews, tab = crews ? Object.fromEntries(crews.map((v, k) => [k ? 'b' + k : 'us', v])) : T.table, mine = crews ? 'us' : n.id, o = Object.keys(tab).sort((a, b) => tab[b] - tab[a] || (a[0] === 'b') - (b[0] === 'b')), me = o.indexOf(mine), name = (k) => g.esc(crews ? crewName(k === 'us' ? 0 : +k.slice(1)) : k[0] === 'b' ? g.pilot(+k.slice(1)) : T.names[k]), alone = R.players.length < 2;
    const own = crews ? `<p class="sub own">${Object.keys(T.table).filter((k) => k[0] !== 'b').sort((a, b) => T.table[b] - T.table[a]).map((k) => `${g.esc(T.names[k])} ${T.table[k]} ${t('pts')}`).join(', ')}</p>` : '', row = (k) => `<tr class="${k === mine ? 'me' : k[0] === 'b' ? '' : 'pal'}"><td>${o.indexOf(k) + 1}</td><td>${name(k)}</td><td></td><td>${tab[k]} ${t('pts')}</td></tr>`, pickRows = (l, max) => { const h = l.filter((k) => k[0] !== 'b').slice(0, max), r = l.filter((k) => k[0] === 'b').slice(0, max - h.length); return l.filter((k) => h.includes(k) || r.includes(k)); };
    const back = `<button data-a="l">${t('lobby')}</button>`, sub = `<p class="sub">${pick(CUP_NAMES[CUPS[cupOf(T)].id])}, ${T.done ? t('final') : `${T.round}/4`}</p>${own}`;
    if (T.done) {
      if (!this.ended) { this.ended = true; if (me >= 0 && me < 3) g.fanfare(); }
      g.screen(`<h2>${t(me === 0 ? (crews ? 'champions' : 'champion') : me > 0 && me < 3 ? 'podium' : 'done')}</h2>${sub}<ol class="podium">${[1, 0, 2].filter((i) => o[i]).map((i) => `<li class="p${i + 1} ${o[i] === mine ? 'me' : ''}"><b>${name(o[i])}</b><span>${tab[o[i]]} ${t('pts')}</span><i>${i + 1}</i></li>`).join('')}</ol><table>${pickRows(o.slice(3), crews ? 2 : 3).map(row).join('')}</table><nav>${this.wishes()}<div class="row">${this.rematch()}${back}</div></nav><div class="say">${sayBar()}</div>`, 'result net-end', () => {});
    } else {
      const nx = TRACKS[CUPS[cupOf(T)].tracks[T.round]];
      g.screen(`<h2>${t('standings')}</h2>${sub}<table>${pickRows(o, crews ? 6 : 8).map(row).join('')}</table><nav>${alone ? `<p>${t('alone')}</p>` : n.host ? '' : `<p>${t('hostnext')}</p>`}<div class="row">${n.host ? `<button class="cta" data-a="r" data-first ${alone ? 'disabled' : ''}>${t('next')} : ${pick(TRACK_NAMES[nx.id])}</button>` : ''}${back}</div></nav><div class="say">${sayBar()}</div>`, 'result', () => {});
    }
    g.on('[data-a]', (b) => this.act(b.dataset.a));
  }
}

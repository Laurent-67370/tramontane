import { IOS, IOSAPP, canBuzz, installed, keepOffline, offline } from './ui/web.js';
import { Track } from './sim/track.js'; import { TRACKS, CUPS } from './sim/tracks.js'; import { Race, POINTS, FIELD, ELIM } from './sim/race.js'; import { CRAFTS } from './sim/craft.js'; import { daily, dayOf } from './sim/daily.js';
import { View } from './view/view.js'; import { Audio } from './audio/audio.js'; import { Input } from './ui/input.js'; import { Hud } from './ui/hud.js'; import { save, store, time } from './ui/save.js'; import { Online, sayBar, shareText } from './ui/online.js'; import { newer, update, follow, SITE } from './ui/update.js'; import { help, askLabel, hush, word } from './ui/help.js'; import { COLORS, has, colorOf, paintOf, earn, swatch, swatches, canFly, winCraft, lock } from './ui/colors.js'; import { Photo } from './ui/photo.js'; import { backup } from './ui/backup.js'; import { Recorder, Finale } from './view/replay.js'; import { ghostLink, readGhost } from './ui/ghost.js'; import { cleanCode, cleanName } from './net/net.js'; import { crewOrder, members } from './sim/crews.js'; import { t, crewName, pick, setLang, craftDesc, ord, LANGS, TRACK_NAMES, CUP_NAMES, CRAFT_TEXT } from './ui/i18n.js';

const $ = (s) => document.querySelector(s), O = save.opt, ui = $('#ui'), hudEl = $('#hud'), padEl = $('#pad'), ASSIST = [0.12, 0.55, 0.85];
const PILOTS = ['', 'Yann Kerbrat', 'Inès Falaise', 'Otto Brandt', 'Mei Sakura', 'Tomas Reyes', 'Awa Diallo', 'Lars Holm', 'Nadia Sorel', 'Bruno Costa', 'Zoé Marchal', 'Ivan Petrov', 'Kofi Mensah', 'Elsa Lindqvist', 'Hugo Vidal', 'Priya Nair', 'Marco Bellini', 'Salma Haddad', 'Finn O’Dea', 'Clara Weiss'];
let view, audio, input, hud, T, race, mode = 'menu', loaded = null, cup = null, sel = { kind: 'free', track: 0, cup: 0 }, orbit = null, ghostRec = [], ghostPlay = null, paused = false, busy = false, backFn = null, demoCam = 0, online = null, auto = false, watched = null, watchT = 0; const rec = new Recorder(); let finale = null, photo = null;
const lens = TRACKS.map(() => 0);

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// which way the circuit runs, just after the start
const arrow = (k, z) => { const i = Math.round(z * 0.15 / k.ds) * 3, at = (a, b) => `${(k.p[i] + (k.t[i] * a - k.t[i + 2] * b) * z) | 0} ${(k.p[i + 2] + (k.t[i + 2] * a + k.t[i] * b) * z) | 0}`; return `<polygon points="${at(0.13, 0)} ${at(-0.06, 0.1)} ${at(-0.06, -0.1)}"/>`; };
const paths = {}; function mapPath(i) { if (paths[i]) return paths[i]; const k = new Track(TRACKS[i]); lens[i] = k.length; let d = '', a = 1e9, b = -1e9, c = 1e9, e = -1e9; for (let j = 0; j < k.n; j += 4) { const x = k.p[j * 3] | 0, z = k.p[j * 3 + 2] | 0; a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); e = Math.max(e, z); d += (j ? 'L' : 'M') + x + ' ' + z; } return (paths[i] = `<svg viewBox="${a - 120} ${c - 120} ${b - a + 240} ${e - c + 240}"><path d="${d}Z"/><circle cx="${k.p[0] | 0}" cy="${k.p[2] | 0}" r="70"/>${arrow(k, Math.max(b - a, e - c))}</svg>`); }

// Where the arrows or the controller are in a menu. Kept here too: Safari does not always show a focus set by a script.
let cursor = null; const point = (e) => { cursor?.classList.remove('sel'); cursor = e || null; if (e) { e.classList.add('sel'); e.focus({ preventScroll: true }); } }, showCursor = () => !matchMedia('(pointer:coarse)').matches || input?.usesPad, here = () => { const a = document.activeElement; return a && a !== document.body && ui.contains(a) ? a : cursor && ui.contains(cursor) ? cursor : null; };
function screen(html, cls = '', back = null) { hush(); if ($('#gain').className === 'low') $('#gain').hidden = true; ui.className = cls; ui.innerHTML = html; backFn = back; ui.hidden = false; const f = ui.querySelector('[data-first]') || ui.querySelector('button'); if (f && showCursor()) point(f); ui.scrollTop = 0; }
const on = (sel, fn) => ui.querySelectorAll(sel).forEach((b) => b.addEventListener('click', () => { audio.start(); audio.sfx(b.dataset.back != null ? 'back' : 'ok'); fn(b); }));
const backBtn = () => `<button class="back" data-back>${t('back')}</button>`;

async function loadTrack(i) {
  if (loaded === i + O.quality) return; const L = $('#load'); L.hidden = false; L.innerHTML = `<p>${t('loading')}</p><h2>${esc(pick(TRACK_NAMES[TRACKS[i].id]))}</h2>${mapPath(i)}<div><i></i></div>`; busy = true; const bar = L.querySelector('i');
  const tick = async (k) => { bar.style.transform = `scaleX(${k})`; await new Promise((r) => { requestAnimationFrame(() => setTimeout(r, 0)); }); };
  await tick(0.04); T = new Track(TRACKS[i]); await view.load(T, tick); loaded = i + O.quality; L.hidden = true; busy = false;
}
function grid(o) { race = new Race(T, o); for (const c of race.crafts) { const h = o.net?.humans[c.id]; c.paint = c === race.player ? paintOf(c.spec.id, colorOf(c.spec.id)) : COLORS[h?.col]?.paint; } view.setCrafts(race, o.ghost); return race; }

async function menu(first) {
  online.leave(); auto = false;
  mode = 'menu'; paused = false; cup = null; hudEl.hidden = padEl.hidden = true; input.playing = false; audio.play('title');
  if (first || loaded !== 0 + O.quality) await loadTrack(0); demo(); if (pending && !first) return openLink();
  screen(`<header><h1>Tramontane</h1><p>${t('tag')} <small>${t('version')} ${__VERSION__}</small><span class="off"></span></p></header><nav>${[['cup', 'cupD'], ['net', 'netD'], ['daily', 'dailyD'], ['free', 'freeD'], ['elim', 'elimD'], ['trial', 'trialD']].map(([k, d], i) => `<button class="big" data-k="${k}" ${i ? '' : 'data-first'}><b>${t(k)}</b><span>${k === 'daily' && mine() ? time(mine().total) : t(d)}</span></button>`).join('')}<div class="row"><button data-k="how">${t('how')}</button><button data-k="options">${t('options')}</button>${canFull() ? `<button data-k="full">${t('full')}</button>` : ''}${IOS || IOSAPP ? (IOSAPP || installed() ? `<button data-k="paste">${t('paste')}</button>` : `<button data-k="inst">${t('inst')}</button>`) : `<button data-k="exit">${t('exit')}</button>`}</div></nav>`, 'home', IOS || IOSAPP ? null : exit); offer(); offLabel();
  on('[data-k]', (b) => { const k = b.dataset.k; if (k === 'full') { document.fullscreenElement ? document.exitFullscreen() : goFull(); } else if (k === 'options') options(menu); else if (k === 'how') how(); else if (k === 'exit') exit(); else if (k === 'inst') install(); else if (k === 'paste') paste(b); else if (k === 'net') online.entry(); else if (k === 'daily') challenge(); else { sel.kind = k; k === 'cup' ? cups() : tracks(); } });
}
function offLabel() { const e = ui.querySelector('.home .off'), s = offline.state; if (e) e.textContent = s === '' ? '' : s === 'game' || s === 'all' ? t('offOk') : `${t('offTunes')} ${s}/${__MUSIC__.names.length}`; }
// iPhone: only Safari's own menu can add the game to the home screen.
function install() {
  screen(`<h2>${t('instT')}</h2><ol><li><span>${t('inst1')}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 9H5v12h14V9h-3M12 15V3M8 6.5 12 3l4 3.5"/></svg></li><li><span>${t('inst2')}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4zM12 8v8M8 12h8"/></svg></li><li><span>${t('inst3')}</span></li></ol><p>${t('instN')}</p><nav><button data-a data-first>${t('back')}</button></nav>`, 'pause inst', menu); on('[data-a]', () => menu());
}
// Links open in Safari, never in the installed game: paste them here instead.
async function paste(b) {
  let s = ''; try { s = IOSAPP ? TramontaneNative.paste() : await navigator.clipboard.readText(); } catch { return; } const g = /#(fantome=\S+)/.exec(s), r = /[?&]salon=([^&#\s]+)/.exec(s), code = r && cleanCode(r[1]); if (g) { pending = g[1]; openLink(); } else if (code) online.entry('', code); else b.textContent = t('noLink');
}
// Leaving: the Android game really closes. A browser only closes windows that the page may close (an installed
// game, usually); otherwise sound and 3D stop and the player closes the tab.
function exit() {
  screen(`<h2>${t('exitQ')}</h2><nav><button class="cta" data-a="y" data-first>${t('exit')}</button><button data-a="n">${t('stay')}</button></nav>`, 'pause', menu);
  on('[data-a]', async (b) => {
    if (b.dataset.a === 'n') return menu(); store(); if (window.TramontaneNative?.quit) return TramontaneNative.quit();
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {}); mode = 'off'; paused = true; audio.hold(true); const back = () => { audio.hold(false); menu(); };
    screen(`<h2>${t('stopped')}</h2><p>${t('offT')}</p><nav><button data-a data-first>${t('reopen')}</button></nav>`, 'pause off', back); on('[data-a]', back); window.close();
  });
}
// A newer version is out: one button on the title screen.
async function offer(tries = 2) {
  const v = await newer(); if (v === null && tries) setTimeout(() => mode === 'menu' && offer(tries - 1), 15000); const h = ui.className === 'home' && ui.querySelector('header'); if (!v || !h || ui.querySelector('.upd')) return; const b = document.createElement('button'); b.className = 'upd'; b.dataset.u = '';
  b.innerHTML = `<span>${t('version')} ${v} ${t('updNew')}</span><b>${t('updGo')}</b>`; ui.append(b); on('[data-u]', () => { b.remove(); update(); });
}
function demo() { orbit = null; grid({ mode: 'demo', level: 1, craft: Math.random() * 4 | 0, laps: 99, seed: Date.now() % 9999 }); race.t = -0.01; for (let i = 0; i < 900; i++) race.tick(1 / 120); demoCam = 0; }
const levels = () => `<div class="seg" role="group" aria-label="${t('level')}">${[0, 1, 2].map((l) => `<button data-l="${l}" aria-pressed="${save.level === l}">${t('l' + l)}</button>`).join('')}</div><button class="ask" data-q aria-label="${askLabel()}">?</button>`;
const bindLevels = (redo) => {
  on('[data-l]', (b) => { save.level = +b.dataset.l; store(); redo(); ui.querySelector(`[data-l="${save.level}"]`)?.focus({ preventScroll: true }); word(save.level); }); on('[data-q]', () => how('lev', redo));
  if (!save.met) { save.met = 1; store(); word('hello'); } // Gabian says hello once
};
// Every circuit and cup, one way or the other: the lists show one half at a time.
let rev = false; const fwd = (id) => id.replace(/-r$/, ''), way = (l) => { const n = l.length / 2, a = rev ? n : 0; return l.slice(a, a + n).map((q, k) => [q, a + k, fwd(q.id)]); };
const revBtn = () => `<button class="rev" data-rev aria-pressed="${rev}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4 3 8l4 4M3 8h12a5 5 0 0 1 0 11H8"/></svg>${t('rev')}</button>`;
const bindRev = (redo) => on('[data-rev]', () => { rev = !rev; redo(); ui.querySelector('[data-rev]')?.focus({ preventScroll: true }); });
function pickCup(done) {
  screen(`<div class="top">${backBtn()}<h2>${t('pickCup')}</h2>${revBtn()}</div><div class="cups">${way(CUPS).map(([c, i, id], k) => `<button class="cup" data-c="${i}" ${k ? '' : 'data-first'}><b>${pick(CUP_NAMES[id])}</b><div>${c.tracks.map((q) => `<figure>${mapPath(q)}<figcaption>${pick(TRACK_NAMES[fwd(TRACKS[q].id)])}</figcaption></figure>`).join('')}</div></button>`).join('')}</div>`, 'sheet', () => done(null));
  on('[data-back]', () => done(null)); on('[data-c]', (b) => done(+b.dataset.c)); bindRev(() => pickCup(done));
}
function cups() {
  screen(`<div class="top">${backBtn()}<h2>${t('pickCup')}</h2>${revBtn()}${levels()}</div><div class="cups">${way(CUPS).map(([c, i, id], k) => `<button class="cup" data-c="${i}" ${k ? '' : 'data-first'}><b>${pick(CUP_NAMES[id])}</b><div>${c.tracks.map((q) => `<figure>${mapPath(q)}<figcaption>${pick(TRACK_NAMES[fwd(TRACKS[q].id)])}</figcaption></figure>`).join('')}</div><span>${save.cups[c.id + save.level] ? `${t('best')} : ${ord(save.cups[c.id + save.level])}` : '&nbsp;'}</span></button>`).join('')}</div>`, 'sheet', menu);
  on('[data-back]', () => menu()); on('[data-c]', (b) => { sel.cup = +b.dataset.c; crafts(cups); }); bindLevels(cups); bindRev(cups);
}
function tracks() {
  const trial = sel.kind === 'trial';
  screen(`<div class="top">${backBtn()}<h2>${t('pickTrack')}</h2>${revBtn()}${trial ? '' : levels()}</div><div class="tracks">${way(TRACKS).map(([q, i, id], k) => { const r = save.rec[q.id]; return `<button data-t="${i}" class="tk ${q.biome} ${q.mood}" ${k ? '' : 'data-first'}>${mapPath(i)}<b>${pick(TRACK_NAMES[id])}</b><span>${r ? time(trial ? r.total : r.lap) : (lens[i] / 1000).toFixed(1) + ' km'}</span></button>`; }).join('')}</div>`, 'sheet', menu);
  on('[data-back]', () => menu()); on('[data-t]', (b) => { sel.track = +b.dataset.t; crafts(tracks); }); if (!trial) bindLevels(tracks); bindRev(tracks);
}
function pickTrack(done) {
  screen(`<div class="top">${backBtn()}<h2>${t('pickTrack')}</h2>${revBtn()}</div><div class="tracks">${way(TRACKS).map(([q, i, id], k) => `<button data-t="${i}" class="tk ${q.biome} ${q.mood}" ${k ? '' : 'data-first'}>${mapPath(i)}<b>${pick(TRACK_NAMES[id])}</b><span>${(lens[i] / 1000).toFixed(1)} km</span></button>`).join('')}</div>`, 'sheet', () => done(null));
  on('[data-back]', () => done(null)); on('[data-t]', (b) => done(+b.dataset.t)); bindRev(() => pickTrack(done));
}
// Online race: same loading as solo, then everybody waits for the shared clock.
async function netRace(cfg, me, host) {
  while (busy) await new Promise((r) => setTimeout(r, 60));
  mode = 'load'; auto = false; paused = false; cup = null; sel.kind = 'net'; sel.track = cfg.track; ui.hidden = true; hush(); askTilt(); ghostPlay = null; await loadTrack(cfg.track);
  grid({ mode: 'race', level: cfg.level, assist: ASSIST[O.assist], seed: cfg.seed, elim: cfg.elim, net: { humans: cfg.humans, me, host, field: cfg.field, grid: cfg.grid, team: cfg.team } }); race.here = (i) => online.here(i); orbit = null; view.camMode = O.camera; view.shake = 0;
  hud.init(race, T); hudEl.hidden = false; labels(); padEl.hidden = !touch; input.reset(); input.playing = true; mode = 'race'; audio.play(T.def.biome); hud.msg(t('waiting'), 'small', 60);
}
function leaveRace() { if (mode === 'pick') demo(); mode = 'menu'; auto = paused = false; hudEl.hidden = padEl.hidden = true; input.playing = false; audio.play('title'); ui.hidden = false; }
// Colours: every one can be tried on, the locked ones say how to win them.
function colors(done) {
  const id = CRAFTS[save.craft].id, live = !!race.online; if (!live && mode !== 'pick') { mode = 'pick'; stage(); } let cur = colorOf(id); save.fresh = []; store();
  const leave = () => { if (!live) view.paint(paintOf(id, colorOf(id))); done(); };
  screen(`<div class="top">${backBtn()}<h2>${t('colors')}</h2><span class="date">${CRAFT_TEXT[id][0]}, ${COLORS.filter((_, i) => has(i)).length}/${COLORS.length}</span></div><aside><div class="info"></div><button class="cta" data-ok data-first></button></aside><div class="swatches">${swatches(id)}</div>`, 'pick paint', leave);
  const draw = () => {
    const c = COLORS[cur], [a, b] = c.need(save), ok = has(cur), go = ui.querySelector('[data-ok]'); ui.querySelector('.info').innerHTML = `<h3>${pick(c.name)}</h3><p>${pick(c.how)}</p>${ok ? (cur ? `<small>${t('unlocked')}</small>` : '') : b > 1 ? `<div class="prog"><i style="width:${a / b * 100}%"></i></div><small>${a}/${b}</small>` : ''}`; go.disabled = !ok; go.textContent = t(ok ? 'keepIt' : 'locked');
    ui.querySelectorAll('[data-w]').forEach((q) => { q.setAttribute('aria-pressed', +q.dataset.w === cur); q.setAttribute('aria-label', pick(COLORS[q.dataset.w].name)); }); if (!live) view.paint(paintOf(id, cur));
  };
  draw(); on('[data-back]', leave); on('[data-w]', (b) => { cur = +b.dataset.w; draw(); }); on('[data-ok]', () => { save.paint[id] = cur; store(); leave(); });
}
function reward() {
  const ship = winCraft(), l = earn(); if (!l.length && !ship) return; audio.sfx('charge'); const G = $('#gain'); G.innerHTML = `${ship ? `<span>${t('newCraft')} : <b>${CRAFT_TEXT.alize[0]}</b></span>` : ''}${l.length ? `${l.slice(0, 6).map((i) => `<i class="dot" style="${swatch('mistral', i)}"></i>`).join('')}<span>${t(l.length > 1 ? 'gains' : 'gain')} : <b>${l.length > 2 ? l.length : l.map((i) => pick(COLORS[i].name)).join(', ')}</b></span>` : ''}`;
  G.className = ui.className === 'home' ? 'low' : ''; G.hidden = false; clearTimeout(reward.t); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(reward.t); reward.t = setTimeout(() => { G.hidden = true; }, 8000); })); // counted once drawn: the first image can be slow
}
function toast(s) { if (mode === 'race') hud.msg(s, 'small', 2); }
function chat(who, s, me) {
  const C = $('#chat'), p = document.createElement('p'), b = document.createElement('b'); b.textContent = who; p.append(b, ' ' + s); if (me) p.className = 'me'; C.append(p); while (C.children.length > 3) C.firstChild.remove(); setTimeout(() => p.remove(), 4000); if (!me) { audio.sfx('charge'); buzz(25); }
}
function sayPanel(open) { const p = $('#sayp'); p.hidden = !open; $('#sayb').setAttribute('aria-expanded', open); if (open) p.innerHTML = sayBar(); clearTimeout(sayPanel.t); if (open) sayPanel.t = setTimeout(() => sayPanel(false), 5000); }
// Out of the race: follow a friend who is still in it.
const rivals = () => (race?.online && online.net?.room.racing ? race.order.filter((c) => c.human && c !== race.player && !c.done && c.state !== 'dead' && online.here(c.id)) : []);
function watch(c) {
  const l = rivals(); if (!l.length) return netFinish(); watched = c || l[0]; watchT = 0; mode = 'watch'; online.view = 'watch'; orbit = null; input.playing = false; padEl.hidden = hudEl.hidden = true;
  screen(`<header><span>${t('watching')}</span><h2>${esc(watched.name)}</h2><p></p></header><nav class="row">${l.length > 1 ? `<button class="cta" data-w="n" data-first>${t('nextPilot')}</button>` : ''}<button data-w="r">${t('results')}</button></nav><div class="say">${sayBar()}</div>`, 'watch', netFinish);
  on('[data-w]', (b) => { if (b.dataset.w === 'r') return netFinish(); const q = rivals(); watch(q[(q.indexOf(watched) + 1) % q.length]); });
}
function watching(dt) {
  const l = rivals(), c = watched, p = ui.querySelector('header p'), s = `${ord(c.rank)}, ${t('lap').toLowerCase()} ${Math.max(1, Math.min(race.laps, c.lap + 1))}/${race.laps}`; if (p && p.textContent !== s) p.textContent = s;
  if (l.includes(c)) { watchT = 0; if (l.length < 2) ui.querySelector('[data-w=n]')?.remove(); } else if ((watchT += dt) > 1.8) watch();
}
function netResult() { // refreshed while the others are still racing
  if (online.view !== 'res') return; const sb = ui.querySelector('.sub'), st = online.sub(); if (sb && sb.dataset.h !== st) { sb.dataset.h = st; sb.innerHTML = st; }
  const P = race.player, top = race.order.slice(0, 8); for (const c of race.order) if (c.human && !top.includes(c)) { let i = top.length - 1; while (i > 0 && top[i].human) i--; top[i] = c; } top.sort((a, b) => a.rank - b.rank);
  const cr = race.team ? online.crews(race) : null, co = cr && crewOrder(cr), h = cr ? (co.indexOf(0) < 8 ? co.slice(0, 8) : [...co.slice(0, 7), 0]).map((k) => { const l = members(race, k).sort((a, b) => online.place(a) - online.place(b)); return `<tr class="${k ? '' : 'me'}"><td>${co.indexOf(k) + 1}</td><td>${crewName(k)}</td><td>${l.map((c) => (k || l.length > 3 ? '' : `${esc(c.name)} `) + (c.state === 'dead' ? '–' : ord(online.place(c)))).slice(0, 4).join(', ')}${l.length > 4 ? '…' : ''}</td><td>${cr[k]} ${t('pts')}</td></tr>`; }).join('') : top.map((c) => `<tr class="${c === P ? 'me' : ''}"><td>${c.rank}</td><td>${esc(c.human ? c.name : PILOTS[c.id] || PILOTS[1])}</td><td>${CRAFT_TEXT[c.spec.id][0]}</td><td>${c.cut ? `${t('lap')} ${c.cut}` : c.state === 'dead' ? '–' : c.done ? time(c.total) : '…'}</td></tr>`).join(''), e = ui.querySelector('table'); if (e && e.dataset.h !== h) { e.dataset.h = h; e.innerHTML = h; const q = ui.querySelector('h2'); if (cr) q.textContent = `${t('crew')} ${ord(co.indexOf(0) + 1)}`; else if (P.done) q.textContent = ord(P.rank); }
  const v = online.nav(), b = ui.querySelector('nav'); if (b && b.dataset.h !== v) { b.dataset.h = v; b.innerHTML = v; on('nav [data-a]', (x) => online.act(x.dataset.a)); if (showCursor()) point(b.querySelector('[data-first],button')); }
}
function netFinish() {
  mode = 'result'; input.playing = false; padEl.hidden = hudEl.hidden = true; const P = race.player; if (P.done && P.rank <= 3 && !race.cheered) { race.cheered = true; audio.sfx('finish'); } orbit = P.done ? { a: 0.6, d: 12, h: 2.6, shift: 3, fov: 44, spin: 0.25 } : null;
  online.view = 'res'; screen(`<h2>${P.done || P.cut ? ord(P.rank) : t('lost')}</h2><p class="sub">${online.sub()}</p><table></table><nav></nav><div class="say">${sayBar()}</div>`, 'result', () => {}); netResult(); extras(); if (race.elim && P.done && P.rank === 1) { save.elimWon = 1; reward(); }
}
// --- daily challenge: today's best attempt, days in a row, time received from a friend
const mine = (d = dayOf()) => (save.daily?.day === d ? save.daily : null), streak = () => (save.streak && dayOf() - save.streak.last <= 1 ? save.streak.n : 0), rival = (d) => (save.rival?.day === d ? save.rival : null);
// Two ghosts may exist, ours and a received one: the received one runs until it is beaten, or as chosen.
const ghostFor = (own, foe) => (foe?.d && (save.foe || !own) ? foe : own || null);
const foeSeg = (own, foe) => (own?.d && foe?.d ? `<div class="foe"><span>${t('ghostOf')}</span><div class="seg" role="group" aria-label="${t('ghostOf')}"><button data-f="1" aria-pressed="${save.foe}">${esc(foe.name || t('friend'))}</button><button data-f="0" aria-pressed="${!save.foe}">${t('yours')}</button></div></div>` : '');
const bindFoe = () => on('[data-f]', (b) => { save.foe = b.dataset.f === '1'; store(); ui.querySelectorAll('[data-f]').forEach((q) => q.setAttribute('aria-pressed', q === b)); });
const foeLine = (v, m) => { const won = m && m.total < v.total; return `<li><span>${esc(v.name || t('friend'))}</span><b class="${won ? 'good' : ''}">${time(v.total)} ${t(won ? 'beaten' : 'toBeat')}</b></li>`; };
// On an Android browser the same link can be handed to the installed game.
const appBtn = (link) => (link && WEB && /Android/.test(navigator.userAgent) ? `<a class="app" href="intent://lien?${esc(link)}#Intent;scheme=tramontane;package=com.tramontane.game;S.browser_fallback_url=${encodeURIComponent(`${SITE}#${link}&app=0`)};end">${t('inApp')}</a>` : '');
let pending = '';
const free = () => !busy && !online.net && !['race', 'load', 'watch', 'off'].includes(mode);
async function openLink() { // a received run: today's challenge, or a time trial on its circuit
  const s = pending; if (!s || !free()) return; pending = ''; let r; try { r = await readGhost(s); } catch { r = null; } if (!free()) { pending = s; return; }
  if (loaded !== 0 + O.quality) { await loadTrack(0); } hudEl.hidden = padEl.hidden = true; paused = false; cup = null; audio.play('title'); const link = s.includes('&app=0') ? '' : s;
  if (!r) { mode = 'menu'; demo(); screen(`<h2>${t('gotGhost')}</h2><p>${t('badLink')}</p><nav><button data-a data-first>${t('back')}</button></nav>`, 'pause', menu); return on('[data-a]', () => menu()); }
  save.foe = true; if (r.day && r.day === dayOf() && daily(r.day).track === r.track) { save.rival = { day: r.day, ...r.foe }; store(); return challenge(link); }
  const id = TRACKS[r.track].id, own = save.ghost[id]; save.foes[id] = r.foe; store(); sel.kind = 'trial'; sel.track = r.track; mode = 'pick'; grid({ mode: 'trial', craft: r.foe.craft }); race.player.s = 40; race.player.lap = 0; race.t = 0; orbit = { a: 2.5, d: 10.5, h: 2.3, shift: 1.9, fov: 40 };
  const leave = () => { mode = 'menu'; demo(); menu(); };
  screen(`<div class="top">${backBtn()}<h2>${t('gotGhost')}</h2>${appBtn(link)}</div><aside class="day"><div class="info"><div class="dt">${mapPath(r.track)}<div><h3>${pick(TRACK_NAMES[id])}</h3><b>${CRAFT_TEXT[CRAFTS[r.foe.craft].id][0]}</b></div></div><p>${t('freeCraft')}</p><ul>${foeLine(r.foe, own)}${own ? `<li><span>${t('myBest')}</span><b>${time(own.total)}</b></li>` : ''}</ul></div><div class="row"><button class="cta" data-go data-first>${t('race')}</button></div></aside>`, 'pick', leave);
  on('[data-back]', leave); on('[data-go]', () => crafts(menu));
}
async function shareGhost(b) { const i = sel.track, id = TRACKS[i].id, g = save.ghost[id]; if (!g) return; const link = await ghostLink(id, g, save.name); shareText(`Tramontane, ${t('trial').toLowerCase()} : ${pick(TRACK_NAMES[id])}, ${CRAFT_TEXT[CRAFTS[g.craft].id][0]}. ${t('myTime')} : ${time(g.total)}. ${t('beatGhost')}\n${SITE}#${link}`, b); }
function challenge(link) {
  const d = sel.day = daily(dayOf()), c = CRAFTS[d.craft], m = mine(), v = rival(d.day); sel.kind = 'daily'; mode = 'pick'; grid({ mode: 'trial', craft: d.craft }); race.player.s = 40; race.player.lap = 0; race.t = 0; orbit = { a: 2.5, d: 10.5, h: 2.3, shift: 1.9, fov: 40 };
  const leave = () => { mode = 'menu'; demo(); menu(); }, date = new Date(d.day * 864e5).toLocaleDateString(O.lang, { day: 'numeric', month: 'long', timeZone: 'UTC' });
  screen(`<div class="top">${backBtn()}<h2>${t('daily')}</h2>${appBtn(link) || foeSeg(m, v) || `<span class="date">${date}</span>`}</div><aside class="day"><div class="info"><div class="dt">${mapPath(d.track)}<div><h3>${pick(TRACK_NAMES[TRACKS[d.track].id])}</h3><b>${CRAFT_TEXT[c.id][0]}</b></div></div><p>${t('dailyT')}</p><ul><li><span>${t('today')}</span><b>${m ? time(m.total) : t('noTime')}</b></li>${v ? foeLine(v, m) : ''}${streak() > 1 ? `<li><span>${streak()} ${t('streak')}</span></li>` : ''}</ul></div><div class="row"><button class="cta" data-go data-first>${t('race')}</button>${m ? `<button data-s>${t('sendTime')}</button>` : ''}</div></aside>`, 'pick', leave);
  on('[data-back]', leave); on('[data-go]', () => { cup = null; go(d.track); }); on('[data-s]', shareDay); bindFoe();
}
async function shareDay(b) {
  const d = sel.day, m = mine(d.day); if (!m) return; const url = `${SITE}#${await ghostLink(TRACKS[d.track].id, m, save.name, d.day)}`;
  shareText(`Tramontane, ${t('daily').toLowerCase()} : ${pick(TRACK_NAMES[TRACKS[d.track].id])}, ${CRAFT_TEXT[CRAFTS[d.craft].id][0]}. ${t('myTime')} : ${time(m.total)}. ${t('yourTurn')}\n${url}`, b);
}
function dayDone(P) { // keeps the best attempt; true if it is a new one
  const d = sel.day, m = mine(d.day); if (!P.done || (save.daily && save.daily.day > d.day)) return false; const s = save.streak; if (!s || s.last < d.day) save.streak = { last: d.day, n: s && s.last === d.day - 1 ? s.n + 1 : 1 };
  if (m && m.total <= P.total) return false; save.daily = { day: d.day, total: P.total, craft: d.craft, d: ghostRec }; return true;
}
const versus = (v, P) => `${esc(v.name || t('friend'))} : ${time(v.total)} (${P.total < v.total ? '−' : '+'}${Math.abs(P.total - v.total).toFixed(2)})`;
function daySub(best) { const m = mine(sel.day.day), v = rival(sel.day.day), P = race.player; return [best ? `<mark>${t('newrec')}</mark>` : m ? `${t('today')} : ${time(m.total)}` : '', v && P.done ? versus(v, P) : '', streak() > 1 ? `${streak()} ${t('streak')}` : ''].filter(Boolean).join(' &nbsp; '); }
const stage = (c = save.craft) => { grid({ mode: 'trial', craft: c }); race.player.s = 40; race.player.lap = 0; race.t = 0; orbit = { a: 2.5, d: 10.5, h: 2.3, shift: 1.9, fov: 40 }; };
function crafts(from) {
  if (!canFly(save.craft)) save.craft = 0; mode = 'pick'; stage(); let cur = save.craft;
  const draw = () => { const c = CRAFTS[cur], ok = canFly(cur), go = ui.querySelector('[data-go]'); go.disabled = !ok; go.textContent = t(ok ? 'race' : 'locked'); ui.querySelector('[data-col]').disabled = !ok; ui.querySelector('.info').innerHTML = `<h3>${CRAFT_TEXT[c.id][0]}</h3><p>${craftDesc(c.id)}</p>${ok ? '' : `<p class="need">${lock}${t('howCraft')}</p>`}<dl>${c.bars.map((v, i) => `<dt>${t('b' + i)}</dt><dd>${'<i></i>'.repeat(v)}${'<u></u>'.repeat(5 - v)}</dd>`).join('')}</dl>`; ui.querySelectorAll('[data-m]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.m === cur)); ui.querySelector('[data-col] .dot').style = swatch(c.id, colorOf(c.id)); };
  const leave = () => { mode = 'menu'; demo(); from(); };
  screen(`<div class="top">${backBtn()}<h2>${t('pickCraft')}</h2>${sel.kind === 'trial' ? foeSeg(save.ghost[TRACKS[sel.track].id], save.foes[TRACKS[sel.track].id]) : ''}</div><aside><div class="info"></div><button class="cta" data-go data-first>${t('race')}</button></aside><div class="hangar">${CRAFTS.map((c, i) => `<button data-m="${i}">${CRAFT_TEXT[c.id][0]}${canFly(i) ? '' : lock}</button>`).join('')}<button data-col class="${save.fresh.length ? 'new' : ''}"><i class="dot"></i>${t('colors')}</button></div>`, 'pick', leave); draw(); bindFoe();
  on('[data-back]', leave); on('[data-m]', (b) => { cur = +b.dataset.m; if (canFly(cur)) { save.craft = cur; store(); } stage(cur); draw(); }); on('[data-col]', () => colors(() => crafts(from))); on('[data-go]', () => { if (sel.kind === 'cup') { cup = { i: sel.cup, round: 0, pts: Array(FIELD).fill(0), tries: 3 }; go(CUPS[cup.i].tracks[0]); } else { cup = null; go(sel.track); } });
}
// Browser only: phones get a full screen, landscape race; iPhones must grant tilt.
const WEB = !window.TramontaneNative, touch = navigator.maxTouchPoints > 0;
const canFull = () => WEB && document.documentElement.requestFullscreen && !matchMedia('(display-mode:fullscreen)').matches;
async function goFull() { try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen_lock(); } catch { /* refused: play windowed */ } }
const screen_lock = () => window.screen.orientation?.lock?.('landscape');
let tiltOk = false; const askTilt = async (after) => { const f = !IOSAPP && window.DeviceMotionEvent?.requestPermission; if (O.steer !== 'tilt' || tiltOk || !f) return; try { tiltOk = (await f.call(DeviceMotionEvent)) === 'granted'; if (!tiltOk) { O.steer = 'slide'; store(); after?.(); } } catch { /* asked again at the next touch */ } };
async function go(i) {
  if (busy) return; askTilt(); if (touch && canFull() && !document.fullscreenElement) goFull(); mode = 'load'; ui.hidden = true; hush(); sel.track = i; await loadTrack(i); const id = TRACKS[i].id, day = sel.kind === 'daily', trial = day || sel.kind === 'trial'; ghostRec = []; const foe = day ? rival(sel.day.day) : trial ? save.foes[id] : null; ghostPlay = trial ? ghostFor(day ? mine(sel.day.day) : save.ghost[id], foe) : null; const elim = sel.kind === 'elim';
  const slot = cup && cup.round ? [...cup.pts.keys()].sort((a, b) => cup.pts[b] - cup.pts[a]).indexOf(0) : (elim ? ELIM : FIELD) - 1;
  grid({ mode: trial ? 'trial' : 'race', elim, field: elim ? ELIM : FIELD, level: save.level, craft: day ? sel.day.craft : save.craft, assist: ASSIST[O.assist], grid: slot, seed: (Math.random() * 1e6) | 0, ghost: ghostPlay }); orbit = null; view.camMode = O.camera; view.shake = 0;
  hud.init(race, T); hudEl.hidden = false; labels(); padEl.hidden = !(navigator.maxTouchPoints > 0); input.reset(); input.playing = true; mode = 'race'; paused = false; audio.play(T.def.biome); hud.msg(pick(TRACK_NAMES[id]), 'name', 1.4); if (foe && ghostPlay === foe) hud.set('hr', `${t('ghostOf')} : ${foe.name || t('friend')}`);
}
const labels = () => { padEl.className = O.steer; padEl.querySelector('.tdrift').textContent = t('drift'); padEl.querySelector('.tboost').textContent = t('breath'); };
function pause() {
  if (mode !== 'race' || paused || busy) return;
  if (race.online) { if (auto) return; auto = true; input.playing = false; input.reset(); padEl.hidden = true; const res = () => { auto = false; ui.hidden = true; input.playing = true; padEl.hidden = !touch; labels(); }, show = () => { screen(`<h2>Tramontane</h2><nav><button data-a="r" data-first>${t('resume')}</button><button data-a="o">${t('options')}</button><button data-a="q">${t('leave')}</button></nav>`, 'pause', res); on('[data-a]', (b) => ({ r: res, o: () => options(show), q: () => { online.leave(); menu(); } }[b.dataset.a]())); }; return show(); }
  paused = true; input.playing = false; input.reset(); audio.engine(null, false); padEl.hidden = true;
  const res = () => { paused = false; ui.hidden = true; input.playing = true; padEl.hidden = !(navigator.maxTouchPoints > 0); labels(); };
  const show = () => { screen(`<h2>${t('pause')}</h2><nav><button data-a="r" data-first>${t('resume')}</button>${!cup || cup.tries > 0 ? `<button data-a="n">${t('retry')}${cup ? ` (${cup.tries})` : ''}</button>` : ''}${canShoot() ? `<button data-a="p">${t('photo')}</button>` : ''}<button data-a="o">${t('options')}</button><button data-a="q">${t('quit')}</button></nav>`, 'pause', res); on('[data-a]', (b) => ({ r: res, n: again, p: () => shoot(rec.seen), o: () => options(show), q: () => menu() }[b.dataset.a]())); }; show();
}
function again() { if (cup) cup.tries--; go(sel.track); }
function how(tab = 'fly', back = menu, choose = true) { help({ screen, on, backBtn, store }, tab, back, choose); }
function options(from, q0 = O.quality) {
  const bool = [[true, 'on'], [false, 'off']], R = [['lang', [['fr', 'Français'], ['en', 'English'], ['ja', '日本語']]], ['steer', [['slide', 'slide'], ['tilt', 'tilt'], ['btn', 'btn']]], ['sens', 0.6, 1.6], ['assist', [[0, 'a0'], [1, 'a1'], [2, 'a2']]], ['camera', [[0, 'c0'], [1, 'c1'], [2, 'c2']]], ['quality', [['low', 'qlow'], ['mid', 'qmid'], ['high', 'qhigh']]], ['crt', bool], ['blur', bool], ['replay', bool], ['music', 0, 1], ['sfx', 0, 1], ...(canBuzz() ? [['vib', bool]] : []), ['fps', bool]];
  const leave = () => { store(); if (q0 !== O.quality) { view.setQuality(O.quality); if (mode === 'menu') { loaded = null; menu(); return; } } from(); };
  const draw = (f) => { const y = ui.querySelector('.opts')?.scrollTop || 0; screen(`<div class="top">${backBtn()}<h2>${t('options')}</h2>${mode === 'menu' ? `<button class="back" data-pr>${t('progress')}</button>` : ''}</div><div class="opts">${R.map(([k, a, b]) => `<div><span id="o-${k}">${t(k)}</span>${Array.isArray(a) ? `<div class="seg" role="group" aria-labelledby="o-${k}">${a.map(([v, l], i) => `<button data-o="${k}" data-i="${i}" aria-pressed="${O[k] === v}">${k === 'lang' ? l : t(l)}</button>`).join('')}</div>` : `<input type="range" data-r="${k}" min="${a}" max="${b}" step="0.05" value="${O[k]}" aria-labelledby="o-${k}">`}</div>`).join('')}</div>`, 'sheet', leave); ui.querySelector('.opts').scrollTop = y;
    on('[data-back]', leave); on('[data-pr]', () => progress(() => options(from, q0))); on('[data-o]', (e) => { O[e.dataset.o] = R.find((r) => r[0] === e.dataset.o)[1][+e.dataset.i][0]; if (e.dataset.o === 'steer') askTilt(() => ui.querySelector('.opts') && draw()); apply(); draw(`[data-o="${e.dataset.o}"][data-i="${e.dataset.i}"]`); }); ui.querySelectorAll('[data-r]').forEach((e) => e.addEventListener('input', () => { O[e.dataset.r] = +e.value; apply(); })); if (f) ui.querySelector(f)?.focus({ preventScroll: true }); };
  draw();
}
function apply() { setLang(O.lang); $('#turn p').textContent = t(IOS ? 'turnIos' : 'turn'); if (IOSAPP) TramontaneNative.tilt(O.steer === 'tilt'); audio.volumes(); view.crt = O.crt ? 1 : 0; view.blurAmt = O.blur ? 1 : 0; view.camMode = O.camera; if (race && mode === 'race' && !auto) race.player.assist = ASSIST[O.assist]; store(); }

function finish() {
  mode = 'result'; input.playing = false; padEl.hidden = true; hudEl.hidden = true; const P = race.player, id = T.def.id, lap = Math.min(...P.laps), rec = save.rec[id] || {}, isRec = P.done && !race.elim && (!rec.total || P.total < rec.total);
  if (P.laps.length && (!rec.lap || lap < rec.lap)) rec.lap = lap; if (isRec) rec.total = P.total; if (rec.lap) save.rec[id] = rec;
  const day = sel.kind === 'daily', foe = day ? rival(sel.day.day) : race.mode === 'trial' ? save.foes[id] : null; if (foe && P.done && P.total < foe.total) { save.foe = false; save.beat = 1; } if (race.elim && P.done) save.elimWon = 1; const best = day && dayDone(P); if (race.mode === 'trial' && !day && P.done && (!save.ghost[id] || P.total < save.ghost[id].total)) save.ghost[id] = { total: P.total, craft: save.craft, d: ghostRec };
  store(); const order = race.order; if (cup) order.forEach((c, i) => { if (c.state !== 'dead') cup.pts[c.id] += POINTS[i] || 0; }); if (P.done && P.place <= 3) audio.sfx('finish'); orbit = P.done ? { a: 0.6, d: 12, h: 2.6, shift: 3, fov: 44, spin: 0.25 } : null;
  const name = (c) => (c.id ? PILOTS[c.id] : t('you')), top = order.slice(0, 8); if (!top.includes(P)) top[7] = P;
  const table = race.mode === 'trial' ? `<ul class="laps">${P.laps.map((l, i) => `<li><span>${t('lap')} ${i + 1}</span><b class="${l === lap ? 'good' : ''}">${time(l)}</b></li>`).join('')}</ul>` : `<table>${top.map((c) => `<tr class="${c === P ? 'me' : ''}"><td>${c.rank}</td><td>${esc(name(c))}</td><td>${CRAFT_TEXT[c.spec.id][0]}</td><td>${c.state === 'dead' && !c.cut ? '–' : cup ? '+' + (POINTS[c.rank - 1] || 0) : c.cut ? `${t('lap')} ${c.cut}` : c.done ? time(c.total) : ''}</td></tr>`).join('')}</table>`;
  const failed = !P.done && !P.cut;
  screen(`<h2>${failed ? t('lost') : race.mode === 'trial' ? time(P.total) : `${ord(P.rank)}`}</h2><p class="sub">${day ? daySub(best) : race.elim ? (P.done ? t('lastOne') : P.cut ? `${t('outAt')} ${P.cut}` : '') : isRec ? `<mark>${t('newrec')}</mark>` : rec.total ? `${t('best')} ${time(rec.total)}` : ''}${!day && foe && P.done ? ` &nbsp; ${versus(foe, P)}` : ''}</p>${table}<nav class="row">${cup ? `${failed && cup.tries > 0 ? `<button data-a="n">${t('retry')} (${cup.tries})</button>` : ''}<button class="cta" data-a="s" data-first>${t('cont')}</button>` : `<button class="cta" data-a="n" data-first>${t('retry')}</button>${day ? (mine(sel.day.day) ? `<button data-a="p">${t('sendTime')}</button>` : '') : `${race.mode === 'trial' && save.ghost[id] ? `<button data-a="p">${t('sendTime')}</button>` : ''}<button data-a="t">${t('pickTrack').replace(/ ?[?？]/, '')}</button>`}`}<button data-a="q">${t('quit')}</button></nav>`, 'result', () => menu());
  extras(); const undo = () => { if (cup) order.forEach((c, i) => { if (c.state !== 'dead') cup.pts[c.id] -= POINTS[i] || 0; }); again(); };
  on('[data-a]', (b) => ({ n: undo, p: () => (day ? shareDay(b) : shareGhost(b)), s: standings, q: () => menu(), t: async () => { await menu(); tracks(); } }[b.dataset.a]())); reward();
}
function standings() {
  const o = [...cup.pts.keys()].sort((a, b) => cup.pts[b] - cup.pts[a] || a - b), me = o.indexOf(0) + 1, last = cup.round === 3, k = CUPS[cup.i].id; if (last) { const q = k + save.level; if (!save.cups[q] || me < save.cups[q]) save.cups[q] = me; store(); if (me <= 3) audio.sfx('finish'); } const top = o.slice(0, 8); if (!top.includes(0)) top[7] = 0;
  screen(`<h2>${last ? (me === 1 ? t('champion') : me <= 3 ? t('podium') : t('done')) : t('standings')}</h2><p class="sub">${pick(CUP_NAMES[k])}, ${cup.round + 1}/4</p><table>${top.map((i) => `<tr class="${i ? '' : 'me'}"><td>${o.indexOf(i) + 1}</td><td>${esc(i ? PILOTS[i] : t('you'))}</td><td></td><td>${cup.pts[i]} ${t('pts')}</td></tr>`).join('')}</table><nav class="row">${last ? '' : `<button class="cta" data-a="g" data-first>${t('next')}</button>`}<button data-a="q">${t('quit')}</button></nav>`, 'result', () => menu()); on('[data-a]', (b) => { if (b.dataset.a === 'g') { cup.round++; go(CUPS[cup.i].tracks[cup.round]); } else menu(); }); if (last) reward();
}
const buzz = (ms) => { if (!O.vib || window.TramontaneNative?.still) return; if (window.TramontaneNative) TramontaneNative.vibrate(ms); else navigator.vibrate?.(ms); };
// --- the finish in slow motion, and the photo. Both open over the current screen, which comes back as it was.
function overlay(name) {
  const k = [...ui.childNodes], c = ui.className, b = backFn, m = mode, h = hudEl.hidden, o = orbit, v = online.view; mode = name; hudEl.hidden = true; if (race.online) online.view = name; view.ribbons.forEach((r) => r.reset());
  return () => { if (mode !== name) return; hush(); ui.className = c; ui.replaceChildren(...k); backFn = b; mode = m; hudEl.hidden = h; orbit = o; online.view = v; view.ribbons.forEach((r) => r.reset()); if (paused) view.render(0, {}); if (showCursor()) point(ui.querySelector('[data-first]') || ui.querySelector('button')); };
}
const goal = () => race.player.total || 0, canSee = () => race.player.done && rec.race === race && Finale.ready(rec, goal()), canShoot = () => rec.race === race && rec.size > 5;
function showFinale(done) {
  finale = new Finale(rec, goal()); finale.done = done; mode = 'replay'; if (race.online) online.view = 'replay'; view.ribbons.forEach((r) => r.reset()); padEl.hidden = hudEl.hidden = true; input.playing = false; const t0 = performance.now(), end = () => { if (performance.now() - t0 > 600) endFinale(); };
  screen(`<div class="stage"></div><h2>${t('slow')}</h2><nav><button data-p>${t('photo')}</button><button data-skip data-first>${t('skip')}</button></nav>`, 'replay', end); on('[data-p]', () => shoot(finale.t)); ui.querySelector('[data-skip]').addEventListener('click', end); ui.querySelector('.stage').addEventListener('click', end);
}
function endFinale() { if (mode !== 'replay') return; const f = finale; finale = null; view.ribbons.forEach((r) => r.reset()); f.done(); }
function shoot(at) {
  const back = overlay('photo'), P = race.player, id = T.def.id; audio.engine(null, false);
  photo = new Photo({ screen, on, view, rec, T, sfx: (k) => audio.sfx(k), title: [pick(TRACK_NAMES[id]), P.done ? (race.mode === 'trial' ? '' : ord(P.rank)) : '', P.done ? time(P.total) : ''], close: () => { photo = null; back(); } }, at); photo.open();
}
// On the result screen: see the finish again, take a photo.
function extras() {
  if (!canShoot()) return; const d = document.createElement('div'); d.className = 'extras'; d.innerHTML = `${canSee() ? `<button data-x="r">${t('see')}</button>` : ''}<button data-x="p">${t('photo')}</button>`; ui.append(d);
  on('[data-x]', (b) => { if (b.dataset.x === 'p') return shoot(race.player.done ? goal() - 0.03 : rec.seen); const back = overlay('replay'); showFinale(back); });
}
function progress(back) { return backup({ screen, on, backBtn, reward }, back); }
function events() {
  for (const c of race.crafts) {
    if (!c.events.length) continue; const me = c === race.player && mode === 'race';
    for (const e of c.events) { if (e.type === 'explode') { view.boom(c); if (me || Math.abs(race.delta(race.player, c)) < 120) audio.sfx('explode'); if (me) { buzz(400); hud.msg(t('lost'), 'warn', 3); } } if (e.type === 'cut') { view.boom(c); if (me) { audio.sfx('fall'); buzz(250); hud.msg(t('cutMe'), 'warn', 3); } else if (mode === 'race') { audio.sfx('charge'); hud.msg(`${t('cutOut')} ${c.human ? c.name : PILOTS[c.id] || PILOTS[1]}`, 'small', 2.2); } } if (!me) continue;
      if (e.type !== 'explode') audio.sfx(e.type, e.v); switch (e.type) { case 'count': hud.msg(e.v, 'num', 0.9); buzz(20); break; case 'go': hud.msg(t('go'), 'num go', 1); buzz(60); break; case 'wall': view.shake = Math.min(1.3, 0.4 + e.v / 60); buzz(70); break; case 'bump': view.shake = Math.max(view.shake, 0.5); buzz(35); break; case 'land': view.shake = Math.max(view.shake, 0.6); buzz(40); break; case 'boost': buzz(45); view.shake = Math.max(view.shake, 0.45); break; case 'pad': buzz(20); break; case 'charge': hud.msg(t('charge'), 'small', 0.9); break; case 'lap': if (c.lap < race.laps) { hud.msg(c.lap === race.laps - 1 ? t('last') : time(e.v), '', 1.6); } break; case 'finish': hud.msg(race.mode === 'trial' ? time(c.total) : ord(e.v), 'num go', 3); break; } }
    c.events.length = 0;
  }
}
const arrive = (next) => (O.replay && canSee() ? showFinale(next) : next());
let lastT = 0, fpsA = 60, slow = 0, fast = 0, over = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.min(0.25, (now - lastT) / 1000 || 0.016); lastT = now; if (busy || !race || document.hidden) return; const dt = Math.min(0.05, raw); input.poll(); audio.watch(now); fpsA += (1 / raw - fpsA) * 0.05;
  if (mode === 'photo' && photo) { view.render(0, photo.o); if (!(race.online && online.racing)) return; }
  else if (paused) return;
  const live = race.online && online.racing; if (live) online.frame(mode === 'race' && !auto ? input.read() : null);
  if (mode === 'photo') return; // a room keeps its clock running behind the photo
  if (mode === 'replay') { const o = finale.step(dt); if (!o) endFinale(); else { if (finale.cut) view.ribbons.forEach((r) => r.reset()); audio.engine({ ...o.race.player, v: o.race.player.v * 0.55 }, true); view.render(finale.dt, o); } return; }
  if (mode === 'race') { if (!live) race.update(dt, input.read()); const P = race.player; rec.push(race); if (race.mode === 'trial' && !P.done && race.t > 0 && ghostRec.length < 14000) { const k = Math.floor(race.t * 10); if (k >= ghostRec.length / 4) ghostRec.push(+(P.progress).toFixed(1), +P.x.toFixed(2), +P.h.toFixed(1), +P.psi.toFixed(2)); } events(); audio.engine(P, P.state !== 'dead'); if (race.over) { over += dt; if (over > (P.done ? 2.6 : 1.4)) { over = 0; !race.online ? arrive(finish) : race.player.done ? arrive(netFinish) : watch(); } } else over = 0; }
  else if (mode === 'lobby') { if (!live) race.update(dt); race.crafts.forEach((c) => { c.events.length = 0; }); audio.engine(null, false); orbit = null; view.camMode = 1; }
  else if (mode === 'watch') { events(); audio.engine(watched, watched.state !== 'dead'); view.camMode = O.camera === 2 ? 0 : O.camera; watching(dt); }
  else if (mode === 'result') { if (race.online) netResult(); if (!live) race.update(dt, { steer: 0, gas: 1 }); race.crafts.forEach((c) => { c.events.length = 0; }); audio.engine(null, false); if (orbit?.spin) orbit.a += orbit.spin * dt; }
  else if (mode === 'pick') { orbit.a += dt * 0.35; }
  else { race.update(dt); events(); audio.engine(null, false); demoCam += dt; const s = Math.floor(demoCam / 9) % 3; orbit = s === 0 ? null : s === 1 ? { a: 2.4 + demoCam * 0.07, d: 13, h: 3.4, fov: 52, shift: -3 } : { a: 0.5 - demoCam * 0.05, d: 15, h: 2, fov: 48, shift: -3 }; view.camMode = 1; if (race.player.state === 'dead') demo(); }
  // resolution follows what the phone can sustain
  if (mode === 'race' && race.t > 1) { if (raw > 0.0205) { slow += raw; fast = 0; } else { fast += raw; slow = Math.max(0, slow - raw); } if (slow > 1.2 && view.dyn > 0.5) { view.dyn *= 0.88; view.resize(); slow = fast = 0; } else if (fast > 14 && view.dyn < 1) { view.dyn = Math.min(1, view.dyn * 1.08); view.resize(); fast = 0; } }
  let g = null, delta = null; if (ghostPlay && mode === 'race' && race.t > 0) { const d = ghostPlay.d, q = race.t * 10, i = Math.floor(q), f = q - i; if ((i + 1) * 4 + 3 < d.length) { const m = (k) => d[i * 4 + k] * (1 - f) + d[i * 4 + 4 + k] * f; g = [m(0), m(1), m(2), m(3), 0, 0]; const pr = race.player.progress; let a = 0, b = d.length / 4 - 1; while (a < b) { const c = (a + b) >> 1; d[c * 4] < pr ? (a = c + 1) : (b = c); } delta = race.t - a / 10; } }
  const talk = !(mode === 'race' && race.online && !auto), C = $('#chat'), place = mode === 'race' ? 'race' : ui.querySelector('.lobby') ? 'left' : 'right'; if ($('#sayb').hidden !== talk) { $('#sayb').hidden = talk; sayPanel(false); } if (C.className !== place) C.className = place;
  view.render(dt, { orbit, ghost: g, watch: mode === 'watch' ? watched : null }); if (mode === 'race') { if (race.online) hud.tags(view); hud.update(dt, delta); hud.set('hf', O.fps ? Math.round(fpsA) + ' fps' : ''); }
}
function navigate(d) {
  if (ui.hidden) return false; if (mode === 'photo' && photo?.key(d)) return true; if (document.activeElement?.type === 'text' && (d === 'left' || d === 'right')) return false; if (d === 'back') { audio.sfx('back'); backFn?.(); return true; } const a = here(); if (d === 'ok' && a) { a.click(); return true; }
  if (a?.type === 'range' && (d === 'left' || d === 'right')) { a.value = +a.value + (d === 'left' ? -0.1 : 0.1); a.dispatchEvent(new Event('input')); return true; }
  const all = [...ui.querySelectorAll('button,input')]; if (!a) { point(ui.querySelector('[data-first]') || all[0]); return true; } const r = a.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2; let best = null, bs = 1e9; for (const e of all) { if (e === a) continue; const q = e.getBoundingClientRect(), dx = q.x + q.width / 2 - cx, dy = q.y + q.height / 2 - cy, m = d === 'left' ? -dx : d === 'right' ? dx : d === 'up' ? -dy : dy, o = Math.abs(d === 'left' || d === 'right' ? dy : dx); if (m < 6) continue; const s = m + o * 2.2; if (s < bs) { bs = s; best = e; } } if (best) { point(best); best.scrollIntoView({ block: 'nearest' }); audio.sfx('move'); } return true;
}
async function boot() {
  setLang(O.lang); audio = new Audio(O); view = new View($('#gl')); view.setQuality(O.quality); input = new Input(O, padEl); hud = new Hud(hudEl); online = new Online({ screen, on, backBtn, esc, menu, mapPath, colors, reward, help: (back) => how('lev', back, false), pickTrack, pickCup, netRace, leaveRace, toast, chat, watch: () => watch(), canWatch: () => rivals().length > 0, pilot: (i) => PILOTS[i] || PILOTS[1], fanfare: () => audio.sfx('finish'), toLobby: () => { mode = 'lobby'; audio.play('title'); }, get race() { return race; } }); apply(); view.onThunder = () => audio.sfx('thunder');
  input.onNav = navigate; input.onBoost = () => { if (mode === 'race' && !paused && !auto && race.t > 0) race.player.tryBoost(); }; input.onPause = () => { if (mode === 'race' && !paused && !auto) pause(); else backFn?.(); }; input.onCam = () => { if (mode === 'photo' && photo?.live) photo.near(); if (mode === 'race') { view.camMode = O.camera = (O.camera + 1) % 3; store(); } };
  $('#pz').addEventListener('click', pause); $('#sayb').setAttribute('aria-label', t('say')); $('#sayb').addEventListener('click', () => sayPanel($('#sayp').hidden));
  const say = (v) => { online.say(v); sayPanel(false); }; document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-e]'); if (b) say(+b.dataset.e); }); addEventListener('keydown', (e) => { const m = /^Digit([1-5])$/.exec(e.code); if (m && !e.repeat && online.net && document.activeElement?.type !== 'text') say(m[1] - 1); });
  addEventListener('resize', () => view.resize()); const wake = () => audio.start(); for (const k of ['pointerdown', 'pointerup', 'click', 'keydown']) addEventListener(k, wake); /* Safari unlocks sound when the finger lifts */ addEventListener('click', () => askTilt(), true); addEventListener('orientationchange', () => setTimeout(() => view.resize(), 400)); addEventListener('focusout', () => setTimeout(() => scrollTo(0, 0), 60)); addEventListener('contextmenu', (e) => { if (e.target.type !== 'text' && !e.target.classList?.contains('roomcode')) e.preventDefault(); });
  const back = () => { if (mode !== 'off') audio.hold(false); online.wake(); }, away = () => { pause(); audio.hold(true); }; document.addEventListener('visibilitychange', () => (document.hidden ? away() : back())); window.__pause = away; window.__resume = back; window.__back = () => { if (mode === 'race' && !paused && !auto) { pause(); return true; } if (backFn) { audio.sfx('back'); backFn(); return true; } return false; };
  $('#gl').addEventListener('webglcontextlost', (e) => { e.preventDefault(); setTimeout(() => location.reload(), 300); });
  if (document.fonts) await Promise.race([Promise.all([document.fonts.load('800 20px "Saira Condensed"'), document.fonts.load('600 20px "Saira Condensed"')]), new Promise((r) => setTimeout(r, 1500))]);
  follow(() => busy || ['race', 'load', 'watch', 'replay', 'photo'].includes(mode) || !!online.net); window.__game = { get race() { return race; }, get mode() { return mode; }, get online() { return online; }, get finale() { return finale; }, view, save, input, audio }; offline.onchange = offLabel; await menu(true); reward(); requestAnimationFrame(frame); keepOffline();
  const q = new URLSearchParams(location.search), fd = +q.get('defi'), ft = +q.get('t') / 1000; if (q.has('defi')) { history.replaceState(null, '', location.pathname); if (fd === dayOf() && ft > 20 && ft < 1200) { save.rival = { day: fd, total: ft, name: cleanName(q.get('n')) }; store(); } challenge(); }
  const hash = () => { const s = location.hash.slice(1); if (!s.startsWith('fantome=')) return; history.replaceState(null, '', location.pathname); pending = s; openLink(); }; addEventListener('hashchange', hash); hash();
  window.__link = () => { const s = window.TramontaneNative?.link?.(); if (s) { pending = s; openLink(); } }; window.__link();
  const text = window.TramontaneNative?.file?.(); if (text) progress(menu)(text); // a backup picked just before Android closed the game
  const code = cleanCode(q.get('salon')); if (code) { history.replaceState(null, '', location.pathname); online.entry('', code); }
}
boot();

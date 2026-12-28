import { t } from './i18n.js'; import { save, store } from './save.js'; import { cleanName, cleanUid } from '../net/net.js';
// Online history, kept on each device. `save.net` counts our own races: n finished, w ahead of a friend,
// t team wins, c championships won, o of which on the fourth cup. `save.mates` has one entry per player met: duels won and lost (w, l),
// championships ahead and behind (c, k), team races run and won (f, e).
export const FIELDS = ['w', 'l', 'c', 'k', 'f', 'e'], MATES = 40;
// A random number says "same player as last time" even if the name changes. It identifies nothing else.
export const uid = () => { if (!cleanUid(save.uid)) { save.uid = Array.from(crypto.getRandomValues(new Uint8Array(6)), (v) => v.toString(16).padStart(2, '0')).join(''); store(); } return save.uid; };
const keyOf = (u, name) => cleanUid(u) || 'n:' + cleanName(name), place = (v) => (Number.isInteger(v) && v > 0 && v < 99 ? v : 0);
export const mate = (p) => (p && Object.hasOwn(save.mates, keyOf(p.u, p.name)) ? save.mates[keyOf(p.u, p.name)] : null);
export const trim = () => { const k = Object.keys(save.mates).sort((a, b) => (save.mates[b].d || 0) - (save.mates[a].d || 0)); for (const x of k.slice(MATES)) delete save.mates[x]; };
// res, from the host once everybody has finished: { team, first, l: [[id, uid, name, place]], cup: { win, t } }.
// Place 0: craft destroyed. Players who left are not in the list.
export function record(res, me) {
  const l = Array.isArray(res?.l) ? res.l.filter(Array.isArray).slice(0, 8) : [], own = l.find((p) => p[0] === me); if (!own || l.length < 2) return false;
  const N = save.net, add = (o, k) => { o[k] = (o[k] || 0) + 1; }, mine = place(own[3]), cup = res.cup && typeof res.cup === 'object' ? res.cup : null, T = cup?.t || {}; let beat = false; if (mine) add(N, 'n');
  for (const [id, u, name, pl] of l) {
    if (id === me) continue; const k = keyOf(u, name), m = Object.hasOwn(save.mates, k) ? save.mates[k] : (save.mates[k] = {}); m.name = cleanName(name) || '?'; m.d = Date.now(); const his = place(pl);
    if (res.team) { add(m, 'f'); if (res.first) add(m, 'e'); } else if (mine && (!his || mine < his)) { add(m, 'w'); beat = true; } else if (his) add(m, 'l');
    if (cup && !res.team && T[me] !== T[id]) add(m, T[me] > T[id] ? 'c' : 'k');
  }
  if (beat) add(N, 'w'); if (res.team && res.first) add(N, 't'); if (cup && cup.win === (res.team ? 'us' : me)) { add(N, 'c'); if (cup.i === 3) add(N, 'o'); } trim(); store(); return true;
}
// One line about the only other player: duels, or races won together.
export function versus(p, team) {
  const m = mate(p); if (!m) return ''; if (team) return m.f ? `${t('together')} ${m.e || 0}/${m.f}` : ''; return m.w || m.l ? `${t('duels')} : ${t('you').toLowerCase()} ${m.w || 0}, ${m.name} ${m.l || 0}` : '';
}
// g: { screen, on, backBtn, esc }
export function history(g, back) {
  const l = Object.values(save.mates).sort((a, b) => (b.d || 0) - (a.d || 0)), N = save.net, vs = (a = 0, b = 0) => (a || b ? `<b class="${a > b ? 'up' : a < b ? 'dn' : ''}">${a} – ${b}</b>` : '–'), day = (d) => (d ? new Date(d).toLocaleDateString(save.opt.lang, { day: 'numeric', month: 'short' }) : '–');
  g.screen(`<div class="top">${g.backBtn()}<h2>${t('history')}</h2></div>${l.length ? `<div class="hist"><ul>${[[N.n, 'hRaces'], [N.t, 'hTeam'], [N.c, 'hCups']].map(([v, k]) => `<li><b>${v || 0}</b><span>${t(k)}</span></li>`).join('')}</ul><table><thead><tr><th>${t('hWho')}</th><th>${t('duels')}</th><th>${t('hCup')}</th><th>${t('team')}</th><th>${t('hLast')}</th></tr></thead><tbody>${l.map((m) => `<tr><td>${g.esc(m.name)}</td><td>${vs(m.w, m.l)}</td><td>${vs(m.c, m.k)}</td><td>${m.f ? `${m.e || 0}/${m.f}` : '–'}</td><td>${day(m.d)}</td></tr>`).join('')}</tbody></table><p>${t('hNote')}</p></div>` : `<p class="hist0">${t('hNone')}</p>`}`, 'sheet', back);
  g.on('[data-back]', back);
}

import { keepFile } from './web.js';
import { t } from './i18n.js'; import { save, store } from './save.js'; import { COLORS, has } from './colors.js'; import { download } from './photo.js'; import { TRACKS, CUPS } from '../sim/tracks.js'; import { CRAFTS } from '../sim/craft.js'; import { dayOf } from '../sim/daily.js'; import { cleanName, cleanUid } from '../net/net.js'; import { FIELDS, trim } from './duels.js';
// Progress in a file. Reading one back only ever adds: the better of the two results stays. Files come
// from outside, so nothing is taken without being checked. The settings stay those of each device.
const KEYS = ['name', 'rec', 'ghost', 'cups', 'daily', 'streak', 'bestStreak', 'foes', 'paint', 'colors', 'beat', 'elimWon', 'net', 'mates', 'uid', 'alize'];
export const pack = () => JSON.stringify({ game: 'tramontane', format: 1, date: new Date().toISOString(), save: Object.fromEntries(KEYS.filter((k) => save[k] !== undefined).map((k) => [k, save[k]])) });
const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b, int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
const run = (g) => { g = obj(g); if (!num(g.total, 5, 3600) || !int(g.craft, 0, CRAFTS.length - 1) || !Array.isArray(g.d) || g.d.length > 6e4 || g.d.length % 4 || !g.d.every((v) => num(v, -1e5, 1e5))) return null; return { total: g.total, craft: g.craft, d: g.d }; };
export function merge(text) {
  const f = JSON.parse(text); if (f?.game !== 'tramontane' || !f.save || typeof f.save !== 'object') throw Error('not a save'); const s = f.save, today = dayOf(); let n = 0; const own = (o, k) => (Object.hasOwn(obj(o), k) ? o[k] : undefined);
  for (const { id } of TRACKS) {
    const r = obj(own(s.rec, id)), m = { ...save.rec[id] }; for (const k of ['total', 'lap']) if (num(r[k], 5, 3600) && !(m[k] <= r[k])) { m[k] = r[k]; if (k === 'total') n++; } if (m.lap || m.total) save.rec[id] = m;
    const g = run(own(s.ghost, id)); if (g && !(save.ghost[id]?.total <= g.total)) save.ghost[id] = g; const e = run(own(s.foes, id)); if (e && !save.foes[id]) save.foes[id] = { name: cleanName(s.foes[id].name), ...e };
  }
  for (const { id } of CUPS) for (const l of [0, 1, 2]) { const v = own(s.cups, id + l); if (int(v, 1, 20) && !(save.cups[id + l] <= v)) { save.cups[id + l] = v; n++; } }
  const c = (Array.isArray(s.colors) ? s.colors : []).filter((i) => int(i, 1, COLORS.length - 1) && !has(i)); if (c.length) { const l = [...new Set(c)]; save.colors = [...save.colors, ...l]; n += l.length; }
  for (const { id } of CRAFTS) if (save.paint[id] === undefined && int(own(s.paint, id), 0, COLORS.length - 1)) save.paint[id] = s.paint[id];
  const d = run(s.daily), day = obj(s.daily).day; if (d && int(day, 1, today) && (!save.daily || day > save.daily.day || (day === save.daily.day && d.total < save.daily.total))) save.daily = { day, ...d };
  const k = obj(s.streak); if (int(k.last, 1, today) && int(k.n, 1, 9999) && (!save.streak || k.last > save.streak.last || (k.last === save.streak.last && k.n > save.streak.n))) save.streak = { last: k.last, n: k.n };
  // counts: the larger one, never the sum, so that reading the same file twice changes nothing
  const top = (o, x, l) => { for (const q of l) if (int(own(x, q), 1, 1e6) && !(o[q] >= x[q])) o[q] = x[q]; }; if (cleanUid(s.uid) && !Object.keys(save.mates).length) save.uid = s.uid; top(save.net, s.net, ['n', 'w', 't', 'c', 'o']); if (s.alize === 1 && !save.alize) { save.alize = 1; n++; }
  for (const [q, x] of Object.entries(obj(s.mates)).slice(0, 200)) { const name = cleanName(obj(x).name); if (!name || !(cleanUid(q) || q === 'n:' + name)) continue; if (!Object.hasOwn(save.mates, q)) { save.mates[q] = { name }; n++; } const m = save.mates[q]; top(m, x, FIELDS); if (num(x.d, 1, Date.now()) && !(m.d >= x.d)) { m.d = x.d; m.name = name; } } trim();
  if (int(s.bestStreak, 1, 9999)) save.bestStreak = Math.max(save.bestStreak || 0, s.bestStreak); if (s.beat) save.beat = 1; if (s.elimWon) save.elimWon = 1; if (!save.name) save.name = cleanName(s.name); store(); return n;
}
// g: { screen, on, backBtn, reward }
export function backup(g, back, msg = '') {
  const N = window.TramontaneNative, won = Object.values(save.cups).filter((v) => v === 1).length, rows = [[TRACKS.filter((q) => save.rec[q.id]?.total).length, TRACKS.length, 'bkRec'], [won, CUPS.length * 3, 'bkCup'], [COLORS.filter((_, i) => has(i)).length, COLORS.length, 'bkCol']];
  g.screen(`<div class="top">${g.backBtn()}<h2>${t('progress')}</h2></div><div class="bk"><ul>${rows.map(([a, b, k]) => `<li><b>${a}<small>/${b}</small></b><span>${t(k)}</span></li>`).join('')}</ul><section><b>${t('bkSave')}</b><p>${t('bkSaveD')}</p><button class="cta" data-s data-first>${t('bkSave')}</button><small>${save.saved ? `${t('bkLast')} ${new Date(save.saved).toLocaleDateString(save.opt.lang, { day: 'numeric', month: 'long', year: 'numeric' })}` : t('bkNever')}</small></section><section><b>${t('bkLoad')}</b><p>${t('bkLoadD')}</p><button data-l>${t('bkPick')}</button></section></div><p class="bkm" role="status">${msg}</p>`, 'sheet', back);
  const here = () => document.querySelector('.bk'), say = (k) => { const p = document.querySelector('.bkm'); if (p) p.textContent = t(k); }, kept = (k) => { save.saved = Date.now(); store(); if (here()) backup(g, back, t(k)); };
  g.on('[data-back]', back); window.__file = (k) => { if (k === 'saved') kept('bkOk'); else if (k === 'open') { const x = N.file(); if (x) read(x); } else if (k === 'fail') say('bkFail'); };
  const read = (x) => { let n; try { n = merge(x); } catch { return say('bkBad'); } if (here()) backup(g, back, n ? `${t('bkDone')} ${n}` : t('bkSame')); g.reward(); };
  g.on('[data-s]', () => { const d = new Date(), name = `tramontane-progression-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`, x = pack(); if (N?.saveFile) return N.saveFile(x, name); keepFile(new Blob([x], { type: 'application/json' }), name, download).then((r) => r && kept(r === 'down' ? 'bkDown' : 'bkKept')); });
  g.on('[data-l]', () => { if (N?.openFile) return N.openFile(); const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.addEventListener('change', async () => { const f = i.files[0]; if (f) f.size > 2e7 ? say('bkBad') : read(await f.text()); }); i.click(); });
  return read;
}

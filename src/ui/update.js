// Version of this copy, and whether a newer one has been published.
import { cleanVer } from '../net/net.js'; import { t } from './i18n.js';
export const SITE = 'https://laurent-67370.github.io/tramontane/'; const API = 'https://api.github.com/repos/Laurent-67370/tramontane/releases/tags/apk';
export const VERSION = () => window.__version || __VERSION__;
export const num = (v) => { const [a, b] = (cleanVer(v) || '1.0').split('.'); return a * 1e6 + +b; };
const get = (u) => { const c = new AbortController(); setTimeout(() => c.abort(), 8000); return fetch(u, { cache: 'no-store', signal: c.signal }).then((r) => (r.ok ? r.text() : Promise.reject(Error(r.status)))); };
let last = -1e9, found = '';
// Resolves to the newer version, '' if up to date, null without an answer. Asks at most every ten minutes.
export async function newer() {
  if (window.TramontaneNative?.ios) return ''; // updated by Apple
  if (performance.now() - last < 6e5) return found; last = performance.now(); const app = !!window.TramontaneNative;
  try {
    let v = cleanVer((await get(`${app ? SITE : ''}version.txt?t=${Date.now()}`)).trim()); if (num(v) <= num(VERSION())) return (found = '');
    // The page is published a little before the APK: wait until the APK is there too.
    if (app) try { const r = cleanVer((JSON.parse(await get(API)).name.match(/\d+\.\d+/) || [])[0]); if (r) v = num(r) > num(VERSION()) ? r : ''; if (!v) last = -1e9; } catch { /* no answer: trust the page */ }
    return (found = v);
  } catch { last = -1e9; return found || null; }
}
export function update(code = '') { if (window.TramontaneNative) TramontaneNative.update?.(); else location.replace(`${location.pathname}?${code ? `salon=${code}&` : ''}maj=${Date.now()}`); }
// The app reports each step here. The game closes to be replaced, so never during a race.
export function follow(playing) {
  const box = document.querySelector('#upd'); let wait = 0, hide = 0; const safe = (s) => String(s || '').replace(/[&<>]/g, ' '), show = (s, p, again, why) => { clearTimeout(hide); box.hidden = false; box.innerHTML = `<p>${s}</p>${p == null ? '' : `<i style="transform:scaleX(${p / 100})"></i>`}${why ? `<small>${safe(why)}</small>` : ''}${again ? `<div class="row"><button ${again === 2 ? `data-open>${t('updInstall')}` : `data-again>${t('updRetry')}`}</button><button data-browse>${t('updBrowse')}</button></div>` : ''}`; };
  window.__update = (what, p, why) => {
    clearInterval(wait); if (what === 'down') show(`${t('updDown')} ${p} %`, p); else if (what === 'allow') show(t('updAllow')); else if (what === 'confirm') show(t('updConfirm'));
    else if (what === 'ready') { const go = () => { if (playing()) { box.hidden = true; return; } clearInterval(wait); show(t('updClose'), 100); setTimeout(() => (playing() ? window.__update('ready', 100) : TramontaneNative.install()), 2500); }; wait = setInterval(go, 1000); go(); }
    else { show(t({ refused: 'updRefused', cancel: 'updCancel' }[what] || 'updFail'), null, p ? 2 : 1, why); hide = setTimeout(() => { box.hidden = true; }, 60000); }
  };
  box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; box.hidden = true; if (b.dataset.browse != null) TramontaneNative.browse?.(); else if (b.dataset.open != null) TramontaneNative.openUpdate(); else TramontaneNative.update?.(); });
}

// Version of this copy, and whether a newer one has been published.
import { cleanVer } from '../net/net.js';
export const SITE = 'https://laurent-67370.github.io/tramontane/'; const API = 'https://api.github.com/repos/Laurent-67370/tramontane/releases/tags/apk';
export const VERSION = () => window.__version || __VERSION__;
export const num = (v) => { const [a, b] = (cleanVer(v) || '1.0').split('.'); return a * 1e6 + +b; };
const get = (u) => { const c = new AbortController(); setTimeout(() => c.abort(), 8000); return fetch(u, { cache: 'no-store', signal: c.signal }).then((r) => (r.ok ? r.text() : Promise.reject(Error(r.status)))); };
let last = -1e9, found = '';
// Resolves to the newer version, '' if up to date, null without an answer. Asks at most every ten minutes.
export async function newer() {
  if (performance.now() - last < 6e5) return found; last = performance.now(); const app = !!window.TramontaneNative;
  try {
    let v = cleanVer((await get(`${app ? SITE : ''}version.txt?t=${Date.now()}`)).trim()); if (num(v) <= num(VERSION())) return (found = '');
    // The page is published a little before the APK: wait until the APK is there too.
    if (app) try { const r = cleanVer((JSON.parse(await get(API)).name.match(/\d+\.\d+/) || [])[0]); if (r) v = num(r) > num(VERSION()) ? r : ''; if (!v) last = -1e9; } catch { /* no answer: trust the page */ }
    return (found = v);
  } catch { last = -1e9; return found || null; }
}
export function update(code = '') { if (window.TramontaneNative) TramontaneNative.update?.(); else location.replace(`${location.pathname}?${code ? `salon=${code}&` : ''}maj=${Date.now()}`); }

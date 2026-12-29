// The game as a web page: iPhone and iPad differences, and playing without a connection.
const N = navigator, app = () => !!window.TramontaneNative;
export const IOS = !window.TramontaneNative && (/iPhone|iPad|iPod/.test(N.userAgent) || (/Mac/.test(N.platform) && N.maxTouchPoints > 1));
export const IOSAPP = !!window.TramontaneNative?.ios; // the iPhone app (ios/)
export const installed = () => N.standalone === true || matchMedia('(display-mode:standalone),(display-mode:fullscreen)').matches && !document.fullscreenElement;
// Safari reads Ogg only since iOS 18.4: it gets AAC copies.
export const MUSIC_EXT = IOSAPP ? ['m4a'] : !window.TramontaneNative && /^Apple/.test(N.vendor || '') ? ['m4a', 'ogg'] : ['ogg', 'm4a'];
export const canBuzz = () => (app() && !TramontaneNative.still) || !!N.vibrate;
// state: '' (needs a connection), 'game' (playable offline), a number of saved tunes, 'all'
export const offline = { state: '', onchange: null };
const set = (s) => { offline.state = s; offline.onchange?.(); };
export async function keepOffline() {
  if (app() || !N.serviceWorker || !window.caches || !window.isSecureContext) return;
  try {
    await N.serviceWorker.register('sw.js', { updateViaCache: 'none' }); await N.serviceWorker.ready; set('game');
    if (!installed()) return; // in a tab, tunes are kept as they are played; 14 MB is for players who installed the game
    N.storage?.persist?.().catch(() => {}); const c = await caches.open(__MUSIC__.cache), l = __MUSIC__.names; let n = 0;
    for (const m of l) { const u = `music/${m}.${MUSIC_EXT[0]}`; if (!(await c.match(u))) await c.add(u); set(++n); } set('all');
  } catch (e) { console.warn('offline', e); }
}
// iPhones have no plain download from the home screen: the share sheet saves to Photos or Files.
// Resolves to 'down', 'shared' or '' (cancelled).
export async function keepFile(blob, name, download) {
  const files = [new File([blob], name, { type: blob.type })]; if (IOS && N.canShare?.({ files })) { try { await N.share({ files }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return ''; } }
  download(blob, name); return 'down';
}

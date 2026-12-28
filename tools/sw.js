// Lets the page run without a connection. Written by tools/build.mjs with the version and the file list.
const CORE = 'jeu-__VERSION__', MUSIC = '__MUSIC__', FILES = __FILES__;
self.addEventListener('install', (e) => e.waitUntil((async () => { const c = await caches.open(CORE); await c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))); await self.skipWaiting(); })()));
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (/^(jeu|musique)-/.test(k) && k !== CORE && k !== MUSIC) await caches.delete(k); await self.clients.claim(); })()));
// The page itself: the newest one when the network answers in time, otherwise the saved one.
const page = async (q) => { const kept = () => caches.match('./', { cacheName: CORE }); try { return await Promise.race([fetch(q, { cache: 'no-cache' }).then((r) => (r.ok ? r : Promise.reject())), new Promise((_, no) => setTimeout(no, 5000))]); } catch { return (await kept()) || fetch(q); } };
const tune = async (q) => { const c = await caches.open(MUSIC), k = await c.match(q.url); if (k) return k; const r = await fetch(q); if (r.status === 200) c.put(q.url, r.clone()).catch(() => {}); return r; };
self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url), root = new URL('./', self.location); if (q.method !== 'GET' || u.origin !== root.origin || !u.pathname.startsWith(root.pathname)) return; const f = u.pathname.slice(root.pathname.length);
  if (f === '' || f === 'index.html') e.respondWith(page(q)); else if (f.startsWith('music/')) e.respondWith(tune(q)); else if (f !== 'version.txt') e.respondWith(caches.match(q, { cacheName: CORE }).then((r) => r || fetch(q)));
});

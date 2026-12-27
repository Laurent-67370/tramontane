// With RELAY=ws://localhost:8787, goes through the relay (cd relay && npx wrangler dev).
// The host leaves the game to send the code: node tools/away.mjs <case: silent|dropped|rejoin|hidden|lan> [outdir]
import { chromium } from 'playwright'; import { createServer } from 'node:http'; import { readFileSync, existsSync, mkdirSync } from 'node:fs'; import { extname } from 'node:path'; import { networkInterfaces } from 'node:os'; import { PeerServer } from 'peer';
const [what = 'silent', out = 'shots'] = process.argv.slice(2), PORT = { silent: 9131, dropped: 9132, rejoin: 9133, hidden: 9134, lan: 9135 }[what]; mkdirSync(out, { recursive: true });
// hidden: both browsers mask their local address and nobody resolves it (must fail, with details); lan: same, but the host is the APK
const hide = what === 'hidden' || what === 'lan', ip = Object.values(networkInterfaces()).flat().find((i) => i.family === 'IPv4' && !i.internal)?.address;
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, srv = createServer((q, s) => { const u = q.url.split('?')[0], f = 'dist' + (u === '/' ? '/index.html' : u); if (!existsSync(f)) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', MT[extname(f)] || 'application/octet-stream'); s.end(readFileSync(f)); }).listen({ silent: 8101, dropped: 8102, rejoin: 8103 }[what] || 0);
PeerServer({ host: '127.0.0.1', port: PORT, path: '/' }); const opts = { host: '127.0.0.1', port: PORT, path: '/', secure: false, config: { iceServers: [] } };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(hide ? [] : ['--disable-features=WebRtcHideLocalIpsWithMdns'])] });
const mk = async (name) => { const p = await (await b.newContext({ viewport: { width: 889, height: 400 }, hasTouch: true, isMobile: true, locale: 'fr-FR' })).newPage(); p.setDefaultTimeout(30000); p.on('pageerror', (e) => { console.log('KO', name, e.stack); process.exitCode = 1; }); await p.addInitScript(([n, o]) => { localStorage.setItem('tramontane1', JSON.stringify({ name: n, opt: { quality: 'low', music: 0 } })); window.__peerOpts = o; }, [name, opts]); if (process.env.RELAY) await p.addInitScript((r) => { window.__relay = r; }, process.env.RELAY); if (hide) await p.addInitScript(() => { const f = RTCPeerConnection.prototype.addIceCandidate; RTCPeerConnection.prototype.addIceCandidate = function (c) { return /\.local /.test(c?.candidate || '') ? Promise.resolve() : f.call(this, c); }; }); if (what === 'lan' && name === 'Lolo') await p.addInitScript((a) => { window.TramontaneNative = new Proxy({ lanIps: () => a }, { get: (t, k) => t[k] || (() => '') }); }, ip); await p.goto(`http://localhost:${srv.address().port}/`); return p; };
const tap = async (p, s) => { await p.waitForSelector(s); await p.evaluate((q) => document.querySelector(q).click(), s); }, count = (p, n) => p.waitForFunction((k) => document.querySelectorAll('.lobby li').length === k, n);
const join = async (p, code) => { await tap(p, '[data-k=net]'); await p.waitForSelector('#code'); await p.fill('#code', code); await tap(p, '[data-n=j]'); };
try {
  const [A, B] = await Promise.all([mk('Lolo'), mk('Nath')]); await tap(A, '[data-k=net]'); await tap(A, '[data-n=c]'); await A.waitForSelector('.roomcode'); const code = await A.textContent('.roomcode'); await A.screenshot({ path: `${out}/${what}-alone.png` });
  if (hide) {
    await join(B, code); await B.waitForSelector('.lobby, .err', { timeout: 60000 }); const err = await B.evaluate(() => document.querySelector('.err')?.textContent); console.log('    ', ip, err || 'entré dans le salon'); if (!err !== (what === 'lan')) throw Error('inattendu'); if (what === 'lan') await count(A, 2);
  } else if (what !== 'rejoin') {
    // silent: the system cut the socket and the page never hears about it; dropped: it hears about it
    await A.evaluate((s) => { const p = __game.online.net.p, w = p.links ? p.ws : p.socket._socket; if (s) w.onclose = null; w.close(); }, what === 'silent'); await A.waitForTimeout(500);
    await A.evaluate(() => window.__resume()); await join(B, code); await B.waitForSelector('.lobby, .err'); const err = await B.evaluate(() => document.querySelector('.err')?.textContent); if (err) throw Error('refusé : ' + err); await count(A, 2);
  } else {
    await join(B, code); await count(A, 2); const id = await B.evaluate(() => __game.online.net.id); await A.evaluate(() => { __game.online.net.room.pts[__game.online.net.room.players[1].id] = 25; });
    await B.evaluate(() => { const n = __game.online.net; (n.c.peerConnection || n.p.ws).close(); }); await A.evaluate(() => { for (const c of __game.online.net.conns.keys()) c.close(); }); await count(A, 1); await B.evaluate(() => { __game.online.net.seen -= 60; });
    await count(A, 2); await B.waitForFunction((i) => !__game.online.net.back && __game.online.net.id === i && /25 pts/.test(document.querySelector('.lobby').textContent), id);
    await A.evaluate(() => __game.online.leave()); await B.waitForSelector('.err');
  }
  console.log('ok', what);
} catch (e) { console.log('KO', what, e.message.split('\n')[0]); process.exitCode = 1; }
await b.close(); process.exit();

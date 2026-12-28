// Online championship with two browsers through the local link: node tools/cup.mjs <outdir>
import { chromium } from 'playwright'; import { createServer } from 'node:http'; import { readFileSync, existsSync, mkdirSync } from 'node:fs'; import { extname } from 'node:path';
import { CUPS, TRACKS } from '../src/sim/tracks.js';
const CUP = +(process.env.CUP || 1); // CUP=3: fourth cup
// Parts: cup (default) or single (stop the cup, single race, rematch).
const out = process.argv[2] || 'shots', part = process.argv[3] || 'cup', PORT = part === 'cup' ? 9140 : 9141, LIVE = process.env.LIVE; mkdirSync(out, { recursive: true }); const MT = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = createServer((q, s) => { const u = q.url.split('?')[0], f = 'dist' + (u === '/' ? '/index.html' : u); if (!existsSync(f)) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', MT[extname(f)] || 'application/octet-stream'); s.end(readFileSync(f)); }).listen(0);
if (!LIVE) { const { PeerServer } = await import('peer'); PeerServer({ host: '127.0.0.1', port: PORT, path: '/' }); }
const b = await chromium.launch({ proxy: LIVE && process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-features=WebRtcHideLocalIpsWithMdns'] }), errs = [], check = (ok, m) => { console.log(ok ? 'ok  ' : 'KO  ', m); if (!ok) errs.push(m); };
const mk = async (name) => { const p = await (await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, locale: 'fr-FR' })).newPage(); p.setDefaultTimeout(45000); p.on('pageerror', (e) => errs.push(name + ' ' + e.stack)); await p.addInitScript(([n, live, pp]) => { localStorage.setItem('tramontane1', JSON.stringify({ name: n, opt: { quality: 'low', replay: false, music: 0 } })); if (!live) { window.__relay = ''; window.__peerOpts = { host: '127.0.0.1', port: pp, path: '/', secure: false, config: { iceServers: [] } }; } }, [name, !!LIVE, PORT]); await p.goto(LIVE || `http://localhost:${srv.address().port}/`); await tap(p, '[data-k=net]'); return p; };
const tap = async (p, s) => { await p.waitForSelector(s + ':not([disabled])'); await p.evaluate((q) => document.querySelector(q).click(), s); }, shot = (p, n) => p.screenshot({ path: `${out}/${n}.png` });
const [A, B] = await Promise.all([mk('Lolo'), mk('Nath')]); await tap(A, '[data-n=c]'); const code = await (await A.waitForSelector('.roomcode')).textContent(); await B.fill('#code', code); await tap(B, '[data-n=j]'); await A.waitForFunction(() => document.querySelectorAll('.lobby li').length === 2);
await shot(A, 'lobby-one'); await tap(A, '[data-md=cup]'); await tap(A, '[data-cup]'); await tap(A, `[data-c="${CUP}"]`); await B.waitForFunction((n) => document.querySelector('.lobby')?.textContent.includes(n), ['Brise', 'Rafale', 'Tempête', 'Ouragan'][CUP]); await shot(A, 'lobby-cup'); check(await A.evaluate(() => [...document.querySelectorAll('.lobby>*')].every((e) => e.scrollHeight <= e.clientHeight + 1 && [...e.querySelectorAll('button')].every((q) => q.getBoundingClientRect().right <= e.getBoundingClientRect().right))), 'salon sans défilement');
const race = async (track, first) => { // `first`: 0 host wins, 1 guest wins
  await Promise.all([A, B].map((p) => p.waitForFunction((k) => __game.mode === 'race' && __game.race.t > 0.3 && __game.race.track.def.id === k, track)));
  await Promise.all([A, B].map((p, i) => p.evaluate((k) => { const r = __game.race, P = r.player; P.lap = r.laps - 1; P.s = r.track.length - 200 - k * 90; P.x = 0; P.h = 0; P.state = 'run'; P.v = 120; }, i === first ? 0 : 1))); await Promise.all([A, B].map((p) => p.waitForFunction(() => __game.mode === 'result')));
}, table = (p) => p.evaluate(() => JSON.stringify(__game.online.net.room.tour));
await tap(A, '[data-go]'); const ids = CUPS[CUP].tracks.map((i) => TRACKS[i].id);
if (part === 'cup') {
let want = [0, 0];
for (let k = 0; k < 4; k++) {
  await race(ids[k], k === 3 ? 0 : k % 2); if (!k) { await shot(A, 'result'); }
  await Promise.all([A, B].map((p) => tap(p, '[data-a=s]'))); await Promise.all([A, B].map((p) => p.waitForFunction((r) => __game.online.net.room.tour.round === r, k + 1))); const pl = await A.evaluate(() => __game.race.order.map((c) => c.id)); want = want.map((v, i) => v + [25, 20, 16, 13, 11, 9, 7, 6][pl.indexOf(i)]); const [x, y] = await Promise.all([A, B].map(table)); check(x === y, `manche ${k + 1} : même classement`); if (k === 1) { await shot(A, 'stand'); await shot(B, 'standB'); }
  if (k < 3) await tap(A, '[data-a=r]');
}
const T = JSON.parse(await table(A)), h = T.table.h, g = Object.entries(T.table).find(([i]) => i[0] === 'g')[1]; check(h === want[0] && g === want[1], `points des joueurs ${h} et ${g} (${want} attendus)`) ; check(T.done && Object.keys(T.table).length === 20, 'coupe terminée, 20 classés');
await A.waitForSelector('.podium'); await tap(B, '[data-a=r]'); await A.waitForSelector('.wish'); check(/Nath veut une revanche/.test(await A.textContent('.wish')), 'demande de revanche reçue'); await shot(A, 'podium'); await shot(B, 'podiumB'); check(await A.evaluate(() => { const r = document.querySelector('nav').getBoundingClientRect(), q = document.querySelector('h2').getBoundingClientRect(); return r.bottom <= innerHeight && q.top >= 0; }), 'podium entier à l’écran');
await tap(A, '[data-a=r]'); await Promise.all([A, B].map((p) => p.waitForFunction(() => __game.mode === 'race' && __game.race.t > 0))); check((await A.evaluate(() => __game.online.net.room.tour.round)) === 0, 'revanche : nouvelle coupe');
} else {
await race(ids[0], 0); await tap(A, '[data-a=l]'); await A.waitForSelector('.lobby'); await tap(B, '[data-a=l]'); await A.waitForSelector('[data-stop]:not([disabled])'); await shot(A, 'lobby-mid'); await tap(A, '[data-stop]'); await tap(A, '[data-md=one]'); await tap(A, '[data-bt="-1"]'); await tap(A, '[data-go]');
await race('azur', 1).catch(async (e) => { console.log(await A.evaluate(() => __game.race.track.def.id)); throw e; }); await tap(B, '[data-a=r]'); await A.waitForSelector('.wish'); await shot(A, 'rematch'); await tap(A, '[data-a=r]'); await Promise.all([A, B].map((p) => p.waitForFunction(() => __game.mode === 'race' && __game.race.t > 0))); check(true, 'revanche en course simple');
}
console.log(errs.length ? errs.join('\n') : 'championnat OK'); await b.close(); process.exit(errs.length ? 1 : 0);

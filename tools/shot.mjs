// node tools/shot.mjs <outdir> <track,...> <secs,...> [quality] [craft]
import { chromium } from 'playwright'; import { build } from 'esbuild'; import { createServer } from 'node:http'; import { mkdirSync } from 'node:fs';
const [out, tr, secs, q = 'mid', craft = 0] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const js = (await build({ entryPoints: ['dev/view.js'], bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const srv = createServer((r, s) => { s.setHeader('content-type', r.url === '/v.js' ? 'text/javascript' : 'text/html'); s.end(r.url === '/v.js' ? js : '<!doctype html><style>*{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas><script src=/v.js></script>'); }).listen(0);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
await Promise.all(tr.split(',').map(async (n) => {
  const p = await b.newPage({ viewport: { width: 1000, height: 460 } }); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && console.log(n, m.text().slice(0, 900))); p.on('pageerror', (e) => console.log(n, 'ERR', e.stack.slice(0, 700)));
  await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction('window.ready'); console.log(n, 'load ms', await p.evaluate(([n, q, c]) => boot(n, q, c), [+n, q, +craft]));
  let last = 0; for (const s of secs.split(',')) { const orbit = s.startsWith('o'); const x = await p.evaluate(([d, o]) => go(d, o), orbit ? [0.01, { a: +s.slice(1), d: 9, h: 2.4 }] : [+s - last, null]); if (!orbit) last = +s; await p.screenshot({ path: `${out}/t${n}_${s}.png`, timeout: 90000 }); console.log(n, s, x.map((v) => +v.toFixed(2)).join(' ')); }
  await p.close();
})); await b.close(); srv.close();

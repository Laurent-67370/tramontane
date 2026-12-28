import { build } from 'esbuild'; import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'; import { createHash } from 'node:crypto'; import { execSync } from 'node:child_process';
// Version: 1.<number of commits>, so every update gets a new one. Shared by the page and the APK.
const git = (c) => execSync('git ' + c).toString().trim(); if (git('rev-parse --is-shallow-repository') === 'true') throw Error('historique incomplet : version impossible à calculer (fetch-depth: 0)');
const version = '1.' + git('rev-list --count HEAD');
// Tunes are saved apart from the game, so an update does not download them again.
const tunes = readdirSync('assets/music').sort(), sum = createHash('sha256'); for (const f of tunes) sum.update(f).update(readFileSync('assets/music/' + f));
const music = { cache: 'musique-' + sum.digest('hex').slice(0, 10), names: tunes.filter((f) => f.endsWith('.ogg')).map((f) => f.slice(0, -4)) }; for (const n of music.names) if (!tunes.includes(n + '.m4a')) throw Error(`${n}.m4a manque : npm run m4a`);
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist/fonts', { recursive: true });
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, define: { __VERSION__: JSON.stringify(version), __MUSIC__: JSON.stringify(music) }, format: 'iife', target: 'chrome90', outfile: 'dist/game.js', legalComments: 'eof' });
cpSync('web', 'dist', { recursive: true }); writeFileSync('dist/index.html', readFileSync('index.html', 'utf8').replace(/"(game\.js|style\.css)"/g, `"$1?v=${version}"`)); writeFileSync('dist/version.txt', version); cpSync('src/style.css', 'dist/style.css'); cpSync('assets/music', 'dist/music', { recursive: true });
for (const w of [600, 800]) cpSync(`node_modules/@fontsource/saira-condensed/files/saira-condensed-latin-${w}-normal.woff2`, `dist/fonts/${w}.woff2`);
cpSync('node_modules/@fontsource/saira-condensed/LICENSE', 'dist/fonts/OFL.txt'); 
const files = ['./', `game.js?v=${version}`, `style.css?v=${version}`, 'fonts/600.woff2', 'fonts/800.woff2', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
writeFileSync('dist/sw.js', readFileSync('tools/sw.js', 'utf8').replace('__VERSION__', version).replace('__MUSIC__', music.cache).replace('__FILES__', JSON.stringify(files)));
console.log('dist/ prêt, version ' + version);

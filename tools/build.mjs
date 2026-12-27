import { build } from 'esbuild'; import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { execSync } from 'node:child_process';
// Version: 1.<number of commits>, so every update gets a new one. Shared by the page and the APK.
const git = (c) => execSync('git ' + c).toString().trim(); if (git('rev-parse --is-shallow-repository') === 'true') throw Error('historique incomplet : version impossible à calculer (fetch-depth: 0)');
const version = '1.' + git('rev-list --count HEAD');
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist/fonts', { recursive: true });
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, define: { __VERSION__: JSON.stringify(version) }, format: 'iife', target: 'chrome90', outfile: 'dist/game.js', legalComments: 'eof' });
cpSync('web', 'dist', { recursive: true }); writeFileSync('dist/index.html', readFileSync('index.html', 'utf8').replace(/"(game\.js|style\.css)"/g, `"$1?v=${version}"`)); writeFileSync('dist/version.txt', version); cpSync('src/style.css', 'dist/style.css'); cpSync('assets/music', 'dist/music', { recursive: true });
for (const w of [600, 800]) cpSync(`node_modules/@fontsource/saira-condensed/files/saira-condensed-latin-${w}-normal.woff2`, `dist/fonts/${w}.woff2`);
cpSync('node_modules/@fontsource/saira-condensed/LICENSE', 'dist/fonts/OFL.txt'); console.log('dist/ prêt, version ' + version);

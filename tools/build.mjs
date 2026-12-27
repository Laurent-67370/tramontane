import { build } from 'esbuild'; import { cpSync, mkdirSync, rmSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true }); mkdirSync('dist/fonts', { recursive: true });
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'chrome90', outfile: 'dist/game.js', legalComments: 'eof' });
cpSync('web', 'dist', { recursive: true }); cpSync('index.html', 'dist/index.html'); cpSync('src/style.css', 'dist/style.css'); cpSync('assets/music', 'dist/music', { recursive: true });
for (const w of [600, 800]) cpSync(`node_modules/@fontsource/saira-condensed/files/saira-condensed-latin-${w}-normal.woff2`, `dist/fonts/${w}.woff2`);
cpSync('node_modules/@fontsource/saira-condensed/LICENSE', 'dist/fonts/OFL.txt'); console.log('dist/ prêt');

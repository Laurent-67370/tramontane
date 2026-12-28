// Headless checks: circuit geometry, then the autopilot racing every circuit, both ways: node tools/sim.mjs [map.svg] [from] [to]
import { Track } from '../src/sim/track.js';
import { TRACKS } from '../src/sim/tracks.js';
import { Race, STEP } from '../src/sim/race.js';
import { writeFileSync } from 'node:fs';
let bad = 0, svg = '';
const [, , file, from = 0, to = TRACKS.length] = process.argv;
TRACKS.forEach((d, n) => {
  if (n < +from || n >= +to) return;
  const T = new Track(d); let kmax = 0, at = 0, close = 1e9, slope = 0, cAt;
  for (let i = 0; i < T.n; i++) {
    if (Math.abs(T.k[i]) > kmax) { kmax = Math.abs(T.k[i]); at = i / T.n; } slope = Math.max(slope, Math.abs(T.t[i * 3 + 1]));
    for (let j = i + 30; j < T.n; j += 3) { if (T.n - j + i < 30) continue; const dx = T.p[i * 3] - T.p[j * 3], dz = T.p[i * 3 + 2] - T.p[j * 3 + 2], D = Math.hypot(dx, dz); if (D < close && Math.abs(T.p[i * 3 + 1] - T.p[j * 3 + 1]) < 45) { close = D; cAt = [i / T.n, j / T.n].map((v) => v.toFixed(2)); } }
  }
  const hot = T.features.filter((f) => ['gap', 'roll', 'open', 'pad'].includes(f.type)).map((f) => { let k = 0; for (let j = -10; j < (f.len || 40) / 4 + 20; j++) k = Math.max(k, Math.abs(T.k[(Math.round(f.at * T.n) + j + T.n) % T.n])); return f.type + f.at.toFixed(2) + ':R' + Math.round(1 / k); });
  const res = [];
  for (const level of [0, 2]) {
    const r = new Race(T, { mode: 'demo', level, seed: 3, craft: n % 4 }); let ev = {}, min = 1e9;
    while (!r.over && r.t < 300) { r.tick(STEP, null); if (r.t > 5) min = Math.min(min, r.player.v); for (const c of r.crafts) { for (const e of c.events) if (c === r.player || ['fall', 'explode'].includes(e.type)) ev[(c === r.player ? '' : 'ai-') + e.type] = (ev[(c === r.player ? '' : 'ai-') + e.type] || 0) + 1; c.events.length = 0; } }
    const P = r.player; if (!P.done) bad++;
    res.push(`${P.done ? 'P' + P.place + ' ' + P.total.toFixed(1) + 's' : 'DNF ' + P.state} min${min.toFixed(0)} sh${P.shield.toFixed(0)} wall${ev.wall || 0} fall${ev.fall || 0} aiF${ev['ai-fall'] || 0} aiX${ev['ai-explode'] || 0} boost${ev.boost || 0}`);
  }
  if (1 / kmax < 60 || close < 90) bad++;
  console.log(`${d.id.padEnd(9)} L${T.length.toFixed(0)} Rmin${(1 / kmax).toFixed(0)}@${at.toFixed(2)} pente${slope.toFixed(2)} proche${close.toFixed(0)}@${cAt} | ${hot.join(' ')}\n    ${res.join('\n    ')}`);
  let p = ''; for (let i = 0; i < T.n; i += 3) p += `${T.p[i * 3] / 10},${T.p[i * 3 + 2] / 10} `;
  svg += `<g transform="translate(${(n % 4) * 300 + 150},${Math.floor(n / 4) * 330 + 180})"><polygon points="${p}" fill="none" stroke="#0af" stroke-width="4"/></g>`;
});
if (file) writeFileSync(file, `<svg xmlns="http://www.w3.org/2000/svg" width="1300" height="1050">${svg}</svg>`);
console.log(bad ? `${bad} problème(s)` : 'OK'); process.exit(bad ? 1 : 0);

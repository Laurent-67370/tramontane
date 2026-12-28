import { TRACKS } from '../sim/tracks.js'; import { CRAFTS } from '../sim/craft.js'; import { cleanName } from '../net/net.js';
// A run in a link. Recorded ten times a second as [progress, x, height, heading]; the link keeps one
// sample in three, as small differences, compressed. The heading is worked out again from the path.
const K = 3, Q = [4, 5, 4], ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-.';
const pipe = async (u8, S, max = 1e5) => { const r = new Blob([u8]).stream().pipeThrough(S).getReader(), out = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max) { r.cancel(); throw Error('too big'); } out.push(...value); } return Uint8Array.from(out); };
const text = (u8) => { let s = '', b = 0, n = 0; for (const v of u8) { b = (b << 8) | v; n += 8; while (n >= 6) { n -= 6; s += ABC[(b >> n) & 63]; } b &= (1 << n) - 1; } return n ? s + ABC[(b << (6 - n)) & 63] : s; };
const bytes = (s) => { const o = []; let b = 0, n = 0; for (const c of s) { const v = ABC.indexOf(c); if (v < 0) throw Error('bad link'); b = (b << 6) | v; n += 6; if (n >= 8) { n -= 8; o.push((b >> n) & 255); b &= (1 << n) - 1; } } return Uint8Array.from(o); };
export async function pack(d) {
  const n = d.length / 4, out = [], put = (v) => { let z = v < 0 ? -2 * v - 1 : 2 * v; while (z > 127) { out.push((z & 127) | 128); z = Math.floor(z / 128); } out.push(z); }; put(n);
  for (let c = 0; c < 3; c++) { let a = 0, step = 0; for (let i = 0; i < n; i += K) { const v = Math.round(d[i * 4 + c] * Q[c]), s = v - a; put(c ? s : s - step); a = v; step = s; } }
  const raw = Uint8Array.from(out); return typeof CompressionStream === 'function' ? 'z' + text(await pipe(raw, new CompressionStream('deflate'))) : 'r' + text(raw);
}
export async function unpack(s) {
  if (s.length > 14000) throw Error('too big'); let u = bytes(s.slice(1)), at = 0; if (s[0] === 'z') u = await pipe(u, new DecompressionStream('deflate'), 40000);
  const get = () => { let z = 0, m = 1; for (;;) { const b = u[at++]; if (b === undefined || m > 1e12) throw Error('cut link'); z += (b & 127) * m; m *= 128; if (b < 128) break; } return z % 2 ? -(z + 1) / 2 : z / 2; }, n = get(); if (!(n > 100 && n < 6100)) throw Error('length');
  const m = Math.ceil(n / K), C = [0, 1, 2].map((c) => { let a = 0, step = 0; return Array.from({ length: m }, () => { const v = get(); step = c ? v : step + v; a += step; return a / Q[c]; }); }), d = [];
  const cubic = (l, i, f) => { const b = l[i], c = l[i + 1] ?? 2 * b - l[i - 1], a = l[i - 1] ?? 2 * b - c, e = l[i + 2] ?? 2 * c - b; return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - e + f * (3 * (b - c) + e - a))); };
  for (let j = 0; j < n; j++) { const i = Math.floor(j / K), f = (j % K) / K, h = C[2]; d.push(+cubic(C[0], i, f).toFixed(1), +cubic(C[1], i, f).toFixed(2), +Math.max(-60, h[i] + ((h[i + 1] ?? h[i]) - h[i]) * f).toFixed(1), 0); }
  for (let j = 0; j < n; j++) { const a = Math.max(0, j - 1) * 4, b = Math.min(n - 1, j + 1) * 4, ds = d[b] - d[a]; d[j * 4 + 3] = ds > 0.5 ? +Math.max(-0.85, Math.min(0.85, Math.atan((d[b + 1] - d[a + 1]) / ds))).toFixed(2) : 0; }
  return d;
}
// g: {total, craft, d}; day: number of a daily challenge, or 0
export const ghostLink = async (id, g, name, day = 0) => `fantome=${id}&c=${g.craft}&t=${Math.round(g.total * 1000)}${day ? `&j=${day}` : ''}${name ? `&n=${encodeURIComponent(name)}` : ''}&d=${await pack(g.d)}&z=1`;
export async function readGhost(s) {
  const q = new URLSearchParams(s), track = TRACKS.findIndex((x) => x.id === q.get('fantome')), craft = +q.get('c'), total = +q.get('t') / 1000, day = +(q.get('j') || 0); if (track < 0 || !CRAFTS[craft] || !Number.isInteger(craft) || !(total > 20 && total < 600) || !Number.isInteger(day)) throw Error('bad link');
  const d = await unpack(q.get('d') || ''); const long = d.length / 40; if (long > total + 3 || long < Math.min(total, 100) - 3) throw Error('time'); // before 1.20 runs were kept for 100 s only
  for (let i = 0; i < d.length; i += 4) if (!(d[i] > -200 && d[i] < 4e4 && Math.abs(d[i + 1]) < 80 && d[i + 2] < 90)) throw Error('path');
  return { track, day, foe: { name: cleanName(q.get('n')), total, craft, d } };
}

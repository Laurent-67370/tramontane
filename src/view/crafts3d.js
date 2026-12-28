import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, normalMap, canvas, tex } from './tex.js';

// "Aérolames": antigravity hulls born from racing sailboats. Forward is -Z.
// Vertex colour is a paint mask (r main, g accent, b carbon); `mr` carries
// metalness, roughness and glow, so a whole craft is a single draw call.
const PAINT = [1, 0, 0], ACC = [0, 1, 0], CARB = [0, 0, 1];
const finish = (g, mask, mr) => {
  if (!g.index) g = mergeIndex(g); g.computeVertexNormals();
  const n = g.attributes.position.count, c = new Float32Array(n * 3), m = new Float32Array(n * 3), P = g.attributes.position;
  for (let i = 0; i < n; i++) { const p = typeof mask === 'function' ? mask(P.getX(i), P.getY(i), P.getZ(i)) : mask; c.set(p, i * 3); m.set(p === CARB ? [0.25, 0.42, 0] : mr || [0.5, 0.24, 0], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('mr', new THREE.BufferAttribute(m, 3)); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return g;
};
const mergeIndex = (g) => { g.setIndex([...Array(g.attributes.position.count).keys()]); return g; };
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
// sections: [z, halfWidth, halfHeight, y, superellipse exponent]
function loft(secs, x = 0, seg = 26, sub = 7) {
  const rings = [], n = secs.length;
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < sub + (i === n - 2 ? 1 : 0); k++) { const t = k / sub, g = (j) => secs[Math.max(0, Math.min(n - 1, j))]; rings.push([0, 1, 2, 3, 4].map((q) => { const v = cr(g(i - 1)[q], g(i)[q], g(i + 1)[q], g(i + 2)[q], t); return q === 1 || q === 2 ? Math.max(0.004, v) : v; })); }
  const pos = [], uv = [], idx = [];
  rings.forEach(([z, w, h, y, e], i) => { for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), p = 2 / e; pos.push(x + Math.sign(c) * Math.abs(c) ** p * w, y + Math.sign(s) * Math.abs(s) ** p * h * (s < 0 ? 0.72 : 1), z); uv.push(j / seg * 2, z * 0.22); if (i && j < seg) { const A = (i - 1) * (seg + 1) + j, B = A + seg + 1; idx.push(A, A + 1, B, B, A + 1, B + 1); } } });
  const cap = (r, f) => { const [z, , , y] = rings[r], c = pos.length / 3; pos.push(x, y, z); uv.push(0, 0); for (let j = 0; j < seg; j++) { const A = r * (seg + 1) + j; f ? idx.push(c, A + 1, A) : idx.push(c, A, A + 1); } };
  cap(0, true); cap(rings.length - 1, false);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
// Aerofoil between a list of stations [x, y, zLead, chord, thickness]
function wing(st, up = false) {
  const prof = [[0, 0], [0.04, 0.42], [0.16, 0.86], [0.36, 1], [0.65, 0.66], [1, 0.05], [1, -0.05], [0.65, -0.3], [0.36, -0.45], [0.16, -0.4], [0.04, -0.25]], m = prof.length, pos = [], uv = [], idx = [], rows = [];
  for (let i = 0; i < st.length - 1; i++) for (let k = 0; k < 6 + (i === st.length - 2 ? 1 : 0); k++) { const g = (j) => st[Math.max(0, Math.min(st.length - 1, j))]; rows.push([0, 1, 2, 3, 4].map((q) => cr(g(i - 1)[q], g(i)[q], g(i + 1)[q], g(i + 2)[q], k / 6))); }
  rows.forEach(([x, y, z, c, t], i) => { prof.concat([prof[0]]).forEach(([u, v], j) => { up ? pos.push(x + v * t, y, z + u * c) : pos.push(x, y + v * t, z + u * c); uv.push(x * 0.3 + y * 0.3, (z + u * c) * 0.22); if (i && j < m) { const A = (i - 1) * (m + 1) + j, B = A + m + 1; idx.push(A, B, A + 1, A + 1, B, B + 1); } }); });
  for (const [r, f] of [[0, 0], [rows.length - 1, 1]]) for (let j = 1; j < m - 1; j++) { const A = r * (m + 1); f ? idx.push(A, A + j + 1, A + j) : idx.push(A, A + j, A + j + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
const mirror = (g) => { const m = g.clone(); m.scale(-1, 1, 1); const i = m.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } m.computeVertexNormals(); return m; };
function engine(x, y, z, r, len) { // nacelle lip, dark throat, glowing core
  const pts = [[r * 0.8, 0], [r, len * 0.25], [r * 1.02, len * 0.7], [r * 0.9, len], [r * 0.78, len], [r * 0.72, len * 0.6], [0.01, len * 0.55]].map((p) => new THREE.Vector2(...p));
  const s = new THREE.LatheGeometry(pts, 22); s.rotateX(Math.PI / 2); s.translate(x, y, z);
  const c = new THREE.CircleGeometry(r * 0.72, 20); c.translate(x, y, z + len * 0.64);
  const fins = []; for (let i = 0; i < 6; i++) { const b = new THREE.BoxGeometry(r * 0.09, r * 1.4, len * 0.12); b.rotateZ(i * Math.PI / 6); b.translate(x, y, z + len * 0.76); fins.push(finish(b, CARB)); }
  return [finish(s, CARB, 0), finish(c, [1, 1, 1], [0, 0.5, 1]), ...fins];
}
const box = (w, h, l, x, y, z, rx = 0) => { const b = new THREE.BoxGeometry(w, h, l); b.rotateX(rx); b.translate(x, y, z); return b; };
const GLASS = [0.05, 0.05, 0.9], gm = [0.9, 0.06, 0], LAMP = [0, 0.4, 2];

const DESIGNS = {
  // Trimaran: needle hull, two floats on arched beams, one tall sail fin
  mistral() {
    const p = [], hull = (x, y, z) => (Math.abs(x) < 0.1 && y > 0.1 && z < 1 ? ACC : y < -0.12 ? CARB : z > 1.5 && z < 1.85 ? ACC : PAINT);
    p.push(finish(loft([[-4.2, 0.03, 0.03, -0.05, 2], [-3.2, 0.24, 0.17, 0, 2.2], [-1.6, 0.5, 0.36, 0.08, 2.5], [0.2, 0.62, 0.5, 0.14, 2.7], [1.8, 0.56, 0.48, 0.16, 2.6], [2.7, 0.4, 0.38, 0.18, 2.2]]), hull));
    p.push(finish(loft([[-1.7, 0.05, 0.03, 0.42, 2], [-0.9, 0.27, 0.22, 0.5, 2.1], [0.1, 0.33, 0.3, 0.55, 2.2], [1.3, 0.1, 0.12, 0.62, 2]]), GLASS, gm));
    const fl = finish(loft([[-2.5, 0.03, 0.03, -0.24, 2], [-1.6, 0.17, 0.13, -0.2, 2.3], [0.6, 0.23, 0.2, -0.16, 2.6], [2.2, 0.16, 0.18, -0.12, 2.2], [2.8, 0.05, 0.1, -0.08, 2]], 1.95), (x, y, z) => (z > 0.9 && z < 1.3 ? ACC : y < -0.24 ? CARB : PAINT));
    const b1 = finish(wing([[0.3, 0.2, -0.9, 1, 0.07], [1.1, 0.34, -0.7, 0.75, 0.06], [1.95, -0.08, -0.4, 0.8, 0.05]]), ACC), b2 = finish(wing([[0.3, 0.24, 1.0, 1.1, 0.08], [1.15, 0.42, 1.1, 0.8, 0.06], [1.95, -0.02, 1.2, 0.9, 0.05]]), CARB);
    for (const g of [fl, b1, b2]) p.push(g, mirror(g));
    p.push(finish(wing([[0, 0.5, 0.7, 1.9, 0.07], [0, 1.1, 1.35, 1.3, 0.05], [0, 1.75, 2.1, 0.8, 0.03]], true), (x, y) => (y > 1.25 ? ACC : PAINT)));
    p.push(...engine(0, 0.18, 2.35, 0.4, 0.85)); return { p, jets: [[0, 0.18, 3.1, 0.34]], tips: [[2, -0.05, 2.6], [-2, -0.05, 2.6]] };
  },
  // Manta: one broad blended wing, twin canted fins
  sirocco() {
    const p = [];
    p.push(finish(loft([[-3.4, 0.12, 0.05, -0.1, 2], [-2.5, 0.6, 0.2, -0.05, 2.1], [-0.8, 0.95, 0.42, 0.08, 2.2], [1, 1.05, 0.46, 0.13, 2.4], [2.5, 0.85, 0.32, 0.14, 2.6]]), (x, y, z) => (y < -0.14 ? CARB : Math.abs(Math.abs(x) - 0.42) < 0.09 ? ACC : PAINT)));
    const w = finish(wing([[0.5, 0.02, -2.2, 4.3, 0.17], [1.35, 0.06, -0.9, 3.0, 0.12], [2.1, 0.02, 0.5, 1.8, 0.07], [2.65, -0.12, 1.7, 0.8, 0.03]]), (x, y, z) => (z < -0.95 + x * 1.35 - 0.6 ? ACC : x > 2.05 ? ACC : PAINT));
    const f = finish(wing([[1.05, 0.25, 1.3, 1.5, 0.05], [1.3, 0.75, 1.8, 1.05, 0.04], [1.6, 1.2, 2.35, 0.6, 0.02]], true), (x, y) => (y > 0.85 ? ACC : CARB));
    const it = finish(box(0.42, 0.2, 0.9, 1.0, 0.3, -0.35, 0.12), CARB); for (const g of [w, f, it]) p.push(g, mirror(g));
    p.push(finish(loft([[-2, 0.05, 0.03, 0.2, 2], [-1.2, 0.32, 0.2, 0.36, 2.1], [-0.1, 0.36, 0.26, 0.47, 2.2], [1.6, 0.12, 0.08, 0.52, 2]]), GLASS, gm));
    for (let i = 0; i < 5; i++) p.push(finish(box(0.8, 0.03, 0.1, 0, 0.545 - i * 0.012, 1.35 + i * 0.2), CARB));
    p.push(...engine(0.48, 0.15, 2.2, 0.33, 0.75), ...engine(-0.48, 0.15, 2.2, 0.33, 0.75)); return { p, jets: [[0.48, 0.15, 2.85, 0.28], [-0.48, 0.15, 2.85, 0.28]], tips: [[2.6, -0.1, 2.4], [-2.6, -0.1, 2.4]] };
  },
  // Swift: stubby body, forward-swept wings, a ring tail
  zephyr() {
    const p = [];
    p.push(finish(loft([[-2.8, 0.05, 0.05, 0, 2], [-2.1, 0.34, 0.25, 0.03, 2.1], [-0.7, 0.6, 0.45, 0.1, 2.2], [0.7, 0.58, 0.5, 0.18, 2.2], [1.7, 0.4, 0.4, 0.24, 2.1]]), (x, y, z) => (y < -0.12 ? CARB : z < -1.75 ? ACC : Math.abs(z - 0.95) < 0.17 ? ACC : PAINT)));
    p.push(finish(loft([[-1.75, 0.06, 0.04, 0.25, 2], [-1.0, 0.34, 0.24, 0.42, 2.1], [-0.1, 0.36, 0.28, 0.53, 2.1], [0.9, 0.1, 0.08, 0.64, 2]]), GLASS, gm));
    const w = finish(wing([[0.4, 0.08, 0.2, 1.7, 0.12], [1.2, 0.1, -0.4, 1.25, 0.08], [2.15, 0.26, -1.25, 0.8, 0.03]]), (x) => (x > 1.65 ? ACC : PAINT)), pl = finish(wing([[2.12, -0.2, -1.3, 1.1, 0.03], [2.15, 0.26, -1.4, 1.2, 0.04], [2.2, 0.62, -0.9, 0.7, 0.02]], true), CARB);
    const st = finish(wing([[0.35, 0.3, 0.9, 1, 0.06], [0.95, 0.45, 1.35, 0.8, 0.05]]), CARB); for (const g of [w, pl, st]) p.push(g, mirror(g));
    const rg = new THREE.LatheGeometry([[0.92, 0], [1.02, 0.1], [1.05, 0.5], [0.98, 0.8], [0.93, 0.78], [0.9, 0.4], [0.92, 0]].map((q) => new THREE.Vector2(...q)), 40); rg.rotateX(Math.PI / 2); rg.scale(1.12, 0.92, 1); rg.translate(0, 0.42, 1.35); p.push(finish(rg, (x, y) => (y > 1.0 ? ACC : PAINT)));
    p.push(...engine(0, 0.26, 1.45, 0.42, 0.75)); return { p, jets: [[0, 0.26, 2.1, 0.36]], tips: [[2.15, 0.26, -0.3], [-2.15, 0.26, -0.3]] };
  },
  // Catamaran: two heavy bows, cockpit slung between them, big rear foil
  boree() {
    const p = [];
    const h = finish(loft([[-4, 0.04, 0.12, -0.05, 2], [-2.9, 0.25, 0.3, 0, 2.6], [-0.6, 0.46, 0.46, 0.06, 3.2], [1.7, 0.5, 0.5, 0.1, 3.4], [2.6, 0.4, 0.42, 0.12, 3]], 1.32), (x, y, z) => (y < -0.16 ? CARB : z > -2.3 && z < -1.9 ? ACC : z > -1.8 && z < -1.7 ? ACC : PAINT));
    const f = finish(wing([[1.45, 0.45, 1.2, 1.4, 0.06], [1.6, 0.95, 1.8, 1, 0.05], [1.72, 1.35, 2.2, 0.8, 0.04]], true), PAINT), v = finish(box(0.5, 0.05, 0.12, 1.32, 0.52, 0.5), CARB), v2 = finish(box(0.5, 0.05, 0.12, 1.32, 0.53, 0.8), CARB), sk = finish(wing([[1.7, 0, -0.9, 2.6, 0.08], [2.2, -0.14, 0.3, 1.4, 0.04]]), ACC);
    for (const g of [h, f, v, v2, sk]) p.push(g, mirror(g));
    p.push(finish(loft([[-1.9, 0.12, 0.06, -0.02, 2.4], [-1.1, 0.7, 0.24, 0.03, 2.8], [0.6, 0.95, 0.34, 0.1, 3], [2.1, 0.8, 0.26, 0.12, 3]]), (x, y) => (Math.abs(x) < 0.12 ? ACC : y < -0.06 ? CARB : PAINT)));
    p.push(finish(loft([[-1.3, 0.06, 0.04, 0.2, 2], [-0.6, 0.36, 0.22, 0.34, 2.2], [0.3, 0.4, 0.28, 0.43, 2.3], [1.5, 0.16, 0.1, 0.44, 2]]), GLASS, gm));
    p.push(finish(wing([[-1.72, 1.35, 2.25, 0.7, 0.05], [0, 1.45, 2.1, 0.85, 0.07], [1.72, 1.35, 2.25, 0.7, 0.05]]), (x) => (Math.abs(x) > 0.75 ? ACC : PAINT)));
    p.push(...engine(1.32, 0.13, 2.3, 0.36, 0.75), ...engine(-1.32, 0.13, 2.3, 0.36, 0.75)); return { p, jets: [[1.32, 0.13, 2.95, 0.3], [-1.32, 0.13, 2.95, 0.3]], tips: [[1.75, 1.3, 2.9], [-1.75, 1.3, 2.9]] };
  },
  // Foiler: one slim flat hull held up by two great curved foils, a split wingsail on the back
  alize() {
    const p = [], hull = (x, y, z) => (z < -3.3 ? ACC : y < -0.1 ? CARB : z > -2.95 && z < -2.65 ? ACC : PAINT);
    p.push(finish(loft([[-4.3, 0.05, 0.02, 0.02, 2], [-3.5, 0.3, 0.13, 0.04, 2.4], [-1.8, 0.6, 0.28, 0.1, 2.9], [0.2, 0.78, 0.36, 0.15, 3.3], [1.9, 0.74, 0.34, 0.18, 3.4], [2.6, 0.6, 0.28, 0.2, 3]]), hull));
    p.push(finish(loft([[-1.9, 0.05, 0.03, 0.3, 2], [-1.0, 0.3, 0.2, 0.4, 2.1], [0.0, 0.34, 0.28, 0.46, 2.2], [1.1, 0.1, 0.1, 0.52, 2]]), GLASS, gm));
    const foil = finish(wing([[0.6, 0.18, -0.7, 1.15, 0.09], [1.35, 0.52, -0.55, 0.95, 0.07], [2.05, 0.3, -0.25, 0.8, 0.05], [2.4, -0.32, 0.15, 0.62, 0.03]]), (x) => (x > 1.75 ? ACC : PAINT)), tip = finish(wing([[1.75, -0.36, 0.05, 0.75, 0.04], [2.4, -0.34, 0.15, 0.7, 0.05], [2.85, -0.2, 0.45, 0.4, 0.02]]), CARB);
    const sail = finish(wing([[0.3, 0.42, 0.9, 1.5, 0.06], [0.42, 1.05, 1.35, 1.15, 0.05], [0.36, 1.65, 1.95, 0.75, 0.03]], true), (x, y) => (y > 1.2 ? ACC : PAINT)), rud = finish(wing([[0.6, 0.2, 1.7, 0.9, 0.05], [1.25, 0.12, 2.05, 0.6, 0.03]]), CARB);
    for (const g of [foil, tip, sail, rud]) p.push(g, mirror(g)); p.push(finish(wing([[-0.37, 1.62, 1.95, 0.72, 0.04], [0, 1.7, 1.9, 0.78, 0.05], [0.37, 1.62, 1.95, 0.72, 0.04]]), ACC));
    p.push(...engine(0.3, 0.2, 2.25, 0.27, 0.7), ...engine(-0.3, 0.2, 2.25, 0.27, 0.7)); return { p, jets: [[0.3, 0.2, 2.85, 0.23], [-0.3, 0.2, 2.85, 0.23]], tips: [[2.7, -0.2, 0.8], [-2.7, -0.2, 0.8]] };
  },
};
const cache = {};
export function craftGeo(id) {
  if (cache[id]) return cache[id]; const d = DESIGNS[id]();
  for (const q of [-0.35, 0.35]) d.p.push(finish(box(0.16, 0.05, 0.05, q, 0.42, id === 'boree' ? 2.1 : 1.85), [1, 0, 0], LAMP));
  const g = mergeGeometries(d.p.map((q) => { for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color', 'mr'].includes(k)) q.deleteAttribute(k); return q; }));
  g.computeBoundingSphere(); return (cache[id] = { geo: g, jets: d.jets, tips: d.tips });
}
let panel;
function panelTex() {
  if (panel) return panel; const n = 512, h = fbm(n, 16, 3, 71);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const row = (y / 128) | 0, cut = (x + row * 90) % 256; h[y * n + x] = h[y * n + x] * 0.05 + (y % 128 < 2 || cut < 2 ? 0 : 0.6); if ((y % 128 - 10) ** 2 + ((cut % 32) - 12) ** 2 < 4) h[y * n + x] -= 0.25; }
  return (panel = normalMap(h, n, 0.9));
}
export const LIVERIES = [['#e9eef2', '#ff5a1f'], ['#c8102e', '#f4e9d8'], ['#f5b700', '#1b1f27'], ['#123c69', '#ffd23f'], ['#1d7a5f', '#f0f0ea'], ['#6b2fb3', '#5ff0d0'], ['#101319', '#ff2f6d'], ['#ff7a00', '#0f2a43'], ['#8fd3ff', '#0c2340'], ['#d6d8dc', '#1f6fff'], ['#5b1020', '#f2c078'], ['#b7ff3c', '#1a1d22'], ['#f4a6c1', '#5a1846'], ['#2b2f38', '#2fe6ff'], ['#f3efe4', '#0b6e4f'], ['#0077a8', '#ff8f6b'], ['#7a4a2b', '#ffe3b0'], ['#e23e94', '#fdf6f0'], ['#3d4f2a', '#f6d33c'], ['#2743d2', '#ffffff']];
export const PLAYER_LIVERY = { mistral: ['#edf1f4', '#ff5420'], sirocco: ['#b3261e', '#f3c46b'], zephyr: ['#19b5a5', '#fff3d6'], boree: ['#1c2f57', '#c9e6ff'], alize: ['#f7d154', '#0e6f78'] };
export function repaint(m, [main, sec, metal = 0, shift = 0]) { const { U } = m.userData; U.uMain.value.set(main); U.uSec.value.set(sec); U.uFin.value.set(metal, shift); }
export function makeCraft(id, paint) {
  const { geo, jets, tips } = craftGeo(id);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, normalMap: panelTex(), normalScale: new THREE.Vector2(0.55, 0.55), envMapIntensity: 1.15 });
  const U = { uMain: { value: new THREE.Color() }, uSec: { value: new THREE.Color() }, uFin: { value: new THREE.Vector2() }, uGlow: { value: 1 }, uHurt: { value: 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 mr; varying vec3 vMr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMr=mr;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMr; uniform vec3 uMain,uSec; uniform vec2 uFin; uniform float uGlow,uHurt;')
      .replace('#include <color_fragment>', 'vec3 mk=vColor.rgb; float fr=uFin.y>0.?smoothstep(.12,.72,1.-abs(dot(normalize(vNormal),normalize(vViewPosition))))*uFin.y:0.; diffuseColor.rgb=mix(uMain,uSec,fr)*mk.r+uSec*mk.g+vec3(.028,.031,.038)*mk.b; if(mk.b>.8&&mk.r>.8) diffuseColor.rgb=vec3(0.);')
      .replace('#include <roughnessmap_fragment>', 'float fin=uFin.x*step(mk.b,.5)*step(vMr.z,.5); float roughnessFactor=mix(vMr.y,.2,fin);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(vMr.x*.8,.95,fin);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=step(.5,vMr.z)*(vMr.z>1.5?vec3(2.4,.12,.08):mix(vec3(.4,1.6,2.6),vec3(3.6,1.5,.4),clamp(uGlow-1.,0.,1.))*uGlow); totalEmissiveRadiance+=uHurt*vec3(1.2,.1,.05);');
  };
  const mesh = new THREE.Mesh(geo, m); mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData = { U, jets, tips }; repaint(mesh, paint); return mesh;
}
export const blobTex = () => tex(canvas(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 3, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,.85)'); q.addColorStop(0.55, 'rgba(0,0,0,.5)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }), { clamp: true });

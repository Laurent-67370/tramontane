import * as THREE from 'three';
import { canvas, tex, fbm, normalMap } from './tex.js';
import { rng } from '../sim/race.js';

// Nautical code: red lights to port, green to starboard.
export const PORT = new THREE.Color('#ff3b3f'), STAR = new THREE.Color('#1fe5a0');

function roadTextures(base, wet) {
  const S = 1024, r = rng(11), n = fbm(512, 8, 6, 21), big = fbm(512, 3, 4, 22);
  const col = canvas(S, S, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${r() * 0.05})`; g.fillRect(x * S / 6, y * S / 4, S / 6, S / 4); }
    const im = g.getImageData(0, 0, S, S), d = im.data;
    for (let i = 0; i < S * S; i++) { const x = i % S, y = (i / S) | 0, k = (y >> 1) * 512 + (x >> 1), v = 0.8 + n[k] * 0.28 + big[k] * 0.14 + (r() - 0.5) * 0.09; d[i * 4] *= v; d[i * 4 + 1] *= v; d[i * 4 + 2] *= v; }
    g.putImageData(im, 0, 0);
    for (let i = 0; i < 90; i++) { const x = S * (0.5 + (r() + r() - 1) * 0.42), y = r() * S, l = 80 + r() * 400; const q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, 'rgba(12,13,16,0)'); q.addColorStop(0.5, `rgba(12,13,16,${0.05 + r() * 0.12})`); q.addColorStop(1, 'rgba(12,13,16,0)'); g.fillStyle = q; g.fillRect(x, y, 5 + r() * 16, l); }
    g.strokeStyle = 'rgba(8,9,12,.55)'; g.lineWidth = 3; for (let y = 0; y < 4; y++) { g.beginPath(); g.moveTo(0, y * S / 4 + 2); g.lineTo(S, y * S / 4 + 2); g.stroke(); }
    for (const x of [S / 6, S * 5 / 6]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, S); g.stroke(); }
    // markings: solid edge lines, wind streaks instead of a centre line
    g.fillStyle = 'rgba(236,240,244,.82)'; g.fillRect(S * 0.045, 0, 9, S); g.fillRect(S * 0.955 - 9, 0, 9, S);
    for (const [x, y, l] of [[0.335, 0.05, 0.42], [0.35, 0.18, 0.2], [0.665, 0.55, 0.42], [0.65, 0.68, 0.2]]) { g.beginPath(); g.moveTo(x * S - 5, y * S); g.lineTo(x * S + 5, y * S); g.lineTo(x * S + 1, (y + l) * S); g.lineTo(x * S - 1, (y + l) * S); g.fill(); }
  });
  const h = new Float32Array(512 * 512);
  for (let i = 0; i < h.length; i++) { const y = (i / 512) | 0; h[i] = n[i] * 0.5 + r() * 0.12 - ((y % 128) < 2 ? 0.5 : 0); }
  const rough = canvas(512, 512, (g) => { const im = g.createImageData(512, 512); for (let i = 0; i < 512 * 512; i++) { const p = Math.max(0, Math.min(1, (big[i] - 0.42) * 6)); const v = wet ? (0.06 + (1 - p) * 0.4 + n[i] * 0.12) : 0.5 + n[i] * 0.4 - p * 0.16; im.data.set([0, v * 255, 0, 255], i * 4); } g.putImageData(im, 0, 0); });
  return { map: tex(col), roughnessMap: tex(rough, { linear: true }), normalMap: normalMap(h, 512, wet ? 0.8 : 1.6) };
}

export function strip(T, s0, len, x0, x1, off, vScale = 1 / 10) {
  const n = Math.max(2, Math.ceil(len / 2)), pos = [], uv = [], nor = [], idx = [], f = { p: [], t: [], u: [], r: [] };
  for (let i = 0; i <= n; i++) {
    const s = s0 + (i / n) * len; T.frame(s, f); const half = T.half[T.idx(s)];
    for (let j = 0; j <= 4; j++) { const q = j / 4, x = typeof x0 === 'function' ? x0(half) + (x1(half) - x0(half)) * q : x0 + (x1 - x0) * q; for (let k = 0; k < 3; k++) { pos.push(f.p[k] + f.r[k] * x + f.u[k] * off); nor.push(f.u[k]); } uv.push(q, s * vScale - s0 * vScale); }
    if (i) for (let j = 0; j < 4; j++) { const a = (i - 1) * 5 + j, b = a + 5; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

export function buildRoad(T, biome, mood, uTime) {
  const group = new THREE.Group(), N = T.n;
  // each layer: list of [x(half), y, colour?] profile points swept along the lap
  const sweep = (prof, uvx, gapSkip = true, skip) => {
    const m = prof(17).length, pos = [], uv = [], idx = [], col = [];
    for (let i = 0; i <= N; i++) {
      const q = i % N, a = q * 3, pr = prof(T.half[q]);
      pr.forEach(([x, y, c], j) => { for (let k = 0; k < 3; k++) pos.push(T.p[a + k] + T.r[a + k] * x + T.u[a + k] * y); uv.push(uvx ? uvx[j] : j / (m - 1), (i * Math.round(N * T.ds / 24)) / N); const cc = c || WHITE; col.push(cc.r, cc.g, cc.b); });
      if (i < N && !(gapSkip && T.gap[q]) && !(skip && skip(q))) for (let j = 0; j < m - 1; j++) { const b = i * m + j, c = b + m; idx.push(b, b + 1, c, c, b + 1, c + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const add = (g, m, o = {}) => { const e = new THREE.Mesh(g, m); e.castShadow = !!o.cast; e.receiveShadow = !!o.recv; e.renderOrder = o.order || 0; group.add(e); return e; };
  const wet = mood.rain || biome.wet;
  const top = new THREE.MeshStandardMaterial({ ...roadTextures(biome.road, wet), metalness: wet ? 0.25 : 0.05, envMapIntensity: wet ? 1.5 : 0.9 });
  add(sweep((h) => [-1, -0.5, 0, 0.5, 1].map((q) => [q * h, 0]), [0, 0.25, 0.5, 0.75, 1]), top, { recv: true });
  // shell: kerb, bevelled sides and belly
  const shell = new THREE.MeshStandardMaterial({ color: mood.night ? '#3c4250' : '#c9ced4', metalness: 0.35, roughness: 0.42 });
  add(sweep((h) => [[h, 0], [h + 0.1, 0.42], [h + 1, 0.46], [h + 1.5, -0.4], [h - 3, -2.3], [-h + 3, -2.3], [-h - 1.5, -0.4], [-h - 1, 0.46], [-h - 0.1, 0.42], [-h, 0]]), shell, { recv: true, cast: true });
  // wind walls: glass fins with a running light on the crest
  const noRail = (q) => T.open[q];
  const glass = new THREE.MeshStandardMaterial({ color: '#a9d4e6', metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.4 });
  const light = new THREE.ShaderMaterial({
    uniforms: { t: uTime, k: { value: mood.night ? 3.4 : 2.3 }, ...THREE.UniformsLib.fog }, fog: true, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 color; varying vec3 vC; varying vec2 vUv; \n#include <fog_pars_vertex>\nvoid main(){ vC=color; vUv=uv; vec4 mvPosition=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition; \n#include <fog_vertex>\n }`,
    fragmentShader: `varying vec3 vC; varying vec2 vUv; uniform float t,k; \n#include <fog_pars_fragment>\nvoid main(){ float p=fract(vUv.y*.5-t*1.4); vec3 c=vC*vC*(k*.75+k*1.6*pow(p,6.)); c+=.25*pow(p,10.); gl_FragColor=vec4(c,1.); \n#include <fog_fragment>\n }`,
  });
  for (const [sg, c] of [[-1, PORT], [1, STAR]]) {
    add(sweep((h) => [[sg * (h + 0.55), 0.45], [sg * (h + 1.05), 1.9]]), glass, { order: 3 }).geometry = sweep((h) => [[sg * (h + 0.55), 0.45], [sg * (h + 1.05), 1.9]], null, true, noRail);
    add(sweep((h) => [[sg * (h + 0.95), 1.88, c], [sg * (h + 1.06), 2.06, c], [sg * (h + 1.18), 1.88, c]], null, true, noRail), light);
    add(sweep((h) => [[sg * (h + 0.12), 0.45, c], [sg * (h + 0.4), 0.5, c]]), light);
  }
  // painted / luminous strips
  const glow = (frag, uni = {}) => new THREE.ShaderMaterial({
    uniforms: { t: uTime, ...uni }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 vUv; uniform float t; void main(){ ${frag} }`,
  });
  const padM = glow('float y=vUv.y-abs(vUv.x-.5)*.75; float b=fract(y*3.-t*3.); float e=smoothstep(0.,.08,vUv.x)*smoothstep(1.,.92,vUv.x)*smoothstep(0.,.05,vUv.y)*smoothstep(1.2,1.05,vUv.y); float v=smoothstep(.45,.5,b)*smoothstep(1.,.92,b); gl_FragColor=vec4((vec3(.12,.75,1.6)*v*2.4+vec3(.02,.12,.3))*e,1.);');
  for (const p of T.pads) add(strip(T, p.s - 3, 12, p.x - 4.4, p.x + 4.4, 0.06, 1 / 10), padM, { order: 1 });
  const runs = (arr, fn) => { for (let i = 0; i < N; i++) if (arr[i] && !arr[(i + N - 1) % N]) { let c = 0; while (arr[(i + c) % N] && c < N) c++; fn(i * T.ds, c * T.ds, arr[i]); } };
  const rep = glow('float a=smoothstep(.0,.06,vUv.x)*smoothstep(1.,.94,vUv.x); float w=pow(.5+.5*sin(vUv.x*38.+vUv.y*2.+t*2.),3.); float g=pow(fract(vUv.y*.35-t*.9),4.); gl_FragColor=vec4(vec3(.1,1.,.55)*a*(.05+.14*w+.26*g),1.);');
  runs(T.repair, (s, l) => add(strip(T, s, l, (h) => -h * 0.86, (h) => h * 0.86, 0.05), rep, { order: 1 }));
  const sand = canvas(256, 256, (g) => { const n = fbm(256, 6, 5, 33), im = g.createImageData(256, 256), ice = biome.ground.ice, c = new THREE.Color(ice ? '#dff0fa' : biome.ground.low).multiplyScalar(255); for (let i = 0; i < 65536; i++) { const x = (i % 256) / 255, e = Math.min(1, Math.min(x, 1 - x) * 9), a = Math.max(0, Math.min(1, (n[i] - 0.36 + e * 0.32) * 3.2 * e)); const v = 0.7 + n[i] * 0.5; im.data.set([Math.min(255, c.r * v), Math.min(255, c.g * v), Math.min(255, c.b * v), a * 255], i * 4); } g.putImageData(im, 0, 0); });
  const sm = new THREE.MeshStandardMaterial({ map: tex(sand), transparent: true, depthWrite: false, roughness: biome.ground.ice ? 0.12 : 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  runs(T.rough, (s, l, side) => add(strip(T, s, l, (h) => (side > 0 ? 0.3 : -h), (h) => (side > 0 ? h : -0.3), 0.04, 1 / 16), sm, { order: 1, recv: true }));
  // ramps: a real wedge plus lit lips on both sides of the hole
  for (const r of T.ramps) {
    const g = strip(T, r.s - 10, 24, (h) => -h, (h) => h, 0.05), P = g.attributes.position, nn = g.attributes.normal, u = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { const k = (u.getY(i) / 2.4) ** 2 * 1.7; P.setXYZ(i, P.getX(i) + nn.getX(i) * k, P.getY(i) + nn.getY(i) * k, P.getZ(i) + nn.getZ(i) * k); }
    g.computeVertexNormals(); add(g, new THREE.MeshStandardMaterial({ color: '#d9dde2', metalness: 0.4, roughness: 0.4, side: THREE.DoubleSide }), { recv: true });
    const g2 = g.clone(); g2.translate(0, 0.07, 0); add(g2, glow('float v=step(.5,fract((vUv.y-abs(vUv.x-.5)*2.)*2.2-t*1.5)); gl_FragColor=vec4(vec3(1.5,.5,.06)*v*1.1,1.);'), { order: 1 });
  }
  // start line
  const chk = canvas(512, 64, (g) => { for (let x = 0; x < 32; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#0d0f13' : '#f2f4f6'; g.fillRect(x * 16, y * 16, 16, 16); } });
  add(strip(T, -2, 5, (h) => -h, (h) => h, 0.05, 1 / 5), new THREE.MeshStandardMaterial({ map: tex(chk), roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), { recv: true });
  return group;
}
const WHITE = new THREE.Color(1, 1, 1);

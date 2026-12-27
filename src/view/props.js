import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvas, tex, noiseTex } from './tex.js';
import { rng } from '../sim/race.js';
import { PORT, STAR } from './road.js';

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, ...o });
const paint = (g, c) => { c = new THREE.Color(c); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return g; };
const cyl = (a, b, h, s = 12) => new THREE.CylinderGeometry(a, b, h, s);

// Foliage: cards cut from a painted leaf cluster, shaded as one soft volume.
function leafTex(kind) {
  return tex(canvas(256, 256, (g) => {
    const r = rng(kind.length * 7);
    const n = kind === 'needle' ? 520 : 420;
    for (let i = 0; i < n; i++) {
      const q = i / n, a = r() * 6.283, d = Math.sqrt(r()) * 112 * (0.75 + 0.25 * Math.sin(a * 5)), x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d * 0.86, l = 90 + q * 130 + (r() - 0.5) * 36;
      g.save(); g.translate(x, y); g.rotate(a + (r() - 0.5) * 1.6); g.fillStyle = g.strokeStyle = `rgb(${l},${l},${l})`;
      if (kind === 'needle') { g.lineWidth = 1.7; for (let k = -4; k <= 4; k++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(16 + r() * 8, k * 3.4); g.stroke(); } }
      else { g.beginPath(); g.ellipse(0, 0, 10 + r() * 6, 5 + r() * 3, 0, 0, 7); g.fill(); }
      g.restore();
    }
  }), { clamp: true });
}
function cards(list, center) { // [x,y,z,w,h,ry,rx]
  const gs = list.map(([x, y, z, w, h, ry, rx]) => { const g = new THREE.PlaneGeometry(w, h); g.rotateX(rx || 0); g.rotateY(ry); g.translate(x, y, z); return g; }), g = mergeGeometries(gs), P = g.attributes.position, N = g.attributes.normal;
  for (let i = 0; i < P.count; i++) { const v = new THREE.Vector3(P.getX(i) - center[0], (P.getY(i) - center[1]) * 0.9 + 0.5, P.getZ(i) - center[2]).normalize(); N.setXYZ(i, v.x, v.y, v.z); } return g;
}
const TREES = {
  parasol(r) { const l = []; for (let i = 0; i < 13; i++) { const a = i * 2.4, d = 1.1 * Math.sqrt(i / 13) * 3; l.push([Math.cos(a) * d, 8.2 + r() * 0.8 - d * 0.16, Math.sin(a) * d, 4.4, 3.2, a, i % 2 ? -1.25 : -0.3]); } return { leaf: cards(l, [0, 7, 0]), trunk: at(cyl(0.16, 0.34, 8, 6), 0, 4, 0), kind: 'needle', cols: ['#4a6a2c', '#5d7a35', '#3f5c2a'] }; },
  sapin(r) { const l = []; for (let k = 0; k < 7; k++) { const y = 2 + k * 1.75, w = 6 - k * 0.72; for (let j = 0; j < 3; j++) l.push([0, y, 0, w, w * 0.62, k * 0.5 + j * 1.047, (j % 2 ? 0.42 : -0.42)]); } return { leaf: cards(l, [0, 5, 0]), trunk: at(cyl(0.05, 0.3, 13, 6), 0, 6.5, 0), kind: 'needle', cols: ['#33502f', '#3f5f33', '#2c4730'] }; },
  feuillu(r) { const l = []; for (let i = 0; i < 15; i++) { const a = i * 2.4, y = 1 - (i / 14) * 2, d = Math.sqrt(1 - y * y * 0.9) * 2.2; l.push([Math.cos(a) * d, 6.6 + y * 2.5, Math.sin(a) * d, 4.2, 3.9, a + 0.6, (r() - 0.5) * 1.2]); } return { leaf: cards(l, [0, 6, 0]), trunk: at(cyl(0.16, 0.32, 5.4, 6), 0, 2.7, 0), kind: 'broad', cols: ['#d9731f', '#e8a52a', '#b8431f', '#c99a2e', '#8f9a35'] }; },
  buisson(r) { const l = []; for (let i = 0; i < 6; i++) l.push([(r() - 0.5) * 1.6, 0.8, (r() - 0.5) * 1.6, 2.8, 2, i * 1.05, 0.2]); return { leaf: cards(l, [0, 0, 0]), trunk: null, kind: 'broad', cols: ['#77743a', '#8b8046', '#646a35'] }; },
};
function rockGeo(seed, flat = 1) { const g = new THREE.IcosahedronGeometry(1, 3), P = g.attributes.position, r = rng(seed), ax = [...Array(9)].map(() => new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize()), dd = ax.map(() => 0.55 + r() * 0.35), v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); let k = 1; ax.forEach((a, j) => { const q = v.dot(a); if (q > 0) k = Math.min(k, dd[j] / q); }); P.setXYZ(i, v.x * k, v.y * k * flat, v.z * k); } g.computeVertexNormals(); return g; }

function facade(night, wet) { // buildings: floors and windows computed from size
  const m = new THREE.MeshStandardMaterial({ color: '#8a93a3', roughness: 0.3, metalness: 0.5, envMapIntensity: 1.1 });
  m.onBeforeCompile = (s) => {
    s.uniforms.tN = { value: noiseTex() }; s.uniforms.uN = { value: night };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying vec3 vLN; varying float vId; varying float vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)); vL=position*sc; vLN=normal; vId=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*43758.5); vT=position.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying vec3 vLN; varying float vId; varying float vT; uniform float uN; float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} vec3 em;')
      .replace('#include <color_fragment>', /* glsl */`float wall=1.-step(.5,abs(vLN.y)); float u=abs(vLN.x)>abs(vLN.z)?vL.z:vL.x+50.; vec2 g=vec2(u/3.1,vL.y/3.8); vec2 id=floor(g), f=fract(g); vec2 fw=fwidth(g); float dt=clamp(1.-max(fw.x,fw.y)*1.6,0.,1.);
        float win=smoothstep(.1,.16,f.x)*smoothstep(.9,.84,f.x)*smoothstep(.2,.26,f.y)*smoothstep(.86,.8,f.y); win=mix(.5,win,dt)*wall;
        float r=hh(id+vId*91.), fl=hh(vec2(id.y,vId*17.)); float on=step(.70-.18*vId,r)+step(.94,fl)*.8; on=mix(.34,on,dt);
        vec3 tint=mix(vec3(1.,.66,.36),vec3(.55,.8,1.),step(.55,fract(vId*7.3+r*.35))); em=win*on*tint*(.12+.9*pow(fract(r*17.),1.6))*uN*.95;
        float rib=step(.93,fract(u/18.6+vId))*wall; vec3 nc=vId<.33?vec3(1.,.15,.35):vId<.66?vec3(.1,.8,1.):vec3(1.,.55,.12); em+=rib*nc*uN*step(.62,fract(vId*13.7))*1.7*step(.1,vT+.5);
        em+=nc*uN*wall*smoothstep(.485,.492,vT)*2.4*step(.4,fract(vId*5.1)); em+=nc*.55*uN*exp(-vL.y*.0-max(0.,(vT+.5)*30.))*wall;
        diffuseColor.rgb=mix(vec3(.16,.17,.2)*(.6+.8*vId),vec3(.02,.03,.045),win);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.55,.09,win);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=em;');
  }; return m;
}
const BRANDS = [['ALIZÉ', 'propulsion', '#00d5ff', '#04121f'], ['NORDET', 'énergies', '#ff3d6e', '#1a0512'], ['Voilerie KER', 'depuis 2091', '#ffb41f', '#1c1003'], ['ORAGE', 'boisson vive', '#a6ff3d', '#0a1505'], ['SUROÎT', 'composites', '#f2f5f7', '#16324a'], ['LA VIGIE', 'info course', '#ff7a2b', '#120a1e']];
function adTex(i) { const [a, b, c, bg] = BRANDS[i % BRANDS.length]; return tex(canvas(512, 256, (g) => { g.fillStyle = bg; g.fillRect(0, 0, 512, 256); g.strokeStyle = c; g.lineWidth = 7; g.globalAlpha = 0.5; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(-20, 200 + k * 16); g.bezierCurveTo(160, 120 + k * 22, 330, 270 + k * 6, 540, 140 + k * 26); g.stroke(); } g.globalAlpha = 1; g.fillStyle = c; g.textAlign = 'center'; g.font = 'italic 800 92px "Saira Condensed",sans-serif'; g.fillText(a, 256, 118, 470); g.font = '600 40px "Saira Condensed",sans-serif'; g.fillStyle = '#fff'; g.fillText(b, 256, 172); }), { clamp: true }); }

export function buildProps(T, name, biome, mood, land, uTime, hi) {
  const group = new THREE.Group(), anim = [], r = rng(T.n * 31 + name.length), f = { p: [], t: [], u: [], r: [] }, dens = hi ? 1 : 0.55, night = mood.night || 0;
  const clear = (x, z, d) => { let ok = true; T.near(x, z, d + 20, (i, d2) => { if (d2 < (d + T.half[i]) ** 2) ok = false; }); return ok; };
  const near = (dmin, dmax) => { const i = (r() * T.n) | 0, a = r() * 6.283, d = dmin + r() ** 1.6 * (dmax - dmin); return [T.p[i * 3] + Math.cos(a) * d, T.p[i * 3 + 2] + Math.sin(a) * d, i]; };
  const O = new THREE.Object3D();
  const inst = (geo, mat, list, o = {}) => { if (!list.length) return null; const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((q, i) => { O.position.set(q.x, q.y, q.z); O.rotation.set(q.rx || 0, q.ry || 0, q.rz || 0); O.scale.set(q.sx ?? q.s ?? 1, q.sy ?? q.s ?? 1, q.sz ?? q.s ?? 1); O.updateMatrix(); m.setMatrixAt(i, O.matrix); if (q.c) m.setColorAt(i, new THREE.Color(q.c)); }); m.castShadow = o.cast ?? true; m.receiveShadow = o.recv ?? false; m.frustumCulled = false; group.add(m); return m; };
  // Instances are split in map sectors so that off-screen ones are culled.
  const sectors = (geo, mat, list, o) => { const S = {}; for (const q of list) (S[`${Math.floor(q.x / 520)},${Math.floor(q.z / 520)}`] ||= []).push(q); for (const l of Object.values(S)) { const m = inst(geo, mat, l, o); m.computeBoundingSphere(); m.frustumCulled = true; } };
  const slope = (x, z) => { const h = land.height(x, z); return [h, Math.hypot(land.height(x + 4, z) - h, land.height(x, z + 4) - h) / 4]; };

  const forest = (kind, count, dmin, dmax, hmin, hmax, size, maxSlope = 0.75) => {
    const t = TREES[kind](r), list = []; count *= dens;
    for (let k = 0; k < count * 4 && list.length < count; k++) { const [x, z] = near(dmin, dmax); if (!clear(x, z, 9)) continue; const [h, sl] = slope(x, z); if (h < hmin || h > hmax || sl > maxSlope) continue; const s = size * (0.7 + r() * 0.7), c = new THREE.Color(t.cols[(r() * t.cols.length) | 0]).multiplyScalar(1.1 + r() * 0.7); list.push({ x, y: h - 0.3, z, s, ry: r() * 6.3, c }); }
    const lm = new THREE.MeshStandardMaterial({ map: leafTex(t.kind), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.7 });
    lm.onBeforeCompile = (s) => { s.uniforms.t = uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float t;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xz+=sin(t*2.1+instanceMatrix[3].x*.3+position.y*.6)*.012*position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); };
    sectors(t.leaf, lm, list); if (t.trunk) sectors(t.trunk, M('#5a4433', { roughness: 0.95 }), list.map((q) => ({ ...q, c: null })), { cast: false });
  };
  const rocks = (count, col, smin, smax, dmax, flat = 0.8, o = {}) => { const list = []; count *= dens; for (let k = 0; k < count * 3 && list.length < count; k++) { const s = smin + r() ** 3 * (smax - smin), [x, z] = near(22 + s, dmax); if (!clear(x, z, s + 4)) continue; const h = land.height(x, z); if (h < -8) continue; list.push({ x, y: h - s * 0.15, z, sx: s * (0.7 + r() * 0.6), sy: s * (0.6 + r() * 0.8), sz: s * (0.7 + r() * 0.6), ry: r() * 6.3, c: new THREE.Color(col).multiplyScalar(0.75 + r() * 0.4) }); } sectors(rockGeo(5, flat), M('#ffffff', { roughness: 0.92, ...o }), list, { recv: true }); };

  // --- every circuit: pylons, start arch, stands, boards
  const pyl = []; for (let i = 0; i < T.n; i += 18) { if (T.gap[i] || Math.abs(T.r[i * 3 + 1]) > 0.75 || T.u[i * 3 + 1] < 0.4) continue; const x = T.p[i * 3], z = T.p[i * 3 + 2], y = T.p[i * 3 + 1] - 2.2, g = Math.max(land.height(x, z), biome.water ? -14 : -60); if (y - g < 4 || y - g > 190) continue; let under = false; T.near(x, z, 24, (j) => { if (T.p[j * 3 + 1] < T.p[i * 3 + 1] - 12) under = true; }); if (under) continue; pyl.push({ x, y: (y + g) / 2, z, sx: 1, sy: y - g, sz: 1, ry: Math.atan2(T.t[i * 3], T.t[i * 3 + 2]) }); }
  const col = mergeGeometries([at(new THREE.BoxGeometry(2.2, 1, 3.4), -6, 0, 0), at(new THREE.BoxGeometry(2.2, 1, 3.4), 6, 0, 0)]); sectors(col, M(night ? '#30353f' : '#b9bdc0', { roughness: 0.8 }), pyl, { recv: true });
  sectors(new THREE.BoxGeometry(18, 1.6, 4), M(night ? '#30353f' : '#c3c7ca'), pyl.map((q) => ({ ...q, y: q.y + q.sy / 2 - 0.5, sy: 1 })), {});
  const arch = (s, label, color) => {
    T.frame(s, f); const h = T.half[T.idx(s)] + 3, B = new THREE.Group(), m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...f.r), new THREE.Vector3(...f.u), new THREE.Vector3(...f.t).negate()); B.applyMatrix4(m); B.position.set(...f.p);
    const mt = M('#dfe4e8', { metalness: 0.5, roughness: 0.35 }); const curve = new THREE.CatmullRomCurve3([[-h, -3, 0], [-h - 1.2, 6, 0], [-h * 0.7, 13, 0], [0, 15.4, 0], [h * 0.7, 13, 0], [h + 1.2, 6, 0], [h, -3, 0]].map((p) => new THREE.Vector3(...p)));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.8, 8), mt); tube.castShadow = true; B.add(tube);
    const lamp = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, 0.16, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(3) })); lamp.position.z = 0.8; B.add(lamp);
    const t = tex(canvas(1024, 128, (g) => { g.fillStyle = '#0b1220'; g.fillRect(0, 0, 1024, 128); g.fillStyle = color; g.fillRect(0, 118, 1024, 10); g.fillStyle = '#fff'; g.font = 'italic 800 104px "Saira Condensed",sans-serif'; g.textAlign = 'center'; g.fillText(label, 512, 97, 980); }), { clamp: true });
    const b = new THREE.Mesh(new THREE.BoxGeometry(24, 3, 0.5), [mt, mt, mt, mt, new THREE.MeshBasicMaterial({ map: t }), mt]); b.position.set(0, 11.7, 0.4); B.add(b); group.add(B);
  };
  arch(0, 'TRAMONTANE', '#ff5a1f'); arch(T.length * 0.5, 'LIGUE DES VENTS', '#1fe5a0');
  { // crowd
    const crowd = tex(canvas(512, 256, (g) => { g.fillStyle = '#2a2e36'; g.fillRect(0, 0, 512, 256); const q = rng(3), cs = ['#e8e4da', '#d8432f', '#2e6fc4', '#f0b429', '#2c9c72', '#1b1e25', '#c98a62']; for (let y = 0; y < 16; y++) for (let x = 0; x < 64; x++) if (q() < 0.86) { const X = x * 8 + q() * 3, Y = y * 16 + 6; g.fillStyle = cs[(q() * 7) | 0]; g.fillRect(X, Y + 4, 6, 8); g.fillStyle = ['#e3b492', '#8a5a3c', '#c98f6b'][(q() * 3) | 0]; g.fillRect(X + 1, Y - 1, 4, 5); } }));
    const mt = new THREE.MeshStandardMaterial({ map: crowd, roughness: 1, emissive: '#ffffff', emissiveMap: crowd, emissiveIntensity: night ? 0.35 : 0 }), st = M('#8f979e', { metalness: 0.4 });
    for (const sg of [-1, 1]) for (let k = 0; k < 4; k++) { const s = -70 + k * 36; T.frame(s, f); const h = T.half[T.idx(s)] + 7; const G = new THREE.Group(); G.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(...f.t), new THREE.Vector3(...f.u), new THREE.Vector3(...f.r).multiplyScalar(1))); G.position.set(...f.p.map((v, q) => v + f.r[q] * sg * h)); const p = new THREE.Mesh(new THREE.PlaneGeometry(32, 13), mt); p.position.set(0, 5.4, sg * 5); p.rotation.set(-sg * 0.72, sg > 0 ? Math.PI : 0, 0, 'YXZ'); if (sg > 0) p.rotation.x = -0.72; else p.rotation.x = -0.72; G.add(p); const ro = new THREE.Mesh(new THREE.BoxGeometry(33, 0.4, 13), st); ro.position.set(0, 13.4, sg * 7); ro.rotation.x = sg * 0.12; ro.castShadow = true; G.add(ro); for (const q of [-15, 0, 15]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 40, 0.5), st); c.position.set(q, -6.4, sg * 11); G.add(c); } group.add(G); }
  }
  { // boards beside corners
    const spots = []; for (let i = 0; i < T.n && spots.length < 9; i += 9) if (Math.abs(T.k[i]) > 0.0032 && !T.gap[i] && T.u[i * 3 + 1] > 0.8 && (!spots.length || i - spots.at(-1) > 95)) spots.push(i);
    spots.forEach((i, n) => { const sg = T.k[i] > 0 ? -1 : 1, s = (i + 8) * T.ds; T.frame(s, f); const h = T.half[i % T.n] + 6, B = new THREE.Group(), p = f.p.map((v, q) => v + f.r[q] * sg * h); B.position.set(...p); B.lookAt(p[0] - f.t[0] * 10 - f.r[0] * sg * 3, p[1], p[2] - f.t[2] * 10 - f.r[2] * sg * 3); const t = adTex(n), q = new THREE.Mesh(new THREE.BoxGeometry(18, 9, 0.6), M('#20242c')); q.position.y = 8; const sc = new THREE.Mesh(new THREE.PlaneGeometry(17.3, 8.4), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1, 1, 1).multiplyScalar(night ? 1.5 : 0.95) })); sc.position.set(0, 8, 0.35); const c = new THREE.Mesh(new THREE.BoxGeometry(1, 44, 1), q.material); c.position.y = -18; q.castShadow = true; B.add(q, sc, c); group.add(B); });
  }
  const turbines = (n, base) => { // giant wind turbines, one merged tower + spinning rotor
    const tw = mergeGeometries([paint(at(cyl(0.9, 2.2, 90, 16), 0, 45, 0), '#eef1f3'), paint(at(new THREE.BoxGeometry(3, 3, 9), 0, 91, 1), '#e4e8eb')]), blade = []; for (let k = 0; k < 3; k++) { const g = new THREE.BoxGeometry(1, 42, 0.4, 1, 8, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const q = (P.getY(i) + 21) / 42; P.setX(i, P.getX(i) * (2.6 * (1 - q * 0.85) * (0.4 + Math.min(1, q * 8) * 0.6)) + q * 0.6); P.setY(i, P.getY(i) + 22); } g.rotateZ(k * 2.0944); blade.push(paint(g, '#f4f6f8')); } blade.push(paint(at(cyl(0.6, 1.6, 3, 14), 0, 0, 0, -Math.PI / 2), '#ff5a1f'));
    const rg = mergeGeometries(blade); rg.computeVertexNormals(); const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 });
    for (let k = 0, g = 0; k < n && g < 200; g++) { const [x, z] = near(70, 520); if (!clear(x, z, 50)) continue; const h = land.height(x, z); const G = new THREE.Group(); G.position.set(x, Math.max(h, base) - 2, z); G.rotation.y = 0.6 + r() * 0.4; const a = new THREE.Mesh(tw, m), b = new THREE.Mesh(rg, m); b.position.set(0, 91, -5); a.castShadow = b.castShadow = true; G.add(a, b); group.add(G); const w = 0.7 + r() * 0.5; b.rotation.z = r() * 6; anim.push((t, dt) => { b.rotation.z += w * dt; }); k++; }
  };
  const airships = (n, y0) => { const g = mergeGeometries([paint(new THREE.SphereGeometry(1, 28, 18).scale(9, 9, 32), '#f3efe6'), paint(new THREE.SphereGeometry(1, 28, 6, 0, 6.3, 1.45, 0.24).scale(9.1, 9.1, 32.2), '#ff5a1f'), paint(at(new THREE.BoxGeometry(4, 3, 14), 0, -9.6, -3), '#2b313b'), paint(at(new THREE.BoxGeometry(0.6, 14, 9), 0, 0, 27), '#ff5a1f'), paint(at(new THREE.BoxGeometry(18, 0.6, 9), 0, 0, 27), '#ff5a1f')]), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }); for (let k = 0; k < n; k++) { const [x, z] = near(60, 320), a = new THREE.Mesh(g, m), y = y0 + r() * 50, ph = r() * 6, R = 60; group.add(a); anim.push((t) => { const q = t * 0.05 + ph; a.position.set(x + Math.cos(q) * R, y + Math.sin(t * 0.4 + ph) * 2, z + Math.sin(q) * R); a.rotation.y = -q + Math.PI; }); } };

  if (name === 'calanque') {
    forest('parasol', 1200, 24, 560, 3, 230, 1.15, 1.5); forest('buisson', 900, 22, 260, 2, 200, 1.1, 1.8); rocks(260, '#d3cab9', 1, 9, 260); turbines(9, 0); airships(2, 120);
    const lh = mergeGeometries([paint(at(cyl(2.2, 3.4, 26, 20), 0, 13, 0), '#f6f3ec'), paint(at(cyl(2.6, 2.85, 5, 20), 0, 17, 0), '#d8402f'), paint(at(cyl(3.15, 3.32, 5, 20), 0, 6, 0), '#d8402f'), paint(at(cyl(3.2, 3.2, 0.6, 20), 0, 26.2, 0), '#31363d'), paint(at(new THREE.ConeGeometry(2.4, 2.4, 20), 0, 31.6, 0), '#d8402f'), paint(at(cyl(4.4, 7, 5, 9), 0, -1.5, 0), '#cfc6b5')]), lm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), sp = [];
    for (let k = 0, g = 0; k < 5 && g < 300; g++) { const [x, z] = near(40, 200), h = land.height(x, z); if (!clear(x, z, 16) || h > 26) continue; sp.push({ x, y: Math.max(h, 1), z, s: 1.25 }); k++; }
    inst(lh, lm, sp); inst(at(cyl(1.7, 1.7, 4, 14), 0, 28.4, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.5, 1.5) }), sp, { cast: false });
    const sail = []; const sg = mergeGeometries([paint(at(new THREE.ConeGeometry(1, 11, 4).scale(1, 1, 1), 0, 0.5, 0, Math.PI / 2), '#f4f4f0'), paint(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 1.6, -3.6, 0, 16, 0.4, 1, 1.6, 4.6, 0, 1.6, -3.8, 0.3, 1.6, -7, 0, 14, -0.2], 3)), '#ffffff')].map((g) => { g.deleteAttribute('uv'); g.computeVertexNormals(); return g; })); for (let k = 0; k < 70 && sail.length < 24; k++) { const [x, z] = near(60, 700); if (land.height(x, z) < -9 && clear(x, z, 30)) sail.push({ x, y: 0, z, ry: 0.8 + r() * 0.8, s: 1 + r() }); } inst(sg, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }), sail);
  } else if (name === 'canyon') {
    rocks(420, '#a85c38', 1, 13, 320, 1); forest('buisson', 900, 21, 300, -20, 300, 0.9, 0.9); airships(3, 170);
    const arc = (() => { const g = new THREE.TorusGeometry(1, 0.2, 14, 44, Math.PI), P = g.attributes.position, q = rng(9), c = [...Array(12)].map(() => q() * 6); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = 1 + 0.09 * Math.sin(x * 9 + c[0]) * Math.sin(z * 17 + c[1]) + 0.06 * Math.sin(y * 21 + c[2]) + 0.05 * Math.sin(x * 23 + z * 31); P.setXYZ(i, x * n, y * n * 0.95 + 0, z * 2.1 * n); } g.computeVertexNormals(); return g; })(), al = [];
    for (let k = 0.14; k < 0.98; k += 0.2) { const i = (k * T.n) | 0; if (T.u[i * 3 + 1] < 0.85 || T.ramps.some((q) => Math.abs(q.s - i * T.ds) < 130)) continue; const h = T.half[i] * 1.75; al.push({ x: T.p[i * 3], y: T.p[i * 3 + 1] - 6, z: T.p[i * 3 + 2], sx: h * 1.35, sy: h * 1.3, sz: h * 1.1, ry: Math.atan2(T.t[i * 3], T.t[i * 3 + 2]), c: '#b0623c' }); } inst(arc, M('#ffffff', { roughness: 0.95 }), al, { recv: true });
  } else if (name === 'ville') {
    const boxes = [], cyls = [], hexs = []; const tries = 5200 * dens; for (let k = 0; k < tries && boxes.length + cyls.length < 620 * dens; k++) { const w = 16 + r() * 26, d = 16 + r() * 26, [x, z] = near(28, 760); if (!clear(x, z, 9 + Math.max(w, d) * 0.72)) continue; if ([...boxes, ...cyls].some((q) => Math.abs(q.x - x) < (q.sx + w) * 0.55 && Math.abs(q.z - z) < (q.sz + d) * 0.55)) continue; const h = 60 + r() ** 2.2 * 330, ry = r() < 0.7 ? 0 : 0.4; const q = { x, y: h / 2 - 4, z, sx: w, sy: h, sz: d, ry }; (r() < 0.22 ? cyls : boxes).push(q); if (r() < 0.45) boxes.push({ x, y: h + 9, z, sx: w * 0.62, sy: 30, sz: d * 0.62, ry }); hexs.push({ x, y: h + 26, z, sx: 0.5, sy: 34 * r(), sz: 0.5 }); }
    const fm = facade(night, 1); sectors(new THREE.BoxGeometry(1, 1, 1), fm, boxes, { cast: false }); sectors(cyl(0.5, 0.5, 1, 8), fm, cyls, { cast: false }); inst(new THREE.BoxGeometry(1, 1, 1), M('#22262e'), hexs, { cast: false });
    // traffic streaming between the towers
    const tr = [], N = 260 * dens | 0; for (let k = 0; k < N; k++) { const a = r() < 0.5, [x, z] = near(60, 500); tr.push({ x, y: 30 + r() * 170, z, a, v: (r() < 0.5 ? -1 : 1) * (30 + r() * 40), sx: 1.6, sy: 0.8, sz: 5, ry: a ? 0 : Math.PI / 2, c: r() < 0.5 ? new THREE.Color(5, 4.2, 3) : new THREE.Color(5, 0.5, 0.3) }); } const tm = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), tr, { cast: false }); anim.push((t) => { tr.forEach((q, i) => { const o = ((q.v * t + i * 91) % 1800 + 1800) % 1800 - 900; O.position.set(q.x + (q.a ? 0 : o), q.y, q.z + (q.a ? o : 0)); O.rotation.set(0, q.ry, 0); O.scale.set(q.sx, q.sy, q.sz); O.updateMatrix(); tm.setMatrixAt(i, O.matrix); }); tm.instanceMatrix.needsUpdate = true; });
    airships(3, 190);
  } else if (name === 'foret') {
    forest('feuillu', 1500, 22, 420, 1, 190, 1.35); forest('sapin', 1100, 24, 620, 1, 330, 1.5, 1.1); rocks(260, '#77736a', 1, 7, 240); airships(3, 190);
  } else if (name === 'banquise') {
    rocks(330, '#c6dcea', 1, 11, 360, 1, { roughness: 0.35 }); turbines(4, 0);
    const cr = new THREE.CylinderGeometry(0.12, 1, 6, 6, 1); { const P = cr.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) > 0) P.setX(i, P.getX(i) + 0.7); const g2 = cr.toNonIndexed(); g2.computeVertexNormals(); const l = []; for (let k = 0; k < 1200 && l.length < 230 * dens; k++) { const [x, z] = near(26, 240); if (!clear(x, z, 9)) continue; const h = land.height(x, z); for (let j = 0; j < 3; j++) { const s = 1 + r() ** 2 * 3.6; l.push({ x: x + (r() - 0.5) * 6, y: Math.max(h, -1) + s * 1.6, z: z + (r() - 0.5) * 6, s, rx: (r() - 0.5) * 0.7, rz: (r() - 0.5) * 0.7, ry: r() * 6 }); } } sectors(g2, new THREE.MeshStandardMaterial({ color: '#7fc4e4', roughness: 0.06, metalness: 0.15, emissive: '#1c6f96', emissiveIntensity: night ? 0.75 : 0.22, envMapIntensity: 1.6 }), l); }
  } else if (name === 'nuages') {
    airships(9, T.p[1] + 25); turbines(8, -40);
    const plat = mergeGeometries([paint(at(cyl(9, 5, 7, 24), 0, 0, 0), '#d9dde4'), paint(at(cyl(3.4, 3.4, 260, 14), 0, -130, 0), '#aab0bb'), paint(at(cyl(6.2, 7.4, 16, 24), 0, 11, 0), '#eef0f4'), paint(at(cyl(4.1, 6, 12, 24), 0, 25, 0), '#e2e6ec'), paint(at(cyl(0.3, 0.8, 22, 8), 0, 42, 0), '#c3c9d2')]), ring = paint(at(new THREE.TorusGeometry(15, 0.7, 10, 60), 0, 14, 0, Math.PI / 2), '#e8ebf0'), l = []; for (let k = 0; k < 900 && l.length < 46; k++) { const [x, z, i] = near(60, 460); if (!clear(x, z, 30)) continue; l.push({ x, y: T.p[i * 3 + 1] - 25 + (r() - 0.4) * 60, z, s: 1 + r() * 1.7 }); } const pm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.25 }); inst(plat, pm, l); inst(ring, pm, l); inst(at(cyl(6.4, 6.9, 1.2, 24, 1, true), 0, 14, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(night ? 3 : 1.6, night ? 2.2 : 1.2, 0.8), side: 2 }), l, { cast: false });
  }
  return { group, update: (t, dt) => { for (const a of anim) a(t, dt); } };
}

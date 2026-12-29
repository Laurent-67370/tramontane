import { shadowsWork } from './probe.js';
import * as THREE from 'three';
import { BIOMES } from './biomes.js';
import { bakeSky, skyDome, sunDir } from './sky.js';
import { buildRoad } from './road.js';
import { buildTerrain } from './terrain.js';
import { buildProps } from './props.js';
import { makeCraft, repaint, LIVERIES, PLAYER_LIVERY, blobTex } from './crafts3d.js';
import { Plumes, Sparks, Ribbon, Weather } from './fx.js';
import { Post } from './post.js';
import { CRAFTS } from '../sim/craft.js';
import { newFrame } from '../sim/track.js';

export const QUALITY = { low: { scale: 0.62, msaa: 0, shadow: 0, hi: false, sky: 2048 }, mid: { scale: 0.8, msaa: 2, shadow: 1024, hi: true, sky: 4096 }, high: { scale: 1, msaa: 4, shadow: 2048, hi: true, sky: 4096 } };
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);

export class View {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); r.toneMapping = THREE.NoToneMapping; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false; this.shades = shadowsWork(r.getContext()); r.resetState();
    this.post = new Post(r); this.cam = new THREE.PerspectiveCamera(66, 2, 0.4, 9000); this.uTime = { value: 0 }; this.t = 0; this.dyn = 1; this.camMode = 0; this.shake = 0; this.q = QUALITY.mid; this.f = newFrame(); this.f2 = newFrame(); this.f3 = newFrame(); this.up = new THREE.Vector3(0, 1, 0); this.crt = 0; this.blurAmt = 1; this.resize();
  }
  setQuality(k) { this.q = QUALITY[k] || QUALITY.mid; this.dyn = 1; this.resize(); }
  resize() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2.5), k = Math.min(1, 1440 / (h * d)) * d * this.q.scale * this.dyn; this.r.setPixelRatio(1); this.r.setSize(Math.max(320, w * k | 0), Math.max(180, h * k | 0), false); this.post.size(this.r.domElement.width, this.r.domElement.height, this.q.msaa); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  clear() { if (!this.scene) return; this.scene.traverse((o) => { if (o.userData.U) { o.material.dispose(); return; } o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { for (const k in m) if (m[k]?.isTexture && m[k].isCanvasTexture) m[k].dispose(); m.dispose(); } if (o.isInstancedMesh) o.dispose(); if (o.isLight) o.dispose?.(); }); this.sky?.dispose(); this.env?.dispose(); this.scene = null; }

  // Builds everything for a circuit; `tick` lets the loading bar breathe.
  async load(T, tick = async () => {}) {
    this.clear(); this.T = T; const biome = BIOMES[T.def.biome], mood = this.mood = biome.moods[T.def.mood], q = this.q, S = this.scene = new THREE.Scene(); this.biome = biome;
    S.fog = new THREE.FogExp2(mood.hor, mood.fog); await tick(0.1);
    this.sky = bakeSky(this.r, mood, q.sky); this.dome = skyDome(this.sky, mood); S.add(this.dome);
    const sd = this.sd = sunDir(mood), sun = this.sun = new THREE.DirectionalLight(mood.sun, mood.sunI * 0.92); sun.position.copy(sd).multiplyScalar(300); S.add(sun, sun.target);
    const lit = this.r.shadowMap.enabled = q.shadow > 0 && this.shades; if (lit) { sun.castShadow = true; sun.shadow.mapSize.set(q.shadow, q.shadow); const c = sun.shadow.camera; c.left = c.bottom = -95; c.right = c.top = 95; c.near = 1; c.far = 620; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.35; }
    await tick(0.25); const land = this.land = buildTerrain(T, T.def.biome, biome, mood, this.uTime, this.sky, q.hi); S.add(land.group);
    await tick(0.5); S.add(buildRoad(T, biome, mood, this.uTime)); await tick(0.65); this.props = buildProps(T, T.def.biome, biome, mood, land, this.uTime, q.hi); S.add(this.props.group);
    await tick(0.85); // surroundings become the light and the reflections
    const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(1, 6000, rt), f = T.frame(30, this.f); cc.position.set(f.p[0] + f.u[0] * 9, f.p[1] + 9, f.p[2] + f.u[2] * 9); S.add(cc); const hemi = new THREE.HemisphereLight(mood.zen, biome.ground.low, mood.night ? 0.6 : 1.4); S.add(hemi); cc.update(this.r, S); S.remove(cc, hemi); hemi.dispose();
    const pm = new THREE.PMREMGenerator(this.r); this.env = pm.fromCubemap(rt.texture); pm.dispose(); rt.dispose(); S.environment = this.env.texture; S.environmentIntensity = mood.env;
    this.plumes = new Plumes(S, 44); this.sparks = new Sparks(S); this.ribbons = [new Ribbon(S, '#bfe9ff'), new Ribbon(S, '#bfe9ff')]; this.weather = new Weather(S, mood); this.blob = blobTex(); this.meshes = []; this.flash = 0; this.nextFlash = 3; await tick(0.93);
  }
  setCrafts(race, ghost) {
    for (const m of this.meshes) { this.scene.remove(m, m.userData.blob); m.material.dispose(); } this.meshes = []; this.race = race; this.ribbons.forEach((r) => r.reset()); this.camPos = null;
    const bg = new THREE.PlaneGeometry(5.4, 8.6); bg.rotateX(-Math.PI / 2); const bm = new THREE.MeshBasicMaterial({ map: this.blob, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const add = (id, liv) => { const m = makeCraft(id, liv); m.matrixAutoUpdate = false; const b = new THREE.Mesh(bg, bm.clone()); b.matrixAutoUpdate = false; b.renderOrder = 2; m.userData.blob = b; this.scene.add(m, b); this.meshes.push(m); return m; };
    for (const c of race.crafts) add(c.spec.id, c.paint || (c === race.player ? PLAYER_LIVERY[c.spec.id] : LIVERIES[c.id % LIVERIES.length]));
    this.ghost = null; if (ghost) { const g = add(CRAFTS[ghost.craft].id, ['#9fe8ff', '#ffffff']); g.material.transparent = true; g.material.opacity = 0.32; g.castShadow = false; g.userData.blob.visible = false; this.ghost = g; this.meshes.pop(); this.ghostMesh = g; }
  }
  paint(p) { repaint(this.meshes[this.race.crafts.indexOf(this.race.player)], p); }
  place(m, s, x, h, psi, roll, pitch, t, seed) {
    const f = this.T.frame(s, this.f), hv = 0.62 + h + Math.sin(t * 2.6 + seed) * 0.05, R = V(f.r), U = V(f.u).normalize(), Tn = V(f.t);
    const c = Math.cos(psi), sn = Math.sin(psi), F = Tn.clone().multiplyScalar(c).addScaledVector(R, sn), R2 = R.clone().multiplyScalar(c).addScaledVector(Tn, -sn);
    const B = m.matrix.makeBasis(R2, U, F.negate()); B.setPosition(f.p[0] + R.x * x + U.x * hv, f.p[1] + R.y * x + U.y * hv, f.p[2] + R.z * x + U.z * hv);
    const b = m.userData.blob; b.matrix.copy(B); b.matrix.setPosition(f.p[0] + R.x * x + U.x * 0.09, f.p[1] + R.y * x + U.y * 0.09, f.p[2] + R.z * x + U.z * 0.09); b.material.opacity = Math.max(0, 0.8 - h * 0.12) * (this.r.shadowMap.enabled ? 0.8 : 1); b.matrixWorldNeedsUpdate = true;
    ROT.makeRotationFromEuler(EU.set(pitch, 0, roll)); m.matrix.multiply(ROT); m.matrixWorldNeedsUpdate = true; m.updateMatrixWorld(true);
  }
  // A frozen image needs its light trails: they are drawn again from the positions of the moments before.
  trail(at) {
    this.ribbons.forEach((r) => r.reset()); for (let k = 45; k >= 0; k--) { const race = at(k), P = race.player, i = race.crafts.indexOf(P), m = this.meshes[i]; this.place(m, P.s, P.x, P.h, P.psi * 1.15 + P.steer * 0.05, P.vr, P.vp, this.t, i * 1.7); this.streak(P, m, true); }
  }
  streak(P, pm, on) { const e = pm.matrix.elements, U = new THREE.Vector3(e[4], e[5], e[6]); pm.userData.tips.forEach((p, i) => this.ribbons[i].push(new THREE.Vector3(...p).applyMatrix4(pm.matrix), U, 0.045, P.state === 'run' && on ? Math.max(0, P.v / 140 - 0.45) * (0.8 + (P.drifting ? 1.6 : 0) + (P.boost > 0 ? 1.5 : 0)) : 0)); }
  // One image on a canvas, always 1080 lines high whatever the screen resolution in use.
  snap(o) {
    const H = 1080, W = Math.round(Math.min(2400, H * innerWidth / innerHeight)); this.r.setSize(W, H, false); this.post.size(W, H, Math.max(2, this.q.msaa)); this.cam.aspect = W / H; this.cam.updateProjectionMatrix(); this.render(0, o);
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(this.r.domElement, 0, 0); this.resize(); return c;
  }
  render(dt, o = {}) { // o: {ghost, orbit, watch: machine to follow instead of the player's, race: recorded machines, cam: placed camera, still: frozen}
    this.t += dt; const t = this.t, race = o.race || this.race, P = o.watch || race.player, T = this.T, fix = o.orbit || o.cam; if (this.seen !== P) { this.seen = P; this.camPos = null; } this.uTime.value = t; this.props.update(t, dt); this.plumes.begin(t);
    race.crafts.forEach((c, i) => {
      const m = this.meshes[i]; m.visible = m.userData.blob.visible = c.state !== 'dead'; if (!m.visible) return;
      c.vr = (c.vr || 0) + ((-c.steer * (c.drifting ? 0.62 : 0.4) - (c.phi - c.psi) * 0.4) - (c.vr || 0)) * Math.min(1, dt * 9); c.vp = (c.vp || 0) + (Math.max(-0.2, Math.min(0.2, c.vh * 0.012)) - (c.vp || 0)) * Math.min(1, dt * 6);
      this.place(m, c.s, c.x, c.h, c.psi * 1.15 + c.steer * 0.05, c.vr, c.vp, t, i * 1.7); const U = m.userData.U, hot = c.boost > 0 ? 1 : c.pad > 0 ? 0.6 : 0; U.uGlow.value = 0.8 + hot; U.uHurt.value = c === P && c.hit > 0.7 ? 0.2 : 0;
      const pw = Math.min(1, c.v / 120); for (const j of m.userData.jets) this.plumes.add(m.matrix, j, 0.8 + pw * 2 + hot * 3.4 + Math.random() * 0.4, hot);
      if (c.scrape > 0.4 && c.v > 20) { const e = m.matrix.elements, sg = c.scrapeSide || 1; this.sparks.emit([e[12] + e[0] * sg * 2, e[13] + e[1] * sg * 2, e[14] + e[2] * sg * 2], [-e[8] * c.v * 0.6, 5, -e[10] * c.v * 0.6], 16, c === P ? 4 : 1, [3, 1.5, 0.5], 0.35); }
    });
    if (this.ghostMesh && this.ghost) { this.ghost.visible = !!o.ghost; if (o.ghost) this.place(this.ghost, ...o.ghost, 0, 0, t, 0); }
    this.plumes.end();
    race.crafts.forEach((c, i) => { if (c === P || !this.meshes[i].visible) return; const e = this.meshes[i].matrix.elements, q = this.cam.position; if (!o.orbit && !o.still && Math.hypot(e[12] - q.x, e[13] - q.y, e[14] - q.z) < (o.cam ? 4.5 : 7.5)) this.meshes[i].visible = false; });
    const pm = this.meshes[race.crafts.indexOf(P)];
    if (!o.still) this.streak(P, pm, this.camPos || fix);
    this.camera(dt, P, pm, o); this.sparks.update(dt);
    const vel = V(this.f2.t).multiplyScalar(P.v * (fix ? 0 : 1)); this.weather.update(dt, this.cam.position, vel);
    // shadow window follows the craft, snapped to texels to avoid crawling
    const f = T.frame(P.s + (fix ? 0 : 45), this.f3), tx = 190 / (this.q.shadow || 1024), c = V(f.p); const sr = SX.crossVectors(UPV, this.sd).normalize(), su = SY.crossVectors(this.sd, sr), a = Math.round(c.dot(sr) / tx) * tx, b = Math.round(c.dot(su) / tx) * tx, d = c.dot(this.sd); this.sun.target.position.set(0, 0, 0).addScaledVector(sr, a).addScaledVector(su, b).addScaledVector(this.sd, d); this.sun.position.copy(this.sun.target.position).addScaledVector(this.sd, 300);
    if (this.mood.storm) { this.nextFlash -= dt; if (this.nextFlash < 0) { this.flash = 1; this.nextFlash = 4 + Math.random() * 9; this.onThunder?.(); } } this.flash *= Math.exp(-dt * 7); const fl = this.flash * (0.6 + 0.4 * Math.sin(t * 50)); this.dome.material.uniforms.flash.value = fl; this.scene.environmentIntensity = this.mood.env * (1 + fl * 1.4);
    const u = this.post.comp.uniforms; u.speed.value = this.blurAmt * (fix ? 0 : Math.max(0, P.v / 150 - 0.55) * 1.1 + (P.boost > 0 ? 0.5 : 0)); u.crt.value = this.crt; u.time.value = t % 10; u.hurt.value = fix ? 0 : Math.max(P.hit > 0.4 ? P.hit * 0.14 : 0, P.shield < 25 && P.state === 'run' ? 0.12 + 0.08 * Math.sin(t * 7) : 0); u.expo.value = this.mood.night ? 1.12 : 0.9;
    this.r.info.reset(); this.post.render(this.scene, this.cam);
  }
  camera(dt, P, pm, o) {
    const T = this.T, C = this.cam, e = pm.matrix.elements, pos = new THREE.Vector3(e[12], e[13], e[14]);
    if (o.cam) { const q = o.cam; C.position.copy(q.p); C.up.copy(q.u); C.lookAt(q.l); C.fov = q.f; C.updateProjectionMatrix(); this.camPos = null; return; }
    if (o.orbit) { const a = o.orbit.a, d = o.orbit.d || 11, f = T.frame(P.s, this.f2), R = V(f.r), F = V(f.t), U = V(f.u); C.position.copy(pos).addScaledVector(R, Math.sin(a) * d).addScaledVector(F, Math.cos(a) * d).addScaledVector(U, o.orbit.h || 2.6); C.up.set(0, 1, 0); C.lookAt(pos.addScaledVector(C.up, o.orbit.ly || 0)); if (o.orbit.shift) C.translateX(o.orbit.shift); C.fov = o.orbit.fov || 42; C.updateProjectionMatrix(); this.camPos = null; return; }
    const M = [{ b: 10.2, h: 3.5, a: 24, l: 1.1, f: 64 }, { b: 14.5, h: 5.2, a: 26, l: 1, f: 60 }, { b: -1.6, h: 1.25, a: 40, l: 1.3, f: 74 }][this.camMode], back = M.b + (P.boost > 0 ? 1.4 : 0);
    const f = T.frame(P.s - back, this.f2), g = T.frame(P.s + M.a, this.f3), k = M.b < 0 ? 1 : 0.84; this.cx = (this.cx ?? P.x) + (P.x - (this.cx ?? P.x)) * Math.min(1, dt * (M.b < 0 ? 60 : 13)); if (!this.camPos) { this.cx = P.x; this.ch = P.h; this.up.set(...f.u); } this.camPos = true; this.ch += (Math.max(-3, P.h) - this.ch) * Math.min(1, dt * 8);
    const U = V(f.u); this.up.lerp(U, Math.min(1, dt * 9)).normalize(); C.position.copy(V(f.p)).addScaledVector(V(f.r), this.cx * k).addScaledVector(U, M.h + this.ch * 0.8);
    const L = V(g.p).addScaledVector(V(g.r), this.cx * 0.9 + P.psi * 5).addScaledVector(V(g.u), M.l + this.ch * 0.5);
    this.shake = Math.max(0, this.shake - dt * 2.4); const sh = this.shake * this.shake * 0.5 + (P.boost > 0 ? 0.035 : 0) + Math.max(0, P.v / 150 - 0.8) * 0.03; C.position.x += (Math.random() - 0.5) * sh; C.position.y += (Math.random() - 0.5) * sh; C.up.copy(this.up).addScaledVector(V(f.r), P.steer * 0.05).normalize(); C.lookAt(L);
    const want = M.f + Math.max(0, P.v / 140) * 13 + (P.boost > 0 ? 11 : 0); this.fov = (this.fov || want) + (want - (this.fov || want)) * Math.min(1, dt * 4); C.fov = this.fov; C.updateProjectionMatrix();
  }
  // Screen position above a machine, for name tags; null when out of sight.
  tag(c) { const m = this.meshes[this.race.crafts.indexOf(c)]; if (!m?.visible) return null; const e = m.matrix.elements, v = new THREE.Vector3(e[12] + e[4] * 2.6, e[13] + e[5] * 2.6, e[14] + e[6] * 2.6), d = v.distanceTo(this.cam.position); if (d > 260) return null; v.project(this.cam); return v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 ? [v.x, v.y, d] : null; }
  boom(P) { const i = this.race.crafts.indexOf(P), e = this.meshes[i].matrix.elements, o = [e[12], e[13], e[14]]; this.sparks.emit(o, [0, 16, 0], 60, 150, [4, 1.4, 0.3], 1.1); this.sparks.emit(o, [0, 8, 0], 26, 60, [1, 1.6, 2.4], 0.8); if (P === this.race.player) this.shake = 1.6; }
}
const ROT = new THREE.Matrix4(), EU = new THREE.Euler(), UPV = new THREE.Vector3(0, 1, 0.001), SX = new THREE.Vector3(), SY = new THREE.Vector3();

import * as THREE from 'three';
// Engine plumes, sparks and debris, wing-tip ribbons, streaking weather.
export class Plumes {
  constructor(scene, n) {
    const g = new THREE.BufferGeometry(), p = [], u = [], ix = []; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3, c = Math.cos(a), s = Math.sin(a), b = k * 4; for (const [x, z] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { p.push(x * c, x * s, z); u.push(x, z); } ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('hot', this.tint);
    // with multisampling uv can step just past its edge: keep pow() away from negatives, or some GPUs draw black
    this.t = { value: 0 }; const m = new THREE.ShaderMaterial({ uniforms: { t: this.t }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'attribute float hot; varying vec2 vUv; varying float vH; void main(){ vUv=uv; vH=hot; gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vUv; varying float vH; uniform float t; void main(){ float y=clamp(vUv.y,0.,1.), q=1.-y; float e=1.-smoothstep(0.,1.-y*.75,abs(vUv.x)); float d=.75+.25*sin(y*30.-t*60.); float f=e*e*pow(q,1.6)*d; vec3 c=mix(vec3(.25,.9,2.2),vec3(3.,1.1,.25),vH); gl_FragColor=vec4(c*f*1.5+vec3(1.6)*pow(e,6.)*pow(q,4.),1.); }' });
    this.mesh = new THREE.InstancedMesh(g, m, n); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh); this.i = 0; this.O = new THREE.Object3D(); this.M = new THREE.Matrix4();
  }
  begin(t) { this.i = 0; this.t.value = t; }
  add(world, [x, y, z, r], len, hot) { const O = this.O; O.position.set(x, y, z); O.scale.set(r, r, len); O.updateMatrix(); this.M.multiplyMatrices(world, O.matrix); this.mesh.setMatrixAt(this.i, this.M); this.tint.setX(this.i++, hot); }
  end() { this.mesh.count = this.i; this.mesh.instanceMatrix.needsUpdate = true; this.tint.needsUpdate = true; }
}
export class Sparks {
  constructor(scene, n = 420) {
    this.n = n; this.k = 0; this.p = new Float32Array(n * 6); this.v = new Float32Array(n * 3); this.l = new Float32Array(n); this.c = new Float32Array(n * 6);
    const g = new THREE.BufferGeometry(); this.pa = new THREE.BufferAttribute(this.p, 3); this.ca = new THREE.BufferAttribute(this.c, 3); g.setAttribute('position', this.pa); g.setAttribute('color', this.ca);
    this.m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); this.m.frustumCulled = false; scene.add(this.m); this.col = new Float32Array(n * 3); this.hd = new Float32Array(n * 3);
  }
  emit(o, base, spread, count, col, life = 0.6) { for (let i = 0; i < count; i++) { const k = this.k = (this.k + 1) % this.n; for (let q = 0; q < 3; q++) { this.hd[k * 3 + q] = o[q] + (Math.random() - 0.5) * 0.4; this.v[k * 3 + q] = base[q] + (Math.random() - 0.5) * spread; this.col[k * 3 + q] = col[q]; } this.l[k] = life * (0.4 + Math.random()); } }
  update(dt) { for (let k = 0; k < this.n; k++) { const a = k * 6, b = k * 3; if (this.l[k] <= 0) { this.c.fill(0, a, a + 6); continue; } this.l[k] -= dt; this.v[b + 1] -= 32 * dt; const f = Math.max(0, Math.min(1, this.l[k] * 3)); for (let q = 0; q < 3; q++) { this.hd[b + q] += this.v[b + q] * dt; this.p[a + q] = this.hd[b + q]; this.p[a + 3 + q] = this.hd[b + q] - this.v[b + q] * 0.022; this.c[a + q] = this.col[b + q] * f; this.c[a + 3 + q] = 0; } } this.pa.needsUpdate = this.ca.needsUpdate = true; }
}
export class Ribbon {
  constructor(scene, color, n = 46) {
    this.n = n; this.p = new Float32Array(n * 6); const a = new Float32Array(n * 2), ix = []; for (let i = 0; i < n; i++) { a[i * 2] = a[i * 2 + 1] = 1 - i / (n - 1); if (i) { const b = i * 2; ix.push(b - 2, b - 1, b, b, b - 1, b + 1); } }
    const g = new THREE.BufferGeometry(); this.pa = new THREE.BufferAttribute(this.p, 3); g.setAttribute('position', this.pa); g.setAttribute('a', new THREE.BufferAttribute(a, 1)); g.setIndex(ix); this.k = { value: 0 };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(color) }, k: this.k }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'attribute float a; varying float v; void main(){ v=a; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; uniform vec3 c; uniform float k; void main(){ gl_FragColor=vec4(c*v*v*k,1.); }' })); this.m.frustumCulled = false; this.m.renderOrder = 4; scene.add(this.m); this.hist = [];
  }
  push(p, u, w, k) { const h = this.hist; h.unshift([p.x, p.y, p.z, u.x * w, u.y * w, u.z * w]); if (h.length > this.n) h.pop(); for (let i = 0; i < this.n; i++) { const q = h[Math.min(i, h.length - 1)], b = i * 6; for (let j = 0; j < 3; j++) { this.p[b + j] = q[j] - q[j + 3]; this.p[b + 3 + j] = q[j] + q[j + 3]; } } this.pa.needsUpdate = true; this.k.value = k; }
  reset() { this.hist.length = 0; }
}
export class Weather { // particles in a box that wraps around the camera
  constructor(scene, mood) {
    const kind = mood.rain ? 'rain' : mood.ember ? 'ember' : mood.snow ? 'snow' : mood.dust ? 'dust' : mood.leaves ? 'leaves' : 'air', n = { rain: 1500, ember: 420, snow: 900, dust: 260, leaves: 220, air: 150 }[kind], p = new Float32Array(n * 6), e = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const q = [Math.random(), Math.random(), Math.random()]; p.set(q, i * 6); p.set(q, i * 6 + 3); e[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    const c = { rain: [0.55, 0.7, 0.85, 0.3], ember: [3.4, 1.1, 0.25, 0.85], snow: [1, 1, 1, 0.8], dust: [1, 0.8, 0.55, 0.32], leaves: [1, 0.55, 0.16, 0.8], air: [1, 1, 1, 0.26] }[kind]; this.fall = new THREE.Vector3(3, { rain: -44, ember: 3.2, snow: -5, dust: -0.5, leaves: -2.4, air: 0 }[kind], 2); this.min = { rain: 0.026, ember: 0.011, snow: 0.012, dust: 0.01, leaves: 0.03, air: 0.012 }[kind];
    this.u = { o: { value: new THREE.Vector3() }, d: { value: new THREE.Vector3() }, c: { value: new THREE.Vector4(...c) }, cp: { value: new THREE.Vector3() } }; this.off = new THREE.Vector3(); this.last = new THREE.Vector3();
    this.m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: 'attribute float e; uniform vec3 o,d,cp; varying float a; void main(){ vec3 b=vec3(90.,46.,90.); vec3 q=mod(position*b+o-cp,b)-b*.5; float r=length(q); a=smoothstep(45.,18.,r)*smoothstep(3.,9.,r); gl_Position=projectionMatrix*viewMatrix*vec4(cp+q+d*e,1.); }', fragmentShader: 'uniform vec4 c; varying float a; void main(){ gl_FragColor=vec4(c.rgb,c.a*a); }' })); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m);
  }
  update(dt, cam, vel) { this.off.addScaledVector(this.fall, dt); this.u.o.value.copy(this.off); this.u.cp.value.copy(cam); this.u.d.value.copy(vel).sub(this.fall).multiplyScalar(this.min); }
}

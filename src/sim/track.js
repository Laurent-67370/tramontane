// A circuit is a closed spline sampled every ~4 m. Each sample carries a full
// frame (tangent, up, right), so craft live in "track space": s along the
// road, x across it, h above it. Rolls and banking then come for free.
export const DS = 4;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function catmull(p0, p1, p2, p3, t) { // centripetal, avoids cusps on uneven points
  const d = (a, b) => Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])) || 1e-4;
  const t0 = 0, t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3), u = t1 + (t2 - t1) * t;
  const L = (a, b, ta, tb) => a.map((v, i) => (v * (tb - u) + b[i] * (u - ta)) / (tb - ta));
  const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3);
  return L(L(A1, A2, t0, t2), L(A2, A3, t1, t3), t1, t2);
}

export class Track {
  constructor(def) {
    this.def = def;
    const y0 = Math.min(...def.points.map((q) => q[2]));
    const P = (def.rev ? [def.points[0], ...def.points.slice(1).reverse()] : def.points).map(([x, z, y]) => [x * 100, y0 + (y - y0) * 1.9, z * 100]), n = P.length;
    const raw = [];
    for (let i = 0; i < n; i++) for (let k = 0; k < 60; k++) {
      raw.push(catmull(P[(i + n - 1) % n], P[i], P[(i + 1) % n], P[(i + 2) % n], k / 60));
    }
    let pts = resample(raw, DS);
    // Fair the line: average out curvature spikes the spline leaves at knots.
    for (let it = 0; it < 60; it++) {
      const m = pts.length;
      pts = pts.map((p, i) => {
        const a = pts[(i + m - 3) % m], b = pts[(i + 3) % m];
        return p.map((v, k) => v * 0.5 + (a[k] + b[k]) * 0.25);
      });
    }
    pts = resample(pts, DS);
    const N = this.n = pts.length;
    this.ds = this.length = 0;
    for (let i = 0; i < N; i++) this.length += dist(pts[i], pts[(i + 1) % N]);
    this.ds = this.length / N;
    const F = () => new Float32Array(N * 3), f = () => new Float32Array(N);
    this.p = F(); this.t = F(); this.u = F(); this.r = F();
    this.k = f(); this.half = f(); this.gap = new Uint8Array(N); this.open = new Uint8Array(N);
    this.repair = new Uint8Array(N); this.rough = new Int8Array(N); this.roll = f();
    const k0 = f();
    for (let i = 0; i < N; i++) {
      const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N];
      const t = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      this.p.set(pts[i], i * 3); this.t.set(t, i * 3);
    }
    for (let i = 0; i < N; i++) {
      const a = ((i + N - 1) % N) * 3, b = ((i + 1) % N) * 3, T = this.t;
      // signed heading change per metre; positive turns right
      const cross = T[a] * T[b + 2] - T[a + 2] * T[b];
      k0[i] = cross / (2 * this.ds);
    }
    const kb = blur(k0, 3); this.k.set(kb);
    const bank = blur(k0, 14);
    const frac = (a) => ((a % 1) + 1) % 1 * N;
    const range = (at, len, fn) => { const i0 = Math.round(frac(at)), c = Math.round(len / this.ds); for (let j = 0; j <= c; j++) fn((i0 + j) % N, j / c); };
    const hw = def.half || 17; this.half.fill(hw);
    this.pads = []; this.ramps = [];
    // The other way round, a stretch begins where it used to end, and left becomes right. A roll keeps its sign.
    this.features = (def.features || []).map((e) => (def.rev ? { ...e, at: 1 - e.at - (e.len || 0) / this.length, x: -(e.x || 0), side: -(e.side || 1) } : e));
    for (const e of this.features) {
      if (e.type === 'narrow') range(e.at, e.len, (i, q) => { this.half[i] = hw - (hw - e.half) * smooth(0, 0.2, q) * smooth(1, 0.8, q); });
      if (e.type === 'roll') range(e.at, e.len, (i, q) => { this.roll[i] = (e.dir || 1) * 2 * Math.PI * smooth(0, 1, q); });
      if (e.type === 'gap') { range(e.at, e.len, (i) => { this.gap[i] = 1; }); this.ramps.push({ s: frac(e.at) * this.ds - 14 }); }
      if (e.type === 'open') range(e.at, e.len, (i) => { this.open[i] = 1; });
      if (e.type === 'repair') range(e.at, e.len, (i) => { this.repair[i] = 1; });
      if (e.type === 'rough') range(e.at, e.len, (i) => { this.rough[i] = e.side || 1; });
      if (e.type === 'pad') this.pads.push({ s: frac(e.at) * this.ds, x: (e.x || 0) * hw });
    }
    for (let i = 0; i < N; i++) {
      const j = i * 3, T = [this.t[j], this.t[j + 1], this.t[j + 2]];
      const R0 = norm([-T[2], 0, T[0]]), U0 = cross3(R0, T);
      const a = clamp(bank[i] * 70, -0.62, 0.62) + this.roll[i], c = Math.cos(a), s = Math.sin(a);
      for (let q = 0; q < 3; q++) { this.u[j + q] = U0[q] * c + R0[q] * s; this.r[j + q] = R0[q] * c - U0[q] * s; }
    }
    this.cell = 40; this.grid = new Map();
    for (let i = 0; i < N; i++) {
      const key = this.key(this.p[i * 3], this.p[i * 3 + 2]);
      if (!this.grid.has(key)) this.grid.set(key, []); this.grid.get(key).push(i);
    }
  }
  key(x, z) { return Math.floor(x / 40) * 10007 + Math.floor(z / 40); }
  wrap(s) { s %= this.length; return s < 0 ? s + this.length : s; }
  idx(s) { return Math.floor(this.wrap(s) / this.ds) % this.n; }
  curv(s) { const q = this.wrap(s) / this.ds, i = Math.floor(q) % this.n, f = q - Math.floor(q); return this.k[i] * (1 - f) + this.k[(i + 1) % this.n] * f; }
  // Interpolated frame; `o` receives p,t,u,r arrays.
  frame(s, o) {
    const q = this.wrap(s) / this.ds, i = Math.floor(q) % this.n, f = q - Math.floor(q), a = i * 3, b = ((i + 1) % this.n) * 3;
    for (let k = 0; k < 3; k++) {
      o.p[k] = this.p[a + k] * (1 - f) + this.p[b + k] * f;
      o.t[k] = this.t[a + k] * (1 - f) + this.t[b + k] * f;
      o.u[k] = this.u[a + k] * (1 - f) + this.u[b + k] * f;
      o.r[k] = this.r[a + k] * (1 - f) + this.r[b + k] * f;
    }
    return o;
  }
  // Calls fn(index, distance²) for samples within `rad` metres (plan view).
  near(x, z, rad, fn) {
    const c = Math.ceil(rad / 40), cx = Math.floor(x / 40), cz = Math.floor(z / 40), r2 = rad * rad;
    for (let i = -c; i <= c; i++) for (let j = -c; j <= c; j++) {
      const l = this.grid.get((cx + i) * 10007 + cz + j); if (!l) continue;
      for (const q of l) { const dx = this.p[q * 3] - x, dz = this.p[q * 3 + 2] - z, d = dx * dx + dz * dz; if (d < r2) fn(q, d); }
    }
  }
}
export const newFrame = () => ({ p: [0, 0, 0], t: [0, 0, 0], u: [0, 0, 0], r: [0, 0, 0] });
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function blur(a, r) {
  const n = a.length, o = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0, w = 0; for (let j = -r; j <= r; j++) { const q = r + 1 - Math.abs(j); s += a[(i + j + n) % n] * q; w += q; } o[i] = s / w; }
  return o;
}
function resample(raw, step) {
  const n = raw.length, cum = [0];
  for (let i = 0; i < n; i++) cum.push(cum[i] + dist(raw[i], raw[(i + 1) % n]));
  const L = cum[n], m = Math.round(L / step), out = [];
  for (let i = 0, j = 0; i < m; i++) {
    const d = (i * L) / m; while (cum[j + 1] < d) j++;
    const f = (d - cum[j]) / (cum[j + 1] - cum[j] || 1), a = raw[j], b = raw[(j + 1) % n];
    out.push(a.map((v, k) => v + (b[k] - v) * f));
  }
  return out;
}

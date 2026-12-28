import * as THREE from 'three'; import { newFrame } from '../sim/track.js';
// The last seconds of a race, kept image by image: they feed the slow motion of the finish and the photo.
const K = ['s', 'x', 'h', 'psi', 'phi', 'steer', 'v', 'vh', 'boost', 'pad', 'scrape', 'side', 'drift', 'dead'], N = K.length, CAP = 480, HZ = 1 / 62;
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class Recorder {
  constructor() { this.n = 0; this.t = new Float64Array(CAP); }
  reset(race) { this.race = race; this.n = 0; const z = CAP * N * race.crafts.length; if (this.d?.length !== z) this.d = new Float32Array(z); this.puppets = race.crafts.map((c) => ({ id: c.id, spec: c.spec, hit: 0, shield: 100 })); this.me = race.crafts.indexOf(race.player); }
  at(k) { return ((this.n > CAP ? this.n : 0) + k) % CAP; } // k-th kept image, the oldest first
  get size() { return Math.min(this.n, CAP); }
  get from() { return this.t[this.at(0)]; }
  get to() { return this.t[this.at(this.size - 1)]; }
  push(race) {
    if (race !== this.race) this.reset(race); const t = race.t, P = race.player; if (t < 0) return;
    if (this.n) { const l = this.to, d = Math.abs(P.s - this.d[(this.at(this.size - 1) * race.crafts.length + this.me) * N]); if (t >= l && t - l < HZ) return; if (t < l || t - l > 0.6 || (d > 90 && d < race.track.length - 90)) this.n = 0; } // a jump: start again
    const w = this.n++ % CAP, D = this.d; this.t[w] = t;
    race.crafts.forEach((c, i) => { const o = (w * race.crafts.length + i) * N; D[o] = c.s; D[o + 1] = c.x; D[o + 2] = c.h; D[o + 3] = c.psi; D[o + 4] = c.phi; D[o + 5] = c.steer; D[o + 6] = c.v; D[o + 7] = c.vh; D[o + 8] = c.boost > 0; D[o + 9] = c.pad > 0; D[o + 10] = c.scrape; D[o + 11] = c.scrapeSide || 0; D[o + 12] = !!c.drifting; D[o + 13] = c.state === 'dead'; });
  }
  // Last moment at which the player's machine can still be seen.
  get seen() { let k = this.size - 1; while (k > 0 && this.d[(this.at(k) * this.race.crafts.length + this.me) * N + 13]) k--; return this.t[this.at(k)]; }
  // The race as it was at time t. `still`: machines take their attitude at once, for a frozen image.
  sample(t, still) {
    let a = 0, b = this.size - 1; while (b - a > 1) { const m = (a + b) >> 1; if (this.t[this.at(m)] <= t) a = m; else b = m; } const A = this.at(a), B = this.at(b), C = this.puppets.length, L = this.race.track.length, D = this.d, f = b > a ? clamp((t - this.t[A]) / (this.t[B] - this.t[A]), 0, 1) : 0;
    this.puppets.forEach((p, i) => {
      const o = (A * C + i) * N, q = (B * C + i) * N, g = (k) => D[o + k] + (D[q + k] - D[o + k]) * f; let ds = D[q] - D[o]; if (ds < -L / 2) ds += L; else if (ds > L / 2) ds -= L; if (Math.abs(ds) > 40) ds = 0;
      p.s = (D[o] + ds * f + L) % L; p.x = g(1); p.h = g(2); p.psi = g(3); p.phi = g(4); p.steer = g(5); p.v = g(6); p.vh = g(7); p.boost = D[o + 8]; p.pad = D[o + 9]; p.scrape = D[o + 10]; p.scrapeSide = D[o + 11]; p.drifting = !!D[o + 12]; p.state = D[o + 13] ? 'dead' : 'run';
      if (still) { p.vr = -p.steer * (p.drifting ? 0.62 : 0.4) - (p.phi - p.psi) * 0.4; p.vp = clamp(p.vh * 0.012, -0.2, 0.2); }
    });
    return { crafts: this.puppets, player: this.puppets[this.me] };
  }
}
const f1 = newFrame(), f2 = newFrame();
const axes = (T, s, f) => { T.frame(s, f); return { p: V(f.p), r: V(f.r), u: V(f.u).normalize(), t: V(f.t) }; };
const hull = (T, c) => { const q = axes(T, c.s, f1); q.c = q.p.clone().addScaledVector(q.r, c.x).addScaledVector(q.u, 0.8 + c.h); return q; };
// Camera turning around a machine: a = angle (0 ahead), e = elevation, d = distance.
export function around(T, c, { a, e, d }, land) {
  const q = hull(T, c), k = Math.cos(e) * d, p = q.c.clone().addScaledVector(q.t, Math.cos(a) * k).addScaledVector(q.r, Math.sin(a) * k).addScaledVector(q.u, Math.sin(e) * d); if (land) p.y = Math.max(p.y, land.ground(p.x, p.z) + 0.8);
  return { p, l: q.c, u: q.u, f: 42 };
}
// The finish seen by three cameras, slower and slower. t: moment of the finish.
export class Finale {
  constructor(rec, t) {
    this.rec = rec; this.T = rec.race.track; this.t = Math.max(rec.from, t - 3.6); const end = Math.min(rec.to, t + 1), P = (q) => { // where the machine is, and the side with the fewest rivals in front of it
      const r = rec.sample(clamp(q, rec.from, rec.to)), c = r.player, L = this.T.length; let n = -c.x / 50; for (const o of r.crafts) { const d = Math.abs(o.s - c.s); if (o !== c && o.state !== 'dead' && Math.min(d, L - d) < 30) n -= Math.sign(o.x - c.x); }
      return { s: c.s, x: c.x, sg: n < 0 ? -1 : 1 };
    };
    const spot = (q, ahead, side, h) => { const { s, sg } = P(q), f = axes(this.T, s + ahead, f2), half = this.T.half[this.T.idx(s + ahead)]; return { p: f.p.addScaledVector(f.r, sg * (half - side)).addScaledVector(f.u, h), u: f.u }; };
    const cut = t - 1.75, slow = t - 0.45, sg = P(slow).x > 0 ? -1 : 1; // the camera stays on the side of the track that has room
    this.shots = [{ to: cut, k: 0.8, spot: spot(cut - 0.75, 0, 1.4, 3.4) }, { to: slow, k: 0.5, ride: (g) => ({ a: sg * (0.55 + g * 1.05), e: 0.16, d: 10 - g * 2.2 }) }, { to: end, k: 0.3, spot: spot(t, 16, 1.6, 2.6) }].filter((s) => s.to > this.t + 0.15); this.i = 0; this.t0 = this.t;
  }
  static ready(rec, t) { return rec.size > 30 && t - rec.from > 1.2 && t <= rec.to; }
  get shot() { return this.shots[this.i]; }
  // Advances by dt seconds of the player's time; null once over.
  step(dt) {
    if (!this.shot) return null; this.dt = dt * this.shot.k; this.t += this.dt; this.cut = false; if (this.t >= this.shot.to) { this.i++; this.t0 = this.t; this.cut = true; if (!this.shot) return null; }
    return this.view();
  }
  view() {
    const race = this.rec.sample(this.t), c = race.player, S = this.shot; if (S.ride) return { race, cam: around(this.T, c, S.ride((this.t - this.t0) / (S.to - this.t0))) };
    const l = hull(this.T, c).c, d = l.distanceTo(S.spot.p); return { race, cam: { ...S.spot, l, f: clamp(Math.atan(6.5 / d) * 114.6, 15, 62) } };
  }
}

import { newFrame } from './track.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Metres per second; the HUD shows KMH × this.
export const KMH = 7.2;
export const CRAFTS = [
  { id: 'mistral', top: 140, accel: 40, turn: 1.18, grip: 6.5, shield: 100, bars: [3, 3, 4, 3, 3] },
  { id: 'sirocco', top: 145, accel: 31, turn: 1.1, grip: 5.2, shield: 118, bars: [4, 2, 3, 4, 3] },
  { id: 'zephyr', top: 135.5, accel: 54, turn: 1.3, grip: 8, shield: 76, bars: [2, 5, 5, 2, 3] },
  { id: 'boree', top: 150, accel: 25, turn: 1.0, grip: 4.4, shield: 108, bars: [5, 1, 2, 4, 3] },
  // to unlock; never given to the bots. `breath`: how fast the Breath charges (1 for the others)
  { id: 'alize', top: 140, accel: 36, turn: 1.14, grip: 6, shield: 88, breath: 1.5, bars: [3, 3, 3, 2, 5] },
];
export const BOTS = 4; // the first ones, flown by the rivals

export class Craft {
  constructor(track, spec, o = {}) {
    Object.assign(this, { track, spec, ai: null, s: 0, x: 0, h: 0, vh: 0, v: 0, psi: 0, phi: 0, steer: 0, lap: 0, shield: spec.shield, souffle: 1, boost: 0, pad: 0, state: 'run', timer: 0, drafting: false, drifting: false, scrape: 0, hit: 0, total: 0, time: 0, laps: [], rank: 0, events: [], invuln: 0, padAt: -1, assist: 0.55 }, o);
    this.f = newFrame();
  }
  get progress() { return this.lap * this.track.length + this.s; }
  emit(type, v = 0) { if (this.events.length < 24) this.events.push({ type, v }); }

  tryBoost() {
    if (this.state !== 'run' || this.souffle < 1 || this.boost > 0.3) return false;
    this.souffle -= 1; this.boost = 1.9; this.emit('boost'); return true;
  }
  damage(d) {
    if (this.invuln > 0) return;
    this.shield -= d;
    if (this.shield <= 0) { this.shield = 0; this.state = 'dead'; this.timer = 0; this.emit('explode'); }
  }
  // input: {steer -1..1, gas 0..1, drift bool}
  step(dt, input) {
    const T = this.track, S = this.spec;
    this.hit = Math.max(0, this.hit - dt * 3); this.invuln = Math.max(0, this.invuln - dt); this.scrape = Math.max(0, this.scrape - dt * 8);
    if (this.state === 'dead') { this.timer += dt; this.v *= Math.exp(-2 * dt); this.advance(this.v * dt); return; }
    if (this.state === 'fall') {
      this.timer += dt; this.vh -= 45 * dt; this.h += this.vh * dt; this.advance(this.v * dt); this.v *= Math.exp(-0.8 * dt); this.x += this.v * Math.sin(this.phi) * dt;
      if (this.timer > 1.1) this.respawn();
      return;
    }
    const i = T.idx(this.s), k = T.curv(this.s), half = T.half[i], air = this.h > 0.6;
    const side = T.rough[i], rough = !air && side && this.x * side > 0;
    this.steer += (clamp(input.steer, -1, 1) - this.steer) * Math.min(1, dt * 11);
    const st = this.steer, moving = this.v > 25;
    this.drifting = !!input.drift && Math.abs(st) > 0.25 && moving && !air;
    const braking = input.drift && !this.drifting;

    // --- speed
    this.boost = Math.max(0, this.boost - dt); this.pad = Math.max(0, this.pad - dt);
    let vt = S.top * (0.9 + 0.1 * Math.min(1, this.shield / 30)) * (this.mul || 1);
    if (this.boost > 0) vt *= 1.27; if (this.pad > 0) vt *= 1.14; if (this.drafting) vt *= 1.05;
    if (rough) vt *= 0.72;
    let a;
    if (this.v > vt) a = -(this.v - vt) * (rough ? 1.6 : 0.8);
    else a = S.accel * (this.boost > 0 ? 2.6 : this.pad > 0 ? 2 : 1) * input.gas * (1.04 - (this.v / vt) ** 2);
    if (!input.gas) a -= 14;
    if (braking) a -= 62;
    a -= Math.abs(st) * this.v * (this.drifting ? 0.12 : 0.035);
    a -= 9 * T.t[i * 3 + 1];
    this.v = Math.max(0, this.v + a * dt);

    // --- heading, relative to the road
    const ds = (this.v * Math.cos(this.phi) * dt) / Math.max(0.3, 1 - k * this.x);
    const yaw = st * S.turn * (this.drifting ? 1.6 : 1) * (1.08 - 0.22 * this.v / S.top) * Math.min(1, this.v / 40);
    const turnIn = k * ds * (1 - this.assist * 0.62);
    this.psi += yaw * dt - turnIn; this.phi -= turnIn;
    if (Math.abs(st) < 0.12) this.psi -= this.psi * Math.min(1, dt * (1 + 2.4 * this.assist));
    this.psi = clamp(this.psi, -0.85, 0.85);
    const grip = S.grip * (this.drifting ? 0.5 : 1) * (rough ? 0.55 : 1) * (air ? 0.5 : 1);
    this.phi += (this.psi - this.phi) * (1 - Math.exp(-grip * dt));
    this.x += this.v * Math.sin(this.phi) * dt;
    if (this.drifting) this.gain(0.3 * dt * Math.min(1, Math.abs(st) + 0.2));

    // --- edges
    const lim = half - 1.9;
    if (Math.abs(this.x) > lim) {
      const sg = Math.sign(this.x);
      if (T.open[i] || T.gap[i]) { if (Math.abs(this.x) > half + 0.8 && this.h < 3) this.fall(); }
      else {
        const imp = Math.max(0, this.v * Math.sin(this.phi) * sg);
        this.x = sg * lim;
        if (imp > 7) { this.emit('wall', imp); this.damage(imp * 0.28); this.v *= 1 - Math.min(0.3, imp / 150); this.hit = 1; }
        else { this.damage(5 * dt); this.v -= this.v * 0.18 * dt; }
        this.scrape = 1; this.scrapeSide = sg;
        if (this.phi * sg > 0) this.phi *= -0.25; if (this.psi * sg > 0) this.psi *= Math.exp(-14 * dt);
        this.psi -= sg * 0.5 * dt;
      }
    }

    // --- height, ramps, gaps
    const before = this.s; const lap = this.advance(ds);
    const passed = (s) => { let d = s - before; if (d < 0) d += T.length; return d >= 0 && d < ds + 1e-3; };
    for (const r of T.ramps) if (passed(r.s) && !air) { this.vh = 17; this.h = 0.1; this.emit('jump'); }
    for (const p of T.pads) if (passed(p.s) && Math.abs(this.x - p.x) < 5.2 && this.h < 2) { this.pad = 1; this.emit('pad'); }
    if (this.h > 0 || this.vh > 0) {
      this.vh -= 34 * dt; this.h += this.vh * dt;
      if (this.h <= 0) {
        if (T.gap[T.idx(this.s)]) this.fall();
        else { this.h = 0; if (this.vh < -6) this.emit('land', -this.vh); this.vh = 0; }
      }
    } else if (T.gap[T.idx(this.s)]) this.fall();
    if (T.repair[i] && !air && this.shield < S.shield) { this.shield = Math.min(S.shield, this.shield + 34 * dt); this.repairing = true; } else this.repairing = false;
    return lap;
  }
  gain(v) { const b = Math.floor(this.souffle); this.souffle = Math.min(3, this.souffle + v * (this.spec.breath || 1)); if (Math.floor(this.souffle) > b) this.emit('charge'); }
  fall() { if (this.state !== 'run') return; this.state = 'fall'; this.timer = 0; this.vh = Math.min(this.vh, -2); this.emit('fall'); }
  respawn() {
    const T = this.track; let i = T.idx(this.s), n = 0;
    while ((T.gap[i] || T.open[i]) && n++ < T.n) i = (i + 1) % T.n;
    this.advance(n * T.ds); this.x = 0; this.h = 3; this.vh = 0; this.psi = this.phi = 0; this.v = 45; this.state = 'run'; this.invuln = 0;
    this.damage(18); this.invuln = 1.5; if (this.state === 'run') this.emit('respawn');
  }
  advance(ds) { this.s += ds; if (this.s >= this.track.length) { this.s -= this.track.length; this.lap++; this.lapped = true; return true; } return false; }
}

// Shared driver: used by rivals, the attract mode and the automated playtests.
export function drive(c, d, dt, others) {
  const T = c.track, look = Math.max(20, c.v * 0.55);
  let worst = 0, mean = 0;
  for (let j = 0; j < 7; j++) { const k = T.curv(c.s + c.v * 0.22 * j); if (Math.abs(k) > worst) worst = Math.abs(k); mean += k / 7; }
  const i = T.idx(c.s + look), half = T.half[i] - 3.5;
  let want = d.lane * half * 0.55 + clamp(mean * 90, -0.6, 0.6) * half; // drift towards the inside
  if (T.rough[i]) want = -T.rough[i] * half * 0.5;
  for (const p of T.pads) { let g = p.s - c.s; if (g < 0) g += T.length; if (g < c.v * 1.3 && d.skill > 0.45) want = p.x; }
  if (others) for (const o of others) {
    if (o === c || o.state !== 'run') continue;
    let g = o.s - c.s; if (g < -T.length / 2) g += T.length;
    if (g > 0 && g < 34 && Math.abs(o.x - c.x) < 4.5 && o.v < c.v + 2) want += (c.x >= o.x ? 1 : -1) * 6;
  }
  want = clamp(want, -half, half);
  d.want += (want - d.want) * Math.min(1, dt * 2.5);
  const k = T.curv(c.s + c.v * 0.1), S = c.spec;
  const yawMax = S.turn * (1.08 - 0.22 * c.v / S.top);
  const phiT = clamp((d.want - c.x) / look, -0.3, 0.3);
  const ff = (k * c.v * (1 - c.assist * 0.62)) / yawMax;
  const steer = clamp(ff + (phiT - c.psi) * 3.4, -1, 1);
  const safe = (1.42 * S.turn / 1.15) / Math.max(1e-4, worst * (1 - c.assist * 0.5));
  const over = c.v - safe * (0.92 + 0.12 * d.skill);
  if (c.boost <= 0 && worst < 0.0035 && c.souffle >= 1 && c.lap + c.s / T.length > 0.2) { d.wait -= dt; if (d.wait < 0) { c.tryBoost(); d.wait = 1 + (1 - d.skill) * 9 * d.rnd(); } }
  return { steer, gas: over > 0 ? 0 : 1, drift: over > 14 || Math.abs(ff) > 0.95 };
}

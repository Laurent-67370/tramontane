import { Craft, CRAFTS, drive } from './craft.js';
export const FIELD = 20;
export const POINTS = [25, 20, 16, 13, 11, 9, 7, 6, 5, 4, 3, 2, 1];
export const STEP = 1 / 120;
export const rng = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// difficulty: how fast rivals run compared with their machine's real limits
const LEVELS = [{ base: 0.8, spread: 0.13 }, { base: 0.88, spread: 0.105 }, { base: 0.925, spread: 0.085 }];

export class Race {
  // mode: 'race' | 'trial' | 'demo'
  constructor(track, o = {}) {
    this.track = track; this.mode = o.mode || 'race'; this.laps = o.laps || 3; this.level = o.level ?? 0;
    this.rnd = rng(o.seed || 7); this.t = -3.6; this.acc = 0; this.over = false; this.finishers = 0;
    this.crafts = [];
    const n = this.mode === 'trial' ? 1 : (o.field || FIELD), slot = this.mode === 'trial' ? 0 : (o.grid ?? n - 1);
    const lv = LEVELS[this.level];
    const order = [...Array(n - 1).keys()];
    for (let g = 0; g < n; g++) {
      const me = g === slot, id = me ? 0 : order.shift() + 1;
      const c = new Craft(track, CRAFTS[me ? (o.craft || 0) : (id + g) % 4], { id, s: track.length - 14 - g * 9, lap: -1, x: (g % 2 ? 1 : -1) * Math.min(7, track.half[0] * 0.45) });
      if (!me || this.mode === 'demo') {
        const q = 1 - g / n;
        c.ai = { lane: this.rnd() * 2 - 1, skill: this.level * 0.3 + q * 0.4, want: c.x, wait: 2 + this.rnd() * 8, rnd: this.rnd };
        c.base = me ? 1 : lv.base + lv.spread * q; c.assist = 0.75;
      } else c.assist = o.assist ?? 0.55;
      this.crafts.push(c); if (me) this.player = c;
    }
    this.rankAll();
  }
  update(dt, input) {
    this.acc = Math.min(this.acc + dt, 0.1); let n = 0;
    while (this.acc >= STEP) { this.acc -= STEP; this.tick(STEP, input); n++; }
    return n;
  }
  tick(dt, input) {
    const was = this.t; this.t += dt;
    if (this.t < 0) { if (Math.ceil(was / 1) !== Math.ceil(this.t / 1) && this.t > -3) this.player.emit('count', Math.ceil(-this.t)); return; }
    if (was < 0) this.player.emit('go');
    const P = this.player, L = this.track.length;
    for (const c of this.crafts) {
      let inp;
      if (c.ai || c.done) {
        const a = c.ai || (c.ai = { lane: 0, skill: 0.5, want: c.x, wait: 99, rnd: this.rnd });
        inp = drive(c, a, dt, this.crafts);
        if (c !== P) { // gentle elastic so the pack stays in sight without cheating at the front
          const gap = (c.progress - P.progress) / 1000;
          c.mul = c.base * (1 - Math.max(-0.05, Math.min(0.05, gap * 0.05)));
          if (c.done) inp.gas = Math.min(inp.gas, 0.8);
        }
      } else inp = input;
      const lap = c.step(dt, inp);
      if (lap && !c.done) {
        if (c.lap > 0) { const lt = this.t - c.time; c.laps.push(lt); c.time = this.t; c.gain(0.5); c.emit('lap', lt); if (c.lap === this.laps - 1) c.emit('last'); }
        if (c.lap >= this.laps) { c.done = true; c.total = this.t; c.place = ++this.finishers; c.emit('finish', c.place); }
      }
    }
    this.draft(dt); this.collide(); this.rankAll();
    if (!this.over && (P.done || (P.state === 'dead' && P.timer > 1.8))) this.over = true;
  }
  delta(a, b) { let d = b.s - a.s; const L = this.track.length; if (d > L / 2) d -= L; else if (d < -L / 2) d += L; return d; }
  draft(dt) {
    for (const c of this.crafts) {
      c.drafting = false; if (c.state !== 'run' || c.v < 70) continue;
      for (const o of this.crafts) {
        if (o === c || o.state !== 'run') continue; const d = this.delta(c, o);
        if (d > 5 && d < 62 && Math.abs(o.x - c.x) < 3.6) { c.drafting = true; c.gain((0.42 - d * 0.003) * dt); break; }
      }
    }
  }
  collide() {
    const C = this.crafts;
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
      const a = C[i], b = C[j]; if (a.state !== 'run' || b.state !== 'run') continue;
      const d = this.delta(a, b); if (Math.abs(d) > 6.4 || Math.abs(a.h - b.h) > 2.2) continue;
      const dx = b.x - a.x, ox = 4 - Math.abs(dx); if (ox <= 0) continue;
      const sg = Math.sign(dx) || 1, os = 6.4 - Math.abs(d);
      if (ox < os) { a.x -= sg * ox * 0.5; b.x += sg * ox * 0.5; a.phi -= sg * 0.05; b.phi += sg * 0.05; }
      else { const r = d > 0 ? a : b, f = d > 0 ? b : a, dv = r.v - f.v; r.s -= Math.min(os * 0.3, r.s); if (dv > 0) { r.v -= dv * 0.7; f.v += dv * 0.45; } }
      for (const c of [a, b]) if (!c.hit) { c.hit = 1; c.emit('bump', 1); if (!c.ai) c.damage(3.5); }
    }
  }
  rankAll() {
    const l = [...this.crafts].sort((a, b) => (a.place || 99) - (b.place || 99) || (a.state === 'dead') - (b.state === 'dead') || b.progress - a.progress);
    l.forEach((c, i) => { c.rank = i + 1; }); this.order = l;
  }
}

import { Craft, CRAFTS, BOTS, drive } from './craft.js';
export const FIELD = 20, ELIM = 6; // pilots in a normal race, in an elimination race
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
    this.crafts = []; this.elim = !!o.elim; if (o.net) { this.setupNet(o); if (this.elim) this.setupElim(o.net.host); return; }
    const n = this.mode === 'trial' ? 1 : (o.field || FIELD), slot = this.mode === 'trial' ? 0 : (o.grid ?? n - 1);
    const lv = LEVELS[this.level];
    const order = [...Array(n - 1).keys()];
    for (let g = 0; g < n; g++) {
      const me = g === slot, id = me ? 0 : order.shift() + 1;
      const c = new Craft(track, CRAFTS[me ? (o.craft || 0) : (id + g) % BOTS], { id, s: track.length - 14 - g * 9, lap: -1, x: (g % 2 ? 1 : -1) * Math.min(7, track.half[0] * 0.45) });
      if (!me || this.mode === 'demo') {
        const q = 1 - g / n;
        c.ai = { lane: this.rnd() * 2 - 1, skill: this.level * 0.3 + q * 0.4, want: c.x, wait: 2 + this.rnd() * 8, rnd: this.rnd };
        c.base = me ? 1 : lv.base + lv.spread * q; c.assist = 0.75;
      } else c.assist = o.assist ?? 0.55;
      this.crafts.push(c); if (me) this.player = c;
    }
    if (this.elim) this.setupElim(true); this.rankAll();
  }
  // Elimination: the last one through at the end of each lap is out, until one is
  // left. Few pilots: three laps at least, the first ones without anybody leaving.
  // Online the host alone decides (`judge`) and sends `outs`: [id, place, lap, total].
  setupElim(judge) { const n = this.crafts.length; this.judge = judge; this.laps = Math.max(3, n - 1); this.free = this.laps - (n - 1); this.cutLap = this.free + 1; this.outs = []; }
  get alive() { return this.crafts.filter((c) => c.state !== 'dead' && !c.done); }
  // How many may stay after the lap being judged.
  get keep() { return this.crafts.length - (this.cutLap - this.free); }
  get risk() { const P = this.player, n = this.alive.length; return this.elim && this.t > 4 && P.state !== 'dead' && !P.done && n > this.keep && P.rank === n && P.lap + 1 >= this.cutLap; }
  mark([id, place, lap, total]) {
    const c = this.crafts.find((q) => q.id === id); if (!c || c.place) return; c.place = place; this.outs.push([id, place, lap, total]);
    if (total) { c.done = true; c.total = total; c.emit('finish', place); } else if (lap) { c.cut = lap; c.state = 'dead'; c.timer = 0; c.boost = c.pad = 0; c.emit('cut', place); }
    if (!this.judge && lap >= this.cutLap) this.cutLap = lap + 1;
  }
  referee() {
    const by = (a, b) => b.progress - a.progress; let l = this.alive.sort(by); const lost = this.crafts.filter((c) => c.state === 'dead' && !c.place).sort(by); lost.forEach((c, i) => this.mark([c.id, l.length + 1 + i, 0, 0]));
    if (l.length > 1 && l.filter((c) => c.lap >= this.cutLap).length >= Math.min(this.keep, l.length)) { const k = Math.max(1, this.keep); for (let i = l.length - 1; i >= k; i--) this.mark([l[i].id, i + 1, this.cutLap, 0]); l = l.slice(0, k); this.cutLap++; }
    if (l.length === 1 && !l[0].place) this.mark([l[0].id, 1, 0, this.t]);
  }
  // Online: everyone owns their machine, the host also owns the bots. Remote
  // machines (`net`) follow dated states; without news they drive themselves.
  setupNet(o) {
    const { humans, me, host, field } = o.net, L = this.track.length, lv = LEVELS[this.level], h = humans.length, n = Math.max(field, h); this.online = true; this.team = o.net.team || 0;
    const front = [...Array(n - h).keys()].map((i) => i + h), ids = [...front, ...o.net.grid];
    ids.forEach((id, g) => {
      const hu = humans[id], q = 1 - g / n, c = new Craft(this.track, CRAFTS[hu ? hu.craft : (id + g) % BOTS], { id, human: !!hu, name: hu?.name, s: L - 14 - g * 9, lap: -1, x: (g % 2 ? 1 : -1) * Math.min(7, this.track.half[0] * 0.45) });
      c.spare = { lane: this.rnd() * 2 - 1, skill: this.level * 0.3 + q * 0.4, want: c.x, wait: 2 + this.rnd() * 8, rnd: this.rnd }; c.base = hu ? 0.92 : lv.base + lv.spread * q;
      if (id === me) { c.assist = o.assist ?? 0.55; this.player = c; } else { c.assist = 0.75; c.ai = c.spare; c.net = !host || !!hu; }
      this.crafts.push(c);
    });
    this.byId = []; for (const c of this.crafts) this.byId[c.id] = c; this.rankAll();
  }
  // Runs up to the shared clock. After an interruption the missed time is driven automatically.
  syncTo(t, input) { let n = 0; const late = t - this.t > 1; while (this.t + STEP <= t && n++ < 2400) this.tick(STEP, late ? null : input); }
  pack(c) { const r = (v, k) => Math.round(v * k) / k; return [c.id, r(this.t, 1000), r(c.progress, 100), r(c.x, 100), r(c.h, 100), r(c.v, 10), r(c.psi, 1000), r(c.phi, 1000), r(c.steer, 100), (c.boost > 0 ? 1 : 0) | (c.pad > 0 ? 2 : 0) | (c.drifting ? 4 : 0) | (c.state === 'fall' ? 8 : 0) | (c.state === 'dead' ? 16 : 0) | (c.scrape > 0.4 ? 32 : 0), r(c.shield, 1), c.done ? r(c.total, 1000) : 0]; }
  receive(a) { const c = this.byId?.[a[0]]; if (!c || !c.net || a.length !== 12 || !a.every(Number.isFinite) || (c.nt && a[1] <= c.nt[1])) return; c.nt = a; }
  follow(c, dt) {
    const a = c.nt, L = this.track.length, k = 1 - Math.exp(-9 * dt), age = Math.max(0, this.t - a[1]), want = a[2] + a[5] * Math.cos(a[7]) * age, err = want - c.progress;
    const p = Math.abs(err) > 70 ? want : c.progress + a[5] * Math.cos(a[7]) * dt + err * k * 0.6; c.lap = Math.floor(p / L); c.s = Math.min(L - 1e-3, p - c.lap * L);
    const lim = this.track.half[this.track.idx(c.s)] - 1.9, x = a[3] + a[5] * Math.sin(a[7]) * Math.min(age, 0.25); c.x += ((a[9] & 8 ? x : Math.max(-lim, Math.min(lim, x))) - c.x) * k; c.h += (a[4] - c.h) * k * 1.6; c.v += (a[5] - c.v) * k; c.psi += (a[6] - c.psi) * k; c.phi += (a[7] - c.phi) * k; c.steer += (a[8] - c.steer) * k;
    c.boost = a[9] & 1 ? 0.2 : 0; c.pad = a[9] & 2 ? 0.2 : 0; c.drifting = !!(a[9] & 4); c.scrape = a[9] & 32 ? 1 : 0; c.scrapeSide = Math.sign(c.x); c.shield = a[10]; c.hit = Math.max(0, c.hit - dt * 3); c.souffle = 0;
    const st = a[9] & 16 ? 'dead' : a[9] & 8 ? 'fall' : 'run'; if (st === 'dead' && c.state !== 'dead') c.emit('explode'); c.state = st; if (a[11] && !c.done) { c.done = true; c.total = a[11]; }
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
    if (this.online) { let s = 0, n = 0; for (const c of this.crafts) if (c.human) { s += c.progress; n++; } this.pace = s / n; } else this.pace = P.progress;
    for (const c of this.crafts) {
      if (c.net && c.nt && !c.cut && this.t - c.nt[1] < 1.5) { this.follow(c, dt); continue; }
      let inp;
      if (c.ai || c.done || !input) {
        const a = c.ai || c.spare || (c.ai = { lane: 0, skill: 0.5, want: c.x, wait: 99, rnd: this.rnd });
        inp = drive(c, a, dt, this.crafts);
        if (c !== P) { // gentle elastic so the pack stays in sight without cheating at the front
          const gap = (c.progress - this.pace) / 1000;
          c.mul = c.base * (1 - Math.max(-0.05, Math.min(0.05, gap * 0.05)));
          if (c.done) inp.gas = Math.min(inp.gas, 0.8);
        }
      } else inp = input;
      const lap = c.step(dt, inp);
      if (lap && !c.done) {
        if (c.lap > 0) { const lt = this.t - c.time; c.laps.push(lt); c.time = this.t; c.gain(0.5); c.emit('lap', lt); if (c.lap === this.laps - 1) c.emit('last'); }
        if (c.lap >= this.laps && !this.elim) { c.done = true; c.total = this.t; c.place = ++this.finishers; c.emit('finish', c.place); }
      }
    }
    this.draft(dt); this.collide(); if (this.elim) { if (this.judge) this.referee(); } else if (this.online) this.crafts.filter((c) => c.done).sort((a, b) => a.total - b.total).forEach((c, i) => { c.place = i + 1; }); this.rankAll();
    if (!this.over && (P.done || (P.state === 'dead' && P.timer > 1.8))) this.over = true;
  }
  delta(a, b) { let d = b.s - a.s; const L = this.track.length; if (d > L / 2) d -= L; else if (d < -L / 2) d += L; return d; }
  // Behind another craft the Breath charges; in a team race, half as fast again behind a crew mate.
  draft(dt) {
    for (const c of this.crafts) {
      c.drafting = c.relay = false; if (c.state !== 'run' || c.v < 70) continue; let gap = 0;
      for (const o of this.crafts) {
        if (o === c || o.state !== 'run') continue; const d = this.delta(c, o);
        if (d > 5 && d < 62 && Math.abs(o.x - c.x) < 3.6) { const mate = this.team > 0 && c.human && o.human; if (gap && !mate) continue; gap = d; c.relay = mate; if (mate || !this.team || !c.human) break; }
      }
      if (gap) { c.drafting = true; c.gain((0.42 - gap * 0.003) * dt * (c.relay ? (c.spec.breath ? 1.2 : 1.5) : 1)); }
    }
  }
  collide() {
    const C = this.crafts;
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
      const a = C[i], b = C[j]; if (a.state !== 'run' || b.state !== 'run' || (a.net && b.net)) continue;
      const d = this.delta(a, b); if (Math.abs(d) > 6.4 || Math.abs(a.h - b.h) > 2.2) continue;
      const dx = b.x - a.x, ox = 4 - Math.abs(dx); if (ox <= 0) continue;
      const sg = Math.sign(dx) || 1, os = 6.4 - Math.abs(d);
      if (a.net || b.net) { const me = a.net ? b : a, dir = a.net ? sg : -sg; if (ox < os) { me.x += dir * ox; me.phi += dir * 0.05; } else { const ot = a.net ? a : b, rear = (me === a) === (d > 0), dv = ot.v - me.v; if (rear) { me.s -= Math.min(os * 0.3, me.s); me.v += Math.min(0, dv) * 0.7; } else me.v += Math.max(0, dv) * 0.45; } }
      else if (ox < os) { a.x -= sg * ox * 0.5; b.x += sg * ox * 0.5; a.phi -= sg * 0.05; b.phi += sg * 0.05; }
      else { const r = d > 0 ? a : b, f = d > 0 ? b : a, dv = r.v - f.v; r.s -= Math.min(os * 0.3, r.s); if (dv > 0) { r.v -= dv * 0.7; f.v += dv * 0.45; } }
      for (const c of [a, b]) if (!c.hit && !c.net) { c.hit = 1; c.emit('bump', 1); if (!c.ai && !(this.team && a.human && b.human)) c.damage(3.5); }
    }
  }
  rankAll() {
    const out = (c) => c.place || (c.state === 'dead' ? 0.5 : 0), l = [...this.crafts].sort((a, b) => (this.elim ? out(a) - out(b) : (a.place || 99) - (b.place || 99) || (a.state === 'dead') - (b.state === 'dead')) || b.progress - a.progress);
    l.forEach((c, i) => { c.rank = i + 1; }); this.order = l;
  }
}

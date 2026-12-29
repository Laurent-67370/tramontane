import { MUSIC_EXT, IOSAPP } from '../ui/web.js';
// Music is streamed from the bundled soundtrack; every effect is synthesised.
// AAC pads both ends with a little silence: loop between them.
function seam(b, s) { const c = [0, b.numberOfChannels - 1].map((k) => b.getChannelData(k)), n = b.length, quiet = (i) => Math.abs(c[0][i]) + Math.abs(c[1][i]) < 2e-4; let i = 0, j = 0; while (i < 4096 && quiet(i)) i++; while (j < 4096 && quiet(n - 1 - j)) j++; s.loopStart = i / b.sampleRate; s.loopEnd = (n - j) / b.sampleRate; }
export class Audio {
  constructor(opt) { this.opt = opt; this.buf = {}; this.want = null; }
  start() {
    if (this.ctx) { if (this.ctx.state !== 'running' && !this.held) this.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const x = this.ctx = new C({ latencyHint: 'interactive' });
    x.onstatechange = () => { if (x.state !== 'running' && x.state !== 'closed' && !this.held) x.resume().catch(() => {}); }; // iOS may interrupt the sound by itself
    const lim = x.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 8; lim.connect(x.destination);
    this.mg = x.createGain(); this.sg = x.createGain(); this.mg.connect(lim); this.sg.connect(lim); this.volumes();
    const n = this.noise = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = () => { const s = x.createBufferSource(); s.buffer = n; s.loop = true; s.start(); return s; }, G = (v = 0) => { const g = x.createGain(); g.gain.value = v; return g; }, F = (t, f, q = 1) => { const b = x.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; return b; };
    // turbine: two detuned saws, a sub and a whistling band of air
    const e = this.eng = { g: G(), lp: F('lowpass', 500, 3), o: [] }; for (const [ty, det] of [['sawtooth', -9], ['sawtooth', 8], ['triangle', 0]]) { const o = x.createOscillator(); o.type = ty; o.detune.value = det; o.frequency.value = 60; const g = G(ty === 'triangle' ? 0.7 : 0.3); o.connect(g).connect(e.lp); o.start(); e.o.push(o); } e.lp.connect(e.g).connect(this.sg);
    e.w = F('bandpass', 1500, 5); e.wg = G(); src().connect(e.w).connect(e.wg).connect(this.sg); e.a = F('highpass', 900, 0.5); e.ag = G(); src().connect(e.a).connect(e.ag).connect(this.sg); e.s = F('bandpass', 3100, 1.6); e.sg = G(); src().connect(e.s).connect(e.sg).connect(this.sg);
    if (this.want) { const w = this.want; this.want = null; this.play(w); }
  }
  volumes() { if (!this.ctx) return; const t = this.ctx.currentTime; this.mg.gain.setTargetAtTime(this.opt.music * 0.6, t, 0.05); this.sg.gain.setTargetAtTime(this.opt.sfx * 0.85, t, 0.05); }
  // Sound that did not start, or that the system cut: ask again every second. The iPhone app needs no first touch.
  watch(now) { if (now - (this.seen || 0) < 1000) return; this.seen = now; if (this.held || document.hidden) return; if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); } else if (IOSAPP) this.start(); }
  hold(on) { this.held = on; if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume(); }
  // The old tune plays on until the new one is ready, then they cross: no silence while a circuit loads.
  async play(name) {
    if (this.want === name) return; this.want = name; if (!this.ctx) return; const x = this.ctx, turn = this.turn = (this.turn || 0) + 1, fade = () => { const o = this.cur; if (!o) return; o.g.gain.setTargetAtTime(0, x.currentTime, 0.25); o.s.stop(x.currentTime + 1.5); this.cur = null; };
    if (!name) return fade();
    try { let b, bad; for (const e of MUSIC_EXT) { try { const r = await fetch(`music/${name}.${e}`); if (!r.ok) throw Error(r.status); b = await x.decodeAudioData(await r.arrayBuffer()); break; } catch (err) { bad = err; } } if (this.turn !== turn) return; if (!b) throw bad; fade(); const s = x.createBufferSource(), g = x.createGain(); s.buffer = b; s.loop = true; if (MUSIC_EXT[0] === 'm4a') seam(b, s); g.gain.value = 0; g.gain.setTargetAtTime(1, x.currentTime, 0.15); s.connect(g).connect(this.mg); s.start(); this.cur = { s, g }; } catch (e) { if (this.turn === turn) fade(); console.warn('music', name, e); }
  }
  // Safari keeps every past instruction of a setting and reads them all again: after some minutes the sound broke up.
  // So: only real changes, and the past is wiped each time.
  glide(p, v, t, k) { if (Math.abs(v - (p.to ?? -1)) <= Math.abs(v) * 0.004) return; p.to = v; const now = p.value; p.cancelScheduledValues(0); p.setValueAtTime(now, t); p.setTargetAtTime(v, t, k); }
  engine(P, on) {
    if (!this.ctx) return; const e = this.eng, t = this.ctx.currentTime, set = (p, v, k = 0.06) => this.glide(p, v, t, k), v = on && P ? P.v / 140 : 0, b = P && P.boost > 0 ? 1 : 0;
    const f = 42 + v * 105 + b * 34 + (P?.drifting ? 7 : 0); set(e.o[0].frequency, f, 0.05); set(e.o[1].frequency, f * 1.5, 0.05); set(e.o[2].frequency, f * 0.5, 0.05); set(e.lp.frequency, 260 + v * 1100 + b * 1700); set(e.g.gain, on ? 0.1 + v * 0.1 : 0); set(e.w.frequency, 700 + v * 1900 + b * 900); set(e.wg.gain, on ? 0.05 + v * 0.13 + b * 0.14 : 0); set(e.ag.gain, on ? v * v * 0.06 + (P.drafting ? 0.05 : 0) : 0); set(e.sg.gain, on ? Math.min(0.32, P.scrape * 0.3) + (P.drifting ? 0.07 : 0) : 0);
  }
  tone(f0, f1, d, g = 0.2, type = 'sine', at = 0) { if (!this.ctx) return; const x = this.ctx, t = x.currentTime + at, o = x.createOscillator(), a = x.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.006); a.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(a).connect(this.sg); o.start(t); o.stop(t + d + 0.03); }
  burst(f0, f1, d, g = 0.3, q = 1, type = 'bandpass', at = 0) { if (!this.ctx) return; const x = this.ctx, t = x.currentTime + at, s = x.createBufferSource(), b = x.createBiquadFilter(), a = x.createGain(); s.buffer = this.noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0008, t + d); s.connect(b).connect(a).connect(this.sg); s.start(t, Math.random()); s.stop(t + d + 0.03); }
  sfx(k, v = 1) {
    switch (k) {
      case 'move': return this.tone(620, 760, 0.05, 0.07, 'triangle'); case 'ok': this.tone(520, 540, 0.09, 0.12, 'triangle'); return this.tone(780, 800, 0.16, 0.12, 'triangle', 0.06); case 'back': return this.tone(480, 330, 0.12, 0.1, 'triangle');
      case 'shot': this.burst(3200, 1400, 0.05, 0.3); return this.burst(2400, 900, 0.07, 0.25, 1, 'bandpass', 0.09);
      case 'count': return this.tone(392, 392, 0.28, 0.22, 'triangle'); case 'go': this.tone(784, 784, 0.7, 0.24, 'triangle'); return this.burst(400, 3000, 0.7, 0.16);
      case 'boost': this.burst(300, 4200, 1.1, 0.5, 0.8); this.tone(90, 340, 0.6, 0.22, 'sawtooth'); return; case 'pad': this.tone(330, 990, 0.28, 0.13, 'sawtooth'); return this.burst(900, 4000, 0.35, 0.2);
      case 'charge': this.tone(660, 660, 0.12, 0.1); return this.tone(990, 990, 0.25, 0.1, 'sine', 0.09); case 'wall': this.burst(1800, 300, 0.32, Math.min(0.7, 0.2 + v / 60)); return this.tone(130, 45, 0.25, 0.3, 'square');
      case 'bump': this.burst(900, 260, 0.16, 0.28); return this.tone(170, 80, 0.12, 0.2, 'triangle'); case 'jump': return this.burst(600, 2600, 0.5, 0.22); case 'land': this.tone(110, 38, 0.3, 0.4); return this.burst(700, 120, 0.25, 0.3, 0.7, 'lowpass');
      case 'fall': return this.tone(700, 70, 1, 0.16, 'triangle'); case 'explode': this.burst(2400, 60, 1.6, 0.9, 0.6, 'lowpass'); return this.tone(150, 28, 1.1, 0.5); case 'thunder': return this.burst(260, 45, 2.4, 0.6, 0.6, 'lowpass', 0.25);
      case 'lap': [523, 659, 784].forEach((f, i) => this.tone(f, f, 0.22, 0.11, 'triangle', i * 0.07)); return; case 'finish': [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.6, 0.13, 'triangle', i * 0.1)); return;
    }
  }
}

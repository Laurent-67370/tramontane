import { IOS, IOSAPP } from './web.js';
// One steering value and two actions, whatever the device.
export class Input {
  constructor(opt, el) {
    this.opt = opt; this.k = {}; this.pad = { x: 0, b: {} }; this.touch = { steer: 0, drift: false }; this.onBoost = () => {}; this.onPause = () => {}; this.onNav = () => {}; this.onCam = () => {}; this.tilt = 0; this.el = el;
    const keys = { ArrowLeft: 'l', KeyA: 'l', KeyQ: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'drift', ArrowDown: 'drift', KeyS: 'drift' };
    addEventListener('keydown', (e) => { const nav = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.code]; if (!e.repeat || nav) { if (nav && this.onNav(nav)) return e.preventDefault(); } if (e.repeat) return; if (keys[e.code]) this.k[keys[e.code]] = 1; if (['ShiftLeft', 'ShiftRight', 'KeyX', 'ArrowUp'].includes(e.code)) this.onBoost(); if (e.code === 'Escape' || e.code === 'KeyP') this.onPause(); if (e.code === 'KeyC') this.onCam(); if (e.code === 'Space' && this.playing) e.preventDefault(); });
    addEventListener('keyup', (e) => { if (keys[e.code]) this.k[keys[e.code]] = 0; }); addEventListener('blur', () => { this.k = {}; });
    const lean = (x, y, z, o, k) => { this.tilt += (Math.atan2(y * k * (o === 270 || o === -90 ? -1 : 1), Math.hypot(x, z)) - this.tilt) * 0.35; };
    addEventListener('devicemotion', (e) => { const g = e.accelerationIncludingGravity; if (g && g.x != null && !IOSAPP) lean(g.x, g.y, g.z, screen.orientation?.angle ?? window.orientation ?? 90, IOS ? -1 : 1); }); // Safari measures gravity the other way round
    window.__tilt = (x, y, z, o) => lean(x, y, z, o, -1); // iPhone app: same measure as Safari
    // The Android and iPhone apps forward controllers themselves; browsers are polled.
    window.__pad = (x, y, b) => this.padState(x, y, b); addEventListener('pointerdown', () => this.byPad(false), true); this.build();
  }
  // Playing with a controller: touch buttons hidden, menus show where you are. A finger on the screen undoes it.
  byPad(on) { if (this.usesPad !== on) { this.usesPad = on; document.body.classList.toggle('bypad', on); } }
  padState(x, y, mask) {
    if (mask || Math.abs(x) > 0.3 || Math.abs(y) > 0.3) this.byPad(true);
    const P = this.pad, on = (i) => !!(mask & (1 << i)), was = P.mask || 0, hit = (i) => on(i) && !(was & (1 << i)); P.x = Math.abs(x) < 0.14 ? 0 : x; P.drift = on(1) || on(2) || on(4) || on(6); // B X LB LT
    if (hit(0) || hit(5) || hit(7)) { if (this.playing) this.onBoost(); else if (hit(0)) this.onNav('ok'); } if (hit(1) && !this.playing) this.onNav('back'); if (hit(9)) this.onPause(); if (hit(3)) this.onCam();
    const d = Math.abs(x) > 0.6 ? (x < 0 ? 'left' : 'right') : Math.abs(y) > 0.6 ? (y < 0 ? 'up' : 'down') : ''; if (d && d !== P.dir) this.onNav(d); P.dir = d; P.mask = mask;
  }
  poll() { if (window.TramontaneNative) return; const g = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!g) return; let m = 0; g.buttons.forEach((b, i) => { if (b.pressed) m |= 1 << i; }); const dx = (m >> 15 & 1) - (m >> 14 & 1), dy = (m >> 13 & 1) - (m >> 12 & 1); this.padState(dx || g.axes[0] || 0, dy || g.axes[1] || 0, m); }
  build() {
    const E = this.el, ids = {}; E.innerHTML = '<div class="zone"></div><div class="stick"><i></i></div><button class="tl" aria-label="left"></button><button class="tr" aria-label="right"></button><button class="tdrift"></button><button class="tboost"></button>'; const q = (s) => E.querySelector(s), zone = q('.zone'), stick = q('.stick'), knob = q('.stick i');
    const set = () => { let s = 0; for (const k in ids) if (ids[k].z) s = ids[k].v; if (this.lb) s -= 1; if (this.rb) s += 1; this.touch.steer = s; };
    zone.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false }); // Safari: a swipe from the edge must steer, not go back a page
    zone.addEventListener('pointerdown', (e) => { if (this.opt.steer !== 'slide') return; zone.setPointerCapture(e.pointerId); ids[e.pointerId] = { z: 1, x: e.clientX, v: 0 }; stick.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;opacity:1`; knob.style.transform = ''; });
    zone.addEventListener('pointermove', (e) => { const p = ids[e.pointerId]; if (!p) return; const R = Math.min(innerWidth * 0.085, 78) / this.opt.sens; let d = (e.clientX - p.x) / R; if (Math.abs(d) > 1.15) { p.x = e.clientX - Math.sign(d) * R * 1.15; d = Math.sign(d) * 1.15; } p.v = Math.sign(d) * Math.min(1, Math.abs(d)) ** 1.25; knob.style.transform = `translateX(${p.v * 44}px)`; set(); });
    const up = (e) => { if (!ids[e.pointerId]) return; delete ids[e.pointerId]; stick.style.opacity = 0; set(); }; zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
    const hold = (s, on, off) => { const b = q(s); b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on'); on(); }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => { b.classList.remove('on'); off?.(); }); };
    hold('.tl', () => { this.lb = 1; set(); }, () => { this.lb = 0; set(); }); hold('.tr', () => { this.rb = 1; set(); }, () => { this.rb = 0; set(); }); hold('.tdrift', () => { this.touch.drift = true; }, () => { this.touch.drift = false; }); hold('.tboost', () => this.onBoost());
    this.reset = () => { for (const k in ids) delete ids[k]; this.lb = this.rb = 0; this.touch.drift = false; this.k = {}; stick.style.opacity = 0; E.querySelectorAll('.on').forEach((b) => b.classList.remove('on')); set(); };
  }
  read() { const kb = (this.k.r || 0) - (this.k.l || 0); let s = kb || this.pad.x || this.touch.steer; if (!s && this.opt.steer === 'tilt') { const a = this.tilt * 2.3 * this.opt.sens; s = Math.abs(a) < 0.05 ? 0 : a; } return { steer: Math.max(-1, Math.min(1, s)), gas: 1, drift: !!(this.k.drift || this.pad.drift || this.touch.drift) }; }
}

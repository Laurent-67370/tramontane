import { t } from './i18n.js'; import { IOS, keepFile } from './web.js'; import { around } from '../view/replay.js';
// Souvenir photo: the race is frozen, the player turns around the machine, then keeps or sends the picture.
// g: { screen, on, esc, view, rec, T, title: [line, line], close, sfx }
const native = () => window.TramontaneNative, b64 = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.readAsDataURL(blob); });
export const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };
export class Photo {
  constructor(g, at) { this.g = g; const R = g.rec; this.max = R.seen; this.t = Math.max(R.from, Math.min(this.max, at)); this.c = { a: 0.75, e: 0.17, d: 9 }; this.dist = 0; this.frame(true); }
  frame(trail) { const { rec, T, view } = this.g, race = rec.sample(this.t, true); this.o = { race, still: true, cam: around(T, race.player, this.c, view.land) }; if (trail) view.trail((k) => rec.sample(Math.max(rec.from, this.t - k / 60), true)); if (trail) rec.sample(this.t, true); }
  turn(a, e) { this.c.a += a; this.c.e = Math.max(0.02, Math.min(1.35, this.c.e + e)); this.frame(); }
  zoom(k) { this.c.d = Math.max(5, Math.min(34, this.c.d * k)); this.frame(); }
  near() { this.dist = (this.dist + 1) % 3; this.c.d = [9, 16, 6][this.dist]; this.frame(); }
  // Arrows and gamepad: left and right turn the camera, up and down go from one control to the next.
  key(d) {
    const l = [...document.querySelectorAll('.photo button,.photo input')], a = document.activeElement, i = l.indexOf(a); if (!this.live || d === 'ok' || d === 'back') return false; if (d === 'up' || d === 'down') { l[(i + (d === 'up' ? -1 : 1) + l.length) % l.length].focus(); return true; }
    if (a?.type === 'range') return false; this.turn(d === 'left' ? -0.16 : 0.16, 0); return true;
  }
  open() {
    const g = this.g, R = g.rec, touch = matchMedia('(pointer:coarse)').matches; this.live = true;
    g.screen(`<div class="stage"></div><div class="top"><button class="back" data-back>${t('back')}</button><h2>${t('photo')}</h2><p>${t(touch ? 'phTouch' : 'phMouse')}</p></div><nav><label><span>${t('moment')}</span><input type="range" min="${R.from}" max="${this.max}" step="0.02" value="${this.t}"></label><button class="cta" data-shoot data-first>${t('shoot')}</button></nav>`, 'photo', g.close);
    g.on('[data-back]', g.close); g.on('[data-shoot]', () => this.take()); document.querySelector('.photo input').addEventListener('input', (e) => { this.t = +e.target.value; this.frame(true); });
    const S = document.querySelector('.stage'), P = new Map(), gap = () => { const [a, b] = [...P.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    S.addEventListener('pointerdown', (e) => { S.setPointerCapture?.(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); });
    S.addEventListener('pointermove', (e) => { const o = P.get(e.pointerId); if (!o) return; const was = P.size === 2 ? gap() : 0, dx = e.clientX - o[0], dy = e.clientY - o[1]; o[0] = e.clientX; o[1] = e.clientY; if (P.size === 1) this.turn(-dx * 0.007, dy * 0.005); else if (was) this.zoom(was / Math.max(20, gap())); });
    for (const k of ['pointerup', 'pointercancel']) S.addEventListener(k, (e) => P.delete(e.pointerId)); S.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.003)); }, { passive: false });
  }
  async take() {
    const g = this.g, c = g.view.snap(this.o), x = c.getContext('2d'), W = c.width, H = c.height, u = H / 1080, [name, one, two] = g.title; this.live = false; g.sfx('shot');
    const s = x.createLinearGradient(0, H - 230 * u, 0, H); s.addColorStop(0, '#0a162600'); s.addColorStop(1, '#0a1626d0'); x.fillStyle = s; x.fillRect(0, H - 230 * u, W, 230 * u); x.textBaseline = 'alphabetic'; const F = '"Saira Condensed","Noto Sans JP",sans-serif', m = 46 * u;
    x.fillStyle = '#f2efe6'; x.font = `italic 800 ${70 * u}px ${F}`; x.fillText('Tramontane', m, H - m); x.textAlign = 'right'; x.font = `800 ${44 * u}px ${F}`; x.fillText(name, W - m, H - m - (one || two ? 46 * u : 0)); x.fillStyle = '#d6dde3'; x.font = `600 ${34 * u}px ${F}`; x.fillText([one, two].filter(Boolean).join('   '), W - m, H - m); x.fillStyle = '#ff5a1f'; x.fillRect(m, H - m - 78 * u, 90 * u, 7 * u);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.92)); if (!blob || !document.querySelector('.photo')) return; // left meanwhile
    const url = URL.createObjectURL(blob), file = `tramontane-${stamp()}.jpg`, F2 = () => new File([blob], file, { type: 'image/jpeg' }), N = native(), again = () => { URL.revokeObjectURL(url); this.open(); }; let can = !!N?.sendPhoto; try { can ||= !!navigator.canShare?.({ files: [F2()] }); } catch { /* no file sharing here */ }
    g.screen(`<img src="${url}" alt="${t('photo')}"><nav><button class="cta" data-keep data-first>${t(IOS && can ? 'keepIos' : 'keepP')}</button>${can && !IOS ? `<button data-send>${t('sendP')}</button>` : ''}<button data-again>${t('redo')}</button><button data-back>${t('back')}</button><p role="status"></p></nav>`, 'photo print', again);
    const say = (k) => { const p = document.querySelector('.print p'); if (p) p.textContent = k ? t(k) : ''; };
    g.on('[data-again]', again); g.on('[data-back]', () => { URL.revokeObjectURL(url); g.close(); });
    g.on('[data-keep]', async () => { if (!N?.savePhoto) { const r = await keepFile(blob, file, download); return say(r === 'down' ? 'phDown' : ''); } window.__file = (k) => say({ photo: 'phSaved', saved: 'phFile', fail: 'phFail' }[k]); const r = N.savePhoto(await b64(blob), file); say({ ok: 'phSaved', fail: 'phFail' }[r]); });
    g.on('[data-send]', async () => { if (N?.sendPhoto) return say(N.sendPhoto(await b64(blob), file) ? '' : 'phFail'); try { await navigator.share({ files: [F2()], title: 'Tramontane' }); } catch { /* cancelled */ } });
  }
}

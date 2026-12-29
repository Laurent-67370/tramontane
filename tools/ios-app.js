// Runs inside the iPhone app (see ios-app.sh), one phase per launch. Returns one line per check.
const out = [], check = (ok, m) => out.push((ok ? 'ok   ' : 'KO   ') + m), wait = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (f, m, s = 30) => { for (let i = 0; i < s * 10; i++) { try { const v = await f(); if (v) return v; } catch { /* not yet */ } await wait(100); } throw Error(m); }, $ = (q) => document.querySelector(q), tap = async (q) => (await until(() => $(q), q)).click();
const errs = []; addEventListener('error', (e) => errs.push(e.message)); const warn = console.warn; console.warn = (...a) => { errs.push(a.join(' ')); warn(...a); };
try {
  await until(() => $('.home') && __game.mode === 'menu', 'menu', 60); const N = TramontaneNative;
  if ('__PHASE__' === 'menu') {
    out.push(`     ${$('.home header').textContent} | ${innerWidth}x${innerHeight} @${devicePixelRatio} | ${location.origin} | sûr : ${isSecureContext}`); out.push('     ' + navigator.userAgent);
    check(innerWidth > innerHeight, 'paysage'); check(!!$('[data-k=paste]') && !$('[data-k=inst]') && !$('[data-k=exit]'), 'menu : Coller un lien, ni Installer ni Quitter');
    check(document.fonts.check('800 20px "Saira Condensed"') && [...document.fonts].some((f) => f.status === 'loaded'), 'police'); check(/^$|^\d+\.\d+\.\d+\.\d+/.test(N.lanIps()), 'adresses du réseau'); N.vibrate(20); N.vibrate(60); N.vibrate(400); check(N.link() === '' && N.file() === '', 'ni lien ni fichier');
    const r = await fetch('music/title.m4a'), b = await new OfflineAudioContext(2, 48000, 48000).decodeAudioData(await r.arrayBuffer()); check(Math.abs(b.duration - 68.57) < 0.2, 'musique lue : ' + b.duration.toFixed(3)); check(!(await fetch('music/title.ogg')).ok, 'fichier absent refusé');
    __game.input.tilt = 0; for (let i = 0; i < 20; i++) __tilt(-0.8, -0.4, -0.3, 90); __game.save.opt.steer = 'tilt'; check(__game.input.read().steer > 0, 'inclinaison vers la droite'); __game.save.opt.steer = 'slide'; __game.input.tilt = 0;
    const o = await new Promise((ok) => { const w = new WebSocket('wss://tramontane-relais.lolo-jeux-67.workers.dev/v1/ESSAI?host=essai'); w.onmessage = () => { ok('accepte'); w.close(); }; w.onerror = () => ok('refuse'); setTimeout(() => ok('ne répond pas à'), 15000); }); out.push(`     relais : il ${o} ${location.origin}`); check(typeof RTCPeerConnection === 'function' && typeof CompressionStream === 'function', 'liaison directe et fantômes possibles');
    __game.save.name = 'Alba'; __game.save.rec.azur = { total: 123.4, lap: 40 }; await tap('[data-k=options]'); check(!!$('[data-o=vib]'), 'réglage Vibrations'); await tap('[data-back]'); await until(() => $('.home'), 'retour'); await wait(500);
  }
  if ('__PHASE__' === 'course') {
    check(__game.save.name === 'Alba' && __game.save.rec.azur?.total === 123.4, 'progression gardée après fermeture'); await tap('[data-k=trial]'); await tap('[data-t="0"]'); await tap('[data-go]'); await until(() => __game.mode === 'race' && __game.race.t > 4, 'course', 90);
    check(__game.race.player.v > 20, 'machine lancée'); let n = 0; const s = performance.now(); await new Promise((ok) => { const f = () => { n++; performance.now() - s > 3000 ? ok() : requestAnimationFrame(f); }; f(); }); out.push(`     ${(n / 3).toFixed(0)} images par seconde dans le simulateur`); check(__game.view.r.getContext().getError() === 0, 'WebGL sans erreur');
  }
  if ('__PHASE__' === 'reflets') {
{ const v = __game.view, gl = v.r.getContext(), tx = v.r.properties.get(v.env.texture).__webglTexture, fb = gl.createFramebuffer(); const n = v.env.texture.mipmaps.length; out.push('     env ' + v.env.width + ' niveaux ' + n + ' ' + gl.getParameter(gl.VERSION));
  for (let l = 0; l < n; l++) { const w = v.env.width >> l, row = [], F = []; for (let f = 0; f < 6; f++) { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, tx, l); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE, a = new Float32Array(w * w * 4); if (ok) gl.readPixels(0, 0, w, w, gl.RGBA, gl.FLOAT, a); F.push(a); const m = [0, 0, 0]; for (let i = 0; i < a.length; i++) if (i % 4 < 3) m[i % 4] += a[i] / (w * w); row.push(ok ? m.map((x) => x.toFixed(2)).join(',') : 'x'); }
    const col = (a, x) => { let s = 0; for (let y = 0; y < w; y++) s += a[(y * w + x) * 4 + 1] / w; return s.toFixed(3); }; out.push(`     n${l} ${row.join(' ')} | bords ${[0, 5, 1, 4].map((f) => col(F[f], 0) + '>' + col(F[f], w - 1)).join(' ')}`); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); v.r.resetState(); }
  }
  if ('__PHASE__' === 'photo') { const c = document.createElement('canvas'); c.width = c.height = 64; let k = ''; window.__file = (x) => { k = x; }; check(N.savePhoto(c.toDataURL('image/jpeg').split(',')[1], 'x.jpg') === '', 'photo reçue'); await until(() => k, 'réponse photo', 20); check(k === 'photo', 'photo dans la photothèque : ' + k); check(N.sendPhoto(c.toDataURL('image/jpeg').split(',')[1], 'tramontane-essai.jpg'), 'envoi de photo'); await wait(3000); }
  if ('__PHASE__' === 'fichier') { await tap('[data-k=options]'); await tap('[data-pr]'); await tap('[data-s]'); await wait(4000); check(true, 'sauvegarde demandée'); }
  if ('__PHASE__' === 'copie') check(__game.save.name === 'Alba', 'progression retrouvée depuis la copie');
} catch (e) { check(false, e.message + ' ' + (e.stack || '').slice(0, 200)); }
if (errs.length) check(false, 'erreurs : ' + errs.slice(0, 4).join(' | ')); return out.join('\n');

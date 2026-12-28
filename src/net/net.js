import { Peer } from 'peerjs'; import { RelayPeer, relayUrl } from './relay.js';
// Rooms: guests connect straight to the host (WebRTC); a public PeerJS broker
// is only used to introduce them. The host relays states and keeps the clock.
export const MAX = 8, SAYS = 5; const PREFIX = 'tramontane-v1-', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const cleanName = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 14);
export const cleanVer = (s) => (/^\d{1,3}\.\d{1,6}$/.test(s) ? s : ''); // empty: 1.10 or older, which did not say
export const cleanUid = (s) => (/^[0-9a-f]{12}$/.test(s) ? s : ''); // empty: 1.29 or older
export const cleanCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
const now = () => performance.now() / 1000, craftOk = (v) => (Number.isInteger(v) && v >= 0 && v < 5 ? v : 0), colOk = (v) => (Number.isInteger(v) && v >= 0 && v < 99 ? v : 0); // an unknown colour is shown as the original one

export class Net {
  // on: { lobby(), go(cfg), start(at), states(list), end(), gone(reason), left(player) }
  constructor(me, on) { this.me = me; this.on = on; this.host = false; this.conns = new Map(); this.keys = new Map(); this.off = 0; this.rtt = 9; this.seq = 0; this.room = { players: [], track: 0, level: 0, bots: true, racing: false, pts: {} }; this.timer = setInterval(() => this.beat(), 1000); }
  clock() { return now() + this.off; }
  peer(id) { if (relayUrl()) return new RelayPeer(id?.slice(PREFIX.length)); const o = window.__peerOpts || { debug: 0 }, p = id ? new Peer(id, o) : new Peer(o); this.unmask(p); return p; }
  // Browsers mask the local address as "xyz.local", which another phone often cannot
  // resolve. The app knows the real one and offers it too: enough for a shared Wi-Fi,
  // even when only one side is the app.
  unmask(p) {
    const send = p.socket.send.bind(p.socket); p.socket.send = (m) => {
      send(m); const c = m?.type === 'CANDIDATE' && m.payload?.candidate, s = c?.candidate; if (!s || !/ \S+\.local /.test(s)) return; let ips = ''; try { ips = window.TramontaneNative?.lanIps?.() || ''; } catch { /* older app */ }
      for (const ip of ips.split(',')) if (/^\d+(\.\d+){3}$/.test(ip)) send({ ...m, payload: { ...m.payload, candidate: { candidate: s.replace(/ \S+\.local /, ` ${ip} `), sdpMid: c.sdpMid, sdpMLineIndex: c.sdpMLineIndex, usernameFragment: c.usernameFragment } } });
    };
  }
  // Short technical summary of a failed link, shown under the error: which kinds of
  // addresses each side offered (never the addresses themselves).
  async explain() {
    const pc = this.c?.peerConnection; if (!pc) return this.p?.open ? 'S1' : 'S0'; if (!pc.remoteDescription) return 'S2'; const k = { l: new Set(), r: new Set() };
    try { (await pc.getStats()).forEach((x) => { const w = x.type === 'local-candidate' ? 'l' : x.type === 'remote-candidate' ? 'r' : ''; if (w) k[w].add(x.candidateType + (/\.local$/.test(x.address || '') ? '*' : '')); }); } catch { /* closed */ }
    return `S3 ${pc.iceConnectionState} ${[...k.l].join('+') || '-'} / ${[...k.r].join('+') || '-'}`;
  }
  create() {
    this.host = true; this.id = 'h'; this.room.players = [{ id: 'h', ...this.me }]; let tries = 0;
    return new Promise((ok, ko) => { const go = () => { this.code = Array.from(crypto.getRandomValues(new Uint8Array(5)), (v) => ABC[v % ABC.length]).join(''); const p = this.p = this.peer(PREFIX + this.code), t = setTimeout(() => ko('eNet'), 15000); p.on('open', () => { clearTimeout(t); if (!this.open) { this.open = true; this.renewed = now(); ok(); } }); p.on('connection', (c) => this.accept(c)); p.on('error', (e) => { if (this.open) return; clearTimeout(t); p.destroy(); if (e.type === 'unavailable-id' && tries++ < 4) go(); else ko('eNet'); }); }; go(); });
  }
  // The broker forgets a host whose socket was cut (phone in the background), often
  // without the page being told. Registering again keeps the code valid; open links stay.
  renew() { const p = this.p; if (!this.host || !this.open || this.dead || !p || p.destroyed) return; this.renewed = now(); if (!p.disconnected) p.disconnect(); p.reconnect(); }
  wake() { if (now() - (this.renewed || 0) > 1) this.renew(); if (!this.host) this.ping(); }
  join(code) { this.code = code; this.key = Array.from(crypto.getRandomValues(new Uint8Array(12)), (v) => v.toString(16)).join(''); return this.link(40); }
  // Tries again until `secs` have passed: the host may be away for a moment.
  link(secs) {
    const end = now() + secs, turn = this.turn = (this.turn || 0) + 1; let why = 'eNet', next = 0, done = false; this.p?.destroy(); const p = this.p = this.peer();
    return new Promise((ok, ko) => {
      const live = () => !done && !this.dead && this.turn === turn, stop = async (r) => { if (!live()) return; done = true; clearInterval(tick); if (r === 'eNet') this.why = await this.explain(); r ? ko(r) : ok(); };
      const dial = () => {
        const old = this.c; next = now() + 12; const c = this.c = p.connect((relayUrl() ? '' : PREFIX) + this.code, { reliable: false, serialization: 'json' }); try { old?.close(); } catch { /* already gone */ } if (!c) return;
        c.on('open', () => { this.seen = now(); c.send({ k: 'hi', key: this.key, ...this.me }); });
        c.on('data', (m) => { if (c !== this.c || !m || typeof m !== 'object') return; this.seen = now(); if (m.k === 'full') return stop('eFull'); if (m.k === 'yo') { this.id = m.id; this.rtt = 9; for (let i = 0; i < 6; i++) setTimeout(() => this.ping(), i * 150); stop(); this.seq = 0; this.lobby(m); return; } if (this.id) this.fromHost(m); });
        const bye = () => { if (c === this.c && done) this.lost(); }; c.on('close', bye); c.on('error', bye);
      };
      p.on('open', () => { if (live()) dial(); }); p.on('error', (e) => { if (!live()) return; why = e.type === 'peer-unavailable' ? 'eNone' : 'eNet'; next = Math.min(next, now() + 2); });
      const tick = setInterval(() => { if (!live()) return clearInterval(tick); const t = now(); if (t > end || (why === 'eNone' && !this.id && t > end - secs + 12)) return stop(why); if (t > next && next) { if (this.c?.peerConnection?.remoteDescription && !this.c.waited) { this.c.waited = true; next = t + 14; } else if (p.open) dial(); else if (p.disconnected && !p.destroyed) { next = t + 4; p.reconnect(); } } }, 400);
    });
  }
  // --- guest side
  ping() { if (this.c?.open) this.c.send({ k: 'p', a: now() }); }
  lost(closed) {
    if (this.dead || this.host || !this.id || (this.back && !closed)) return; const quit = () => { if (this.dead) return; this.close(); this.on.gone('eGone'); }; if (closed) return quit();
    this.back = true; this.on.lobby(); this.link(this.lock ? 25 : 120).then(() => { this.back = false; this.on.lobby(); }, quit);
  }
  // `back`: link lost, trying again
  lobby(m) { if (m.n < this.seq) return; this.seq = m.n; this.room = m.room; this.on.lobby(); }
  fromHost(m) {
    switch (m.k) {
      case 'q': { const r = now() - m.a; if (!this.lock && (r < this.rtt || r < 0.03)) { this.rtt = r; this.off = m.h + r / 2 - now(); } break; }
      case 'l': this.lobby(m); break; case 's': this.on.states(m.r, m.a); break; case 'go': this.on.go(m.cfg); break; case 'st': this.on.start(m.r, m.at); break; case 'e': this.on.say(m.id, m.v); break; case 'o': this.on.outs(m.r, m.o); break; case 'x': this.lost(true); break;
    }
  }
  // --- host side
  accept(c) {
    c.on('data', (m) => { if (!m || typeof m !== 'object') return; const q = this.conns.get(c); if (q) q.seen = now();
      if (m.k === 'hi' && !q) { const key = typeof m.key === 'string' ? m.key.slice(0, 48) : '', known = key && this.keys.get(key); if (known) for (const [o, w] of this.conns) if (w.id === known) { this.conns.delete(o); try { o.close(); } catch { /* already gone */ } this.room.players = this.room.players.filter((x) => x.id !== known); }
        if (this.room.players.length >= (this.room.max || MAX)) { c.send({ k: 'full' }); setTimeout(() => c.close(), 500); return; } const id = known || 'g' + (this.gid = (this.gid || 0) + 1); if (key) this.keys.set(key, id); this.conns.set(c, { id, seen: now() }); this.room.players.push({ id, name: cleanName(m.name) || '?', craft: craftOk(m.craft), col: colOk(m.col), v: cleanVer(m.v), u: cleanUid(m.u) }); c.send({ k: 'yo', id, n: ++this.seq, room: this.room }); if (known) this.on.returned(id); this.sync(); return; }
      if (!q) return; if (m.k === 'p') c.send({ k: 'q', a: m.a, h: now() }); else if (m.k === 'e') { if (now() - (q.said || 0) > 1) { q.said = now(); this.tell(q.id, m.v); } } else if (m.k === 'rv') this.on.want(q.id); else if (m.k === 'me') { const p = this.player(q.id); if (p) { p.craft = craftOk(m.craft); p.col = colOk(m.col); this.sync(); } } else if (m.k === 's') this.on.states(m.r, m.a, q.id); else if (m.k === 'ok') this.on.loaded(m.r, q.id);
    });
    const bye = () => this.drop(c); c.on('close', bye); c.on('error', bye);
  }
  player(id) { return this.room.players.find((p) => p.id === id); }
  drop(c) { const q = this.conns.get(c); if (!q) return; this.conns.delete(c); try { c.close(); } catch { /* already gone */ } const p = this.player(q.id); this.room.players = this.room.players.filter((x) => x !== p); this.on.left(p); this.sync(); }
  sync() { this.all({ k: 'l', n: ++this.seq, room: this.room }); this.on.lobby(); }
  all(m) { if (this.p?.broadcast) return this.p.broadcast(m); for (const c of this.conns.keys()) if (c.open) c.send(m); }
  tell(id, v) { if (!Number.isInteger(v) || v < 0 || v >= SAYS) return; this.all({ k: 'e', id, v }); this.on.say(id, v); }
  // --- both
  // Quick messages: a number from a fixed list, never free text.
  say(v) { const t = now(); if (t - (this.said || 0) < 1.2) return; this.said = t; if (this.host) this.tell('h', v); else if (this.c?.open) this.c.send({ k: 'e', v }); }
  want() { if (this.c?.open) this.c.send({ k: 'rv' }); }
  setCraft(craft, col) { Object.assign(this.me, { craft, col }); if (this.host) { Object.assign(this.player('h'), { craft, col }); this.sync(); } else if (this.c?.open) this.c.send({ k: 'me', craft, col }); }
  states(r, a) { const m = { k: 's', r, a }; if (this.host) this.all(m); else if (this.c?.open) this.c.send(m); }
  loaded(r) { if (this.host) this.on.loaded(r, 'h'); else if (this.c?.open) this.c.send({ k: 'ok', r }); }
  beat() { const t = now(); if (this.last && t - this.last > 4) { for (const q of this.conns.values()) q.seen = t; this.seen = t; } this.last = t; this.rtt *= 1.02; if (this.host) { const age = t - (this.renewed || t), p = this.p; if (this.open && ((!p.open && age > 5) || (!this.room.racing && age > 45))) this.renew(); for (const [c, q] of this.conns) if (t - q.seen > 15) this.drop(c); } else if (this.id && !this.back) { this.ping(); if (t - this.seen > 15) this.lost(); } }
  close() { if (this.dead) return; if (this.host) this.all({ k: 'x' }); this.dead = true; clearInterval(this.timer); const p = this.p; setTimeout(() => p?.destroy(), 200); }
}

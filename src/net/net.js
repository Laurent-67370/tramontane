import { Peer } from 'peerjs';
// Rooms: guests connect straight to the host (WebRTC); a public PeerJS broker
// is only used to introduce them. The host relays states and keeps the clock.
export const MAX = 8; const PREFIX = 'tramontane-v1-', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const cleanName = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 14);
export const cleanCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
const now = () => performance.now() / 1000, craftOk = (v) => (Number.isInteger(v) && v >= 0 && v < 4 ? v : 0);

export class Net {
  // on: { lobby(), go(cfg), start(at), states(list), end(), gone(reason), left(player) }
  constructor(me, on) { this.me = me; this.on = on; this.host = false; this.conns = new Map(); this.off = 0; this.rtt = 9; this.seq = 0; this.room = { players: [], track: 0, level: 0, bots: true, racing: false, pts: {} }; this.timer = setInterval(() => this.beat(), 1000); }
  clock() { return now() + this.off; }
  peer(id) { const o = window.__peerOpts || { debug: 0 }; return id ? new Peer(id, o) : new Peer(o); }
  create() {
    this.host = true; this.id = 'h'; this.room.players = [{ id: 'h', ...this.me }]; let tries = 0;
    return new Promise((ok, ko) => { const go = () => { this.code = Array.from(crypto.getRandomValues(new Uint8Array(5)), (v) => ABC[v % ABC.length]).join(''); const p = this.p = this.peer(PREFIX + this.code), t = setTimeout(() => ko('eNet'), 15000); p.on('open', () => { clearTimeout(t); this.open = true; ok(); }); p.on('connection', (c) => this.accept(c)); p.on('disconnected', () => { if (this.open && !this.dead) setTimeout(() => { if (!this.dead && p.disconnected && !p.destroyed) p.reconnect(); }, 2000); }); p.on('error', (e) => { if (this.open) return; clearTimeout(t); p.destroy(); if (e.type === 'unavailable-id' && tries++ < 4) go(); else ko('eNet'); }); }; go(); });
  }
  join(code) {
    this.code = code; return new Promise((ok, ko) => { const p = this.p = this.peer(), t = setTimeout(() => ko('eNet'), 20000), fail = (r) => { clearTimeout(t); this.dead || ko(r); };
      p.on('error', (e) => (this.id ? 0 : fail(e.type === 'peer-unavailable' ? 'eNone' : 'eNet')));
      p.on('open', () => { if (this.c) return; const c = this.c = p.connect(PREFIX + code, { reliable: false, serialization: 'json' }); c.on('open', () => { this.seen = now(); c.send({ k: 'hi', ...this.me }); }); c.on('data', (m) => { if (!m || typeof m !== 'object') return; this.seen = now(); if (m.k === 'full') return fail('eFull'); if (m.k === 'yo') { this.id = m.id; clearTimeout(t); for (let i = 0; i < 6; i++) setTimeout(() => this.ping(), i * 150); this.lobby(m); ok(); return; } if (this.id) this.fromHost(m); }); c.on('close', () => this.lost()); c.on('error', () => this.lost()); }); });
  }
  // --- guest side
  ping() { if (this.c?.open) this.c.send({ k: 'p', a: now() }); }
  lost() { if (this.dead || !this.id) return; this.close(); this.on.gone('eGone'); }
  lobby(m) { if (m.n < this.seq) return; this.seq = m.n; this.room = m.room; this.on.lobby(); }
  fromHost(m) {
    switch (m.k) {
      case 'q': { const r = now() - m.a; if (!this.lock && (r < this.rtt || r < 0.03)) { this.rtt = r; this.off = m.h + r / 2 - now(); } break; }
      case 'l': this.lobby(m); break; case 's': this.on.states(m.r, m.a); break; case 'go': this.on.go(m.cfg); break; case 'st': this.on.start(m.r, m.at); break; case 'x': this.lost(); break;
    }
  }
  // --- host side
  accept(c) {
    c.on('data', (m) => { if (!m || typeof m !== 'object') return; const q = this.conns.get(c); if (q) q.seen = now();
      if (m.k === 'hi' && !q) { if (this.room.players.length >= MAX) { c.send({ k: 'full' }); setTimeout(() => c.close(), 500); return; } const id = 'g' + (this.gid = (this.gid || 0) + 1); this.conns.set(c, { id, seen: now() }); this.room.players.push({ id, name: cleanName(m.name) || '?', craft: craftOk(m.craft) }); c.send({ k: 'yo', id, n: ++this.seq, room: this.room }); this.sync(); return; }
      if (!q) return; if (m.k === 'p') c.send({ k: 'q', a: m.a, h: now() }); else if (m.k === 'me') { const p = this.player(q.id); if (p) { p.craft = craftOk(m.craft); this.sync(); } } else if (m.k === 's') this.on.states(m.r, m.a, q.id); else if (m.k === 'ok') this.on.loaded(m.r, q.id);
    });
    const bye = () => this.drop(c); c.on('close', bye); c.on('error', bye);
  }
  player(id) { return this.room.players.find((p) => p.id === id); }
  drop(c) { const q = this.conns.get(c); if (!q) return; this.conns.delete(c); try { c.close(); } catch { /* already gone */ } const p = this.player(q.id); this.room.players = this.room.players.filter((x) => x !== p); this.on.left(p); this.sync(); }
  sync() { this.all({ k: 'l', n: ++this.seq, room: this.room }); this.on.lobby(); }
  all(m) { for (const c of this.conns.keys()) if (c.open) c.send(m); }
  // --- both
  setCraft(v) { this.me.craft = v; if (this.host) { this.player('h').craft = v; this.sync(); } else if (this.c?.open) this.c.send({ k: 'me', craft: v }); }
  states(r, a) { const m = { k: 's', r, a }; if (this.host) this.all(m); else if (this.c?.open) this.c.send(m); }
  loaded(r) { if (this.host) this.on.loaded(r, 'h'); else if (this.c?.open) this.c.send({ k: 'ok', r }); }
  beat() { const t = now(); if (this.last && t - this.last > 4) { for (const q of this.conns.values()) q.seen = t; this.seen = t; } this.last = t; if (this.host) { for (const [c, q] of this.conns) if (t - q.seen > 15) this.drop(c); } else if (this.id) { this.ping(); if (t - this.seen > 15) this.lost(); } }
  close() { if (this.dead) return; if (this.host) this.all({ k: 'x' }); this.dead = true; clearInterval(this.timer); const p = this.p; setTimeout(() => p?.destroy(), 200); }
}
